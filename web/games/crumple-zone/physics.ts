// How cars drive, collide and come apart. The server runs this for everyone, and each browser runs it ahead of the server to
// hide lag, so it depends on nothing but what it is given: no luck and no clock. What a hit does to a car is in damage.ts.
import type { Arena } from './arenas.ts';
import { AXLE, BINS, HALF_L, HALF_W, LOOSE, OUTLINE, PART, PARTS, TRACK, WHEELS, WHEEL_AT, WHEEL_R, zoneAt, type Car, type Zone } from './car.ts';
import { WALL_GIVE, giveAt, impact, landing, massOf, type Broke } from './damage.ts';
import { PIT, height, inside, slope, solids, surface } from './ground.ts';
import { CREDIT, type Bale, type Control } from './rules.ts';
import { clamp } from '../../kit/math.ts';

export type { Control };
export type Rules = { damage: number; edge: number };
export type Hit =
  | { e: 'crash'; a: number; b: number; x: number; y: number; z: number; n: number; da: number; db: number; za: Zone; zb: Zone | null; tbone: boolean }
  | { e: 'hurt'; id: number; by: number; n: number }
  | { e: 'part'; id: number; part: number; x: number; y: number; z: number; vx: number; vy: number; vz: number }
  | { e: 'glass'; id: number; part: number; x: number; y: number; z: number }
  | { e: 'wreck'; id: number; by: number; fell: boolean }
  | { e: 'scrape'; id: number; x: number; y: number; z: number; n: number }
  | { e: 'skid'; id: number; x: number; y: number; n: number }
  | { e: 'land'; id: number; n: number }
  | { e: 'bale'; x: number; y: number; n: number };

export const IDLE: Control = { dx: 0, dy: 0, hb: false, horn: false };
export const G = 9.8;
/** Each tick is cut into this many, so that nothing passes through anything at derby speeds. */
const SUB = 2;
/** Top speeds and how hard it pulls away, forward and in reverse. */
export const TOP = 22.5, REVERSE = 10, PULL = 7.5, PULL_BACK = 4.8;
/** Grip on dry dirt, and how much mud and oil take away. */
const MU = 0.95, MUD_GRIP = 0.45, OIL_GRIP = 0.74;
/** Steering lock at a standstill, and the speed at which it has halved. */
const LOCK = 0.6, LOCK_HALF = 10;
/** Bounciness of a car hitting a car or a wall, and the friction of metal sliding on either. */
const BOUNCE = 0.2, RUB = 0.32, WALL_RUB = 0.45;
/** Closing speed below which a touch is a push: nothing gets hurt and nobody is blamed. */
export const BUMP = 1.8;
/** Hay bales. */
export const BALE_R = 0.8, BALE_M = 250;
/** How far out a wall's face is from its line. */
const WALL_R = 0.2;
/** Seconds a car takes to drop into the pit before it's gone. */
export const FALL = 1.5;
/** The radiator, once it boils, cooks the engine this fast, down to this. */
const COOK = 0.01, COOKED = 0.05;
/** How much more the rear tyres grip under full throttle, as the car squats onto them. */
const SQUAT = 0.3;
/** How hard a bare hub drags along the ground, against the weight on it. */
const HUB = 0.38;
/** Turn is how many beats the engine has made; sounds and misfires follow it. */
const IDLE_REV = 5, REV = 2.2;
/** Every car's moment of inertia is its mass times this. */
const INERTIA = (4 * HALF_L * HALF_L + 4 * HALF_W * HALF_W) / 12;

