// The Ember Ridge Circuit as a baked centreline: a closed Catmull-Rom spline
// through TRACK_POINTS, sampled densely, with a cumulative distance table so any
// point on the track can be named by how far along the lap it sits.

import { TRACK, TRACK_POINTS, WORLD } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Bake the spline into points, tangents and a distance table. */
function bake() {
  const n = TRACK_POINTS.length;
  const points = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let s = 0; s < TRACK.samplesPerSegment; s += 1) {
      points.push(catmullRom(p0, p1, p2, p3, s / TRACK.samplesPerSegment));
    }
  }
  const count = points.length;
  const dist = new Float64Array(count + 1);
  for (let i = 0; i < count; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % count];
    dist[i + 1] = dist[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return { points, dist, length: dist[count] };
}

const baked = bake();
export const CENTER = baked.points;
export const CENTER_DIST = baked.dist;
export const TRACK_LENGTH = baked.length;

/** Centreline point + tangent at distance `s` along the lap (wraps). */
export function pointAt(s) {
  const wrapped = ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  let lo = 0;
  let hi = CENTER.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (CENTER_DIST[mid + 1] < wrapped) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.min(lo, CENTER.length - 1);
  const a = CENTER[i];
  const b = CENTER[(i + 1) % CENTER.length];
  const segLen = CENTER_DIST[i + 1] - CENTER_DIST[i] || 1;
  const t = (wrapped - CENTER_DIST[i]) / segLen;
  const x = a[0] + (b[0] - a[0]) * t;
  const y = a[1] + (b[1] - a[1]) * t;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { x, y, tx: (b[0] - a[0]) / len, ty: (b[1] - a[1]) / len, index: i };
}

/** Signed distance along the lap of the centreline sample nearest (x, y). */
export function nearestS(x, y, hintIndex) {
  // Coarse scan from the hint (the caller's last index) outward: the track is a
  // loop, so a local search around the hint stays correct while cars move.
  const count = CENTER.length;
  let best = hintIndex ?? 0;
  let bestD = Infinity;
  const span = 90;
  for (let k = -span; k <= span; k += 1) {
    const i = (((hintIndex ?? 0) + k) % count + count) % count;
    const p = CENTER[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the local search looks lost (car far from the line), fall back to a full scan.
  if (bestD > 240 * 240) {
    for (let i = 0; i < count; i += 1) {
      const p = CENTER[i];
      const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return { index: best, dist: Math.sqrt(bestD), s: CENTER_DIST[best] };
}

/** Lateral offset of (x, y) from the centreline at sample `index` (+ = left of travel). */
export function lateralOffset(x, y, index) {
  const a = CENTER[index];
  const b = CENTER[(index + 1) % CENTER.length];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  return ((x - a[0]) * -dy + (y - a[1]) * dx) / len;
}

/** Curvature ahead: the heading change over `ahead` units, signed. */
export function curvatureAt(s, ahead) {
  const p0 = pointAt(s);
  const p1 = pointAt(s + ahead);
  return Math.atan2(p1.ty, p1.tx) - Math.atan2(p0.ty, p0.tx);
}

/** Grid slot for car `slot` (0 = pole): two cars a row, rows behind the line. */
export function gridSlot(slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const base = pointAt(-26 - row * 62);
  const px = -base.ty * side * 30;
  const py = base.tx * side * 30;
  return { x: base.x + px, y: base.y + py, angle: Math.atan2(base.ty, base.tx) };
}

/** A few scenery anchors: the lake inside the northern loop, the beach corner. */
export const SCENERY = {
  lake: { x: 1430, y: 640, rx: 210, ry: 120 },
  beach: { x: 2140, y: 1360, r: 120 },
  grandstand: { x: 1180, y: 1470, w: 420, h: 46 },
};

export { WORLD };
