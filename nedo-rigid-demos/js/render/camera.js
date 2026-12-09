// Matrices and the orbit camera of the demo. The world has Z up. A matrix is a Float32Array of 16 numbers in
// column-major order, as WGSL; clip-space depth is 0 to 1, as WebGPU.

export function multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** View matrix of a camera at `eye` that looks at `target`; `up` is the world direction that is up on the screen. */
export function lookAt(eye, target, up = [0, 0, 1]) {
  const back = normalize(sub(eye, target));
  const right = normalize(cross(up, back));
  const above = cross(back, right);
  return new Float32Array([
    right[0], above[0], back[0], 0,
    right[1], above[1], back[1], 0,
    right[2], above[2], back[2], 0,
    -dot(right, eye), -dot(above, eye), -dot(back, eye), 1,
  ]);
}

/** Perspective projection; `fov` is the vertical angle of view [rad]. */
export function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, far / (near - far), -1, 0, 0, (near * far) / (near - far), 0]);
}

/** Orthographic projection of the box [-w, w] x [-h, h] x [-far, -near] of view space. */
export function orthographic(w, h, near, far) {
  return new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, 1 / (near - far), 0, 0, 0, near / (near - far), 1]);
}

const MIN_PITCH = 0.03; // the camera stays above the ground [rad]
const MAX_PITCH = 1.53;

/** A camera that turns about a target point. */
export class OrbitCamera {
  /** @param view {position, target} of the start view [m]. */
  constructor(view, fov = (38 * Math.PI) / 180) {
    this.fov = fov;
    this.near = 0.05;
    this.far = 60;
    this.home = view;
    this.reset();
  }

  reset() {
    const offset = sub(this.home.position, this.home.target);
    this.target = [...this.home.target];
    this.distance = Math.hypot(...offset);
    this.yaw = Math.atan2(offset[1], offset[0]);
    this.pitch = Math.asin(offset[2] / this.distance);
    this.version = (this.version ?? 0) + 1; // changes when the view changes
  }

  get eye() {
    const c = Math.cos(this.pitch);
    return [
      this.target[0] + this.distance * c * Math.cos(this.yaw),
      this.target[1] + this.distance * c * Math.sin(this.yaw),
      this.target[2] + this.distance * Math.sin(this.pitch),
    ];
  }

  /** Turn by a pointer motion of (dx, dy) pixels. */
  orbit(dx, dy) {
    this.yaw -= dx * 0.006;
    this.pitch = Math.min(Math.max(this.pitch + dy * 0.006, MIN_PITCH), MAX_PITCH);
    this.version++;
  }

  /** Multiply the distance to the target by `factor`. */
  zoom(factor) {
    this.distance = Math.min(Math.max(this.distance * factor, 0.5), 8);
    this.version++;
  }

  viewProjection(aspect) {
    return multiply(perspective(this.fov, aspect, this.near, this.far), lookAt(this.eye, this.target));
  }

  /** The world ray through the point (x, y) of the canvas, both from 0 to 1, y down: {origin, direction}. */
  ray(x, y, aspect) {
    const eye = this.eye;
    const back = normalize(sub(eye, this.target));
    const right = normalize(cross([0, 0, 1], back));
    const above = cross(back, right);
    const t = Math.tan(this.fov / 2);
    const sx = (2 * x - 1) * t * aspect;
    const sy = (1 - 2 * y) * t;
    const direction = normalize([
      right[0] * sx + above[0] * sy - back[0],
      right[1] * sx + above[1] * sy - back[1],
      right[2] * sx + above[2] * sy - back[2],
    ]);
    return { origin: eye, direction, forward: [-back[0], -back[1], -back[2]] };
  }
}
