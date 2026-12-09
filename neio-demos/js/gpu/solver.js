// The NeIO rigid step on WebGPU. The WGSL code is in shaders.js; the buffer layouts are in layout.js.
//
// A step is one command buffer with no readback: the CPU does not wait for the GPU in the simulation loop. The
// renderer reads the poses from the buffer `bodies` on the GPU. `read()` copies a buffer to the CPU for the
// readouts, the pull, and the tests.

import { BODY, SCALARS, SIM, STATIC, netLayout, packGeometry, packLinks, packWeights } from "./layout.js";
import * as shaders from "./shaders.js";
import { makeShapes } from "../fields.js";

/** The passes of one step before the iterations, of one iteration, and after the iterations. */
export const STEP_START = ["detect_pairs", "detect_points", "prepare_step"];
export const ITERATION = ["gradient_body", "iterate_body", "scale_and_update"];
export const STEP_END = ["finish_step"];

const STORAGE = GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST;

export class GpuSolver {
  /**
   * @param device   GPUDevice
   * @param scene    unpacked scene container
   * @param weights  unpacked weights container
   * @param options  {iterations, detectionDistance, pickStiffness, pickDamping, pickMaxAcceleration}
   */
  static async create(device, scene, weights, options = {}) {
    const solver = new GpuSolver(device, scene, weights, options);
    await solver.#makePipelines();
    return solver;
  }

  constructor(device, scene, weights, options) {
    const meta = scene.meta;
    const settings = weights.meta.settings;
    if (settings.depth !== 1) throw new Error(`The demo has code for a network of depth 1, and this one has depth ${settings.depth}`);
    if (settings.scale_response !== "log_reciprocal") throw new Error(`scale_response ${settings.scale_response} is not supported`);
    if (settings.vector_size !== 6 || settings.scale_size !== 2) throw new Error("The network is not a rigid-body network");
    const stored = 12 * settings.history_window; // words of the history: (gradient, direction) of each stored iteration
    if (settings.input_size !== stored + 6 || BODY.HISTORY + stored > BODY.STRIDE) throw new Error("The history window does not fit the body record");

    this.device = device;
    this.scene = scene;
    this.settings = settings;
    this.bodyCount = meta.bodies;
    this.iterations = options.iterations ?? meta.iterations;
    this.dt = meta.frame_dt / meta.substeps;
    this.time = 0;
    this.stepCount = 0;
    this.options = {
      // A contact is recorded when two surfaces are closer than this [m]: the two margins and the distance that a
      // body can move in one step.
      detectionDistance: options.detectionDistance ?? 2 * meta.margin + 0.02,
      pickStiffness: options.pickStiffness ?? 500.0,
      pickDamping: options.pickDamping ?? 45.0,
      pickMaxAcceleration: options.pickMaxAcceleration ?? 400.0,
    };
    this.pick = { body: -1, point: [0, 0, 0], target: [0, 0, 0] };

    const B = this.bodyCount;
    const shapes = makeShapes(scene);
    const { geo, pointsMax } = packGeometry(shapes);
    this.shapes = shapes;
    this.pointsMax = pointsMax;
    this.maxPairs = Math.max(1, Math.min((B * (B - 1)) / 2, 16 * B));
    this.weights = packWeights(weights);
    this.links = packLinks(scene); // the objects and the joints

    // statics: what a step only reads
    const statics = new Float32Array(B * STATIC.STRIDE);
    for (let b = 0; b < B; b++) {
      const at = b * STATIC.STRIDE;
      const mass = scene.arrays.body_mass[b];
      const shape = scene.arrays.body_shape[b];
      statics[at + STATIC.MASS] = mass;
      statics[at + STATIC.INV_MASS] = mass > 0 ? 1 / mass : 0;
      statics[at + STATIC.SHAPE] = shape;
      statics[at + STATIC.RADIUS] = shapes[shape].radius;
      statics.set(scene.arrays.body_com.subarray(b * 3, b * 3 + 3), at + STATIC.COM);
      statics.set(scene.arrays.body_inertia.subarray(b * 9, b * 9 + 9), at + STATIC.INERTIA);
      statics.set(scene.arrays.body_inv_inertia.subarray(b * 9, b * 9 + 9), at + STATIC.INV_INERTIA);
    }
    const buffer = (label, size, usage = STORAGE, data = null) => {
      const made = device.createBuffer({ label, size: Math.ceil(size / 4) * 4, usage });
      if (data) device.queue.writeBuffer(made, 0, data);
      return made;
    };
    this.net = netLayout(settings);
    this.buffers = {
      sim: buffer("sim", SIM.SIZE, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST),
      bodies: buffer("bodies", B * BODY.STRIDE * 4),
      statics: buffer("statics", statics.byteLength, STORAGE, statics),
      geo: buffer("geo", geo.byteLength, STORAGE, geo),
      pairs: buffer("pairs", 16 + this.maxPairs * 8),
      records: buffer("records", this.maxPairs * 2 * pointsMax * 2 * 16),
      net: buffer("net", B * this.net.STRIDE * 4),
      weights: buffer("weights", this.weights.data.byteLength, STORAGE, this.weights.data),
      scalars: buffer("scalars", SCALARS.STRIDE * 4),
      links: buffer("links", this.links.data.byteLength, STORAGE, this.links.data),
    };
    this.initialLogScale = [Math.log(settings.initial_scale), Math.log(settings.initial_rotational_scale)];
    this.carryRadius = Math.log(settings.scale_carry_ratio);
    this.reset();
  }

