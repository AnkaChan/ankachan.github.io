// The WGSL code of the NeIO rigid step. js/reference/solver.js is the plain version of the same step; each pass
// here names the part of the reference that it computes.
//
// Passes of one step, in order:
//   detect_pairs      pairs of bodies whose bounding spheres are near              (once)
//   detect_points     contact records of each pair: points against a distance field (once)
//   prepare_step      inertial target and start of the iterate                      (once)
//   gradient_body     forces at the iterate and gradient of each body               (each iteration)
//   iterate_body      network without scale head                                    (each iteration)
//   scale_and_update  network: scale head; pose update; history                     (each iteration)
//   finish_step       adaptive scale and velocities                                 (once)
//
// The step reads nothing back to the CPU. The step scales and the pair count are in storage buffers.

import { BODY, FIELD, LINK, SCALARS, SHAPE, STATIC, netLayout, wgslConstants } from "./layout.js";

const CONSTANTS = `
${wgslConstants("BODY", BODY)}
${wgslConstants("STATIC", STATIC)}
${wgslConstants("LINK", LINK)}
${wgslConstants("SHAPE", SHAPE)}
${wgslConstants("FIELD", { TORUS: FIELD.torus, HULL: FIELD.hull, CAPSULES: FIELD.capsules, GRID: FIELD.grid })}
${wgslConstants("SCALARS", SCALARS)}
const FLT_TINY: f32 = 1.17549435e-38;
const FAR: f32 = 1.0e9;
`;

const SIM_STRUCT = `
struct Sim {
    gravity: vec3<f32>,
    dt: f32,
    ke: f32,                  // contact stiffness [N/m]
    kd: f32,                  // contact damping [N s/m]
    mu: f32,                  // friction coefficient
    margin: f32,              // shape margin [m]
    frictionEpsilon: f32,     // slip speed below which friction is smoothed [m/s]
    detectionDistance: f32,   // a contact is recorded below this surface distance [m]
    bodyCount: u32,
    maxPairs: u32,
    pickPoint: vec3<f32>,     // pulled point in the frame of the pulled body
    pickBody: i32,            // -1: no pull
    pickTarget: vec3<f32>,    // world position that the point is pulled to
    pickStiffness: f32,       // acceleration per distance [1/s^2]
    pickDamping: f32,         // acceleration per speed [1/s]
    pickMaxAcceleration: f32, // [m/s^2]
    pointsMax: u32,           // record slots per body of a pair
    nodeCount: u32,           // nodes of the network: the bodies
    initialLogScale: vec2<f32>,
    carryRadius: f32,
    pad0: f32,
}
`;

const MATH = `
fn qrot(q: vec4<f32>, v: vec3<f32>) -> vec3<f32> {
    let t = 2.0 * cross(q.xyz, v);
    return v + q.w * t + cross(q.xyz, t);
}

fn qrotInv(q: vec4<f32>, v: vec3<f32>) -> vec3<f32> {
    let t = 2.0 * cross(q.xyz, v);
    return v - q.w * t + cross(q.xyz, t);
}

fn qmul(a: vec4<f32>, b: vec4<f32>) -> vec4<f32> {
    return vec4<f32>(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz));
}

fn qconj(q: vec4<f32>) -> vec4<f32> {
    return vec4<f32>(-q.xyz, q.w);
}

fn qnormalize(q: vec4<f32>) -> vec4<f32> {
    let l = length(q);
    if (l > 0.0) { return q / l; }
    return vec4<f32>(0.0);
}

// Rotation vector (axis times angle) of q, as wp.quat_to_axis_angle.
fn rotationVector(q: vec4<f32>) -> vec3<f32> {
    let l = length(q.xyz);
    if (l == 0.0) { return vec3<f32>(0.0); }
    let angle = 2.0 * atan2(l, abs(q.w));
    return q.xyz * (select(angle, -angle, q.w < 0.0) / l);
}

// True for a number that is not NaN and not infinite. A bit test: a compiler may assume that a float is finite.
fn isFinite(x: f32) -> bool {
    return (bitcast<u32>(x) & 0x7f800000u) != 0x7f800000u;
}

fn isFinite3(v: vec3<f32>) -> bool {
    return isFinite(v.x) && isFinite(v.y) && isFinite(v.z);
}

// The rotation inverse(a) b; its vector part is exactly zero for equal orientations (relative_rotation).
fn relativeRotation(a: vec4<f32>, b: vec4<f32>) -> vec4<f32> {
    var near = b;
    if (dot(a, b) < 0.0) { near = -b; }
    let d = near - a;
    return vec4<f32>(
        a.w * d.x - a.x * d.w - a.y * d.z + a.z * d.y,
        a.w * d.y + a.x * d.z - a.y * d.w - a.z * d.x,
        a.w * d.z - a.x * d.y + a.y * d.x - a.z * d.w,
        dot(a, near),
    );
}
`;

// The history of the optimizer: the gradients and the directions of the last iterations. A stored vector is fixed
// in the world, and the record has it in the frame of the body. So each pass that gives a body a new iterate
// (prepare_step, scale_and_update) also turns the stored vectors into the frame of that iterate
// (transport_rigid_history). The Python code does this at the start of the next iteration; here it is before, so
// that iterate_body only reads the history: the workgroup of a body also reads the history of its joint neighbours.
// A shader that includes this text declares `bodies` with write access.
const TRANSPORT = `
// Turn the stored vectors of the body b from the frame BODY_ROTATION into the frame q, and make q that frame.
fn transportHistory(b: u32, q: vec4<f32>) {
    let record = b * BODY_STRIDE;
    let at = record + BODY_ROTATION;
    let relative = relativeRotation(q, vec4<f32>(bodies[at], bodies[at + 1u], bodies[at + 2u], bodies[at + 3u]));
    // the history is the last part of the record; words that the network does not use are zero
    for (var c = record + BODY_HISTORY; c < record + BODY_STRIDE; c += 3u) {
        let v = qrot(relative, vec3<f32>(bodies[c], bodies[c + 1u], bodies[c + 2u]));
        bodies[c] = v.x;
        bodies[c + 1u] = v.y;
        bodies[c + 2u] = v.z;
    }
    bodies[at] = q.x;
    bodies[at + 1u] = q.y;
    bodies[at + 2u] = q.z;
    bodies[at + 3u] = q.w;
}
`;

// Readers of the per-body arrays. A shader that includes this text declares \`bodies\` and \`statics\`.
const BODY_READ = `
fn bodyVec3(b: u32, word: u32) -> vec3<f32> {
    let i = b * BODY_STRIDE + word;
    return vec3<f32>(bodies[i], bodies[i + 1u], bodies[i + 2u]);
}

fn bodyQuat(b: u32, word: u32) -> vec4<f32> {
    let i = b * BODY_STRIDE + word + 4u;
    return vec4<f32>(bodies[i], bodies[i + 1u], bodies[i + 2u], bodies[i + 3u]);
}

fn staticVec3(b: u32, word: u32) -> vec3<f32> {
    let i = b * STATIC_STRIDE + word;
    return vec3<f32>(statics[i], statics[i + 1u], statics[i + 2u]);
}

// Product of the 3x3 matrix at \`word\` of the static record (row major) and v.
fn staticMatVec(b: u32, word: u32, v: vec3<f32>) -> vec3<f32> {
    let i = b * STATIC_STRIDE + word;
    return vec3<f32>(
        dot(vec3<f32>(statics[i], statics[i + 1u], statics[i + 2u]), v),
        dot(vec3<f32>(statics[i + 3u], statics[i + 4u], statics[i + 5u]), v),
        dot(vec3<f32>(statics[i + 6u], statics[i + 7u], statics[i + 8u]), v),
    );
}
`;