export const newCar = (id: number, at: { x: number; y: number; h: number }): Car => ({
  id, on: true, x: at.x, y: at.y, z: 0, vx: 0, vy: 0, vz: 0, h: at.h, w: 0, roll: 0, pitch: 0, air: false,
  engine: 1, radiator: 1, roof: 0, crush: Array(BINS).fill(0), parts: Array(PARTS.length).fill(1), wrecked: 0, fall: 0, last: 0, since: 99, turn: 0,
});
/** Forward speed, negative in reverse. */
export const speedOf = (c: Car) => c.vx * Math.cos(c.h) + c.vy * Math.sin(c.h);
/** In the arena, running and on firm ground. */
export const alive = (c: Car) => c.on && c.engine > 0 && c.fall === 0;
/** How much a missing or bent wheel slows the car's top speed. */
function topFactor(c: Car) {
  let f = 1;
  for (const p of WHEELS) f *= c.parts[p] <= 0 ? 0.78 : 1 - 0.12 * (1 - c.parts[p]);
  return f;
}
/** How far the front wheels may turn each way (left, right), less where the front corners are crushed back into them. */
export function lockOf(c: Car, speed = speedOf(c)): [left: number, right: number] {
  const base = LOCK / (1 + Math.abs(speed) / LOCK_HALF);
  let fl = 0, fr = 0;
  for (const i of [1, 2, 3, 4]) { fl = Math.max(fl, c.crush[i]); fr = Math.max(fr, c.crush[BINS - i]); }
  const limit = (crush: number, wheel: number) => (1 - 0.65 * clamp(crush / 0.45, 0, 1)) * (wheel <= 0 ? 0.3 : 1);
  return [base * limit(fl, c.parts[PART.wheelFL]), base * limit(fr, c.parts[PART.wheelFR])];
}
/** The angle the front wheels are turned to, left positive, for steering `dx` (right positive). Includes the toe of bent ones. */
export function steerOf(c: Car, dx: number) {
  const [l, r] = lockOf(c), s = -dx * (dx < 0 ? l : r);
  // A bent wheel toes out and pulls the car its way. A missing one leaves the hub to dig in on that side.
  const pull = (p: number) => (c.parts[p] <= 0 ? 0.1 : 0.04 * (1 - c.parts[p]));
  return s + pull(PART.wheelFL) - pull(PART.wheelFR);
}
/** Engine power from 0 to 1 just now: less as it wears, and a dying one misfires. */
export function powerOf(c: Car) {
  if (!alive(c)) return 0;
  let p = 0.6 + 0.4 * c.engine;
  if (c.engine < 0.3) { const s = Math.sin(c.turn * 5.1) + 0.6 * Math.sin(c.turn * 1.7); if (s > 1 - (0.3 - c.engine) * 3) p *= 0.05; }
  return p;
}
/** Whether the radiator has gone, so the engine is boiling. */
export const boiling = (c: Car) => c.radiator < LOOSE;

const sat = (x: number) => x / Math.sqrt(1 + x * x);

/** The car's outline in the world, crush and all, as x, y pairs going round to the left from the nose. */
function shapeOf(c: Car, out: Float64Array) {
  const cs = Math.cos(c.h), sn = Math.sin(c.h);
  for (let i = 0; i < BINS; i++) {
    const o = OUTLINE[i], d = c.crush[i], lx = o.x - o.nx * d, ly = o.y - o.ny * d;
    out[i * 2] = c.x + lx * cs - ly * sn; out[i * 2 + 1] = c.y + lx * sn + ly * cs;
  }
  return out;
}
/** A world point in a car's own frame. */
function local(c: Car, x: number, y: number): [number, number] {
  const cs = Math.cos(c.h), sn = Math.sin(c.h), dx = x - c.x, dy = y - c.y;
  return [dx * cs + dy * sn, -dx * sn + dy * cs];
}

type World = { a: Arena; rules: Rules; hits: Hit[]; scraped: Set<number>; skidded: Set<number>; beats: Map<number, number> };
/** Sparks and skids are said only every few beats of each car's engine, so as not to flood. */
function due(w: World, c: Car, said: Set<number>) {
  if (said.has(c.id)) return false;
  const was = w.beats.get(c.id) ?? c.turn;
  if (Math.floor(was / 1.5) === Math.floor(c.turn / 1.5)) return false;
  said.add(c.id);
  return true;
}

/** One tick of everything: cars, bales, every hit between them. Moves them in place and says what happened. */
export function step(arena: Arena, cars: Car[], bales: Bale[], control: (id: number) => Control, rules: Rules, dt: number): Hit[] {
  const w: World = { a: arena, rules, hits: [], scraped: new Set(), skidded: new Set(), beats: new Map(cars.map(c => [c.id, c.turn])) };
  const h = dt / SUB, shapes = cars.map(() => new Float64Array(BINS * 2));
  for (let s = 0; s < SUB; s++) {
    for (const c of cars) if (c.on) move(w, c, control(c.id), h);
    for (let i = bales.length - 1; i >= 0; i--) if (!roll(w, bales[i], h)) bales.splice(i, 1);
    for (let i = 0; i < cars.length; i++) if (cars[i].on) shapeOf(cars[i], shapes[i]);
    for (let i = 0; i < cars.length; i++) {
      const a = cars[i];
      if (!a.on) continue;
      for (let j = i + 1; j < cars.length; j++) { const b = cars[j]; if (b.on) carCar(w, a, b, shapes[i], shapes[j]); }
      carWalls(w, a, shapes[i]);
      for (const b of bales) carBale(w, a, b, shapes[i]);
    }
    for (let i = 0; i < bales.length; i++) { for (let j = i + 1; j < bales.length; j++) baleBale(bales[i], bales[j]); baleWalls(w, bales[i]); }
  }
  for (const c of cars) settle(w, c, dt);
  return w.hits;
}

