// The pals that don't go on four legs: a duck with her ducklings in a row behind her, a parrot, and a crab that lives
// in a teacup. The birds are wildlife's own (wildlife/fowl.ts), dressed up a little.
import { angle } from '../../../kit/math.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { GLINT, INK, SIDES, blocks, clamp01, mix, nowAndThen, type Block, type Pose } from '../wildlife/bones.ts';
import { bird, chickOf, duckOf, macawOf, type Bird } from '../wildlife/fowl.ts';
import type { Look } from './body.ts';
import { ABOARD, GLADLY, MOPES, SHAKES, SHOULDER, type Pal } from './pal.ts';
import { DUCK, HOP, KINDS, LIE, LOOK, PARROT, SIT, SLEEP, SNIFF, SPIN } from './kinds.ts';
import type { About } from './moves.ts';

/** One duckling: where it is, how far it has gone, and what it is hopping up or down from. */
type Chick = { x: number; y: number; z: number; yaw: number; s: number; v: number; from: number; hop: number };
export type Wee = {
  s: number;
  v: number;
  go: number;
  spread: number;
  down: number;
  lie: number;
  alert: number;
  turn: number;
  lean: number;
  climb: number;
  tilt: number;
  yaw: number;
  y: number;
  vy: number;
  fresh: boolean;
  /** How much it is saying something, or snapping. */
  says: number;
  brood: Chick[];
};
export const newWee = (): Wee => ({
  s: 0,
  v: 0,
  go: 0,
  spread: 0,
  down: 0,
  lie: 0,
  alert: 0,
  turn: 0,
  lean: 0,
  climb: 0,
  tilt: 0,
  yaw: 0,
  y: 0,
  vy: 0,
  fresh: true,
  says: 0,
  brood: [],
});

const back = (b: Bird, more: (r: Rig, p: Pose) => void): Bird => ({
  ...b,
  head(r, p) {
    b.head(r, p);
    if (p.far < 2) more(r, p);
  },
});
/** What the bird being drawn has to say, 0 to 1. */
let talk = 0;
const DUCKS: readonly Bird[] = [
  duckOf('#8a6544', '#b48d62', '#a37b52', '#8a6544', null, '#e59038'),
  // A straw hat, for the sun.
  back(duckOf('#f4f1ea', '#ffffff', '#ffffff', '#ffffff', null, '#ff9d2e'), r =>
    r
      .move(0, 0.125, -0.01)
      .rz(0.1)
      .box(0.27, 0.022, 0.27, '#f0cd78')
      .box(0.15, 0.075, 0.15, '#f6d98d', 0, 0.045, 0)
      .box(0.156, 0.028, 0.156, '#4f8fe0', 0, 0.026, 0)
      .box(0.045, 0.045, 0.02, '#ff6f91', 0.05, 0.035, -0.085),
  ),
  duckOf('#2b3140', '#363e50', '#1f6e58', '#1f7a5c', null, '#5e6675'),
  back(duckOf('#4d4a8c', '#e8a04b', '#7a3a78', '#1f7f6a', '#fff6e6', '#e8483c'), r =>
    r
      .box(0.175, 0.055, 0.14, '#fff6e6', 0, 0.055, 0.005)
      .push()
      .move(0, 0.12, 0.05)
      .rx(-0.4)
      .box(0.09, 0.045, 0.17, '#e8713a', 0, 0, 0.02)
      .pop(),
  ),
  duckOf('#8b8f9c', '#d9d6d0', '#7a3f2a', '#17805a', '#fff6e6', '#ffc93f'),
];
const YELLOW = chickOf('#ffdf5c', '#f28a2c', true);
const BROWN = chickOf('#c99a5b', '#e59038', true);
const DARK = chickOf('#5d5a66', '#8f93a0', true);
const CYGNET = chickOf('#a7a5ad', '#4a4852', true);
/** How many come after her, and how big a gap each keeps, in metres. */
const BROOD = [4, 5, 4, 5, 5] as const;
const GAP = 0.36;
const crest = (c: string, tall: number) => (r: Rig, p: Pose) => {
  if (p.far) return;
  for (let i = 0; i < 4; i++)
    r.push()
      .move(0, 0.13, 0.03 - i * 0.03)
      .rx(1.1 - i * 0.18 - p.alert * 0.75)
      .up(0.035, tall - i * 0.02, 0.035, c)
      .pop();
};
const PARROTS: readonly Bird[] = [
  macawOf('#ef4137', '#ff4d34', '#ff733d', '#ffbd18', '#1674cc', '#fff1c9'),
  macawOf('#0a86c8', '#12a7b7', '#ffb52e', '#0f9ad8', '#284982', '#fff1c9'),
  macawOf('#45b04a', '#6cc24a', '#ffd23f', '#2f9e58', '#e2452f', '#fff1c9'),
  macawOf('#8f94a3', '#a9aebc', '#c5c9d4', '#7c8191', '#d63a3a', '#eceef3'),
  back(macawOf('#fffaf2', '#ffffff', '#fff3d6', '#f3eee2', '#ffe27a', '#ffffff'), crest('#ffd23f', 0.17)),
  // Somebody's idea of a joke.
  back(macawOf('#d8342e', '#e23c33', '#ff733d', '#2f9e58', '#1f4f9e', '#fff1c9'), (r, p) => {
    r.box(0.226, 0.075, 0.08, '#1b1b24', 0.004, 0.055, -0.075);
    r.box(0.225, 0.02, 0.215, '#1b1b24', 0, 0.09, -0.03);
    if (p.far) return;
    r.push()
      .move(0, 0.15, -0.01)
      .box(0.23, 0.05, 0.22, '#1b1b24')
      .box(0.3, 0.09, 0.04, '#1b1b24', 0, 0.03, -0.11)
      .box(0.18, 0.07, 0.16, '#1b1b24', 0, 0.05, 0.02)
      .box(0.31, 0.02, 0.045, '#ffc93f', 0, 0.075, -0.11)
      .box(0.05, 0.05, 0.02, GLINT, 0, 0.03, -0.135)
      .pop();
  }),
];
// A beak that opens as it speaks: its lower half, over the one that is drawn shut.
const TALKERS = PARROTS.map(b =>
  back(b, (r, p) => {
    if (talk > 0.05 && !p.far)
      r.push()
        .move(0, -0.02, -0.14)
        .rx(-0.7 * talk)
        .box(0.07, 0.035, 0.1, INK, 0, -0.02, -0.03)
        .pop();
  }),
);

