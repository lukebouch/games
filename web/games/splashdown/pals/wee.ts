// The pals that don't go on four legs: a duck with her ducklings in a row behind her (brood.ts), a parrot, and a crab
// that lives in a teacup (crab.ts). How each holds itself, and the birds as they are drawn, which are wildlife's own
// (wildlife/fowl.ts) dressed up a little (birds.ts).
import { angle, clamp } from '../../../kit/math.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { clamp01, nowAndThen, type Pose } from '../wildlife/bones.ts';
import { bird } from '../wildlife/fowl.ts';
import { BROODS, DUCKS, PARROTS, TALKERS, beak, isCygnet } from './birds.ts';
import type { Look } from './body.ts';
import { heightOf, trails, type Chick } from './brood.ts';
import { crab } from './crab.ts';
import { CRAB, DUCK, HOP, KINDS, LIE, LOOK, SIT, SLEEP, SNIFF, SPIN } from './kinds.ts';
import type { About } from './moves.ts';
import { GLADLY, GROUND, MOPES, SHAKES, SHOULDER, lies, type Pal } from './pal.ts';

/** Everything eased, 0 to 1 unless it says otherwise. */
export type Wee = {
  /** Metres it has gone, how fast it goes, and how much of a stride it takes. */
  s: number;
  v: number;
  go: number;
  /** Its wings, or its claws, and its head to the ground. */
  spread: number;
  down: number;
  lie: number;
  alert: number;
  /** How far round and up it looks, how far it leans into a turn, and how steeply it climbs, in radians. */
  turn: number;
  tilt: number;
  lean: number;
  climb: number;
  /** How it faced and how high it was a frame ago, or that nothing is known of that. */
  yaw: number;
  y: number;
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
  tilt: 0,
  lean: 0,
  climb: 0,
  yaw: 0,
  y: 0,
  fresh: true,
  says: 0,
  brood: [],
});
const isDuck = (p: Pal) => p.kind === KINDS[DUCK];
const isCrab = (p: Pal) => p.kind === KINDS[CRAB];

// ---- How it holds itself
/** Eases one toward what it is at, `dt` seconds on, and its ducklings along behind it. */
export function fusses(d: Wee, p: Pal, about: About, dt: number) {
  const { doing, kind, since } = p;
  const easing = (rate: number) => (d.fresh ? 1 : 1 - Math.exp(-dt * rate));
  const ease = (
    of: 'v' | 'go' | 'spread' | 'down' | 'lie' | 'alert' | 'turn' | 'lean' | 'climb' | 'tilt',
    v: number,
    rate: number,
  ) => {
    d[of] += (v - d[of]) * easing(rate);
  };
  const first = d.fresh || dt <= 0;
  const still = p.speed < 0.2 && !p.leap;
  const settled = still && p.place !== SHOULDER;
  const flies = !!p.leap && kind.flies;
  const pecks = doing === SNIFF && Math.sin(about.t * 1.9 + p.n) > -0.3;
  const sits = since > 0.6 && (doing === SIT || doing === LIE || doing === SLEEP || doing === MOPES);
  ease('v', p.speed, 12);
  d.s += p.speed * dt;
  ease('go', still || p.leap ? 0 : clamp01(p.speed / (kind.walk * 0.6)), 12);
  ease('spread', spreadOf(p, about.t), 11);
  ease('down', settled && pecks ? 1 : 0, 6);
  ease('lie', settled && sits ? 0.9 : 0, 4);
  ease('alert', doing === LOOK || doing === GLADLY || d.says > 0.2 ? 1 : 0, 6);
  gazes(p, about);
  ease('turn', gaze.turn, 5);
  ease('tilt', gaze.tilt, 5);
  const rise = first ? 0 : (p.y - d.y) / dt;
  const spin = first ? 0 : angle(p.yaw - d.yaw) / dt;
  ease('lean', flies ? clamp(spin * 0.3, -0.7, 0.7) : 0, 6);
  ease('climb', p.leap ? clamp(Math.atan2(rise, 5), -0.6, 0.6) : 0, 8);
  d.y = p.y;
  d.yaw = p.yaw;
  if (isDuck(p)) trails(d.brood, p, about, dt, d.fresh);
  d.fresh = false;
}
/** How far its wings are out: to fly, to hurry, to shake itself, for joy, or now and then to keep its balance. */
function spreadOf(p: Pal, t: number): number {
  const { doing, since } = p;
  if (p.leap && !isCrab(p)) return 1;
  if (isDuck(p) && !p.leap && p.speed > p.kind.trot * 1.5) return 0.62;
  if (doing === SHAKES && since > 0.15) return 0.5 + 0.3 * Math.sin(t * 40);
  if (doing === GLADLY) return 0.6 * Math.max(0, Math.sin(since * 9));
  // By the clock of whichever of them was drawn last.
  return p.place === SHOULDER && nowAndThen(POSE, 11, 0.8, p.n) > 0 ? 0.35 : 0;
}
const gaze = { turn: 0, tilt: 0 };
/** Where it looks: at whatever that is, about it, or under its own wing. */
function gazes(p: Pal, { t, look }: About) {
  gaze.turn = Math.sin(t * 0.7 + p.n * 2.3) * 0.7;
  gaze.tilt = 0;
  if (look) {
    const d = Math.hypot(look.x, look.z);
    if (d > 0.05) gaze.turn = clamp(angle(Math.atan2(-look.x, -look.z) - p.yaw), -1.7, 1.7);
    gaze.tilt = clamp(Math.atan2(look.y - 0.3, Math.max(0.3, d)), -0.6, 0.7);
  }
  if (p.doing === SLEEP && p.since > 1.5) gaze.turn = 2.5;
}

