// Paint on a steed: where on its coat it lands, and what it makes of that.
import { clamp } from '../../../kit/math.ts';
import { paintOf, type Player } from '../fight/players.ts';
import type { Host, Spot } from '../parts.ts';
import { SPEC } from './kinds.ts';
import type { Saddle } from './saddle.ts';
import type { Mount, Stable } from './stable.ts';
import type { Temper } from './temper.ts';

/** The most paint kept on one. */
const COAT = 14;
/** How often an ostrich that is painted throws whoever is on it. */
const THROWS = 0.45;
/** Its sides, as wildlife/bones.ts coat numbers them. */
const LEFT = 0;
const RIGHT = 1;
const TOP = 2;
const BACK = 3;
const FRONT = 4;

function sideOf(across: number, up: number, along: number) {
  if (up > 0.4) return TOP;
  if (Math.abs(along) > 0.46) return along < 0 ? FRONT : BACK;
  return across < 0 ? LEFT : RIGHT;
}
/** Its coat keeps the paint, where it landed. */
export function stain(host: Host, m: Mount, by: Player, { x, y, z }: Spot) {
  const q = m.at;
  const { long, wide, high } = SPEC[q.kind];
  const sn = Math.sin(q.yaw);
  const cs = Math.cos(q.yaw);
  const dx = x - q.x;
  const dz = z - q.z;
  // Shares of its length, width and height, from its middle.
  const along = clamp((dx * sn + dz * cs) / (long * 2), -0.5, 0.5);
  const across = clamp((dx * cs - dz * sn) / (wide * 2), -0.5, 0.5);
  const up = clamp((y - q.y) / high - (q.kind === 'dolphin' ? 0 : 0.5), -0.5, 0.5);
  const side = sideOf(across, up, along);
  const u = Math.round((along + 0.5) * 15);
  const v = Math.round(((side === TOP ? across : up) + 0.5) * 15);
  const whose = paintOf(host.teams, by);
  const mark = whose + 32 * (side + 8 * (u + 16 * v));
  m.paint = m.paint.length < COAT ? [...m.paint, mark] : m.paint.with(Math.floor(host.rnd() * COAT), mark);
}
/** Paint has met one, there: it minds, and may throw whoever is on it. */
export function sting(host: Host, stable: Stable, temper: Temper, saddle: Saddle, m: Mount, by: Player, at: Spot) {
  const q = m.at;
  const rider = stable.riderOf(m);
  const { fright } = SPEC[q.kind];
  // Their own side's paint is only a nuisance to it.
  if (rider && rider !== by && host.teams && rider.team === by.team) return;
  if (!rider) temper.hate(m, by);
  // What is a shell for? Only its head and legs mind.
  const ahead = -((at.x - q.x) * Math.sin(q.yaw) + (at.z - q.z) * Math.cos(q.yaw));
  if (fright === 'tuck' && ahead < 1.15 && at.y - q.y > 0.3) return;
  if (!temper.scare(m, by.body.x, by.body.z)) return;
  if (rider && fright === 'dash' && host.rnd() < THROWS) saddle.thrown(rider, m);
}
