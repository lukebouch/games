// Boom Party on a Playdate (shared/server/playdate.ts): a frame of only what playdate/boom-party draws, in whole numbers.
import * as G from './rules.ts';
import { robotName, isRobot } from '../../kit/robots.ts';
import type { PlaydateHalf } from '../../shared/server/playdate.ts';

const LIFE: Record<G.Life, number> = { alive: 0, dying: 1, ghost: 2, spectator: 3 };
const PHASE: Record<G.Phase, number> = { countdown: 0, play: 1, over: 2 };
/** Hundredths of a square, and whole degrees: as fine as a Playdate's 400 by 240 pixels can show. */
const at = (v: number) => Math.round(v * 100);
const deg = (r: number) => Math.round((r * 180) / Math.PI);
const tenths = (s: number) => Math.ceil(s * 10);

/**
 * `ph` phase, `l` whole seconds left, `w` the winner's id, `tu` whether turrets are on.
 * `p` players: [id, color, x, y, angle, life, aim, lives, shield, reload, charge, cooldown], times in tenths of a second.
 * `b` bombs: [cell, bars of fuse lit out of 8, flashing, a ghost's]. `s` shots: [x, y]. `o` lobs: [from x, from y, cell, percent flown].
 * `e` events: [0, ...cells] a blast, [1, id, by] a death, [2] a shot, [3] a drop, [4] a lob, [5] a bounce.
 * With a new map, `m` is its squares as digits (rules.ts FLOOR, BOX, FIXED) row by row, `mw` and `mh` its size, and `r` the robots' names.
 */
export const playdate: PlaydateHalf<G.View, G.Own> = {
  canSkip: v => !v.map && !v.events.length,
  frame(v, _own, _me, settings) {
    const s = G.inEffect(settings as G.Settings), full = (b: G.BombView) => (b.ghost ? G.LOB_FUSE : s.fuse);
    return {
      ph: PHASE[v.phase], l: Math.ceil(v.left), w: v.winner, tu: s.turrets ? 1 : 0,
      p: v.players.map(p => [p.id, p.color, at(p.x), at(p.y), deg(p.angle), LIFE[p.life], deg(p.aim), p.lives, tenths(p.shield), tenths(p.reload), tenths(p.charge), tenths(p.cooldown)]),
      b: v.bombs.map(b => { const look = G.fuseLook(b.fuse, full(b)); return [b.cell, look.lit, look.hot ? 1 : 0, b.ghost ? 1 : 0]; }),
      s: v.shots.map(x => [at(x.x), at(x.y)]),
      o: v.lobs.map(l => [at(l.from.x), at(l.from.y), l.cell, Math.round(100 * (1 - l.left / G.LOB_FLIGHT))]),
      e: v.events.map(e =>
        e.e === 'boom' ? [0, ...e.cells] : e.e === 'dead' ? [1, e.id, e.by] : e.e === 'shot' ? [2] : e.e === 'drop' ? [3] : e.e === 'lob' ? [4] : [5]),
      ...(v.map && {
        m: v.map.cells.join(''), mw: v.map.w, mh: v.map.h,
        r: Object.fromEntries(v.players.filter(p => isRobot(p.id)).map(p => [p.id, robotName(G.ROBOTS, p.id)])),
      }),
    };
  },
  // The crank turns the turret: up is up the screen. Folded away, it points the way the tank faces.
  input: ({ dx, dy, a, b, crank }) => ({ dx, dy, a, f: b, aim: crank === null ? null : ((crank - 90) * Math.PI) / 180 }),
};