/** After a tick: the engine cooks, a dead one stops, and blame wears off. */
function settle(w: World, c: Car, dt: number) {
  c.since += dt;
  if (!c.on) return;
  if (c.engine > 0 && boiling(c) && c.engine > COOKED) c.engine = Math.max(COOKED, c.engine - COOK * dt * w.rules.damage);
  if (c.engine <= 0 && !c.wrecked && c.fall === 0) { c.engine = 0; c.wrecked = 1e-3; w.hits.push({ e: 'wreck', id: c.id, by: c.since < CREDIT ? c.last : 0, fell: false }); }
  else if (c.wrecked) c.wrecked += dt;
}

/** Drives, flies or falls a car for `h` seconds. */
function move(w: World, c: Car, k: Control, h: number) {
  const { a, rules } = w;
  if (c.fall > 0) return falling(w, c, h);
  if (c.air) {
    c.vz -= G * h; c.x += c.vx * h; c.y += c.vy * h; c.z += c.vz * h; c.h += c.w * h; c.w *= 1 - 0.4 * h;
    c.pitch = clamp(c.pitch + 0.22 * h, -0.5, 0.5);
    const g = height(a, c.x, c.y, rules.edge);
    if (g <= PIT) { c.fall = h; return; }
    if (c.z <= g) {
      const [sx, sy] = slope(a, c.x, c.y, rules.edge), hit = -c.vz + (c.vx * sx + c.vy * sy);
      c.z = g; c.vz = 0; c.air = false;
      if (hit > 2) w.hits.push({ e: 'land', id: c.id, n: hit });
      const n = landing(c, hit, rules.damage);
      if (n > 0.01) w.hits.push({ e: 'hurt', id: c.id, by: 0, n });
      // The springs take it: the nose dips and comes back.
      c.pitch = clamp(c.pitch * 0.3 + hit * 0.012, -0.3, 0.3);
    }
    return;
  }
  const m = massOf(c), I = m * INERTIA, cs = Math.cos(c.h), sn = Math.sin(c.h);
  const fwd = c.vx * cs + c.vy * sn, speed = Math.abs(fwd), running = alive(c);
  c.turn += h * (running ? IDLE_REV + speed * REV : 0);
  // ---- what the driver asks for ----
  const gas = k.dy < 0 ? -k.dy : 0, brake = k.dy > 0 ? k.dy : 0;
  let throttle = 0, braking = 0;
  if (gas) { if (fwd < -0.6) braking = gas; else throttle = gas; }
  if (brake) { if (fwd > 0.6) braking = brake; else throttle = -brake; }
  const power = powerOf(c), top = throttle > 0 ? TOP * topFactor(c) : REVERSE;
  const ratio = throttle > 0 ? fwd / top : -fwd / top, fade = Math.max(0, 1 - Math.max(0, ratio) ** 2);
  const drive = running ? throttle * power * m * (throttle > 0 ? PULL : PULL_BACK) * fade : 0;
  const steer = running ? steerOf(c, k.dx) : 0;
  const rear = -0.03 * ((1 - c.parts[PART.wheelRL]) - (1 - c.parts[PART.wheelRR]));
  // ---- the tyres ----
  let fx = 0, fy = 0, tq = 0, sliding = 0;
  const N = m * G / 4, stop = (m / 4) * 0.4 / h;
  for (let i = 0; i < 4; i++) {
    const [wx, wy] = WHEEL_AT[i], rx = wx * cs - wy * sn, ry = wx * sn + wy * cs, px = c.vx - c.w * ry, py = c.vy + c.w * rx;
    const cond = c.parts[WHEELS[i]], s = surface(a, c.x + rx, c.y + ry), mu = MU * (1 - MUD_GRIP * s.mud) * (1 - OIL_GRIP * s.oil);
    let Fx: number, Fy: number;
    if (cond <= 0) {
      // No wheel: the hub digs in and drags, whichever way the corner is going.
      const v = Math.hypot(px, py), f = HUB * N * Math.min(1, v / 0.4);
      Fx = v > 1e-6 ? -px / v * f : 0; Fy = v > 1e-6 ? -py / v * f : 0;
      if (v > 2 && due(w, c, w.scraped)) w.hits.push({ e: 'scrape', id: c.id, x: c.x + rx, y: c.y + ry, z: c.z + 0.1, n: v });
    } else {
      const front = i < 2, back = i >= 2, wob = (1 - cond) * 0.07 * Math.sin(c.turn * 2.7 + i * 1.3);
      const ang = c.h + (front ? steer : rear) + wob, fc = Math.cos(ang), fs = Math.sin(ang);
      const vf = px * fc + py * fs, vl = -px * fs + py * fc, held = back && k.hb;
      let lat = -mu * N * sat(vl / (0.6 + 0.09 * Math.abs(vf))) * (held ? 0.4 : 1);
      // What slows the wheel: rolling, mud, brakes, the handbrake, a dead engine left in gear.
      const resist = 110 + 230 * s.mud ** 1.5 * Math.abs(vf) + (braking ? 0.85 * braking * mu * N : 0) + (held ? 0.9 * mu * N : 0) + (!running ? 0.25 * mu * N : throttle === 0 && back ? 150 : 0);
      let lon = (back ? drive / 2 : 0) - clamp(vf * stop, -resist, resist);
      // Weight goes back onto the driven wheels as it pulls away.
      const most = mu * N * (back && throttle > 0 ? 1 + SQUAT * throttle : 1), want = Math.hypot(lat, lon);
      if (want > most) { lat *= most / want; lon *= most / want; }
      if (Math.abs(vl) > 2.2 || held && Math.abs(vf) > 4 || want > most * 1.08 && Math.abs(vf) > 2) sliding = Math.max(sliding, Math.abs(vl) + (want > most ? 2 : 0));
      Fx = lon * fc - lat * fs; Fy = lon * fs + lat * fc;
    }
    fx += Fx; fy += Fy; tq += rx * Fy - ry * Fx;
  }
  if (sliding && speed > 3 && due(w, c, w.skidded)) w.hits.push({ e: 'skid', id: c.id, x: c.x, y: c.y, n: sliding });
  // ---- air, and the slope of the ground ----
  const v = Math.hypot(c.vx, c.vy), [sx, sy] = slope(a, c.x, c.y, rules.edge), tilt = 1 / Math.sqrt(1 + sx * sx + sy * sy);
  fx += -0.9 * v * c.vx - m * G * sx * tilt; fy += -0.9 * v * c.vy - m * G * sy * tilt;
  c.vx += fx / m * h; c.vy += fy / m * h; c.w += tq / I * h;
  c.x += c.vx * h; c.y += c.vy * h; c.h += c.w * h;
  // ---- up and down ----
  const g = height(a, c.x, c.y, rules.edge);
  if (g <= PIT) { c.fall = h; c.air = true; return; }
  // The ground falling away faster than gravity could follow it is a jump.
  const follow = (g - c.z) / h;
  if (follow < c.vz - G * h - 0.5) { c.air = true; c.vz -= G * h; c.z += c.vz * h; }
  else { c.vz = Math.min(follow, 6); c.z = g; }
  // ---- how it sits: on the ground's slope, lower where a wheel is gone, leaning into turns and nodding when it brakes ----
  const fwd2 = c.vx * Math.cos(c.h) + c.vy * Math.sin(c.h), zs = [0, 1, 2, 3].map(i => {
    const [wx, wy] = WHEEL_AT[i], gz = height(a, c.x + wx * Math.cos(c.h) - wy * Math.sin(c.h), c.y + wx * Math.sin(c.h) + wy * Math.cos(c.h), rules.edge);
    return (gz <= PIT ? g - 1 : gz) - (c.parts[WHEELS[i]] <= 0 ? WHEEL_R * 0.85 : 0);
  });
  const pitch = Math.atan2((zs[2] + zs[3]) / 2 - (zs[0] + zs[1]) / 2, 2 * AXLE) + clamp(-(fwd2 - fwd) / h * 0.006, -0.06, 0.06);
  const lean = Math.atan2((zs[0] + zs[2]) / 2 - (zs[1] + zs[3]) / 2, 2 * TRACK) + clamp(fwd2 * c.w * 0.008, -0.08, 0.08);
  const f = Math.min(1, h * 12);
  c.pitch += (pitch - c.pitch) * f; c.roll += (lean - c.roll) * f;
}

