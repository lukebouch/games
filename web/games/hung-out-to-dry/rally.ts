// A circuit over the suspension bridge and back down the west coast.
// Keep just the coordinates here. Nothing about rendering or the room enters the flight tests.
import type { Rally } from './rules.ts';
import { clamp, round, turn } from '../../kit/math.ts';
import { HOOP, type Spot } from './land.ts';
import { newBody, PITCH, TURN_IN, type Control, type Body } from './physics.ts';

const way = [
  [25, 64, 378],
  [-20, 101, 160],
  [38, 64, -24],
  [25, 95, -180],
  [-140, 146, -216],
  [-333, 110, -160],
  [-437, 71, 8],
  [-394, 64, 226],
  [-279, 70, 379],
  [-136, 48, 501],
  [-12, 64, 537],
];
export const GATES: Spot[] = way.map(([x, y, z], i) => {
  // The opening bisects the two legs, so you see a circle as you bank through a turn.
  const [px, , pz] = way[(i + way.length - 1) % way.length],
    [nx, , nz] = way[(i + 1) % way.length];
  const incoming = Math.atan2(px - x, pz - z),
    outgoing = Math.atan2(x - nx, z - nz);
  return { x, y, z, yaw: incoming + turn(outgoing - incoming) / 2 };
});
export const gate = (score: number) => GATES[score % GATES.length];
type Point = Pick<Spot, 'x' | 'y' | 'z'>;

/** Cut the actual flight segment by the hoop's plane. Being near the edge is not a pass. */
export function crosses(g: Spot, from: Point, to: Point) {
  const sin = Math.sin(g.yaw),
    cos = Math.cos(g.yaw);
  const a = (from.x - g.x) * sin + (from.z - g.z) * cos;
  const b = (to.x - g.x) * sin + (to.z - g.z) * cos;
  if (!((a > 0 && b <= 0) || (a < 0 && b >= 0))) return false;
  const t = a / (a - b);
  const u = (from.x - g.x + (to.x - from.x) * t) * cos - (from.z - g.z + (to.z - from.z) * t) * sin;
  const v = from.y - g.y + (to.y - from.y) * t;
  return u * u + v * v <= HOOP * HOOP;
}

/** Line up side by side, all the same distance from the first gate. */
export function rallyStart(lane: number) {
  const a = GATES.at(-1)!,
    b = GATES[0],
    distance = Math.hypot(a.x - b.x, a.z - b.z);
  const yaw = Math.atan2(a.x - b.x, a.z - b.z) + (lane % 2 ? 1 : -1) * (1 + 2 * Math.floor(lane / 2)) * 0.042;
  return newBody(b.x + Math.sin(yaw) * distance, b.y, b.z + Math.cos(yaw) * distance, yaw);
}

/** Aim slightly apart to leave room for someone on the same line. Save boost for the long straights. */
export function steer(b: Body, score: number, lane: number, skill: number): Control {
  const aim = gate(score);
  const offset = ((lane % 8) - 3.5) * 1.4;
  const x = b.x - aim.x - Math.cos(aim.yaw) * offset,
    z = b.z - aim.z + Math.sin(aim.yaw) * offset;
  const far = Math.hypot(x, z);
  const yaw = turn(Math.atan2(x, z) - b.yaw - b.w / TURN_IN);
  const pitch = Math.atan2(aim.y - b.y, far);
  return {
    x: clamp(-yaw * 2.8, -1, 1),
    y: clamp((1.32 * pitch - 0.32 * b.pitch) / PITCH, -1, 1),
    boost: skill > 0 && Math.abs(yaw) < 0.25 && far > (skill === 1 ? 130 : 72) && !b.dry,
    fire: false,
    roll: false,
  };
}

/** After a crash or a missed hoop, take the same leg again from the last one passed. */
export function restart(score: number, lane: number) {
  if (!score) return rallyStart(lane);
  const a = gate(score - 1),
    b = gate(score);
  return newBody(a.x, a.y, a.z, Math.atan2(a.x - b.x, a.z - b.z));
}
export function lapTime(seconds: number) {
  const n = Math.round(seconds * 100);
  return (
    Math.floor(n / 6000) +
    ':' +
    String(Math.floor(n / 100) % 60).padStart(2, '0') +
    '.' +
    String(n % 100).padStart(2, '0')
  );
}

/** Record the pass even partway through a lap, for ranking tied pilots at the whistle. */
export function pass(r: Rally, score: number, time: number) {
  r.last = round(time, 1000);
  if (score % GATES.length) return 0;
  const lap = round(time - r.since, 1000);
  r.since = r.last;
  r.best = r.best ? Math.min(r.best, lap) : lap;
  return lap;
}
