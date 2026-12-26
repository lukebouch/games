// The big ones, which aren't to be bothered: head down at whoever stands too near for too long, and then at them.
import type { Player } from '../../fight/players.ts';
import { REEK } from '../../forage/plants.ts';
import { jumper } from '../../parts.ts';
import { beside, gap, type Place } from '../haunts.ts';
import { YOUNG } from '../kinds.ts';
import { CHARGE, GO, WARN, ticks } from '../way.ts';
import { THINK, type Animal, type Wild } from './wild.ts';

/** Ticks somebody can stand too near before it minds. */
const PATIENCE = 40;
/** How far off somebody has to be to be let go, in metres. */
const SAFE = 34;
const reeks = (p: Player) => jumper(p).ate?.k === REEK;

/** Counts how long somebody has stood too near one of those that mind. */
export function crowd(w: Wild, a: Animal, now: number) {
  const { temper } = a.k;
  if (!temper || a.look === YOUNG || a.mad || now < a.calm || w.away(a)) return;
  if (a.act[0] === CHARGE && a.at.rest < 0) return;
  let who: Player | null = null;
  let { near } = temper;
  for (const p of w.about) {
    const d = gap(p.body, a.at);
    if (d < near && Math.abs(p.body.y - a.at.y) < 3 && !jumper(p).air && !reeks(p)) {
      near = d;
      who = p;
    }
  }
  a.crowded = who ? a.crowded + THINK : Math.max(0, a.crowded - THINK);
  if (who && a.crowded >= PATIENCE) warn(w, a, who);
}
/** Head down at them. They have until it has finished pawing the ground to be somewhere else. */
export function warn(w: Wild, a: Animal, p: Player, went = 0): boolean {
  const { temper } = a.k;
  if (!temper || a.mad || w.away(a) || a.h.all.some(o => o !== a && o.mad)) return false;
  a.crowded = 0;
  w.face(a, WARN, p.body, 9);
  a.mad = { p, at: a.act[1] + ticks(temper.warns * (went ? 0.75 : 1)), went };
  return true;
}
export function rage(w: Wild, a: Animal, now: number) {
  if (a.act[0] !== CHARGE) charge(w, a, now);
  else if (a.at.rest >= 0.7) turn(w, a, now);
}
/** Once it has run past them: at them again if they are still about, or back to its herd. */
function turn(w: Wild, a: Animal, now: number) {
  const { p, went } = a.mad!;
  a.mad = null;
  a.calm = now + ticks(3.5);
  const inReach = gap(p.body, a.at) < 13 && Math.abs(p.body.y - a.at.y) < 3;
  if (went < 2 && p.alive && inReach && warn(w, a, p, went)) return;
  if (a.k.life === 'crag') return;
  const to = beside(w.land, a.k.needs, a.h, 5, w.rnd);
  if (to) w.send(a, GO, to, 4, 20);
}
/** Straight at where they are now and on past it, as it can't stop. */
function charge(w: Wild, a: Animal, now: number) {
  const { p, at, went } = a.mad!;
  if (now < at) return;
  a.mad = null;
  a.calm = now + ticks(3);
  const dx = p.body.x - a.at.x;
  const dz = p.body.z - a.at.z;
  const d = Math.hypot(dx, dz);
  if (!p.alive || d > SAFE || d < 0.3 || jumper(p).air || reeks(p)) {
    a.until = now;
    return;
  }
  w.from(a);
  const far = d + 7;
  const past: Place = { x: w.spot.x + (dx / d) * far, z: w.spot.z + (dz / d) * far };
  const end = w.straight({ ...a.k.needs, wide: 0 }, w.spot, past);
  if (!end || Math.hypot(end[0] / 10 - w.spot.x, end[1] / 10 - w.spot.z) < 2.5) {
    a.until = now;
    return;
  }
  w.set(a, CHARGE, end, 1);
  a.mad = { p, at: 0, went: went + 1 };
}

/** Whoever is in the way of one that is running goes flying. It never puts anyone out. */
export function trample(w: Wild, a: Animal) {
  const [l, wide, h] = a.k.size;
  const toss = a.k.temper!.toss * (a.act[0] === CHARGE ? 1 : 0.7);
  for (const p of w.about) {
    const b = p.body;
    const x = b.x - a.at.x;
    const z = b.z - a.at.z;
    const along = x * a.at.dx + z * a.at.dz;
    const across = x * -a.at.dz + z * a.at.dx;
    if (along < -l / 2 - 0.3 || along > l / 2 + 0.9 || Math.abs(across) > wide / 2 + 0.55) continue;
    if (b.y > a.at.y + h || b.y < a.at.y - 1.6 || !w.loose(p)) continue;
    const side = across < 0 ? -1 : 1;
    w.fling(p, a.at.dx * 0.86 - a.at.dz * side * 0.5, a.at.dz * 0.86 + a.at.dx * side * 0.5, toss, toss * 0.62);
  }
}
/** Which way a robot had better go to be out of the way of one that is coming, or null if none is. */
export function dodge(w: Wild, p: Player): Place | null {
  const b = p.body;
  for (const a of w.tempers) {
    const { at } = a;
    const act = a.act[0];
    if ((act !== WARN && act !== CHARGE) || Math.abs(at.x - b.x) > 24 || Math.abs(at.z - b.z) > 24) continue;
    const x = b.x - at.x;
    const z = b.z - at.z;
    const d = Math.hypot(x, z) || 1;
    // Pawing the ground at them: back off. Running at them: aside.
    if (act === WARN && a.mad?.p === p && d < 14) return { x: x / d, z: z / d };
    if (at.v < 4 || at.off) continue;
    const along = x * at.dx + z * at.dz;
    const across = x * -at.dz + z * at.dx;
    if (along > -1 && along < 16 && Math.abs(across) < a.k.size[1] / 2 + 1.7) {
      const s = across < 0 ? -1 : 1;
      return { x: -at.dz * s, z: at.dx * s };
    }
  }
  return null;
}
