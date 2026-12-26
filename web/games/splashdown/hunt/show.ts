// The browser's side of treasure hunts: the clues and where they are, the sketch you hold, people digging, and what
// comes up.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp, lerp } from '../../../kit/math.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Sound } from '../../../engine/sounds.ts';
import { cast, waterAt, type World } from '../../../engine/world.ts';
import { land as landed } from '../chests/sounds.ts';
import { WHO } from '../folk/told.ts';
import { KINDS } from '../gear.ts';
import { find, floating } from '../models.ts';
import type { Show, Spot } from '../parts.ts';
import type { View } from '../protocol.ts';
import { whirling } from '../tempest/whirled.ts';
import { landOf } from '../wildlife/land.ts';
import { Easel } from './easel.ts';
import { FINDS, numberOf } from './finds.ts';
import * as M from './models.ts';
import { rising, type Rise } from './rising.ts';
import * as S from './sounds.ts';
import {
  BITE,
  BOTTLE,
  CLUE,
  CRAB,
  DIGS,
  HEAVE,
  HOLE,
  KEPT,
  LOOKS,
  LOOSE,
  PINNED,
  REACH,
  RUNS,
  SPADE,
  STROKE,
  TOUCH,
  met,
} from './told.ts';
import './style.css';

/**
 * How far off clues are drawn, and holes and whatever came up out of them, in metres, with all that is small on them,
 * and with most of it.
 */
const FAR = 130;
const DUG = 95;
const NEAR = 14;
const SOME = 34;
/**
 * From where the places that sounds come from no longer carry (arena.ts), and how far a spade is heard, and what comes
 * up, in metres.
 */
const EARS = 44;
const CARRIES = 85;
const LOUD = 120;
/**
 * Seconds from something coming up until the first of what was with it does, between that and the next, and how long
 * each is in the air.
 */
const OUT = 1.05;
const EACH = 0.13;
const FLIGHT = 0.62;
/** Seconds the wireless plays, and between two words from something small. */
const PLAYS = 40;
const PEEPS = 5;
const MAIN = numberOf('main');
const MOLE = numberOf('mole');
const WIRELESS = numberOf('wireless');
const LAMP: Light = [0.8, 0.8, 0.8, 0];
const CHEST = 0.78;
const press = () => forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' });

/** A clue as this browser draws it: where it has got to, how fast it goes, and what light falls on it. */
type Clue = {
  id: number;
  how: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  yaw: number;
  go: number;
  s: number;
  way: number;
  light: Float32Array;
  afloat: boolean;
  due: number;
  seen: number;
};
type Hole = {
  id: number;
  x: number;
  y: number;
  z: number;
  dug: number;
  at: number;
  what: number;
  yaw: number;
  light: Float32Array;
  soil: M.Soil;
  piece: number;
  n: number;
  /** When each spadeful came out. */ flew: number[];
};
/** Something on its way out of a hole. */
type Out = { from: number; kind: number; n: number; x: number; y: number; z: number; down: boolean };
/** Which way they face, and how far they have stepped back from it and to where, 0 to 1 and in metres. */
type Digger = {
  at: number;
  x: number;
  z: number;
  soil: M.Soil;
  yaw: number;
  back: number;
  dx: number;
  dz: number;
  done: boolean;
};
/** Something small, where whoever it follows is, and the way they went. */
type Child = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  go: number;
  s: number;
  trail: number[];
  due: number;
  after: Spot;
};
/**
 * How far from the middle of a hole somebody who digs it stands, in metres, and how fast they step back to there, in
 * how much of the way a second.
 */
const STANDS = 0.98;
const STEPS = 6;
/**
 * How far round to one side of you the camera goes while you dig, in radians. It comes back most of the way for what
 * comes up.
 */
const ASIDE = 1.2;