/** Over the edge: it tips the way it went and drops into the pit, and then it's gone. */
function falling(w: World, c: Car, h: number) {
  c.fall += h; c.vz -= G * h; c.x += c.vx * h; c.y += c.vy * h; c.z += c.vz * h; c.h += c.w * h;
  const r = Math.hypot(c.x, c.y) || 1, [ox, oy] = local(c, c.x + c.x / r, c.y + c.y / r);
  c.pitch = clamp(c.pitch + ox * 1.6 * h, -1.5, 1.5); c.roll = clamp(c.roll - oy * 1.6 * h, -1.5, 1.5);
  if (c.fall >= FALL) {
    c.on = false; c.vx = c.vy = c.vz = c.w = 0;
    w.hits.push({ e: 'wreck', id: c.id, by: c.since < CREDIT ? c.last : 0, fell: true });
  }
}

/** Velocity of a point on a car, and pushing it there. */
const pointV = (c: Car, rx: number, ry: number): [number, number] => [c.vx - c.w * ry, c.vy + c.w * rx];
function push(c: Car, m: number, I: number, rx: number, ry: number, jx: number, jy: number) {
  c.vx += jx / m; c.vy += jy / m; c.w += (rx * jy - ry * jx) / I;
}

/** Bends a car where it was hit and says what came of it. `px`, `py` is the world point; `ox`, `oy` the way it was pushed. */
function bend(w: World, c: Car, px: number, py: number, kj: number, narrow: boolean, by: number, ox: number, oy: number): number {
  const [lx, ly] = local(c, px, py), { n, broke } = impact(c, lx, ly, kj, narrow, w.rules.damage);
  if (n > 0.01) w.hits.push({ e: 'hurt', id: c.id, by, n });
  for (const b of broke) say(w, c, b, ox, oy);
  return n;
}
/** A part flying off, or glass going, in the world. */
function say(w: World, c: Car, b: Broke, ox: number, oy: number) {
  const cs = Math.cos(c.h), sn = Math.sin(c.h), x = c.x + b.lx * cs - b.ly * sn, y = c.y + b.lx * sn + b.ly * cs, z = c.z + b.lz;
  if (b.e === 'glass') { w.hits.push({ e: 'glass', id: c.id, part: b.part, x, y, z }); return; }
  // Flung off away from the car's middle, and the way the hit pushed it.
  const d = Math.hypot(b.lx, b.ly) || 1, outx = (b.lx * cs - b.ly * sn) / d, outy = (b.lx * sn + b.ly * cs) / d;
  w.hits.push({ e: 'part', id: c.id, part: b.part, x, y, z, vx: c.vx + (outx * 0.6 + ox * 0.4) * b.push, vy: c.vy + (outy * 0.6 + oy * 0.4) * b.push, vz: 1.5 + b.push * 0.35 });
}

