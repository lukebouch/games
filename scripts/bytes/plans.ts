// For each game: how its seats are filled for a measured match, and what its browsers send.
import type { ClientMsg } from '../../shared/protocol.ts';
import { levels as holes } from '../../games/divot-derby/levels/index.ts';
import * as PB from '../../games/paintball/protocol.ts';
import { Predictor } from '../../games/paintball/predict.ts';
import { worldOf } from '../../games/paintball/maps/index.ts';
import { RIFLE } from '../../games/paintball/rules.ts';
import type { Headless, Script } from './client.ts';
import type { Plan } from './room.ts';

/** For the first match in the room, the only one a plan plays. */
const input = (data: unknown): ClientMsg => ({ t: 'input', match: 1, data });
/** Seconds to ticks. */
const s = (n: number) => Math.round(n * 60);

/** A stick held one way for a while, then another: -1, 0 or 1 on each axis. */
function wander(random: () => number, most = 1.5) {
  let dx = 0, dy = 0, left = 0;
  return () => {
    if (left-- <= 0) { dx = Math.floor(random() * 3) - 1; dy = Math.floor(random() * 3) - 1; left = s(0.3 + random() * most); }
    return { dx, dy };
  };
}
/** True now and then, for `hold` ticks at a time, about `share` of the time. */
function sometimes(random: () => number, share: number, hold = 1) {
  let left = 0;
  return () => {
    if (left > 0) { left--; return true; }
    if (random() >= share / hold) return false;
    left = hold - 1;
    return true;
  };
}
/** A browser that sends a control every tick while `on(view)` says the match is moving, as the racers and shooters do. */
function every(on: (view: any) => boolean, control: (seq: number) => unknown): Script {
  let seq = 0;
  return { tick: c => (c.view && on(c.view) ? input(control(++seq)) : null) };
}
const phase = (...names: string[]) => (v: any) => names.includes(v.phase);

/** Steers by what is on screen: runs at the nearest enemy, looks at them and fires, through the client's own Predictor and packing. */
function paintballer(random: () => number): Script {
  const ahead = new Predictor(), move = wander(random, 2);
  let world: ReturnType<typeof worldOf> | null = null, yaw = 0, pitch = 0, burst = 0;
  return {
    view: (_c, v: PB.View, own: PB.Own) => { world ??= worldOf(v.map); ahead.snap(world, own, v.phase === 'play'); },
    tick(c: Headless) {
      const v = c.view as PB.View | null;
      if (!v || !world) return null;
      const me = ahead.me, mine = v.players.find(p => p.id === c.id);
      const foes = me && mine ? v.players.filter(p => p.p && p.id !== c.id && (mine.team < 0 || p.team !== mine.team)) : [];
      const near = me && foes.sort((a, b) => Math.hypot(a.p![0] - me.x, a.p![2] - me.z) - Math.hypot(b.p![0] - me.x, b.p![2] - me.z))[0];
      const { dx, dy } = move();
      let b = PB.holding(RIFLE), fwd = dy, side = dx;
      if (me && near) {
        const x = near.p![0] - me.x, y = near.p![1] - me.y, z = near.p![2] - me.z, far = Math.hypot(x, z);
        yaw = Math.atan2(-x, -z) + (random() - 0.5) * 0.08; pitch = Math.atan2(y, far);
        fwd = far > 12 ? 1 : dy;
        if (far < 45 && burst <= 0 && random() < 0.03) burst = s(0.4 + random());
      } else yaw += (random() - 0.5) * 0.05;
      if (burst-- > 0) b |= PB.FIRE;
      if (random() < 0.004) b |= PB.JUMP;
      ahead.tick(world, PB.tidy({ b, side, fwd, yaw, pitch }), v.phase === 'play', c.id);
      const i = ahead.take();
      return i && input(i);
    },
  };
}

