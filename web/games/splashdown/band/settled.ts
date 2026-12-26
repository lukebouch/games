// How somebody at an instrument or in a seat holds themselves, and where that puts them.
import { still } from '../../../kit/canvas/motion.ts';
import { angle as turn, clamp } from '../../../kit/math.ts';
import { POSES, PLANK, type PoseName } from './company.ts';
import { FULL, TIPPED, type Furniture, type Seat, type Thing } from './furniture.ts';
import type { Here, Player } from './here.ts';
import { OVER, playing, rest, rocked, sitting } from './poses.ts';

/** How far off somebody is posed, in metres. */
const POSED = 150;
/** Seconds somebody takes to sit down, and that showing off shows. */
const EASES = 0.28;
const FLASHES = 1.6;
/** How far under where it hangs from a swing is sat on. */
const ROPE = 4.1 - OVER;

/**
 * Where what they sit on has got to: how far over it leans, how far down it is, 0 to 1, how far ahead of where it
 * stands still that puts them, and how far over it. There is one of it, filled in for each of them in turn.
 */
const sway = { tip: 0, low: 0, ahead: 0, up: 0 };
/** Fills it in, by `clock` seconds, for whatever moves. `q` is what they are in, if it is one that was brought. */
const SWAYS: Partial<Record<PoseName, (p: Player, clock: number, q: Seat | undefined) => void>> = {
  swing(_, clock) {
    const a = 0.22 * Math.sin(1.5 * clock);
    sway.tip = -a;
    sway.ahead = -ROPE * Math.sin(a);
    sway.up = ROPE * (1 - Math.cos(a));
  },
  rocker(_, clock, q) {
    if (q) {
      sway.tip = q.tilt;
      [sway.ahead, sway.up] = rocked(q.tilt, 0.46 + OVER);
      return;
    }
    const a = 0.12 * Math.sin(1.6 * clock);
    const h = 0.42 + OVER;
    sway.tip = -a;
    sway.ahead = h * Math.sin(a);
    sway.up = -(h * (1 - Math.cos(a)));
  },
  seesaw(p, _, q) {
    if (!q) return;
    const end = turn(p.yaw - q.yaw) ** 2 > 2 ? 1 : -1;
    sway.tip = end * q.tilt;
    sway.low = sway.tip / TIPPED;
    sway.up = 0.07 - Math.sin(sway.tip) * PLANK.out;
    sway.ahead = PLANK.out * (1 - Math.cos(sway.tip));
  },
};

/** So that what they see is seen from where their eyes are, however tall they stand. */
function lower(p: Player, down: number) {
  p.at.y -= down;
  p.p.up += down;
}
/** Works it all out for this frame. `looks` is the way they look. */
export function settled(here: Here, { things, seats }: Furniture, p: Player, looks: number, dt: number) {
  const calm = still();
  const far = here.far(p.x, p.y, p.z);
  const me = p.id === here.stage.myId;
  const k = calm ? 1 : 1 - Math.exp(-dt * 9);
  p.look = Number.isNaN(p.look) ? looks : turn(p.look + turn(looks - p.look) * k);
  p.flash = Math.max(0, p.flash - dt / FLASHES);
  p.in = calm ? 1 : Math.min(1, p.in + dt / EASES);
  if (far > POSED && !me) {
    p.at.x = p.x;
    p.at.y = p.y;
    p.at.z = p.z;
    return;
  }
  if (p.i >= 0) plays(here, p, things[p.i], far > FULL);
  else sits(here, p, seats[p.of]);
  if (p.in < 1 && !Number.isNaN(p.from.x)) comes(p);
}
function plays(here: Here, p: Player, { kind, drawn }: Thing, far: boolean) {
  drawn.beat = here.beat;
  drawn.busy = p.busy;
  drawn.flash = p.flash;
  drawn.far = far;
  playing(p.p, kind, drawn, still() ? 0 : 1);
  rest(p.p, p.at, p.x, p.y, p.z, p.yaw);
  // Not where it was they stood, but no more than a nod toward wherever they look, and not even that with their mouth to
  // something.
  if (kind !== 'alphorn' && kind !== 'conch') p.p.turn += clamp(turn(p.look - p.yaw), -0.4, 0.4) * 0.5;
  if (p.id === here.stage.myId && drawn.look < 0) lower(p, 0.3);
}
function sits(here: Here, p: Player, q: Seat | undefined) {
  const pose = POSES[p.pose];
  sway.tip = sway.low = sway.ahead = sway.up = 0;
  SWAYS[pose]?.(p, here.stage.field.clock, q);
  const { tip, low, ahead, up } = sway;
  sitting(p.p, pose, still() ? 0 : here.time, p.id, turn(p.look - p.yaw), tip, low);
  rest(p.p, p.at, p.x - Math.sin(p.yaw) * ahead, p.y + up, p.z - Math.cos(p.yaw) * ahead, p.yaw);
  lower(p, p.id === here.stage.myId && !here.mine()?.low ? 0.68 : 0.08);
}
/** They are still on their way there from close by. */
function comes({ in: f, from, at }: Player) {
  if (Math.hypot(from.x - at.x, from.z - at.z) >= 4) return;
  const k = f * f * (3 - 2 * f);
  at.x = from.x + (at.x - from.x) * k;
  at.y = from.y + (at.y - from.y) * k;
  at.z = from.z + (at.z - from.z) * k;
}