const BODY_WRITE = `
fn setBodyVec3(b: u32, word: u32, v: vec3<f32>) {
    let i = b * BODY_STRIDE + word;
    bodies[i] = v.x;
    bodies[i + 1u] = v.y;
    bodies[i + 2u] = v.z;
}

fn setBodyPose(b: u32, word: u32, x: vec3<f32>, q: vec4<f32>) {
    let i = b * BODY_STRIDE + word;
    bodies[i] = x.x;
    bodies[i + 1u] = x.y;
    bodies[i + 2u] = x.z;
    bodies[i + 4u] = q.x;
    bodies[i + 5u] = q.y;
    bodies[i + 6u] = q.z;
    bodies[i + 7u] = q.w;
}
`;

// The distance fields; the same formulas as js/fields.js. A shader that includes this text declares \`geo\`.
const FIELDS = `
fn geoVec3(i: u32) -> vec3<f32> {
    return vec3<f32>(geo[i], geo[i + 1u], geo[i + 2u]);
}

// xyz: unit gradient of the distance (points out of the shape); w: signed distance of p to the surface.
fn fieldQuery(shape: u32, p: vec3<f32>) -> vec4<f32> {
    let s = shape * SHAPE_STRIDE;
    let kind = u32(geo[s + SHAPE_FIELD]);
    let data = u32(geo[s + SHAPE_DATA]);
    let count = u32(geo[s + SHAPE_DATA_COUNT]);
    let up = vec3<f32>(0.0, 0.0, 1.0);
    if (kind == FIELD_TORUS) {
        let ring = length(p.xy);
        let q0 = ring - geo[s + SHAPE_MAJOR];
        let q = length(vec2<f32>(q0, p.z));
        if (ring < 1.0e-12 || q < 1.0e-12) { return vec4<f32>(up, q - geo[s + SHAPE_MINOR]); }
        return vec4<f32>(q0 * p.xy / (ring * q), p.z / q, q - geo[s + SHAPE_MINOR]);
    }
    if (kind == FIELD_HULL) {
        var best = -3.0e38;
        var normal = up;
        for (var k = 0u; k < count; k++) {
            let n = geoVec3(data + 4u * k);
            let d = dot(n, p) - geo[data + 4u * k + 3u];
            if (d > best) {
                best = d;
                normal = n;
            }
        }
        return vec4<f32>(normal, best);
    }
    if (kind == FIELD_CAPSULES) {
        var best = vec4<f32>(up, 3.0e38);
        for (var k = 0u; k < count; k++) {
            let a = geoVec3(data + 7u * k);
            let ab = geoVec3(data + 7u * k + 3u) - a;
            let radius = geo[data + 7u * k + 6u];
            let ap = p - a;
            let t = clamp(dot(ap, ab) / dot(ab, ab), 0.0, 1.0);
            let d = ap - t * ab;
            let l = length(d);
            if (l - radius < best.w) {
                if (l > 1.0e-12) { best = vec4<f32>(d / l, l - radius); } else { best = vec4<f32>(up, -radius); }
            }
        }
        return best;
    }
    // grid: trilinear value and the gradient of the trilinear function
    let nx = u32(geo[s + SHAPE_GRID_SIZE]);
    let ny = u32(geo[s + SHAPE_GRID_SIZE + 1u]);
    let nz = u32(geo[s + SHAPE_GRID_SIZE + 2u]);
    let g = (p - geoVec3(s + SHAPE_GRID_ORIGIN)) / geo[s + SHAPE_GRID_SPACING];
    let top = vec3<f32>(f32(nx - 1u), f32(ny - 1u), f32(nz - 1u));
    if (!(all(g >= vec3<f32>(0.0)) && all(g <= top))) { return vec4<f32>(up, FAR); }
    let cell = min(vec3<u32>(floor(g)), vec3<u32>(nx - 2u, ny - 2u, nz - 2u));
    let f = g - vec3<f32>(cell);
    let i = data + (cell.z * ny + cell.y) * nx + cell.x;
    let j = i + nx * ny;
    let c000 = geo[i];
    let c100 = geo[i + 1u];
    let c010 = geo[i + nx];
    let c110 = geo[i + nx + 1u];
    let c001 = geo[j];
    let c101 = geo[j + 1u];
    let c011 = geo[j + nx];
    let c111 = geo[j + nx + 1u];
    let c00 = c000 + (c100 - c000) * f.x;
    let c10 = c010 + (c110 - c010) * f.x;
    let c01 = c001 + (c101 - c001) * f.x;
    let c11 = c011 + (c111 - c011) * f.x;
    let c0 = c00 + (c10 - c00) * f.y;
    let c1 = c01 + (c11 - c01) * f.y;
    let value = c0 + (c1 - c0) * f.z;
    let gradient = vec3<f32>(
        ((c100 - c000) * (1.0 - f.y) + (c110 - c010) * f.y) * (1.0 - f.z) + ((c101 - c001) * (1.0 - f.y) + (c111 - c011) * f.y) * f.z,
        (c10 - c00) * (1.0 - f.z) + (c11 - c01) * f.z,
        c1 - c0,
    );
    let l = length(gradient);
    if (l > 1.0e-12) { return vec4<f32>(gradient / l, value); }
    return vec4<f32>(up, value);
}
`;

const PAIRS_READ = `
struct Pairs {
    count: u32,
    pad0: u32,
    pad1: u32,
    pad2: u32,
    items: array<vec2<u32>>,
}
`;

// ---------------------------------------------------------------------------------------------- detection
// Reference: ReferenceSolver.detect, the sphere test. `links` is the table of packLinks.
export function detectPairs(links) {
  return `
${CONSTANTS}
${SIM_STRUCT}
const LINK_BODIES: u32 = ${links.BODIES}u;

struct Pairs {
    count: atomic<u32>,
    pad0: u32,
    pad1: u32,
    pad2: u32,
    items: array<vec2<u32>>,
}

@group(0) @binding(0) var<uniform> sim: Sim;
@group(0) @binding(1) var<storage, read> bodies: array<f32>;
@group(0) @binding(2) var<storage, read> statics: array<f32>;
@group(0) @binding(3) var<storage, read_write> pairs: Pairs;
@group(0) @binding(4) var<storage, read> links: array<f32>;

${BODY_READ}

// One thread per (a, b). The pair count is zero on entry; a pair gets the next free slot.
@compute @workgroup_size(8, 8)
fn detect_pairs(@builtin(global_invocation_id) gid: vec3<u32>) {
    let a = gid.x;
    let b = gid.y;
    if (a >= b || b >= sim.bodyCount) { return; }
    if (statics[a * STATIC_STRIDE + STATIC_INV_MASS] == 0.0 && statics[b * STATIC_STRIDE + STATIC_INV_MASS] == 0.0) { return; }
    // two bodies with a joint between them do not collide
    let joints = u32(links[LINK_BODIES + a * LINK_BODY_STRIDE + LINK_BODY_JOINTS]);
    let jointCount = u32(links[LINK_BODIES + a * LINK_BODY_STRIDE + LINK_BODY_JOINT_COUNT]);
    for (var j = 0u; j < jointCount; j++) {
        if (u32(links[joints + j * LINK_JOINT_STRIDE + LINK_OTHER]) == b) { return; }
    }
    let reach = statics[a * STATIC_STRIDE + STATIC_RADIUS] + statics[b * STATIC_STRIDE + STATIC_RADIUS] + sim.detectionDistance;
    let d = bodyVec3(a, BODY_POSE) - bodyVec3(b, BODY_POSE);
    if (dot(d, d) >= reach * reach) { return; }
    let slot = atomicAdd(&pairs.count, 1u);
    if (slot < sim.maxPairs) {
        pairs.items[slot] = vec2<u32>(a, b);
    }
}
`;
}

