// What the browser draws, plays and says of the animals people ride: each gliding between what the server tells, yours
// as you ride it, their legs keeping time with the ground they cover, the camera behind you, and whoever is on one
// climbing up and sitting there.
import { MeshLambertMaterial } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { angle, clamp, lerp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Hang } from '../screen/given.ts';
import { SOAKED } from '../screen/streams.ts';
import { lit } from '../../../engine/shading.ts';
import type { Sound } from '../../../engine/sounds.ts';
import { cast, groundAt, type World } from '../../../engine/world.ts';
import { under, waterAt } from '../fleet/solid.ts';
import { nearby, type Show, type Spot } from '../parts.ts';
import type { View } from '../protocol.ts';
import { nowAndThen, strideOf } from '../wildlife/bones.ts';
import { DESERT, GRASS, ROCK, SAND, SNOW, WOODS, cellAt, landOf } from '../wildlife/land.ts';
import { KINDS, SPEC, type Name } from './kinds.ts';
import { SIZE, rail, steed, type Look } from './models.ts';
import { AFLOAT, ALOFT, BALKS, GRAZES, TUCKED, UNDER, WILD } from './move.ts';
import { seated } from './rider.ts';
import * as S from './sounds.ts';
import { within } from './step.ts';
import { EACH, stopped } from './told.ts';

/** How far off they are drawn at all, in metres, and within what they are drawn in full and in part. */
const SEEN = 230;
const FULL = 24;
const PART = 62;
/** How far off their feet are heard, and what they say. */
const HEARD = 48;
const SAID = 60;
/** Where the camera is for whoever rides each: how far over their eye, and how far back. */
const CAMERA: Record<Name, readonly [up: number, back: number]> = {
  horse: [0.95, 6],
  bison: [1.05, 6.7],
  ostrich: [0.95, 5.9],
  tortoise: [1.05, 5.8],
  moose: [1.05, 6.9],
  dolphin: [1.25, 6.2],
};
/** Seconds that getting on and off takes to look at, and how high over the straight way they swing their leg. */
const MOUNTS = 0.34;
const OVER = 0.3;
/** Seconds that how to ride it stays up. */
const TAUGHT = 6;
/**
 * How far each lowers its head for whoever looks out over it with their own eyes, so that it isn't in the way of their
 * aim.
 */
const BOWS: Record<Name, number> = { horse: 0.29, bison: 0, ostrich: 0.42, tortoise: 0, moose: 0.24, dolphin: 0 };
/** Colours for the map. */
const PIN: Record<Name, string> = {
  horse: '#a5612f',
  bison: '#7a4b2c',
  ostrich: '#f0a58c',
  tortoise: '#8c9c4e',
  moose: '#5d4133',
  dolphin: '#6f8ba6',
};
/**
 * At what shares of a stride its feet are heard, at a walk, a trot and a gallop, two at once where the last says so.
 */
const BEATS: readonly (readonly number[])[] = [
  [0, 0.25, 0.5, 0.75],
  [0, 0.5],
  [0.02, 0.5],
];
const CLOSE = [0, 0.03, 0.075];

type Beast = {
  id: number;
  kind: Name;
  fur: number;
  on: number;
  rider: number;
  /** As told or worked out, and as drawn, which differs for a moment after it changes from one to the other. */ to: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
  };
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  slip: { x: number; y: number; z: number; yaw: number };
  vx: number;
  vy: number;
  vz: number;
  /** How fast it goes the way it faces, and turns. */ v: number;
  turn: number;
  /** Strides it has taken, and which gait it is in. */ strides: number;
  gait: number;
  go: number;
  fell: number;
  aloft: number;
  /** When it last took to balking or was frightened, and what of that is eased, 0 to 1. */ since: number;
  down: number;
  alert: number;
  warn: number;
  spread: number;
  tucked: number;
  looks: number;
  lean: number;
  flex: number;
  bows: number;
  clock: number;
  coat: readonly number[];
  light: Float32Array;
  lit: number;
  said: number;
  rush: number;
  dust: number;
  wet: boolean;
  /** How high the water stands where it is, while it swims. */ sea: number | null;
  far: number;
  at: Spot;
  hang: Hang | null;
};
/** Somebody on their way up into the saddle, or down from it: since when, and from how far off. */
type Swing = { t: number; x: number; y: number; z: number };

