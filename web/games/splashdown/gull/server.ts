// The server's side of being a seagull: whoever is out for good can be one until the match is over. A gull can do
// nobody any harm. It eats fries, and it poops on people's heads.
import { seeded } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import { TICK } from '../../../shared/protocol.ts';
import { FIRE, GADGET } from '../fight/messages.ts';
import { JUMP, type Vec } from '../../../engine/control.ts';
import { cast, segment, waterAt } from '../../../engine/world.ts';
import type { Host, Part } from '../parts.ts';
import { DIZZY, fly, hatch, type Gull } from './fly.ts';

/**
 * How many numbers there are for each gull: its id, where its feet are, the way it faces, up or down, and bits of what
 * it is doing.
 */
export const GULL = 7;
export const MESS = 8;
export const POOPED = 3;
export const DOWN = 1;
export const FLAPPING = 2;
export const DIZZIED = 4;
export const UNDER = 8;
/** Poop on its way down, from where it was at the end of tick `t`. */
export type Poop = { id: number; by: number; t: number; p: Vec; v: Vec };
export type Told = {
  /** Everyone who is a gull, GULL numbers each. */
  gulls?: number[];
  /** What gulls have let go of. */
  poops?: Poop[];
  /**
   * Where it has landed, MESS numbers each: its id, the tick it landed, where, and the way what it is on faces, all 0
   * for water.
   */
  messes?: number[];
  /** Who has some on their head, POOPED numbers each: their id, whose it is, and the tick it landed. */
  pooped?: number[];
  /** Where there are fries left out, three numbers each. */
  fries?: number[];
};
export type Mine = {
  /** The camera is still showing who got them, or no controls have arrived yet. */
  gullWait?: 1;
  /** How many helpings they have eaten as a gull, and how many heads they have hit. */
  gull?: [eaten: number, hit: number];
  /** Fries collected by all gulls this match, including those now watching. */
  flock?: number;
};

/** Ticks after going out before they can be one, so that whoever was jumping when hit still sees who did it. */
const WAIT = 90;
/** Ticks between two poops, and how fast one falls faster. */
const REST = 50;
export const FALL = 22;
/** Helpings of fries about at once, how near a gull has to be to eat one, and how far off the next is, in metres. */
const HELPINGS = 3;
const BITE = 1.5;
const NEAR = 35;
const FAR = 120;
/** How near paint going past a gull, or poop going past somebody's head, has to be to hit it. */
const SIZE = 0.55;
const HEAD = 0.55;
/**
 * Ticks that poop stays on somebody's head, unless water gets it off, and on the ground, and the most there is on the
 * ground at once.
 */
const WORN = 20 * 60;
const LEFT = 30 * 60;
const MOST = 40;

