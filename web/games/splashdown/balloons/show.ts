// What the browser draws, plays and says of the balloons: each gliding between what the server tells, yours as you fly
// it, the light in its cloth and the holes, its shadow going over the land, how it sounds, and whatever shows the wind.
import { SOAKED } from '../screen/streams.ts';
import { MeshLambertMaterial, type MeshBasicMaterial } from 'three';
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { angle, clamp, lerp } from '../../../kit/math.ts';
import { Boxes } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { contact, lit, seen } from '../../../engine/shading.ts';
import { groundAt } from '../../../engine/world.ts';
import type { Show, Spot } from '../parts.ts';
import type { View } from '../protocol.ts';
import { today, type Hour } from '../skies/today.ts';
import { basket, burner, guest, streamer, tethers, toy } from './basket.ts';
import { FAR, bags, cloth, type Bag } from './cloth.ts';
import { DESIGNS, GUESTS, fatOf } from './designs.ts';
import { CLOTHS } from './looks.ts';
import { newFoot, newWind, twisterOf, windAt } from '../tempest/wind.ts';
import { BASKET, MIDDLE, NEAR, SEATS } from './shape.ts';
import { PIECE, aloft, bump, burner as roar, creak, leak, letGo, sigh, tear, vent, whoomp } from './sounds.ts';
import { besideOf, free, levelWith } from './step.ts';
import { BURN, DOWN, EACH, EACH_ONE, TIED, VENT, WHO, met, type Fat, type Stands } from './told.ts';
import { blowAt } from './wind.ts';

/** How far off its burner is heard, and its wicker, in metres. */
const ROARS = 170;
const CREAKS = 16;
/** Within how far everything about its basket is drawn, most of it, and any of it. */
const FULL = 26;
const PART = 80;
const SEEN = 460;
/** Seconds that how to fly it stays up. */
const TAUGHT = 9;
/** Seconds between two of the little balloons let go to show the wind, how fast they rise, and how high they go. */
const LETS = 11;
const RISES = 2.4;
const POPS = 96;
/** How long the line under it is, with a ribbon every so often, in metres, which shows how it blows lower down. */
const LINE = 15;
const RIBBON = 3;
/** How much of the little flame that is always lit shows in the cloth, by the hour, and how much of the burner's. */
const GLOWS: Record<Hour, readonly [number, number]> = {
  night: [0.42, 1],
  dusk: [0.3, 0.9],
  dawn: [0.08, 0.5],
  golden: [0.06, 0.45],
  day: [0, 0.32],
};
/** Shadow: how many spots of it there are each way, and how far apart. */
const SPOTS = 3;
const SPREAD = 1.7;
type Aboard = { id: number; r: number; d: number; at: Spot & { vx: number; vz: number } };
type Ship = Stands & {
  n: number;
  design: number;
  heat: number;
  gas: number;
  on: number;
  holes: number;
  flat: number;
  guest: number;
  who: Aboard[];
  vx: number;
  vy: number;
  vz: number;
  /** Its own light, and when that was last looked up. */ light: Float32Array;
  lit: number;
  /** How much of its flame shows in the cloth. */ glow: number;
  bag: readonly [Bag, Bag];
  /** The paint on it, as it was last put there. */ torn: readonly number[] | null;
  /** When the next piece of each noise is due. */ hum: number;
  hiss: number;
  creak: number;
  fell: number;
  lean: number;
  /** How small whoever odd is in it has made itself for whoever got in. */ low: number;
  /** When the next little balloon goes. */ next: number;
};
type Toy = Spot & { c: string; born: number };