/** Aims at the cup, give or take, once the ball has stopped and they have had a moment to line up. */
function golfer(random: () => number): Script {
  let wait = 0, sent = '';
  return {
    tick(c) {
      const v = c.view, me = v?.players.find((p: any) => p.id === c.id);
      if (!v || v.phase !== 'play' || !me || me.life !== 'play' || me.moving) { wait = s(1 + random() * 2); return null; }
      const key = `${v.hole}:${me.strokes}`;
      if (key === sent || wait-- > 0) return null;
      sent = key;
      const [cx, cy] = holes[v.holes[v.hole]].cup, far = Math.hypot(cx - me.x, cy - me.y);
      return input({ a: 'shot', hole: v.hole, strokes: me.strokes, angle: Math.atan2(cy - me.y, cx - me.x) + (random() - 0.5) * 0.6, power: Math.min(1, Math.max(0.05, far / 40 + (random() - 0.3) * 0.3)) });
    },
  };
}

/** Each game's plan, in the order of games/server.ts. A person's script is what their browser sends: fed to the room unless `away`, and counted as what goes up either way. */
export const PLANS: Plan[] = [
  {
    game: 'boom-party', settings: { robots: 7, lives: 10 }, people: 1,
    how: '1 person with a scripted browser (wanders, fires, drops bombs) and 7 robots: robots fill to 8 tanks at most. 10 lives each, as with 1 life the match is over by 23 s.',
    script: r => { const m = wander(r), f = sometimes(r, 0.2, 20), a = sometimes(r, 0.02, 6); return every(phase('play'), seq => ({ seq, ...m(), a: a(), f: f(), aim: r() * 6.28 - 3.14 })); },
  },
  {
    game: 'paintball', settings: { map: 3, fill: 3 }, people: 4,
    how: '4 people with scripted browsers (run at and shoot the nearest enemy, through the real Predictor and packing) and 20 robots on Castle Creek, the large map: all 24 seats, Team Battle, day.',
    script: paintballer,
  },
  {
    game: 'night-shift', settings: {}, people: 8,
    how: '8 people with scripted browsers (wander, grab, pose and light switches): Night Shift has no robot thieves, only a robot guard for a guard who is away. The first person in turn is the guard.',
    script: r => { const m = wander(r), a = sometimes(r, 0.15, 30), b = sometimes(r, 0.03, 10), c = sometimes(r, 0.005, 2); let aim = 0; const s: Script = every(phase('play'), seq => ({ seq, ...m(), a: a(), b: b(), c: c(), aim: guard ? aim += (r() - 0.5) * 0.2 : null })); let guard = false; return { ...s, view: (_c, _v, own) => { guard = own?.role === 'guard'; } }; },
  },
  {
    game: 'dead-weight', settings: {}, people: 6,
    how: '6 people (every seat) with scripted browsers (wander, grab now and then): Dead Weight has no robots.',
    script: r => { const m = wander(r); let g = 0; return every(phase('play'), seq => { if (r() < 0.02) g++; return { seq, ...m(), g }; }); },
  },
  {
    game: 'pecking-order', settings: {}, people: 8,
    how: '8 people (every seat) with scripted browsers that steer about and flap: Pecking Order has no robots. Nobody draws in the edit phase, which waits out its time.',
    script: r => { const m = wander(r), f = sometimes(r, 0.3, 8); return every(phase('grid', 'race'), seq => ({ a: 'run', seq, dx: m().dx, dy: 0, f: f() })); },
  },
  {
    game: 'divot-derby', settings: {}, people: 8,
    how: '8 people (every seat) with scripted browsers that putt at the cup, give or take, 1 to 3 s after their ball stops: Divot Derby has no robots.',
    script: golfer,
  },
  {
    game: 'repo-derby', settings: { bots: 8 }, people: 1,
    how: '1 person whose connection drops at the start, and 7 robot trucks (fill to 8). A person who drops is parked, not driven, so 7 of the 8 trucks race. Up: a fixture at the client\'s rate, not fed to the match.',
    away: true,
    script: r => { const m = wander(r); return every(phase('grid', 'race'), seq => ({ a: 'drive', seq, dx: Math.round(m().dx * 100) / 100, dy: -1, f: r() < 0.01, j: false })); },
  },
  {
    game: 'crumple-zone', settings: { fill: 8 }, people: 1,
    how: '1 person whose connection drops at the start, so a robot drives their car, and 7 robots: all 8 seats. Up: a fixture at the client\'s rate, not fed to the match.',
    away: true,
    script: r => { const m = wander(r); return every(phase('play'), seq => ({ seq, dx: Math.round(m().dx * 100) / 100, dy: -1, hb: r() < 0.02, horn: r() < 0.01 })); },
  },
  {
    game: 'hand-me-downs', settings: { fill: 8 }, people: 1,
    how: '1 person who stays connected but sends nothing, and 7 robot cars (fill to 8). Dropping them would have a robot drive their car, but with nobody connected the game hurries every phase on (races of 4 s), so they stay. Up: a fixture at the client\'s rate, not fed to the match.',
    script: r => { const m = wander(r); return { tick: c => (c.view && phase('grid', 'race')(c.view) ? input({ a: 'run', seq: c.ticks, x: m().dx / 2, y: 1, d: false }) : null), deliver: false }; },
  },
  {
    game: 'chess-club', settings: {}, people: 1,
    how: '1 person who stands up and says they are just watching, so robots play all 4 seats of one Bughouse board pair (a match of robots alone has one table). Up: their two messages, then a move every 7.5 s as a fixture, not fed to the match.',
    script: () => {
      let n = 0;
      return {
        tick: c => (c.ticks === 1 ? input({ a: 'sit', seat: -1 }) : c.ticks === 2 ? input({ a: 'ready' }) : null),
        fixture: c => (c.ticks % s(7.5) === 0 ? input({ a: 'move', board: 0, ply: 2 * ++n, move: { from: 12, to: 28 }, n }) : null),
      };
    },
  },
  {
    game: 'last-cage-up', settings: { fill: 8 }, people: 1,
    how: '1 person who stays connected but goes quiet, and 7 robots (fill to 8): after 2 quiet seconds a robot digs for them, and they are still sent their view as a connected browser would be. Up: a fixture at the client\'s rate, not fed to the match.',
    script: r => { const m = wander(r); return { tick: c => (c.view && phase('play')(c.view) ? input({ seq: c.ticks, ...m(), ram: r() < 0.05, dump: false, dyn: false }) : null), deliver: false }; },
  },
  {
    game: 'hung-out-to-dry', settings: { robots: 7 }, people: 1,
    how: '1 person whose connection drops at the start, so a robot flies their plane, and 7 robots: all 8 seats. Up: a fixture at the client\'s rate, not fed to the match.',
    away: true,
    script: r => every(phase('play'), seq => ({ seq, x: Math.round((r() - 0.5) * 64) / 64, y: Math.round((r() - 0.5) * 32) / 64, boost: r() < 0.2, fire: r() < 0.1, roll: false })),
  },
  {
    game: 'jailbreak', settings: { robots: 7 }, people: 1,
    how: '1 person whose connection drops at the start, so a robot plays them, and 7 robots: all 8 seats. Up: a fixture at the client\'s rate, not fed to the match.',
    away: true,
    script: r => { const m = wander(r); let look = 0; return every(phase('play'), seq => { const w = m(); return { seq, dx: w.dx, dy: w.dy, hit: r() < 0.1, alt: false, jump: r() < 0.01, look: look += (r() - 0.5) * 0.1, pitch: -0.1, slot: 0, deal: 0 }; }); },
  },
  {
    game: 'iron-tide', settings: { robots: 7 }, people: 1,
    how: 'One scripted captain steers and fires alongside seven robot ships in Pine Strait.',
    script: r => {
      const steer = wander(r);
      return every(phase('play'), seq => ({ seq, ...steer(), aim: Math.sin(seq / 90) * Math.PI, fire: r() < 0.1 }));
    },
  },
];