export const showHunt: Show = s => {
  const { field, myId, tell } = s;
  const clues = new Map<number, Clue>();
  const holes = new Map<number, Hole>();
  const diggers = new Map<number, Digger>();
  const children = new Map<number, Child>();
  let v: View | null = null;
  let tick = 0;
  let time = 0;
  let out: Out[] = [];
  let outs = '';
  let due: { at: number; go(): void }[] = [];
  let held: readonly number[] | null = null;
  let patch: readonly [number, number, number] | null = null;
  let soil = M.EARTH;
  let mine = false;
  let stamp = 0;
  const easel = new Easel(s.hud, s.signal, () => tell(S.scribble, -0.4, 0.5));
  const later = (after: number, go: () => void) => {
    due.push({ at: time + after, go });
  };
  const lightAt = (x: number, y: number, z: number) => {
    const l = new Float32Array(4);
    field.light(x, y + 0.8, z, l);
    return l;
  };
  const away = (x: number, y: number, z: number) => {
    const c = field.cam.position;
    return Math.hypot(x - c.x, y - c.y, z - c.z);
  };
  /**
   * Sounds at a place, and from further off than those are heard, in the ear nearer to it and fainter the further it
   * is.
   */
  function heard(sound: Sound, x: number, y: number, z: number, loud: number, carry = EARS) {
    const c = field.cam.position;
    const d = away(x, y, z);
    if (d < EARS) {
      s.sound(sound, x, y, z, loud);
      return;
    }
    const dx = x - c.x;
    const dz = z - c.z;
    const e = field.cam.matrixWorld.elements;
    if (d < carry) tell(sound, ((dx * e[0] + dz * e[2]) / d) * 0.7, (0.5 * loud * (carry - d)) / (carry - EARS));
  }
  /**
   * Loose ground is its own colour all the way down. What it is goes by what grows there, as every season has colours
   * of its own.
   */
  function soilAt(x: number, z: number): M.Soil {
    const w = s.world();
    if (!w) return M.EARTH;
    const cap = w.terrain.cap[Math.floor(z + w.d / 2) * w.w + Math.floor(x + w.w / 2)];
    const of = w.undergrowth?.[cap];
    return of === 'snow' ? M.snowy(cap) : of === 'sand' || of === 'desert' ? M.sandy(cap) : M.EARTH;
  }
  /** Seconds since a hole was last dug in, or since what is in it began to come up. */
  const since = (h: Hole) => (tick - h.at) * TICK;
  const free = () => {
    const m = s.me();
    return m &&
      !m.aboard &&
      !m.air &&
      !m.drive &&
      !m.seat &&
      !m.rail &&
      !m.ride &&
      !m.mount &&
      !m.glide &&
      !m.tumble &&
      !m.snow &&
      !m.perch &&
      !whirling(m)
      ? m
      : null;
  };

  // ---- What the server says
  function readClues(l: readonly number[], w: World, first: boolean) {
    stamp++;
    for (let i = 0; i < l.length; i += CLUE) {
      const id = l[i];
      const how = l[i + 1];
      const x = l[i + 2];
      const y = l[i + 3];
      const z = l[i + 4];
      let c = clues.get(id);
      // Whatever one was in, it is a sheet of paper on the ground from then on.
      if (!c || c.how !== how)
        clues.set(
          id,
          (c = {
            id,
            how,
            x,
            y,
            z,
            tx: x,
            ty: y,
            tz: z,
            yaw: how === KEPT ? 0 : l[i + 5] / 100,
            go: 0,
            s: 0,
            way: 0,
            light: lightAt(x, y, z),
            afloat: false,
            due: Math.random() * 5,
            seen: 0,
          }),
        );
      c.seen = stamp;
      c.tx = x;
      c.ty = y;
      c.tz = z;
      if (how === CRAB) {
        if (l[i + 5] && !c.go) heard(S.scuttle, x, y + 0.2, z, 0.8);
        c.go = l[i + 5];
      } else if (how === KEPT) {
        const who = v!.folk?.who ?? [];
        const n = who.findIndex((p, j) => j % WHO === 0 && p === l[i + 5]);
        c.way = l[i + 5];
        if (n >= 0) c.yaw = who[n + 8] / 100;
      } else {
        c.x = x;
        c.y = y;
        c.z = z;
      }
      const top = how === BOTTLE || how === LOOSE ? waterAt(w, x, y - 0.12, z) : null;
      c.afloat = typeof top === 'number' && Math.abs(top - y) < 0.3;
    }
    for (const [id, c] of clues) {
      if (c.seen !== stamp) {
        clues.delete(id);
        if (!first) gone(c);
      }
    }
  }
  /** One has been taken, or has come out of what it was in. */
  function gone(c: Clue) {
    if (c.how === BOTTLE) {
      heard(S.clink, c.x, c.y + 0.4, c.z, 1);
      if (away(c.x, c.y, c.z) < 60) s.burst([c.x, c.y + 0.4, c.z], [0, 1, 0], '#8fd4e6', 7, 0.6, false);
    } else if (c.how !== KEPT) heard(S.flutter, c.x, c.y + 0.4, c.z, 0.9);
  }
  function readHoles(l: readonly number[], first: boolean) {
    for (let i = 0; i < l.length; i += HOLE) {
      const [id, x, y, z, dug, at, what] = l.slice(i, i + HOLE);
      let h = holes.get(id);
      if (!h)
        holes.set(
          id,
          (h = {
            id,
            x,
            y,
            z,
            dug: 0,
            at: 0,
            what: 0,
            yaw: 0,
            light: lightAt(x, y, z),
            soil: soilAt(x, z),
            piece: 0,
            n: 0,
            flew: [],
          }),
        );
      const more = dug > h.dug;
      const up = what && !h.what;
      h.dug = dug;
      h.at = at;
      h.what = what;
      h.yaw = l[i + 7] / 100;
      if (first) continue;
      if (more) {
        h.flew.push(at);
        heard(S.bite(dug), x, y + 0.2, z, 0.5, CARRIES);
        later(0.5, () => heard(S.heap, x, y + 0.3, z, 0.6));
        if (away(x, y, z) < 70) s.burst([x, y + 0.1, z], [0, 1, 0], h.soil[0], 9, 0.7, false);
      }
      if (up) {
        const f = FINDS[what - 1];
        const ours = diggers.get(myId);
        if (ours && !ours.done && Math.hypot(ours.x - x, ours.z - z) < 0.5) {
          mine = true;
          later(what - 1 === MOLE ? 0.8 : what - 1 === MAIN ? 1.1 : LOOKS - (still() ? 0.1 : 0.55), () => {
            if (!ours.done) facing -= (ASIDE - 0.3) * side;
          });
        }
        for (const [t, sound, loud = 1] of S.HEARD[f.id]) later(t, () => heard(sound, x, y + 0.6, z, loud, LOUD));
        if (what - 1 === MAIN) {
          later(0.75, () => s.splash(x, y + 0.1, z, 1.2));
          later(RUNS - 0.6, () => heard(S.ends, x, y + 0.4, z, 0.8));
        }
        if (away(x, y, z) < 80) later(0.02, () => s.burst([x, y + 0.2, z], [0, 1, 0], h.soil[1], 22, 1, false));
      }
    }
  }
  function readHeaved(l: readonly number[], first: boolean) {
    const now = l.join();
    if (now === outs) return;
    outs = now;
    const was = out;
    out = [];
    for (let i = 0, n = 0; i < l.length; i += HEAVE, n++) {
      if (!i || l[i - HEAVE] !== l[i]) n = 0;
      const old = was.find(o => o.from === l[i] && o.n === n);
      out.push(old ?? { from: l[i], kind: l[i + 1] - 1, n, x: l[i + 2], y: l[i + 3], z: l[i + 4], down: first });
    }
  }
  /** What is in your hands now. */
  function hold(now: readonly number[] | null) {
    const was = held;
    if (now === was || (now && was && now.length === was.length && now.every((n, i) => n === was[i]))) return;
    held = now;
    easel.show(now, s.world());
    const m = s.me();
    if (now?.length) tell(S.unfold, -0.3, 0.9);
    else if (now) tell(S.ran, 0, 0.8);
    else if (was?.length && m) {
      // It is of no use once somebody has been there, unless that was you.
      const dug = [...holes.values()].some(h => h.what && Math.hypot(h.x - was[6], h.z - was[8]) < 0.5);
      if (dug && !mine) tell(S.ran, 0, 0.7);
      else tell(S.flutter, -0.3, 0.6);
    }
    mine = false;
  }

  // ---- Drawing
  const RISE: Rise = {
    t: 0,
    real: 0,
    clock: 0,
    n: 0,
    soil: M.EARTH,
    lit(on) {
      field.things.light = on ? LAMP : glow;
    },
  };
  let glow: Light = LAMP;
  function drawClue(c: Clue, d: number, now: number) {
    const t = field.things;
    const r = t.rig;
    const far = d < NEAR ? 0 : d < SOME ? 1 : 2;
    const up = c.afloat ? s.heave(c.x, c.z) : 0;
    t.light = c.light;
    r.reset().move(c.x, c.y + up, c.z);
    if (c.how === BOTTLE) M.bottle(r, now, c.afloat, c.id, far);
    else if (c.how === PINNED) M.pinned(r.ry(c.yaw), now, c.id, far);
    else if (c.how === LOOSE) M.loose(r.ry(c.yaw), now, c.id, c.afloat, far);
    else if (c.how === CRAB) {
      M.thief(r.ry(c.yaw), now, c.id, c.go, c.s, far);
    } else {
      r.ry(c.yaw).move(0.6, 0, -0.06).rz(0.2);
      M.roll(r, 0.82, 0.085);
    }
    // The sun catches it every so often, which is how it is seen from a way off.
    const u = (now * 0.4 + c.id * 0.37) % 1;
    if (u < 0.24 && now) {
      t.light = LAMP;
      r.reset().move(c.x, c.y + up, c.z);
      M.glint(
        r,
        0,
        c.how === BOTTLE ? 0.55 : c.how === CRAB ? 1.25 : c.how === KEPT ? 0.85 : 0.2,
        0,
        Math.sin((u / 0.24) * Math.PI) * clamp(0.5 + d * 0.013, 0.5, 1.5),
        u * 5,
      );
    }
  }
  function drawHole(h: Hole, d: number, now: number) {
    const t = field.things;
    const r = t.rig;
    const far = d < NEAR ? 0 : d < SOME ? 1 : 2;
    const age = since(h);
    t.light = glow = h.light;
    r.reset().move(h.x, h.y, h.z).ry(h.yaw);
    M.hole(r, h.soil, h.dug, M.whichOf(h.x, h.z), far);
    if (!still() && age < 2)
      M.clods(
        r.reset().move(h.x, h.y, h.z).ry(h.yaw),
        h.soil,
        age - (M.FLUNG - BITE / STROKE) * STROKE * TICK,
        M.whichOf(h.x, h.z),
        h.dug,
        far,
      );
    if (!still()) {
      for (const at of h.flew) {
        const t = (tick - at) * TICK;
        if (t > 0 && t < M.HANGS)
          M.dust(r.reset().move(h.x, h.y, h.z).ry(h.yaw), h.soil, t, M.whichOf(h.x, h.z), at, d);
      }
    }
    if (!h.what || age < 0) return;
    RISE.real = age;
    RISE.t = still() ? Math.max(age, 60) : age;
    RISE.clock = now;
    RISE.n = M.whichOf(h.x, h.z);
    RISE.soil = h.soil;
    rising(r.reset().move(h.x, h.y, h.z).ry(h.yaw), h.what - 1, RISE);
    t.light = h.light;
  }
  /** Everything on its way out: up in a curve and down where it will lie, growing as it comes. */
  function drawOut(o: Out, now: number) {
    const h = holes.get(o.from);
    const r = field.things.rig;
    if (!h) return;
    const u = still() ? (since(h) > OUT ? 1 : 0) : clamp((since(h) - OUT - o.n * EACH) / FLIGHT, 0, 1);
    if (!u) return;
    if (u >= 1) {
      if (!o.down) {
        o.down = true;
        heard(landed, o.x, o.y, o.z, 0.7);
      }
      find(r.reset().move(o.x, o.y, o.z), KINDS[o.kind], now);
      return;
    }
    const k = 0.35 + 0.65 * u;
    const y = lerp(h.y + 0.5, o.y + 0.95 * k, u) + 6.6 * u * (1 - u);
    r.reset()
      .move(lerp(h.x, o.x, u), y - 0.95 * k, lerp(h.z, o.z, u))
      .ry((1 - u) * 7)
      .scale(k);
    floating(r, KINDS[o.kind], now);
  }
  const SWING: M.Swing = { hold: [0, 0, 0], tip: [0, 0, 0], lean: 0, load: 0 };
  const HANDS: [[number, number, number], [number, number, number]] = [
    [0, 0, 0],
    [0, 0, 0],
  ];
  const HUNG = { yaw: 0, pitch: 0, roll: 0, hands: HANDS };
  /**
   * How the camera stands while you dig: behind you and to one side, so that the hole, the heap and you are all to be
   * seen. It is given as two in turn, as arena.ts goes by the last to tell how far this has turned.
   */
  const view = { yaw: 0, pitch: 0, roll: 0, up: 0.15, back: 2.7 };
  const given = [{ ...view }, { ...view }];
  let facing = 0;
  let tilt = 0;
  let side = 1;
  let fresh = false;
  const stood: Spot = { x: 0, y: 0, z: 0 };
  /** Somebody begins on a hole. They face it, and if they are all but in it, take a step back. */
  function begins(id: number, at: number, x: number, z: number) {
    const p = id === myId ? s.me() : null;
    const l = v!.players.find(q => q.id === id)?.p;
    const px = p?.x ?? l?.[0] ?? x;
    const pz = p?.z ?? l?.[2] ?? z;
    const d = Math.hypot(px - x, pz - z);
    const yaw = d > 0.15 ? Math.atan2(px - x, pz - z) : id === myId ? s.yaw() : (l?.[3] ?? 0);
    const by = Math.max(0, STANDS - d);
    diggers.set(id, {
      at,
      x,
      z,
      soil: soilAt(x, z),
      yaw,
      back: 0,
      dx: Math.sin(yaw) * (d > 0.15 ? by : STANDS),
      dz: Math.cos(yaw) * (d > 0.15 ? by : STANDS),
      done: false,
    });
    if (id === myId) {
      const w = s.world();
      const of = M.sideOf(M.whichOf(x, z));
      const room = (e: number) =>
        (w &&
          p &&
          cast(w, p.x, p.y + 1.7, p.z, Math.sin(yaw + ASIDE * e), 0.3, Math.cos(yaw + ASIDE * e), view.back + 0.4)
            ?.dist) ??
        9;
      side = room(of) < room(-of) - 0.3 ? -of : of;
      const to = yaw + ASIDE * side - s.yaw();
      facing = Math.atan2(Math.sin(to), Math.cos(to));
      tilt = -0.32 - (l?.[4] ?? 0);
      view.yaw = view.pitch = 0;
      fresh = true;
    }
  }
  /**
   * How far they are through a stroke, 0 to 1. For anyone who asked for less motion it is with the spade in the ground.
   */
  const through = (q: Digger) => (still() ? 0.5 : clamp((tick - q.at) / STROKE, 0, 1));
  const swinging = (q: Digger) => M.swing(through(q), M.sideOf(M.whichOf(q.x, q.z)), SWING);

  return {
    view(next, o) {
      const w = s.world();
      const first = !v;
      v = next;
      if (!w) return;
      if (first) landOf(w);
      for (const q of diggers.values()) q.done = true;
      for (let i = 0; i < v.spades.length; i += SPADE) {
        const [id, at, x, z] = v.spades.slice(i, i + SPADE);
        const q = diggers.get(id);
        if (q && q.x === x && q.z === z) {
          q.at = at;
          q.done = false;
        } else {
          begins(id, at, x, z);
        }
      }
      readClues(v.clues, w, first);
      readHoles(v.holes, first);
      readHeaved(v.heaved, first);
      if (o.patch && o.patch[0] !== patch?.[0]) soil = soilAt(o.patch[0], o.patch[2]);
      patch = o.patch ?? null;
      hold(o.sketch ?? null);
      for (const id of children.keys()) {
        if (!v.mothers.includes(id)) children.delete(id);
      }
      for (const id of v.mothers) {
        if (!children.has(id))
          children.set(id, {
            x: NaN,
            y: 0,
            z: 0,
            yaw: 0,
            go: 0,
            s: 0,
            trail: [],
            due: 1,
            after: { x: NaN, y: 0, z: 0 },
          });
      }
    },
    frame(dt, at, part) {
      time += dt;
      tick = at + part;
      easel.frame(dt);
      if (due.length) {
        const now = due.filter(d => d.at <= time);
        if (now.length) {
          due = due.filter(d => d.at > time);
          for (const d of now) d.go();
        }
      }
      const by = fresh ? 0 : still() ? 1 : 1 - Math.exp(-dt * 5);
      fresh = false;
      view.yaw += (facing - view.yaw) * by;
      view.pitch += (tilt - view.pitch) * by;
      for (const [id, q] of diggers) {
        q.back += Math.max(-dt * STEPS, Math.min(dt * STEPS, (q.done ? 0 : 1) - q.back));
        if (q.done && q.back <= 0) diggers.delete(id);
      }
      for (const [id, c] of children) {
        if (!Number.isNaN(c.after.x)) follow(c, c.after, id, dt);
      }
      for (const c of clues.values()) {
        if (c.how === CRAB) {
          // It is told of thirty times a second, and goes on smoothly in between.
          const k = 1 - Math.exp(-dt * 16);
          const dx = (c.tx - c.x) * k;
          const dz = (c.tz - c.z) * k;
          const on = Math.hypot(dx, dz);
          c.x += dx;
          c.y += (c.ty - c.y) * k;
          c.z += dz;
          c.s += on;
          const eye = field.cam.position;
          const to = c.go && on > 1e-4 ? Math.atan2(dx, dz) : Math.atan2(eye.x - c.x, eye.z - c.z);
          const turn = Math.atan2(Math.sin(to - c.yaw), Math.cos(to - c.yaw));
          if (c.go || Math.abs(turn) > 0.5) c.yaw += turn * (1 - Math.exp(-dt * (c.go ? 14 : 5)));
        }
        if ((c.due -= dt) < 0) {
          c.due = 3 + Math.random() * 4;
          if (away(c.x, c.y, c.z) < 20) {
            if (c.how === BOTTLE && c.afloat) s.sound(S.clink, c.x, c.y + 0.3, c.z, 0.4);
            else if (c.how === PINNED) s.sound(S.flutter, c.x, c.y, c.z, 0.25);
          }
        }
      }
      for (const h of holes.values()) {
        const t = since(h);
        const what = h.what - 1;
        if ((what !== MAIN && what !== WIRELESS) || t < 0 || (h.piece -= dt) > 0) continue;
        if (what === MAIN && t > 0.6 && t < RUNS - 0.8) {
          h.piece = S.SPOUT / 2;
          heard(S.spout, h.x, h.y + 1, h.z, 0.42, LOUD);
          s.splash(h.x + Math.random() - 0.5, h.y + 0.1, h.z + Math.random() - 0.5, 0.35);
        }
        if (what === WIRELESS && t > 1.1 && t < PLAYS - S.PHRASE) {
          h.piece = S.PHRASE;
          heard(S.dance(h.n++), h.x, h.y + 0.5, h.z, 0.8);
        }
      }
    },
    seat(id) {
      const q = diggers.get(id);
      if (!q || (!q.dx && !q.dz)) return null;
      const m = id === myId ? s.me() : null;
      const l = m ? null : v?.players.find(p => p.id === id)?.p;
      if (!m && !l) return null;
      const k = q.back * q.back * (3 - 2 * q.back);
      stood.x = (m ? m.x : l![0]) + q.dx * k;
      stood.y = m ? m.y : l![1];
      stood.z = (m ? m.z : l![2]) + q.dz * k;
      return stood;
    },
    hang(id) {
      const q = diggers.get(id);
      if (!q || q.done) return null;
      const w = swinging(q);
      const { hold: a, tip: e } = w;
      for (let i = 0; i < 3; i++) {
        HANDS[w.hold[0] <= 0 ? 0 : 1][i] = a[i] + (e[i] - a[i]) * 0.02 - (i === 1 ? CHEST : 0);
        HANDS[w.hold[0] <= 0 ? 1 : 0][i] = a[i] + (e[i] - a[i]) * 0.42 - (i === 1 ? CHEST : 0);
      }
      HUNG.yaw = q.yaw;
      HUNG.pitch = w.lean;
      return HUNG;
    },
    air() {
      if (diggers.get(myId)?.done !== false || !s.me()) return null;
      given.reverse();
      return Object.assign(given[0], view);
    },
    is: 'hunt',
    idle: () => diggers.get(myId)?.done === false,
    wear(id, r) {
      const q = diggers.get(id);
      if (q && !q.done) M.swung(r, swinging(q), q.soil);
      if (v?.sketched.includes(id)) M.carried(r);
    },
    draw(now, light, at) {
      if (!v) return;
      const t = field.things;
      const clock = still() ? 0 : now;
      for (const c of clues.values()) {
        const d = away(c.x, c.y, c.z);
        if (d < FAR && field.inView(c.x, c.y + 0.5, c.z, 1.4)) drawClue(c, d, clock);
      }
      for (const h of holes.values()) {
        const d = away(h.x, h.y, h.z);
        if (d < DUG && field.inView(h.x, h.y + (h.what - 1 === MAIN ? 3 : 1.6), h.z, h.what - 1 === MAIN ? 6 : 4))
          drawHole(h, d, clock || (h.what - 1 === MAIN ? 0.37 : 0));
      }
      t.light = light;
      for (const o of out) drawOut(o, clock);
      if (patch && ![...holes.values()].some(h => Math.hypot(h.x - patch![0], h.z - patch![2]) < 0.5))
        M.patch(t.rig.reset().move(patch[0], patch[1], patch[2]), soil, M.whichOf(patch[0], patch[2]));
      for (const [id, c] of children) {
        const p = at(id);
        if (p) {
          c.after.x = p.x;
          c.after.y = p.y;
          c.after.z = p.z;
        }
        if (!Number.isNaN(c.x) && away(c.x, c.y, c.z) < 60 && field.inView(c.x, c.y + 0.4, c.z, 0.8))
          M.hatchling(t.rig.reset().move(c.x, c.y, c.z).ry(c.yaw), clock, clock ? c.go : 0, c.s, id);
      }
      t.light = light;
    },
    ask() {
      const m = free();
      if (!m || !v) return null;
      if (diggers.get(myId)?.done === false) return null;
      const near = (x: number, y: number, z: number, reach: number) =>
        Math.hypot(x - m.x, z - m.z) < reach && Math.abs(y - m.y) < 1.5;
      if (!m.swim) {
        for (const h of holes.values()) {
          if (h.dug < DIGS && near(h.x, h.y, h.z, REACH)) return `${press()} to dig`;
        }
        if (patch && near(patch[0], patch[1], patch[2], REACH)) return `${press()} to dig`;
      }
      for (const c of clues.values()) {
        if (c.how !== KEPT && held?.length && near(c.x, c.y - (c.how === PINNED ? 1.4 : 0), c.z, TOUCH + 0.35))
          return `${press()} to swap your sketch for this one`;
      }
      return null;
    },
    blocks(...way) {
      const m = v && met(v.clues, ...way);
      return m && m.f;
    },
    /** Paper makes no clang. */
    soft: at =>
      [...clues.values()].some(c => c.how !== KEPT && Math.hypot(c.x - at[0], c.y - at[1], c.z - at[2]) < 0.9),
  };
  /** It goes where its mother went, a little behind, and hurries when it is left. */
  function follow(c: Child, p: Spot, id: number, dt: number) {
    const { trail } = c;
    const n = trail.length;
    if (Number.isNaN(c.x) || Math.hypot(p.x - c.x, p.z - c.z) > 14) {
      c.x = p.x + 0.9;
      c.y = p.y;
      c.z = p.z + 0.9;
      trail.length = 0;
    }
    if (!trail.length || Math.hypot(p.x - trail[n - 3], p.z - trail[n - 1]) > 0.3) trail.push(p.x, p.y, p.z);
    if (trail.length > 3 * 24) trail.splice(0, 3);
    while (trail.length > 3 && Math.hypot(trail[0] - c.x, trail[2] - c.z) < 0.35) trail.splice(0, 3);
    const gap = Math.hypot(p.x - c.x, p.z - c.z);
    const dx = trail[0] - c.x;
    const dz = trail[2] - c.z;
    const d = Math.hypot(dx, dz);
    const to = gap < 1.25 ? 0 : clamp((gap - 1.1) * 0.9, 0, 1);
    const k = 1 - Math.exp(-dt * 10);
    c.go += (to - c.go) * k;
    if (d > 0.05 && c.go > 0.02) {
      const step = Math.min(d, c.go * 7.5 * dt);
      c.x += (dx / d) * step;
      c.z += (dz / d) * step;
      c.s += step;
      c.y += (trail[1] - c.y) * Math.min(1, (step / d) * 1.5);
    }
    const want = c.go > 0.05 ? Math.atan2(-dx, -dz) : Math.atan2(c.x - p.x, c.z - p.z);
    c.yaw += Math.atan2(Math.sin(want - c.yaw), Math.cos(want - c.yaw)) * k;
    if ((c.due -= dt) < 0) {
      c.due = PEEPS * (0.6 + Math.random());
      heard(S.peep, c.x, c.y + 0.4, c.z, id === myId ? 0.35 : 0.5);
    }
  }
};
