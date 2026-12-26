// The railway in the browser: the train and everyone on it, drawn where the match's clock says it is, its smoke and its
// noise, the crossings that shut for it, and the line on the map.
import { MeshLambertMaterial } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { angle, clamp, lerp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Pin } from '../screen/minimap.ts';
import { lit } from '../../../engine/shading.ts';
import type { Sound } from '../../../engine/sounds.ts';
import { cast, groundAt, overlaps, type World } from '../../../engine/world.ts';
import { KINDS } from '../gear.ts';
import { today as dayOf } from '../skies/today.ts';
import type { Show, Spot } from '../parts.ts';
import { want } from '../sound/moments.ts';
import { dark as darkness } from '../sound/wilds.ts';
import type { View } from '../protocol.ts';
import { roar, moo } from '../wildlife/sounds.ts';
import {
  BELL,
  CARS,
  LOADS,
  NOSE,
  STOWED,
  TAIL,
  WHISTLE,
  ahead,
  into,
  newFrame,
  outOf,
  place,
  today,
  trainAt,
  type Frame,
} from './cars.ts';
import { Cars } from './cars-drawn.ts';
import { CROSSES, LENGTH, TOP, beside, inTunnel, on, newOn } from './line.ts';
import { BIG, COCKS, LIVERY, STACK, engineLive, gate, lodger, wheels } from './models.ts';
import { Plan, newNow } from './plan.ts';
import { STATIONS } from './route.ts';
import { callFor, rings, shut } from './signals.ts';
import { Smoke } from './smoke.ts';
import * as S from './sounds.ts';
import { headOf, inWay, lay, type Rails } from './step.ts';
import { DECK, EACH, PLATFORM } from './told.ts';

/** How far off its wheels are drawn in full and turn at all, and the crossings, in metres. */
const FULL = 34;
const TURNS = 150;
const GATES = 110;
/** Metres from one stroke of the engine to the next, and between the joints in the rails. */
const STROKE = Math.PI * BIG;
const RAIL = 11;
/** How far off each of its noises is heard. Its whistle is heard all over the island. */
const WHISTLED = 520;
const WORKED = 150;
const ROLLED = 60;
const RUNG = 130;
const WARNED = 80;
/**
 * Beyond this, in metres, a sound is made in your own ears, as those with a place of their own have faded away by
 * PLACED (kit/three/sound.ts).
 */
const EARS = 28;
const PLACED = 46;
/**
 * How fast its clock may be put right, as a share of how fast it goes, and by how many ticks at once it is only set.
 */
const EASE = 0.35;
const SET = 45;
/**
 * The most wet marks on it, how many seconds one takes to dry and after how many it begins to, and how long a line
 * about it stays up.
 */
const MARKS = 70;
const DRY = 20;
const DRIES = 8;
const SAID = 5;
const SMOKE = ['#e9e4db', '#f2eee6', '#dcd6cc', '#f7f4ee'];
const STEAM = ['#ffffff', '#f3f6f7'];
/** As a wall is when it is wet (engine/paintwork.ts). */ const WET = '#26597c';
const GLINT = '#eafaff';
const SNOW = ['#f6f9fd', '#dbe7f3'];

type Rider = {
  c: number;
  x: number;
  y: number;
  z: number;
  /** How fast they walk about, by the car. */ vx: number;
  vz: number;
  on: boolean;
  /** Since when they have been on, or off, by `time`. */ since: number;
  /** What is left of the step between where they were drawn and where they are. */ ox: number;
  oy: number;
  oz: number;
  at: Spot & { vx: number; vz: number };
  seen: number;
};
type Mark = Spot & {
  car: number;
  nx: number;
  ny: number;
  nz: number;
  s: number;
  b: number;
  /** Since when it has been there, by `time`. */ at: number;
};
type Arm = {
  x: number;
  y: number;
  z: number;
  ry: number;
  /** The way its arm lies, over the road. */ dx: number;
  dz: number;
  give: number;
  light: Float32Array;
};
type Cross = {
  s: number;
  x: number;
  y: number;
  z: number;
  arms: Arm[];
  down: number;
  shut: boolean;
  ding: number;
  toll: number;
};

/** Put a rig on a car, with its middle on the rails and its front along minus z. */
function upon(r: Rig, f: Frame) {
  const a = r.reset().m;
  a[0] = -f.fz;
  a[1] = 0;
  a[2] = f.fx;
  a[3] = 0;
  a[4] = 1;
  a[5] = 0;
  a[6] = -f.fx;
  a[7] = -f.up;
  a[8] = -f.fz;
  a[9] = f.x;
  a[10] = f.y;
  a[11] = f.z;
  return r;
}

/** Its cars as they were last drawn, front to back, for whatever else is in one. */
export const drawnTrain: { cars: readonly Frame[] } = { cars: [] };