  async #makePipelines() {
    const { device, settings, buffers: b } = this;
    const constants = this.weights.constants;
    const B = this.bodyCount;
    // name: [WGSL code, buffers in the order of the bindings, workgroups of one dispatch]
    const pointThreads = this.maxPairs * 2 * this.pointsMax;
    const pointGroups = Math.ceil(pointThreads / 64);
    const pointGroupsX = Math.min(pointGroups, 32768);
    const links = this.links.table;
    const table = {
      detect_pairs: [shaders.detectPairs(links), [b.sim, b.bodies, b.statics, b.pairs, b.links], [Math.ceil(B / 8), Math.ceil(B / 8)]],
      detect_points: [shaders.DETECT_POINTS, [b.sim, b.bodies, b.statics, b.geo, b.pairs, b.records], [pointGroupsX, Math.ceil(pointGroups / pointGroupsX)]],
      prepare_step: [shaders.PREPARE_STEP, [b.sim, b.bodies, b.statics, b.scalars], [Math.ceil(B / 64)]],
      gradient_body: [shaders.gradientBody(settings, links), [b.sim, b.bodies, b.statics, b.geo, b.pairs, b.records, b.links], [B]],
      iterate_body: [shaders.iterateBody(constants, settings, links), [b.bodies, b.statics, b.weights, b.net, b.links], [B]],
      scale_and_update: [shaders.scaleAndUpdate(constants, settings), [b.sim, b.weights, b.net, b.bodies, b.statics, b.scalars], [1]],
      finish_step: [shaders.FINISH_STEP, [b.sim, b.bodies, b.statics], [Math.ceil(B / 64)]],
    };
    this.passes = {};
    await Promise.all(
      Object.entries(table).map(async ([name, [code, bound, groups]]) => {
        const module = device.createShaderModule({ label: name, code });
        const info = await module.getCompilationInfo();
        const errors = info.messages.filter((m) => m.type === "error");
        if (errors.length > 0) {
          const lines = code.split("\n");
          const text = errors.map((m) => `${m.lineNum}:${m.linePos} ${m.message}\n    ${lines[m.lineNum - 1] ?? ""}`).join("\n");
          throw new Error(`The shader ${name} does not compile:\n${text}`);
        }
        const pipeline = await device.createComputePipelineAsync({ label: name, layout: "auto", compute: { module, entryPoint: name } });
        const bindGroup = device.createBindGroup({
          label: name,
          layout: pipeline.getBindGroupLayout(0),
          entries: bound.map((resource, binding) => ({ binding, resource: { buffer: resource } })),
        });
        this.passes[name] = { pipeline, bindGroup, groups };
      }),
    );
  }

  // --------------------------------------------------------------------------------------------- state
  /** Put the bodies at the poses of the scene file, at rest, with no optimizer history. */
  reset() {
    const B = this.bodyCount;
    const poses = Array.from({ length: B }, (_, b) => this.scene.arrays.body_q.subarray(b * 7, b * 7 + 7));
    this.setState(poses, null);
    this.time = 0;
    this.stepCount = 0;
  }

  /** Set the poses [B][7] (position, quaternion x y z w) and the velocities [B][6] (null: at rest). The optimizer
   *  gets the state of a new solver. */
  setState(poses, velocities) {
    const B = this.bodyCount;
    const bodies = new Float32Array(B * BODY.STRIDE);
    for (let b = 0; b < B; b++) {
      const at = b * BODY.STRIDE;
      for (const word of [BODY.POSE, BODY.POSE_PREV, BODY.TARGET]) {
        bodies.set(poses[b].slice(0, 3), at + word);
        bodies.set(poses[b].slice(3, 7), at + word + 4);
      }
      if (velocities) bodies.set(velocities[b], at + BODY.VELOCITY);
      bodies[at + BODY.ADAPTIVE] = 1.0; // full gravity for a body with no last step
      bodies[at + BODY.ROTATION + 3] = 1.0;
    }
    const scalars = new Float32Array(SCALARS.STRIDE);
    scalars.set(this.initialLogScale, SCALARS.LOG_SCALE);
    scalars.set(this.initialLogScale, SCALARS.NEW_LOG_SCALE);
    this.device.queue.writeBuffer(this.buffers.bodies, 0, bodies);
    this.device.queue.writeBuffer(this.buffers.scalars, 0, scalars);
    this.writeSim();
  }

  /** Pull the point `point` (body frame) of `body` to the world position `target`. */
  setPick(body, point, target) {
    this.pick = { body, point: [...point], target: [...target] };
    this.writeSim();
  }

  movePick(target) {
    this.pick.target = [...target];
    this.writeSim();
  }

  clearPick() {
    this.pick.body = -1;
    this.writeSim();
  }

  /** Write the uniform block `Sim`. */
  writeSim() {
    const meta = this.scene.meta;
    const data = new ArrayBuffer(SIM.SIZE);
    const f = new Float32Array(data);
    const view = new DataView(data);
    const float = (offset, value) => view.setFloat32(offset, value, true);
    f.set(meta.gravity, SIM.GRAVITY / 4);
    float(SIM.DT, this.dt);
    float(SIM.KE, meta.contact_ke);
    float(SIM.KD, meta.contact_kd);
    float(SIM.MU, meta.contact_mu);
    float(SIM.MARGIN, meta.margin);
    float(SIM.FRICTION_EPSILON, meta.friction_epsilon);
    float(SIM.DETECTION_DISTANCE, this.options.detectionDistance);
    view.setUint32(SIM.BODY_COUNT, this.bodyCount, true);
    view.setUint32(SIM.MAX_PAIRS, this.maxPairs, true);
    f.set(this.pick.point, SIM.PICK_POINT / 4);
    view.setInt32(SIM.PICK_BODY, this.pick.body, true);
    f.set(this.pick.target, SIM.PICK_TARGET / 4);
    float(SIM.PICK_STIFFNESS, this.options.pickStiffness);
    float(SIM.PICK_DAMPING, this.options.pickDamping);
    float(SIM.PICK_MAX_ACCELERATION, this.options.pickMaxAcceleration);
    view.setUint32(SIM.POINTS_MAX, this.pointsMax, true);
    view.setUint32(SIM.NODE_COUNT, this.bodyCount, true);
    f.set(this.initialLogScale, SIM.INITIAL_LOG_SCALE / 4);
    float(SIM.CARRY_RADIUS, this.carryRadius);
    this.device.queue.writeBuffer(this.buffers.sim, 0, data);
  }

  // ---------------------------------------------------------------------------------------------- step
  /** Add the passes `names` to the command encoder, in order. `timestampWrites` goes to each compute pass. */
  encodePasses(encoder, names, timestampWrites = undefined) {
    let pass = null;
    for (const name of names) {
      if (name === "detect_pairs") {
        // the pair list starts empty: a buffer clear is not a part of a compute pass
        if (pass) pass.end();
        pass = null;
        encoder.clearBuffer(this.buffers.pairs, 0, 4);
      }
      if (!pass) pass = encoder.beginComputePass(timestampWrites ? { timestampWrites } : undefined);
      const { pipeline, bindGroup, groups } = this.passes[name];
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bindGroup);
      pass.dispatchWorkgroups(...groups);
    }
    if (pass) pass.end();
  }

  /** The names of the passes of one step. */
  stepPasses(iterations = this.iterations) {
    const names = [...STEP_START];
    for (let i = 0; i < iterations; i++) names.push(...ITERATION);
    names.push(...STEP_END);
    return names;
  }

  /** Add `count` steps to the command encoder. With a timer that is free, the GPU measures the time of the steps. */
  encodeSteps(encoder, count = 1, timer = null) {
    const names = this.stepPasses();
    const timed = timer && !timer.busy;
    for (let i = 0; i < count; i++) {
      // one step is one compute pass: the first pass writes the start time, the last pass writes the end time
      const writes = timed && (i === 0 || i === count - 1) ? timer.writes(i === 0, i === count - 1) : undefined;
      this.encodePasses(encoder, names, writes);
    }
    if (timed) timer.resolve(encoder, count);
    this.time += count * this.dt;
    this.stepCount += count;
  }

  /** Submit `count` steps. The call returns before the GPU has done the work. */
  step(count = 1, timer = null) {
    const encoder = this.device.createCommandEncoder();
    this.encodeSteps(encoder, count, timer);
    this.device.queue.submit([encoder.finish()]);
  }

  /** Submit the passes `names`; for the tests. */
  run(names) {
    const encoder = this.device.createCommandEncoder();
    this.encodePasses(encoder, names);
    this.device.queue.submit([encoder.finish()]);
  }

  // -------------------------------------------------------------------------------------------- readback
  /** Copy a buffer to the CPU: a Float32Array, or a Uint32Array for `Type = Uint32Array`. */
  async read(name, Type = Float32Array, byteLength = null) {
    const source = this.buffers[name];
    const size = byteLength ?? source.size;
    const staging = this.device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const encoder = this.device.createCommandEncoder();
    encoder.copyBufferToBuffer(source, 0, staging, 0, size);
    this.device.queue.submit([encoder.finish()]);
    await staging.mapAsync(GPUMapMode.READ);
    const data = new Type(staging.getMappedRange().slice(0));
    staging.unmap();
    staging.destroy();
    return data;
  }

  /** The state of the bodies on the CPU: poses [B][7], velocities [B][6], and the statistics of the last step. */
  async readState() {
    const [bodies, scalars] = await Promise.all([this.read("bodies"), this.read("scalars")]);
    const B = this.bodyCount;
    const poses = [], velocities = [];
    let contacts = 0, fastest = 0;
    for (let b = 0; b < B; b++) {
      const at = b * BODY.STRIDE;
      poses.push([bodies[at], bodies[at + 1], bodies[at + 2], bodies[at + 4], bodies[at + 5], bodies[at + 6], bodies[at + 7]]);
      velocities.push(Array.from(bodies.subarray(at + BODY.VELOCITY, at + BODY.VELOCITY + 6)));
      contacts += bodies[at + BODY.CONTACTS];
      fastest = Math.max(fastest, bodies[at + BODY.SPEED]);
    }
    return {
      bodies, poses, velocities, contacts, fastest,
      logScale: [scalars[SCALARS.LOG_SCALE], scalars[SCALARS.LOG_SCALE + 1]],
      resets: scalars[SCALARS.RESETS],
    };
  }
}

