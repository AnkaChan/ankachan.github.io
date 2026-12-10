// The layout of the GPU buffers. JavaScript and WGSL take every offset from the tables here.
//
// All per-body data is in two arrays of 32-bit floats:
//   bodies   one record of BODY.STRIDE words per body: what a step changes
//   statics  one record of STATIC.STRIDE words per body: what a step only reads
// The geometry of all shapes is in one array `geo`: a table with one record of SHAPE.STRIDE words per shape, then
// the surface points and the data of the distance fields.
// The objects and the joints are in one array `links`.

/** Words of the record of a body in `bodies`. A pose is position (3), one unused word, quaternion x y z w (4). */
export const BODY = {
  POSE: 0, // the iterate; the pose of the body between steps
  POSE_PREV: 8, // pose at the step start
  TARGET: 16, // inertial target of the step
  VELOCITY: 24, // linear velocity of the centre of mass (3), angular velocity (3)
  ADAPTIVE: 30, // adaptive scale of gravity for the start of the next step
  CONTACTS: 31, // statistic: contact records with a load at the last force pass
  START_VELOCITY: 32, // velocity at the step start (6)
  SPEED: 38, // statistic: speed of the centre of mass after the step
  ROTATION: 40, // quaternion of the body frame that the history vectors are in
  GRADIENT: 44, // gradient of the objective in the body frame: translation (3), rotation (3)
  HISTORY: 52, // last gradient (6), last direction (6), then the older pairs, newest first (12 each)
  STRIDE: 88,
};

/** Words of the record of a body in `statics`. */
export const STATIC = {
  MASS: 0,
  INV_MASS: 1,
  SHAPE: 2, // index of the shape
  RADIUS: 3, // largest distance of a surface point from the body origin
  COM: 4, // centre of mass in the body frame (3)
  INERTIA: 8, // 3x3, row major, about the centre of mass, body frame
  INV_INERTIA: 17,
  STRIDE: 28,
};

/** Words of the record of a shape in `geo`. An offset is a word index into `geo`. */
export const SHAPE = {
  POINTS: 0, // offset of the surface points, 3 words each
  POINT_COUNT: 1,
  FIELD: 2, // one of FIELD
  DATA: 3, // offset of the field data: planes (4 words each), capsules (7 words each) or grid values
  DATA_COUNT: 4, // number of planes or capsules
  GRID_SIZE: 5, // nx, ny, nz
  GRID_ORIGIN: 8, // position of the grid node (0, 0, 0)
  GRID_SPACING: 11,
  MAJOR: 12, // torus: ring radius
  MINOR: 13, // torus: tube radius
  STRIDE: 16,
};

/** Values of SHAPE.FIELD. */
export const FIELD = { torus: 0, hull: 1, capsules: 2, grid: 3 };

/**
 * Words of the buffer `links`: the objects and the joints. It has three parts.
 *   object table  one record of LINK.OBJECT_STRIDE words per object. An object is an articulation, or one body that
 *                 is in no articulation; its bodies are adjacent.
 *   body table    at the word LINK_BODIES (a constant of the scene), one record of LINK.BODY_STRIDE words per body
 *   joint records LINK.JOINT_STRIDE words. A joint has one record for each of its two bodies.
 */
export const LINK = {
  // object record
  FIRST: 0, // first body of the object
  COUNT: 1, // number of bodies
  FREE_COUNT: 2, // number of bodies that are not kinematic
  OBJECT_STRIDE: 4,
  // body record
  BODY_JOINTS: 0, // word offset of the first joint record of the body
  BODY_JOINT_COUNT: 1, // number of its joint records
  BODY_OBJECT: 2, // index of its object
  BODY_STRIDE: 4,
  // joint record of a body
  OTHER: 0, // the other body of the joint
  ANCHOR: 1, // anchor in the frame of this body (3)
  OTHER_ANCHOR: 4, // anchor in the frame of the other body (3)
  STIFFNESS: 7, // of the spring between the anchors [N/m]
  ANGULAR_STIFFNESS: 8, // of the rotation spring [N m/rad]; 0 for a ball joint
  ROLE: 9, // 1 if this body is the parent of the joint, -1 if it is the child
  PARENT_FRAME: 12, // rotation of the joint frame in the parent (4)
  CHILD_FRAME: 16, // rotation in the child of the frame that is equal to the parent frame in the rest pose (4)
  AXIS: 20, // axis of a hinge in the parent frame, a unit vector (3); zero for the other joints
  JOINT_STRIDE: 24,
};

/** Words of the buffer `scalars`. */
export const SCALARS = {
  LOG_SCALE: 0, // logarithm of the two step scales: translation [m], rotation [rad]
  NEW_LOG_SCALE: 2, // the step scales of the last network pass
  RESETS: 4, // number of history resets after a value that was not finite
  STRIDE: 8,
};

