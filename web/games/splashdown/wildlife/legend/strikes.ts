// What comes of a legend's moves: whoever is in the way goes flying, and what was in their hands goes the other way.
import { TICK } from '../../../../shared/protocol.ts';
import { BESIDE, BLOWS, JET, RING, RINGS, SPLAT, STRUCK, THICK, WIND } from '../legends.ts';
import { REACT } from '../herds.ts';
import { BOLT, CHARGE, SPOUT, STAMP, WARN } from '../way.ts';
import type { Body } from './body.ts';
import { charging } from './moves.ts';

/** Ticks a mark is kept after what was to come down there has, for browsers to have shown it. */
const SHOWN = 120;
/** They are gone through once in this many ticks. */
const SWEEP = 30;

/** `t` is how many seconds into the act it is. */
const STRIKES: Readonly<Record<number, (b: Body, t: number) => void>> = {
  [WARN]: rush,
  [STAMP]: ring,
  [SPOUT]: jet,
  [CHARGE]: barge,
  [BOLT](b) {
    if (b.k.shy) barge(b);
  },
};
export function strike(b: Body, now: number) {
  STRIKES[b.act[0]]?.(b, (now - b.act[1]) * TICK);
  if (b.marks.length) fall(b, now);
}
/** It has pawed the ground, and runs at them. */
function rush(b: Body, t: number) {
  const p = b.rushing;
  if (!p || t < WIND.rush - REACT * TICK) return;
  b.rushing = null;
  b.from();
  const dx = p.body.x - b.spot.x;
  const dz = p.body.z - b.spot.z;
  const d = Math.hypot(dx, dz) || 1;
  const end = d < 34 ? b.straight(charging(b), dx / d, dz / d, d + 8, 3) : null;
  if (end) b.set(CHARGE, end, b.k.rest);
  else b.until = b.host.ticks;
}
/** A ring goes out over the ground. */
function ring(b: Body, t: number) {
  const { at } = b;
  const r = (t - WIND.stamp) * RING;
  if (t <= WIND.stamp || r >= RINGS) return;
  for (const p of b.people) {
    const { x, y, z, ground } = p.body;
    const d = b.off(p);
    if (d < r + 0.35 && d > r - THICK - 0.35 && ground && y < at.y + 2.6 && y > at.y - 2.2)
      b.toss(p, x - at.x, z - at.z, 0.8);
  }
}
/** How far ahead of it somebody is, and how far to its side. */
const ahead = ({ at }: Body, x: number, z: number) => (x - at.x) * at.dx + (z - at.z) * at.dz;
const aside = ({ at }: Body, x: number, z: number) => (z - at.z) * at.dx - (x - at.x) * at.dz;
function jet(b: Body, t: number) {
  if (t <= WIND.spout || t >= WIND.spout + BLOWS) return;
  const { act, at } = b;
  const front = Math.min(act[5] / 10, (t - WIND.spout) * JET);
  for (const p of b.people) {
    const { x, y, z } = p.body;
    const along = ahead(b, x, z);
    if (along > 1.5 && along < front && Math.abs(aside(b, x, z)) < BESIDE && y < at.y + 5)
      b.toss(p, at.dx, at.dz, 1.05);
  }
}
/** It runs into them. */
function barge(b: Body) {
  const { at, k } = b;
  if (at.v <= 3) return;
  const [l, w] = k.sideways ? [k.size[1], k.size[0]] : k.size;
  const h = k.size[2];
  for (const p of b.people) {
    const { x, y, z } = p.body;
    const across = aside(b, x, z);
    if (Math.abs(ahead(b, x, z)) >= l / 2 + 0.8 || Math.abs(across) >= w / 2 + 0.5) continue;
    if (y >= at.y + h || y <= at.y - 1.6) continue;
    const s = across < 0 ? -1 : 1;
    b.toss(p, at.dx * 0.8 - at.dz * s * 0.6, at.dz * 0.8 + at.dx * s * 0.6, 1);
  }
}

/** What it threw, or its lightning, comes down where it is marked. */
function fall(b: Body, now: number) {
  const { marks } = b;
  for (let i = 0; i < marks.length; i += 4) {
    if (marks[i + 3] === now) land(b, marks[i] / 10, marks[i + 1] / 10, marks[i + 2] / 10);
  }
  if (now % SWEEP === 0) b.marks = shown(marks, now);
}
function land(b: Body, x: number, z: number, y: number) {
  const near = b.flies ? STRUCK : SPLAT;
  b.again();
  for (const p of b.people) {
    const dx = p.body.x - x;
    const dz = p.body.z - z;
    if (Math.hypot(dx, dz) < near && Math.abs(p.body.y - y) < 2.6) b.toss(p, dx || 0.1, dz, 0.85);
  }
  b.herds.noise(x, z, 30);
}
/** Those marks there is still something to see of, being the very same list if that is all of them. */
function shown(marks: number[], now: number): number[] {
  const left: number[] = [];
  for (let i = 0; i < marks.length; i += 4) {
    if (now < marks[i + 3] + SHOWN) left.push(...marks.slice(i, i + 4));
  }
  return left.length < marks.length ? left : marks;
}