// Reference: ReferenceSolver.detect, the field test. A record is two vec4:
//   [0] xyz: the closest surface point of the other body, in its frame; w: 1 for a record in use, else 0
//   [1] xyz: the contact normal in the world, from the owner of the point to the other body
// Record index: (pair * 2 + side) * pointsMax + point; side 0 holds the points of the first body of the pair.
export const DETECT_POINTS = `
${CONSTANTS}
${SIM_STRUCT}
${PAIRS_READ}

@group(0) @binding(0) var<uniform> sim: Sim;
@group(0) @binding(1) var<storage, read> bodies: array<f32>;
@group(0) @binding(2) var<storage, read> statics: array<f32>;
@group(0) @binding(3) var<storage, read> geo: array<f32>;
@group(0) @binding(4) var<storage, read> pairs: Pairs;
@group(0) @binding(5) var<storage, read_write> records: array<vec4<f32>>;

${MATH}
${BODY_READ}
${FIELDS}

@compute @workgroup_size(64)
fn detect_points(@builtin(global_invocation_id) gid: vec3<u32>, @builtin(num_workgroups) groups: vec3<u32>) {
    let index = gid.x + gid.y * groups.x * 64u;
    let slots = sim.pointsMax;
    let pair = index / (2u * slots);
    if (pair >= min(pairs.count, sim.maxPairs)) { return; }
    let rest = index - pair * 2u * slots;
    let side = rest / slots;
    let point = rest - side * slots;
    let item = pairs.items[pair];
    let owner = select(item.x, item.y, side == 1u);
    let other = select(item.y, item.x, side == 1u);
    let shape = u32(statics[owner * STATIC_STRIDE + STATIC_SHAPE]) * SHAPE_STRIDE;
    if (point >= u32(geo[shape + SHAPE_POINT_COUNT])) {
        records[2u * index] = vec4<f32>(0.0);
        return;
    }
    let local = geoVec3(u32(geo[shape + SHAPE_POINTS]) + 3u * point);
    let world = bodyVec3(owner, BODY_POSE) + qrot(bodyQuat(owner, BODY_POSE), local);
    let otherQ = bodyQuat(other, BODY_POSE);
    let inOther = qrotInv(otherQ, world - bodyVec3(other, BODY_POSE));
    let field = fieldQuery(u32(statics[other * STATIC_STRIDE + STATIC_SHAPE]), inOther);
    if (!(field.w < sim.detectionDistance)) {
        records[2u * index] = vec4<f32>(0.0);
        return;
    }
    records[2u * index] = vec4<f32>(inOther - field.w * field.xyz, 1.0);
    records[2u * index + 1u] = vec4<f32>(-qrot(otherQ, field.xyz), 0.0);
}
`;

// ------------------------------------------------------------------------------------------- step start
const INTEGRATE = `
struct Pose {
    x: vec3<f32>,
    q: vec4<f32>,
}

// Free motion of body b over dt, as integrate_rigid_body of Newton (reference: integrateBody).
fn integrateBody(b: u32, x0: vec3<f32>, r0: vec4<f32>, v0: vec3<f32>, w0: vec3<f32>, force: vec3<f32>, torque: vec3<f32>, gravity: vec3<f32>, dt: f32) -> Pose {
    let com = staticVec3(b, STATIC_COM);
    let invMass = statics[b * STATIC_STRIDE + STATIC_INV_MASS];
    let xCom = x0 + qrot(r0, com);
    let v1 = v0 + (force * invMass + gravity) * dt;
    let x1 = xCom + v1 * dt;
    let wb = qrotInv(r0, w0);
    let tb = qrotInv(r0, torque) - cross(wb, staticMatVec(b, STATIC_INERTIA, wb));
    let w1 = qrot(r0, wb + staticMatVec(b, STATIC_INV_INERTIA, tb) * dt);
    let r1 = qnormalize(r0 + qmul(vec4<f32>(w1, 0.0), r0) * (0.5 * dt));
    return Pose(x1 - qrot(r1, com), r1);
}
`;

// Reference: the start of ReferenceSolver.step, with initialization = "inertia-adaptive".
export const PREPARE_STEP = `
${CONSTANTS}
${SIM_STRUCT}

@group(0) @binding(0) var<uniform> sim: Sim;
@group(0) @binding(1) var<storage, read_write> bodies: array<f32>;
@group(0) @binding(2) var<storage, read> statics: array<f32>;
@group(0) @binding(3) var<storage, read_write> scalars: array<f32>;

${MATH}
${BODY_READ}
${BODY_WRITE}
${INTEGRATE}
${TRANSPORT}

@compute @workgroup_size(64)
fn prepare_step(@builtin(global_invocation_id) gid: vec3<u32>) {
    let b = gid.x;
    if (b == 0u) {
        // The step scale of the last step, brought back into its carry bounds.
        for (var s = 0u; s < 2u; s++) {
            let start = sim.initialLogScale[s];
            scalars[SCALARS_LOG_SCALE + s] = clamp(scalars[SCALARS_LOG_SCALE + s], start - sim.carryRadius, start + sim.carryRadius);
        }
    }
    if (b >= sim.bodyCount) { return; }
    let x = bodyVec3(b, BODY_POSE);
    let q = bodyQuat(b, BODY_POSE);
    let v = bodyVec3(b, BODY_VELOCITY);
    let w = bodyVec3(b, BODY_VELOCITY + 3u);
    setBodyPose(b, BODY_POSE_PREV, x, q);
    setBodyVec3(b, BODY_START_VELOCITY, v);
    setBodyVec3(b, BODY_START_VELOCITY + 3u, w);
    let mass = statics[b * STATIC_STRIDE + STATIC_MASS];
    if (statics[b * STATIC_STRIDE + STATIC_INV_MASS] == 0.0) {
        setBodyPose(b, BODY_TARGET, x, q);
        return;
    }

    // The pull of the pointer: a spring and a damper on one point of the body, as an external force and torque.
    var force = vec3<f32>(0.0);
    var torque = vec3<f32>(0.0);
    if (i32(b) == sim.pickBody) {
        let offset = qrot(q, sim.pickPoint - staticVec3(b, STATIC_COM));
        let point = x + qrot(q, sim.pickPoint);
        let pointVelocity = v + cross(w, offset);
        var acceleration = sim.pickStiffness * (sim.pickTarget - point) - sim.pickDamping * pointVelocity;
        let size = length(acceleration);
        if (size > sim.pickMaxAcceleration) { acceleration *= sim.pickMaxAcceleration / size; }
        force = mass * acceleration;
        torque = cross(offset, force);
    }

    let goal = integrateBody(b, x, q, v, w, force, torque, sim.gravity, sim.dt);
    setBodyPose(b, BODY_TARGET, goal.x, goal.q);
    // The iterate starts with a part of gravity. With all of it, the start is the target, bit for bit.
    let adaptive = bodies[b * BODY_STRIDE + BODY_ADAPTIVE];
    var first = goal;
    if (adaptive != 1.0) { first = integrateBody(b, x, q, v, w, force, torque, sim.gravity * adaptive, sim.dt); }
    setBodyPose(b, BODY_POSE, first.x, first.q);
    transportHistory(b, first.q);
}
`;