// ---- What they do with themselves
let ground: About | null = null;
let who: Pal;
let sin = 0;
let cos = 1;
let high = 0;
let ox = 0;
let oz = 0;
let k = 1;
const POSE = {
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
  coat: [] as readonly number[],
  paint: () => '#fff',
  load: null,
  far: 0,
  floor(x: number, z: number) {
    if (!ground || who.place !== 0 || who.leap || POSE.far) return 0;
    const y = ground.floor(ox + (x * cos + z * sin) * k, oz + (z * cos - x * sin) * k, high + 0.05) - high;
    return Math.abs(y) > 0.5 ? 0 : y / k;
  },
} satisfies Pose as Pose;
/** Eases one toward what it is at, `dt` seconds on, and its ducklings along behind it. */
export function fusses(d: Wee, p: Pal, about: About, dt: number) {
  const { doing: a, kind } = p;
  const ease = (rate: number) => (d.fresh ? 1 : 1 - Math.exp(-dt * rate));
  const to = (
    of: 'go' | 'spread' | 'down' | 'lie' | 'alert' | 'turn' | 'lean' | 'climb' | 'tilt' | 'says',
    v: number,
    rate: number,
  ) => {
    d[of] += (v - d[of]) * ease(rate);
  };
  const still = p.speed < 0.2 && !p.leap;
  const up = p.place === SHOULDER;
  const flies = !!p.leap && kind.flies;
  const runs = p.speed > kind.trot * 1.5 && !p.leap && kind === KINDS[DUCK];
  const bobs = Math.sin(about.t * 1.9 + p.n);
  d.v += (p.speed - d.v) * ease(12);
  d.s += p.speed * dt;
  to('go', still || p.leap ? 0 : clamp01(p.speed / (kind.walk * 0.6)), 12);
  to(
    'spread',
    flies || (p.leap && kind !== KINDS[7])
      ? 1
      : runs
        ? 0.62
        : a === SHAKES && p.since > 0.15
          ? 0.5 + 0.3 * Math.sin(about.t * 40)
          : a === GLADLY
            ? 0.6 * Math.max(0, Math.sin(p.since * 9))
            : up && nowAndThen(POSE, 11, 0.8, p.n) > 0
              ? 0.35
              : 0,
    11,
  );
  to('down', still && a === SNIFF && !up ? (bobs > -0.3 ? 1 : 0) : 0, 6);
  to('lie', still && !up && p.since > 0.6 && (a === SIT || a === LIE || a === SLEEP || a === MOPES) ? 0.9 : 0, 4);
  to('alert', a === LOOK || a === GLADLY || d.says > 0.2 ? 1 : 0, 6);
  let turn = Math.sin(about.t * 0.7 + p.n * 2.3) * 0.7;
  let tilt = 0;
  const o = about.look;
  if (o) {
    const l = Math.hypot(o.x, o.z);
    if (l > 0.05) turn = Math.max(-1.7, Math.min(1.7, angle(Math.atan2(-o.x, -o.z) - p.yaw)));
    tilt = Math.max(-0.6, Math.min(0.7, Math.atan2(o.y - 0.3, Math.max(0.3, l))));
  }
  if (a === SLEEP && p.since > 1.5) turn = 2.5;
  to('turn', turn, 5);
  to('tilt', tilt, 5);
  const vy = d.fresh || dt <= 0 ? 0 : (p.y - d.y) / dt;
  const spin = d.fresh || dt <= 0 ? 0 : angle(p.yaw - d.yaw) / dt;
  to('lean', flies ? Math.max(-0.7, Math.min(0.7, spin * 0.3)) : 0, 6);
  to('climb', p.leap ? Math.max(-0.6, Math.min(0.6, Math.atan2(vy, 5))) : 0, 8);
  d.y = p.y;
  d.yaw = p.yaw;
  if (kind === KINDS[DUCK]) follows(d, p, about, dt);
  d.fresh = false;
}
/** Each goes after the one before it, and no nearer than it has to. */
function follows(d: Wee, p: Pal, about: About, dt: number) {
  let x = p.hx;
  let y = p.hy;
  let z = p.hz;
  let gap = GAP * 1.35;
  while (d.brood.length < 5) d.brood.push({ x, y, z, yaw: p.yaw, s: d.brood.length * 0.1, v: 0, from: y, hop: 1 });
  // In anything that goes along they sit close round her, two and two.
  if (p.place === ABOARD || p.leap?.to === ABOARD) {
    d.brood.forEach((c, i) => {
      const side = i % 2 ? 0.21 : -0.21;
      const back = p.kind.long + 0.08 + 0.24 * (i >> 1);
      c.x = p.x + Math.sin(p.yaw) * back + Math.cos(p.yaw) * side;
      c.z = p.z + Math.cos(p.yaw) * back - Math.sin(p.yaw) * side;
      c.y = c.from = p.y;
      c.hop = 1;
      c.v = 0;
      c.yaw = p.yaw;
    });
    return;
  }
  for (let i = 0; i < d.brood.length; i++) {
    const c = d.brood[i];
    let dx = x - c.x;
    let dz = z - c.z;
    let l = Math.sqrt(dx * dx + dz * dz);
    if (d.fresh || l > 7) {
      const a = p.yaw + Math.sin(i * 2) * 0.3;
      c.x = x + Math.sin(a) * gap;
      c.z = z + Math.cos(a) * gap;
      c.y = c.from = about.floor(c.x, c.z, y);
      c.hop = 1;
      c.yaw = p.yaw;
      c.v = 0;
      dx = x - c.x;
      dz = z - c.z;
      l = gap;
    }
    // While she sits they have a look about, never far.
    const roams = p.still > 2 && p.speed < 0.1 ? 0.3 : 0;
    const wx = x + roams * Math.sin(about.t * 0.5 + i * 2.1);
    const wz = z + roams * Math.cos(about.t * 0.43 + i * 1.7);
    if (roams) {
      dx = wx - c.x;
      dz = wz - c.z;
      l = Math.sqrt(dx * dx + dz * dz);
    }
    const go = Math.max(0, l - gap * (roams ? 0.8 : 1));
    const most = (3 + go * 9) * dt;
    const by = Math.min(go, most);
    if (by > 1e-4) {
      c.x += (dx / l) * by;
      c.z += (dz / l) * by;
      c.s += by;
      c.yaw += angle(Math.atan2(-dx, -dz) - c.yaw) * Math.min(1, dt * 11);
    }
    c.v += (by / Math.max(dt, 1e-3) - c.v) * Math.min(1, dt * 14);
    // One at a time, up or down whatever step she took.
    if (c.hop >= 1) {
      const to = about.far && by < 1e-4 ? c.y : about.floor(c.x, c.z, Math.max(c.y, Math.abs(y - c.y) < 0.7 ? y : c.y));
      if (Math.abs(to - c.y) > 0.09) {
        c.from = c.y;
        c.hop = 0;
      }
      c.y = to;
    } else {
      c.hop = Math.min(1, c.hop + dt / (0.26 + 0.1 * Math.abs(c.y - c.from)));
    }
    x = c.x;
    y = c.y;
    z = c.z;
    gap = GAP;
  }
}
/** Draws whichever that is. The rig is put where its chest is, on the ground, and faces north. */
export function wee(r: Rig, d: Wee, p: Pal, q: Look, about: About, look: number) {
  const kind = KINDS.indexOf(p.kind);
  const coat = Math.min(look, p.kind.coats - 1);
  ground = about;
  who = p;
  POSE.n = q.n;
  POSE.t = q.t;
  POSE.far = q.far;
  POSE.v = d.v;
  POSE.s = d.s;
  POSE.go = d.go;
  POSE.gait = p.speed > p.kind.trot ? 1 : 0;
  POSE.off = p.leap ? 1 : 0;
  POSE.spread = d.spread;
  POSE.down = d.down;
  POSE.lie = d.lie;
  POSE.alert = d.alert;
  POSE.turn = d.turn;
  POSE.lean = d.lean;
  POSE.climb = d.climb;
  POSE.wet = p.swims ? 0.2 : 0;
  talk = d.says * (0.4 + 0.6 * Math.abs(Math.sin(q.t * 17)));
  if (kind !== DUCK && kind !== PARROT) {
    crab(r, d, p, q, CUPS[coat]);
    return;
  }
  const mx = (p.hx - p.x) / 2;
  const mz = (p.hz - p.z) / 2;
  const yaw = Math.atan2(p.hx - p.x, p.hz - p.z);
  sin = Math.sin(yaw);
  cos = Math.cos(yaw);
  high = p.y;
  ox = p.x + mx;
  oz = p.z + mz;
  k = kind === DUCK ? 1.12 : 0.86;
  r.push().move(mx, 0, mz).ry(yaw);
  if (kind === DUCK) {
    if (d.spread > 0.05 && !p.leap) POSE.off = 0;
    bird(r.scale(k), POSE, DUCKS[coat]);
    r.pop();
    const n = BROOD[coat] ?? 4;
    const chick = coat === 0 || coat === 3 ? BROWN : coat === 2 ? DARK : YELLOW;
    POSE.spread = 0;
    POSE.lean = POSE.climb = POSE.off = 0;
    POSE.alert = 0;
    for (let i = 0; i < n; i++) {
      const c = d.brood[i];
      const odd = coat === 4 && i === n - 1;
      const u = c.hop;
      const y = c.hop >= 1 ? c.y : mix(c.from, c.y, u) + 4 * (0.12 + Math.max(0, c.y - c.from) * 0.35) * u * (1 - u);
      POSE.n = q.n + 3 * i + 1;
      POSE.s = c.s;
      POSE.v = c.v;
      POSE.go = clamp01(c.v / 0.5);
      POSE.gait = c.v > 1.6 ? 1 : 0;
      POSE.wet = p.swims ? 0.2 : 0;
      POSE.turn = 0.7 * nowAndThen(POSE, 3.7, 1.2);
      POSE.down = c.v < 0.1 ? clamp01(nowAndThen(POSE, 5.3, 1.4) * 2) : 0;
      POSE.lie = c.v < 0.05 && d.lie > 0.8 ? 0.8 : 0;
      high = c.y;
      sin = Math.sin(c.yaw);
      cos = Math.cos(c.yaw);
      ox = c.x;
      oz = c.z;
      k = odd ? 1.05 : 0.68;
      r.push()
        .move(c.x - p.x, y - p.y, c.z - p.z)
        .ry(c.yaw)
        .scale(k);
      if (c.hop < 1) POSE.spread = 0.8;
      bird(r, POSE, odd ? CYGNET : chick);
      POSE.spread = 0;
      r.pop();
    }
    return;
  }
  // Up and down on its toes, to whatever it hears in its head.
  const dances = p.doing === HOP || p.doing === GLADLY || p.doing === SPIN ? 1 : 0;
  const beat = q.t * 7;
  if (!p.leap) {
    r.move(0, dances * 0.05 * Math.abs(Math.sin(beat)), 0).rz(dances * 0.16 * Math.sin(beat));
    if (p.place === SHOULDER) r.ry((p.kind.shoulder ?? 1) * (0.25 + 0.2 * Math.sin(q.t * 0.4 + q.n)));
  }
  bird(r.scale(k), POSE, q.far ? PARROTS[coat] : TALKERS[coat]);
  r.pop();
}

