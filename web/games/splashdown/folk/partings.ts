// Draws what each of the island's people leaves in, or will: a balloon, a boat, or a hatch in the ground.
import { clamp } from '../../../kit/math.ts';
import { BOARDS, DOWN, FILLS, GONE, HOVER, OPENS, RISE, SAIL, UNDER } from './act.ts';
import { PITCHED } from './belongings.ts';
import { detail, type Drawing } from './drawing.ts';
import type { Place } from './homes.ts';
import { NELL, WICK } from './people.ts';
import { balloon, boat, bunch, hatch } from './props/ways-out.ts';
import type { One } from './seen.ts';

/** How far off one of them up in the air is drawn, in metres. */
const ALOFT = 420;
const BOATS: Readonly<Record<number, string>> = { [WICK]: '#c0503e', [NELL]: '#3f86a8' };

/** From 0 to 1, slower at either end. */
export const smooth = (u: number) => u * u * (3 - 2 * u);
const detailAt = (far: number) => detail(far, 6, 25);
/** How large a boat still is: it goes into the haze, more or less. */
export const sizeAsail = (o: One) => clamp((17 - o.at.rest) / 2.5, 0, 1);
/** How far a cellar's door is up. */
const ajar = (rest: number) => smooth(clamp(rest < UNDER ? rest / OPENS : 1 - (rest - UNDER - 0.3) / 0.7, 0, 1));
/** Whether what they are at is where they were to leave from, rather than wherever they were. */
const isAtOut = ({ act, out }: One) => Math.hypot(act[4] / 10 - out.x, act[6] / 10 - out.z) < 1.3;

export function drawParting(d: Drawing, o: One) {
  const what = o.bodies[0].pose.act;
  const isOwn = isAtOut(o);
  if (what === RISE || what === HOVER) {
    const far = d.farTo(o.at);
    if (far > ALOFT) return;
    drawAloft(d, o, far, what === RISE && o.how === 'balloon' && isOwn);
    if (what === RISE && isOwn) return;
  }
  if (what === GONE && o.how !== 'cellar') return;
  const at = what === SAIL ? { x: o.at.x, y: o.at.y, z: o.at.z } : o.out;
  const far = d.farTo(at);
  if (far > PITCHED) return;
  o.setting.far = detailAt(far);
  if (o.how === 'boat') {
    drawBoat(d, o, at, what === SAIL);
    return;
  }
  if (o.how === 'balloon') drawFolded(d, o);
  else drawHatch(d, o, o.out, what === DOWN && isOwn ? ajar(o.at.rest) : 0);
  // Down wherever they were, for want of getting to it.
  if (what === DOWN && !(o.how === 'cellar' && isOwn)) drawHatch(d, o, o.at, ajar(o.at.rest));
}
/** Up in the balloon they came with, or by whatever came to hand. */
function drawAloft(d: Drawing, o: One, far: number, isInTheirs: boolean) {
  const { field } = d.stage;
  const { at, setting } = o;
  const full = Math.min(1, at.rest / FILLS);
  setting.far = detailAt(far);
  if (isInTheirs) {
    if (field.inView(at.x, at.y + 4, at.z, 5)) balloon(d.standAt(at), o.who, full, setting, !!o.person.beside);
    return;
  }
  for (const b of o.bodies) {
    if (field.inView(b.x, b.y + 2.6, b.z, 2)) bunch(d.standAt(b), full, setting.t + b.pose.n, setting.far);
  }
}
function drawBoat(d: Drawing, o: One, { x, z }: { x: number; z: number }, isOff: boolean) {
  const { out, setting } = o;
  if (!d.stage.field.inView(x, out.y + 0.4, z, 2.4)) return;
  const size = isOff ? sizeAsail(o) : 1;
  if (size <= 0.02) return;
  d.standAt({ x, y: out.y + d.stage.heave(x, z), z, yaw: out.yaw })
    .rz(Math.sin(setting.t * 1.1) * 0.03)
    .scale(size);
  boat(d.rig, BOATS[o.who] ?? '#c0503e', isOff && o.at.rest > BOARDS ? setting.t * 2.3 : null, setting);
}
/** A balloon with no air in it yet. */
function drawFolded(d: Drawing, o: One) {
  const { out, setting } = o;
  const isForTwo = !!o.person.beside;
  if (!d.stage.field.inView(out.x, out.y + 0.5, out.z, 1.8)) return;
  balloon(d.standAt(out), o.who, 0, setting, isForTwo);
  if (setting.far < 2) d.shade(out, isForTwo ? 2.4 : 1.6, 1.6);
}
function drawHatch(d: Drawing, { setting }: One, at: Place, open: number) {
  if (d.stage.field.inView(at.x, at.y + 0.3, at.z, 1.6)) hatch(d.standAt(at), open, setting.far, setting);
}