// Reference: the end of ReferenceSolver.step.
export const FINISH_STEP = `
${CONSTANTS}
${SIM_STRUCT}

@group(0) @binding(0) var<uniform> sim: Sim;
@group(0) @binding(1) var<storage, read_write> bodies: array<f32>;
@group(0) @binding(2) var<storage, read> statics: array<f32>;

${MATH}
${BODY_READ}
${BODY_WRITE}

@compute @workgroup_size(64)
fn finish_step(@builtin(global_invocation_id) gid: vec3<u32>) {
    let b = gid.x;
    if (b >= sim.bodyCount) { return; }
    let com = staticVec3(b, STATIC_COM);
    let q = bodyQuat(b, BODY_POSE);
    let qStart = bodyQuat(b, BODY_POSE_PREV);
    let v = (bodyVec3(b, BODY_POSE) + qrot(q, com) - bodyVec3(b, BODY_POSE_PREV) - qrot(qStart, com)) / sim.dt;
    let gg = dot(sim.gravity, sim.gravity);
    var adaptive = 0.0;
    if (gg != 0.0 && statics[b * STATIC_STRIDE + STATIC_INV_MASS] != 0.0) {
        let acceleration = (v - bodyVec3(b, BODY_START_VELOCITY)) / sim.dt;
        adaptive = clamp(dot(acceleration, sim.gravity) / gg, 0.0, 1.0);
    }
    bodies[b * BODY_STRIDE + BODY_ADAPTIVE] = adaptive;
    // angular velocity from the two orientations, as newton.math.quat_velocity
    let q1 = qnormalize(q);
    var q0 = qnormalize(qStart);
    if (dot(q1, q0) < 0.0) { q0 = -q0; }
    let w = rotationVector(qnormalize(qmul(q1, qconj(q0)))) / sim.dt;
    setBodyVec3(b, BODY_VELOCITY, v);
    setBodyVec3(b, BODY_VELOCITY + 3u, w);
    bodies[b * BODY_STRIDE + BODY_SPEED] = length(v);
}
`;
// ------------------------------------------------------------------------------------------------ forces
// The contact forces and the helpers of the gradient; the same formulas as ReferenceSolver.evaluateForces.
const FORCES = `
// Pose of a body now and at the step start, and its centre of mass in the world.
struct Frame {
    x: vec3<f32>,
    q: vec4<f32>,
    xPrev: vec3<f32>,
    qPrev: vec4<f32>,
    com: vec3<f32>,
}

fn frameOf(b: u32) -> Frame {
    let x = bodyVec3(b, BODY_POSE);
    let q = bodyQuat(b, BODY_POSE);
    return Frame(x, q, bodyVec3(b, BODY_POSE_PREV), bodyQuat(b, BODY_POSE_PREV), x + qrot(q, staticVec3(b, STATIC_COM)));
}

struct Wrench {
    force: vec3<f32>,
    torque: vec3<f32>,
    loaded: f32,
}

// Friction factor of Newton: 1 / u above eps, a line with the same value and slope below.
fn coulombScale(u: f32, eps: f32) -> f32 {
    if (u > eps && u > 0.0) { return 1.0 / u; }
    if (eps > 0.0) { return (-u / eps + 2.0) / eps; }
    return 0.0;
}

// Normal force and friction force of one contact (body_body_contact of the NeIO kernels). The normal n points from
// body A to body B; the forces returned act on body B. xsA, xsB: the two contact points now; slip: the motion of
// the anchor of B relative to the anchor of A over the step; approach: rate of the gap [m/s].
fn contactForces(n: vec3<f32>, penetration: f32, approach: f32, slipIn: vec3<f32>) -> array<vec3<f32>, 2> {
    let load = sim.ke * penetration;
    var normalForce = load * n;
    if (sim.kd > 0.0 && approach < 0.0) { normalForce -= sim.kd * approach * n; }
    let slip = slipIn - n * dot(n, slipIn);
    let u = length(slip);
    var friction = vec3<f32>(0.0);
    if (sim.mu > 0.0 && u > 0.0) { friction = -sim.mu * load * coulombScale(u, sim.frictionEpsilon * sim.dt) * slip; }
    return array<vec3<f32>, 2>(normalForce, friction);
}

// Contact of the point p0 of the body A with the ground z = 0: force and torque on A.
fn groundContact(A: Frame, p0: vec3<f32>) -> Wrench {
    let xsA = A.x + qrot(A.q, p0);
    let penetration = 2.0 * sim.margin - xsA.z;
    if (!(penetration > 0.0)) { return Wrench(vec3<f32>(0.0), vec3<f32>(0.0), 0.0); }
    let n = vec3<f32>(0.0, 0.0, -1.0);
    let anchor = p0 + qrotInv(A.qPrev, n * sim.margin);
    let xcA = A.x + qrot(A.q, anchor);
    let xcAPrev = A.xPrev + qrot(A.qPrev, anchor);
    let xsAPrev = A.xPrev + qrot(A.qPrev, p0);
    let approach = dot(n, -(xsA - xsAPrev)) / sim.dt;
    let f = contactForces(n, penetration, approach, -(xcA - xcAPrev));
    return Wrench(-(f[0] + f[1]), cross(xsA - A.com, -f[0]) + cross(xcA - A.com, -f[1]), 1.0);
}

// Contact record between the point p0 of A and the point p1 of B: force and torque on A (onA) or on B.
fn pairContact(A: Frame, B: Frame, p0: vec3<f32>, p1: vec3<f32>, n: vec3<f32>, onA: bool) -> Wrench {
    let xsA = A.x + qrot(A.q, p0);
    let xsB = B.x + qrot(B.q, p1);
    let penetration = 2.0 * sim.margin - dot(n, xsB - xsA);
    if (!(penetration > 0.0)) { return Wrench(vec3<f32>(0.0), vec3<f32>(0.0), 0.0); }
    let anchorA = p0 + qrotInv(A.qPrev, n * sim.margin);
    let anchorB = p1 - qrotInv(B.qPrev, n * sim.margin);
    let xcA = A.x + qrot(A.q, anchorA);
    let xcB = B.x + qrot(B.q, anchorB);
    let moveA = xcA - (A.xPrev + qrot(A.qPrev, anchorA));
    let moveB = xcB - (B.xPrev + qrot(B.qPrev, anchorB));
    let approach = dot(n, (xsB - (B.xPrev + qrot(B.qPrev, p1))) - (xsA - (A.xPrev + qrot(A.qPrev, p0)))) / sim.dt;
    let f = contactForces(n, penetration, approach, moveB - moveA);
    // Each of the two bodies counts one half of the contact, so the sum over the bodies is the number of contacts.
    if (onA) {
        return Wrench(-(f[0] + f[1]), cross(xsA - A.com, -f[0]) + cross(xcA - A.com, -f[1]), 0.5);
    }
    return Wrench(f[0] + f[1], cross(xsB - B.com, f[0]) + cross(xcB - B.com, f[1]), 0.5);
}

`;

// The number helpers of the network inputs.
const NUMBERS = `
fn softClip(x: f32) -> f32 {
    // tanh(10) is 1 in float32: the bound keeps the argument in the range that every device evaluates
    return SOFT_CLIP * tanh(clamp(x / SOFT_CLIP, -10.0, 10.0));
}

fn atLeast(value: f32, lower: f32) -> f32 {
    if (value < lower) { return lower; }
    return value;
}

fn largestMagnitude(v: vec3<f32>) -> f32 {
    return max(max(abs(v.x), abs(v.y)), abs(v.z));
}
`;