// ---- The crab, and the cup it lives in
type Cup = { c: string; band: string; dot: string; rim: string; shell: string; two?: true; tin?: true };
const CUPS: readonly Cup[] = [
  { c: '#fbfaf6', band: '#3f74d1', dot: '#3f74d1', rim: '#ffc93f', shell: '#e8503a' },
  { c: '#bfe3c6', band: '#ffffff', dot: '#e8748f', rim: '#ffffff', shell: '#f07a35' },
  { c: '#f7c9d4', band: '#e8748f', dot: '#ffffff', rim: '#ffc93f', shell: '#c4483f' },
  { c: '#5f86a8', band: '#fbfaf6', dot: '#5f86a8', rim: '#2f3c52', shell: '#e8503a', tin: true },
  { c: '#ffc52e', band: '#ffe07a', dot: '#ffe07a', rim: '#ffe07a', shell: '#3f8fc4', two: true },
];
/** A cup standing on its foot. */
export function cup(r: Rig, k: Cup | number, far: number) {
  const { c, band, dot, rim, two, tin } = typeof k === 'number' ? CUPS[Math.min(k, 4)] : k;
  const w = tin ? 0.23 : 0.25;
  r.up(w * 0.6, 0.03, w * 0.6, rim)
    .up(w * 0.78, 0.07, w * 0.78, c, 0, 0.025, 0)
    .up(w, 0.13, w * 0.72, c, 0, 0.08, 0)
    .up(w * 0.72, 0.13, w, c, 0, 0.08, 0)
    .push()
    .ry(Math.PI / 4)
    .up(w * 0.88, 0.128, w * 0.66, c, 0, 0.08, 0)
    .up(w * 0.66, 0.128, w * 0.88, c, 0, 0.08, 0)
    .pop();
  if (far > 1) return;
  r.up(w * 1.03, 0.022, w * 0.74, rim, 0, 0.2, 0)
    .up(w * 0.74, 0.022, w * 1.03, rim, 0, 0.2, 0)
    .up(w * 0.74, 0.004, w * 0.74, '#5a3f36', 0, 0.221, 0)
    .up(w * 1.015, 0.035, w * 0.735, band, 0, 0.115, 0)
    .up(w * 0.735, 0.035, w * 1.015, band, 0, 0.115, 0);
  for (const s of two ? SIDES : [1])
    r.box(0.075, 0.025, 0.035, c, s * (w / 2 + 0.03), 0.185, 0)
      .box(0.025, 0.1, 0.035, c, s * (w / 2 + 0.065), 0.14, 0)
      .box(0.065, 0.025, 0.035, c, s * (w / 2 + 0.03), 0.095, 0);
  if (!far && !tin) {
    for (const s of SIDES)
      r.box(0.04, 0.04, w * 1.03, dot, s * 0.045, 0.165, 0).box(w * 1.03, 0.04, 0.04, dot, 0, 0.165, s * 0.045);
  }
}
const shell = (c: string): Block[] => [[0.25, 0.09, 0.17, c, 0, 0.09, -0.04]];
const SHELLS = CUPS.map(c => shell(c.shell));
function crab(r: Rig, d: Wee, p: Pal, q: Look, c: Cup) {
  const { t } = q;
  const glad = p.doing === GLADLY || p.doing === HOP || p.doing === SPIN ? 1 : 0;
  const hid = (p.doing === SLEEP && p.since > 1) || (p.doing === MOPES && p.since > 5) ? 1 : 0;
  const busy = d.s * 16;
  const l = Math.max(d.lie * 0.4, hid);
  const walks = d.go;
  // Sideways, whichever way that is, with its face to whoever it is with.
  r.push()
    .ry(p.yaw + walks * (q.n & 1 ? 0.9 : -0.9))
    .move(0, -0.045 * l + glad * 0.025 * Math.abs(Math.sin(t * 9)) + Math.abs(Math.sin(busy)) * 0.015 * walks, 0)
    .rz(Math.sin(busy) * 0.07 * walks + glad * 0.12 * Math.sin(t * 9));
  const i = CUPS.indexOf(c);
  if (l < 0.95) {
    blocks(r, SHELLS[i], q.far);
    if (q.far < 2) {
      for (const s of SIDES) {
        for (let j = 0; j < 3; j++) {
          const lift = Math.max(0, Math.sin(busy + j * 2.1 + (s < 0 ? 1 : 0))) * 0.05 * walks;
          const z = -0.08 + j * 0.06;
          r.limb(s * 0.11, 0.09, z, s * 0.2, 0.12 + lift, z * 1.3, 0.032, c.shell);
          if (!q.far) r.limb(s * 0.2, 0.12 + lift, z * 1.3, s * 0.245, 0.012 + lift + 0.045 * l, z * 1.6, 0.024, INK);
        }
      }
    }
    // Claws up, for whoever it is.
    const up = Math.max(d.alert * 0.5, glad, nowAndThen(POSE, 6, 1.4), d.says);
    for (const s of SIDES) {
      const snap = Math.max(0, Math.sin(t * 8 + s)) * up;
      r.push()
        .move(s * 0.13, 0.1, -0.13)
        .ry(-s * 0.45)
        .rx(up * (1 + 0.3 * Math.sin(t * 5 + s)))
        .box(0.045, 0.045, 0.11, c.shell, 0, 0, -0.045)
        .move(0, 0, -0.12)
        .box(0.1, 0.085, 0.08, c.shell);
      if (!q.far)
        r.push()
          .rx(snap * 0.6)
          .box(0.045, 0.035, 0.09, '#ffd9b8', -s * 0.022, 0.024, -0.075)
          .pop()
          .push()
          .rx(-snap * 0.35)
          .box(0.045, 0.035, 0.09, c.shell, s * 0.02, -0.022, -0.075)
          .pop();
      r.pop();
    }
  }
  if (q.far < 2) {
    for (const s of SIDES) {
      const peep = 1 - 0.55 * hid;
      r.push()
        .move(s * 0.05, 0.11 + 0.02 * hid, -0.105)
        .rz(-s * (0.14 + 0.25 * nowAndThen(POSE, 3 + s, 0.6, s)))
        .rx(-d.tilt * 0.5)
        .up(0.022, 0.09 * peep, 0.022, c.shell)
        .box(0.062, 0.062, 0.062, GLINT, 0, 0.115 * peep, 0)
        .box(0.036, 0.042, 0.02, INK, -Math.sin(d.turn) * 0.016, 0.115 * peep, -0.028)
        .pop();
    }
  }
  // Leant back on it as it goes, and down over it like a lid when it has had enough.
  r.push()
    .move(0, 0.135 + 0.055 * hid, 0.075 - 0.075 * hid)
    .rx(-mix(1.95 + 0.06 * Math.sin(busy) * walks, Math.PI, hid))
    .move(0, -0.11, 0);
  cup(r, c, q.far);
  r.pop();
  r.pop();
}