/** Measures the GPU time of the steps of one submit with timestamp queries. */
export class GpuTimer {
  static supported(device) {
    return device.features.has("timestamp-query");
  }

  constructor(device) {
    this.device = device;
    this.querySet = device.createQuerySet({ type: "timestamp", count: 2 });
    this.resolved = device.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
    this.staging = device.createBuffer({ size: 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    this.busy = false; // true from `resolve` until `read` has the result
    this.steps = 0;
  }

  /** The `timestampWrites` of a compute pass. */
  writes(first, last) {
    const writes = { querySet: this.querySet };
    if (first) writes.beginningOfPassWriteIndex = 0;
    if (last) writes.endOfPassWriteIndex = 1;
    return writes;
  }

  resolve(encoder, steps) {
    encoder.resolveQuerySet(this.querySet, 0, 2, this.resolved, 0);
    encoder.copyBufferToBuffer(this.resolved, 0, this.staging, 0, 16);
    this.busy = true;
    this.steps = steps;
  }

  /** Call after the submit of timed steps: the GPU time of one step [ms], or null when there is no measurement. */
  async read() {
    if (!this.busy) return null;
    await this.staging.mapAsync(GPUMapMode.READ);
    const times = new BigUint64Array(this.staging.getMappedRange().slice(0));
    this.staging.unmap();
    this.busy = false;
    const ns = Number(times[1] - times[0]);
    return ns > 0 ? ns / 1.0e6 / this.steps : null;
  }
}
