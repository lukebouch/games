// The server's side of the avalanche: which face is loaded, what brings it down, and what it does to whoever and
// whatever is in its way. What it leaves lies there until the match is over, and is ground.
import { TICK } from '../../../shared/protocol.ts';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import { specOf } from '../fight/numbers.ts';
import type { Player } from '../fight/players.ts';
import { groundAt } from '../../../engine/world.ts';
import { GUN_OF, type Kind } from '../gear.ts';
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import { CLEARINGS, LOOT } from '../places.ts';
import { ploughed } from '../railway/weather.ts';
import { DAYS } from '../skies/days.ts';
import { Ahead } from './ahead.ts';
import { claim, dread, release, taken } from './great.ts';
import { CELL } from './flow.ts';
import { hillOf } from './hill.ts';
import { CRACK, EVERY, LASTS, SIDE, STEPS, lay, letGo, sample, slideOf, stepAt } from './slide.ts';
import { buried, sliding } from './snowed.ts';
import { setNow } from './sway.ts';

export type Told = {
  /**
   * The snow on the mountain: its number, which face is loaded, and the tick that cracked, or 0 while it holds. Nothing
   * where there is no snow.
   */
  slide: number[];
  /** Who it has: their id, and 0 while they are swept along or 1 once they are stuck. */
  snowed: number[];
};

/** How white it has to be for there to be enough of it. */
const WHITE = 0.5;
/** How far off the face a grenade or a rocket, a cannon, and gunfire still count, in metres. */
const BANG = 34;
const CANNON = 60;
const SHOTS = 48;
/**
 * What each shot fired there adds to what the face bears, which gives at 1, a cannon's shot, somebody walking about on
 * it each second, and what it gets over in a second.
 */
const SHOT = 0.03;
const SHELL = 0.75;
const TREADS = 0.05;
const EASES = 0.09;
/**
 * How likely it is to go by itself, and when, as shares of the match. Nothing brings it down in the first part of a
 * match, while people are only landing.
 */
const ALONE = 0.3;
const WHEN = [0.3, 0.6] as const;
const NOT_BEFORE = 0.1;
/** Seconds before robots have noticed, at the least and the most. */
const NOTICE = [0.4, 1.8] as const;
/** Ticks between a buried robot's kicks. */
const KICKS = 14;
/** Finds it uncovers: how many on the bared face and how many on top of what it leaves, and which. */
const BARED = 1;
const ONTOP = 3;
const WORTH: readonly Kind[] = ['goldRifle', 'goldSniper', 'goldMachine', 'smock', 'rpg', 'wings', 'jets'];