// ---- cars against cars ----
type Contact = { depth: number; nx: number; ny: number; px: number; py: number; narrow: boolean };
/** How far two outlines overlap projected on an axis, and the deepest point. Separating axes over every edge of both. */
function overlap(A: Float64Array, B: Float64Array, ax: number, ay: number, bx: number, by: number): Contact | null {
  let best = Infinity, nx = 0, ny = 0, fromA = true;
  for (const [P, Q, isA] of [[A, B, true], [B, A, false]] as const) {
    for (let i = 0; i < BINS; i++) {
      const j = (i + 1) % BINS, ex = P[j * 2] - P[i * 2], ey = P[j * 2 + 1] - P[i * 2 + 1], len = Math.hypot(ex, ey);
      if (len < 1e-4) continue;
      const ux = ey / len, uy = -ex / len;
      let p0 = Infinity, p1 = -Infinity, q0 = Infinity, q1 = -Infinity;
      for (let k = 0; k < BINS; k++) {
        const pp = P[k * 2] * ux + P[k * 2 + 1] * uy, qq = Q[k * 2] * ux + Q[k * 2 + 1] * uy;
        if (pp < p0) p0 = pp; if (pp > p1) p1 = pp; if (qq < q0) q0 = qq; if (qq > q1) q1 = qq;
      }
      const o = Math.min(p1 - q0, q1 - p0);
      if (o <= 0) return null;
      if (o < best - 1e-9) { best = o; nx = ux; ny = uy; fromA = isA; }
    }
  }
  // Point the normal from A to B.
  if ((bx - ax) * nx + (by - ay) * ny < 0) { nx = -nx; ny = -ny; }
  // The deepest points of whichever outline didn't give the axis: the most of B toward A, or the most of A toward B.
  const inc = fromA ? B : A, sign = fromA ? 1 : -1;
  let lo = Infinity;
  for (let k = 0; k < BINS; k++) lo = Math.min(lo, (inc[k * 2] * nx + inc[k * 2 + 1] * ny) * sign);
  let px = 0, py = 0, count = 0;
  for (let k = 0; k < BINS; k++) if ((inc[k * 2] * nx + inc[k * 2 + 1] * ny) * sign < lo + 0.06) { px += inc[k * 2]; py += inc[k * 2 + 1]; count++; }
  return { depth: best, nx, ny, px: px / count, py: py / count, narrow: count < 2 };
}

