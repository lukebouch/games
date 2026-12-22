// The browser's side of the day's visitors: puts them on the island as they are first heard of, draws what moves, and says who is in town.
import { still } from '../../../kit/canvas/motion.ts';
import { TICK } from '../../../shared/protocol.ts';
import { bake, type Baked, type Scene } from '../../paintball/bake.ts';
import type { World } from '../../paintball/world.ts';
import type { Show } from '../parts.ts';
import type { View } from '../protocol.ts';
import { answerOf } from './server.ts';
import { ANSWERS } from './sounds.ts';
import { PLOT, parties, placed, plot, withTown, type Party } from './town.ts';

/** How far off what moves there is drawn, in metres, and how long each frame may go on getting them ready, in milliseconds, before the match and during it. */
const SEEN = 230, BEFORE = 9, DURING = 3;
/** How many seconds into the match the radio is told who is in town, so that its good morning comes first, and when it is too late to. */
const TELL = 1.5, LATE = 40;

/** Takes out what lies beyond the plot and what there is of its ground, since the island has its own there, and puts the rest where it stands. */
export function moved(b: Baked, x: number, y: number, z: number): Baked {
  const { pos, idx } = b, far = (i: number) => Math.abs(pos[i * 3]) > PLOT / 2 || Math.abs(pos[i * 3 + 2]) > PLOT / 2;
  const flat = (i: number) => Math.abs(pos[idx[i] * 3 + 1]) < 1e-3 && Math.abs(pos[idx[i + 1] * 3 + 1]) < 1e-3 && Math.abs(pos[idx[i + 2] * 3 + 1]) < 1e-3;
  let n = 0;
  const keep = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i += 3) if (!far(idx[i]) && !far(idx[i + 1]) && !far(idx[i + 2]) && !flat(i)) { keep[n++] = idx[i]; keep[n++] = idx[i + 1]; keep[n++] = idx[i + 2]; }
  const at = pos.slice();
  for (let i = 0; i < at.length; i += 3) { at[i] += x; at[i + 1] += y; at[i + 2] += z; }
  return { ...b, pos: at, idx: keep.slice(0, n) };
}
/** Lights one lot of visitors by themselves, on level ground, a little at a time, and puts them where they stand. */
function* baked(w: World, { visitor, ground: g, turn }: Party): Generator<void, Scene> {
  const alone = plot(w, visitor, turn, g.bare ? '#eed7a0' : '#86c353');
  yield;
  const it = bake(alone, true);
  let r = it.next();
  while (!r.done) { yield; r = it.next(); }
  yield;
  const put = (b: Baked) => moved(b, g.x, g.y, g.z), { detailNear: near, detailMid: mid, wheels, vista } = r.value;
  return { ...put(r.value), vista, wheels: wheels.map(p => ({ ...p, ...put(p), motion: { ...p.motion, x: p.motion.x + g.x, y: p.motion.y + g.y, z: p.motion.z + g.z } })), ...(near ? { detailNear: put(near) } : {}), ...(mid ? { detailMid: put(mid) } : {}) };
}

export const showVisitors: Show = ({ field, news, sound, now }) => {
  let v: View | null = null, from: World | null = null, was = '', here: World | null = null, all: Party[] = [], told = false, tick = 0;
  let job: Generator<void, Scene> | null = null, todo: Party[] = [], done: Scene[] = [];
  /** When each thing that answers last did, by `answerOf`, and those of them not to be heard, from before you came. */
  const rung = new Map<number, number>();
  let first = true;
  return {
    /** The island with them on it, which is what everything else goes by from then on. They are drawn once they are lit. */
    world(w, next) {
      const town = (next.town ?? []).join();
      if (w !== from || town !== was) {
        from = w; was = town; here = withTown(w, next.town); all = parties(next.town);
        todo = [...all]; done = []; job = null;
        field.guests(here, []);
      }
      return here ?? w;
    },
    view(next) {
      v = next;
      const l = v.rung ?? [];
      for (let i = 0; i < l.length; i += 2) {
        if (rung.get(l[i]) === l[i + 1]) continue;
        rung.set(l[i], l[i + 1]);
        const p = all[Math.floor(l[i] / 10)], a = p?.visitor.answers?.[l[i] % 10];
        if (a && !first) sound(ANSWERS[a.sound], ...placed(p, a.at), 1);
      }
      first = false;
      const s = v.aloft * TICK;
      if (told || v.phase !== 'play' || s < TELL) return;
      told = true;
      if (all.length && s < LATE) news(`${all.map(({ visitor, ground }, i) => { const { says } = visitor; return `${i ? says[0].toLowerCase() + says.slice(1) : says} ${ground.name}`; }).join(', and ')}.`);
    },
    frame(_dt, at, part) {
      tick = at + part;
      if (!here || !todo.length) return;
      const t = performance.now(), most = v?.phase === 'play' ? DURING : BEFORE;
      while (todo.length && performance.now() - t < most) {
        const r = (job ??= baked(here, todo[0])).next();
        if (!r.done) continue;
        done.push(r.value); todo.shift(); job = null;
        if (!todo.length) field.guests(here, done);
      }
    },
    draw(_t, light) {
      const c = field.cam.position, { things } = field, t = now();
      all.forEach((p, i) => {
        const { x, y, z } = p.ground;
        if (!p.visitor.draw || Math.hypot(x - c.x, z - c.z) > SEEN || !field.inView(x, y + 5, z, 18)) return;
        things.light = light;
        p.visitor.draw(things.rig.reset().move(x, y, z).ry(-p.turn * Math.PI / 2), t, n => still() ? Infinity : (tick - (rung.get(answerOf(i, n)) ?? -Infinity)) * TICK);
      });
    },
    pins: () => all.map(({ visitor, ground }) => ({ x: ground.x, z: ground.z, c: visitor.c, kind: 'spot' as const, name: visitor.name })),
  };
};
