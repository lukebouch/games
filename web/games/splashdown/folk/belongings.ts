// Draws what is about each of the island's people: where they work, what they have pitched, the crate with what they
// give on it, and whatever they have lost.
import { ALIVE } from '../fight/messages.ts';
import { KINDS } from '../gear.ts';
import { find } from '../models.ts';
import type { World } from '../../../engine/world.ts';
import { NAP } from './act.ts';
import { ACROSS, DOWN, type Sitter } from './canvas.ts';
import { MARK, NEAR, detail, type Drawing } from './drawing.ts';
import { FETCH, SPLAT } from './favours.ts';
import { DOLLY, GUS, HETTY, NELL, OOMPAH, OTTERS, OTTOLINE, PLUM, WICK } from './people.ts';
import { bed } from './props/beds.ts';
import { camp } from './props/camps.ts';
import { easel, onEasel } from './props/easel.ts';
import { props } from './props/work.ts';
import { ahead, favourOf, type One } from './seen.ts';
import { crate, sign, thing } from './things.ts';
import { NONE, SWAPS } from './told.ts';

/** How far off, in metres, what they have pitched is drawn, and what they work at. */
export const PITCHED = 190;
const WORKS = PITCHED * 0.8;
const CRATES = 85;
/** How far off her picture is made out, and painted. */
const PICTURE = 62;
/** How far off something lost is drawn, and marked, and either for whoever is looking for it. */
const LIES = 65;
const MARKED = 22;
const LOOKED_FOR = 120;
/** What the mark over somebody means: they would like something done, or would swap something. */
export const WANTS = '#ffd84a';
export const SWAPPING = '#6fe0d0';
const ANYBODYS = '#fff6e0';

const CLOTHS: Readonly<Record<number, string>> = {
  [PLUM]: '#8a4a78',
  [WICK]: '#2f3f5e',
  [DOLLY]: '#e0637c',
  [OTTOLINE]: '#a48fd0',
  [NELL]: '#3f6f7d',
  [GUS]: '#a5443a',
  [OTTERS]: '#4b7a58',
  [HETTY]: '#c2453b',
  [OOMPAH]: '#9c3a44',
};

/** All that stands about them. `far` is how far off that is. */
export function drawHome(d: Drawing, o: One, far: number) {
  const { field } = d.stage;
  const { work, bed: tent, crate: box } = o;
  if (far < WORKS && field.inView(work.x, work.y + 1, work.z, 2.6)) drawWork(d, o, far);
  if (field.inView(tent.x, tent.y + 1, tent.z, 2.4)) drawBed(d, o);
  if (far < CRATES && field.inView(box.x, box.y + 0.6, box.z, 1.2)) drawCrate(d, o);
}
function drawWork(d: Drawing, o: One, far: number) {
  const { work, setting } = o;
  setting.far = detail(d.farTo(work));
  props(d.standAt(work), o.who, setting);
  if (o.canvas) drawPicture(d, o, far);
  if (setting.far < 2 && o.who !== WICK && o.who !== NELL) {
    const { x, z } = ahead(work, 1.2);
    d.shade({ x, y: work.y, z, yaw: work.yaw }, 1.7, 1.2);
  }
}
function drawBed(d: Drawing, o: One) {
  const { setting, person } = o;
  const rig = d.standAt(o.bed);
  const isAbed = o.bodies[0].pose.act === NAP && o.at.rest >= 0;
  setting.far = detail(d.farTo(o.bed));
  if (d.isNight && person.night === 'bed') bed(rig, o.who, setting, isAbed, !!person.beside);
  else camp(rig, o.who, setting);
  if (setting.far < 2) d.shade(o.bed, 2, 2.1);
}
function drawCrate(d: Drawing, o: One) {
  const { ware, crate: at } = o;
  crate(d.standAt(at), CLOTHS[o.who] ?? '#c0503e', ware.favour === SWAPS, detail(d.farTo(at)));
  if (ware.kind >= 0 && ware.favour !== NONE) {
    d.rig
      .reset()
      .move(at.x, at.y + 0.53, at.z)
      .scale(0.62);
    find(d.rig, KINDS[ware.kind], d.now);
  }
  d.shade(at, 1.05, 0.85);
}

// ---- Her picture
const sitters: Sitter[] = [];
/** Some more of it, if she is at it, and as much of it as can be made out from here. */
function drawPicture(d: Drawing, o: One, far: number) {
  const world = d.stage.world();
  if (!world || !o.canvas || far > PICTURE) return;
  if (o.setting.busy || !o.painted) paints(d, o, world);
  easel(d.standAt(o.work));
  o.canvas.draw(onEasel(d.rig), dabsIn(far));
  d.rig.pop();
}
/** How many dabs across are one from there. */
function dabsIn(far: number): number {
  if (far < NEAR) return 1;
  return far < 40 ? 2 : 4;
}
/** The whole of it to begin with, and then a few dabs a frame. */
function paints(d: Drawing, o: One, world: World) {
  const { work } = o;
  sitters.length = 0;
  for (const p of d.view!.players) {
    const at = p.f & ALIVE ? d.at(p.id) : undefined;
    if (at && Math.abs(at.x - work.x) < 60 && Math.abs(at.z - work.z) < 60)
      sitters.push({ x: at.x, y: at.y, z: at.z, c: d.stage.colour(p.id) });
  }
  const dabs = o.painted ? Math.max(1, Math.min(6, Math.round(d.dt * 150))) : ACROSS * DOWN;
  o.canvas!.paint(world, work, sitters, daylight(d), dabs);
  o.painted = true;
}
function daylight({ weather: { hour } }: Drawing): number {
  if (hour === 'night') return 0.55;
  return hour === 'day' ? 1 : 0.86;
}

// ---- What is lost
const LOST = new Float32Array(4);
/**
 * What has been lost, and what is to be hit, with a mark over them for whoever is looking for them, as `isMine` says
 * you are.
 */
export function drawLost(d: Drawing, o: One, isMine: boolean) {
  const { ware } = o;
  const favour = favourOf(o);
  if (!favour) return;
  const far = d.farTo(ware);
  const lies = favour.sort === FETCH && !ware.has;
  if (far > (isMine ? LOOKED_FOR : LIES) || (!lies && !(isMine && favour.sort === SPLAT))) return;
  if (!d.stage.field.inView(ware.x, ware.y + 1.5, ware.z, 2.5)) return;
  if (lies) drawThing(d, o);
  if (!isMine && far > MARKED) return;
  let up = 3.4;
  if (lies) up = favour.thing === 'scout' ? 1.45 : 1.05;
  d.lights(MARK);
  d.rig
    .reset()
    .move(ware.x, ware.y + up, ware.z)
    .scale(isMine ? Math.min(3, 1 + far / 45) : 0.8);
  sign(d.rig, d.now, isMine ? WANTS : ANYBODYS, false);
}
function drawThing(d: Drawing, o: One) {
  const { x, y, z } = o.ware;
  const lost = favourOf(o)!.thing!;
  d.stage.field.light(x, y + 0.6, z, LOST);
  d.lights(LOST);
  d.rig
    .reset()
    .move(x, y + 0.02, z)
    .ry((x * 7) % 6);
  thing(d.rig.scale(lost === 'hen' || lost === 'scout' ? 1 : 1.25), lost, o.who, d.now);
  d.shade({ x, y, z, yaw: 0 }, 0.6, 0.5);
}
