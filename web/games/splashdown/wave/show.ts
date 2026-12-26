// What the browser draws, plays and says of the great wave.
import { DataUtils } from 'three';
import { saving } from '../../../kit/canvas/battery.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { TICK } from '../../../shared/protocol.ts';
import { groundAt } from '../../../engine/world.ts';
import { KINDS } from '../gear.ts';
import { find } from '../models.ts';
import type { Flow } from '../../../engine/sea.ts';
import type { Show } from '../parts.ts';
import { PLACES } from '../places.ts';
import { seaAt, type Tide } from '../sea/surface.ts';
import { want } from '../sound/moments.ts';
import { flood } from './flood.ts';
import { Gulls } from './gulls.ts';
import { Look, frame, type Frame } from './look.ts';
import { peril } from './peril.ts';
import { Scout, shoreOf } from './scout.ts';
import { Sea } from './sea.ts';
import * as S from './sounds.ts';
import { Lumps } from './spray.ts';
import { DRY, forget, runOf, sample, surgeOf, type Run } from './tide.ts';
import { CELL } from './water.ts';
import { BACK, EVERY, LASTS, LONG, STEPS, WAYS, wayOf } from './wave.ts';
import { Wrack } from './wrack.ts';

/** Milliseconds a frame may spend catching up, and looking ahead. */
const SPARE = 7;
const AHEAD = 3;
/** Seconds after it sets off that the lighthouse sounds its siren, each time it does. */
const WAILS = [0.6, 10.5, 20.5, 30];
/** Anyone who gets here later than this, in seconds, isn't told it is coming. */
const NEWS = 25;
/** Seconds it takes the ground to dry, and the last of it to, however late it was wet. */
const DRIES = 50;
const AIRS = 18;
/** How much wetter each step under water makes it, up to 1. */
const SOAKS = 0.08;
/** Seconds after which there is no more danger. */
const PAST = 90;
/** For how long before it gets to somebody nothing else is said to them, in seconds. */
const SOON = 20;
const NOTHING: readonly [null, boolean] = [null, false];
/**
 * How much of a threat it has to be before it has the music (peril.ts), seconds that takes to die away from its height,
 * so that a lull between two waves doesn't end it, and how far eyes are above feet.
 */
const FEARED = 0.08;
const CALMS = 9;
const EYES = 1.6;
const LIGHT = PLACES.find(p => p.name === 'Lighthouse Point')!;

type On = {
  id: number;
  start: number;
  run: Run;
  from: number;
  sea: Sea;
  lumps: Lumps;
  look: Look;
  far: Look;
  frames: [Frame, Frame];
  fars: [Frame, Frame];
  n: number;
  none: Float32Array;
  scout: Scout;
  map: HTMLCanvasElement | null;
  gulls: Gulls;
  rnd(): number;
  /** Ticks since it set off, as drawn, and how many wails have been sounded. */ t: number;
  wails: number;
  /** Whether each cell has been under water, how damp it is from that, and how far up from the sea's level. */ been: Uint8Array;
  damp: Float32Array;
  mark: Float32Array;
  /** Where the water is, for the field. */ flow: Flow;
  /** Whether it is up to be seen, and not the sea as it always is. */ drawn?: boolean;
  heard?: number;
  /** Whether the radio has said it is coming, and not yet that it has been. */ told: boolean;
};
type Float = { kind: number; x: number; z: number; tx: number; tz: number; seen: boolean };

/** Which way it comes from, in words. `way` is where it goes, x to the east and z to the south. */
function whence([x, z]: readonly [number, number]) {
  const ns = z < -0.4 ? 'south' : z > 0.4 ? 'north' : '';
  const ew = x < -0.4 ? 'east' : x > 0.4 ? 'west' : '';
  return ns && ew ? `${ns}-${ew}` : ns || ew;
}
/** The same numbers in every browser. */
const seeded = (n: number) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), n | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};

