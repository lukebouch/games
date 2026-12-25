// Draws the island's people themselves, with whatever is in their hands as they go, asleep in bed or at the end of a
// fishing line, and the mark over whoever has something for you.
import { clamp } from '../../../kit/math.ts';
import { ALIVE } from '../fight/messages.ts';
import type { Spot } from '../parts.ts';
import { DOWN, DUCK, HABIT, HAIL, IDLE, NAP, OFF, OPENS, PACK, SAIL, UNDER, WORK } from './act.ts';
import { SWAPPING, WANTS } from './belongings.ts';
import { doll } from './doll.ts';
import { MARK, detail, type Drawing } from './drawing.ts';
import { CASTS } from './ground.ts';
import { bends, regards } from './moving.ts';
import { sizeAsail, smooth } from './partings.ts';
import { DOLLY, GUS, HETTY, NELL, OOMPAH, OTTOLINE, PLUM, WICK } from './people.ts';
import { lie, snores } from './props/beds.ts';
import { line } from './props/work.ts';
import { ahead, type One } from './seen.ts';
import { sign, suitcase } from './things.ts';
import { NONE, SWAPS } from './told.ts';

/** How near they look at whoever comes by, in metres, and how far off her line and a mark over somebody are drawn. */
const LOOKS_AT = 9;
const LINE = 70;
const MARKED = 34;

const CASES: Readonly<Record<number, string>> = {
  [PLUM]: '#8a4a78',
  [WICK]: '#2f3f5e',
  [DOLLY]: '#e0637c',
  [OTTOLINE]: '#3a3340',
  [GUS]: '#7a5638',
  [HETTY]: '#6b86a8',
  [OOMPAH]: '#24304a',
};

/** All of those together. `far` is how far off they are. */
export function drawFigures(d: Drawing, o: One, far: number) {
  looksRound(d, o);
  // One of the scouts is lost, now and then.
  const many = o.bodies.length - (o.setting.less === 'scout' ? 1 : 0);
  for (let n = 0; n < many; n++) {
    const b = o.bodies[n];
    b.pose.far = detail(far);
    if (!d.stage.field.inView(b.x, b.y + 1, b.z, 1.7)) {
      b.seen = false;
      continue;
    }
    bends(b, d.dt);
    if (b.pose.act === NAP && o.at.rest >= 0) drawAsleep(d, o, n);
    else drawFigure(d, o, n);
  }
  if (o.who === NELL && o.setting.busy && far < LINE) {
    const { x, z } = ahead(o.work, CASTS);
    line(d.rig, o.bodies[0].pose.tip, x, o.float + d.stage.heave(x, z), z, d.now);
  }
}

/** To whoever is nearest. */
function looksRound(d: Drawing, o: One) {
  const what = o.bodies[0].pose.act;
  let near: Spot | null = null;
  let far = LOOKS_AT;
  if (what !== NAP && what !== DUCK && what !== OFF) {
    for (const p of d.view!.players) {
      const at = p.f & ALIVE ? d.at(p.id) : undefined;
      if (!at) continue;
      const off = Math.hypot(at.x - o.at.x, at.z - o.at.z);
      if (off < far && Math.abs(at.y - o.at.y) < 4) {
        far = off;
        near = at;
      }
    }
  }
  regards(o, near, far, d.dt);
}

/** On their back in bed. */
function drawAsleep(d: Drawing, o: One, n: number) {
  const { look, pose } = o.bodies[n];
  const rig = d.standAt(o.bed);
  lie(rig, n);
  doll(rig, look, pose);
  if (pose.far < 2) snores(d.standAt(o.bed).move(n ? 0.86 : 0, 1.25, 0.8), d.now, o.who * 0.37 + n * 0.21);
}
function drawFigure(d: Drawing, o: One, n: number) {
  const b = o.bodies[n];
  const { pose } = b;
  const { at, person } = o;
  const what = pose.act;
  const down = what === DOWN ? clamp((at.rest - OPENS) / (UNDER - OPENS), 0, 1) : 0;
  const size = what === SAIL ? sizeAsail(o) : 1;
  if (down >= 1 || size <= 0.02) return;
  const rig = d.standAt({
    x: b.x,
    y: b.y - smooth(down) * (person.tall + 0.3) + (what === SAIL ? d.stage.heave(b.x, b.z) + 0.02 : 0),
    z: b.z,
    yaw: b.yaw,
  });
  if (size < 1) rig.scale(size);
  doll(rig, b.look, pose);
  const isOnGround = pose.far < 2 && !at.up;
  if (n && !person.beside) {
    if (isOnGround) d.shade(b, 0.55, 0.5);
    return;
  }
  if (!n) drawCase(d, o);
  if (isOnGround && what !== SAIL && what !== DOWN) d.shade(b, person.wide * 2, 0.7);
}
/** In their hand on the way out, or open at their feet. */
function drawCase(d: Drawing, o: One) {
  const b = o.bodies[0];
  const { act: what, step } = b.pose;
  if (what !== OFF && what !== PACK) return;
  const rig = d.standAt(b);
  if (what === PACK) rig.move(0, 0, -0.85);
  else rig.move(o.person.wide + 0.12, 0.66 + Math.abs(Math.cos(step)) * 0.04, -0.02).rx(Math.sin(step) * 0.12);
  suitcase(rig, CASES[o.who] ?? '#b98a4e', what === PACK);
}

/** Over whoever has something for you, unless they are busy. */
export function drawMark(d: Drawing, o: One, far: number) {
  const { ware, person } = o;
  const { x, y, z, pose } = o.bodies[0];
  const isFree = pose.act === IDLE || pose.act === WORK || pose.act === HABIT || pose.act === HAIL;
  if (far >= MARKED || ware.favour === NONE || ware.has || !isFree) return;
  const swaps = ware.favour === SWAPS;
  d.lights(MARK);
  d.rig.reset().move(x, y + person.tall + (pose.wet ? 0.95 : 0.5), z);
  sign(d.rig, d.now, swaps ? SWAPPING : WANTS, swaps);
}
