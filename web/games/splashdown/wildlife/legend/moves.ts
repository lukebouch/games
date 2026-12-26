// What a legend does to those who bother it: one of its moves, always for all to see before anything comes of it.
import { clamp, pick } from '../../../../kit/math.ts';
import { TICK } from '../../../../shared/protocol.ts';
import { sees } from '../../../../engine/world.ts';
import type { Player } from '../../fight/players.ts';
import { beside, gap, type Place } from '../haunts.ts';
import { REACT } from '../herds.ts';
import { BLOWS, RINGS, THROWN, WIND, type Move } from '../legends.ts';
import { can, cellAt, tenths, type Needs } from '../land.ts';
import { GO, HURL, LOOK, SPOUT, STAMP, WARN, ticks } from '../way.ts';
import type { Body } from './body.ts';
import { circle } from './sky.ts';

/** Whom it goes for: how far off they are and which way from `spot`, and how long it rests after. */
type Aim = { p: Player; d: number; dx: number; dz: number; rest: number };
/** Its furthest jet, in metres. */
const SPOUTS = 27;
/** How worn down it is, 0 to 1. */
const worn = (b: Body) => b.hurt / b.k.tough;
/** They are about as high up as it is. */
const level = (b: Body, p: Player) => Math.abs(p.body.y - b.spot.y) < 3;

/** Whether each is any use against them now, and how it starts on it. What comes of it is in strikes.ts. */
const MOVES: Record<Move, { fits(b: Body, aim: Aim): boolean; start(b: Body, aim: Aim): void }> = {
  stamp: {
    fits: (b, { p, d }) => d < RINGS - 4 && level(b, p),
    start: (b, { p, rest }) => b.face(STAMP, p.body, WIND.stamp + 0.9 + rest),
  },
  hurl: {
    fits: (b, { d }) => d > 5 && d < b.k.reach,
    start(b, { p: { body }, rest }) {
      b.face(HURL, body, WIND.hurl + rest);
      // At where they are going rather than where they are, and sometimes one after another.
      const t = b.act[1] + ticks(WIND.hurl) + THROWN;
      const lead = (WIND.hurl + THROWN * TICK) * 0.55;
      const at = { x: body.x + clamp(body.vx, -7, 7) * lead, z: body.z + clamp(body.vz, -7, 7) * lead };
      mark(b, at, body.y, t);
    },
  },
  spout: {
    fits: (b, { p, d }) => d < SPOUTS && p.body.y - b.spot.y < 9,
    start: (b, { p, dx, dz, rest }) => b.face(SPOUT, p.body, WIND.spout + BLOWS + rest, tenths(clearWay(b, dx, dz))),
  },
  rush: {
    fits: (b, { p, d, dx, dz }) =>
      d > 3 && d < 26 && level(b, p) && !!b.straight(charging(b), dx, dz, d + 8, Math.min(d, 8)),
    start(b, { p }) {
      b.rushing = p;
      b.face(WARN, p.body, WIND.rush);
    },
  },
  bolts: { fits: (b, { d }) => d < b.k.reach, start: storm },
};

export function attack(b: Body, p: Player) {
  const {
    k,
    host: { rnd },
  } = b;
  const d = b.off(p);
  const rest = k.rest * (0.75 + rnd() * 0.5) * (worn(b) > 0.6 ? 0.8 : 1);
  b.from();
  const dx = (p.body.x - b.spot.x) / (d || 1);
  const dz = (p.body.z - b.spot.z) / (d || 1);
  const aim: Aim = { p, d, dx, dz, rest };
  const fit = k.moves.filter(m => MOVES[m].fits(b, aim));
  if (fit.length) MOVES[pick(fit, rnd)].start(b, aim);
  else chase(b, p);
}

/** Lightning: one where they stand and more about them, one after another, or a row of it going by. */
function storm(b: Body, { p: { body }, rest }: Aim) {
  const { rnd } = b.host;
  const now = b.host.ticks;
  const t = now + REACT + ticks(WIND.bolts);
  const many = worn(b) > 0.5 ? 6 : 4;
  const row = rnd() < 0.4;
  const a = rnd() * Math.PI * 2;
  for (let i = 0; i < many; i++) {
    let out = 0;
    if (row) out = (i - (many - 1) / 2) * 4.6;
    else if (i) out = 4 + rnd() * 5;
    const turn = row ? a : a + i * 2.4;
    const at = {
      x: body.x + body.vx * 0.5 + Math.cos(turn) * out,
      z: body.z + body.vz * 0.5 + Math.sin(turn) * out,
    };
    mark(b, at, body.y, t + i * (row ? 12 : 17));
  }
  b.until = now + ticks(WIND.bolts + many * 0.25 + rest);
  circle(b, body);
}
/** It charges through less room than it would choose to walk in. */
export const charging = ({ k: { needs } }: Body): Needs => ({ ...needs, wide: Math.max(0, needs.wide - 1) });
/** How far a jet of water goes that way before something is in it. */
function clearWay({ host: { world }, spot, k }: Body, dx: number, dz: number): number {
  const { x, y, z } = spot;
  const mouth = y + 3.6 * k.big;
  for (let d = 6; d <= SPOUTS; d += 1.5) {
    const end = mouth - ((mouth - y - 1) / SPOUTS) * d;
    if (!sees(world, x + dx * 4, mouth, z + dz * 4, x + dx * d, end, z + dz * d)) return Math.max(6, d - 1);
  }
  return SPOUTS;
}
/** Something will come down there, on whatever there is to stand on near that height. */
function mark(b: Body, { x, z }: Place, y: number, at: number) {
  const { land } = b;
  const c = cellAt(land, x, z);
  if (c < 0) return;
  const floor = Math.max(land.y[c], land.water[c]);
  b.marks = [...b.marks, tenths(x), tenths(z), Math.round((Math.abs(floor - y) < 6 ? floor : y) * 10), at];
}

/** After whoever is too far off to be got at, though not far from home. */
function chase(b: Body, p: Player) {
  if (b.flies) {
    b.until = b.host.ticks + ticks(1);
    circle(b, p.body);
    return;
  }
  const { home, land, k } = b;
  const dx = p.body.x - home[0];
  const dz = p.body.z - home[1];
  const f = Math.min(1, (home[2] * 1.5) / (Math.hypot(dx, dz) || 1));
  for (const g of [f, f * 0.7, f * 0.4]) {
    const to = { x: home[0] + dx * g, z: home[1] + dz * g };
    const stands = can(land, k.needs, cellAt(land, to.x, to.z));
    const near = stands ? to : beside(land, k.needs, to, 6, b.host.rnd);
    if (near && gap(near, b.at) > 2 && b.send(GO, near, 0.3)) return;
  }
  b.face(LOOK, p.body, 1.2);
}