export const showWave: Show = stage => {
  const { field, tell, news, sound } = stage;
  let on: On | null = null;
  let left: Wrack | null = null;
  let time = 0;
  let next = 0;
  let low = 0;
  let loud = 0;
  let side = 0;
  let wash = 0;
  let spin = 0;
  let washed = 0;
  let fear = 0;
  const adrift = new Map<number, Float>();
  function begin(tide: Tide, start: number, t: number) {
    const w = stage.world();
    if (!w) return;
    const run = runOf(w, tide);
    const { bed } = run;
    const sea = new Sea(bed, field.waterAt(bed.sea));
    const cells = bed.nx * bed.nz;
    const rnd = seeded(tide.id);
    const way = wayOf(tide.from);
    sea.u.way.value.set(...way);
    on = {
      id: tide.id,
      start,
      run,
      from: tide.from,
      sea,
      lumps: new Lumps(),
      look: new Look(bed.nx, bed.nz),
      far: new Look(LONG, 1),
      frames: [frame(cells), frame(cells)],
      fars: [frame(LONG), frame(LONG)],
      n: -1,
      none: new Float32Array(LONG),
      scout: new Scout(w, tide.from, tide.size),
      map: null,
      gulls: new Gulls(
        shoreOf(bed, WAYS).filter(s => (s.open >> tide.from) & 1),
        way,
        rnd,
      ),
      rnd,
      t,
      told: t * TICK < NEWS,
      wails: WAILS.filter(s => s < t * TICK - 1).length,
      been: new Uint8Array(cells),
      damp: new Float32Array(cells),
      mark: new Float32Array(cells),
      flow: {
        map: sea.map,
        x: bed.x0,
        z: bed.z0,
        w: bed.nx * CELL,
        d: bed.nz * CELL,
        high: bed.sea,
        top: (x, z) => {
          const s = on && on.run.after(on.n);
          return s ? (sample(bed, s, x, z)?.y ?? null) : null;
        },
        rise,
      },
    };
    left = null;
    washed = fear = 0;
    field.stage.add(...sea.meshes, on.lumps.mesh);
    if (on.told)
      news(
        `A great wave is coming for the ${whence(way)} shore. Off the beach, everybody, and up somewhere high.`,
        true,
      );
  }
  function end() {
    if (!on) return;
    const w = stage.world();
    if (w) {
      forget(w, on.id);
      field.moveWater(on.run.bed.sea, null);
      w.surge = undefined;
    }
    left?.move(0, null, () => true);
    on.sea.dispose();
    on.lumps.dispose();
    on = null;
    adrift.clear();
  }
  /** Takes in every step up to the one after `step`. */
  function take(o: On, step: number) {
    const {
      bed,
      surge: { strip },
    } = o.run;
    if (o.n < 0 || step + 1 - o.n > 12) o.n = Math.max(-1, step - 1);
    while (o.n < step + 1) {
      const s = o.run.after(o.n + 1);
      if (!s) return false;
      o.n++;
      const f = o.frames[o.n & 1];
      const far = o.fars[o.n & 1];
      o.look.dress(s, bed.high, bed.sea, bed.still, f, bed.x0, bed.z0);
      o.far.dress({ n: s.n, level: s.open, vx: s.go, vz: o.none }, strip.bed, bed.sea, null, far);
      // The strip runs along x, whichever way the wave goes.
      turn(o, far);
      o.sea.take(f, far, s.level, o.look.breaks);
      soak(o, s.level);
    }
    return true;
  }
  /** What it is over is wet, up to where it reached, and dries once it has gone. */
  function soak(o: On, level: Float32Array) {
    const {
      been,
      damp,
      mark,
      sea,
      run: { bed },
    } = o;
    const last = Math.min(1, Math.max(0, (LASTS - o.n * EVERY * TICK) / AIRS));
    let high = 0;
    for (let c = 0; c < level.length; c++) {
      if (level[c] !== DRY) {
        been[c] = 1;
        damp[c] = Math.min(last, damp[c] + SOAKS);
        mark[c] = Math.max(mark[c], level[c] - bed.sea);
      } else if (bed.still[c] <= 0 && damp[c] > 0)
        damp[c] = Math.min(last, Math.max(0, damp[c] - (EVERY * TICK) / DRIES));
      if (damp[c] > 0 && mark[c] > high) high = mark[c];
    }
    sea.tell(level, damp, mark);
    o.flow.high = bed.sea + high + 0.4;
  }
  /** How far the sea stands above its level at rest, or its bed where that is bare. */
  function rise(x: number, z: number) {
    const w = stage.world();
    if (!on || !w) return 0;
    const {
      run: { bed, surge },
      from,
      t,
    } = on;
    const step = Math.min(STEPS - 1, Math.floor(t / EVERY));
    if (x > bed.x0 + CELL && z > bed.z0 + CELL && x < bed.x0 + (bed.nx - 1) * CELL && z < bed.z0 + (bed.nz - 1) * CELL)
      return (seaAt(w, x, z, { id: on.id, from, size: surge.size, t })?.y ?? groundAt(w, x, z)) - bed.sea;
    // Out there it is the same all along the wave.
    const a = on.run.after(step);
    const b = on.run.after(step + 1);
    const [dx, dz] = wayOf(from);
    const i = Math.max(0, Math.min(LONG - 1.001, (x * dx + z * dz + BACK) / CELL - 0.5));
    const j = Math.floor(i);
    const u = i - j;
    const f = Math.min(1, t / EVERY - step);
    if (!a || !b) return 0;
    return (
      (a.open[j] * (1 - u) + a.open[j + 1] * u) * (1 - f) + (b.open[j] * (1 - u) + b.open[j + 1] * u) * f - bed.sea
    );
  }
  /** Speeds and leans along the strip, turned to the way the wave goes. */
  function turn(o: On, f: Frame) {
    const [x, z] = wayOf(o.from);
    for (let i = 0; i < f.lean.length; i += 4) {
      const a = DataUtils.fromHalfFloat(f.lean[i + 2]);
      const b = DataUtils.fromHalfFloat(f.run[i]);
      f.lean[i + 2] = DataUtils.toHalfFloat(a * x);
      f.lean[i + 3] = DataUtils.toHalfFloat(a * z);
      f.run[i] = DataUtils.toHalfFloat(b * x);
      f.run[i + 1] = DataUtils.toHalfFloat(b * z);
    }
  }
  /** What it is heard as from here, a few times a second. `crest` is how far along its way the crest is. */
  function noises(o: On, crest: number) {
    const {
      position: e,
      matrixWorld: { elements: m },
    } = field.cam;
    const [dx, dz] = wayOf(o.from);
    const t = o.t * TICK;
    const pan = (x: number, z: number) => (x * m[0] + z * m[2]) / (Math.hypot(x, z) || 1);
    for (; o.wails < WAILS.length && t >= WAILS[o.wails]; o.wails++) {
      const x = LIGHT.x - e.x;
      const z = LIGHT.z - e.z;
      const near = 1 / (1 + (Math.hypot(x, z) / 170) ** 2);
      tell(S.siren(near), pan(x, z), 0.32 + 0.5 * near);
    }
    if (t > 1 && t < 16 && Math.random() < 0.09)
      tell(S.cries, Math.random() - 0.5, 0.7 / (1 + Math.max(0, e.y - 10) / 40));
    let sum = 0;
    let over = 0;
    for (const b of o.look.breaks) {
      const x = b.x - e.x;
      const z = b.z - e.z;
      const k = (b.hard * (b.top - b.foot)) / (1 + (x * x + z * z + (b.top - e.y) ** 2) / 500);
      sum += k;
      over += k * pan(x, z);
    }
    side = sum > 0 ? over / sum : side;
    loud = Math.min(1, sum / 9);
    // Long before it is here, it is somewhere out that way.
    const away = Math.abs(e.x * dx + e.z * dz - crest);
    low =
      t > 6 && t < 75 ? Math.max(0, 1 - Math.max(0, away - 60) / 900) ** 1.5 * (0.35 + 0.65 * Math.min(1, t / 30)) : 0;
    // Thin water running nearby.
    const s = o.run.after(Math.max(0, o.n - 1));
    const { nx, nz, x0, z0, high } = o.run.bed;
    const i = Math.floor((e.x - x0) / CELL);
    const k = Math.floor((e.z - z0) / CELL);
    let thin = 0;
    if (s && t > 25) {
      for (let q = Math.max(0, k - 6); q <= Math.min(nz - 1, k + 6); q++) {
        for (let p = Math.max(0, i - 6); p <= Math.min(nx - 1, i + 6); p++) {
          const c = q * nx + p;
          const d = s.level[c] === DRY ? 0 : s.level[c] - high[c];
          if (d > 0.03 && d < 1) thin += Math.min(3, Math.hypot(s.vx[c], s.vz[c])) / (3 + Math.hypot(p - i, q - k) * 2);
        }
      }
    }
    wash = Math.min(1, thin / 6) / (1 + Math.max(0, e.y - 12) / 25);
    const slam = o.look.breaks.find(b => b.wall && b.hard > 0.7);
    if (slam && Math.random() < 0.12) sound(S.slam, slam.x, slam.foot + 1, slam.z, 1.3);
  }
  const mine = () => {
    const m = stage.me();
    return m && (m.tumble?.t ?? -1) >= 0 ? m : null;
  };
  /** What there is to say of it to whoever it would reach where they are, and whether that can't wait. */
  function coming(): readonly [string | null, boolean] {
    const m = stage.me();
    if (!on || !m || !on.map || m.aboard || m.air || on.t * TICK > PAST) return NOTHING;
    const { scout } = on;
    if (m.y > scout.bed.sea + 0.3 && !scout.reaches(m.x, m.y, m.z)) return NOTHING;
    const c = scout.cell(m.x, m.z);
    const when = c >= 0 && scout.when[c] >= 0 ? scout.when[c] * EVERY - on.t : 0;
    const s = Math.ceil(when * TICK);
    return s > 0 && s < 60
      ? [`The wave gets here in ${s} s: go higher up`, s <= SOON]
      : on.t * TICK < 45
        ? ['The wave is coming: go higher up', on.t * TICK > 45 - SOON]
        : NOTHING;
  }
  return {
    frame(dt, tick, part) {
      const v = stage.view();
      const w = v?.wave;
      const me = stage.me();
      time += dt;
      spin += dt;
      if (on && on.id !== w?.[0]) end();
      if (!w?.length) {
        left?.move(dt, null, () => true);
        return;
      }
      const [id, start, from, size] = w;
      // Whoever is playing is a little ahead of the match as the rest of it is drawn, and so is the water round them.
      const due = Math.max(0, me?.tide ? me.tide.t - 1 + part : tick + part - start);
      if (!on) begin({ id, from, size, t: 0 }, start, due);
      if (!on) return;
      const to = on.t + dt / TICK;
      const t = (on.t = Math.abs(due - on.t) > 30 ? due : to + (due - to) * Math.min(1, dt * 4));
      const { bed } = on.run;
      const world = stage.world()!;
      if (t * TICK > LASTS) {
        on.drawn = false;
        world.surge = undefined;
        field.moveWater(bed.sea, null);
        for (const m of on.sea.meshes) m.visible = false;
        return;
      }
      const step = Math.min(STEPS - 1, Math.floor(t / EVERY));
      const up = on.run.reach(step + 1, SPARE);
      const ready = take(on, step) && (field.lighting !== 'Ultra' || on.sea.ultra(field.waterAt(bed.sea).time));
      if (up && !on.map && on.scout.go(Infinity, AHEAD)) {
        on.map = flood(stage.world()!, on.scout);
        left = new Wrack(stage.world()!, on.scout, on.rnd);
      }
      field.moveWater(bed.sea, ready ? on.flow : null);
      on.drawn = ready;
      if (step !== on.heard || !ready) {
        on.heard = step;
        world.surge = ready ? surgeOf(bed, on.run.after(step)) : undefined;
      }
      const s = on.run.after(step);
      const now = on.run.after(step + 1);
      let crest = 0;
      if (s) {
        for (let i = 1; i < LONG; i++) {
          if (s.open[i] > s.open[crest]) crest = i;
        }
      }
      const far = (crest + 0.5) * CELL - BACK;
      on.sea.u.part.value = Math.min(1, t / EVERY - step);
      const { plain, light } = field.waterAt(bed.sea);
      on.lumps.by(light);
      on.sea.show(field.cam.position, (x, y, z, r) => field.inView(x, y, z, r), far, plain);
      on.sea.meshes[on.sea.meshes.length - 1].visible = ready;
      if (!ready) {
        for (const m of on.sea.meshes) m.visible = false;
        return;
      }
      const at = (x: number, z: number) => Math.floor((z - bed.z0) / CELL) * bed.nx + Math.floor((x - bed.x0) / CELL);
      const level = (x: number, z: number) => {
        const l = now?.level[at(x, z)];
        return l === undefined || l === DRY ? null : l;
      };
      on.lumps.move(
        dt,
        on.look.breaks,
        field.cam.position,
        (x, y, z, r) => field.inView(x, y, z, r),
        level,
        still() ? 0.12 : saving() ? 0.4 : 1,
      );
      left?.move(
        dt,
        c => now?.level[c] !== DRY,
        c => !!on!.been[c],
      );
      const { been } = on;
      if (now && step >= washed + 5) {
        washed = step;
        field.rinse((x, y, z) => {
          const c = at(x, z);
          const l = now.level[c];
          return !!been[c] && l !== DRY && l > y + 0.05;
        });
      }
      if (time > next && v?.phase === 'play') {
        next = time + S.PIECE / 2;
        noises(on, far);
        const { x, y, z } = field.cam.position;
        fear = Math.max(
          on.map && t * TICK < PAST ? peril(on.scout, s, t, x, y - EYES, z) : 0,
          fear - S.PIECE / 2 / CALMS,
        );
        if (low > 0.03) tell(S.rumble, 0, low);
        if (loud > 0.03) tell(S.roar(loud), side, 0.25 + 0.75 * loud);
        if (wash > 0.04) tell(S.drain, 0, wash);
      }
      // By the camera, as all the music goes, so that whoever watches someone hears what is coming for them.
      if (fear > FEARED && v?.phase === 'play') want('wave', fear);
    },
    air() {
      const m = mine();
      const w = stage.world();
      if (!m || !w) return null;
      // From a little way back and clear of the water, or there would be nothing to see but foam.
      const s = seaAt(w, m.x, m.z, m.tide);
      const eye = m.y + 1.6;
      return { yaw: 0, roll: Math.sin(spin * 3.1) * 0.16, up: Math.max(0.7, (s?.y ?? eye) + 1.1 - eye), back: 4.2 };
    },
    hang(id) {
      if (id === stage.myId ? !mine() : !stage.view()?.tumbling.includes(id)) return null;
      return still()
        ? { yaw: id, pitch: -1.2, roll: 0 }
        : {
            yaw: spin * 2.3 + id,
            pitch: -1.3 + Math.sin(spin * 4.1 + id) * 0.9,
            roll: Math.sin(spin * 5.3 + id * 2) * 1.2,
            hands: [
              [-0.55, 0.9 + 0.3 * Math.sin(spin * 9), -0.25],
              [0.55, 0.9 + 0.3 * Math.cos(spin * 8), -0.25],
            ],
          };
    },
    draw(now) {
      const r = field.things.rig;
      const w = stage.world();
      const v = stage.view();
      const e = field.cam.position;
      const sees = (x: number, y: number, z: number, n: number) => field.inView(x, y, z, n);
      if (!w) return;
      left?.draw(r, e, stage.now(), sees);
      if (!on) return;
      if (!still()) on.gulls.draw(r, on.t * TICK, (x, z) => Math.max(groundAt(w, x, z), on!.run.bed.sea), sees);
      // What it is carrying off bobs along on it.
      for (const f of adrift.values()) f.seen = false;
      const all = v?.adrift ?? [];
      for (let i = 0; i < all.length; i += 4) {
        const f = adrift.get(all[i]);
        const x = all[i + 2] / 10;
        const z = all[i + 3] / 10;
        if (f) {
          f.tx = x;
          f.tz = z;
          f.seen = true;
        } else {
          adrift.set(all[i], { kind: all[i + 1], x, z, tx: x, tz: z, seen: true });
        }
      }
      const tide = { id: on.id, from: on.from, size: on.run.surge.size, t: Math.floor(on.t) };
      for (const [n, f] of adrift) {
        if (!f.seen) {
          adrift.delete(n);
          continue;
        }
        f.x += (f.tx - f.x) * 0.12;
        f.z += (f.tz - f.z) * 0.12;
        const s = seaAt(w, f.x, f.z, tide);
        const y = s ? s.y - 0.25 : groundAt(w, f.x, f.z);
        if (Math.hypot(f.x - e.x, f.z - e.z) < 90 && sees(f.x, y + 0.5, f.z, 1.5))
          find(
            r
              .reset()
              .move(f.x, y + 0.08 * Math.sin(now * 2.2 + n), f.z)
              .rz(0.35 * Math.sin(now * 1.7 + n))
              .rx(0.3 * Math.sin(now * 1.3 + n * 2)),
            KINDS[f.kind],
            still() ? 0 : now,
          );
      }
    },
    // Its last seconds come before anything else there is to say. Until then whatever G is for does, as that may be a
    // way out.
    warn: () => {
      const [says, soon] = coming();
      return soon ? says : null;
    },
    ask: () => coming()[0],
    heave(x, z) {
      return on?.drawn ? rise(x, z) : null;
    },
    flood: () => (on && on.t * TICK < PAST ? on.map : null),
  };
};
