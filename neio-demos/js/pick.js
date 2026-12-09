// The ray cast of the pull, on the CPU: which body is under the pointer, and at which point.
// A ray is marched through the distance field of each body whose bounding sphere it hits (sphere tracing).

import * as M from "./math.js";
import { FAR, fieldQuery } from "./fields.js";

const HIT = 4.0e-4; // the ray has hit the surface below this distance [m]
const MAX_STEPS = 160;

/**
 * The first body that the ray hits.
 * @param ray     {origin, direction}, world frame; the direction has length 1
 * @param poses   [B][7] position and quaternion x y z w
 * @param shapes  the shapes of `makeShapes`
 * @param shapeOf index of the shape of each body
 * @returns {body, distance, world, local} or null: the hit point in the world and in the body frame
 */
export function castRay(ray, poses, shapes, shapeOf) {
  let best = null;
  for (let b = 0; b < poses.length; b++) {
    const shape = shapes[shapeOf[b]];
    const pose = poses[b];
    // the part of the ray inside the bounding sphere of the body
    const toCentre = M.sub(pose, ray.origin);
    const along = M.dot(toCentre, ray.direction);
    const miss = M.dot(toCentre, toCentre) - along * along;
    const radius = shape.radius + 0.005;
    if (miss > radius * radius) continue;
    const half = Math.sqrt(radius * radius - miss);
    let t = Math.max(along - half, 0);
    const end = along + half;
    if (end < 0 || (best && t > best.distance)) continue;
    // march in the body frame
    const origin = M.transformPointInverse(pose, ray.origin);
    const direction = M.rotateInverse(pose.slice(3), ray.direction);
    for (let step = 0; step < MAX_STEPS && t <= end; step++) {
      const p = [origin[0] + t * direction[0], origin[1] + t * direction[1], origin[2] + t * direction[2]];
      const d = fieldQuery(shape, p)[0];
      if (d < HIT) {
        if (!best || t < best.distance) best = { body: b, distance: t, local: p, world: M.transformPoint(pose, p) };
        break;
      }
      t += d >= FAR ? 0.004 : Math.max(d, HIT); // a grid field has no value outside its box: take a small step
    }
  }
  return best;
}
