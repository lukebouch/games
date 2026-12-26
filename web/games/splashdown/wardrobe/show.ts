// The browser's side of the wardrobe: what everyone has on, which canopy they come down on, and the hats on their
// stands and on the ground.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp, lerp } from '../../../kit/math.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { GOLD } from '../screen/look.ts';
import { ALIVE } from '../fight/messages.ts';
import type { Outfit } from '../screen/models.ts';
import type { Show, Spot, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { clothOf } from './canopies.ts';
import { dressed } from './clothes.ts';
import type { Look, State } from './look.ts';
import { LAID, REACH, canopyOf, lookOf } from './deal.ts';
import { hatOf } from './hats.ts';

/** How far off hats are drawn, in metres, and how many seconds one takes to fall off. */
const SEEN = 85;
const FALL = 0.8;
/** How big a hat is on its stand and on the ground, to be seen from further off. */
const SHOWN = 1.45;
const DOWN = 1.2;
/** The colours of the ones nobody has worn yet, by stand. */
const FRESH = ['#f0503c', '#12b5b0', '#ffcf3f', '#2f7de0', '#ff8ab5', '#ff8a1f', '#8f5be8'];
const POST = '#8c5a35';
const KNOB = '#c99a63';
const smooth = (u: number) => u * u * (3 - 2 * u);

/** A turned post with a wooden head on it, its foot at the rig. A rare hat's is gilded. */
export function stand(r: Rig, hat: number, c: string, t: number) {
  const { draw, rare, perched } = hatOf(hat);
  const foot = rare ? GOLD : POST;
  for (let i = 0; i < 2; i++)
    r.push()
      .ry((i * Math.PI) / 2 + Math.PI / 4)
      .up(0.72, 0.07, 0.13, foot)
      .up(0.36, 0.13, 0.12, foot)
      .pop();
  r.up(0.11, 1.02, 0.11, POST, 0, 0.05, 0)
    .up(0.17, 0.06, 0.17, rare ? GOLD : KNOB, 0, 0.5, 0)
    .up(0.2, 0.06, 0.2, rare ? GOLD : KNOB, 0, 0.94, 0);
  r.push()
    .move(0, 1, 0)
    .ry(t * 0.7 + hat)
    .up(0.42, 0.42, 0.42, KNOB);
  if (rare) {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + t * 0.5;
      const k = 0.03 + 0.05 * Math.max(0, Math.sin(t * 4 + i * 1.7));
      r.box(k, k, k, '#fff3b8', Math.cos(a) * 0.62, 0.45 + 0.3 * Math.sin(t * 1.3 + i * 2), Math.sin(a) * 0.62);
    }
  }
  r.move(0, (perched ? 0.27 : 0.34) + Math.sin(t * 1.8 + hat) * 0.02, 0).scale(SHOWN);
  draw(r, c, t);
  r.pop();
}

/**
 * The hats on the ground. One seen to come off falls from whose head it was; those already there when they were first
 * told of never move.
 */
