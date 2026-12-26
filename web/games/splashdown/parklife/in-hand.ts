// What people at things in the park have in their hands or on their heads, and what shows of the good it did them. The
// rig is at their feet, facing the way they do.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp, lerp } from '../../../kit/math.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { TICK } from '../../../shared/protocol.ts';
import { ease } from '../exact.ts';
import type { Stage } from '../parts.ts';
import { CATCHES, sizeOf } from './fish.ts';
import { GLOWS, catching } from './fishes.ts';
import { LIT } from './line.ts';
import { cup, marshmallow, reel, rod, rodColour } from './models.ts';
import { raised, thrownBack } from './poses.ts';
import { BITE, DRINK, FLY, HOLD, KITE, LIGHT, REEL, SOAK, THROW, TOAST, TOASTING, WAIT } from './stand.ts';
import type { Use } from './uses.ts';

type Things = Stage['field']['things'];

function throwing(u: Use, r: Rig, t: number) {
  const back = thrownBack(t);
  const k = t / (THROW * TICK);
  const whips = k > 0.32 && k < 0.62;
  r.push()
    .move(lerp(0.09, 0.24, back), lerp(0.88, 1.42, back), lerp(-0.32, -0.12, back))
    .rx(lerp(0.5, 2.1, back));
  rod(r, rodColour(u.n), 0.1 - 0.5 * back + (whips ? 0.5 : 0), u.tip, 0);
  r.pop();
}
/** With something on the end of the line. */
function hauling(u: Use, r: Rig, t: number) {
  r.push()
    .move(0.09, 0.9, -0.32)
    .rx(0.85 + (still() ? 0 : Math.sin(t * 26) * 0.05));
  rod(r, rodColour(u.n), 1, u.tip, u.what === REEL ? -t * 34 : 0);
  r.pop();
}
/** Held up over their head, wriggling less and less. */
function showingOff(u: Use, r: Rig, t: number, things: Things) {
  if (!CATCHES[u.fish]) return;
  const { light } = things;
  const calm = still();
  if (GLOWS.has(CATCHES[u.fish].id)) things.light = LIT;
  const up = 1 + (calm ? 0 : Math.abs(Math.sin(t * 7)) * 0.05 * Math.max(0, 1.4 - t));
  r.push()
    .move(0, 2.2 * up, -0.1)
    .ry(Math.PI / 2);
  catching(r, u.fish, sizeOf(u.at), calm ? 0 : Math.sin(t * 17) * Math.max(0.12, 0.55 - t * 0.18));
  r.pop();
  things.light = light;
}
function toasting(r: Rig, t: number) {
  r.push()
    .move(0.19, 0.84, -0.42)
    .rx(-0.12 + (still() ? 0 : Math.sin(t * 1.3) * 0.03));
  marshmallow(r, ease(t / (TOASTING * TICK)));
  r.pop();
}
/** A flint and steel, and the sparks at each of three strikes. */
function striking(r: Rig, t: number, things: Things) {
  const { light } = things;
  r.push()
    .move(0.02, 0.62, -0.56)
    .box(0.08, 0.06, 0.06, '#5b6478', -0.07, 0, 0)
    .box(0.05, 0.05, 0.14, '#c9ced8', 0.05, 0.02, 0);
  if ([0.1, 0.62, 1.1].some(at => t > at && t < at + 0.12)) {
    things.light = LIT;
    for (let i = 0; i < 6; i++)
      r.push()
        .ry(i)
        .rx(i * 1.7)
        .box(0.03, 0.03, 0.26, '#ffe27a', 0, 0, -0.12)
        .pop();
    things.light = light;
  }
  r.pop();
}
function drinking(r: Rig, t: number) {
  const up = raised(t);
  r.push()
    .move(lerp(0.28, 0.1, up), lerp(0.84, 1.24, up), lerp(-0.44, -0.4, up))
    .rx(up * 0.35);
  cup(r, 1 - clamp((t - 1) / 0.9, 0, 1));
  r.pop();
}
/** The reel, whose string runs out until the kite is up. */
function flying(u: Use, r: Rig, t: number) {
  r.push().move(0, 1.03, -0.42);
  const runsOut = t < KITE.rise;
  const turned = runsOut ? -t * 22 : Math.sin(t * 0.8) * 1.2;
  reel(r, still() ? 0 : turned);
  u.tip.x = r.m[9];
  u.tip.y = r.m[10];
  u.tip.z = r.m[11];
  r.pop();
}
/** A folded towel on their head. */
const bathing = (r: Rig) =>
  r
    .push()
    .move(0, 1.86, -0.02)
    .rz(0.1)
    .box(0.34, 0.08, 0.3, '#fffaf0')
    .box(0.36, 0.03, 0.31, '#f0503c', 0, 0.02, 0)
    .pop();

/** Whatever they have in hand, `t` seconds since they began. */
export function inHand(u: Use, r: Rig, t: number, things: Things) {
  switch (u.what) {
    case WAIT:
      throwing(u, r, t);
      break;
    case BITE:
    case REEL:
      hauling(u, r, t);
      break;
    case HOLD:
      showingOff(u, r, t, things);
      break;
    case TOAST:
      toasting(r, t);
      break;
    case LIGHT:
      striking(r, t, things);
      break;
    case DRINK:
      drinking(r, t);
      break;
    case FLY:
      flying(u, r, t);
      break;
    case SOAK:
      bathing(r);
      break;
  }
}
/** Twinkling all round whoever is clean. */
export function shining(r: Rig, t: number, things: Things) {
  const { light } = things;
  things.light = LIT;
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + t * 1.4;
    const k = 0.055 * Math.abs(Math.sin(t * 3 + i * 1.7));
    r.push()
      .move(Math.cos(a) * 0.5, 0.5 + ((i * 0.37 + t * 0.3) % 1.4), Math.sin(a) * 0.5)
      .ry(-a)
      .box(k * 3.4, k * 0.6, k * 0.6, '#dffaff')
      .box(k * 0.6, k * 3.4, k * 0.6, '#ffffff')
      .pop();
  }
  things.light = light;
}
/** Yellow streaks round the feet of whoever has had lemonade. */
export function zipping(r: Rig, t: number) {
  for (let i = 0; i < 3; i++) {
    const a = t * 5 + i * 2.1;
    r.push()
      .move(Math.cos(a) * 0.42, 0.16 + i * 0.05, Math.sin(a) * 0.42)
      .ry(a)
      .box(0.1, 0.05, 0.05, '#ffe14a')
      .pop();
  }
}