export const avalanche = (host: Host, day: number): Part & { crack(face?: number): void; readonly face: number } => {
  const w = host.world;
  const self = {};
  const hill = (DAYS[day]?.white ?? 0) >= WHITE ? hillOf(w) : null;
  const faces = hill?.faces.length ?? 0;
  if (!hill || !faces) return { crack() {}, face: -1, view: () => ({ slide: [], snowed: [] }) };
  // The nearest to Thunder Peaks more often than not, as they come first and that is where people go up.
  const dealt = Math.min(faces - 1, Math.floor(host.rnd() * host.rnd() * faces * 1.4));
  let id = 1 + Math.floor(host.rnd() * 1e9);
  let face = dealt;
  let start = 0;
  let strain = 0;
  let alone = -1;
  let planned = false;
  let over = false;
  const high = new Float64Array(w.terrain.h.length);
  /** Looked at ahead, a step a tick while they are still landing: when it first gets to each cell. */
  let ahead: Ahead;
  const refuges = new Map<number, { to: Spot; till: number }>();
  const buriedThere: { kind: Kind; n: number; x: number; z: number }[] = [];
  /** A face, loaded: what lies on it is ground, too. */
  function load(n: number) {
    face = n;
    start = 0;
    strain = 0;
    over = false;
    high.set(w.terrain.h);
    // A match cut short may have left one by the same number.
    letGo(w, id);
    const s = slideOf(w, { id, face });
    lay(w, s, s.after(0)!, high);
    host.nature({ high });
    ahead = new Ahead(w, face);
  }
  load(dealt);

  const at = () => hill.faces[face];
  const until = (x: number, z: number) => ahead.reaches(x, z, 3) - (host.ticks - start) * TICK;
  /** It gives. */
  function goes() {
    if (start || !claim(w, self)) return;
    start = host.ticks;
    ahead.look(STEPS);
  }
  function noise(x: number, z: number, far: number, much: number) {
    if (start || !hill || host.played < NOT_BEFORE * (host.played + host.left)) return;
    const f = at();
    const d = Math.max(0, Math.hypot(x - f.x, z - f.z) - 14);
    if (d < far) strain += much * (1 - (0.6 * d) / far);
  }
  /** What lay in its way is taken down with it, and lies on top of where it stopped. */
  function covers(n: number) {
    const s = slideOf(w, { id, face });
    const a = s.after(n);
    if (!a) return;
    const there = (x: number, z: number) => sample(s, a, x, z);
    for (const f of host.sweep((x, y, z) => {
      const q = there(x, z);
      return !!q && q.deep > 0.3 && y < q.y + 0.1 && y > q.y - q.deep - 1.5 && q.vx * q.vx + q.vz * q.vz > 1;
    }))
      buriedThere.push({ kind: f.kind, n: f.n, x: f.p[0], z: f.p[2] });
    host.wash(
      (x, y, z) => {
        const q = there(x, z);
        return !!q && q.deep > 0.12 && y < q.y + 0.3;
      },
      (x, y, z) => {
        const q = there(x, z);
        return !!q && q.deep > 0.4 && y < q.y && q.vx * q.vx + q.vz * q.vz > 4;
      },
    );
    for (const b of buriedThere) {
      const q = there(b.x, b.z);
      if (q) {
        b.x += q.vx * 10 * EVERY * TICK;
        b.z += q.vz * 10 * EVERY * TICK;
      }
    }
  }
  function stops() {
    over = true;
    const s = slideOf(w, { id, face });
    lay(w, s, s.after(STEPS)!, high);
    const put = (kind: Kind, x: number, z: number, n?: number) => {
      const y = groundAt(w, x, z);
      if (!P.fits(w, x, y + 0.02, z)) return false;
      host.lay(kind, [x, y, z], n);
      return true;
    };
    for (const b of buriedThere) {
      // As near where it was let go of as there is room for it.
      for (let i = 0; i < 30; i++) {
        const a = host.rnd() * 6.283;
        const d = i * 0.25;
        if (put(b.kind, b.x + Math.sin(a) * d, b.z + Math.cos(a) * d, GUN_OF[b.kind] === undefined ? undefined : b.n))
          break;
      }
    }
    buriedThere.length = 0;
    const deep = s.after(STEPS)!.deep;
    const bare: number[] = [];
    const top: number[] = [];
    for (let c = 0; c < deep.length; c++) {
      if (s.slab[c] && deep[c] < 0.1) bare.push(c);
      else if (!s.slab[c] && deep[c] > 1 && s.flow.bed[c] > 1) top.push(c);
    }
    for (const [cells, many] of [
      [bare, BARED],
      [top, ONTOP],
    ] as const) {
      for (let i = 0, got = 0; i < 40 && got < many && cells.length; i++) {
        const c = cells[Math.floor(host.rnd() * cells.length)];
        const x = s.x0 + ((c % SIDE) + 0.5) * CELL;
        const z = s.z0 + (Math.floor(c / SIDE) + 0.5) * CELL;
        if (host.inside(x, z, 30) && put(WORTH[Math.floor(host.rnd() * WORTH.length)], x, z)) got++;
      }
    }
    setNow(w, { slip: undefined });
    dread(w, null);
    release(w, self);
    refuges.clear();
    for (const p of host.players) delete jumper(p).slip;
  }
  function flees(p: Player): Spot {
    const had = refuges.get(p.id);
    const { x, y, z } = p.body;
    if (had && host.ticks < had.till && Math.hypot(had.to.x - x, had.to.z - z) > 2) return had.to;
    let best: Spot = { x, y, z };
    let near = Infinity;
    for (const all of [LOOT, CLEARINGS]) {
      for (const [sx, sy, sz] of all) {
        const d = Math.hypot(sx - x, sz - z) + 2 * Math.max(0, sy - y);
        if (d < 4 || d > near || ahead.reaches(sx, sz) < Infinity || !host.inside(sx, sz, 30)) continue;
        const far = d * (0.85 + 0.4 * host.rnd());
        if (far < near) {
          near = far;
          best = { x: sx, y: sy, z: sz };
        }
      }
    }
    refuges.set(p.id, { to: best, till: host.ticks + 10 / TICK });
    return best;
  }
  return {
    get face() {
      return face;
    },
    /** For trying one out: this face now, or the one that is loaded. */
    crack(n = face) {
      if (start) {
        letGo(w, id);
        id++;
      }
      if (start || n !== face) load(n);
      claim(w, self);
      start = host.ticks;
      ahead.look(STEPS);
    },
    tick() {
      if (!planned && host.played < 1) {
        planned = true;
        if (host.rnd() < ALONE) alone = (host.played + host.left) * (WHEN[0] + host.rnd() * (WHEN[1] - WHEN[0]));
      }
      if (!start) {
        ahead.look(1);
        strain = Math.max(0, strain - EASES * TICK);
        if (host.ticks % 30 === 0) {
          for (const p of host.players) {
            if (
              p.alive &&
              p.body.ground &&
              Math.hypot(p.body.x - at().x, p.body.z - at().z) < 16 &&
              Math.abs(p.body.y - at().y) < 14
            )
              noise(p.body.x, p.body.z, 20, TREADS);
          }
        }
        if ((strain >= 1 || (alone >= 0 && host.played >= alone)) && !taken(w, self)) goes();
        return;
      }
      if (over) {
        ploughed(w, high, start + LASTS, host.ticks);
        return;
      }
      const t = host.ticks - start;
      const n = stepAt(t);
      const s = slideOf(w, { id, face });
      const slip = { id, face, t };
      s.reach(n + 1);
      if (t >= LASTS) {
        stops();
        return;
      }
      const a = s.after(n);
      if (a && t % EVERY === 0) lay(w, s, a, high, n % 8, 8);
      if (n && t % (10 * EVERY) === 0) covers(n);
      setNow(w, { slip });
      for (const p of host.players) {
        if (p.alive) {
          const b = jumper(p);
          const f = s.x0 < b.x && b.x < s.x0 + SIDE * CELL && s.z0 < b.z && b.z < s.z0 + SIDE * CELL;
          if (f) b.slip = slip;
          else delete b.slip;
        }
      }
      const f = at();
      const far = Math.min(70, Math.max(0, t - CRACK) * TICK * 9);
      dread(w, { x: f.x + f.dx * far, z: f.z + f.dz * far, r: 52, until });
    },
    moved(p, k) {
      const b = jumper(p);
      if (sliding(b)) p.busy = Math.max(p.busy, 2);
      if (start) return;
      if (k.b & K.FIRE) {
        const { fire, quiet } = specOf(p.weapon.gun);
        if (!quiet && p.weapon.cool === fire) noise(b.x, b.z, SHOTS, SHOT);
      }
      if (b.rail?.on === 'shot' && b.rail.t === 0) noise(b.x, b.z, CANNON, SHELL);
    },
    boom(_, [x, , z], reach) {
      noise(x, z, BANG + reach, 1.7);
    },
    safe: p => sliding(jumper(p)),
    steps(p) {
      const b = jumper(p);
      if (!buried(b)) return null;
      return [
        {
          seq: 1,
          k: K.tidy({
            ...K.IDLE,
            b: K.holding(p.weapon.gun) | (Math.floor((host.ticks + p.id) / (KICKS / 2)) & 1 ? K.JUMP : 0),
            yaw: p.yaw,
            pitch: p.pitch,
          }),
        },
      ];
    },
    heed(p, to) {
      const t = (host.ticks - start) * TICK;
      if (!start || over || t < NOTICE[0] + (NOTICE[1] - NOTICE[0]) * ((((p.id * 0.618) % 1) + 1) % 1)) return to;
      const { x, z } = p.body;
      return (ahead.reaches(x, z) > t && ahead.reaches(x, z) < Infinity) ||
        refuges.has(p.id) ||
        (to && ahead.reaches(to.x, to.z) < Infinity && t < 25)
        ? flees(p)
        : to;
    },
    out(p) {
      const b = jumper(p);
      delete b.slip;
      delete b.snow;
      refuges.delete(p.id);
    },
    view: () => ({
      slide: [id, face, start],
      snowed: start
        ? host.players.flatMap(p => {
            const b = jumper(p);
            return p.alive && b.snow ? [p.id, buried(b) ? 1 : 0] : [];
          })
        : [],
    }),
  };
};
