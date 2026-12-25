/**
 * Pointy-top axial hex grid math utilities.
 * Pure ES module compatible with both browsers and Node.js 22.
 *
 * Edge directions (clockwise starting from East):
 *   0: E  (+1,  0)
 *   1: SE ( 0, +1)
 *   2: SW (-1, +1)
 *   3: W  (-1,  0)
 *   4: NW ( 0, -1)
 *   5: NE (+1, -1)
 */

export const HEX_DIRS = Object.freeze([
  Object.freeze({ dq: 1, dr: 0 }),
  Object.freeze({ dq: 0, dr: 1 }),
  Object.freeze({ dq: -1, dr: 1 }),
  Object.freeze({ dq: -1, dr: 0 }),
  Object.freeze({ dq: 0, dr: -1 }),
  Object.freeze({ dq: 1, dr: -1 }),
]);

const SQRT3 = Math.sqrt(3);

function normalizeZero(n) {
  return n === 0 ? 0 : n;
}

/**
 * Canonical string key for axial coordinates (q, r).
 */
export function hexKey(q, r) {
  return `${normalizeZero(q)},${normalizeZero(r)}`;
}

/**
 * Parse a canonical hexKey string back into { q, r }.
 */
export function parseHexKey(key) {
  const idx = key.indexOf(',');
  const q = Number(key.slice(0, idx));
  const r = Number(key.slice(idx + 1));
  return { q: normalizeZero(q), r: normalizeZero(r) };
}

/**
 * Return all 6 neighbor coordinates and their direction index (0..5).
 */
export function hexNeighbors(q, r) {
  return HEX_DIRS.map((d, dir) => ({
    q: normalizeZero(q + d.dq),
    r: normalizeZero(r + d.dr),
    dir,
  }));
}

/**
 * Return the opposite edge direction (0..5).
 */
export function oppositeDir(dir) {
  return ((dir + 3) % 6 + 6) % 6;
}

/**
 * Convert pointy-top axial coordinates (q, r) to 2D pixel center { x, y }.
 */
export function axialToPixel(q, r, size) {
  const x = size * SQRT3 * (q + r / 2);
  const y = size * 1.5 * r;
  return { x: normalizeZero(x), y: normalizeZero(y) };
}

/**
 * Convert 2D pixel coordinates (x, y) to nearest pointy-top axial hex { q, r }
 * using exact cube-coordinate rounding.
 */
export function pixelToAxial(x, y, size) {
  const qFrac = ((SQRT3 / 3) * x - y / 3) / size;
  const rFrac = ((2 / 3) * y) / size;
  const sFrac = -qFrac - rFrac;

  let rq = Math.round(qFrac);
  let rr = Math.round(rFrac);
  const rs = Math.round(sFrac);

  const dq = Math.abs(rq - qFrac);
  const dr = Math.abs(rr - rFrac);
  const ds = Math.abs(rs - sFrac);

  if (dq > dr && dq > ds) {
    rq = -rr - rs;
  } else if (dr > ds) {
    rr = -rq - rs;
  }

  return { q: normalizeZero(rq), r: normalizeZero(rr) };
}

/**
 * Return the 6 effective terrain edges for a tile after applying its clockwise rotation (0..5).
 * Index d corresponds to world direction d (0=E..5=NE).
 */
export function getEffectiveEdges(tile) {
  const rot = ((tile.rotation || 0) % 6 + 6) % 6;
  const edges = tile.edges;
  const out = new Array(6);
  for (let d = 0; d < 6; d++) {
    out[d] = edges[(d - rot + 6) % 6];
  }
  return out;
}

/**
 * Axial hex Manhattan distance between two hexes.
 */
export function hexDistance(q1, r1, q2, r2) {
  const dq = q1 - q2;
  const dr = r1 - r2;
  const ds = -(q1 + r1) - -(q2 + r2);
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds));
}