export const showBalloons: Show = stage => {
  const { field, me, myId, world, tell, sound, say, signal } = stage;
  const ships: Ship[] = [];
  const hist: { tick: number; f: number[] }[] = [];
  const toys: Toy[] = [];
  const ways: (readonly [Stands, Fat | null])[] = [];
  const solid = new Boxes(1500, lit(new MeshLambertMaterial()));
  const dark = new Boxes(90, shadow());
  const mat = cloth();
  const wind = { x: 0, z: 0 };
  const foot = newFoot();
  const gust = newWind();
  solid.mesh.receiveShadow = true;
  let v: View | null = null;
  let time = 0;
  let added = false;
  let was = -1;
  let since = -9;
  let hush = 0;
  let warned = 0;
  function shadow() {
    const m = contact() as MeshBasicMaterial;
    m.opacity = 0.2;
    return m;
  }
  signal.addEventListener('abort', () => {
    for (const s of ships) {
      for (const b of s.bag) b.dispose();
    }
    solid.dispose();
    dark.dispose();
    mat.dispose();
  });

  const make = (n: number, f: readonly number[], o: number): Ship => ({
    n,
    design: f[o],
    x: f[o + 1],
    y: f[o + 2],
    z: f[o + 3],
    yaw: f[o + 4],
    ax: f[o + 5],
    az: f[o + 6],
    heat: f[o + 7],
    gas: f[o + 8],
    on: f[o + 9],
    holes: f[o + 10],
    flat: f[o + 11],
    guest: f[o + 12],
    who: Array.from({ length: SEATS }, () => ({ id: 0, r: 0, d: 0, at: { x: 0, y: 0, z: 0, vx: 0, vz: 0 } })),
    vx: 0,
    vy: 0,
    vz: 0,
    light: new Float32Array([0, 0, 0, 1]),
    lit: -9,
    glow: 0,
    bag: bags(DESIGNS[f[o]], fatOf(f[o]), mat, field.things.mesh.parent!),
    torn: null,
    hum: 0,
    hiss: 0,
    creak: 1,
    fell: 0,
    lean: 0,
    low: 0,
    next: 2 + n * 3.3,
  });
  /** The one you are in, by your own controls. */
  const mine = () => {
    const r = me()?.rail;
    return r?.on === 'balloon' ? r : null;
  };
  /** Where everything is between the two views either side of the moment drawn. */
  function follow(tick: number, dt: number) {
    while (hist.length > 2 && hist[1].tick <= tick) hist.shift();
    const a = hist[0];
    const b = hist[1] ?? a;
    const k = b === a ? 0 : clamp((tick - a.tick) / (b.tick - a.tick || 1), 0, 1);
    const own = mine();
    for (let o = 0, n = 0; o < a.f.length; o += EACH, n++) {
      if (ships[n] && ships[n].design !== a.f[o]) {
        for (const q of ships[n].bag) q.dispose();
        delete ships[n];
      }
      const f = a.f;
      const g = b.f;
      const s = (ships[n] ??= make(n, f, o));
      const on = s.on;
      const by = (i: number) => lerp(f[o + i], g[o + i], k);
      const { x, y, z } = s;
      if (own?.n !== n) {
        s.x = by(1);
        s.y = by(2);
        s.z = by(3);
        s.yaw = f[o + 4] + angle(g[o + 4] - f[o + 4]) * k;
        s.ax = by(5);
        s.az = by(6);
        s.heat = by(7);
        s.gas = by(8);
        s.on = f[o + 9];
      }
      s.holes = f[o + 10];
      if (!s.flat && f[o + 11] > 0 && time > 1 && how(s) < 60) sound(sigh, s.x, s.y + 4, s.z, 0.9);
      s.flat = by(11);
      s.guest = f[o + 12];
      for (let i = 0; i < SEATS; i++) {
        const q = s.who[i];
        const p = o + WHO + i * EACH_ONE;
        const id = f[p];
        const to = id && g[p] === id ? k : 0;
        if (q.id !== id) {
          q.id = id;
          q.r = f[p + 1];
          q.d = f[p + 2];
        }
        const r = lerp(f[p + 1], g[p + 1], to);
        const d = lerp(f[p + 2], g[p + 2], to);
        if (dt > 0) {
          q.at.vx = (r - q.r) / dt;
          q.at.vz = (d - q.d) / dt;
        }
        q.r = r;
        q.d = d;
      }
      if (own?.n !== n && dt > 0) speeds(s, x, y, z, dt);
      if (time > 1) changes(s, on);
    }
  }
  function speeds(s: Ship, x: number, y: number, z: number, dt: number) {
    const e = 1 - Math.exp(-dt * 6);
    if (Math.hypot(s.x - x, s.z - z) < 4) {
      s.vx += ((s.x - x) / dt - s.vx) * e;
      s.vy += ((s.y - y) / dt - s.vy) * e;
      s.vz += ((s.z - z) / dt - s.vz) * e;
    }
  }
  /** Yours goes by your own controls, a tick ahead of the server's word, and what the word changes is eased in. */
  function ahead(dt: number, part: number) {
    const r = mine();
    const s = r && ships[r.n];
    if (!r || !s) {
      was = -1;
      since = -9;
      return;
    }
    const { q } = r;
    const back = (1 - part) * TICK;
    const x = q.x - q.vx * back;
    const y = q.y - q.vy * back;
    const z = q.z - q.vz * back;
    const on = s.on;
    const k = 1 - Math.exp(-dt * 16);
    const X = s.x;
    const Y = s.y;
    const Z = s.z;
    if (was !== r.n || Math.hypot(x - s.x, y - s.y, z - s.z) > 3) {
      was = r.n;
      if (since < 0) since = time;
      s.x = x;
      s.y = y;
      s.z = z;
    }
    s.x += q.vx * dt;
    s.y += q.vy * dt;
    s.z += q.vz * dt;
    s.x += (x - s.x) * k;
    s.y += (y - s.y) * k;
    s.z += (z - s.z) * k;
    s.yaw = Math.atan2(q.s, q.c);
    s.ax += (q.ax - s.ax) * k;
    s.az += (q.az - s.az) * k;
    s.heat = q.heat;
    s.gas = q.gas;
    s.on = (q.on & 1 ? BURN : 0) | (q.on & 2 ? VENT : 0) | (q.tied ? TIED : 0) | (q.down ? DOWN : 0);
    const o = s.who.find(o => o.id === myId) ?? s.who[SEATS - 1];
    o.id = myId;
    o.r = r.r - r.vr * back;
    o.d = r.d - r.vd * back;
    o.at.vx = r.vr;
    o.at.vz = r.vd;
    speeds(s, X, Y, Z, dt);
    changes(s, on);
  }
  const how = (s: Ship) => {
    const c = field.cam.position;
    return Math.hypot(s.x - c.x, s.y + 2 - c.y, s.z - c.z);
  };
  /** What is heard as it goes from one state to another. */
  function changes(s: Ship, on: number) {
    const own = was === s.n;
    const d = how(s);
    const play = (f: Parameters<typeof sound>[0], loud: number, far: number) => {
      if (own) tell(f, 0, loud * 0.6);
      else if (d < far) sound(f, s.x, s.y + 2, s.z, loud);
    };
    if (s.on & BURN && !(on & BURN)) play(whoomp, 0.9, ROARS);
    if (on & TIED && !(s.on & TIED)) play(letGo, 0.8, 50);
    if (s.on & DOWN && !(on & DOWN) && s.fell < -0.5) play(bump(clamp(-s.fell / 2.6, 0.25, 1)), 0.9, 45);
    s.fell = s.on & DOWN ? 0 : s.vy;
  }
  function noises(s: Ship, dt: number) {
    const own = was === s.n;
    const d = how(s);
    const burns = !!(s.on & BURN);
    const leaks = s.holes && !s.flat && s.heat > 0.3;
    s.hum -= dt;
    s.hiss -= dt;
    s.creak -= dt;
    const play = (f: Parameters<typeof sound>[0], loud: number) =>
      own ? tell(f, 0, loud * 0.62) : sound(f, s.x, s.y + 2, s.z, loud, { follow: () => s });
    if (burns && s.hum <= 0 && d < ROARS) {
      s.hum = PIECE / 2;
      play(roar, 1);
    }
    if (s.on & VENT && s.hiss <= 0 && d < 60) {
      s.hiss = PIECE / 2;
      play(vent, 0.8);
    } else if (leaks && s.hiss <= 0 && d < 34) {
      s.hiss = PIECE / 2;
      play(leak(clamp(s.holes / 10, 0.3, 1)), 0.7);
    }
    // It creaks as it swings, and as people walk about in it.
    const lean = Math.hypot(s.ax, s.az);
    let stir = (Math.abs(lean - s.lean) / (dt || 1)) * 9;
    s.lean = lean;
    for (const o of s.who) {
      if (o.id) stir += Math.hypot(o.at.vx, o.at.vz) * 0.25;
    }
    if (s.creak <= 0 && d < CREAKS && !s.flat && (own || stir > 0.12)) {
      s.creak = (0.9 + Math.random() * 3) / (0.5 + Math.min(2, stir));
      play(creak, 0.35 + Math.min(0.5, stir * 0.4));
    }
    if (own && !(s.on & DOWN) && (hush -= dt) <= 0) {
      hush = PIECE / 2;
      blowAt(v!.winds, s.y + 1, wind);
      tell(aloft(clamp(Math.hypot(wind.x - s.vx, wind.z - s.vz) / 5 + Math.abs(s.vy) * 0.08, 0, 1)), 0, 0.9);
    }
  }

  /**
   * Its cloth, over its basket: it leans with that, breathes with the flame, and once there is nothing in it lies down
   * the way the wind goes.
   */
  function hoist(s: Ship, [idle, lit]: readonly [number, number]) {
    const w = world();
    const d = how(s);
    const near = d < FAR ? 0 : 1;
    const bag = s.bag[near];
    const out = d > 900 || !w;
    s.bag[1 - near].mesh.visible = false;
    bag.mesh.visible = !out;
    if (out) return;
    const torn = v!.torn[s.n] ?? [];
    if (s.torn !== torn) {
      s.torn = torn;
      for (const b of s.bag) b.paint(torn, () => SOAKED);
    }
    // By day the flame hardly shows through it, and by night the whole of it is a lantern.
    const flick = still() ? 0.95 : 0.88 + 0.12 * Math.sin(time * 27 + s.n) * Math.sin(time * 11.3);
    const to = s.flat ? 0 : s.on & BURN ? lit * flick : s.gas > 0 ? idle : 0;
    s.glow += (to - s.glow) * (s.on & BURN ? 0.4 : 0.1);
    bag.shine(s.light, Math.round(s.glow * 40) / 40);
    const e = bag.mesh.matrix.elements;
    const c = Math.cos(s.yaw);
    const n = Math.sin(s.yaw);
    const slack = s.flat ? 1 : clamp(0.93 + s.heat * 0.12, 0.93, 1);
    const u = 1 / Math.sqrt(1 + s.ax * s.ax + s.az * s.az);
    let ux = s.ax * u;
    let uy = u;
    let uz = s.az * u;
    let wide = slack;
    let high = 1;
    let down = 1;
    if (s.flat) {
      const f = s.flat * s.flat * (3 - 2 * s.flat);
      blowAt(v!.winds, 4, wind);
      const l = Math.hypot(wind.x, wind.z) || 1;
      const a = f * 1.42;
      const sa = Math.sin(a);
      ux = (wind.x / l) * sa;
      uz = (wind.z / l) * sa;
      uy = Math.cos(a);
      down = 1 - 0.8 * f;
      high = 1 - 0.08 * f;
      wide = 1 + 0.06 * f;
    }
    // Its right and its back, square to the way up it is.
    const rx = c;
    const rz = -n;
    const k = (rx * ux + rz * uz) / (1 + uy);
    const X = rx - k * ux;
    const Y = -(rx * ux + rz * uz);
    const Z = rz - k * uz;
    const foot = 2.4;
    e[0] = X * wide;
    e[1] = Y * wide * down;
    e[2] = Z * wide;
    e[4] = ux * high;
    e[5] = uy * high * down;
    e[6] = uz * high;
    e[8] = (Y * uz - Z * uy) * wide;
    e[9] = (Z * ux - X * uz) * wide * down;
    e[10] = (X * uy - Y * ux) * wide;
    const up = MIDDLE - foot;
    e[12] = s.x + ux * (foot + up * high);
    e[13] = s.y + foot * (1 - 0.7 * s.flat) + uy * up * high * down + s.flat * 0.4;
    e[14] = s.z + uz * (foot + up * high);
    bag.mesh.matrixWorldNeedsUpdate = true;
  }
  /** Air streaming out of the holes in it, for all to see that it leaks. */
  function streams(s: Ship) {
    const {
      holes,
      mesh: {
        matrix: { elements: e },
      },
    } = s.bag[0];
    const r = solid.rig;
    const n = Math.min(12, holes.length / 3);
    const t = still() ? 0.4 : time;
    if (s.heat < 0.3 || s.flat) return;
    for (let h = 0; h < n; h++) {
      const x = holes[h * 3];
      const y = holes[h * 3 + 1];
      const z = holes[h * 3 + 2];
      const l = Math.hypot(x, y, z) || 1;
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.9 + i / 3 + h * 0.29) % 1;
        const k = 1 + (0.2 + u * 1.5) / l;
        const q = 0.1 + u * 0.24;
        const a = x * k;
        const b = y * k + u * u * 0.8;
        const c = z * k;
        r.reset()
          .move(
            e[0] * a + e[4] * b + e[8] * c + e[12],
            e[1] * a + e[5] * b + e[9] * c + e[13],
            e[2] * a + e[6] * b + e[10] * c + e[14],
          )
          .ry(h + u * 3)
          .box(q, q, q, '#f4f6f4');
      }
    }
  }
  /** Where the sun leaves its shadow on the land, which goes along under it. */
  function shades(s: Ship) {
    const w = world()!;
    const { x, y, z } = seen.sun.value;
    const r = dark.rig;
    if (y < 0.12) return;
    let g = groundAt(w, s.x, s.z);
    let X = 0;
    let Z = 0;
    for (let i = 0; i < 2; i++) {
      const h = Math.max(0, s.y + MIDDLE - g);
      X = s.x + s.ax * MIDDLE - (x / y) * h;
      Z = s.z + s.az * MIDDLE - (z / y) * h;
      g = groundAt(w, X, Z);
    }
    const c = field.cam.position;
    if ((X - c.x) ** 2 + (Z - c.z) ** 2 > 190 * 190 || !field.inView(X, g, Z, 8)) return;
    for (let i = -SPOTS; i <= SPOTS; i++) {
      for (let k = -SPOTS; k <= SPOTS; k++) {
        if (i * i + k * k > SPOTS * SPOTS + 1) continue;
        const px = X + i * SPREAD;
        const pz = Z + k * SPREAD;
        const h = Math.max(-0.55, groundAt(w, px, pz));
        r.reset()
          .move(px, h + 0.05, pz)
          .box(4.4, 0.01, 4.4, '#000');
      }
    }
  }
  /**
   * Flags, a line under it with ribbons on, and the little balloons: all that shows how it blows, here and at other
   * heights.
   */
  function breezes(s: Ship, far: 0 | 1 | 2) {
    const r = solid.rig;
    const w = v!.winds;
    const t = still() ? 0 : time;
    const c = CLOTHS[DESIGNS[s.design]];
    const gale = me()?.gale;
    const twist = gale && twisterOf(world()!, gale.id).at(gale.t, foot);
    const feels = (y: number) => {
      blowAt(w, y, wind);
      if (twist) {
        windAt(twist, s.x, y, s.z, gust);
        wind.x += gust.x;
        wind.z += gust.z;
      }
      wind.x -= s.vx;
      wind.z -= s.vz;
    };
    feels(s.y + 3);
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        r.reset().move(s.x, s.y, s.z);
        r.move(
          x * 1.12 * Math.cos(s.yaw) + z * 1.12 * Math.sin(s.yaw),
          2.6 - s.ax * x - s.az * z,
          z * 1.12 * Math.cos(s.yaw) - x * 1.12 * Math.sin(s.yaw),
        );
        streamer(r, wind.x, wind.z, 0.85, 0.13, x * z > 0 ? c[0] : c[1], t + x + z * 2, far ? 2 : 4);
      }
    }
    const under = s.y - Math.max(-0.6, groundAt(world()!, s.x, s.z)) - 1;
    const long = Math.min(LINE, under);
    if (s.on & DOWN || long < 1) return;
    // It hangs a little out of true, dragged by whatever blows down there.
    let x = s.x;
    let z = s.z;
    let y = s.y;
    for (let i = 1; i * RIBBON <= long + RIBBON; i++) {
      const l = Math.min(RIBBON, long - (i - 1) * RIBBON);
      if (l <= 0.2) break;
      feels(y - l);
      const nx = x + wind.x * 0.05 * l;
      const nz = z + wind.z * 0.05 * l;
      const ny = y - l;
      r.reset().limb(x, y, z, nx, ny, nz, far ? 0.05 : 0.035, '#e8d5a8');
      x = nx;
      y = ny;
      z = nz;
      if (l > RIBBON * 0.8) {
        r.reset().move(x, y, z);
        streamer(r, wind.x, wind.z, 1.7, 0.24, i % 2 ? c[0] : '#fffdf6', t + i * 1.3, far ? 2 : 4);
      }
    }
  }
  function drifts(dt: number) {
    if (!v || still()) {
      toys.length = 0;
      return;
    }
    for (const s of ships) {
      // Let go wherever one is about to go up, or is up with somebody in it to look at them.
      if (s.flat || (s.next -= dt) > 0) continue;
      s.next = LETS;
      if (s.on & TIED || s.who[0].id)
        toys.push({ x: s.x + 1.6, y: s.y + 2.6, z: s.z, c: CLOTHS[DESIGNS[s.design]][0], born: time });
    }
    for (let i = toys.length - 1; i >= 0; i--) {
      const o = toys[i];
      blowAt(v.winds, o.y, wind);
      const k = Math.min(1, (time - o.born) / 2);
      o.x += wind.x * k * dt;
      o.z += wind.z * k * dt;
      o.y += RISES * dt;
      if (o.y > POPS || time - o.born > 45) toys.splice(i, 1);
    }
  }
  const nearest = (): Ship | null => {
    const m = me();
    if (!m || !free(m)) return null;
    let best: Ship | null = null;
    let near = NEAR;
    for (const s of ships) {
      if (s.flat || !levelWith(s, m.y)) continue;
      const d = besideOf({ x: s.x, z: s.z, c: Math.cos(s.yaw), s: Math.sin(s.yaw) }, m.x, m.z);
      if (d < near) {
        near = d;
        best = s;
      }
    }
    return best;
  };
  /** Whether something that was hit there was a balloon's cloth. */
  const onCloth = (at: readonly number[]) =>
    ships.some(
      s =>
        !s.flat &&
        Math.hypot(at[0] - s.x - s.ax * MIDDLE, (at[1] - s.y - MIDDLE) * 0.9, at[2] - s.z - s.az * MIDDLE) < 8 &&
        at[1] > s.y + 4,
    );
  const G = () => forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' });

  return {
    is: 'balloon',
    view(next) {
      v = next;
      if (!hist.length || next.tick > hist[hist.length - 1].tick) hist.push({ tick: next.tick, f: next.balloons });
      if (hist.length > 40) hist.shift();
      for (const e of next.events) {
        if (e.e === 'ding' && onCloth(e.at)) sound(tear, ...(e.at as [number, number, number]), 0.8);
      }
    },
    frame(dt, tick, part) {
      time += dt;
      if (!v || !hist.length) return;
      follow(tick, dt);
      if (v.phase !== 'over') ahead(dt, part);
      else was = -1;
      for (const s of ships) {
        const c = Math.cos(s.yaw);
        const n = Math.sin(s.yaw);
        for (const o of s.who) {
          if (o.id) {
            const x = o.r * c + o.d * n;
            const z = o.d * c - o.r * n;
            const { at } = o;
            const r = o.at.vx;
            const d = o.at.vz;
            at.x = s.x + x;
            at.y = s.y + BASKET.floor - s.ax * x - s.az * z;
            at.z = s.z + z;
            at.vx = r * c + d * n;
            at.vz = d * c - r * n;
          }
        }
        s.low += ((s.who.some(o => o.id) ? 1 : 0) - s.low) * Math.min(1, dt * 4);
        noises(s, dt);
        if (time - s.lit > 0.3) {
          s.lit = time;
          field.light(s.x, s.y + 3, s.z, s.light);
        }
      }
      drifts(dt);
      const r = mine();
      if (r && r.q.gas < 0.15 && warned !== r.n + 1) {
        warned = r.n + 1;
        say('Nearly out of gas. It will come down by itself', false);
      } else if (!r) warned = 0;
    },
    seat(id) {
      for (const s of ships) {
        for (const o of s.who) {
          if (o.id === id) return id === myId && was !== s.n ? null : o.at;
        }
      }
      return null;
    },
    draw() {
      if (!added) {
        added = true;
        field.things.mesh.parent?.add(solid.mesh, dark.mesh);
      }
      solid.begin();
      dark.begin();
      const w = world();
      const t = still() ? 0 : time;
      const now = today(v);
      if (w && v) {
        const night = now?.hour === 'night';
        const glows = GLOWS[now?.hour ?? 'day'];
        const sunny = !night && (now?.rain ?? 0) < 0.2 && (now?.snow ?? 0) < 0.2;
        for (const s of ships) {
          const d = how(s);
          const far = d < FULL ? 0 : d < PART ? 1 : 2;
          const c = CLOTHS[DESIGNS[s.design]];
          const own = was === s.n;
          hoist(s, glows);
          if (sunny && !s.flat) shades(s);
          if (d > SEEN || !field.inView(s.x, s.y + (far < 2 ? 0 : 2), s.z, far < 2 ? 18 : 6)) continue;
          solid.light = s.light;
          const at = () => solid.rig.reset().move(s.x, s.y, s.z).rz(-Math.atan(s.ax)).rx(Math.atan(s.az)).ry(s.yaw);
          basket(at(), far, s.gas, c[0]);
          if (!s.flat)
            burner(at(), far, s.on & BURN ? 1 : 0, s.gas > 0 && far < 2, t, on => {
              solid.light = on ? FIRE : s.light;
            });
          if (far < 2) {
            tethers(
              at(),
              !!(s.on & TIED),
              Math.min(1.3, s.y + 0.9 - groundAt(w, s.x, s.z)),
              c[1],
              (x, z) =>
                groundAt(
                  w,
                  s.x + x * Math.cos(s.yaw) + z * Math.sin(s.yaw),
                  s.z + z * Math.cos(s.yaw) - x * Math.sin(s.yaw),
                ) - s.y,
            );
            if (s.guest) guest(at(), GUESTS[s.guest] as Exclude<(typeof GUESTS)[number], ''>, t, s.n, s.low);
          }
          if (!s.flat) breezes(s, own ? 0 : far);
          if (far < 2 && s.holes) streams(s);
          if (far < 2) {
            const g = groundAt(w, s.x, s.z);
            if (s.y - g < 4)
              dark.rig
                .reset()
                .move(s.x, Math.max(-0.55, g) + 0.03, s.z)
                .box(3.6, 0.01, 3.6, '#000');
          }
        }
        const { x, y, z } = field.cam.position;
        for (const o of toys) {
          if ((o.x - x) ** 2 + (o.y - y) ** 2 + (o.z - z) ** 2 < 220 * 220 && field.inView(o.x, o.y, o.z, 1)) {
            field.light(o.x, o.y, o.z, LIGHT);
            solid.light = LIGHT;
            toy(solid.rig.reset().move(o.x, o.y, o.z), o.c, t + o.born);
          }
        }
      } else {
        for (const s of ships) {
          for (const b of s.bag) b.mesh.visible = false;
        }
      }
      solid.end();
      dark.end();
    },
    ask() {
      if (!me() || v?.phase !== 'play') return null;
      const r = mine();
      if (!r) {
        const s = nearest();
        return !s ? null : s.who.every(o => o.id) ? null : `${G()} to climb into the balloon`;
      }
      if (time - since > TAUGHT) return null;
      const off = `${forDevice({ keys: 'G', pad: 'Left', touch: 'Take' })} to climb out`;
      return r.pilot
        ? `${forDevice({ keys: 'Hold Space to burn · C lets air out', pad: 'Hold A to burn · B lets air out', touch: 'Hold Jump to burn · Crouch lets air out' })} · ${off}`
        : off[0].toUpperCase() + off.slice(1);
    },
    meters() {
      const r = mine();
      return !r
        ? []
        : [
            { label: 'Gas', n: r.q.gas, c: '#6cc04a', low: r.q.gas < 0.15 },
            { label: 'Heat', n: r.q.heat, c: '#ff8a1f' },
          ];
    },
    /** They are there for all to see, so the map has them too. */
    pins: () =>
      ships
        .filter(s => !s.flat)
        .map(s => ({ x: s.x, z: s.z, c: CLOTHS[DESIGNS[s.design]][0], kind: 'spot' as const, name: 'Balloon' })),
    blocks(...way) {
      ways.length = 0;
      for (const s of ships) ways.push([s, s.flat > 0.15 ? null : fatOf(s.design)]);
      return met(ways, ...way);
    },
    soft: onCloth,
  };
};
/** The flame's own light, and somewhere to look up a little balloon's. */
const FIRE = [1.1, 1, 0.9, 0] as const;
const LIGHT = new Float32Array([0, 0, 0, 1]);