const REACH = Math.hypot(HALF_L, HALF_W) + 0.1;
function carCar(w: World, A: Car, B: Car, sa: Float64Array, sb: Float64Array) {
  const dx = B.x - A.x, dy = B.y - A.y;
  if (dx * dx + dy * dy > 4 * REACH * REACH || Math.abs(A.z - B.z) > 1.2 || A.fall > 0.3 || B.fall > 0.3) return;
  const c = overlap(sa, sb, A.x, A.y, B.x, B.y);
  if (!c) return;
  const { nx, ny, px, py } = c, ma = massOf(A), mb = massOf(B), Ia = ma * INERTIA, Ib = mb * INERTIA;
  const rax = px - A.x, ray = py - A.y, rbx = px - B.x, rby = py - B.y;
  const [vax, vay] = pointV(A, rax, ray), [vbx, vby] = pointV(B, rbx, rby), rvx = vbx - vax, rvy = vby - vay, vn = rvx * nx + rvy * ny;
  // Push them apart, the lighter further.
  const fix = Math.min(0.4, Math.max(0, c.depth - 0.005)) / (1 / ma + 1 / mb);
  A.x -= nx * fix / ma; A.y -= ny * fix / ma; B.x += nx * fix / mb; B.y += ny * fix / mb;
  if (vn >= 0) return;
  const cna = rax * ny - ray * nx, cnb = rbx * ny - rby * nx, K = 1 / ma + 1 / mb + cna * cna / Ia + cnb * cnb / Ib, j = -(1 + BOUNCE) * vn / K;
  push(A, ma, Ia, rax, ray, -nx * j, -ny * j); push(B, mb, Ib, rbx, rby, nx * j, ny * j);
  // Metal rubbing along metal.
  let tx = rvx - vn * nx, ty = rvy - vn * ny;
  const vt = Math.hypot(tx, ty);
  if (vt > 1e-4) {
    tx /= vt; ty /= vt;
    const cta = rax * ty - ray * tx, ctb = rbx * ty - rby * tx, Kt = 1 / ma + 1 / mb + cta * cta / Ia + ctb * ctb / Ib, jt = Math.min(vt / Kt, RUB * j);
    push(A, ma, Ia, rax, ray, tx * jt, ty * jt); push(B, mb, Ib, rbx, rby, -tx * jt, -ty * jt);
    if (vt > 3 && due(w, A, w.scraped)) w.hits.push({ e: 'scrape', id: A.id, x: px, y: py, z: (A.z + B.z) / 2 + 0.6, n: vt });
  }
  const closing = -vn;
  if (closing < BUMP) return;
  A.last = B.id; B.last = A.id; A.since = B.since = 0;
  // The energy the crash took out of them, shared by how much each gives where it was hit.
  const kj = 0.5 / K * closing * closing * (1 - BOUNCE * BOUNCE) / 1000;
  const [lax, lay] = local(A, px, py), [lbx, lby] = local(B, px, py), ga = giveAt(lax, lay), gb = giveAt(lbx, lby);
  const za = zoneAt(Math.atan2(lay, lax)), zb = zoneAt(Math.atan2(lby, lbx));
  const na = bend(w, A, px, py, kj * ga / (ga + gb), c.narrow, B.id, -nx, -ny), nb = bend(w, B, px, py, kj * gb / (ga + gb), c.narrow, A.id, nx, ny);
  if (Math.max(na, nb) < 0.01 && kj < 2) return;
  // Whoever brought more of the closing speed did the hitting.
  const aIn = vax * nx + vay * ny, bIn = -(vbx * nx + vby * ny), aHits = aIn >= bIn;
  const [hit, got, zh, zg] = aHits ? [A, B, za, zb] : [B, A, zb, za];
  const tbone = zg === 'side' && (zh === 'front' || zh === 'frontCorner') && Math.abs(Math.sin(hit.h - got.h)) > 0.55;
  w.hits.push({ e: 'crash', a: hit.id, b: got.id, x: px, y: py, z: (A.z + B.z) / 2 + 0.6, n: Math.max(na, nb), da: aHits ? na : nb, db: aHits ? nb : na, za: zh, zb: zg, tbone });
}

