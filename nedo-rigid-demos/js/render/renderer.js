// The renderer of the demo: bodies with one directional light and a shadow map, a ground with a grid, and the line
// of the pull. It reads the poses from the buffer `bodies` of the solver on the GPU; the CPU sends no pose.

import { BODY, wgslConstants } from "../gpu/layout.js";
import { lookAt, multiply, orthographic } from "./camera.js";

const SHADOW_SIZE = 2048;
const SAMPLES = 4; // multisampling of the main pass
const FRAME_SIZE = 288; // bytes of the uniform block `Frame`: 2 matrices and 10 vectors

const COMMON = `
${wgslConstants("BODY", { POSE: BODY.POSE, STRIDE: BODY.STRIDE })}

struct Frame {
    viewProjection: mat4x4<f32>,
    lightProjection: mat4x4<f32>,
    eye: vec4<f32>,
    toLight: vec4<f32>,       // unit direction from the scene to the light
    background: vec4<f32>,    // linear colours
    ground: vec4<f32>,
    gridLine: vec4<f32>,
    accent: vec4<f32>,
    pickPoint: vec4<f32>,     // xyz: pulled point in the body frame; w: pulled body, -1 for no pull
    pickTarget: vec4<f32>,    // xyz: where the pull goes; w: unused
    viewport: vec4<f32>,      // xy: size in pixels
    light: vec4<f32>,         // x: sun strength, y: sky strength, z: bounce strength, w: shadow darkness
}

@group(0) @binding(0) var<uniform> frame: Frame;
@group(0) @binding(1) var<storage, read> bodies: array<f32>;

fn qrot(q: vec4<f32>, v: vec3<f32>) -> vec3<f32> {
    let t = 2.0 * cross(q.xyz, v);
    return v + q.w * t + cross(q.xyz, t);
}

fn bodyPosition(b: u32) -> vec3<f32> {
    let i = b * BODY_STRIDE + BODY_POSE;
    return vec3<f32>(bodies[i], bodies[i + 1u], bodies[i + 2u]);
}

fn bodyRotation(b: u32) -> vec4<f32> {
    let i = b * BODY_STRIDE + BODY_POSE + 4u;
    return vec4<f32>(bodies[i], bodies[i + 1u], bodies[i + 2u], bodies[i + 3u]);
}
`;

const SHADOW = `
${COMMON}

@vertex
fn shadow_vertex(@location(0) position: vec3<f32>, @builtin(instance_index) body: u32) -> @builtin(position) vec4<f32> {
    return frame.lightProjection * vec4<f32>(bodyPosition(body) + qrot(bodyRotation(body), position), 1.0);
}
`;

const LIGHTING = `
@group(1) @binding(0) var shadowMap: texture_depth_2d;
@group(1) @binding(1) var shadowSampler: sampler_comparison;

// Part of the sun that reaches the world point: 0 in shadow, 1 in light. Nine samples make the edge soft.
fn sunlight(world: vec3<f32>, normal: vec3<f32>) -> f32 {
    let p = frame.lightProjection * vec4<f32>(world + normal * 0.004, 1.0);
    let uv = vec2<f32>(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
    let texel = 1.0 / ${SHADOW_SIZE}.0;
    var lit = 0.0;
    for (var y = -1; y <= 1; y++) {
        for (var x = -1; x <= 1; x++) {
            lit += textureSampleCompareLevel(shadowMap, shadowSampler, uv + vec2<f32>(f32(x), f32(y)) * texel, p.z - 0.0015);
        }
    }
    let inside = all(uv > vec2<f32>(0.0)) && all(uv < vec2<f32>(1.0)) && p.z < 1.0;
    return select(1.0, lit / 9.0, inside);
}

fn encode(colour: vec3<f32>) -> vec3<f32> {
    return pow(max(colour, vec3<f32>(0.0)), vec3<f32>(1.0 / 2.2));
}
`;

