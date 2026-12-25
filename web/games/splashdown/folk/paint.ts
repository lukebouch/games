// Paint, and the island's people: what a ball meets of them, what it leaves on them, and what they think of it.
import { BALL_R, ticks } from '../../../engine/numbers.ts';
import { sees } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import type { Spot } from '../parts.ts';
import { strewn } from '../toys/toy.ts';
import { CROSS, DOWN, DUCK, GONE, HOVER, NAP, RUN, type At } from './act.ts';
import { DUCKS, HIT } from './lines.ts';
import { strikes } from './lumps.ts';
import { stain } from './told.ts';
import { PACKING, apart, yawTo, type Folk, type Village } from './village.ts';

/**
 * Seconds that somebody they were cross with is not spoken to, and that paint stays on them, dry and in the rain, and
 * how much of it is kept on each.
 */
const HUFFS = 22;
const DRIES = 16;
const RAINS = 5;
const COAT = 10;
/** How near paint has to land to matter to them. */
const NEAR = 4.5;

export class Paint {
  private readonly village: Village;
  /** Whom the last ball asked after met, and which of those with them, counted from 1. */
  private met: { f: Folk; n: number } | null = null;
  constructor(village: Village) {
    this.village = village;
  }

  /** How far along a ball's way it first meets any of them or what is theirs, or null. */
  blocks(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number | null {
    let near = strikes(strewn(this.village.world), BALL_R, ox, oy, oz, dx, dy, dz);
    this.met = null;
    for (const f of this.village.all) {
      const isDown = f.act[0] === GONE || (f.act[0] === DOWN && f.at.rest > 2);
      if (isDown || Math.abs(f.at.x - ox) > 12 || Math.abs(f.at.z - oz) > 12) continue;
      const { person } = f;
      const wide = person.wide + BALL_R;
      const tall = person.tall * stoop(f);
      for (let n = 0; n <= f.crew.length; n++) {
        const at = n ? f.crew[n - 1] : f.at;
        const far = meets(at, wide, n && !person.beside ? tall * 0.75 : tall, ox, oy, oz, dx, dy, dz);
        if (far !== null && (near === null || far < near)) {
          near = far;
          this.met = { f, n };
        }
      }
    }
    return near;
  }
  /** That ball was somebody's, and hit there. */
  hit(p: Player, at: readonly [x: number, y: number, z: number]) {
    if (!this.met) return;
    const { village } = this;
    const { f, n } = this.met;
    const now = village.host.ticks;
    f.coat = [...f.coat, stainOf(f, n, at, village.host.teams ? p.team : p.color)].slice(-COAT);
    f.dries = village.after(DRIES);
    f.cross.set(p.id, village.after(HUFFS));
    f.up = village.after(30);
    f.shy = now;
    if (f.going > PACKING || f.act[0] === HOVER || now < f.angry) return;
    f.angry = village.after(1.6);
    village.say(f, HIT, -1, true);
    if (f.fled || f.gift || f.going) return;
    f.scares++;
    if (f.scares > 2) {
      f.scares = 1;
      f.shy = now - 40;
      scares(village, f, p.body.x, p.body.z, p);
      return;
    }
    village.stop(f, CROSS, yawTo(f.at, p.body), 2.6);
  }
  /** Some of it has landed there, that `by` fired. */
  lands(at: readonly number[], by: Player | undefined) {
    const { village } = this;
    for (const f of village.all) {
      if (Math.abs(at[0] - f.at.x) < NEAR && Math.abs(at[2] - f.at.z) < NEAR && Math.abs(at[1] - f.at.y - 1) < 4)
        scares(village, f, at[0], at[2], by);
    }
  }
  /** Something has burst there. */
  bursts(at: readonly number[], reach: number, by: Player | undefined) {
    const { village } = this;
    const to = { x: at[0], z: at[2] };
    for (const f of village.all) {
      if (apart(to, f.at) < reach + 7 && Math.abs(at[1] - f.at.y) < 12) scares(village, f, at[0], at[2], by);
    }
  }
}

/** A coat of it goes, a splat at a time. */
export function dries(village: Village, f: Folk) {
  if (!f.coat.length || village.host.ticks <= f.dries) return;
  f.coat = f.coat.slice(1);
  f.dries = village.after(village.day().rain > 0.2 ? RAINS : DRIES);
}

/** How much of how tall they are is left as they are now. */
function stoop(f: Folk): number {
  if (f.act[0] === NAP) return 0.5;
  return f.act[0] === DUCK && f.at.rest >= 0 ? 0.62 : 1;
}
function stainOf(f: Folk, n: number, at: readonly [x: number, y: number, z: number], color: number): number {
  const o = n ? f.crew[n - 1] : f.at;
  const side = Math.round((Math.atan2(at[0] - o.x, at[2] - o.z) - o.yaw + Math.PI * 9) / (Math.PI / 4)) & 7;
  const up = Math.max(0, Math.min(15, Math.round(((at[1] - o.y) / f.person.tall) * 15)));
  return stain(color, n, side, up);
}
/** How far along a ball's way it meets something upright and as good as round, or null. */
function meets(
  at: At,
  r: number,
  tall: number,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): number | null {
  const x = ox - at.x;
  const z = oz - at.z;
  const a = dx * dx + dz * dz;
  const c = x * x + z * z - r * r;
  const m = x * dx + z * dz;
  let far = 0;
  if (c > 0) {
    const s = m * m - a * c;
    if (m >= 0 || s < 0) return null;
    far = (-m - Math.sqrt(s)) / a;
  }
  const y = oy + dy * far - at.y;
  return far <= 1 && y > -BALL_R && y < tall + BALL_R ? far : null;
}

/**
 * Out of the way of paint at (x, z): down where they are the first time, and the next, off to somewhere whoever fired
 * it can't see them.
 */
function scares(village: Village, f: Folk, x: number, z: number, by: Player | undefined) {
  const now = village.host.ticks;
  const what = f.act[0];
  if (f.going > PACKING || what === HOVER || what === GONE || now - f.shy < 24) return;
  f.scares = now - f.shy < ticks(12) ? f.scares + 1 : 1;
  f.shy = now;
  f.up = village.after(30);
  if (f.gift || f.fled) return;
  if (village.rnd() < 0.6) village.say(f, DUCKS);
  if (f.scares < 2) village.stop(f, DUCK, yawTo(f.at, { x, z }) + Math.PI, village.span(2.2, 3.4));
  else if (what !== DUCK || f.at.rest >= 0) runsOff(village, f, { x, z }, by);
}
function runsOff(village: Village, f: Folk, from: { x: number; z: number }, by: Player | undefined) {
  const eye = by?.body;
  const isHidden = (p: Spot) => (eye ? !sees(village.world, eye.x, eye.y + 1.5, eye.z, p.x, p.y + 1, p.z) : true);
  for (let i = 0; i < 24; i++) {
    const p = village.some(f.home.yard);
    const d = apart(p, f.at);
    if (d < 3 || d > 18 || apart(p, from) < 5 || (i < 18 && !isHidden(p))) continue;
    if (village.go(f, DUCK, RUN, p, village.rnd() * 6.28, village.span(3.5, 6))) return;
  }
  village.stop(f, DUCK, f.at.yaw, 4);
}