export const showSteeds: Show = stage => {
  const { field, me, myId, world, tell, sound, now } = stage;
  const all: Beast[] = [];
  const hist: { tick: number; f: number[] }[] = [];
  const poses: [Beast, number, boolean][] = [];
  const boxes = new Boxes(1500, lit(new MeshLambertMaterial()));
  const hitch = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, on: 0, has: false };
  boxes.mesh.receiveShadow = true;
  field.adopt(boxes);
  let v: View | null = null;
  let time = 0;
  let turned = 0;
  let chat = 3;
  let step = 0;
  /** Which one G would get you on, or -1. */
  let given = -1;
  /** Which is yours, since when, and where your eye last was in the saddle and out of it. */
  let ride = -1;
  let since = -99;
  let calm = 0;
  let high = 0;
  let back = 0;
  const last: Spot = { x: 0, y: 0, z: 0 };
  const foot: Spot = { x: 0, y: 0, z: 0 };
  const eye: Spot = { x: 0, y: 0, z: 0 };
  const swings = new Map<number, Swing>();
  const were = new Map<number, Spot>();
  /** Two, turn about, as the last one is compared with the next. */
  let camera = { yaw: 0, roll: 0, up: 0, back: 0 };
  let spare = { ...camera };

  // ---- How each is held just now
  let under_: World | null = null;
  let whose: Beast;
  let sin = 0;
  let cos = 1;
  const p: Look = {
    n: 0,
    look: 0,
    act: 0,
    rest: 0,
    v: 0,
    s: 0,
    off: 0,
    t: 0,
    gait: 0,
    go: 0,
    down: 0,
    lie: 0,
    alert: 0,
    warn: 0,
    spread: 0,
    turn: 0,
    lean: 0,
    climb: 0,
    wet: 0,
    coat: [],
    paint: () => SOAKED,
    load: null,
    far: 0,
    tilt: 0,
    fur: 0,
    tucked: 0,
    ridden: false,
    flex: 0,
    /** Each foot finds the ground for itself. */
    floor(x, z) {
      const b = whose;
      const k = SIZE[b.kind];
      if (b.on & (ALOFT | AFLOAT) || !under_) return 0;
      if (p.far > 1) return -z * Math.tan(b.pitch);
      const y = under(under_, b.x + (x * cos + z * sin) * k, b.z + (z * cos - x * sin) * k, b.y + 0.12, 0.6) - b.y;
      return Math.abs(y) > 1.1 ? -z * Math.tan(b.pitch) : y / k;
    },
  };
  /** Fills in `p` for one of them. */
  function pose(b: Beast): Look {
    const k = SIZE[b.kind];
    const fast = Math.abs(b.v);
    const { hip } = SPEC[b.kind];
    const t = now();
    const balks = !!(b.on & BALKS) && !b.rider;
    whose = b;
    under_ = world();
    sin = Math.sin(b.yaw);
    cos = Math.cos(b.yaw);
    p.n = b.id * 3 + 1;
    p.t = b.kind === 'dolphin' ? b.clock : t;
    p.act = b.kind === 'horse' && balks ? 4 : 0;
    p.rest = time - b.since;
    p.gait = b.gait;
    p.v = fast / k;
    p.s = b.strides * strideOf(hip / k, p.v, b.gait);
    p.go = b.go;
    p.off = b.aloft > 0.03 ? 1 : 0;
    p.tilt = b.pitch;
    p.down = Math.max(b.down, b.bows * BOWS[b.kind]);
    p.alert = b.alert;
    p.warn = b.kind === 'horse' ? 0 : b.warn;
    p.spread = b.spread;
    p.tucked = b.tucked;
    p.turn = b.looks;
    p.lean = b.lean;
    p.flex = b.flex;
    p.fur = b.fur;
    p.coat = b.coat;
    p.ridden = b.rider > 0;
    p.far = b.far;
    p.lie = 0;
    p.wet = b.wet ? 0.3 : 0;
    return p;
  }

  // ---- Where each is
  const make = (id: number, f: readonly number[], o: number): Beast => {
    const at = { x: f[o + 1], y: f[o + 2], z: f[o + 3], yaw: f[o + 4], pitch: f[o + 5] };
    return {
      id,
      kind: KINDS[f[o] >> 3],
      fur: f[o] & 7,
      on: f[o + 6],
      rider: 0,
      to: { ...at },
      ...at,
      slip: { x: 0, y: 0, z: 0, yaw: 0 },
      vx: 0,
      vy: 0,
      vz: 0,
      v: 0,
      turn: 0,
      strides: id * 0.37,
      gait: 0,
      go: 0,
      fell: 0,
      aloft: 0,
      since: -99,
      down: 0,
      alert: 0,
      warn: 0,
      spread: 0,
      tucked: 0,
      looks: 0,
      lean: 0,
      flex: 0,
      bows: 0,
      clock: id,
      coat: [],
      light: new Float32Array([0.5, 0.5, 0.5, 1]),
      lit: -9,
      said: 0,
      rush: 0,
      dust: 0,
      wet: false,
      sea: null,
      far: 2,
      at: { x: 0, y: 0, z: 0 },
      hang: null,
    };
  };
  /** Where everyone else's are: between the two views either side of the moment drawn. */
  function follow(tick: number) {
    while (hist.length > 2 && hist[1].tick <= tick) hist.shift();
    const a = hist[0];
    const c = hist[1] ?? a;
    if (!a) return;
    const k = c === a ? 0 : clamp((tick - a.tick) / (c.tick - a.tick || 1), 0, 1);
    const f = a.f;
    const g = c.f.length === f.length ? c.f : f;
    let n = 0;
    hitch.has = false;
    for (let o = 0; o < f.length; o += EACH) {
      const kind = f[o] >> 3;
      if (kind >= KINDS.length) {
        hitch.x = f[o + 1];
        hitch.y = f[o + 2];
        hitch.z = f[o + 3];
        hitch.yaw = f[o + 4];
        hitch.has = true;
        continue;
      }
      if (!all[n] || all[n].kind !== KINDS[kind] || all[n].fur !== (f[o] & 7)) all[n] = make(n, f, o);
      const b = all[n];
      const q = b.to;
      const near =
        Math.abs(g[o + 1] - f[o + 1]) + Math.abs(g[o + 2] - f[o + 2]) + Math.abs(g[o + 3] - f[o + 3]) < 5 ? k : 0;
      q.x = lerp(f[o + 1], g[o + 1], near);
      q.y = lerp(f[o + 2], g[o + 2], near);
      q.z = lerp(f[o + 3], g[o + 3], near);
      q.yaw = f[o + 4] + angle(g[o + 4] - f[o + 4]) * near;
      q.pitch = lerp(f[o + 5], g[o + 5], near);
      if (n !== ride) heed(b, f[o + 6]);
      if (b.rider !== f[o + 7] && n !== ride && f[o + 7] !== myId) boards(b, f[o + 7]);
      n++;
    }
    all.length = n;
  }
  /** What it has just taken it into its head to do. */
  function heed(b: Beast, on: number) {
    const now = on & ~b.on;
    b.on = on;
    if (now & (BALKS | WILD)) {
      b.since = time;
      speak(b, now & WILD ? S.VOICE[b.kind].fright : S.VOICE[b.kind].no, 1.2, true);
    }
  }
  /** Somebody has got on, or off. */
  function boards(b: Beast, id: number) {
    if (id && time > 1) {
      const from = id === myId ? foot : were.get(id);
      if (from && Math.hypot(from.x - b.to.x, from.z - b.to.z) < 5)
        swings.set(id, { t: time, x: from.x - b.to.x, y: from.y - b.to.y, z: from.z - b.to.z });
      if (b.kind !== 'dolphin') sound(S.creak, b.to.x, b.to.y + 1.4, b.to.z, 0.7);
      b.said = 0;
      speak(b, S.VOICE[b.kind].on, 0.8);
    }
    b.rider = id;
  }
  const speak = (b: Beast, s: Sound, loud: number, now = false) => {
    const c = field.cam.position;
    if ((!now && time - b.said < 0.8) || Math.hypot(b.x - c.x, b.z - c.z) > SAID) return;
    b.said = time;
    sound(s, b.x, b.y + SPEC[b.kind].high * 0.85, b.z, loud, { follow: () => b });
  };
  /** Yours goes by your own controls, a tick ahead of the server's word, and what the word changes is eased in. */
  function ahead(b: Beast, dt: number, part: number) {
    const q = me()!.mount!;
    const late = (1 - part) * TICK;
    const k = 1 - Math.exp(-dt * 18);
    const at = b.to;
    const x = q.x - q.vx * late;
    const y = q.y - q.vy * late;
    const z = q.z - q.vz * late;
    const yaw = q.yaw - q.turn * late;
    if (Math.hypot(x - mine.x, y - mine.y, z - mine.z) > 4) Object.assign(mine, { x, y, z, yaw });
    mine.x += q.vx * dt;
    mine.y += q.vy * dt;
    mine.z += q.vz * dt;
    mine.yaw += q.turn * dt;
    mine.x += (x - mine.x) * k;
    mine.y += (y - mine.y) * k;
    mine.z += (z - mine.z) * k;
    mine.yaw = angle(mine.yaw + angle(yaw - mine.yaw) * k);
    at.x = mine.x;
    at.y = mine.y;
    at.z = mine.z;
    at.yaw = mine.yaw;
    at.pitch = q.pitch;
    heed(b, q.on & 255);
  }
  const mine = { x: 0, y: -999, z: 0, yaw: 0 };
  /**
   * From being told of it to riding it, or back, it is a few hundredths of a second further on or behind: that is let
   * out slowly.
   */
  function handed(b: Beast) {
    const { slip: s, to } = b;
    s.x = b.x - to.x;
    s.y = b.y - to.y;
    s.z = b.z - to.z;
    s.yaw = angle(b.yaw - to.yaw);
    if (Math.hypot(s.x, s.y, s.z) > 4) s.x = s.y = s.z = s.yaw = 0;
  }

  // ---- How it goes
  /** What is under its feet. */
  function treads(w: World, b: Beast): S.Under {
    if (b.wet) return 'water';
    if (b.y - groundAt(w, b.x, b.z) > 0.25 && Math.abs(b.pitch) < 0.2) return 'boards';
    const l = landOf(w);
    const c = cellAt(l, b.x, b.z);
    const of = c < 0 ? 0 : l.of[c];
    return of === GRASS
      ? 'turf'
      : of === WOODS
        ? 'earth'
        : of === ROCK
          ? 'rock'
          : of === SNOW
            ? 'snow'
            : of === SAND
              ? 'sand'
              : of === DESERT
                ? 'earth'
                : 'rock';
  }
  function move(b: Beast, dt: number) {
    const s = SPEC[b.kind];
    const { to, slip } = b;
    const w = world();
    const k = 1 - Math.exp(-dt * 12);
    const out = Math.exp(-dt * 9);
    const c = field.cam.position;
    const ease = (rate: number) => 1 - Math.exp(-dt * rate);
    const quiet = still();
    slip.x *= out;
    slip.y *= out;
    slip.z *= out;
    slip.yaw *= out;
    const x = to.x + slip.x;
    const y = to.y + slip.y;
    const z = to.z + slip.z;
    const yaw = to.yaw + slip.yaw;
    const gone = Math.hypot(x - b.x, z - b.z) > 5;
    if (dt > 0 && !gone) {
      b.vx += ((x - b.x) / dt - b.vx) * k;
      b.vy += ((y - b.y) / dt - b.vy) * k;
      b.vz += ((z - b.z) / dt - b.vz) * k;
      b.turn += (angle(yaw - b.yaw) / dt - b.turn) * k;
    }
    const went = gone ? 0 : -((x - b.x) * Math.sin(yaw) + (z - b.z) * Math.cos(yaw));
    const round = gone ? 0 : Math.abs(angle(yaw - b.yaw));
    b.x = x;
    b.y = y;
    b.z = z;
    b.yaw = yaw;
    b.pitch += (to.pitch - b.pitch) * ease(30);
    b.v = -(b.vx * Math.sin(yaw) + b.vz * Math.cos(yaw));
    const fast = Math.abs(b.v);
    const d = Math.hypot(x - c.x, y - c.y, z - c.z);
    const aloft = !!(b.on & ALOFT);
    const wild = !!(b.on & WILD);
    const swims = !!(b.on & AFLOAT) && b.kind !== 'dolphin';
    b.gait = swims
      ? 1
      : b.gait === 2
        ? fast < s.gallop * 0.85
          ? 1
          : 2
        : fast > s.gallop
          ? 2
          : b.gait === 1
            ? fast < s.trot * 0.82
              ? 0
              : 1
            : fast > s.trot
              ? 1
              : 0;
    // Feet that step as far as it goes, and round as it turns.
    const before = b.strides;
    if (!aloft)
      b.strides +=
        ((went + (went < 0 ? -1 : 1) * round * s.long * 0.45) * (swims ? 0.6 : 1)) /
        (strideOf(s.hip / SIZE[b.kind], fast / SIZE[b.kind], b.gait) * SIZE[b.kind]);
    b.go += (clamp((fast + Math.abs(b.turn) * 0.5) / 0.5, 0, 1) - b.go) * ease(12);
    b.aloft = aloft ? b.aloft + dt : 0;
    const balks = !!(b.on & BALKS);
    const t = now();
    const rests = !b.rider && b.go < 0.1;
    const eats = rests && !!(b.on & GRAZES) && !balks && nowAndThen(pose(b), 6.7, 1.8, 1) <= 0;
    b.down += ((eats ? 1 : 0) - b.down) * ease(3);
    b.tucked += ((b.on & TUCKED ? 1 : 0) - b.tucked) * ease(b.kind === 'tortoise' ? 9 : 7);
    b.alert += ((wild ? 1 : balks ? 0.8 : 0) - b.alert) * ease(7);
    b.warn += ((balks || (wild && !b.rider && time - b.since < 0.5) ? 1 : 0) - b.warn) * ease(6);
    b.spread += ((wild || aloft || balks ? 1 : b.gait > 1 ? 0.28 * b.go : 0) - b.spread) * ease(9);
    // With nobody on, it keeps an eye on whoever is near by. Otherwise it looks where it is going.
    let look = clamp(b.turn * 0.4, -0.7, 0.7);
    if (rests && b.down < 0.4) {
      const n = nearest(b);
      look = n ?? Math.sin(t * 0.6 + b.id * 2.3) * 0.5;
    } else if (balks && b.rider) look = Math.sin(time * 16) * 0.35;
    b.looks += (look - b.looks) * ease(4);
    b.lean += (clamp(b.turn * fast * (b.kind === 'dolphin' ? 0.02 : 0.011), -0.26, 0.26) - b.lean) * ease(7);
    if (b.kind === 'dolphin') {
      b.clock += quiet ? 0 : dt * (0.35 + fast * 0.13);
      b.flex += ((aloft ? clamp(b.vy * 0.2, -1.5, 1.5) : clamp(b.vy * -0.12, -0.8, 0.8)) - b.flex) * ease(8);
    }
    b.bows += ((b.id === ride && !outside() ? 1 : 0) - b.bows) * ease(8);
    b.far = d < FULL ? 0 : d < PART ? 1 : 2;
    if (!w || d > SEEN) return;
    if (time - b.lit > 0.22 && (b.id + turned) % 3 === 0) {
      b.lit = time;
      field.light(x, y + Math.max(0.4, s.high * 0.55), z, b.light);
    }
    const sea = waterAt(w, x, z, me()?.tide, true);
    const wet = !!sea && !aloft && sea.y > y + (b.kind === 'dolphin' ? -0.15 : 0.12);
    if (wet !== b.wet) {
      b.wet = wet;
      if (d < 90 && sea && (fast > 2 || Math.abs(b.vy) > 2)) {
        const strong = clamp(0.3 + Math.abs(b.vy) * 0.06 + fast * 0.025, 0.3, 1.1);
        stage.splash(x, sea.y, z, strong);
      }
    }
    b.sea = sea && (swims || b.kind === 'dolphin') && !aloft && !(b.on & UNDER) ? sea.y : null;
    noises(w, b, d, dt, before, fast, aloft, sea?.y ?? null);
  }
  /** Their feet, what those throw up, water going by, and coming down after a jump. */
  function noises(
    w: World,
    b: Beast,
    d: number,
    dt: number,
    before: number,
    fast: number,
    aloft: boolean,
    sea: number | null,
  ) {
    const own = b.id === ride;
    if (aloft) b.fell = Math.min(b.fell, b.vy);
    else if (b.fell < -2.5) {
      if (d < HEARD && b.kind !== 'dolphin') {
        const on = treads(w, b);
        const hard = clamp(-b.fell / 12, 0.1, 1);
        sound(S.lands(b.kind, on, hard), b.x, b.y, b.z, 0.9);
        if (!still() && on !== 'water') kicks(w, b, 8, 1.4);
      }
      b.fell = 0;
    } else {
      b.fell = 0;
    }
    const swims = b.on & AFLOAT || b.kind === 'dolphin';
    if (swims && (b.rush -= dt) <= 0 && d < HEARD && !aloft && fast > 1.5) {
      b.rush = S.PIECE / 2;
      const f = clamp(fast / 14, 0, 1);
      if (own) tell(S.rush(f), 0, 0.45);
      else sound(S.rush(f), b.x, b.y, b.z, 0.7, { follow: () => b });
    }
    if (swims) {
      if (sea !== null && !still() && !aloft && fast > 3 && d < 80 && !(b.on & UNDER) && time - b.dust > 0.16) {
        b.dust = time;
        stage.splash(b.x - Math.sin(b.yaw) * 0.7, sea, b.z - Math.cos(b.yaw) * 0.7, clamp(fast * 0.022, 0.1, 0.34));
      }
      return;
    }
    if (aloft || d > HEARD || b.go < 0.3) return;
    const beats = BEATS[b.gait];
    const turns = Math.floor(before);
    const u = before - turns;
    const n = b.strides - turns;
    for (let i = 0; i < beats.length * 2; i++) {
      const at = beats[i % beats.length] + (i >= beats.length ? 1 : 0);
      if (b.strides > before ? !(at > u && at <= n) : !(at <= u && at > n)) continue;
      const on = treads(w, b);
      const loud = [0.32, 0.55, 0.85][b.gait] * (0.75 + 0.25 * clamp(fast / 9, 0, 1));
      if (own) tell(S.hoof(b.kind, on, loud * 0.8, CLOSE[b.gait]), i & 1 ? 0.06 : -0.06, 0.62);
      else sound(S.hoof(b.kind, on, loud, CLOSE[b.gait]), b.x, b.y, b.z, 1);
      if (on === 'water') {
        if (sea !== null && fast > 2)
          stage.splash(b.x - Math.sin(b.yaw) * 0.6, sea, b.z - Math.cos(b.yaw) * 0.6, 0.16 + fast * 0.016);
      } else if (b.gait > 1 && !still() && d < 60)
        kicks(w, b, on === 'sand' || on === 'earth' || on === 'snow' ? 5 : 3, 0.9);
      break;
    }
  }
  /** Clods of what it runs on, thrown up behind it. */
  function kicks(w: World, b: Beast, n: number, wide: number) {
    const x = b.x + Math.sin(b.yaw) * SPEC[b.kind].long * 0.6;
    const z = b.z + Math.cos(b.yaw) * SPEC[b.kind].long * 0.6;
    const c = w.terrain.cap[Math.floor(z + w.d / 2) * w.w + Math.floor(x + w.w / 2)];
    if (c) stage.burst([x, b.y + 0.08, z], [Math.sin(b.yaw) * 0.5, 1, Math.cos(b.yaw) * 0.5], c, n, wide, false);
  }
  /** Which way its head turns to whoever is close by, if anyone is. */
  function nearest(b: Beast): number | null {
    let best = 9;
    let to: number | null = null;
    for (const at of were.values()) {
      const d = Math.hypot(at.x - b.x, at.z - b.z);
      if (d < best && Math.abs(at.y - b.y) < 4) {
        best = d;
        to = clamp(angle(Math.atan2(b.x - at.x, b.z - at.z) - b.yaw), -1.1, 1.1);
      }
    }
    return to;
  }

  /** Water thrown up either side of whatever swims by, and what it leaves behind it. */
  function foam(b: Beast, d: number) {
    const f = clamp((Math.abs(b.v) - 1.5) / 11, 0, 1);
    const { wide, long } = SPEC[b.kind];
    if (b.sea === null || !f || d > PART * 1.5) return;
    const r = boxes.rig.reset().move(b.x, b.sea, b.z).ry(b.yaw);
    const n = d < FULL ? 8 : 4;
    const way = b.v < 0 ? -1 : 1;
    const t = still() ? 0.3 : time;
    boxes.light = b.light;
    for (let i = 0; i < n; i++) {
      for (const e of [-1, 1]) {
        const a = (t * 2.3 + i / n + (e > 0 ? 0.06 : 0)) % 1;
        const q = (0.17 - a * 0.1) * (0.6 + f * 0.8);
        r.box(
          q,
          q,
          q * 1.4,
          i & 1 ? '#ffffff' : '#cdf3fb',
          e * (wide * 0.85 + a * (0.45 + f * 0.8)),
          a * (1 - a) * (0.7 + f * 1.9) * (0.7 + ((i * 7) % 5) * 0.12),
          way * (-long * 0.62 + a * (1.2 + f * 2)) + (i % 3) * 0.15,
        );
      }
    }
    // Two lines of it that spread and thin out.
    for (let i = 0; i < n; i++) {
      for (const e of [-1, 1]) {
        const a = (t * 0.9 + (i + (e > 0 ? 0.5 : 0)) / n) % 1;
        const q = (0.42 - a * 0.36) * (0.5 + f * 0.5);
        r.box(
          q,
          0.03,
          q * 1.3,
          i & 1 ? '#e6fbff' : '#ffffff',
          e * (wide * 0.5 + a * (0.8 + f)) + Math.sin(i * 2.7) * 0.12,
          0.015,
          way * (long * 0.7 + a * (1.4 + f * 5)),
        );
      }
    }
  }

  // ---- In the saddle
  /** Whether they see themselves, by where the camera was last. */
  const outside = () => {
    const c = field.cam.position;
    return Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z) > 0.75;
  };
  /** Brings `at` back toward where they set off, `from` where that was measured. False once they are there. */
  function swung(id: number, at: Spot, from: Spot): boolean {
    const s = swings.get(id);
    const u = !s || still() ? 1 : (time - s.t) / MOUNTS;
    if (!s || u >= 1) {
      swings.delete(id);
      return false;
    }
    const k = 1 - u * u * (3 - 2 * u);
    at.x += (from.x + s.x - at.x) * k;
    at.y += (from.y + s.y - at.y) * k + (id < 0 ? 0 : Math.sin(u * Math.PI) * OVER);
    at.z += (from.z + s.z - at.z) * k;
    return true;
  }
  function saddle(b: Beast) {
    const look = b.rider === myId ? field.cam.rotation.y : (v?.players.find(q => q.id === b.rider)?.p?.[3] ?? b.yaw);
    b.hang = seated(b.kind, b, pose(b), look, b.at);
    swung(b.rider, b.at, b);
  }
  const rides = () => {
    const m = me();
    return m?.mount ? (all[m.mount.id] ?? null) : null;
  };
  /** The one they would get on now, by the server's word, as it knows of everything else that G could be for. */
  const offered = () => {
    const m = me();
    return m && !m.mount && within(m, m.herd) >= 0 ? (all[given] ?? null) : null;
  };

  return {
    is: 'steed',
    view(next, own) {
      v = next;
      given = own.steed ?? -1;
      if (!hist.length || next.tick > hist[hist.length - 1].tick) hist.push({ tick: next.tick, f: next.steeds });
      if (hist.length > 40) hist.shift();
      for (let i = 0; i < all.length; i++) {
        if (next.steedCoats[i]) all[i].coat = next.steedCoats[i];
      }
      were.clear();
      for (const q of next.players) {
        if (q.p) were.set(q.id, { x: q.p[0], y: q.p[1], z: q.p[2] });
      }
    },
    frame(dt, tick, part) {
      time += dt;
      step = dt;
      turned++;
      const m = me();
      if (!v || !hist.length) return;
      const on = m?.mount && v.phase !== 'over' ? m.mount.id : -1;
      const had = ride;
      ride = on;
      follow(tick);
      if (on !== had) {
        const was = all[had];
        const is = all[on];
        if (is) {
          mine.y = -999;
          ahead(is, 0, part);
          handed(is);
          if (is.rider !== myId) {
            is.rider = 0;
            boards(is, myId);
          }
          since = time;
          calm = is.y;
        } else if (was) {
          handed(was);
          was.rider = 0;
          if (m) swings.set(-1, { t: time, x: last.x - m.x, y: last.y - m.y, z: last.z - m.z });
        }
      }
      if (all[on]) ahead(all[on], dt, part);
      if (m && !m.mount) {
        const late = (1 - part) * TICK;
        foot.x = m.x - m.vx * late;
        foot.y = m.y - m.vy * late;
        foot.z = m.z - m.vz * late;
      }
      for (const b of all) {
        move(b, dt);
        if (b.rider) saddle(b);
      }
      const b = all[on];
      if (b) {
        calm += clamp(b.y - calm, -60 * dt, 60 * dt) * (1 - Math.exp(-dt * 9));
        calm = clamp(calm, b.y - 0.45, b.y + 0.45);
        last.x = b.at.x;
        last.y = b.at.y;
        last.z = b.at.z;
      }
      // One of those near by has something to say for itself.
      if ((chat -= dt) < 0 && all.length) {
        chat = 3 + Math.random() * 5;
        const q = all[Math.floor(Math.random() * all.length)];
        const { idle } = S.VOICE[q.kind];
        if (!(q.on & (WILD | UNDER)))
          speak(q, idle[Math.floor(Math.random() * idle.length)], q.id === ride ? 0.4 : 0.6);
      }
    },
    seat(id) {
      if (id !== myId) {
        for (const b of all) {
          if (b.rider === id && b.id !== ride) return b.at;
        }
        return null;
      }
      const b = all[ride];
      const m = me();
      if (!b) {
        // Down beside it, on their way from the saddle.
        eye.x = foot.x;
        eye.y = foot.y;
        eye.z = foot.z;
        if (m && !m.drive && !m.seat && !m.rail && swung(-1, eye, foot)) return eye;
        swings.delete(-1);
        return null;
      }
      if (outside()) {
        eye.x = b.at.x;
        eye.y = b.at.y;
        eye.z = b.at.z;
        return seen(b.at);
      }
      // Out of their own eyes the saddle rocks them only a little, and what it goes over jolts them less than it does
      // its feet.
      const q = pose(b);
      const go = q.go;
      const tilt = q.tilt;
      const k = still() ? 0 : 0.3;
      q.go *= k;
      q.tilt *= 0.4;
      seated(b.kind, b, q, b.yaw, inside);
      q.go = go;
      q.tilt = tilt;
      inside.y += calm - b.y;
      swung(myId, inside, b);
      return seen(inside);
    },
    hang(id) {
      const b = id === myId ? all[ride] : all.find(b => b.rider === id && b.id !== ride);
      return b?.hang ?? null;
    },
    air() {
      const b = all[ride];
      const w = world();
      if (!b || !w) return null;
      const [up, far] = CAMERA[b.kind];
      const { x, z } = b.at;
      const y = b.at.y + 1.65;
      const roof = cast(w, x, y, z, 0, 1, 0, up + 0.4);
      const over = roof ? Math.max(0, roof.dist - 0.4) : up;
      const look = field.cam.rotation.y;
      const tip = field.cam.rotation.x;
      const flat = Math.cos(tip);
      const wants = far + clamp(Math.abs(b.v) * 0.09, 0, 1.2);
      high = since === time ? over : high + (over - high) * (1 - Math.exp(-step * (over < high ? 12 : 3)));
      // Drawn in by whatever gets between them, and only slowly out again, so that it doesn't jump about among trees.
      const hit = cast(w, x, y + high, z, Math.sin(look) * flat, -Math.sin(tip), Math.cos(look) * flat, wants + 0.4);
      const room = hit ? Math.max(0.6, hit.dist - 0.4) : wants;
      back = since === time ? room : back + (room - back) * (1 - Math.exp(-step * (room < back ? 16 : 2)));
      [camera, spare] = [spare, camera];
      // It goes along over the rough, and lets the rider bob.
      camera.yaw = 0;
      camera.roll = still() ? 0 : -b.lean * 0.35;
      camera.up = Math.max(0, high + calm + SPEC[b.kind].seat[1] - 0.68 - b.at.y);
      camera.back = back;
      return camera;
    },
    draw(_, __) {
      boxes.begin();
      const c = field.cam.position;
      const zoom = Math.tan((field.cam.fov * Math.PI) / 360) / 0.754;
      const w = world();
      const r = boxes.rig;
      if (v && w) {
        for (const b of all) {
          const d = Math.hypot(b.x - c.x, b.y - c.y, b.z - c.z) * zoom;
          const s = SPEC[b.kind];
          if (d > SEEN || !field.inView(b.x, b.y + s.high / 2, b.z, s.long * 1.5 + 0.6)) continue;
          boxes.light = b.light;
          b.far = d < FULL ? 0 : d < PART ? 1 : 2;
          steed(r.reset().move(b.x, b.y, b.z).ry(b.yaw), b.kind, pose(b));
          foam(b, d);
          if (d > PART || b.kind === 'dolphin' || b.on & AFLOAT) continue;
          const y = b.on & ALOFT ? under(w, b.x, b.z, b.y, 0) : b.y;
          const small = 1 - clamp((b.y - y) / 5, 0, 0.7);
          field.shades.rig
            .reset()
            .move(b.x, y + 0.02, b.z)
            .ry(b.yaw)
            .rx(b.on & ALOFT ? 0 : b.pitch)
            .box(s.wide * 2.2 * small, 0.004, s.long * 1.75 * small, '#000');
        }
      }
      if (hitch.has) {
        const d = Math.hypot(hitch.x - c.x, hitch.y - c.y, hitch.z - c.z) * zoom;
        if (d < 140 && field.inView(hitch.x, hitch.y + 0.6, hitch.z, 2.6)) {
          field.light(hitch.x, hitch.y + 1.2, hitch.z, POST);
          boxes.light = POST;
          rail(r.reset().move(hitch.x, hitch.y, hitch.z).ry(hitch.yaw), d < FULL ? 0 : d < PART ? 1 : 2);
        }
      }
      boxes.end();
    },
    ask() {
      const m = me();
      if (!m || v?.phase !== 'play') return null;
      const b = rides();
      if (!b) {
        const s = offered();
        if (!s) return null;
        return s.on & (BALKS | WILD) || time - s.since < 2
          ? `The ${SPEC[s.kind].name} won’t have you just now`
          : `${forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' })} to ride the ${SPEC[s.kind].name}`;
      }
      if (time - since > TAUGHT) return null;
      const jump = forDevice({ keys: 'Space', pad: 'A', touch: 'Jump' });
      const leap = forDevice({ keys: 'Space to jump', pad: 'A to jump', touch: '' });
      return [
        ...{
          horse: ['It takes low fences by itself', leap],
          bison: ['Give it room to stop'],
          ostrich: [`Hold ${jump} to come down slowly`],
          tortoise: ['Its shell stops water'],
          moose: ['It swims as fast as it runs'],
          dolphin: [`${jump} to leap`, `${forDevice({ keys: 'C', pad: 'B', touch: 'Crouch' })} to dive`],
        }[b.kind],
        `${forDevice({ keys: 'G', pad: 'Left', touch: 'Take' })} to get off`,
      ]
        .filter(Boolean)
        .join(' · ');
    },
    /** Only those nobody is on. */
    pins() {
      const m = me();
      return !m || m.aboard
        ? []
        : nearby(
            all.filter(b => !b.rider && b.id !== ride),
            m,
            100,
            b => SPEC[b.kind].name,
            b => PIN[b.kind],
          );
    },
    blocks(...way) {
      poses.length = 0;
      for (const b of all) poses.push([b, KINDS.indexOf(b.kind), b.rider > 0]);
      if (hitch.has) poses.push([hitch as unknown as Beast, KINDS.length, false]);
      return stopped(poses, ...way);
    },
  };
  function seen(at: Spot) {
    eye.x = at.x;
    eye.y = at.y + 1.65;
    eye.z = at.z;
    return at;
  }
};
const POST = new Float32Array([0.5, 0.5, 0.5, 1]);
const inside: Spot = { x: 0, y: 0, z: 0 };