const BODIES = `
${COMMON}
${LIGHTING}
@group(0) @binding(2) var<storage, read> colours: array<vec4<f32>>;

struct Varyings {
    @builtin(position) clip: vec4<f32>,
    @location(0) world: vec3<f32>,
    @location(1) normal: vec3<f32>,
    @location(2) @interpolate(flat) body: u32,
}

@vertex
fn body_vertex(@location(0) position: vec3<f32>, @location(1) normal: vec3<f32>, @builtin(instance_index) body: u32) -> Varyings {
    let q = bodyRotation(body);
    let world = bodyPosition(body) + qrot(q, position);
    return Varyings(frame.viewProjection * vec4<f32>(world, 1.0), world, qrot(q, normal), body);
}

@fragment
fn body_fragment(in: Varyings) -> @location(0) vec4<f32> {
    let n = normalize(in.normal);
    let l = frame.toLight.xyz;
    let v = normalize(frame.eye.xyz - in.world);
    var albedo = colours[in.body].rgb;
    if (f32(in.body) == frame.pickPoint.w) { albedo = mix(albedo, frame.accent.rgb, 0.45); }
    let sun = max(dot(n, l), 0.0) * sunlight(in.world, n);
    let sky = mix(frame.light.z, frame.light.y, n.z * 0.5 + 0.5);
    let shine = pow(max(dot(n, normalize(l + v)), 0.0), 48.0) * 0.18 * sun;
    let rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.06;
    return vec4<f32>(encode(albedo * (sky + frame.light.x * sun) + shine + rim), 1.0);
}
`;

const GROUND = `
${COMMON}
${LIGHTING}

struct Varyings {
    @builtin(position) clip: vec4<f32>,
    @location(0) world: vec3<f32>,
}

// A square of the plane z = 0, large enough to reach the far plane.
@vertex
fn ground_vertex(@builtin(vertex_index) index: u32) -> Varyings {
    let corner = vec2<f32>(f32(index & 1u), f32((index >> 1u) & 1u)) * 2.0 - 1.0;
    let world = vec3<f32>(corner * 40.0, 0.0);
    return Varyings(frame.viewProjection * vec4<f32>(world, 1.0), world);
}

// Strength of the grid lines with the given spacing [m] at the point p; the lines keep a width of about one pixel.
fn grid(p: vec2<f32>, spacing: f32) -> f32 {
    let q = p / spacing;
    let width = fwidth(q);
    let line = abs(fract(q - 0.5) - 0.5) / max(width, vec2<f32>(1.0e-6));
    let fade = 1.0 - smoothstep(0.25, 0.6, max(width.x, width.y));   // no lines where they are closer than 2 pixels
    return (1.0 - min(min(line.x, line.y), 1.0)) * fade;
}

@fragment
fn ground_fragment(in: Varyings) -> @location(0) vec4<f32> {
    let lines = max(grid(in.world.xy, 0.1) * 0.45, grid(in.world.xy, 0.5));
    var colour = mix(frame.ground.rgb, frame.gridLine.rgb, lines * frame.gridLine.a);
    let sun = sunlight(in.world, vec3<f32>(0.0, 0.0, 1.0));
    colour *= mix(1.0 - frame.light.w, 1.0, sun);
    let distance = length(in.world.xy - frame.eye.xy);
    colour = mix(colour, frame.background.rgb, smoothstep(2.5, 14.0, distance));
    return vec4<f32>(encode(colour), 1.0);
}
`;

const TETHER = `
${COMMON}

// The line from the pulled point of the body to the target of the pull, 3 pixels wide.
@vertex
fn tether_vertex(@builtin(vertex_index) index: u32) -> @builtin(position) vec4<f32> {
    let body = u32(max(frame.pickPoint.w, 0.0));
    let head = frame.viewProjection * vec4<f32>(bodyPosition(body) + qrot(bodyRotation(body), frame.pickPoint.xyz), 1.0);
    let tail = frame.viewProjection * vec4<f32>(frame.pickTarget.xyz, 1.0);
    let a = head.xy / head.w;
    let b = tail.xy / tail.w;
    let along = normalize((b - a) * frame.viewport.xy + vec2<f32>(1.0e-6, 0.0));
    let across = vec2<f32>(-along.y, along.x) * 3.0 / frame.viewport.xy;
    var corners = array<vec2<f32>, 6>(vec2(0.0, -1.0), vec2(1.0, -1.0), vec2(0.0, 1.0), vec2(0.0, 1.0), vec2(1.0, -1.0), vec2(1.0, 1.0));
    let corner = corners[index];
    let p = mix(a, b, corner.x) + across * corner.y;
    return vec4<f32>(p, 0.0, 1.0);
}

@fragment
fn tether_fragment() -> @location(0) vec4<f32> {
    return vec4<f32>(pow(frame.accent.rgb, vec3<f32>(1.0 / 2.2)), 1.0);
}
`;