// ----------------------------------------------------------------------------------------- dense layers
// The helpers of a pass that computes dense layers with one thread per channel. The pass declares:
//   weights  array<vec4<f32>>            the weights buffer (see packWeights)
//   stage    array<f32, WIDTH>           workgroup: the input of a layer, one channel per thread
//   act      array<vec4<f32>, QUARTER>   workgroup: the same input as vec4
const DENSE = `
// One number of the weights buffer; for a bias or a norm weight. \`i\` counts words.
fn weight(i: u32) -> f32 {
    return weights[i / 4u][i % 4u];
}

// One output of a dense layer on the shared input: bias + the dot product of a weight row and the input.
// \`row\` is the index of the first vec4 of the row; \`count\` is the number of vec4 in the row.
fn dense(row: u32, bias: f32, count: u32) -> f32 {
    var sum = bias;
    for (var i = 0u; i < count; i++) { sum += dot(act[i], weights[row + i]); }
    return sum;
}

// Thread k < QUARTER makes the vec4 k of the shared input from the channels 4k to 4k + 3.
fn packInput(lane: u32) {
    if (lane < QUARTER) { act[lane] = vec4<f32>(stage[4u * lane], stage[4u * lane + 1u], stage[4u * lane + 2u], stage[4u * lane + 3u]); }
}

// Make \`value\` the channel \`lane\` of the shared input. The first barrier waits for the threads that read the old
// input. Two threads must not write parts of one vec4, so each thread writes its channel to \`stage\`, and a
// quarter of the threads then pack the channels.
fn share(value: f32, lane: u32) {
    workgroupBarrier();
    stage[lane] = value;
    workgroupBarrier();
    packInput(lane);
    workgroupBarrier();
}
`;

// ------------------------------------------------------------------------------------------- gradient
// Reference: ReferenceSolver.evaluateForces and the gradient of ReferenceSolver.iterate.
//
// One workgroup per body. Each thread sums a part of the contacts of the body, and a tree adds the parts in a
// fixed order. Thread 0 adds the inertia term and the joints, and writes the gradient of the body in its frame.
// A joint reads the pose of the other body; the pass does not change a pose.
// `links` is the table of packLinks.
export function gradientBody(settings, links) {
  const width = settings.width; // the same thread count as iterate_body: the sum has the same order
  let fold = 1; // the largest power of two that is not more than the width
  while (fold * 2 <= width) fold *= 2;
  return `
${CONSTANTS}
${SIM_STRUCT}
${PAIRS_READ}
const WIDTH: u32 = ${width}u;
const FOLD: u32 = ${fold}u;
const LINK_BODIES: u32 = ${links.BODIES}u;     // word offset of the body table in \`links\`

@group(0) @binding(0) var<uniform> sim: Sim;
@group(0) @binding(1) var<storage, read_write> bodies: array<f32>;
@group(0) @binding(2) var<storage, read> statics: array<f32>;
@group(0) @binding(3) var<storage, read> geo: array<f32>;
@group(0) @binding(4) var<storage, read> pairs: Pairs;
@group(0) @binding(5) var<storage, read> records: array<vec4<f32>>;
@group(0) @binding(6) var<storage, read> links: array<f32>;       // objects and joints

${MATH}
${BODY_READ}
${FORCES}
fn linkVec3(i: u32) -> vec3<f32> {
    return vec3<f32>(links[i], links[i + 1u], links[i + 2u]);
}

fn linkQuat(i: u32) -> vec4<f32> {
    return vec4<f32>(links[i], links[i + 1u], links[i + 2u], links[i + 3u]);
}

// Torque [N m] of the rotation spring of a joint on its parent, world frame; the child gets the opposite torque.
// The argument joint is the word offset of a joint record. Reference: jointTorque of js/reference/solver.js.
fn jointTorque(qParent: vec4<f32>, qChild: vec4<f32>, joint: u32) -> vec3<f32> {
    let frameChild = qmul(qChild, linkQuat(joint + LINK_CHILD_FRAME));
    let kappa = rotationVector(qmul(qconj(qmul(qParent, linkQuat(joint + LINK_PARENT_FRAME))), frameChild));
    let axis = linkVec3(joint + LINK_AXIS);
    let held = kappa - axis * dot(kappa, axis);   // a hinge is free about its axis
    let turned = cross(kappa, held);
    let local = held - 0.5 * turned + cross(kappa, turned) / 12.0;
    return links[joint + LINK_ANGULAR_STIFFNESS] * qrot(frameChild, local);
}

var<workgroup> partForce: array<vec4<f32>, ${width}>;   // xyz force, w number of loaded contacts
var<workgroup> partTorque: array<vec4<f32>, ${width}>;

// The part of the contact force and torque on the body b that this thread sums: the points p with
// p % WIDTH == lane. w of the force: the number of contacts with a load.
fn contactPart(b: u32, own: Frame, lane: u32) -> array<vec4<f32>, 2> {
    var force = vec3<f32>(0.0);
    var torque = vec3<f32>(0.0);
    var loaded = 0.0;
    let shape = u32(statics[b * STATIC_STRIDE + STATIC_SHAPE]) * SHAPE_STRIDE;
    let pointCount = u32(geo[shape + SHAPE_POINT_COUNT]);
    let points = u32(geo[shape + SHAPE_POINTS]);
    // ground: every surface point of the body
    if (own.x.z - statics[b * STATIC_STRIDE + STATIC_RADIUS] < 2.0 * sim.margin) {
        for (var p = lane; p < pointCount; p += WIDTH) {
            let i = points + 3u * p;
            let w = groundContact(own, vec3<f32>(geo[i], geo[i + 1u], geo[i + 2u]));
            force += w.force;
            torque += w.torque;
            loaded += w.loaded;
        }
    }
    // the records of every pair that has this body
    let pairCount = min(pairs.count, sim.maxPairs);
    for (var pair = 0u; pair < pairCount; pair++) {
        let item = pairs.items[pair];
        if (item.x != b && item.y != b) { continue; }
        for (var side = 0u; side < 2u; side++) {
            let owner = select(item.x, item.y, side == 1u);   // body of the point p0
            let other = select(item.y, item.x, side == 1u);
            let onA = owner == b;
            var A = own;
            var B = own;
            if (onA) { B = frameOf(other); } else { A = frameOf(owner); }
            let ownerShape = u32(statics[owner * STATIC_STRIDE + STATIC_SHAPE]) * SHAPE_STRIDE;
            let ownerCount = u32(geo[ownerShape + SHAPE_POINT_COUNT]);
            let ownerPoints = u32(geo[ownerShape + SHAPE_POINTS]);
            let base = (pair * 2u + side) * sim.pointsMax;
            for (var p = lane; p < ownerCount; p += WIDTH) {
                let record = records[2u * (base + p)];
                if (record.w == 0.0) { continue; }
                let i = ownerPoints + 3u * p;
                let w = pairContact(A, B, vec3<f32>(geo[i], geo[i + 1u], geo[i + 2u]), record.xyz, records[2u * (base + p) + 1u].xyz, onA);
                force += w.force;
                torque += w.torque;
                loaded += w.loaded;
            }
        }
    }
    return array<vec4<f32>, 2>(vec4<f32>(force, loaded), vec4<f32>(torque, 0.0));
}

// The gradient of the body b in its frame, [translation, rotation], from the sum of its contact forces
// (evaluate_rigid_gradient). The other terms: inertia and joints.
fn bodyGradient(b: u32, own: Frame, contactForce: vec3<f32>, contactTorque: vec3<f32>) -> array<vec3<f32>, 2> {
    if (statics[b * STATIC_STRIDE + STATIC_INV_MASS] == 0.0) { return array<vec3<f32>, 2>(vec3<f32>(0.0), vec3<f32>(0.0)); }
    let q = own.q;
    // inertia: the pull to the inertial target (evaluate_body_inertia_force)
    let invDt2 = 1.0 / (sim.dt * sim.dt);
    let targetQ = bodyQuat(b, BODY_TARGET);
    let comTarget = bodyVec3(b, BODY_TARGET) + qrot(targetQ, staticVec3(b, STATIC_COM));
    // relativeRotation gives a vector part of exactly zero when the iterate is at the target. A quaternion
    // product can leave rounding noise there, and the division of the gradient by its size would make that
    // noise a large network input.
    let delta = relativeRotation(q, targetQ);
    var force = contactForce + (comTarget - own.com) * (statics[b * STATIC_STRIDE + STATIC_MASS] * invDt2);
    var torque = contactTorque + qrot(q, staticMatVec(b, STATIC_INERTIA, rotationVector(delta) * invDt2));
    // joints: a spring pulls the anchor of this body to the anchor of the other body; a fixed joint and a hinge also
    // have a rotation spring (accumulate_joint_force)
    let joints = u32(links[LINK_BODIES + b * LINK_BODY_STRIDE + LINK_BODY_JOINTS]);
    let jointCount = u32(links[LINK_BODIES + b * LINK_BODY_STRIDE + LINK_BODY_JOINT_COUNT]);
    for (var j = 0u; j < jointCount; j++) {
        let joint = joints + j * LINK_JOINT_STRIDE;
        let other = u32(links[joint + LINK_OTHER]);
        let anchor = own.x + qrot(q, linkVec3(joint + LINK_ANCHOR));
        let otherQ = bodyQuat(other, BODY_POSE);
        let otherAnchor = bodyVec3(other, BODY_POSE) + qrot(otherQ, linkVec3(joint + LINK_OTHER_ANCHOR));
        let pull = links[joint + LINK_STIFFNESS] * (otherAnchor - anchor);
        force += pull;
        torque += cross(anchor - own.com, pull);
        if (links[joint + LINK_ANGULAR_STIFFNESS] > 0.0) {
            if (links[joint + LINK_ROLE] > 0.0) {
                torque += jointTorque(q, otherQ, joint);
            } else {
                torque -= jointTorque(otherQ, q, joint);
            }
        }
    }
    return array<vec3<f32>, 2>(-qrotInv(q, force), -qrotInv(q, torque));
}

@compute @workgroup_size(${width})
fn gradient_body(@builtin(workgroup_id) group: vec3<u32>, @builtin(local_invocation_index) lane: u32) {
    let b = group.x;   // the dispatch has one workgroup per body
    let own = frameOf(b);
    let part = contactPart(b, own, lane);
    partForce[lane] = part[0];
    partTorque[lane] = part[1];
    workgroupBarrier();
    // sum of the parts in a fixed order: fold the threads above FOLD, then halve
    if (lane + FOLD < WIDTH) {
        partForce[lane] += partForce[lane + FOLD];
        partTorque[lane] += partTorque[lane + FOLD];
    }
    workgroupBarrier();
    for (var stride = FOLD / 2u; stride > 0u; stride /= 2u) {
        if (lane < stride) {
            partForce[lane] += partForce[lane + stride];
            partTorque[lane] += partTorque[lane + stride];
        }
        workgroupBarrier();
    }
    if (lane == 0u) {
        let gradient = bodyGradient(b, own, partForce[0].xyz, partTorque[0].xyz);
        let record = b * BODY_STRIDE;
        bodies[record + BODY_CONTACTS] = partForce[0].w;
        for (var c = 0u; c < 3u; c++) {
            bodies[record + BODY_GRADIENT + c] = gradient[0][c];
            bodies[record + BODY_GRADIENT + 3u + c] = gradient[1][c];
        }
    }
}
`;
}

