// How a small animal gets about: one step of whatever it is about, whether that is going along with somebody (heel.ts),
// riding in something, holding still at something it has noticed, or going off by itself.
// The server and every browser run this for themselves from where its person is, and never tell each other how it came
// out. None of it matters to the inch: nothing collides with one, and water goes through it, though not without wetting
// it.
import { TICK } from '../../../shared/protocol.ts';
import type { World } from '../../../engine/world.ts';
import type { Tide } from '../sea/surface.ts';
import { cellAt, landOf } from '../wildlife/land.ts';
import { clear, found, tread } from './ground.ts';
import { HIGH, heels } from './heel.ts';
import { SIT, type Kind } from './kinds.ts';
import {
  ABOARD,
  GLADLY,
  GOING,
  GROUND,
  MOPES,
  POINTS,
  ROOTS,
  SHOULDER,
  faces,
  put,
  straighten,
  type Lead,
  type Moment,
  type Pal,
  type Spot,
} from './pal.ts';
import { notes } from './tracks.ts';
import { AWAY, BUTT, COWER, GLAD, HEEL, POINT, RIDE, ROOT, STAY, WAIT, WAY, type Act } from './told.ts';
import { goes, halts, leapTo, leaps, stays, walk } from './walk.ts';
import { dries } from './wet.ts';

/** Seconds the goat paws the ground before it comes, and how long it goes on coming for. */
export const BRACES = 0.55;
const CHARGES = 0.7;

// ---- Its person
/** Where they are now, as whoever runs this knows it. */
export type Standing = Spot & { yaw: number; crouch: boolean };
/**
 * Keeps up with where they are and how they go, `dt` seconds since the last time. Whether they walk, ride or fly comes
 * of how far off the ground they are, which everybody knows.
 */
export function follows(l: Lead, w: World, kind: Kind, at: Standing, dt: number, tide?: Tide) {
  const { x, y, z } = at;
  const jumped = Math.abs(x - l.x) + Math.abs(z - l.z) > 9;
  if (jumped) l.vx = l.vz = 0;
  else if (dt > 0) {
    const ease = 1 - Math.exp(-dt * 14);
    l.vx += ((x - l.x) / dt - l.vx) * ease;
    l.vz += ((z - l.z) / dt - l.vz) * ease;
  }
  l.x = x;
  l.z = z;
  l.speed = Math.sqrt(l.vx * l.vx + l.vz * l.vz);
  if (l.speed > 0.8) l.head = Math.atan2(-l.vx, -l.vz);
  l.yaw = at.yaw;
  l.crouch = at.crouch;
  // Swimming, their feet are a good way under the top.
  const floor = tread(w, kind, x, z, y + 0.1, tide);
  const under = y - floor;
  l.on = under < 0.4 && under > (found.swims ? -2.2 : -0.5);
  l.afoot = under < 1.7 && under > -2.2;
  l.y = l.on ? floor : y;
}

