// Vector and quaternion functions of the reference step. A vector is [x, y, z]; a quaternion is [x, y, z, w], as in
// Warp. The functions return new arrays. The formulas are those of Warp and of the NeIO kernels, so that the
// reference step and the Python step agree.

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a) => Math.hypot(a[0], a[1], a[2]);

/** `a` with length 1; the zero vector stays zero, as `wp.normalize`. */
export function normalize(a) {
  const l = length(a);
  return l > 0 ? scale(a, 1 / l) : [0, 0, 0];
}

/** `v` rotated by the quaternion `q`; `q` need not have length 1 (formula of the training code). */
export function rotate(q, v) {
  const u = [q[0], q[1], q[2]];
  const t = scale(cross(u, v), 2);
  return add(add(v, scale(t, q[3])), cross(u, t));
}

/** `v` rotated by the inverse of `q`. */
export function rotateInverse(q, v) {
  const u = [q[0], q[1], q[2]];
  const t = scale(cross(u, v), 2);
  return add(sub(v, scale(t, q[3])), cross(u, t));
}

/** Quaternion product `a b`. */
// The order of the terms is that of Warp. With it, the vector part of conjugate(q) q is exactly zero. The solver
// needs that: it divides the gradient by its size, so rounding noise in a zero gradient becomes a large input.
export function quatMul(a, b) {
  return [
    a[3] * b[0] + b[3] * a[0] + a[1] * b[2] - b[1] * a[2],
    a[3] * b[1] + b[3] * a[1] + a[2] * b[0] - b[2] * a[0],
    a[3] * b[2] + b[3] * a[2] + a[0] * b[1] - b[0] * a[1],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}

export const quatConjugate = (q) => [-q[0], -q[1], -q[2], q[3]];

export function quatNormalize(q) {
  const l = Math.hypot(q[0], q[1], q[2], q[3]);
  return l > 0 ? [q[0] / l, q[1] / l, q[2] / l, q[3] / l] : [0, 0, 0, 0];
}

export function quatFromAxisAngle(axis, angle) {
  const s = Math.sin(0.5 * angle);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(0.5 * angle)];
}

/** Rotation vector (axis times angle) of `q`, as `wp.quat_to_axis_angle`. */
export function quatToRotationVector(q) {
  const v = [q[0], q[1], q[2]];
  const l = length(v);
  if (l === 0) return [0, 0, 0];
  const angle = 2 * Math.atan2(l, Math.abs(q[3]));
  return scale(v, ((q[3] < 0 ? -1 : 1) * angle) / l);
}

/** Angular velocity from two orientations, as `newton.math.quat_velocity`. */
export function quatVelocity(qNow, qPrev, dt) {
  const q1 = quatNormalize(qNow);
  let q0 = quatNormalize(qPrev);
  if (q1[0] * q0[0] + q1[1] * q0[1] + q1[2] * q0[2] + q1[3] * q0[3] < 0) q0 = q0.map((x) => -x);
  const dq = quatNormalize(quatMul(q1, quatConjugate(q0)));
  return scale(quatToRotationVector(dq), 1 / dt);
}

/** The rotation `inverse(a) b`; its vector part is exactly zero for equal orientations (NeIO kernel). */
export function relativeRotation(a, b) {
  let near = b;
  if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0) near = b.map((x) => -x);
  const ax = -a[0], ay = -a[1], az = -a[2], aw = a[3];
  const dx = near[0] - a[0], dy = near[1] - a[1], dz = near[2] - a[2], dw = near[3] - a[3];
  return [
    aw * dx + ax * dw + ay * dz - az * dy,
    aw * dy - ax * dz + ay * dw + az * dx,
    aw * dz + ax * dy - ay * dx + az * dw,
    a[0] * near[0] + a[1] * near[1] + a[2] * near[2] + a[3] * near[3],
  ];
}

/** Product of the 3x3 matrix `m` (9 numbers, row major) and the vector `v`. */
export function matVec(m, v) {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

/** Point `p` of the body frame in the world; `pose` is [position, quaternion] as 7 numbers. */
export function transformPoint(pose, p) {
  return add(rotate([pose[3], pose[4], pose[5], pose[6]], p), [pose[0], pose[1], pose[2]]);
}

/** World point `p` in the body frame of `pose`. */
export function transformPointInverse(pose, p) {
  return rotateInverse([pose[3], pose[4], pose[5], pose[6]], sub(p, [pose[0], pose[1], pose[2]]));
}
