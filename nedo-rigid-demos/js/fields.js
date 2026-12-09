// Signed distance fields of the shapes, on the CPU. The WGSL code in js/gpu has the same formulas.
//
// A field query returns [distance, nx, ny, nz]: the signed distance of a point of the body frame to the surface
// (negative inside) and the unit gradient of the distance, which points out of the shape. The closest surface point
// is `p - distance * n`.

/** The value that a grid field returns for a point outside its bounds: no contact. */
export const FAR = 1.0e9;

/** The shapes of a scene container as objects: `{kind, field, points, radius, ...}` with the data of the field. */
export function makeShapes(scene) {
  return scene.meta.shapes.map((meta, index) => {
    const shape = { ...meta, index, points: scene.arrays[`shape${index}_points`] };
    if (meta.field === "hull") shape.planes = scene.arrays[`shape${index}_planes`];
    if (meta.field === "capsules") shape.capsules = scene.arrays[`shape${index}_capsules`];
    if (meta.field === "grid") shape.grid = scene.arrays[`shape${index}_grid`];
    return shape;
  });
}

function torus(shape, p) {
  const ring = Math.hypot(p[0], p[1]);
  const q0 = ring - shape.major;
  const q = Math.hypot(q0, p[2]);
  if (ring < 1.0e-12 || q < 1.0e-12) return [q - shape.minor, 0, 0, 1];
  return [q - shape.minor, (q0 * p[0]) / (ring * q), (q0 * p[1]) / (ring * q), p[2] / q];
}

// The largest plane distance: exact inside the hull and on its faces, a lower bound outside near an edge.
function hull(shape, p) {
  const planes = shape.planes;
  let best = -Infinity;
  let at = 0;
  for (let k = 0; k < planes.length; k += 4) {
    const d = planes[k] * p[0] + planes[k + 1] * p[1] + planes[k + 2] * p[2] - planes[k + 3];
    if (d > best) {
      best = d;
      at = k;
    }
  }
  return [best, planes[at], planes[at + 1], planes[at + 2]];
}

function capsules(shape, p) {
  const c = shape.capsules;
  let best = [Infinity, 0, 0, 1];
  for (let k = 0; k < c.length; k += 7) {
    const ab = [c[k + 3] - c[k], c[k + 4] - c[k + 1], c[k + 5] - c[k + 2]];
    const ap = [p[0] - c[k], p[1] - c[k + 1], p[2] - c[k + 2]];
    const t = Math.min(Math.max((ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2]), 0), 1);
    const d = [ap[0] - t * ab[0], ap[1] - t * ab[1], ap[2] - t * ab[2]];
    const l = Math.hypot(d[0], d[1], d[2]);
    if (l - c[k + 6] < best[0]) best = l > 1.0e-12 ? [l - c[k + 6], d[0] / l, d[1] / l, d[2] / l] : [-c[k + 6], 0, 0, 1];
  }
  return best;
}

// Trilinear value of the grid and the gradient of that trilinear function. Node (ix, iy, iz) is at
// origin + spacing (ix, iy, iz) and has the index (iz ny + iy) nx + ix.
function grid(shape, p) {
  const [nx, ny, nz] = shape.grid_size;
  const h = shape.grid_spacing;
  const gx = (p[0] - shape.grid_origin[0]) / h;
  const gy = (p[1] - shape.grid_origin[1]) / h;
  const gz = (p[2] - shape.grid_origin[2]) / h;
  if (!(gx >= 0 && gy >= 0 && gz >= 0 && gx <= nx - 1 && gy <= ny - 1 && gz <= nz - 1)) return [FAR, 0, 0, 1];
  const ix = Math.min(Math.floor(gx), nx - 2);
  const iy = Math.min(Math.floor(gy), ny - 2);
  const iz = Math.min(Math.floor(gz), nz - 2);
  const fx = gx - ix, fy = gy - iy, fz = gz - iz;
  const g = shape.grid;
  const i = (iz * ny + iy) * nx + ix;
  const c000 = g[i], c100 = g[i + 1], c010 = g[i + nx], c110 = g[i + nx + 1];
  const j = i + nx * ny;
  const c001 = g[j], c101 = g[j + 1], c011 = g[j + nx], c111 = g[j + nx + 1];
  const c00 = c000 + (c100 - c000) * fx, c10 = c010 + (c110 - c010) * fx;
  const c01 = c001 + (c101 - c001) * fx, c11 = c011 + (c111 - c011) * fx;
  const c0 = c00 + (c10 - c00) * fy, c1 = c01 + (c11 - c01) * fy;
  const value = c0 + (c1 - c0) * fz;
  const dx = ((c100 - c000) * (1 - fy) + (c110 - c010) * fy) * (1 - fz) + ((c101 - c001) * (1 - fy) + (c111 - c011) * fy) * fz;
  const dy = (c10 - c00) * (1 - fz) + (c11 - c01) * fz;
  const dz = c1 - c0;
  const l = Math.hypot(dx, dy, dz);
  return l > 1.0e-12 ? [value, dx / l, dy / l, dz / l] : [value, 0, 0, 1];
}

const QUERIES = { torus, hull, capsules, grid };

/** [distance, nx, ny, nz] of the body-frame point `p` in the field of `shape`. */
export function fieldQuery(shape, p) {
  return QUERIES[shape.field](shape, p);
}