// ---- The animal
/** What it is about this moment, one step of it. */
export function go(p: Pal, now: Moment) {
  const { act, lead } = now;
  const what = act[0];
  dries(p, now);
  if (act !== p.act) begins(p, now);
  if (what === AWAY) {
    p.here = false;
    return;
  }
  if (what === WAIT) return;
  if (!p.here) {
    if (!lead) return;
    appears(p, now, lead);
  }
  if (what === RIDE) {
    rides(p, now);
    return;
  }
  // Out again after them.
  if (p.place === ABOARD) {
    p.place = GROUND;
    p.made = p.at = 0;
    if (lead) leapTo(p, lead.x + Math.cos(lead.yaw) * 0.9, lead.y, lead.z - Math.sin(lead.yaw) * 0.9);
  }
  if (what === HEEL) {
    if (lead) heels(p, now, lead);
    return;
  }
  // Off somebody's shoulder for anything else.
  if (p.place === SHOULDER) {
    const y = lead ? lead.y : p.y - HIGH;
    leapTo(p, p.x - Math.sin(p.yaw) * 0.7, y, p.z - Math.cos(p.yaw) * 0.7);
  }
  if (lead) notes(p, lead);
  if (!leaps(p, now, null, p.yaw)) DOES[what]?.(p, now);
}
/** One step of each thing it can be about on its own feet, by act. */
const DOES: Partial<Record<number, (p: Pal, now: Moment) => void>> = {
  [GLAD](p, now) {
    p.doing = GLADLY;
    if (now.lead) faces(p, now.lead.x, now.lead.z);
    stays(p, now);
    p.since += now.dt;
  },
  [POINT](p, now) {
    p.doing = POINTS;
    faces(p, now.act[2] / 10, now.act[3] / 10);
    stays(p, now);
  },
  [ROOT](p, now) {
    p.doing = ROOTS;
    faces(p, now.act[2] / 10, now.act[3] / 10);
    goes(p, now, p.faceX, p.faceZ, 0.42, p.kind.trot);
  },
  // Flat on the ground, until it has gone by.
  [COWER](p, now) {
    p.doing = MOPES;
    p.faces = false;
    stays(p, now);
  },
  [STAY](p, now) {
    p.doing = MOPES;
    faces(p, now.act[2] / 10, now.act[3] / 10);
    const d = Math.hypot(p.faceX - p.x, p.faceZ - p.z);
    goes(p, now, p.faceX, p.faceZ, 0.95, d > 5 ? p.kind.run * 0.8 : p.kind.trot);
  },
  [BUTT]: charges,
  [WAY]: travels,
};
/** It gives fair warning, a hoof going at the ground, and then it comes. */
function charges(p: Pal, now: Moment) {
  const { foe, act, tick } = now;
  const t = (tick - act[1]) * TICK;
  if (!foe || t < BRACES) {
    p.doing = POINTS;
    if (foe) faces(p, foe.x, foe.z);
    stays(p, now);
    return;
  }
  p.doing = GOING;
  const { run } = p.kind;
  const dx = foe.x - p.x;
  const dz = foe.z - p.z;
  const d = Math.hypot(dx, dz) || 1;
  if (t < BRACES + CHARGES && d > 0.5) walk(p, now, (dx / d) * run, (dz / d) * run);
  else halts(p, now);
}
/** By itself, from corner to corner of the way it was given. */
function travels(p: Pal, now: Moment) {
  const { act } = now;
  p.doing = GOING;
  const last = act.length - 2;
  const i = Math.min(last, 4 + p.leg * 2);
  const x = act[i] / 10;
  const z = act[i + 1] / 10;
  const d = Math.hypot(x - p.x, z - p.z);
  if (i < last && d < 0.8) p.leg++;
  if (i === last && d < 0.6) {
    halts(p, now);
    p.since += now.dt;
    return;
  }
  p.since = 0;
  const speed = Math.min(p.kind.run * 0.55, p.kind.trot * 1.5);
  walk(p, now, ((x - p.x) / d) * speed, ((z - p.z) / d) * speed);
}
/** In whatever carries its person. */
function rides(p: Pal, now: Moment) {
  const { seat, dt } = now;
  if (p.leap?.to === ABOARD) {
    leaps(p, now, seat, seat?.yaw ?? p.yaw);
    return;
  }
  if (!seat) return;
  if (p.place !== ABOARD) {
    p.leap = null;
    leapTo(p, seat.x, seat.y, seat.z, ABOARD);
    return;
  }
  straighten(p, seat.x, seat.y, seat.z, seat.yaw);
  p.speed = 0;
  p.doing = SIT;
  p.since += dt;
  p.wet = 0;
  p.swims = false;
  p.still = 0;
}

// ---- One thing after another
/** It is about something else than the last time. */
function begins(p: Pal, now: Moment) {
  const { act, lead, tide } = now;
  const what = act[0];
  p.act = act;
  p.leg = 0;
  p.think = 0;
  if (what === WAY && (!p.here || Math.hypot(p.x - act[2] / 10, p.z - act[3] / 10) > 8))
    setsOut(p, now.world, act, tide);
  if (what === HEEL || what === GLAD) {
    p.lost = false;
    p.stuck = 0;
  } else p.still = 0;
  if (what === GLAD && lead) comesDown(p, now, lead);
  // Out of one car of the train and into another.
  if (what === RIDE && p.place === ABOARD) p.place = GROUND;
}
/** Where the way it goes begins, facing along it. */
function setsOut(p: Pal, w: World, act: Act, tide?: Tide) {
  const x = act[2] / 10;
  const z = act[3] / 10;
  const land = landOf(w);
  const cell = cellAt(land, x, z);
  const y = cell < 0 ? 0 : Math.max(land.y[cell], tide ? -99 : land.water[cell] - (p.kind.float ?? 0));
  put(p, x, y, z, act.length > 5 ? Math.atan2(act[2] - act[4], act[3] - act[5]) : 0);
}
/** Nobody saw how it got here: beside them, or on them. */
function appears(p: Pal, { world, tide }: Moment, lead: Lead) {
  put(p, lead.x + Math.cos(lead.yaw) * 1.1, lead.y, lead.z - Math.sin(lead.yaw) * 1.1, lead.yaw);
  const y = tread(world, p.kind, p.x, p.z, lead.y, tide);
  if (Number.isNaN(y)) put(p, lead.x, lead.y, lead.z, lead.yaw);
  else p.y = p.hy = y;
  if (p.kind.shoulder) p.place = SHOULDER;
}
/** Down to them, off whatever it was up on, or out of whatever it was in. */
function comesDown(p: Pal, { world, tide }: Moment, lead: Lead) {
  const dx = p.x - lead.x;
  const dz = p.z - lead.z;
  const d = Math.sqrt(dx * dx + dz * dz) || 1;
  if (!p.here || p.place !== GROUND || p.leap || d > 3.5) return;
  const level = Math.abs(p.y - lead.y) < 0.3;
  if (level && clear(world, p, lead.x + (dx / d) * 0.7, lead.z + (dz / d) * 0.7, tide)) return;
  const x = lead.x + (dx / d) * 0.75;
  const z = lead.z + (dz / d) * 0.75;
  const y = tread(world, p.kind, x, z, lead.y, tide);
  if (!Number.isNaN(y)) leapTo(p, x, y, z);
}
