// The server's side of the rides: whose turn it is, who is on what, and what stops a ball. Everything else follows from
// the world and the match's ticks.
import { IDLE, holding, tidy, type Control } from '../fight/messages.ts';
import type { Player } from '../fight/players.ts';
import type { Jumper } from '../jumper.ts';
import { isRobot } from '../../../kit/robots.ts';
import { round } from '../../../kit/math.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { ridesOf, stretchAt, type Cannon, type Zip } from './lines.ts';
import { hitCar } from './hull.ts';
import { ridden, type Rail } from './step.ts';
import { ON, placeOn, type Told } from './told.ts';

export type { Told } from './told.ts';

/** Someone doing nothing. */
const still = (p: Player): Control => ({ ...IDLE, b: holding(p.weapon.gun), yaw: p.yaw, pitch: p.pitch });
/** Metres of a line there must be between one and the next, and ticks before a cannon takes another. */
const APART = 8;
const NEXT = 80;
/** How near a line's top they have to be to be told whether it is free, in metres. */
const BY_LINE = 8;
/** Browsers need no more than this many ticks of a flight. */
const LONGEST = 200;

export function rides(host: Host): Part {
  const all = ridesOf(host.world);
  if (all.none) return { view: () => ({ riders: [] }) };
  /** When each cannon was last in use. */
  const used = new Map<number, number>();

  /** Whether someone else is still too near the top of a line for `p` to go. */
  const taken = (q: Zip, p: Player, alive: Player[]) =>
    alive.some(other => {
      const rail = jumper(other).rail;
      return other !== p && rail?.on === 'zip' && rail.n === q.n && rail.u * stretchAt(q, rail.u) < APART;
    });
  /** Tells them whether the ride they are by isn't theirs to take just now. */
  function tellBusy(p: Player, b: Jumper, alive: Player[]) {
    if (!b.by) return;
    const near = all.zips.find(q => (b.x - q.x0) ** 2 + (b.z - q.z0) ** 2 < BY_LINE * BY_LINE);
    const busy = near ? taken(near, p, alive) : isRobot(p.id);
    if (busy !== !!b.by.busy) b.by = busy ? { t: b.by.t, busy } : { t: b.by.t };
  }
  /** Whatever carries them has them no longer. */
  function letGo(p: Player) {
    const b = jumper(p);
    delete b.rail;
    delete b.by;
  }
  /** Whoever steps up to a cannon that is ready gets in. */
  function load(c: Cannon, alive: Player[]) {
    if (host.ticks - (used.get(c.n) ?? -NEXT) < NEXT) return;
    const p = alive.find(p => !isRobot(p.id) && !jumper(p).floored && canGetIn(jumper(p), c));
    if (!p) return;
    const b = jumper(p);
    b.rail = { on: 'barrel', n: c.n, t: 0, x: b.x, y: b.y, z: b.z };
    b.vx = b.vy = b.vz = 0;
    used.set(c.n, host.ticks);
  }

  return {
    tick() {
      const alive = host.players.filter(p => p.alive);
      for (const p of alive) {
        const b = jumper(p);
        const { rail } = b;
        // Someone whose controls are late is still carried on.
        if (rail?.on === 'car' && b.by && b.by.t < host.ticks)
          ridden(host.world, b, { ...p.weapon }, still(p), host.ticks);
        if (rail?.on === 'barrel') used.set(rail.n, host.ticks);
        tellBusy(p, b, alive);
      }
      for (const c of all.cannons) load(c, alive);
    },
    steps(p) {
      // They hold on to whatever has them, and look where it is taking them.
      const { rail } = jumper(p);
      const q = rail?.on === 'zip' && all.zips.find(z => z.n === rail.n);
      return q ? [{ seq: 1, k: tidy({ ...still(p), yaw: Math.atan2(-q.dx, -q.dz) }) }] : null;
    },
    safe: p => jumper(p).rail?.on === 'barrel',
    floored: letGo,
    out: letGo,
    blocks: (x, y, z, dx, dy, dz) => hitCar(all.cables, host.ticks, { x, y, z, dx, dy, dz }),
    view() {
      const riders: number[] = [];
      for (const p of host.players) {
        const rail = p.alive ? jumper(p).rail : undefined;
        if (rail && rail.on !== 'balloon') riders.push(p.id, ...toldOf(rail));
      }
      return { riders } satisfies Told;
    },
  };
}
/** On their feet at the back of it, and with nothing else that has them. */
function canGetIn(b: Jumper, { at }: Cannon) {
  const free = b.ground && !b.rail && !b.air && !b.aboard && !b.drive && !b.seat;
  return free && Math.abs(b.x - at.x) < 0.8 && Math.abs(b.z - at.z) < 0.8 && Math.abs(b.y - at.y) < 0.7;
}
/** All but their id, as Told.riders has it. */
function toldOf(rail: Exclude<Rail, { on: 'balloon' }>) {
  const { n, along, across } = placeOn(rail);
  const kind = ON.indexOf(rail.on);
  if (rail.on === 'fair') return [kind, n, rail.start, 0];
  if (rail.on === 'zip') return [kind, n, round(along, 1e5), 0];
  if (rail.on === 'car') return [kind, n, round(along, 100), round(across, 100)];
  return [kind, n, rail.on === 'barrel' ? along : Math.min(along, LONGEST), 0];
}
