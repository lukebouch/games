// The browser's side of the legend: where it has got to and what it looks like doing it, what it leaves about before
// anybody finds it, and what comes of bothering it.
import { still } from '../../../kit/canvas/motion.ts';
import { angle, clamp } from '../../../kit/math.ts';
import type { Boxes } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { SOAKED } from '../screen/streams.ts';
import type { Pin } from '../screen/minimap.ts';
import type { Sound } from '../../../engine/sounds.ts';
import { crate } from '../drops/models.ts';
import type { Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { want } from '../sound/moments.ts';
import { warning } from '../twists/models.ts';
import { clamp01, mix } from './bones.ts';
import { giant, hut, log, print, snowball, snowman, type Big } from './giants.ts';
import * as H from './howls.ts';
import type { Told } from './legend.ts';
import { meetsAny } from './meets.ts';
import { BLOWS, JET, LEGENDS, LETS, PRIZE, RING, RINGS, SPLAT, STRUCK, THROWN, WIND } from './legends.ts';
import { cellAt, depthAt, floorAt, restAt, type Land } from './land.ts';
import { BOLT, CALM, CHARGE, GO, HIDE, HURL, LOOK, SPOUT, STAMP, WARN, YIELD, newAt, paceOf, where } from './way.ts';

/** Its place among LEGENDS, for what only one of them does. */
const MOSSY = 0;
const BIGFOOT = 1;
const YETI = 2;
const HERMIT = 3;
const BIRD = 4;
const HARE = 5;
/**
 * Seconds between its calls while nobody bothers it, and how loud they are: they are heard from most of the way across
 * the island.
 */
const EVERY = 27;
const LOUD = 4.5;
/**
 * How near one that nobody has upset has music of its own, in metres, and how much further off it has to be before that
 * stops. One that is cross has it as far as it can get at anybody.
 */
const CLOSE = 26;
const BEYOND = 10;
/** Footprints kept, how far apart each leaves them, and how far off they are drawn. */
const PRINTS = 110;
const STRIDE = [1.5, 1.6, 1.5, 2.1, 9, 0.9];
const PRINTED = 62;
/** Ticks its prize stays on the map. */
const PINNED = 2700;
/** What a ring of each is made of, and what flies up where one comes down. */
const SPRAY = [
  ['#dff3fb', '#8fcbe6'],
  ['#8a6a48', '#6fa24c'],
  ['#ffffff', '#d3e0f0'],
  ['#f0d9a0', '#d8c08a'],
  ['#fff3a8', '#8c93ad'],
  ['#ffe388', '#e2a86a'],
] as const;
/** Bright whatever the light where it stands. */
const GOLDEN = new Float32Array([0.85, 0.62, 0.24, 1]);
const FLASH = new Float32Array([2.6, 2.6, 2.2, 1]);
type Print = { x: number; y: number; z: number; yaw: number; n: number; light: Float32Array };
type Fall = { x: number; y: number; z: number; at: number; from: [number, number, number] | null; done: boolean };

export function legendShow(s: Stage, boxes: Boxes, shades: Boxes) {
  const { field } = s;
  const r = boxes.rig;
  const at = newAt();
  const light = new Float32Array([0.5, 0.5, 0.5, 1]);
  let told: Told | null = null;
  let land: Land | null = null;
  let tick = 0;
  let now = 0;
  let since = 0;
  let aloft = 0;
  let called = -1;
  let act: readonly number[] = [];
  let lit = -9;
  let sore = 0;
  let landed = false;
  let dread = false;
  /** Where it is drawn, eased from one thing it does to the next. */
  const d = { x: 0, y: 0, z: 0, yaw: 0, go: 0, turn: 0, lean: 0, climb: 0, gait: 0, seen: false };
  let prints: Print[] = [];
  let falls: Fall[] = [];
  let last: { x: number; z: number; n: number } | null = null;
  let men: Print[] = [];
  let left: { x: number; y: number; z: number; yaw: number; at: number } | null = null;
  let loose: [number, number, number] | null = null;
  const pose: Big = {
    n: 1,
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
    at: 0,
    hurt: 0,
    cross: 0,
    over: false,
    floor(x, z) {
      if (!land || !told) return 0;
      const { big, needs } = LEGENDS[told.kind];
      const sin = Math.sin(d.yaw) * big;
      const cos = Math.cos(d.yaw) * big;
      const y = restAt(land, needs, d.x + x * cos + z * sin, d.z + z * cos - x * sin) - d.y;
      return Math.abs(y) > 1.6 ? 0 : y / big;
    },
  };
  const burst = (x: number, y: number, z: number, c: string, n: number, wide: number) =>
    s.burst([x, y, z], [0, 1, 0], c, n, wide, false);
  const say = (sound: Sound, loud: number) => s.sound(sound, at.x, at.y + 2, at.z, loud);
  const top = (x: number, z: number) => {
    const c = land ? cellAt(land, x, z) : -1;
    return c < 0 ? 0 : Math.max(land!.y[c], land!.water[c]);
  };

  /** One more footprint, or whatever it leaves instead. */
  function step(x: number, z: number, yaw: number, n: number) {
    if (!land || depthAt(land, cellAt(land, x, z)) > 0.05) return;
    const y = floorAt(land, x, z);
    const p: Print = { x, y, z, yaw, n, light: new Float32Array(4) };
    field.light(x, y + 0.3, z, p.light);
    prints.push(p);
    if (prints.length > PRINTS) prints.shift();
  }
  /** What it left on its way here, before anybody came. */
  function track(t: Told) {
    const gap = STRIDE[t.kind] * LEGENDS[t.kind].big;
    const w = t.trail;
    let n = 0;
    let owed = 0;
    for (let i = 0; i + 3 < w.length; i += 2) {
      const x = w[i] / 10;
      const z = w[i + 1] / 10;
      const dx = w[i + 2] / 10 - x;
      const dz = w[i + 3] / 10 - z;
      const l = Math.hypot(dx, dz) || 1;
      for (; owed < l; owed += gap)
        step(
          x + (dx / l) * owed + (t.kind === BIRD ? Math.sin(n * 2.7) * 3 : 0),
          z + (dz / l) * owed,
          Math.atan2(-dx, -dz),
          n++,
        );
      owed -= l;
    }
    if (t.kind !== YETI || !w.length) return;
    // Snowmen it has made, here and there along the way.
    for (let i = 0; i < 6; i++) {
      const p = prints[Math.floor(((i + 0.6) / 6) * prints.length)];
      if (!p) continue;
      const side = i & 1 ? 1 : -1;
      const x = p.x + Math.cos(p.yaw) * side * 2.2;
      const z = p.z - Math.sin(p.yaw) * side * 2.2;
      const y = floorAt(land!, x, z);
      if (Math.abs(y - p.y) < 1 && !depthAt(land!, cellAt(land!, x, z))) {
        const m: Print = { x, y, z, yaw: p.yaw, n: i, light: new Float32Array(4) };
        field.light(x, y + 1, z, m.light);
        men.push(m);
      }
    }
  }
  /** It has just begun on something else. */
  function changed(t: Told) {
    const what = act[0];
    const c = SPRAY[t.kind];
    if (what === WARN) say(H.CALLS[t.kind], 3.2);
    else if (what === SPOUT) say(H.gulp, 2);
    else if (what === HURL) say(H.heave, 1.6);
    else if (what === BOLT && t.kind === HARE) {
      say(H.CALLS[HARE], 1);
      burst(at.x, at.y + 0.2, at.z, c[1], 6, 0.8);
    } else if (what === CHARGE) say(H.tread, 2);
    else if (what === HIDE) say(H.oof, 1.4);
  }
  /** What is heard and thrown up as it goes about it. */
  function stir(t: Told, dt: number, w: number) {
    const what = act[0];
    const c = SPRAY[t.kind];
    const on = (time: number) => w >= time && w - dt < time;
    const each = (n: number) => Math.floor(now / n) !== Math.floor((now - dt) / n);
    if (what === STAMP && on(WIND.stamp)) {
      say(H.slam, 2.8);
      for (const q of c) burst(at.x, top(at.x, at.z) + 0.3, at.z, q, 26, 3.4);
      if (t.kind === MOSSY) s.splash(at.x, top(at.x, at.z), at.z, 1);
    }
    if (what === SPOUT) {
      if (on(WIND.spout)) say(H.jet, 2.4);
      if (w > WIND.spout + 0.2 && w < WIND.spout + BLOWS && each(0.07)) {
        const l = Math.min(act[5] / 10, (w - WIND.spout) * JET);
        const x = at.x + at.dx * l;
        const z = at.z + at.dz * l;
        const y = top(x, z);
        burst(x, y + 0.6, z, '#dff3fb', 7, 1.8);
        if (land && depthAt(land, cellAt(land, x, z)) > 0.2) s.splash(x, y, z, 0.8);
      }
    }
    if (what === CHARGE && each(0.05)) {
      burst(at.x, at.y + 0.2, at.z, c[0], 8, 2);
      if (each(0.2)) say(H.tread, 1.6);
    }
    if (what === WARN && t.kind === HERMIT && each(0.3)) burst(at.x, at.y + 0.2, at.z, c[0], 6, 2.4);
    if (t.kind === HARE && each(0.13) && told!.act.length) burst(d.x, d.y + 0.5, d.z, '#ffe388', at.v > 3 ? 3 : 1, 0.7);
    if (t.kind === BIRD && t.hurt >= 100 && each(0.09) && w < 9) {
      burst(d.x, d.y, d.z, '#454fa6', 5, 2.6);
      burst(d.x, d.y, d.z, '#ffd23f', 2, 2);
    }
    // Leaves come down off whatever tree it brushes by, and can be seen doing it over the tops of the rest.
    if (t.kind === BIGFOOT && at.v > 0.5 && each(1.1)) {
      const a = now * 2.4;
      burst(
        at.x + Math.sin(a) * 2.6,
        at.y + 8 + ((now * 3) % 4),
        at.z + Math.cos(a) * 2.6,
        now % 3 < 1 ? '#7d9a4a' : '#5f8f46',
        16,
        2.4,
      );
    }
    if (t.kind === MOSSY && what === HIDE && each(0.12))
      burst(at.x + Math.sin(now * 9) * 1.4, top(at.x, at.z) + 0.1, at.z + Math.cos(now * 7) * 1.4, '#e8f7ff', 4, 0.7);
    if (t.kind === MOSSY && at.v > 2.5 && each(0.4)) s.splash(at.x + at.dx * 2, top(at.x, at.z), at.z + at.dz * 2, 0.5);
    if (what === HIDE && (t.kind === HERMIT || t.kind === HARE) && each(0.1) && w < 2.6)
      burst(at.x, at.y + 0.2, at.z, c[1], 8, t.kind === HARE ? 0.8 : 2.8);
    if (at.v > 0.3 && t.kind !== MOSSY && t.kind !== BIRD) {
      const gap = STRIDE[t.kind] * LEGENDS[t.kind].big;
      const moved = last ? Math.hypot(at.x - last.x, at.z - last.z) : Infinity;
      if (moved >= gap) {
        const n = (last?.n ?? 0) + 1;
        last = { x: at.x, z: at.z, n };
        if (!(t.kind === YETI && t.hurt >= 100)) step(at.x, at.z, d.yaw, n);
        if (t.kind !== HARE) s.sound(H.tread, at.x, at.y, at.z, 0.9);
      }
    }
    // It calls, now and then, and whoever hears it knows which way it is.
    const turn = Math.floor((tick * TICK) / EVERY);
    if (turn !== called) {
      if (called >= 0 && !t.cross && t.hurt < 100 && (what === CALM || what === LOOK || what === GO || t.kind === BIRD))
        say(H.CALLS[t.kind], t.kind === HARE ? 1.5 : LOUD);
      called = turn;
    }
  }
  /**
   * Its music, for whoever is near it, by the camera as all the music goes. None for the one that only ever runs away,
   * nor once it has had enough.
   */
  function loom(t: Told) {
    const k = LEGENDS[t.kind];
    const c = field.cam.position;
    const d = Math.hypot(at.x - c.x, at.y - c.y, at.z - c.z);
    const far = t.cross ? k.reach : CLOSE;
    dread = !k.shy && t.hurt < 100 && s.view()?.phase === 'play' && d < far + (dread ? BEYOND : 0);
    if (dread) {
      const near = clamp01(1 - d / far);
      want('beast', t.cross ? 0.55 + 0.45 * near : 0.4 * near);
    }
  }
  /** Things on their way down, and down. */
  function fall(t: Told) {
    const m = t.marks;
    const k = SPRAY[t.kind];
    for (let i = 0; i < m.length; i += 4) {
      if (!falls.some(f => f.at === m[i + 3] && f.x === m[i] / 10 && f.z === m[i + 1] / 10))
        falls.push({
          x: m[i] / 10,
          y: m[i + 2] / 10,
          z: m[i + 1] / 10,
          at: m[i + 3],
          from: null,
          done: m[i + 3] < tick - 10,
        });
    }
    if (falls.length && falls[0].at < tick - 240) falls = falls.filter(f => f.at > tick - 240);
    for (const f of falls) {
      if (t.kind !== BIRD && !f.from && tick >= f.at - THROWN)
        f.from = [d.x - Math.sin(d.yaw) * 1.6, d.y + 4.4, d.z - Math.cos(d.yaw) * 1.6];
      if (f.done || tick < f.at) continue;
      f.done = true;
      if (t.kind === BIRD) {
        s.sound(H.crack, f.x, f.y + 1, f.z, 3);
        burst(f.x, f.y + 0.2, f.z, '#fff7b0', 22, 2.6);
        burst(f.x, f.y + 0.2, f.z, '#55483f', 12, 2);
        step(f.x, f.z, f.at, f.at);
      } else {
        s.sound(H.slam, f.x, f.y, f.z, 1.7);
        for (const c of k) burst(f.x, f.y + 0.3, f.z, c, 28, 3);
        if (land && depthAt(land, cellAt(land, f.x, f.z)) > 0.2) s.splash(f.x, f.y, f.z, 1);
      }
    }
  }
  function ringOf(kind: number, u: number) {
    const far = u * RING;
    if (far <= 0 || far > RINGS) return;
    const n = 34;
    const k = 1 - (far / RINGS) * 0.55;
    const c = SPRAY[kind];
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n;
      const x = at.x + Math.sin(a) * far;
      const z = at.z + Math.cos(a) * far;
      const y = top(x, z);
      if (Math.abs(y - at.y) > 3.4) continue;
      const high = (0.75 + ((i * 7) % 5) * 0.12) * k;
      const wide = ((far * Math.PI * 2) / n) * 1.05;
      r.reset()
        .move(x, y, z)
        .ry(a)
        .up(wide, high, 0.7, c[i & 1])
        .up(wide * 0.7, high * 0.6, 1.5, c[1 - (i & 1)], 0, 0, -0.3);
    }
  }
  /** What it breathed in, coming out. */
  function spray(w: number) {
    const u = w - WIND.spout;
    if (u < 0 || u > BLOWS + 0.35) return;
    boxes.light = WET;
    const front = Math.min(act[5] / 10, u * JET);
    const back = Math.max(0, (u - BLOWS) * JET);
    const n = 30;
    const { big } = LEGENDS[MOSSY];
    const out = 3.7 * big;
    const y0 = at.y + 4.1 * big;
    const x0 = at.x + at.dx * out;
    const z0 = at.z + at.dz * out;
    const eye = field.cam.position;
    const yaw = Math.atan2(-at.dx, -at.dz);
    const end = top(at.x + (at.dx * act[5]) / 10, at.z + (at.dz * act[5]) / 10) + 0.9;
    const all = act[5] / 10;
    const now = s.now();
    for (let i = 0; i < n; i++) {
      const l = out + ((i + ((now * 9) % 1)) / n) * (all - out);
      if (l > front || l < back) continue;
      const f = (l - out) / Math.max(1, all - out);
      const y = mix(y0, end, f * f * 0.75 + f * 0.25);
      const wide = 0.45 + f * 1.5;
      const j = Math.sin(i * 5.3 + now * 31) * 0.12 * (1 + f);
      const x = x0 + at.dx * (l - out) - at.dz * j;
      const z = z0 + at.dz * (l - out) + at.dx * j;
      // Whoever is in the middle of it can still see out.
      if ((x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 < (2 + wide) ** 2) continue;
      r.reset()
        .move(x, y + j * 0.5, z)
        .ry(yaw)
        .rx(-0.12 * f)
        .rz(i * 0.7 + now * 6)
        .box(wide, wide * 0.8, (all / n) * 1.35, i % 3 ? '#bfe6f7' : '#f2fbff');
    }
    boxes.light = light;
  }
  function lightning(f: Fall) {
    const u = (tick - f.at) * TICK; // It flickers, except for whoever would rather it did not.
    if (u < 0 || u > 0.26 || (u > 0.1 && u < 0.14 && !still())) return;
    boxes.light = FLASH;
    let x = f.x + Math.sin(f.at) * 7;
    let z = f.z + Math.cos(f.at) * 7;
    let y = f.y + 46;
    for (let i = 1; i <= 8; i++) {
      const k = 1 - i / 8;
      const nx = f.x + Math.sin(f.at) * 7 * k + (i < 8 ? Math.sin(i * 4.1 + f.at) * 2.2 : 0);
      const nz = f.z + Math.cos(f.at) * 7 * k + (i < 8 ? Math.cos(i * 5.7 + f.at) * 2.2 : 0);
      const ny = f.y + 46 * k;
      r.reset().limb(x, y, z, nx, ny, nz, 0.5 - u, '#ffffff');
      if (i % 3 === 2)
        r.limb(nx, ny, nz, nx + Math.sin(i + f.at) * 4, ny - 4, nz + Math.cos(i * 2 + f.at) * 4, 0.2, '#fff3a8');
      x = nx;
      y = ny;
      z = nz;
    }
    boxes.light = light;
  }
  function draw(t: Told, dt: number, zoom: number) {
    const k = LEGENDS[t.kind];
    const what = act[0];
    const w = (tick - act[1]) * TICK;
    const eye = field.cam.position;
    const fresh = !d.seen;
    const ease = (rate: number) => (fresh ? 1 : 1 - Math.exp(-dt * rate));
    const jump = Math.hypot(at.x - d.x, at.z - d.z);
    const slide = jump > 9 ? 1 : ease(jump > 1 ? 10 : 28);
    d.x += (at.x - d.x) * slide;
    d.z += (at.z - d.z) * slide;
    const y0 = d.y;
    d.y += (at.y - d.y) * (jump > 9 ? 1 : ease(t.kind === BIRD ? 5 : 11));
    const going = at.rest < 0 && at.v > 0.05 && t.kind !== BIRD;
    const heading = Math.atan2(-at.dx, -at.dz);
    // Whatever goes sideways turns whichever side is nearer.
    const side =
      k.sideways && (what === CALM || what === GO || what === CHARGE || what === BOLT)
        ? angle(d.yaw - heading) > 0
          ? 1
          : -1
        : 0;
    const yaw = side ? heading + (side * Math.PI) / 2 : heading;
    const was = d.yaw;
    if (!side || going || fresh)
      d.yaw = angle(d.yaw + angle(yaw - d.yaw) * ease(t.kind === HARE ? 12 : t.kind === BIRD ? 4 : 4.5));
    const spin = dt > 0 && !fresh ? angle(d.yaw - was) / dt : 0;
    const off = Math.hypot(d.x - eye.x, d.y - eye.y, d.z - eye.z);
    const look = angle(Math.atan2(-(eye.x - d.x), -(eye.z - d.z)) - d.yaw);
    d.go += ((going ? clamp01(at.v / (paceOf(k.pace, what) * 0.55)) : 0) - d.go) * ease(10);
    if (going) d.gait = what === GO ? 1 : what === BOLT || what === CHARGE ? 2 : 0;
    // Anybody close by has the feeling of being looked at.
    d.turn +=
      ((off < 30 && Math.abs(look) < 1.9 ? clamp(look, -1, 1) : Math.sin(s.now() * 0.4) * 0.5) - d.turn) * ease(3);
    d.lean += ((t.kind === BIRD ? clamp(spin * 0.9, -0.6, 0.6) : 0) - d.lean) * ease(4);
    d.climb += ((dt > 0 && !fresh ? clamp(((d.y - y0) / dt) * 0.1, -0.5, 0.5) : 0) - d.climb) * ease(4);
    d.seen = true;
    const seen = off * zoom;
    const big = Math.max(...k.size);
    if (seen > (t.kind === BIRD ? 700 : 340) || !field.inView(d.x, d.y + k.size[2] / 2, d.z, big * 1.1)) return;
    if (now - lit > 0.25) {
      lit = now;
      field.light(d.x, d.y + (t.kind === BIRD ? 0 : 2), d.z, light);
    }
    const p = pose;
    p.t = s.now();
    p.act = what;
    p.at = w;
    p.rest = at.rest;
    p.v = at.v;
    p.s = at.s;
    p.go = d.go;
    p.gait = d.gait;
    p.turn = d.turn;
    p.spread = t.kind === BIRD ? 1 : 0;
    p.off = t.kind === BIRD ? 1 : 0;
    p.lean = side ? Math.cos(d.yaw) * at.dx - Math.sin(d.yaw) * at.dz : d.lean;
    p.climb = d.climb;
    p.alert = what === LOOK ? 1 : 0;
    p.warn = 0;
    p.coat = t.coat;
    p.hurt = t.hurt / 100;
    p.cross = t.cross;
    p.over = t.hurt >= 100;
    p.far = seen < 45 + big * 2 ? 0 : seen < 120 + big * 3 ? 1 : 2;
    boxes.light = t.kind === HARE ? GOLDEN : light;
    r.reset().move(d.x, d.y, d.z).ry(d.yaw);
    // The one in the sky is drawn larger the further off it is, to be made out from anywhere.
    if (t.kind === BIRD && seen > 90) r.scale(Math.min(1.8, 1 + (seen - 90) / 300));
    else if (t.kind === HARE && seen > 25) r.scale(Math.min(1.7, 1 + (seen - 25) / 90));
    giant(r, t.kind, p);
    if (seen < 90 && t.kind !== MOSSY && t.kind !== BIRD && what !== HIDE)
      shades.rig
        .reset()
        .move(d.x, floorAt(land!, d.x, d.z) + 0.02, d.z)
        .ry(d.yaw)
        .box(k.size[1] * 1.3, 0.004, k.size[0] * 1.5, '#000');
    if (t.kind === MOSSY && seen < 200 && what !== HIDE) wake();
  }
  /** Rings on the water round it, and a V behind it when it goes anywhere. */
  function wake() {
    const y = top(at.x, at.z) + 0.04;
    const go = clamp01(at.v / 3);
    const now = s.now();
    for (let i = 0; i < 12; i++) {
      const u = (now * 0.35 + i / 12) % 1;
      const side = i & 1 ? 1 : -1;
      const back = 2 + u * 13;
      if (go > 0.1) {
        r.reset()
          .move(d.x, y, d.z)
          .ry(d.yaw)
          .move(side * (1 + back * 0.36), 0, back - 2)
          .ry(side * 0.34)
          .box(0.34, 0.03, 1.9 * go * (1 - u * 0.5), i % 3 ? '#e6f6fc' : '#b5deee');
        continue;
      }
      const a = (i * Math.PI) / 6;
      const far = 2.4 + ((now * 0.8 + (i & 1) * 1.6) % 3.2);
      r.reset()
        .move(d.x + Math.sin(a) * far, y, d.z + Math.cos(a) * far * 1.2)
        .ry(a)
        .box(1.1, 0.025, 0.12, '#cfeaf5');
    }
  }
  return {
    view(next: View) {
      const t = next.legend;
      if (!t) return;
      const out = next.tick - tick;
      tick += Math.abs(out) > 30 ? out : out * 0.12;
      // Another match, and another legend.
      if (next.aloft < aloft) {
        told = land = left = loose = last = null;
        prints = [];
        men = [];
        falls = [];
        act = [];
        landed = dread = false;
        called = -1;
        lit = sore = -9;
        tick = next.tick;
      }
      aloft = next.aloft;
      const first = !told;
      const was = told;
      told = t;
      if (t.act !== act) {
        const had = act;
        act = t.act;
        if (act.length && land) {
          if (!first && had.length) changed(t);
          if (act[0] === YIELD && t.kind === HERMIT)
            left = {
              x: act[2] / 10,
              y: floorAt(land, act[2] / 10, act[3] / 10),
              z: act[3] / 10,
              yaw: act[4] / 100,
              at: act[1],
            };
        }
      }
      if (first || !was) {
        landed = t.prize.length > 0 && t.prize[3] < tick;
        return;
      }
      if (t.hurt > was.hurt && now - sore > 0.8) {
        sore = now;
        if (t.hurt < 100) say(t.kind === HARE ? H.CALLS[HARE] : H.oof, 1.3);
      }
      if (t.hurt >= 100 && was.hurt < 100) {
        say(H.sulk, 3);
      }
    },
    frame(dt: number, w: Land) {
      if (!told) return;
      if (land !== w) {
        land = w;
        track(told);
      }
      now += dt;
      tick += dt / TICK;
      since += dt;
      if (act.length) {
        const k = LEGENDS[told.kind];
        where(land, k.needs, k.pace, act, 0, tick, at);
        stir(told, dt, (tick - act[1]) * TICK);
        loom(told);
      }
      fall(told);
      const q = told.prize;
      if (q.length) {
        if (!loose && tick >= q[3] - PRIZE)
          loose = [d.x, d.y + LEGENDS[told.kind].size[2] * (told.kind === BIRD ? 0 : 0.8), d.z];
        if (!landed && tick >= q[3]) {
          landed = true;
          s.sound(H.slam, q[0] / 10, q[2] / 10, q[1] / 10, 2);
          for (const c of ['#ffd75a', '#fff7d0', '#ff8a1f']) burst(q[0] / 10, q[2] / 10 + 0.6, q[1] / 10, c, 22, 2.4);
        }
      }
      if (men.length) {
        const me = field.cam.position;
        men = men.filter(m => {
          if (Math.hypot(m.x - me.x, m.z - me.z) > 0.9 || Math.abs(m.y + 1.6 - me.y) > 1.5) return true;
          burst(m.x, m.y + 0.9, m.z, '#ffffff', 40, 1.8);
          s.sound(H.slam, m.x, m.y, m.z, 0.5);
          return false;
        });
      }
    },
    draw(zoom: number) {
      if (!told || !land) return;
      const t = told;
      const eye = field.cam.position;
      const near = (x: number, z: number, far: number) => (x - eye.x) ** 2 + (z - eye.z) ** 2 < (far / zoom) ** 2;
      for (const p of prints) {
        if (near(p.x, p.z, PRINTED) && field.inView(p.x, p.y, p.z, 1)) {
          boxes.light = t.kind === HARE ? GOLDEN : p.light;
          print(r.reset().move(p.x, p.y, p.z).ry(p.yaw).scale(LEGENDS[t.kind].big), t.kind, p.n);
        }
      }
      for (const m of men) {
        if (near(m.x, m.z, 150) && field.inView(m.x, m.y + 1, m.z, 1.4)) {
          boxes.light = m.light;
          snowman(r.reset().move(m.x, m.y, m.z), m.n);
        }
      }
      if (act.length) {
        const w = (tick - act[1]) * TICK;
        draw(t, since, zoom);
        boxes.light = light;
        if (act[0] === STAMP) ringOf(t.kind, w - WIND.stamp);
        else if (act[0] === SPOUT) spray(w);
      }
      since = 0;
      for (const f of falls) {
        const wait = f.at - tick;
        const reach = t.kind === BIRD ? STRUCK : SPLAT;
        if (!field.inView(f.x, f.y + 4, f.z, 30)) continue;
        if (wait > 0) {
          boxes.light = FLASH;
          warning(r.reset().move(f.x, f.y, f.z), clamp01(1 - wait / (WIND.bolts * 60)), reach, s.now());
          boxes.light = light;
        }
        if (t.kind === BIRD) lightning(f);
        else if (f.from && wait > 0) {
          const u = 1 - wait / THROWN;
          r.reset()
            .move(
              mix(f.from[0], f.x, u),
              mix(f.from[1], f.y + 0.6, u) + Math.sin(u * Math.PI) * 7,
              mix(f.from[2], f.z, u),
            )
            .ry(u * 5)
            .rx(u * 9);
          if (t.kind === YETI) snowball(r, 1.5 + u * 0.6, 0);
          else log(r, 1.15);
        } else if (f.from && wait > -90) {
          r.reset().move(f.x, f.y + 0.2 + wait * 0.006, f.z);
          if (t.kind === YETI) {
            for (let i = 0; i < 6; i++)
              r.push()
                .ry(i * 1.05)
                .move(0, 0, 0.7 + (i % 2) * 0.6)
                .up(0.7, 0.4, 0.6, '#f3f7fd')
                .pop();
          } else {
            log(r.ry(f.x), 1.15);
          }
        }
      }
      const q = t.prize;
      if (q.length && tick >= q[3] - PRIZE) {
        const x = q[0] / 10;
        const z = q[1] / 10;
        const y = q[2] / 10;
        const u = clamp01(1 - (q[3] - tick) / PRIZE);
        const from = loose ?? [x, y + 12, z];
        if (field.inView(x, y + 2, z, 8) || u < 1) {
          field.light(x, y + 1, z, NEAR);
          boxes.light = u < 1 ? GOLDEN : NEAR;
          r.reset()
            .move(mix(from[0], x, u), mix(from[1], y, u) + Math.sin(u * Math.PI) * 11, mix(from[2], z, u))
            .ry(x + u * 8);
          if (u < 1) r.rx((1 - u) * 11);
          crate(r, u >= 1);
        }
      }
      if (left) {
        // Its hut, set down behind it and not wanted any more.
        const u = clamp01((tick - left.at) * TICK - 1);
        const k = u * u * (3 - 2 * u);
        const { big } = LEGENDS[HERMIT];
        const back = 0.35 * big + k * 4.8;
        const x = left.x + Math.sin(left.yaw) * back;
        const z = left.z + Math.cos(left.yaw) * back;
        const y = floorAt(land, x, z);
        if (u > 0 && near(x, z, 260) && field.inView(x, y + 2, z, 4)) {
          field.light(x, y + 2, z, NEAR);
          boxes.light = NEAR;
          r.reset()
            .move(x, mix(left.y + 2 * big, Math.abs(y - left.y) < 2 ? y : left.y, k) + Math.sin(u * Math.PI) * 0.8, z)
            .ry(left.yaw)
            .rz(k * 0.07)
            .scale(big);
          hut(r, null, near(x, z, 60) ? 0 : 1, clamp01((tick - left.at - LETS) / 20));
        }
      }
    },
    blocks(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number | null {
      return told && act.length && act[0] !== HIDE ? meetsAny(at, LEGENDS[told.kind], ox, oy, oz, dx, dy, dz) : null;
    },
    pins(): Pin[] {
      const q = told?.prize;
      return q?.length && tick >= q[3] - PRIZE && tick < q[3] + PINNED
        ? [{ x: q[0] / 10, z: q[1] / 10, c: '#ffd34d', kind: 'crate' as const }]
        : [];
    },
  };
}
const NEAR = new Float32Array([0.5, 0.5, 0.5, 1]);
/** Water with the sun in it. */ const WET = new Float32Array([0.85, 0.95, 1, 1]);