// ---- The birds
/** Whose ground a bird is drawn on, and where it stands on that: which way, how big, and in the world. */
const footing = { about: null as About | null, onGround: false, sin: 0, cos: 1, x: 0, y: 0, z: 0, scale: 1 };
function stands(x: number, y: number, z: number, yaw: number, scale: number) {
  footing.x = x;
  footing.y = y;
  footing.z = z;
  footing.sin = Math.sin(yaw);
  footing.cos = Math.cos(yaw);
  footing.scale = scale;
}
/** The bird being drawn, as wildlife knows one. */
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
    const { about, onGround, sin, cos, scale } = footing;
    if (!about || !onGround || POSE.far) return 0;
    const worldX = footing.x + (x * cos + z * sin) * scale;
    const worldZ = footing.z + (z * cos - x * sin) * scale;
    const y = about.floor(worldX, worldZ, footing.y + 0.05) - footing.y;
    return Math.abs(y) > 0.5 ? 0 : y / scale;
  },
} satisfies Pose as Pose;
/** Draws whichever that is. The rig is put where its chest is, on the ground, and faces north. */
export function wee(r: Rig, d: Wee, p: Pal, q: Look, about: About, look: number) {
  const coat = Math.min(look, p.kind.coats - 1);
  poses(d, p, q);
  if (isCrab(p)) {
    crab(r, d, p, q, coat);
    return;
  }
  const midX = (p.hx - p.x) / 2;
  const midZ = (p.hz - p.z) / 2;
  const lie = lies(p);
  footing.about = about;
  footing.onGround = p.place === GROUND && !p.leap;
  stands(p.x + midX, p.y, p.z + midZ, lie, isDuck(p) ? 1.12 : 0.86);
  r.push().move(midX, 0, midZ).ry(lie);
  if (isDuck(p)) {
    if (d.spread > 0.05 && !p.leap) POSE.off = 0;
    bird(r.scale(footing.scale), POSE, DUCKS[coat]);
    r.pop();
    ducklings(r, d, p, q, coat);
  } else {
    dances(r, p, q);
    beak.open = d.says * (0.4 + 0.6 * Math.abs(Math.sin(q.t * 17)));
    bird(r.scale(footing.scale), POSE, q.far ? PARROTS[coat] : TALKERS[coat]);
    r.pop();
  }
}
/** Has POSE be as it holds itself. */
function poses(d: Wee, p: Pal, q: Look) {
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
}
function ducklings(r: Rig, d: Wee, p: Pal, q: Look, coat: number) {
  POSE.lean = POSE.climb = POSE.off = POSE.alert = 0;
  const brood = BROODS[coat];
  for (let i = 0; i < brood.length; i++) {
    const looks = brood[i];
    const c = d.brood[i];
    const scale = isCygnet(looks) ? 1.05 : 0.68;
    POSE.n = q.n + 3 * i + 1;
    POSE.s = c.gone;
    POSE.v = c.speed;
    POSE.go = clamp01(c.speed / 0.5);
    POSE.gait = c.speed > 1.6 ? 1 : 0;
    POSE.turn = 0.7 * nowAndThen(POSE, 3.7, 1.2);
    POSE.down = c.speed < 0.1 ? clamp01(nowAndThen(POSE, 5.3, 1.4) * 2) : 0;
    POSE.lie = c.speed < 0.05 && d.lie > 0.8 ? 0.8 : 0;
    POSE.spread = c.hop < 1 ? 0.8 : 0;
    stands(c.x, c.y, c.z, c.yaw, scale);
    r.push()
      .move(c.x - p.x, heightOf(c) - p.y, c.z - p.z)
      .ry(c.yaw)
      .scale(scale);
    bird(r, POSE, looks);
    r.pop();
  }
}
/** Up and down on its toes, to whatever it hears in its head. On a shoulder it turns to look past their ear. */
function dances(r: Rig, p: Pal, q: Look) {
  if (p.leap) return;
  const glad = p.doing === HOP || p.doing === GLADLY || p.doing === SPIN ? 1 : 0;
  const beat = q.t * 7;
  r.move(0, glad * 0.05 * Math.abs(Math.sin(beat)), 0).rz(glad * 0.16 * Math.sin(beat));
  if (p.place === SHOULDER) r.ry((p.kind.shoulder ?? 1) * (0.25 + 0.2 * Math.sin(q.t * 0.4 + q.n)));
}
