// The Apex Cove circuit: a closed Catmull-Rom spline through eleven control points
// around a sandy cove. The spline is sampled once into a dense centreline; every
// racing rule (road or grass, checkpoints, laps, positions, boost pads) is answered
// from those samples, so the drawn road and the driven road are the same road.

import { FIELD } from './config.js';

export const ROAD_HALF = 46;

/** Control points of the loop, clockwise from the start straight at the top. */
const CONTROL = [
  [620, 104], [884, 84], [1064, 150], [1128, 320], [1032, 478],
  [876, 592], [628, 628], [392, 592], [228, 500], [152, 340],
  [196, 182], [392, 96],
];

const SAMPLES_PER_SEGMENT = 24;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildCentreline() {
  const points = [];
  const count = CONTROL.length;
  for (let segment = 0; segment < count; segment += 1) {
    const p0 = CONTROL[(segment + count - 1) % count];
    const p1 = CONTROL[segment];
    const p2 = CONTROL[(segment + 1) % count];
    const p3 = CONTROL[(segment + 2) % count];
    for (let step = 0; step < SAMPLES_PER_SEGMENT; step += 1) {
      const [x, y] = catmullRom(p0, p1, p2, p3, step / SAMPLES_PER_SEGMENT);
      points.push({ x, y });
    }
  }
  // Cumulative distance along the loop, for lap progress in metres.
  let total = 0;
  for (let index = 0; index < points.length; index += 1) {
    const a = points[index];
    const b = points[(index + 1) % points.length];
    a.dist = total;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return { points, length: total };
}

export const TRACK = buildCentreline();

/** Sample index of the start/finish line: the top of the start straight. */
export const START_INDEX = 0;

/** Boost pads sit on these centreline indices, drawn as chevron strips on the road. */
export const BOOST_INDICES = [42, 118, 196];

export function trackPoint(index) {
  const count = TRACK.points.length;
  return TRACK.points[((index % count) + count) % count];
}

/** Direction of travel at a sample, as a unit vector. */
export function trackDirection(index) {
  const a = trackPoint(index - 2);
  const b = trackPoint(index + 2);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

/**
 * The nearest centreline sample to (x, y), searching only a window around
 * `hint` so a car's progress can never teleport across the cove. Returns the
 * sample index and the signed distance from the centreline.
 */
export function nearestSample(x, y, hint, window = 42) {
  const count = TRACK.points.length;
  let bestIndex = hint;
  let bestDist2 = Infinity;
  for (let offset = -window; offset <= window; offset += 1) {
    const index = (((hint + offset) % count) + count) % count;
    const point = TRACK.points[index];
    const dist2 = (point.x - x) ** 2 + (point.y - y) ** 2;
    if (dist2 < bestDist2) {
      bestDist2 = dist2;
      bestIndex = index;
    }
  }
  return { index: bestIndex, distance: Math.sqrt(bestDist2) };
}

/** True when (x, y) is on the asphalt (within the road half width, plus the car's own half). */
export function onRoad(x, y, hint) {
  return nearestSample(x, y, hint).distance <= ROAD_HALF + 4;
}

/** World-to-screen is identity at 1280x720; this helper keeps render code honest about the field. */
export function fieldSize() {
  return { width: FIELD.width, height: FIELD.height };
}