// ---- cars against walls, wall corners and posts ----
/** A car hits something that doesn't move, at a world point, pushed out along n by `depth`. */
function solid(w: World, c: Car, px: number, py: number, nx: number, ny: number, depth: number, give: number, narrow: boolean, rub: number) {
  c.x += nx * Math.min(depth, 0.5); c.y += ny * Math.min(depth, 0.5);
  const m = massOf(c), I = m * INERTIA, rx = px - c.x, ry = py - c.y, [vx, vy] = pointV(c, rx, ry), vn = vx * nx + vy * ny;
  if (vn >= 0) return;
  const cn = rx * ny - ry * nx, K = 1 / m + cn * cn / I, j = -(1 + BOUNCE) * vn / K;
  push(c, m, I, rx, ry, nx * j, ny * j);
  let tx = vx - vn * nx, ty = vy - vn * ny;
  const vt = Math.hypot(tx, ty);
  if (vt > 1e-4) {
    tx /= vt; ty /= vt;
    const ct = rx * ty - ry * tx, jt = Math.min(vt / (1 / m + ct * ct / I), rub * j);
    push(c, m, I, rx, ry, -tx * jt, -ty * jt);
    if (vt > 3 && give < 1 && due(w, c, w.scraped)) w.hits.push({ e: 'scrape', id: c.id, x: px, y: py, z: c.z + 0.5, n: vt });
  }
  if (-vn < BUMP) return;
  const [lx, ly] = local(c, px, py), g = giveAt(lx, ly), kj = 0.5 / K * vn * vn * (1 - BOUNCE * BOUNCE) / 1000 * g / (g + give);
  const n = bend(w, c, px, py, kj, narrow, 0, nx, ny);
  if (n > 0.01 || kj > 3) w.hits.push({ e: 'crash', a: c.id, b: 0, x: px, y: py, z: c.z + 0.5, n, da: n, db: 0, za: zoneAt(Math.atan2(ly, lx)), zb: null, tbone: false });
}

function carWalls(w: World, c: Car, s: Float64Array) {
  if (c.fall > 0.3 || c.z > 1.6) return;
  const { segs, corners } = solids(w.a);
  for (const g of segs) {
    // Far from this piece of wall: skip it.
    const mx = Math.max(g.ax, g.bx) + REACH, nx0 = Math.min(g.ax, g.bx) - REACH, my = Math.max(g.ay, g.by) + REACH, ny0 = Math.min(g.ay, g.by) - REACH;
    if (c.x > mx || c.x < nx0 || c.y > my || c.y < ny0) continue;
    const ux = (g.bx - g.ax) / g.len, uy = (g.by - g.ay) / g.len;
    let deepest = 0, at = -1, nx = g.nx, ny = g.ny;
    for (let k = 0; k < BINS; k++) {
      const vx = s[k * 2] - g.ax, vy = s[k * 2 + 1] - g.ay, t = vx * ux + vy * uy;
      if (t < 0 || t > g.len) continue;
      let d = vx * g.nx + vy * g.ny;
      // A wall that isn't a loop is solid either side.
      let sx = g.nx, sy = g.ny;
      if (g.both && d < 0) { d = -d; sx = -sx; sy = -sy; }
      if (d < WALL_R && d > -2.5 && WALL_R - d > deepest) { deepest = WALL_R - d; at = k; nx = sx; ny = sy; }
    }
    if (at >= 0) solid(w, c, s[at * 2], s[at * 2 + 1], nx, ny, deepest, WALL_GIVE[g.kind], false, g.kind === 'tyres' ? 0.6 : WALL_RUB);
  }
  for (const k of corners) {
    const dx = k.x - c.x, dy = k.y - c.y;
    if (dx * dx + dy * dy > REACH * REACH) continue;
    const [nx, ny, depth] = into(s, k.x, k.y, WALL_R);
    if (depth > 0) solid(w, c, k.x, k.y, -nx, -ny, depth, WALL_GIVE[k.kind], true, WALL_RUB);
  }
  for (const p of w.a.posts) {
    const dx = p.x - c.x, dy = p.y - c.y;
    if (dx * dx + dy * dy > (REACH + p.r) ** 2) continue;
    const [nx, ny, depth, px, py] = into(s, p.x, p.y, p.r);
    if (depth > 0) solid(w, c, px, py, -nx, -ny, depth, WALL_GIVE[p.kind], p.r < 2.5, p.kind === 'tyres' ? 0.6 : WALL_RUB);
  }
}
/**
 * How far a circle at x, y of radius r is into an outline: the way from the outline toward the circle's middle, how deep,
 * and the point on the outline nearest it. Depth is 0 or less when they don't touch.
 */
function into(s: Float64Array, x: number, y: number, r: number): [nx: number, ny: number, depth: number, px: number, py: number] {
  let best = Infinity, bx = 0, by = 0, inside = false;
  for (let i = 0, j = BINS - 1; i < BINS; j = i++) {
    const ax = s[j * 2], ay = s[j * 2 + 1], ex = s[i * 2] - ax, ey = s[i * 2 + 1] - ay, l2 = ex * ex + ey * ey || 1;
    const t = clamp(((x - ax) * ex + (y - ay) * ey) / l2, 0, 1), qx = ax + ex * t, qy = ay + ey * t, d = (x - qx) ** 2 + (y - qy) ** 2;
    if (d < best) { best = d; bx = qx; by = qy; }
    if ((s[i * 2 + 1] > y) !== (ay > y) && x < (ax - s[i * 2]) * (y - s[i * 2 + 1]) / (ay - s[i * 2 + 1]) + s[i * 2]) inside = !inside;
  }
  const d = Math.sqrt(best);
  if (d < 1e-6) return [1, 0, r, bx, by];
  // Inside the outline, the way out is from the circle's middle to the nearest edge.
  return inside ? [(bx - x) / d, (by - y) / d, r + d, bx, by] : [(x - bx) / d, (y - by) / d, r - d, bx, by];
}