/** Words of the record of a body in `net`: the inputs and the outputs of the network pass of the body. */
export function netLayout(settings) {
  const round = (n) => Math.ceil(n / 4) * 4;
  const DIRECTION = round(settings.input_size);
  const HIDDEN = round(DIRECTION + settings.vector_size);
  return {
    FEATURES: 0, // network inputs (input_size)
    DIRECTION, // direction of the update in the body frame (6)
    HIDDEN, // hidden state after the output norm (width); the scale head reads it
    STRIDE: HIDDEN + settings.width,
  };
}

/** Byte offsets of the uniform struct `Sim` (see SIM_STRUCT in shaders.js). */
export const SIM = {
  GRAVITY: 0, DT: 12,
  KE: 16, KD: 20, MU: 24, MARGIN: 28,
  FRICTION_EPSILON: 32, DETECTION_DISTANCE: 36, BODY_COUNT: 40, MAX_PAIRS: 44,
  PICK_POINT: 48, PICK_BODY: 60,
  PICK_TARGET: 64, PICK_STIFFNESS: 76,
  PICK_DAMPING: 80, PICK_MAX_ACCELERATION: 84, POINTS_MAX: 88, NODE_COUNT: 92,
  INITIAL_LOG_SCALE: 96, CARRY_RADIUS: 104,
  SIZE: 112,
};

/** The tensors of the network in the order of the weights buffer, with the WGSL name of each offset. */
export const WEIGHTS = [
  ["input_encoder.0.weight", "W_ENC0_W"],
  ["input_encoder.0.bias", "W_ENC0_B"],
  ["input_encoder.2.weight", "W_ENC2_W"],
  ["input_encoder.2.bias", "W_ENC2_B"],
  ["blocks.0.norm1.weight", "W_NORM1_W"],
  ["blocks.0.norm1.bias", "W_NORM1_B"],
  ["blocks.0.projection.weight", "W_PROJ_W"],
  ["blocks.0.projection.bias", "W_PROJ_B"],
  ["blocks.0.norm2.weight", "W_NORM2_W"],
  ["blocks.0.norm2.bias", "W_NORM2_B"],
  ["blocks.0.mlp.0.weight", "W_MLP0_W"],
  ["blocks.0.mlp.0.bias", "W_MLP0_B"],
  ["blocks.0.mlp.2.weight", "W_MLP2_W"],
  ["blocks.0.mlp.2.bias", "W_MLP2_B"],
  ["output_norm.weight", "W_OUTN_W"],
  ["output_norm.bias", "W_OUTN_B"],
  ["direction_head.0.weight", "W_DIR0_W"],
  ["direction_head.0.bias", "W_DIR0_B"],
  ["direction_head.2.weight", "W_DIR2_W"],
  ["direction_head.2.bias", "W_DIR2_B"],
  ["scale_head.0.weight", "W_SCL0_W"],
  ["scale_head.0.bias", "W_SCL0_B"],
  ["scale_head.2.weight", "W_SCL2_W"],
  ["scale_head.2.bias", "W_SCL2_B"],
];

/** WGSL constants of one table: `const PREFIX_NAME: u32 = value;`. */
export function wgslConstants(prefix, table) {
  return Object.entries(table)
    .map(([name, value]) => `const ${prefix}_${name}: u32 = ${value}u;`)
    .join("\n");
}

/**
 * The weights of the network as one Float32Array and the WGSL constants of the tensor offsets.
 *
 * The shaders read the buffer as an array of vec4, so that one read gives four weights. Each tensor starts at a
 * multiple of 4 words. A row of a matrix [outputs, inputs] has zeros after its last weight, up to a multiple of 4.
 * The constant of a matrix is the index of its first vec4; the constant of a vector is its word offset.
 */
export function packWeights(pack) {
  const round = (n) => Math.ceil(n / 4) * 4;
  let total = 0;
  const lines = [];
  const places = WEIGHTS.map(([name, constant]) => {
    const tensor = pack.arrays[name];
    if (!tensor) throw new Error(`The weights file has no tensor ${name}`);
    const matrix = tensor.shape.length === 2;
    const offset = total;
    lines.push(`const ${constant}: u32 = ${matrix ? offset / 4 : offset}u;`);
    total += matrix ? tensor.shape[0] * round(tensor.shape[1]) : round(tensor.length);
    return { tensor, matrix, offset };
  });
  const data = new Float32Array(total);
  for (const { tensor, matrix, offset } of places) {
    if (!matrix) {
      data.set(tensor, offset);
      continue;
    }
    const [outputs, inputs] = tensor.shape;
    for (let o = 0; o < outputs; o++) data.set(tensor.subarray(o * inputs, (o + 1) * inputs), offset + o * round(inputs));
  }
  return { data, constants: lines.join("\n") };
}

/**
 * The array `links` of a scene: {data, objectCount, table}. `table` has the constants of the scene for the shaders:
 * BODIES (word offset of the body table) and OBJECT_MAX (the largest number of bodies of one object).
 * A scene file with no objects and no joints gives one object per body.
 */