// ---------------------------------------------------------------------------------------------- network
// Reference: the second half of ReferenceSolver.iterate up to the network, and Network.forward of
// js/reference/network.js without the scale head.
//
// One workgroup per body, with one thread per channel of the network.
//   1. Thread 0 computes the RMS of the gradient over the bodies of the object of this body. An object is an
//      articulation, or one body that is in no articulation. gradient_body wrote the gradient of each body.
//   2. Encoder and first norm of this body and of each body that has a joint with it: thread 0 writes the network
//      inputs, then thread c computes channel c of each layer. The threads share the input of a layer in `act`.
//   3. Block and direction head of this body. The block starts with the mean of the results of stage 2.
// A free body is an object of its own with no joint: it does each stage one time.
//
// A body of an articulation needs the encoder result of its joint neighbours in stage 3. The workgroup of the
// neighbour computes this result, but a workgroup cannot wait for another workgroup in one pass. So the workgroup
// computes the encoder of each neighbour again: a body with two joints computes three encoders.
// A workgroup writes only the record of its own body in `net`. The history is in the frame of the iterate before
// the pass starts (prepare_step, scale_and_update), so that the workgroup of a neighbour can read it.
//
// Speed: the work of a pass is about 400 000 multiply-adds per body, and the memory reads are its cost. So the
// inner loop reads four weights and four inputs at a time: a row of a weight matrix is an array of vec4, the
// shared input is an array of vec4, and one loop pass is one dot product. On an integrated GPU this is four times
// as fast as a loop over scalars. One thread per channel gives the GPU enough threads to stay busy.
// `links` is the table of packLinks.
export function iterateBody(weightConstants, settings, links) {
  const width = settings.width;
  const tiles = 4; // the wide layer of the block has 4 * WIDTH channels; one tile is WIDTH of them
  const parts = 16; // threads that add a part of a sum over the channels
  if (width % parts !== 0 || width % 4 !== 0) throw new Error(`The network width ${width} is not a multiple of 4 and ${parts}`);
  let fold = 1; // the largest power of two that is not more than the width
  while (fold * 2 <= width) fold *= 2;
  return `
${CONSTANTS}
${weightConstants}
${wgslConstants("NET", netLayout(settings))}
const WIDTH: u32 = ${width}u;
const QUARTER: u32 = ${width / 4}u;   // vec4 in a row of WIDTH weights
const INPUTS: u32 = ${settings.input_size}u;
const INPUTS4: u32 = ${Math.ceil(settings.input_size / 4)}u;   // vec4 in a row of INPUTS weights
const STORED: u32 = ${settings.input_size - 6}u;   // words of the history of a body
const TILES: u32 = ${tiles}u;
const PARTS: u32 = ${parts}u;
const CHUNK: u32 = ${width / parts}u;
const FOLD: u32 = ${fold}u;
const SOFT_CLIP: f32 = 10.0;
const INV_SQRT2: f32 = 0.7071067811865475;
const LINK_BODIES: u32 = ${links.BODIES}u;     // word offset of the body table in \`links\`

@group(0) @binding(0) var<storage, read> bodies: array<f32>;
@group(0) @binding(1) var<storage, read> statics: array<f32>;
@group(0) @binding(2) var<storage, read> weights: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> net: array<f32>;   // per body: inputs, direction, hidden state
@group(0) @binding(4) var<storage, read> links: array<f32>;       // objects and joints

${NUMBERS}

// Translation part (0) or rotation part (1) of the gradient of the body b; gradient_body wrote it.
fn gradientPart(b: u32, part: u32) -> vec3<f32> {
    let i = b * BODY_STRIDE + BODY_GRADIENT + 3u * part;
    return vec3<f32>(bodies[i], bodies[i + 1u], bodies[i + 2u]);
}

var<workgroup> stage: array<f32, ${width}>;             // the input of a layer, one channel per thread
var<workgroup> act: array<vec4<f32>, ${width / 4}>;     // the same input as vec4, for the dot products
var<workgroup> tile: array<vec4<f32>, ${width / 4}>;    // one tile of the wide layer
var<workgroup> partMean: array<f32, ${parts}>;
var<workgroup> partVariance: array<f32, ${parts}>;

fn silu(x: f32) -> f32 {
    return x / (1.0 + exp(-x));
}

// GELU with the erf formula 7.1.26 of Abramowitz and Stegun, as the reference.
fn gelu(x: f32) -> f32 {
    let z = x * INV_SQRT2;
    let a = abs(z);
    let t = 1.0 / (1.0 + 0.3275911 * a);
    let poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
    var erf = 1.0;
    if (a < 6.0) { erf = 1.0 - poly * exp(-a * a); }
    if (z < 0.0) { erf = -erf; }
    return 0.5 * x * (1.0 + erf);
}

${DENSE}

// Layer norm of the shared input, for the channel \`lane\`; \`value\` is stage[lane]. The first PARTS threads each add
// a part of the sum over the channels, then every thread adds the parts.
fn layerNorm(value: f32, lane: u32, scale: u32, bias: u32) -> f32 {
    if (lane < PARTS) {
        var sum = 0.0;
        for (var k = 0u; k < CHUNK; k++) { sum += stage[lane * CHUNK + k]; }
        partMean[lane] = sum;
    }
    workgroupBarrier();
    var mean = 0.0;
    for (var k = 0u; k < PARTS; k++) { mean += partMean[k]; }
    mean /= f32(WIDTH);
    if (lane < PARTS) {
        var sum = 0.0;
        for (var k = 0u; k < CHUNK; k++) {
            let d = stage[lane * CHUNK + k] - mean;
            sum = fma(d, d, sum);
        }
        partVariance[lane] = sum;
    }
    workgroupBarrier();
    var variance = 0.0;
    for (var k = 0u; k < PARTS; k++) { variance += partVariance[k]; }
    return (value - mean) * inverseSqrt(variance / f32(WIDTH) + 1.0e-5) * weight(scale + lane) + weight(bias + lane);
}

@compute @workgroup_size(${width})
fn iterate_body(@builtin(workgroup_id) group: vec3<u32>, @builtin(local_invocation_index) lane: u32) {
    // The dispatch has one workgroup per body. The loops below have barriers. Their bounds are the same for all
    // threads, because they come from a buffer that the pass only reads.
    let b = group.x;
    let entry = LINK_BODIES + b * LINK_BODY_STRIDE;
    let joints = u32(links[entry + LINK_BODY_JOINTS]);
    let jointCount = u32(links[entry + LINK_BODY_JOINT_COUNT]);
    let object = u32(links[entry + LINK_BODY_OBJECT]) * LINK_OBJECT_STRIDE;
    let first = u32(links[object + LINK_FIRST]);
    let count = u32(links[object + LINK_COUNT]);
    // ---- 1. RMS of each part of the gradient over the free bodies of the object (accumulate_scaled_squares,
    // object_rms). The division by the largest magnitude keeps the squares in the range of float32.
    var rms = vec2<f32>(1.0);
    if (lane == 0u) {
        var peak = vec2<f32>(0.0);
        for (var k = 0u; k < count; k++) {
            peak = max(peak, vec2<f32>(largestMagnitude(gradientPart(first + k, 0u)), largestMagnitude(gradientPart(first + k, 1u))));
        }
        var squares = vec2<f32>(0.0);
        for (var k = 0u; k < count; k++) {
            for (var part = 0u; part < 2u; part++) {
                var divisor = peak[part];
                if (!(divisor > 0.0)) { divisor = 1.0; }
                let scaled = gradientPart(first + k, part) / divisor;
                squares[part] += dot(scaled, scaled);
            }
        }
        let freeCount = max(links[object + LINK_FREE_COUNT], 1.0);
        for (var part = 0u; part < 2u; part++) {
            rms[part] = atLeast(peak[part] * sqrt(squares[part] / (3.0 * freeCount)), FLT_TINY);
        }
    }

    // ---- 2. encoder and first norm: of this body (turn 0), then of each body that has a joint with it
    var hidden = 0.0;   // this channel of the hidden state of the body b
    var mean = 0.0;     // this channel of the sum of the normed states
    for (var turn = 0u; turn <= jointCount; turn++) {
        var node = b;
        if (turn > 0u) { node = u32(links[joints + (turn - 1u) * LINK_JOINT_STRIDE + LINK_OTHER]); }
        if (lane == 0u) {
            // the network inputs (evaluate_rigid_features); zero for a kinematic body
            let free = statics[node * STATIC_STRIDE + STATIC_INV_MASS] != 0.0;
            let history = node * BODY_STRIDE + BODY_HISTORY;
            let gradient = node * BODY_STRIDE + BODY_GRADIENT;
            for (var c = 0u; c < 6u; c++) {
                let r = rms[c / 3u];
                stage[c] = softClip(bodies[gradient + c] / r);
                // stored pairs: (gradient, direction); a gradient is divided by the RMS, a direction has no unit
                for (var start = 0u; start < STORED; start += 12u) {
                    stage[6u + start + c] = softClip(bodies[history + start + c] / r);
                    stage[12u + start + c] = softClip(bodies[history + start + 6u + c]);
                }
            }
            for (var c = 0u; c < INPUTS; c++) {
                if (!free) { stage[c] = 0.0; }
                if (turn == 0u) { net[b * NET_STRIDE + NET_FEATURES + c] = stage[c]; }
            }
            // a weight row of the first layer has zeros after the last input
            for (var c = INPUTS; c < 4u * INPUTS4; c++) { stage[c] = 0.0; }
        }
        workgroupBarrier();
        packInput(lane);
        workgroupBarrier();
        // thread \`lane\` computes the channel \`lane\` of each layer
        var h = silu(dense(W_ENC0_W + lane * INPUTS4, weight(W_ENC0_B + lane), INPUTS4));
        share(h, lane);
        h = dense(W_ENC2_W + lane * QUARTER, weight(W_ENC2_B + lane), QUARTER);   // the hidden state
        share(h, lane);
        if (turn == 0u) { hidden = h; }
        mean += layerNorm(h, lane, W_NORM1_W, W_NORM1_B);
        workgroupBarrier();   // all threads have read the shared data of this turn
    }

    // ---- 3. block and direction head
    // projection of the mean over the body and its neighbours, then the wide layer in TILES tiles
    share(mean / f32(jointCount + 1u), lane);
    var h = hidden + dense(W_PROJ_W + lane * QUARTER, weight(W_PROJ_B + lane), QUARTER);
    share(h, lane);
    var x = layerNorm(h, lane, W_NORM2_W, W_NORM2_B);
    share(x, lane);
    var mlp = weight(W_MLP2_B + lane);
    for (var t = 0u; t < TILES; t++) {
        let unit = t * WIDTH + lane;
        let wide = gelu(dense(W_MLP0_W + unit * QUARTER, weight(W_MLP0_B + unit), QUARTER));
        workgroupBarrier();   // all threads have read the last tile
        stage[lane] = wide;
        workgroupBarrier();
        if (lane < QUARTER) { tile[lane] = vec4<f32>(stage[4u * lane], stage[4u * lane + 1u], stage[4u * lane + 2u], stage[4u * lane + 3u]); }
        workgroupBarrier();
        let row = W_MLP2_W + (lane * TILES + t) * QUARTER;
        for (var i = 0u; i < QUARTER; i++) { mlp += dot(tile[i], weights[row + i]); }
    }
    h += mlp;
    share(h, lane);
    x = layerNorm(h, lane, W_OUTN_W, W_OUTN_B);
    net[b * NET_STRIDE + NET_HIDDEN + lane] = x;   // the scale head reads it
    share(x, lane);
    // direction head
    let d = silu(dense(W_DIR0_W + lane * QUARTER, weight(W_DIR0_B + lane), QUARTER));
    share(d, lane);
    if (lane < 6u) {
        let value = dense(W_DIR2_W + lane * QUARTER, weight(W_DIR2_B + lane), QUARTER);
        // tanh(10) is 1 in float32: the bound keeps the argument in the range that every device evaluates
        net[b * NET_STRIDE + NET_DIRECTION + lane] = tanh(clamp(value, -10.0, 10.0));
    }
}
`;
}