// ---- hay bales ----
/** A bale rolls to a stop, down slopes, and drops into the pit. False once it has gone. */
function roll(w: World, b: Bale, h: number) {
  const { a, rules } = w;
  if (!inside(a, b.x, b.y, rules.edge)) return false;
  const v = Math.hypot(b.vx, b.vy), s = surface(a, b.x, b.y), slow = (2.2 + 6 * s.mud) * h, [sx, sy] = slope(a, b.x, b.y, rules.edge);
  if (v > 1e-6) { const f = Math.max(0, v - slow) / v; b.vx *= f; b.vy *= f; }
  b.vx -= G * sx * 0.6 * h; b.vy -= G * sy * 0.6 * h;
  b.x += b.vx * h; b.y += b.vy * h;
  if (v > 0.4) b.h = Math.atan2(b.vy, b.vx) + Math.PI / 2;
  return true;
}
function carBale(w: World, c: Car, b: Bale, s: Float64Array) {
  const dx = b.x - c.x, dy = b.y - c.y;
  if (dx * dx + dy * dy > (REACH + BALE_R) ** 2 || c.z > 1.4 || c.fall > 0.3) return;
  const [nx, ny, depth, px, py] = into(s, b.x, b.y, BALE_R);
  if (depth <= 0) return;
  const m = massOf(c), I = m * INERTIA, fix = Math.min(depth, 0.5) / (1 / m + 1 / BALE_M);
  c.x -= nx * fix / m; c.y -= ny * fix / m; b.x += nx * fix / BALE_M; b.y += ny * fix / BALE_M;
  const rx = px - c.x, ry = py - c.y, [vx, vy] = pointV(c, rx, ry), vn = (b.vx - vx) * nx + (b.vy - vy) * ny;
  if (vn >= 0) return;
  const cn = rx * ny - ry * nx, K = 1 / m + 1 / BALE_M + cn * cn / I, j = -(1 + 0.3) * vn / K;
  push(c, m, I, rx, ry, -nx * j, -ny * j); b.vx += nx * j / BALE_M; b.vy += ny * j / BALE_M;
  if (-vn < 3) return;
  w.hits.push({ e: 'bale', x: b.x, y: b.y, n: -vn });
  const [lx, ly] = local(c, px, py), g = giveAt(lx, ly);
  bend(w, c, px, py, 0.5 / K * vn * vn / 1000 * g / (g + WALL_GIVE.bale), false, 0, -nx, -ny);
}
function baleBale(a: Bale, b: Bale) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
  if (d >= BALE_R * 2) return;
  const nx = d > 1e-6 ? dx / d : 1, ny = d > 1e-6 ? dy / d : 0, o = (BALE_R * 2 - d) / 2;
  a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
  const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (vn < 0) { const j = -1.3 * vn / 2; a.vx -= nx * j; a.vy -= ny * j; b.vx += nx * j; b.vy += ny * j; }
}
function baleWalls(w: World, b: Bale) {
  for (const g of solids(w.a).segs) {
    const ux = (g.bx - g.ax) / g.len, uy = (g.by - g.ay) / g.len, vx = b.x - g.ax, vy = b.y - g.ay, t = vx * ux + vy * uy;
    if (t < 0 || t > g.len) continue;
    let d = vx * g.nx + vy * g.ny, nx = g.nx, ny = g.ny;
    if (g.both && d < 0) { d = -d; nx = -nx; ny = -ny; }
    if (d >= BALE_R + WALL_R || d < -2) continue;
    b.x += nx * (BALE_R + WALL_R - d); b.y += ny * (BALE_R + WALL_R - d);
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= 1.3 * vn * nx; b.vy -= 1.3 * vn * ny; }
  }
  for (const p of w.a.posts) {
    const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy);
    if (d >= p.r + BALE_R) continue;
    const nx = d > 1e-6 ? dx / d : 1, ny = d > 1e-6 ? dy / d : 0;
    b.x = p.x + nx * (p.r + BALE_R); b.y = p.y + ny * (p.r + BALE_R);
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= 1.3 * vn * nx; b.vy -= 1.3 * vn * ny; }
  }
}