export const showRailway: Show = stage => {
  const { field, me, myId, world, tell, sound, burst } = stage;
  let v: View | null = null;
  let plan: Plan | null = null;
  let all: Rails | null = null;
  let key = '';
  let cars: Cars | null = null;
  let live: Boxes | null = null;
  let air: Boxes | null = null;
  let damp: Boxes | null = null;
  let w: World | null = null;
  const hist: View[] = [];
  const frames = CARS.map(newFrame);
  const was = CARS.map(() => 0);
  const smoke = new Smoke();
  const now = newNow();
  const before = newNow();
  const riders = new Map<number, Rider>();
  const marks: Mark[] = [];
  const later: { at: number; f(): void }[] = [];
  drawnTrain.cars = frames;
  /** The match's tick as the train is drawn, and seconds that only go on. */
  let clock = -1;
  let time = 0;
  /**
   * Metres it has gone, to turn its wheels by, how hard it is working, and which stroke of it was last heard and seen.
   */
  let gone = 0;
  let acc = 0;
  let stroke = 0;
  let heard = 0;
  /** The bell: how far it swings, and where in its swing it is. */
  let swing = 0;
  let phase = 0;
  let blowing: { call: S.Call; at: number } | null = null;
  let fret = 0;
  let knocks: readonly number[] | null = null;
  let warned = -9;
  let rolls = 0;
  let sings = 0;
  let simmers = 0;
  let lifts = 9;
  let plume = 0;
  let ploughs = 0;
  let dark = 0;
  let wind = 1;
  let looked = 0;
  let gates: Cross[] = [];
  let due = Infinity;
  let asked = 0;
  let stood = -9;
  let standing = -1;
  let boarded = -9;
  let turned = 0;
  const cam = field.cam.position;
  const p: Spot = { x: 0, y: 0, z: 0 };
  const q: Spot = { x: 0, y: 0, z: 0 };
  const stack: Spot = { x: 0, y: 0, z: 0 };
  const glow = new Float32Array([0, 0, 0, 1]);
  /** Just ahead of it, on the line. */
  const way = newOn();
  /** Where I stood in my car at the last tick and stand at this one, and where that is on the field. */
  const mine = { t: -1, c: -1, x0: 0, y0: 0, z0: 0, x: 0, y: 0, z: 0, at: { x: 0, y: 0, z: 0 } };
  let glowed = 0;

  const far = (x: number, y: number, z: number) => Math.hypot(x - cam.x, y - cam.y, z - cam.z);
  /**
   * At a place, or if it is too far off for that, faint and from its side. It fades with how far off it is the same way
   * on both sides of that.
   */
  function hear(s: Sound, at: Spot, loud: number, reach: number, follow = false) {
    const d = far(at.x, at.y, at.z);
    if (d > Math.max(reach, PLACED)) return;
    const near = Math.max(0, 1 - d / PLACED) ** 1.6;
    const level = Math.max(near, 0.75 * Math.max(0, 1 - d / reach) ** 1.4);
    if (d < EARS) {
      sound(s, at.x, at.y, at.z, (loud * level) / near, follow ? { follow: () => at } : undefined);
    } else {
      const a = field.cam.rotation.y;
      const side = ((at.x - cam.x) * Math.cos(a) - (at.z - cam.z) * Math.sin(a)) / d;
      tell(s, side * 0.8, loud * level);
    }
  }
  /** A place on a car that goes along with it. */
  const spots: { c: number; x: number; y: number; z: number; at: Spot }[] = [];
  function aboard(c: number, x: number, y: number, z: number): Spot {
    let s = spots.find(s => s.c === c && s.x === x && s.y === y && s.z === z);
    if (!s) spots.push((s = { c, x, y, z, at: { x: 0, y: 0, z: 0 } }));
    return outOf(frames[c], x, y, z, s.at);
  }
  const carry = () => {
    for (const s of spots) outOf(frames[s.c], s.x, s.y, s.z, s.at);
  };
  function blow(call: S.Call) {
    if (blowing && time < blowing.at + 1) return;
    blowing = { call, at: time };
    hear(S.whistle(call), aboard(0, WHISTLE.x, WHISTLE.y, WHISTLE.z), 1, WHISTLED, true);
  }

  function open(at: World) {
    w = at;
    gates = CROSSES.filter(c => c.gates).map(c => ({
      s: c.at,
      x: c.on.x,
      y: c.on.y,
      z: c.on.z,
      down: 0,
      shut: false,
      ding: 0,
      toll: 0,
      arms: [-1, 1].flatMap(o =>
        [-1, 1].map(e => {
          const a = e * (c.w / 2 + 0.3);
          const x = c.on.x + c.on.dx * a - c.on.dz * o * 3.1;
          const z = c.on.z + c.on.dz * a + c.on.dx * o * 3.1;
          const y = groundAt(at, x, z);
          const light = new Float32Array(4);
          field.light(x, y + 1.5, z, light);
          return {
            x,
            y,
            z,
            dx: -e * c.on.dx,
            dz: -e * c.on.dz,
            ry: Math.atan2(e * c.on.dz, -e * c.on.dx),
            give: 0,
            light,
          };
        }),
      ),
    }));
  }

  // ---- Who is on it
  /** Where someone was told to be at the moment everyone is drawn at. */
  function told(id: number, a: View, b: View, k: number, to: Spot): boolean {
    const f = a.players.find(o => o.id === id)?.p;
    const g = b.players.find(o => o.id === id)?.p ?? f;
    if (!f || !g) return false;
    to.x = lerp(f[0], g[0], k);
    to.y = lerp(f[1], g[1], k);
    to.z = lerp(f[2], g[2], k);
    return true;
  }
  const seatOf = (r: number[], id: number) => {
    for (let i = 0; i < r.length; i += EACH) {
      if (r[i] === id) return i;
    }
    return -1;
  };
  function follow(tick: number, dt: number) {
    while (hist.length > 2 && hist[1].tick <= tick) hist.shift();
    const a = hist[0];
    const b = hist[1] ?? a;
    const k = a === b ? 0 : clamp((tick - a.tick) / (b.tick - a.tick || 1), 0, 1);
    const fade = Math.exp(-dt * 11);
    for (let i = 0; i < a.riding.length; i += EACH) {
      const f = a.riding;
      const id = f[i];
      const c = f[i + 1];
      const x = f[i + 2];
      const y = f[i + 3];
      const z = f[i + 4];
      if (id === myId && mine.t >= 0) continue;
      const j = seatOf(b.riding, id);
      let bx = x;
      let by = y;
      let bz = z;
      if (j >= 0) {
        bx = b.riding[j + 2];
        by = b.riding[j + 3];
        bz = b.riding[j + 4];
        const o = b.riding[j + 1];
        if (o !== c) {
          outOf(frames[o], bx, by, bz, p);
          into(frames[c], p.x, p.y, p.z, p);
          bx = p.x;
          by = p.y;
          bz = p.z;
        }
      }
      let r = riders.get(id);
      const nx = lerp(x, bx, k);
      const ny = lerp(y, by, k);
      const nz = lerp(z, bz, k);
      if (!r?.on) {
        outOf(frames[c], nx, ny, nz, q);
        const from = r?.at ?? (told(id, a, b, k, p) ? p : q);
        const near = Math.hypot(from.x - q.x, from.y - q.y, from.z - q.z) < 4;
        riders.set(
          id,
          (r = {
            c,
            x: nx,
            y: ny,
            z: nz,
            vx: 0,
            vz: 0,
            on: true,
            since: time,
            ox: near ? from.x - q.x : 0,
            oy: near ? from.y - q.y : 0,
            oz: near ? from.z - q.z : 0,
            at: r?.at ?? { x: q.x, y: q.y, z: q.z, vx: 0, vz: 0 },
            seen: time,
          }),
        );
      } else if (r.c !== c) {
        outOf(frames[r.c], r.x, r.y, r.z, p);
        into(frames[c], p.x, p.y, p.z, p);
        r.x = p.x;
        r.y = p.y;
        r.z = p.z;
        r.c = c;
      }
      if (dt) {
        const e = Math.min(1, dt * 14);
        r.vx += ((nx - r.x) / dt - r.vx) * e;
        r.vz += ((nz - r.z) / dt - r.vz) * e;
      }
      r.x = nx;
      r.y = ny;
      r.z = nz;
      r.ox *= fade;
      r.oy *= fade;
      r.oz *= fade;
      r.seen = time;
      const e = frames[c];
      outOf(e, nx, ny, nz, r.at);
      r.at.x += r.ox;
      r.at.y += r.oy;
      r.at.z += r.oz;
      r.at.vx = -e.fz * r.vx - e.fx * r.vz;
      r.at.vz = e.fx * r.vx - e.fz * r.vz;
    }
    for (const [id, r] of riders) {
      if (r.seen === time) continue;
      // Off it: from where they were drawn to where they are, in a moment.
      if (!told(id, a, b, k, p) || (id === myId && me())) {
        riders.delete(id);
        continue;
      }
      if (r.on) {
        r.on = false;
        r.since = time;
        r.ox = r.at.x - p.x;
        r.oy = r.at.y - p.y;
        r.oz = r.at.z - p.z;
      }
      if (time - r.since > 0.4 || Math.hypot(r.ox, r.oy, r.oz) > 4) {
        riders.delete(id);
        continue;
      }
      r.ox *= fade;
      r.oy *= fade;
      r.oz *= fade;
      const x = p.x + r.ox;
      const z = p.z + r.oz;
      if (dt) {
        r.at.vx = (x - r.at.x) / dt;
        r.at.vz = (z - r.at.z) / dt;
      }
      r.at.x = x;
      r.at.y = p.y + r.oy;
      r.at.z = z;
    }
  }
  /**
   * I go by my own controls, a tick at a time, and am drawn on the way from one to the next, where the train is just
   * then.
   */
  function myself(part: number) {
    const r = me()?.train;
    if (!r?.on) {
      mine.t = -1;
      return;
    }
    const { c, at } = r.on;
    if (r.t !== mine.t) {
      const next = r.t === mine.t + 1;
      if (next && c === mine.c) {
        mine.x0 = mine.x;
        mine.y0 = mine.y;
        mine.z0 = mine.z;
      } else if (next) {
        outOf(frames[mine.c], mine.x, mine.y, mine.z, p);
        into(frames[c], p.x, p.y, p.z, p);
        mine.x0 = p.x;
        mine.y0 = p.y;
        mine.z0 = p.z;
      } else {
        if (mine.t < 0) boarded = time;
        mine.x0 = at.x - at.vx * TICK;
        mine.y0 = at.y - (at.ground ? 0 : at.vy * TICK);
        mine.z0 = at.z - at.vz * TICK;
      }
      mine.t = r.t;
      mine.c = c;
    }
    mine.x = at.x;
    mine.y = at.y;
    mine.z = at.z;
    outOf(frames[c], lerp(mine.x0, at.x, part), lerp(mine.y0, at.y, part), lerp(mine.z0, at.z, part), mine.at);
  }

  // ---- Its works
  function runs(dt: number) {
    const dv = Math.abs(now.v) - Math.abs(before.v);
    const speed = Math.abs(now.v);
    const forth = Math.sign(now.v) || 1;
    const step = now.v * dt;
    const engine = frames[0];
    const lively = !still();
    if (dt) acc += (clamp(dv / dt, -2, 2) - acc) * Math.min(1, dt * 4);
    gone += step;
    const hard = !now.v ? 0 : clamp(0.42 + acc * 0.9 + engine.up * forth * 9, 0.08, 1);
    const under = inTunnel(now.s + NOSE - 6);
    outOf(engine, STACK.x, STACK.y, STACK.z, stack);
    // Each stroke is asked for a moment before it is due, so that they come evenly whatever the frames do.
    const run = Math.abs(gone) / STROKE;
    const next = Math.floor(run) + 1;
    const late = speed > 0.05 ? ((next - run) * STROKE) / speed : 9;
    if (late < 0.07 && heard !== next) {
      heard = next;
      hear(
        S.chuff(late, hard, clamp(speed / TOP, 0, 1), next),
        aboard(0, STACK.x, STACK.y, STACK.z),
        under ? 1.2 : 1,
        WORKED,
        true,
      );
    }
    if (Math.floor(run) !== stroke) {
      stroke = Math.floor(run);
      const vx = engine.fx * now.v;
      const vz = engine.fz * now.v;
      if (lively || stroke % 2) {
        const c = SMOKE[stroke % (hard > 0.5 ? 3 : 4)];
        const a = Math.random() - 0.5;
        const b = Math.random() - 0.5;
        if (under)
          smoke.puff(
            stack.x,
            stack.y,
            stack.z,
            vx * 0.2 + a,
            0.8,
            vz * 0.2 + b,
            1.1,
            0.3,
            0.9,
            0.3,
            c,
            engine.y + 4.55,
          );
        else
          smoke.puff(
            stack.x + a * 0.2,
            stack.y,
            stack.z + b * 0.2,
            vx * 0.42 + a * 0.7,
            3 + hard * 3.6,
            vz * 0.42 + b * 0.7,
            1.7 + hard * 1.9 + Math.random() * 0.8,
            0.42 + hard * 0.2,
            1.1 + hard * 1.1,
            0.7,
            c,
          );
      }
      if (dark > 0.4 && hard > 0.4 && lively) {
        for (let i = 0; i < 2; i++)
          smoke.puff(
            stack.x,
            stack.y,
            stack.z,
            vx * 0.5 + (Math.random() - 0.5) * 2,
            4 + Math.random() * 2,
            vz * 0.5 + (Math.random() - 0.5) * 2,
            0.7 + Math.random() * 0.5,
            0.09,
            0.04,
            -1.5,
            '#ffb04a',
            under ? engine.y + 4.8 : Infinity,
            true,
          );
      }
      // Water is blown out of the cylinders for the first few turns.
      if (speed < 2.2 && acc > 0.1) {
        for (const s of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            outOf(engine, s * COCKS.x, COCKS.y, COCKS.z, p);
            smoke.puff(
              p.x,
              p.y,
              p.z,
              -engine.fz * s * (3 + i) + vx * 0.5,
              0.3,
              engine.fx * s * (3 + i) + vz * 0.5,
              0.9 + i * 0.15,
              0.2,
              1.1,
              0.3,
              STEAM[i % 2],
            );
          }
        }
        if (stroke % 2) hear(S.cocks, aboard(0, COCKS.x, COCKS.y, COCKS.z), 0.8, 60, true);
      }
    }
    // Through snow that has come down on the line it goes with its cowcatcher down, and throws that off to both sides.
    ploughs -= dt;
    if (speed > 0.5 && w?.high) {
      on(forth > 0 ? now.s + NOSE + 2.5 : now.s - TAIL - 2.5, way);
      const deep = groundAt(w, way.x, way.z) - way.y;
      if (deep > 0.2 && deep < 2.2) {
        if (ploughs <= 0) {
          ploughs = S.PIECE / 2;
          hear(S.plough, aboard(forth > 0 ? 0 : 5, 0, 0.5, forth * -3.5), 0.7 + deep * 0.3, 90, true);
        }
        for (const s of [-1, 1]) {
          for (let i = 0; i < 2; i++) {
            if (Math.random() < dt * (lively ? 34 : 8)) {
              const o = s * (0.7 + Math.random() * 0.8);
              const f = 2.4 + Math.random() * 3;
              smoke.puff(
                way.x - way.dx * forth * 1.8 - way.dz * o,
                way.y + 0.3 + Math.random() * deep,
                way.z - way.dz * forth * 1.8 + way.dx * o,
                way.dx * now.v * 0.6 - way.dz * s * f,
                2 + Math.random() * 2.6,
                way.dz * now.v * 0.6 + way.dx * s * f,
                0.8 + Math.random() * 0.5,
                0.3,
                0.75,
                -5,
                SNOW[i],
              );
            }
          }
        }
      }
    }
    // It takes up the slack as it goes, one coupling after another.
    if (now.v && !before.v) {
      for (let i = 1; i < CARS.length; i++)
        later.push({
          at: time + (forth > 0 ? i : CARS.length - i) * 0.09,
          f: () => hear(S.couple, aboard(i, 0, 0.7, -CARS[i].half), 0.8, 46, true),
        });
    }
    // Whatever goes on and on is loudest where the train is nearest.
    let c = 0;
    let d = Infinity;
    for (let i = 0; i < CARS.length; i++) {
      const e = far(frames[i].x, frames[i].y + 1, frames[i].z);
      if (e < d) {
        d = e;
        c = i;
      }
    }
    const by = aboard(c, 0, 0.5, 0);
    rolls -= dt;
    sings -= dt;
    simmers -= dt;
    lifts -= dt;
    plume -= dt;
    if (speed > 0.2 && rolls <= 0) {
      rolls = S.PIECE / 2;
      hear(S.roll(speed / TOP, inTunnel(now.s + CARS[c].ahead)), by, 0.9, ROLLED, true);
    }
    if (
      speed > 0.8 &&
      d < EARS &&
      Math.floor((gone - step + CARS[c].ahead) / RAIL) !== Math.floor((gone + CARS[c].ahead) / RAIL)
    )
      hear(S.joint(clamp(0.95 / speed, 0.09, 0.5), inTunnel(now.s + CARS[c].ahead)), by, 0.9, EARS, true);
    if (acc < -0.3 && speed > 0.15 && speed < 4.6 && sings <= 0) {
      sings = S.PIECE / 2;
      hear(S.brakes(speed / 4.6), aboard(1, 0, 0.5, 0), 0.8, 70, true);
    }
    const fired = now.leaves !== Infinity;
    if (!speed && fired && simmers <= 0) {
      simmers = S.PIECE / 2;
      hear(S.simmer, aboard(0, 0, 1.5, 0), 0.9, 34);
    }
    if (speed) lifts = Math.min(lifts, 3.5);
    else if (fired && lifts <= 0) {
      lifts = 15 + Math.random() * 10;
      plume = 2.4;
      hear(S.lift, aboard(0, 0, 2.9, 0.45), 0.8, 70);
    }
    if (((!speed && fired) || plume > 0) && lively && Math.random() < dt * (plume > 0 ? 26 : 3)) {
      if (plume > 0) {
        outOf(engine, 0, 2.95, 0.45, p);
      } else {
        p.x = stack.x;
        p.y = stack.y;
        p.z = stack.z;
      }
      smoke.puff(
        p.x,
        p.y,
        p.z,
        Math.random() - 0.5,
        plume > 0 ? 6 : 1.4,
        Math.random() - 0.5,
        plume > 0 ? 1.1 : 2.4,
        0.16,
        plume > 0 ? 1 : 0.9,
        0.6,
        plume > 0 ? STEAM[0] : SMOKE[3],
        under ? engine.y + 4.5 : Infinity,
      );
    }
    // The whistle, for whatever is ahead, and for anyone on the line.
    const call = callFor(before, now);
    if (call) blow(call);
    if (!speed && now.leaves - clock < 100 && before.leaves - (clock - dt * 60) >= 100 && v?.phase === 'play')
      blow('off');
    if (speed > 1 && time - warned > 4.5 && v) {
      for (const o of v.players) {
        const at = o.id === myId && me() ? me()! : o.p ? ((q.x = o.p[0]), (q.y = o.p[1]), (q.z = o.p[2]), q) : null;
        if (!at) continue;
        const e = beside(at.x, at.z);
        if (!e || Math.abs(e.off) > 1.9 || at.y < e.y - 0.7 || at.y > e.y + 2) continue;
        const gap = ahead(now, e.s);
        if (gap > 2 && gap < 40) {
          warned = time;
          blow('look');
          break;
        }
      }
    }
    if (blowing) {
      const t = time - blowing.at;
      const calls = S.CALLS[blowing.call];
      let on = false;
      for (const [at, l] of calls) {
        if (t >= at && t < at + l) on = true;
      }
      if (on && Math.random() < dt * (lively ? 40 : 14)) {
        outOf(engine, WHISTLE.x, WHISTLE.y + 0.12, WHISTLE.z, p);
        smoke.puff(
          p.x,
          p.y,
          p.z,
          engine.fx * now.v * 0.6 + (Math.random() - 0.5),
          4.5,
          engine.fz * now.v * 0.6 + (Math.random() - 0.5),
          0.8,
          0.14,
          0.8,
          0.5,
          STEAM[0],
          under ? engine.y + 4.6 : Infinity,
        );
      }
      const [at, l] = calls[calls.length - 1];
      if (t > at + l + 0.3) blowing = null;
    }
    // Its bell, rung for stations or by whoever hits it.
    swing *= Math.exp(-dt * 0.45);
    if (rings(now)) swing += (0.6 - swing) * Math.min(1, dt * 2.5);
    const was = Math.floor(phase / Math.PI);
    phase += dt * 4.5;
    if (Math.floor(phase / Math.PI) !== was && swing > 0.1)
      hear(S.clang(clamp(swing, 0, 1)), aboard(0, BELL.x, BELL.y, BELL.z), 0.9, RUNG, true);
    fret = Math.max(0, fret - dt * 0.22);
  }
  function crossings(dt: number) {
    for (const g of gates) {
      const down = shut(now, g.s, clock, g.shut);
      if (down !== g.shut) {
        g.shut = down;
        if (far(g.x, g.y, g.z) < WARNED) hear(S.arm, g, 0.7, 40);
      }
      g.down = clamp(g.down + clamp((down ? 1 : 0) - g.down, -dt * 0.8, dt * 0.8), 0, 1);
      g.toll -= dt;
      if (down && g.toll <= 0 && (now.v || now.leaves - clock < 240)) {
        g.toll = 0.5;
        g.ding = 0.3;
        hear(S.warning, g, 0.9, WARNED);
      }
      g.ding = Math.max(0, g.ding - dt);
      if (far(g.x, g.y, g.z) > GATES) continue;
      // An arm gives way to whoever goes through it all the same.
      for (const a of g.arms) {
        let push = false;
        const by = (x: number, y: number, z: number) => {
          const dx = x - a.x;
          const dz = z - a.z;
          const l = dx * a.dx + dz * a.dz;
          const o = dz * a.dx - dx * a.dz;
          if (l > 0.1 && l < 4 && Math.abs(o) < 0.9 && y < a.y + 1.6) push = true;
        };
        if (g.down > 0.2 && v) {
          const m = me();
          if (m) by(m.x, m.y, m.z);
          for (const o of v.players) {
            if (o.p && o.id !== myId) by(o.p[0], o.p[1], o.p[2]);
          }
        }
        a.give += ((push ? 1 : 0) - a.give) * Math.min(1, dt * (push ? 14 : 3));
      }
    }
  }

  // ---- Water
  function wets(next: View) {
    if (!all || !plan) return;
    for (const e of next.events) {
      if (e.e !== 'ding' || marks.some(m => m.b === e.b)) continue;
      const t = trainAt(plan, next.tick);
      for (let c = 0; c < CARS.length; c++) {
        const f = t.cars[c];
        into(f, e.at[0], e.at[1], e.at[2], p);
        if (Math.abs(p.x) > 1.9 || Math.abs(p.z) > CARS[c].half + 0.8 || p.y < 0 || p.y > 4.6) continue;
        // Back along the way it came, onto whatever of the car is there.
        const nx = e.n[2] * f.fx - e.n[0] * f.fz;
        const nz = -(e.n[0] * f.fx + e.n[2] * f.fz);
        const h = cast(all.in[c], p.x + nx * 0.7, p.y + e.n[1] * 0.7, p.z + nz * 0.7, -nx, -e.n[1], -nz, 1.6);
        if (!h || h.box < 0) continue;
        marks.push({
          car: c,
          x: p.x + nx * (0.7 - h.dist),
          y: p.y + e.n[1] * (0.7 - h.dist),
          z: p.z + nz * (0.7 - h.dist),
          nx: h.nx,
          ny: h.ny,
          nz: h.nz,
          s: 0.26 + (e.b % 5) * 0.035,
          b: e.b,
          at: time,
        });
        if (marks.length > MARKS) marks.shift();
        break;
      }
    }
  }
  const knocked = (k: readonly number[]) => {
    if (knocks && plan) {
      const { load } = today(plan.seed);
      const is = LOADS[load].is;
      if (k[0] !== knocks[0]) {
        swing = 1;
        hear(S.clang(1), aboard(0, BELL.x, BELL.y, BELL.z), 1, RUNG, true);
      }
      if (k[1] !== knocks[1]) blow('hit');
      if (k[2] !== knocks[2]) {
        fret = 1;
        const at = aboard(3, 0, 1.6, 0);
        hear(is === 'cow' ? moo : is === 'circus' ? roar : S.KNOCKED[is], at, 1, 60, true);
        if (is === 'hay') burst([at.x, at.y + 0.8, at.z], [0, 1, 0], '#e2bd55', 16, 1.3);
      }
    }
    knocks = k;
  };

  // ---- On the map
  const track: Pin = { x: 0, z: 0, c: '#fbf0d8', kind: 'line', wide: 2.2, dash: [3.4, 2.6] };
  function laid(): Path2D {
    const a = new Path2D();
    const o = newOn();
    for (let s = 0; s < LENGTH; s += 4) {
      on(s, o);
      if (s) a.lineTo(o.x, o.z);
      else a.moveTo(o.x, o.z);
    }
    a.closePath();
    return a;
  }
  const drawn = (from: number, to: number) => {
    const a = new Path2D();
    for (let i = from; i < to; i++) {
      const f = frames[i];
      const h = CARS[i].half;
      a.moveTo(f.x + f.fx * h, f.z + f.fz * h);
      a.lineTo(f.x - f.fx * h, f.z - f.fz * h);
    }
    return a;
  };

  return {
    view(next) {
      v = next;
      const { rails } = next;
      const is = rails.join();
      w ??= world();
      if (is !== key || !plan) {
        key = is;
        const had = plan;
        plan = new Plan(rails[0], rails[1], rails[2], next.ring ?? null, rails.slice(3));
        if (had?.since !== plan.since || had.seed !== plan.seed || had.whole !== plan.whole) clock = -1;
      }
      const at = world();
      if (at) {
        all = lay(at, plan);
        if (at !== w || !gates.length) open(at);
      }
      if (!hist.length || next.tick > hist[hist.length - 1].tick) hist.push(next);
      if (hist.length > 40) hist.shift();
      wets(next);
      if (!knocks || next.knocks.some((n, i) => n !== knocks![i])) knocked(next.knocks);
    },
    frame(dt, tick, part) {
      time += dt;
      if (!plan || !v || !hist.length) return;
      const m = me();
      const r = m?.train;
      const to = r ? r.t - 1 + part : tick;
      const off = to - clock - dt * 60;
      const first = clock < 0;
      if (first || Math.abs(off) > SET) clock = to;
      else clock += dt * 60 + clamp(off * (1 - Math.exp(-dt * 12)), -dt * 60 * EASE, dt * 60 * EASE);
      Object.assign(before, now);
      plan.at(clock, now);
      if (first) Object.assign(before, now);
      frames.forEach((f, i) => {
        const h = headOf(f);
        place(i, now.s, now.v, f);
        was[i] = first ? 0 : angle(headOf(f) - h);
      });
      carry();
      follow(tick, dt);
      myself(part);
      if (mine.t >= 0) turned = angle(turned + was[mine.c]);
      if (time - looked > 1) {
        looked = time;
        const day = dayOf(v);
        if (day) {
          dark = darkness(day);
          wind = day.wind;
        }
      }
      for (let i = later.length - 1; i >= 0; i--) {
        if (later[i].at <= time) later.splice(i, 1)[0].f();
      }
      while (marks.length && time - marks[0].at > DRY) marks.shift();
      runs(dt);
      smoke.tick(dt, wind);
      crossings(dt);
      if (mine.t >= 0 && Math.abs(now.v) > 1) want('train', Math.abs(now.v) / TOP);
      if (time - asked > 0.5) {
        asked = time;
        let at = -1;
        if (m?.ground && mine.t < 0)
          STATIONS.forEach((s, i) => {
            const e = beside(m.x, m.z);
            if (
              e &&
              Math.abs(e.y + DECK - m.y) < 0.3 &&
              Math.abs(((s.at - e.s + LENGTH * 1.5) % LENGTH) - LENGTH / 2) < 10 &&
              e.off * s.side < 0
            )
              at = i;
          });
        if (at < 0)
          STATIONS.forEach((s, i) => {
            if (!m?.ground || mine.t >= 0) return;
            const o = on(s.at, newOn());
            if (Math.hypot(o.x - m.x, o.z - m.z) < 11 && Math.abs(o.y + DECK - m.y) < 0.3) at = i;
          });
        if (at !== standing) {
          standing = at;
          stood = time;
        }
        due = at < 0 ? Infinity : plan.due(at, Math.floor(clock));
      }
    },
    seat(id) {
      if (id === myId && mine.t >= 0) return mine.at;
      const r = riders.get(id);
      return (r && r.seen === time) || (r && !r.on) ? r.at : null;
    },
    /** It takes the view round with it, and leaves the camera to them. */
    air: () => (mine.t >= 0 && !still() ? { yaw: turned, roll: 0, up: 0, back: 0, only: true } : null),
    around() {
      const rails = all;
      const at = w;
      if (mine.t < 0 || !rails || !at) return null;
      const { c } = mine;
      const f = frames[c];
      const inside = rails.in[c];
      return {
        cast(x, y, z, dx, dy, dz, max) {
          const h = cast(at, x, y, z, dx, dy, dz, max);
          into(f, x, y, z, p);
          into(f, x + dx, y + dy, z + dz, q);
          const e = cast(inside, p.x, p.y, p.z, q.x - p.x, q.y - p.y, q.z - p.z, max);
          return !h || (e && e.dist < h.dist) ? e : h;
        },
        overlaps(x0, y0, z0, x1, y1, z1) {
          const s = (x1 - x0) / 2;
          const h = (y1 - y0) / 2;
          into(f, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, p);
          return (
            overlaps(at, x0, y0, z0, x1, y1, z1) ||
            overlaps(inside, p.x - s, p.y - h, p.z - s, p.x + s, p.y + h, p.z + s)
          );
        },
      };
    },
    draw() {
      if (!plan || !v || clock < 0) return;
      if (!cars) {
        cars = new Cars(field);
        live = new Boxes(2600, lit(new MeshLambertMaterial()));
        air = new Boxes(660, lit(new MeshLambertMaterial({ transparent: true, opacity: 0.72, depthWrite: false })));
        damp = new Boxes(
          MARKS * 7,
          lit(new MeshLambertMaterial({ transparent: true, opacity: 0.42, depthWrite: false })),
        );
        live.mesh.receiveShadow = true;
        damp.mesh.renderOrder = 1;
        air.mesh.renderOrder = 2;
        field.stage.add(live.mesh, damp.mesh, air.mesh);
      }
      const { livery, load } = today(plan.seed);
      const l = LIVERY[livery];
      const under = inTunnel(now.s + NOSE);
      const fired = now.leaves !== Infinity;
      const t = still() ? 0 : time;
      const flicker = still() ? 0.6 : 0.6 + 0.25 * Math.sin(time * 9) + 0.15 * Math.sin(time * 23);
      cars.draw(plan.seed, frames, time, dark, fired ? Math.max(dark, under ? 0.8 : 0) : 0);
      live!.begin();
      if (time > glowed) {
        glowed = time + 0.2;
        field.light(frames[2].x, frames[2].y + 1.5, frames[2].z, glow);
      }
      for (let i = 0; i < CARS.length; i++) {
        const f = frames[i];
        const d = far(f.x, f.y + 1, f.z);
        if (d > TURNS || !cars.boxes[i].mesh.visible) continue;
        const r = upon(live!.rig, f);
        const a = r.m;
        live!.light = glow;
        const near = d < FULL;
        if (i) wheels(live!, CARS[i].kind, gone / BIG, near);
        else
          engineLive(
            live!,
            l,
            gone / BIG,
            swing * Math.sin(phase),
            fired ? 0.4 + 0.6 * clamp(Math.abs(now.v) / 4, 0, 1) : 0,
            flicker,
            near,
          );
        if (i === 3) {
          lodger(live!, LOADS[load].is, t, fret, near);
          if (d < 60) {
            outOf(f, 0, 2.1, 0, p);
          }
        }
        if (d < 80) {
          const s = field.shades.rig.reset();
          const b = s.m;
          b.set(a);
          s.box(2.5, 0.004, CARS[i].half * 2, '#000', 0, 0.2, 0);
        }
      }
      const flash = still() ? 3 : (Math.floor(time * 2.4) % 2) + 1;
      for (const g of gates) {
        const d = far(g.x, g.y, g.z);
        if (d > GATES || !field.inView(g.x, g.y + 1.5, g.z, 8)) continue;
        for (const a of g.arms) {
          live!.light = a.light;
          const u = g.down * (1 - a.give * 0.6);
          const ease = u * u * (3 - 2 * u);
          live!.rig.reset().move(a.x, a.y, a.z).ry(a.ry);
          gate(live!, ease, g.shut ? flash : 0, g.ding * 0.6, d < FULL);
        }
      }
      live!.end();
      air!.begin();
      smoke.draw(air!, dark);
      // A wet patch darkens what is under it, glints while it is fresh, and draws in as it dries. No part of it lies
      // over another, or that would be darker still.
      damp!.begin();
      damp!.light = glow;
      for (const m of marks) {
        const f = frames[m.car];
        const d = far(f.x, f.y + 1, f.z);
        const age = time - m.at;
        const s = m.s * clamp((DRY - age) / (DRY - DRIES), 0, 1);
        if (d > 70) continue;
        const r = upon(damp!.rig, f).move(m.x, m.y, m.z);
        if (Math.abs(m.ny) > 0.5) r.rx(Math.PI / 2);
        else if (Math.abs(m.nx) > 0.5) r.ry(Math.PI / 2);
        r.rz(m.b * 1.7).box(s, s * 0.8, 0.03, WET);
        if (d > FULL) continue;
        r.box(s * 0.55, s * 0.22, 0.03, WET, s * 0.06, s * 0.51, 0)
          .box(s * 0.62, s * 0.2, 0.03, WET, -s * 0.05, -s * 0.5, 0)
          .box(s * 0.16, s * 0.4, 0.03, WET, -s * 0.58, s * 0.05, 0)
          .box(s * 0.22, s * 0.22, 0.03, WET, s * 0.78, s * 0.4, 0);
        if (age < 3) {
          const g = 1 - age / 3;
          r.box(s * 0.34 * g, s * 0.09, 0.05, GLINT, -s * 0.12, s * 0.2, 0).box(
            s * 0.1,
            s * 0.09 * g,
            0.05,
            GLINT,
            s * 0.2,
            s * 0.2,
            0,
          );
        }
      }
      damp!.end();
      air!.end();
    },
    ask() {
      if (!plan || v?.phase !== 'play') return null;
      if (mine.t >= 0 && time - boarded < SAID) {
        const to = now.at < 0 ? now.run?.leg.to : undefined;
        return to !== undefined
          ? `Next stop: ${STATIONS[to].name}`
          : now.leaves === Infinity
            ? 'This train goes no further'
            : null;
      }
      if (standing < 0 || time - stood > SAID) return null;
      const sec = Math.round((due - clock) * TICK);
      return due === Infinity ? 'No more trains today' : sec > 2 ? `The next train is due in ${sec} s` : null;
    },
    soft(at) {
      if (!plan) return false;
      into(frames[0], at[0], at[1], at[2], p);
      return (
        Math.abs(p.x) < 1 && p.y > 2.6 && p.y < 3.7 && (Math.abs(p.z - BELL.z) < 0.8 || Math.abs(p.z - WHISTLE.z) < 0.6)
      );
    },
    lies(f) {
      const g = v?.goods;
      if (!g || clock < 0) return;
      for (let i = 0; i < g.length; i++) {
        if (g[i]) {
          const kind = KINDS[g[i] - 1];
          if (i < STOWED.length) {
            outOf(frames[4], ...STOWED[i], p);
            f(kind, p.x, p.y, p.z);
          } else {
            f(kind, ...PLATFORM[i - STOWED.length]);
          }
        }
      }
    },
    pins() {
      if (!plan || clock < 0) return [];
      track.path ??= laid();
      const l = LIVERY[today(plan.seed).livery];
      return [
        track,
        { x: 0, z: 0, c: l.coach, kind: 'line', wide: 6, path: drawn(1, CARS.length) },
        { x: 0, z: 0, c: l.line, kind: 'line', wide: 7, path: drawn(0, 1) },
      ];
    },
    blocks(ox, oy, oz, dx, dy, dz) {
      return all && plan && clock >= 0
        ? (inWay(all, trainAt(plan, Math.round(clock)), ox, oy, oz, dx, dy, dz, true)?.f ?? null)
        : null;
    },
    veils: (ax, ay, az, bx, by, bz) =>
      !!all &&
      !!plan &&
      clock >= 0 &&
      !!inWay(all, trainAt(plan, Math.round(clock)), ax, ay, az, bx - ax, by - ay, bz - az),
  };
};