// Reference: the scale head of Network.forward, the second half of ReferenceSolver.iterate, applyUpdate and commit.
// One workgroup for the scene, with one thread per channel: all bodies are one group and share the two step scales.
export function scaleAndUpdate(weightConstants, settings) {
  const width = settings.width;
  const stored = settings.input_size - 6; // words of the history of a body
  return `
${CONSTANTS}
${SIM_STRUCT}
${weightConstants}
${wgslConstants("NET", netLayout(settings))}
const WIDTH: u32 = ${width}u;
const QUARTER: u32 = ${width / 4}u;
const STORED: u32 = ${stored}u;
const SMALL_ANGLE: f32 = 1.0e-7;

@group(0) @binding(0) var<uniform> sim: Sim;
@group(0) @binding(1) var<storage, read> weights: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> net: array<f32>;   // per body: inputs, direction, hidden state
@group(0) @binding(3) var<storage, read_write> bodies: array<f32>;
@group(0) @binding(4) var<storage, read> statics: array<f32>;
@group(0) @binding(5) var<storage, read_write> scalars: array<f32>;

fn direction(b: u32, c: u32) -> f32 {
    return net[b * NET_STRIDE + NET_DIRECTION + c];
}

${MATH}
${BODY_READ}
${BODY_WRITE}
${TRANSPORT}

var<workgroup> stage: array<f32, ${width}>;
var<workgroup> act: array<vec4<f32>, ${width / 4}>;
var<workgroup> newScale: array<f32, 2>;
var<workgroup> notFinite: atomic<u32>;

${DENSE}

fn silu(x: f32) -> f32 {
    return x / (1.0 + exp(-x));
}

// The step of body b in the world frame: [translation, rotation vector]. The direction is zero on a kinematic body.
fn proposedStep(b: u32, scale: vec2<f32>) -> array<vec3<f32>, 2> {
    let free = statics[b * STATIC_STRIDE + STATIC_INV_MASS] != 0.0;
    var translation = vec3<f32>(0.0);
    var turn = vec3<f32>(0.0);
    if (free) {
        translation = vec3<f32>(direction(b, 0u), direction(b, 1u), direction(b, 2u));
        turn = vec3<f32>(direction(b, 3u), direction(b, 4u), direction(b, 5u));
    }
    let q = bodyQuat(b, BODY_POSE);
    return array<vec3<f32>, 2>(qrot(q, exp(scale.x) * translation), qrot(q, exp(scale.y) * turn));
}

@compute @workgroup_size(${width})
fn scale_and_update(@builtin(local_invocation_index) lane: u32) {
    // scale head: mean of the hidden state over all nodes, then two layers
    var pooled = 0.0;
    for (var n = 0u; n < sim.nodeCount; n++) { pooled += net[n * NET_STRIDE + NET_HIDDEN + lane]; }
    share(pooled / f32(max(sim.nodeCount, 1u)), lane);
    share(silu(dense(W_SCL0_W + lane * QUARTER, weight(W_SCL0_B + lane), QUARTER)), lane);
    if (lane < 2u) {
        let control = dense(W_SCL2_W + lane * QUARTER, weight(W_SCL2_B + lane), QUARTER);
        // scale_response = "log_reciprocal": sign(c) log(1 + log(1 + |c|))
        let magnitude = log(1.0 + log(1.0 + abs(control)));
        newScale[lane] = scalars[SCALARS_LOG_SCALE + lane] + select(-magnitude, magnitude, control >= 0.0);
    }
    workgroupBarrier();
    let scale = vec2<f32>(newScale[0], newScale[1]);

    // A value that is not finite gives all bodies the start history and the start step scales.
    var finite = isFinite(scale.x) && isFinite(scale.y);
    for (var b = lane; b < sim.bodyCount; b += WIDTH) {
        let motion = proposedStep(b, scale);
        finite = finite && isFinite3(motion[0]) && isFinite3(motion[1]);
        for (var c = 0u; c < 6u; c++) {
            finite = finite && isFinite(bodies[b * BODY_STRIDE + BODY_GRADIENT + c]) && isFinite(direction(b, c));
        }
    }
    if (!finite) { atomicStore(&notFinite, 1u); }
    workgroupBarrier();
    let reset = atomicLoad(&notFinite) != 0u;

    for (var b = lane; b < sim.bodyCount; b += WIDTH) {
        let record = b * BODY_STRIDE;
        let free = statics[b * STATIC_STRIDE + STATIC_INV_MASS] != 0.0;
        let motion = proposedStep(b, scale);
        // the pose update of solve_rigid_body; no update for a row that is not finite
        if (free && isFinite3(motion[0]) && isFinite3(motion[1])) {
            let com = staticVec3(b, STATIC_COM);
            let x = bodyVec3(b, BODY_POSE);
            let q = bodyQuat(b, BODY_POSE);
            let angle = length(motion[1]);
            var dq = qnormalize(vec4<f32>(0.5 * motion[1], 1.0));
            if (angle > SMALL_ANGLE) { dq = vec4<f32>(motion[1] / angle * sin(0.5 * angle), cos(0.5 * angle)); }
            let qNew = qnormalize(qmul(dq, q));
            setBodyPose(b, BODY_POSE, x + qrot(q, com) + motion[0] - qrot(qNew, com), qNew);
        }
        // history: the pair of this iteration moves in, the oldest pair drops out
        let history = record + BODY_HISTORY;
        if (reset) {
            for (var c = 0u; c < STORED; c++) { bodies[history + c] = 0.0; }
            continue;
        }
        for (var c = STORED - 1u; c >= 12u; c--) { bodies[history + c] = bodies[history + c - 12u]; }
        for (var c = 0u; c < 6u; c++) {
            bodies[history + c] = bodies[record + BODY_GRADIENT + c];
            bodies[history + 6u + c] = select(0.0, direction(b, c), free);
        }
        // the history in the frame of the new iterate, for the next iterate_body
        transportHistory(b, bodyQuat(b, BODY_POSE));
    }
    if (lane == 0u) {
        for (var s = 0u; s < 2u; s++) {
            scalars[SCALARS_NEW_LOG_SCALE + s] = scale[s];
            scalars[SCALARS_LOG_SCALE + s] = select(scale[s], sim.initialLogScale[s], reset);
        }
        if (reset) { scalars[SCALARS_RESETS] += 1.0; }
    }
}
`;
}
