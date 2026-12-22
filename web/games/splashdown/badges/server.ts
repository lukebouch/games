// The server's side of ranger badges: deals everyone's, and sees to it that they get what they earn.
import { isRobot } from '../../../kit/robots.ts';
import type { Player } from '../../paintball/match.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { PLACES } from '../places.ts';
import { LAND, TASKS, WALK, dealTasks, isDone, rewards, type Task } from './tasks.ts';

export type Told = { /** Their three, however far they are with each. */ badges?: Task[] };
type Had = { tasks: Task[]; x: number; z: number; down: boolean; /** What they have done, each thing once. */ did: Set<string> };

export const badges = (h: Host): Part => {
  const all = new Map<number, Had>();
  /** Robots have none: they'd never tell. */
  const of = (p: Player) => { let q = all.get(p.id); if (!q && !isRobot(p.id)) all.set(p.id, q = { tasks: dealTasks(h.world, h.rnd), x: NaN, z: NaN, down: false, did: new Set() }); return q; };
  function got(p: Player, q: Had, i: number, n: number) {
    const t = q.tasks[i];
    if (isDone(t) || n === t[3]) return;
    const now: Task = [t[0], t[1], t[2], Math.min(TASKS[t[0]].need, Math.round(n * 10) / 10)];
    q.tasks = q.tasks.map((o, j) => j === i ? now : o);
    if (isDone(now)) for (const kind of rewards(q.tasks.filter(isDone).length, h.rnd)) h.lay(kind, [p.body.x, p.body.y, p.body.z]);
  }
  return {
    tick() {
      if (h.ticks % 6) return;
      for (const p of h.players) {
        const b = jumper(p), q = p.alive && !b.aboard && !b.air ? of(p) : null;
        if (!q) continue;
        const at = (n: number) => Math.hypot(PLACES[n].x - b.x, PLACES[n].z - b.z) < PLACES[n].r, far = Math.hypot(b.x - q.x, b.z - q.z);
        for (let i = 0; i < q.tasks.length; i++) {
          const t = q.tasks[i], k = t[0];
          // Walking is counted on their own feet only.
          if (k === WALK) { if (b.ground && !b.mount && !b.train?.on && far < 1.5) got(p, q, i, t[3] + far); }
          else if (k === LAND) { if (!q.down && at(t[1])) got(p, q, i, 1); }
          else got(p, q, i, TASKS[k].now?.(t[3], b, p, at, t) ?? t[3]);
        }
        q.x = b.x; q.z = b.z; q.down = true;
      }
    },
    out(p) {
      const by = h.find(p.by), q = by && by !== p ? of(by) : null;
      if (!by || !q || !by.alive) return;
      const far = Math.hypot(by.body.x - p.body.x, by.body.y - p.body.y, by.body.z - p.body.z);
      q.tasks.forEach((t, i) => got(by, q, i, TASKS[t[0]].splat?.(t[3], far, jumper(by)) ?? t[3]));
    },
    did(p, what, which) {
      const q = of(p), one = `${what} ${which}`;
      if (!q || q.did.has(one)) return;
      q.did.add(one); q.tasks.forEach((t, i) => { if (TASKS[t[0]].deed === what) got(p, q, i, t[3] + 1); });
    },
    view: () => ({}),
    own(id) { const p = h.find(id), q = p && of(p); return q ? { badges: q.tasks } : {}; },
  };
};