export function packLinks(scene) {
  const B = scene.meta.bodies;
  const A = scene.arrays;
  const bodyObject = A.body_object ?? Uint32Array.from({ length: B }, (_, b) => b);
  const objectCount = B ? bodyObject[B - 1] + 1 : 0;
  const jointCount = scene.meta.joints ?? 0;
  const records = Array.from({ length: B }, () => []);
  for (let j = 0; j < jointCount; j++) {
    const parent = A.joint_parent[j], child = A.joint_child[j];
    if (bodyObject[parent] !== bodyObject[child]) throw new Error(`The two bodies of the joint ${j} are in different objects`);
    const parentAnchor = A.joint_parent_anchor.subarray(3 * j, 3 * j + 3);
    const childAnchor = A.joint_child_anchor.subarray(3 * j, 3 * j + 3);
    // a scene file with ball joints only has no rotation springs
    const angular = A.joint_angular_ke ? A.joint_angular_ke[j] : 0;
    const parentFrame = A.joint_parent_frame ? A.joint_parent_frame.subarray(4 * j, 4 * j + 4) : [0, 0, 0, 1];
    const childFrame = A.joint_child_frame ? A.joint_child_frame.subarray(4 * j, 4 * j + 4) : [0, 0, 0, 1];
    const axis = A.joint_axis ? A.joint_axis.subarray(3 * j, 3 * j + 3) : [0, 0, 0];
    const rotation = (role) => [angular, role, 0, 0, ...parentFrame, ...childFrame, ...axis, 0];
    records[child].push([parent, ...childAnchor, ...parentAnchor, A.joint_ke[j], ...rotation(-1)]);
    records[parent].push([child, ...parentAnchor, ...childAnchor, A.joint_ke[j], ...rotation(1)]);
  }
  const bodies = objectCount * LINK.OBJECT_STRIDE;
  const joints = bodies + B * LINK.BODY_STRIDE;
  const data = new Float32Array(Math.max(joints + 2 * jointCount * LINK.JOINT_STRIDE, 4));
  let objectMax = 1;
  for (let b = 0; b < B; b++) {
    const object = bodyObject[b] * LINK.OBJECT_STRIDE;
    if (b === 0 || bodyObject[b] !== bodyObject[b - 1]) {
      if (b > 0 && bodyObject[b] !== bodyObject[b - 1] + 1) throw new Error("The bodies of an object are not adjacent");
      data[object + LINK.FIRST] = b;
    }
    data[object + LINK.COUNT] += 1;
    if (A.body_mass[b] > 0) data[object + LINK.FREE_COUNT] += 1;
    objectMax = Math.max(objectMax, data[object + LINK.COUNT]);
  }
  let next = joints;
  for (let b = 0; b < B; b++) {
    data[bodies + b * LINK.BODY_STRIDE + LINK.BODY_JOINTS] = next;
    data[bodies + b * LINK.BODY_STRIDE + LINK.BODY_JOINT_COUNT] = records[b].length;
    data[bodies + b * LINK.BODY_STRIDE + LINK.BODY_OBJECT] = bodyObject[b];
    for (const record of records[b]) {
      data.set(record, next);
      next += LINK.JOINT_STRIDE;
    }
  }
  return { data, objectCount, table: { BODIES: bodies, OBJECT_MAX: objectMax } };
}

/** The array `geo` of a scene and the largest number of surface points of one shape. */
export function packGeometry(shapes) {
  let size = shapes.length * SHAPE.STRIDE;
  const place = shapes.map((shape) => {
    const points = size;
    size += shape.points.length;
    const data = size;
    if (shape.field === "hull") size += shape.planes.length;
    if (shape.field === "capsules") size += shape.capsules.length;
    if (shape.field === "grid") size += shape.grid.length;
    return { points, data };
  });
  if (size >= 1 << 24) throw new Error("The geometry has more words than a 32-bit float can index");
  const geo = new Float32Array(size);
  let pointsMax = 0;
  shapes.forEach((shape, index) => {
    const record = index * SHAPE.STRIDE;
    const { points, data } = place[index];
    geo[record + SHAPE.POINTS] = points;
    geo[record + SHAPE.POINT_COUNT] = shape.points.length / 3;
    geo[record + SHAPE.FIELD] = FIELD[shape.field];
    geo[record + SHAPE.DATA] = data;
    geo.set(shape.points, points);
    pointsMax = Math.max(pointsMax, shape.points.length / 3);
    if (shape.field === "hull") {
      geo[record + SHAPE.DATA_COUNT] = shape.planes.length / 4;
      geo.set(shape.planes, data);
    } else if (shape.field === "capsules") {
      geo[record + SHAPE.DATA_COUNT] = shape.capsules.length / 7;
      geo.set(shape.capsules, data);
    } else if (shape.field === "grid") {
      geo.set(shape.grid_size, record + SHAPE.GRID_SIZE);
      geo.set(shape.grid_origin, record + SHAPE.GRID_ORIGIN);
      geo[record + SHAPE.GRID_SPACING] = shape.grid_spacing;
      geo.set(shape.grid, data);
    } else if (shape.field === "torus") {
      geo[record + SHAPE.MAJOR] = shape.major;
      geo[record + SHAPE.MINOR] = shape.minor;
    } else {
      throw new Error(`The distance field ${shape.field} is not known`);
    }
  });
  return { geo, pointsMax };
}