class Strewn {
  private readonly stage: Stage;
  /** By where they lie. */
  private readonly fallen = new Map<string, Fall | null>();
  constructor(stage: Stage) {
    this.stage = stage;
  }
  /** Those that were there before you. */
  there(strewn: readonly number[]) {
    for (let i = 0; i < strewn.length; i += LAID) this.fallen.set(key(strewn, i), null);
  }
  draw(strewn: readonly number[], now: number, at: (id: number) => Spot | undefined) {
    const { field, colour } = this.stage;
    const t = still() ? 0 : now;
    for (let i = 0; i < strewn.length; i += LAID) {
      const [by, hat, x, y, z] = [strewn[i], strewn[i + 1], strewn[i + 2], strewn[i + 3], strewn[i + 4]];
      const k = key(strewn, i);
      if (!this.fallen.has(k)) {
        const p = by ? at(by) : undefined;
        this.fallen.set(k, p && !still() ? { at: now, x: p.x, y: p.y + 1.6, z: p.z } : null);
      }
      if (!seen(field, x, y, z)) continue;
      const r = field.things.rig.reset();
      const u = place(r, this.fallen.get(k), now, x, y, z);
      hatOf(hat).draw(r.scale(lerp(0.94, DOWN, smooth(u))), by ? colour(by) : FRESH[i % FRESH.length], t);
    }
  }
}
/** Up off their head, over and over, and down at that place with a wobble. Gives how far on it is, 0 to 1. */
function place(r: Rig, f: Fall | null | undefined, now: number, x: number, y: number, z: number) {
  const u = f ? clamp((now - f.at) / FALL, 0, 1) : 1;
  const turn = x * 7 + z * 3;
  if (f && u < 1) {
    r.move(lerp(f.x, x, u), lerp(f.y, y + 0.08, u * u) + Math.sin(u * Math.PI) * 0.7, lerp(f.z, z, u))
      .ry(turn * u)
      .rx(-(1 - u) * u * 9);
    return u;
  }
  const since = f ? now - f.at - FALL : 0;
  const hop = f ? 0.08 * Math.abs(Math.sin(since * 14)) * Math.max(0, 1 - since * 3) : 0;
  r.move(x, y + 0.08 + hop, z)
    .ry(turn)
    .rx(0.1);
  return u;
}
/** When one came off, and where the head was. */
type Fall = { at: number; x: number; y: number; z: number };
const key = (l: readonly number[], i: number) => `${l[i]} ${l[i + 2]} ${l[i + 4]}`;
function seen(field: Stage['field'], x: number, y: number, z: number) {
  const eye = field.cam.position;
  return Math.hypot(x - eye.x, y - eye.y, z - eye.z) < SEEN && field.inView(x, y + 0.9, z, 1.3);
}
/** Every stand that isn't right by your eyes. */
function drawStands({ field }: Stage, { stands, racks }: View, t: number) {
  const eye = field.cam.position;
  // People walk right through a stand, and the hat on it is as high as their eyes. From where they put on a hat, a tall
  // one they left there would be all they saw.
  const within = (x: number, y: number, z: number) =>
    Math.hypot(x - eye.x, z - eye.z) < REACH + 0.05 && Math.abs(y + 1.5 - eye.y) < 1.2;
  for (let i = 0; i < racks.length; i++) {
    const x = stands[i * 3];
    const y = stands[i * 3 + 1];
    const z = stands[i * 3 + 2];
    if (seen(field, x, y, z) && !within(x, y, z))
      stand(field.things.rig.reset().move(x, y, z), racks[i], FRESH[i % FRESH.length], t);
  }
}
/** Fills `m` with what a flat list of pairs says. */
function pairs(l: readonly number[], m: Map<number, number>) {
  m.clear();
  for (let i = 0; i < l.length; i += 2) m.set(l[i], l[i + 1]);
}

type Dressed = { hat: number; state: State; outfit: Outfit };
export const showWardrobe: Show = stage => {
  let v: View | null = null;
  const strewn = new Strewn(stage);
  const people = new Map<number, Dressed>();
  const looks = new Map<number, Look>();
  const alive = new Set<number>();
  const cloths = new Map<number, number>();
  const hats = new Map<number, number>();
  const look = (id: number) => {
    let l = looks.get(id);
    if (!l) looks.set(id, (l = lookOf(v!.outfits, id)));
    return l;
  };
  return {
    view(next) {
      const first = !v;
      if (v?.outfits !== next.outfits) {
        looks.clear();
        people.clear();
      }
      v = next;
      pairs(v.hats, hats);
      pairs(v.cloths, cloths);
      alive.clear();
      for (const p of v.players) {
        if (p.f & ALIVE) alive.add(p.id);
      }
      if (first) strewn.there(v.strewn);
    },
    dress(id) {
      if (!v) return null;
      const hat = hats.get(id) ?? look(id).hat;
      let d = people.get(id);
      if (d?.hat !== hat) {
        const state: State = { t: 0, bare: false, laden: false, covered: false };
        people.set(id, (d = { hat, state, outfit: dressed({ ...look(id), hat }, state) }));
      }
      const { state } = d!;
      state.t = stage.now();
      state.bare = !alive.has(id) && v.phase === 'play';
      state.laden = stage.laden(id);
      state.covered = v.smocks.includes(id);
      return d!.outfit;
    },
    cloth: id => (v ? clothOf(cloths.get(id) ?? canopyOf(v.outfits, id)) : null),
    draw(now, _light, at) {
      if (!v) return;
      drawStands(stage, v, still() ? 0 : now);
      strewn.draw(v.strewn, now, at);
    },
  };
};