type Bird = { g: Gull; yaw: number; pitch: number; rest: number; eaten: number; hit: number };
export const gulls = (h: Host): Part => {
  const birds = new Map<number, Bird>();
  const scores = new Map<number, [number, number]>();
  const was = new Map<number, number>();
  const pooped = new Map<number, { by: number; t: number }>();
  let poops: Poop[] = [];
  let messes: number[][] = [];
  let fries: Vec[] = [];
  let ids = 0;
  let flock = 0;
  // Collecting or rerolling fries must never change the next roll in the water fight.
  const random = seeded(h.world.w * 7919 + h.world.d);
  const r = (n: number) => Math.round(n * 100) / 100;
  /** Out in the open, on whatever is highest there: a roof, a treetop, a rock. */
  function spot(from: { x: number; z: number }): Vec {
    const { world: w } = h;
    for (let i = 0; ; i++) {
      const a = random() * Math.PI * 2;
      const d = NEAR + (FAR - NEAR) * random();
      const x = from.x + Math.cos(a) * d;
      const z = from.z + Math.sin(a) * d;
      const top = Math.abs(x) < w.w / 2 - 8 && Math.abs(z) < w.d / 2 - 8 ? cast(w, x, 100, z, 0, -1, 0, 140) : null;
      if (top && (i > 30 || (top.ny > 0.9 && waterAt(w, x, top.y, z) === undefined))) return [r(x), r(top.y), r(z)];
      if (i > 60) return [r(from.x), 20, r(from.z)];
    }
  }
  const score = (id: number, b: Bird) => scores.set(id, [b.eaten, b.hit]);
  return {
    after(p, k) {
      if (isRobot(p.id)) return;
      if (p.away) {
        birds.delete(p.id);
        was.delete(p.id);
        return;
      }
      let b = birds.get(p.id);
      const fresh = k.b & ~(was.get(p.id) ?? k.b);
      was.set(p.id, k.b);
      if (!b) {
        if (!(fresh & JUMP) || h.ticks - p.lasted < WAIT) return;
        const [eaten, hit] = scores.get(p.id) ?? [0, 0];
        const { x, y, z } = p.body;
        // Late arrivals have no fall site. Clear the scenery above their starting point.
        const top = p.fate === 'late' ? cast(h.world, x, 120, z, 0, -1, 0, 160) : null;
        const up = Math.max(y + 0.8, waterAt(h.world, x, y, z) ?? -Infinity);
        birds.set(
          p.id,
          (b = {
            g: hatch(x, p.fate === 'late' ? Math.max(up, top?.y ?? 0) + 12 : up, z),
            yaw: k.yaw,
            pitch: k.pitch,
            rest: 0,
            eaten,
            hit,
          }),
        );
        score(p.id, b);
        while (fries.length < HELPINGS) fries.push(spot(b.g));
      } else if (fresh & GADGET) {
        birds.delete(p.id);
        return;
      }
      const { g } = b;
      fly(h.world, g, k);
      b.yaw = k.yaw;
      b.pitch = k.pitch;
      if (b.rest) b.rest--;
      else if (fresh & FIRE && !g.dizzy && !g.under) {
        b.rest = REST;
        poops = [
          ...poops,
          {
            id: ++ids,
            by: p.id,
            t: h.ticks,
            p: [r(g.x), r(g.y - 0.1), r(g.z)],
            v: [r(g.vx * 0.8), r(g.vy * 0.5 - 2), r(g.vz * 0.8)],
          },
        ];
      }
      const i = fries.findIndex(c => Math.hypot(c[0] - g.x, c[1] + 0.2 - g.y, c[2] - g.z) < BITE);
      if (i >= 0) {
        flock++;
        b.eaten++;
        score(p.id, b);
        fries = fries.map((c, j) => (j === i ? spot(g) : c));
      }
    },
    tick() {
      for (const id of birds.keys()) {
        if (!h.find(id)) birds.delete(id);
      }
      for (const [id, o] of pooped) {
        const b = h.find(id)?.body;
        // Up to their chest in water is a wash.
        if (!b || h.ticks - o.t > WORN || waterAt(h.world, b.x, b.y + 1.1, b.z) !== undefined) pooped.delete(id);
      }
      if (messes.length && h.ticks - messes[0][1] > LEFT) messes = messes.slice(1);
      if (!birds.size && !poops.length) {
        fries = [];
        return;
      }
      const land = (id: number, ...at: number[]) => {
        messes = [...messes.slice(1 - MOST), [id, h.ticks, ...at.map(r)]];
      };
      poops = poops.filter(d => {
        const t = (h.ticks - d.t) * TICK;
        const at = (t: number): Vec => [
          d.p[0] + d.v[0] * t,
          d.p[1] + d.v[1] * t - (FALL / 2) * t * t,
          d.p[2] + d.v[2] * t,
        ];
        const from = at(t - TICK);
        const to = at(t);
        const by = h.find(d.by);
        if (t <= 0) return true;
        if (!by || to[1] < -40 || t > 8) return false;
        for (const q of h.players) {
          const { x, y, z, crouch } = q.body;
          if (!q.alive || to[1] > y + (crouch ? 1.3 : 1.8) || from[1] < y || Math.hypot(to[0] - x, to[2] - z) > HEAD)
            continue;
          pooped.set(q.id, { by: d.by, t: h.ticks });
          const b = birds.get(d.by);
          if (b) {
            b.hit++;
            score(d.by, b);
          }
          return false;
        }
        const hit = segment(h.world, ...from, ...to);
        const sea = waterAt(h.world, ...to);
        if (sea !== undefined && !(hit && hit.y > sea)) {
          land(d.id, to[0], sea, to[2], 0, 0, 0);
          return false;
        }
        if (hit) land(d.id, hit.x, hit.y, hit.z, hit.nx, hit.ny, hit.nz);
        return !hit;
      });
    },
    graze(ox, oy, oz, dx, dy, dz) {
      if (!birds.size) return;
      const l = dx * dx + dy * dy + dz * dz;
      for (const { g } of birds.values()) {
        const x = g.x - ox;
        const y = g.y + 0.2 - oy;
        const z = g.z - oz;
        const t = l ? Math.max(0, Math.min(1, (x * dx + y * dy + z * dz) / l)) : 0;
        if (!g.dizzy && Math.hypot(x - dx * t, y - dy * t, z - dz * t) < SIZE) {
          g.dizzy = DIZZY;
          g.vy = 3;
        }
      }
    },
    /** A soaking has one good side. */
    doused(p) {
      pooped.delete(p.id);
    },
    out(p) {
      pooped.delete(p.id);
    },
    view: () =>
      birds.size || poops.length || messes.length || pooped.size
        ? {
            gulls: [...birds].flatMap(([id, { g, yaw, pitch }]) => [
              id,
              r(g.x),
              r(g.y),
              r(g.z),
              r(yaw),
              r(pitch),
              (g.down ? DOWN : 0) | (g.flap ? FLAPPING : 0) | (g.dizzy ? DIZZIED : 0) | (g.under ? UNDER : 0),
            ]),
            poops,
            messes: messes.flat(),
            pooped: [...pooped].flatMap(([id, o]) => [id, o.by, o.t]),
            fries: fries.flat(),
          }
        : {},
    own(id) {
      const p = h.find(id);
      const s = scores.get(id);
      const waiting = p?.fate && (h.ticks - p.lasted < WAIT || !was.has(id));
      return { ...(waiting && { gullWait: 1 as const }), ...(s && { gull: s, flock }) };
    },
  };
};