// Colours in sRGB hex; the shaders compute in linear light.
const PALETTE = { bunny: "#efe6d5", torus: "#e07a5f", rock: "#8d99ae", prism: "#81b29a", jack: "#f2cc8f", icosahedron: "#7f8fe0", link: "#4f5d75", plate: "#3d8b8b", bar: "#4a4e69", weight: "#c1666b" };
const THEMES = {
  light: { background: "#f6f5f2", ground: "#ecebe6", gridLine: "#b9b6ad", gridStrength: 0.55, accent: "#2f6fed", light: [0.95, 0.42, 0.26, 0.5] },
  dark: { background: "#14151a", ground: "#1c1e25", gridLine: "#4a4e5c", gridStrength: 0.6, accent: "#6ea3ff", light: [0.9, 0.3, 0.16, 0.6] },
};

function linear(hex, alpha = 1) {
  const channel = (i) => {
    const s = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return [channel(0), channel(1), channel(2), alpha];
}

export class Renderer {
  static async create(device, canvas, scene, solver) {
    const renderer = new Renderer(device, canvas, scene, solver);
    await renderer.#makePipelines();
    return renderer;
  }

  constructor(device, canvas, scene, solver) {
    this.device = device;
    this.canvas = canvas;
    this.scene = scene;
    this.solver = solver;
    this.context = canvas.getContext("webgpu");
    this.format = navigator.gpu.getPreferredCanvasFormat();
    this.context.configure({ device, format: this.format, alphaMode: "opaque" });
    this.theme = THEMES.light;
    this.toLight = [0.35, -0.25, 0.9].map((x, _, a) => x / Math.hypot(...a));

    // one vertex buffer and one index buffer for all shapes
    const shapes = scene.meta.shapes.map((_, i) => ({ vertices: scene.arrays[`shape${i}_render_vertices`], indices: scene.arrays[`shape${i}_render_indices`] }));
    const vertexCount = shapes.reduce((n, s) => n + s.vertices.length / 6, 0);
    const indexCount = shapes.reduce((n, s) => n + s.indices.length, 0);
    const vertices = new Float32Array(vertexCount * 6);
    const indices = new Uint32Array(indexCount);
    let vertexAt = 0, indexAt = 0;
    this.draws = shapes.map((shape) => {
      const draw = { firstIndex: indexAt, indexCount: shape.indices.length, baseVertex: vertexAt };
      vertices.set(shape.vertices, vertexAt * 6);
      indices.set(shape.indices, indexAt);
      vertexAt += shape.vertices.length / 6;
      indexAt += shape.indices.length;
      return draw;
    });
    this.vertexBuffer = device.createBuffer({ size: vertices.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
    this.indexBuffer = device.createBuffer({ size: indices.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(this.vertexBuffer, 0, vertices);
    device.queue.writeBuffer(this.indexBuffer, 0, indices);

    // one colour per body: the colour of its kind, with a small change of brightness from body to body
    const B = scene.meta.bodies;
    const colours = new Float32Array(B * 4);
    for (let b = 0; b < B; b++) {
      const kind = scene.meta.shapes[scene.arrays.body_shape[b]].kind;
      const shade = 0.88 + 0.24 * (((b * 7) % 5) / 4);
      colours.set(linear(PALETTE[kind] ?? "#bbbbbb").map((c, i) => (i < 3 ? c * shade : 1)), b * 4);
    }
    this.colourBuffer = device.createBuffer({ size: colours.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(this.colourBuffer, 0, colours);

    this.frameBuffer = device.createBuffer({ size: FRAME_SIZE, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.shadowTexture = device.createTexture({ size: [SHADOW_SIZE, SHADOW_SIZE], format: "depth32float", usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    this.shadowView = this.shadowTexture.createView();
    this.shadowSampler = device.createSampler({ compare: "less", magFilter: "linear", minFilter: "linear" });
    this.size = [0, 0];
  }

  async #makePipelines() {
    const { device, format } = this;
    const frame = { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: "uniform" } };
    const bodies = { binding: 1, visibility: GPUShaderStage.VERTEX, buffer: { type: "read-only-storage" } };
    const colours = { binding: 2, visibility: GPUShaderStage.FRAGMENT, buffer: { type: "read-only-storage" } };
    const sceneLayout = device.createBindGroupLayout({ entries: [frame, bodies, colours] });
    const shadowLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "depth" } },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "comparison" } },
      ],
    });
    this.sceneGroup = device.createBindGroup({
      layout: sceneLayout,
      entries: [
        { binding: 0, resource: { buffer: this.frameBuffer } },
        { binding: 1, resource: { buffer: this.solver.buffers.bodies } },
        { binding: 2, resource: { buffer: this.colourBuffer } },
      ],
    });
    this.shadowGroup = device.createBindGroup({
      layout: shadowLayout,
      entries: [
        { binding: 0, resource: this.shadowView },
        { binding: 1, resource: this.shadowSampler },
      ],
    });
    const module = async (label, code) => {
      const made = device.createShaderModule({ label, code });
      const errors = (await made.getCompilationInfo()).messages.filter((m) => m.type === "error");
      if (errors.length > 0) throw new Error(`The shader ${label} does not compile:\n${errors.map((m) => `${m.lineNum}:${m.linePos} ${m.message}`).join("\n")}`);
      return made;
    };
    const [shadow, body, ground, tether] = await Promise.all([module("shadow", SHADOW), module("bodies", BODIES), module("ground", GROUND), module("tether", TETHER)]);
    const vertexLayout = {
      arrayStride: 24,
      attributes: [
        { shaderLocation: 0, offset: 0, format: "float32x3" },
        { shaderLocation: 1, offset: 12, format: "float32x3" },
      ],
    };
    const mainLayout = device.createPipelineLayout({ bindGroupLayouts: [sceneLayout, shadowLayout] });
    const main = (label, vertex, fragment, extra = {}) =>
      device.createRenderPipelineAsync({
        label,
        layout: mainLayout,
        vertex,
        fragment: { ...fragment, targets: [{ format }] },
        multisample: { count: SAMPLES },
        depthStencil: { format: "depth24plus", depthWriteEnabled: true, depthCompare: "less" },
        ...extra,
      });
    [this.shadowPipeline, this.bodyPipeline, this.groundPipeline, this.tetherPipeline] = await Promise.all([
      device.createRenderPipelineAsync({
        label: "shadow",
        layout: device.createPipelineLayout({ bindGroupLayouts: [sceneLayout] }),
        vertex: { module: shadow, entryPoint: "shadow_vertex", buffers: [vertexLayout] },
        primitive: { cullMode: "none" },
        depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "less", depthBias: 2, depthBiasSlopeScale: 2.5 },
      }),
      main("bodies", { module: body, entryPoint: "body_vertex", buffers: [vertexLayout] }, { module: body, entryPoint: "body_fragment" }, { primitive: { cullMode: "none" } }),
      main("ground", { module: ground, entryPoint: "ground_vertex" }, { module: ground, entryPoint: "ground_fragment" }, { primitive: { topology: "triangle-strip" } }),
      main("tether", { module: tether, entryPoint: "tether_vertex" }, { module: tether, entryPoint: "tether_fragment" }, {
        depthStencil: { format: "depth24plus", depthWriteEnabled: false, depthCompare: "always" },
      }),
    ]);
  }

  /** `dark`: true for the dark colours. Returns the background as a CSS colour. */
  setTheme(dark) {
    this.theme = dark ? THEMES.dark : THEMES.light;
    return this.theme.background;
  }

  /** Match the drawing buffer to the size of the canvas on the page. Returns true when the size changed. */
  resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const limit = this.device.limits.maxTextureDimension2D;
    const width = Math.max(1, Math.min(limit, Math.round(this.canvas.clientWidth * ratio)));
    const height = Math.max(1, Math.min(limit, Math.round(this.canvas.clientHeight * ratio)));
    if (width === this.size[0] && height === this.size[1]) return false;
    this.size = [width, height];
    this.canvas.width = width;
    this.canvas.height = height;
    this.colourTexture?.destroy();
    this.depthTexture?.destroy();
    this.colourTexture = this.device.createTexture({ size: this.size, format: this.format, sampleCount: SAMPLES, usage: GPUTextureUsage.RENDER_ATTACHMENT });
    this.depthTexture = this.device.createTexture({ size: this.size, format: "depth24plus", sampleCount: SAMPLES, usage: GPUTextureUsage.RENDER_ATTACHMENT });
    this.colourView = this.colourTexture.createView();
    this.depthView = this.depthTexture.createView();
    return true;
  }

  get aspect() {
    return this.size[0] / Math.max(this.size[1], 1);
  }

  /** Draw one frame. `pick`: {body, point, target} of the pull; body -1 for no pull. */
  render(camera, pick) {
    const { device, theme } = this;
    const centre = [0, 0, 0.15];
    const lightEye = centre.map((c, i) => c + this.toLight[i] * 4);
    const lightProjection = multiply(orthographic(1.7, 1.7, 0.5, 8), lookAt(lightEye, centre, [0, 1, 0]));
    const data = new Float32Array(FRAME_SIZE / 4);
    data.set(camera.viewProjection(this.aspect), 0);
    data.set(lightProjection, 16);
    data.set([...camera.eye, 1], 32);
    data.set([...this.toLight, 0], 36);
    data.set(linear(theme.background), 40);
    data.set(linear(theme.ground), 44);
    data.set(linear(theme.gridLine, theme.gridStrength), 48);
    data.set(linear(theme.accent), 52);
    data.set([...pick.point, pick.body], 56);
    data.set([...pick.target, 0], 60);
    data.set([this.size[0], this.size[1], 0, 0], 64);
    data.set(theme.light, 68);
    device.queue.writeBuffer(this.frameBuffer, 0, data);

    const encoder = device.createCommandEncoder();
    const drawBodies = (pass) => {
      pass.setVertexBuffer(0, this.vertexBuffer);
      pass.setIndexBuffer(this.indexBuffer, "uint32");
      const shapeOf = this.scene.arrays.body_shape;
      for (let b = 0; b < shapeOf.length; b++) {
        const draw = this.draws[shapeOf[b]];
        pass.drawIndexed(draw.indexCount, 1, draw.firstIndex, draw.baseVertex, b); // the instance index is the body
      }
    };
    const shadow = encoder.beginRenderPass({
      colorAttachments: [],
      depthStencilAttachment: { view: this.shadowView, depthClearValue: 1, depthLoadOp: "clear", depthStoreOp: "store" },
    });
    shadow.setPipeline(this.shadowPipeline);
    shadow.setBindGroup(0, this.sceneGroup);
    drawBodies(shadow);
    shadow.end();

    const background = linear(theme.background).map((c) => c ** (1 / 2.2));
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: this.colourView,
          resolveTarget: this.context.getCurrentTexture().createView(),
          clearValue: { r: background[0], g: background[1], b: background[2], a: 1 },
          loadOp: "clear",
          storeOp: "discard",
        },
      ],
      depthStencilAttachment: { view: this.depthView, depthClearValue: 1, depthLoadOp: "clear", depthStoreOp: "discard" },
    });
    pass.setBindGroup(0, this.sceneGroup);
    pass.setBindGroup(1, this.shadowGroup);
    pass.setPipeline(this.bodyPipeline);
    drawBodies(pass);
    pass.setPipeline(this.groundPipeline);
    pass.draw(4);
    if (pick.body >= 0) {
      pass.setPipeline(this.tetherPipeline);
      pass.draw(6);
    }
    pass.end();
    device.queue.submit([encoder.finish()]);
  }
}
