// For each game: how its seats are filled for a measured match, and what its browsers send.
import type { ClientMsg } from '../../shared/protocol.ts';
import * as PB from '../../games/paintball/protocol.ts';
import * as SD from '../../games/splashdown/fight/messages.ts';
import type { View as ButtonTable } from '../../games/button-bonk/rules.ts';
import * as DD from '../../games/doodle-dash/rules.ts';
import { PISTOL } from '../../games/splashdown/fight/numbers.ts';
import type { View as Auction } from '../../games/moon-market/rules.ts';
import { Predictor } from '../../games/paintball/predict.ts';
import { worldOf } from '../../games/paintball/maps/index.ts';
import { RIFLE } from '../../games/paintball/rules.ts';
import type { View as Railway } from '../../games/signal-cabin/rules.ts';
import { PLATFORMS, post } from '../../games/signal-cabin/rail.ts';
import { clamp } from '../../kit/math.ts';
import type { Page, Script } from './client.ts';
import type { Plan } from './room.ts';
import type { View as Golf } from '../../games/putter-cove/rules.ts';

/** For the first match in the room, the only one a plan plays. */
const input = (data: unknown): ClientMsg => ({ t: 'input', match: 1, data });
/** Seconds to ticks. */
const s = (n: number) => Math.round(n * 60);

/** A stick held one way for a while, then another: -1, 0 or 1 on each axis. */
export function wander(random: () => number, most = 1.5) {
  let dx = 0;
  let dy = 0;
  let left = 0;
  return () => {
    if (left-- <= 0) {
      dx = Math.floor(random() * 3) - 1;
      dy = Math.floor(random() * 3) - 1;
      left = s(0.3 + random() * most);
    }
    return { dx, dy };
  };
}
/** True now and then, for `hold` ticks at a time, about `share` of the time. */
function sometimes(random: () => number, share: number, hold = 1) {
  let left = 0;
  return () => {
    if (left > 0) {
      left--;
      return true;
    }
    if (random() >= share / hold) return false;
    left = hold - 1;
    return true;
  };
}
/**
 * A browser that sends a control every tick while `on(view)` says the match is moving, as the racers and shooters do.
 */
function every(on: (view: any) => boolean, control: (seq: number) => unknown): Script {
  let seq = 0;
  return { tick: c => (c.view && on(c.view) ? input(control(++seq)) : null) };
}
const phase =
  (...names: string[]) =>
  (v: any) =>
    names.includes(v.phase);

/**
 * Steers by what is on screen: runs at the nearest enemy, looks at them and fires, through the client's own Predictor
 * and packing.
 */
function paintballer(random: () => number): Script {
  const ahead = new Predictor();
  const move = wander(random, 2);
  let world: ReturnType<typeof worldOf> | null = null;
  let yaw = 0;
  let pitch = 0;
  let burst = 0;
  return {
    view: (_c, v: PB.View, own: PB.Own) => {
      world ??= worldOf(v.map);
      ahead.snap(world, own, v.phase === 'play');
    },
    tick(c: Page) {
      const v = c.view as PB.View | null;
      if (!v || !world) return null;
      const me = ahead.me;
      const mine = v.players.find(p => p.id === c.id);
      const foes =
        me && mine ? v.players.filter(p => p.p && p.id !== c.id && (mine.team < 0 || p.team !== mine.team)) : [];
      const near =
        me &&
        foes.sort((a, b) => Math.hypot(a.p![0] - me.x, a.p![2] - me.z) - Math.hypot(b.p![0] - me.x, b.p![2] - me.z))[0];
      const { dx, dy } = move();
      let b = PB.holding(RIFLE);
      let fwd = dy;
      let side = dx;
      if (me && near) {
        const x = near.p![0] - me.x;
        const y = near.p![1] - me.y;
        const z = near.p![2] - me.z;
        const far = Math.hypot(x, z);
        yaw = Math.atan2(-x, -z) + (random() - 0.5) * 0.08;
        pitch = Math.atan2(y, far);
        fwd = far > 12 ? 1 : dy;
        if (far < 45 && burst <= 0 && random() < 0.03) burst = s(0.4 + random());
      } else {
        yaw += (random() - 0.5) * 0.05;
      }
      if (burst-- > 0) b |= PB.FIRE;
      if (random() < 0.004) b |= PB.JUMP;
      ahead.tick(world, PB.tidy({ b, side, fwd, yaw, pitch }), v.phase === 'play', c.id);
      const i = ahead.take();
      return i && input(i);
    },
  };
}

/**
 * Takes the first word offered, scribbles strokes of a second or so while it is their turn to draw, sent as often as the
 * client sends them, and otherwise guesses wrong now and then.
 */
function doodler(random: () => number): Script {
  const send = (data: DD.Input) => input(data);
  const guess = sometimes(random, 1 / s(4));
  const pen = sometimes(random, 0.75, s(1));
  const stroke = scribble(random);
  let isDown = false;
  let hasPicked = false;
  let isOdd = false;
  const draw = () => {
    const was = isDown;
    isDown = pen();
    if (!isDown) return null;
    if (!was) stroke.begin();
    isOdd = !isOdd;
    return isOdd ? null : send(stroke.more());
  };
  return {
    tick(p: Page) {
      const v = p.view as DD.View | null;
      const own = p.own as DD.Own | null;
      if (!v) return null;
      if (v.phase !== 'choose') hasPicked = false;
      else if (own?.choices?.length && !hasPicked) {
        hasPicked = true;
        return send({ a: 'pick', i: 0 });
      }
      if (v.phase !== 'play') return null;
      if (v.drawer === p.id) return draw();
      return guess() ? send({ a: 'guess', text: `scribble ${Math.floor(random() * 100)}` }) : null;
    },
  };
}
/** One stroke after another, each from somewhere new, of any colour and width, that wanders over the paper. */
function scribble(random: () => number) {
  let id = 0;
  let x = 0;
  let y = 0;
  let turn = 0;
  let c = 0;
  let w = 0;
  return {
    begin() {
      id++;
      x = random() * DD.CANVAS_W;
      y = random() * DD.CANVAS_H;
      turn = random() * 6.28;
      c = 1 + Math.floor(random() * (DD.PALETTE.length - 1));
      w = Math.floor(random() * DD.WIDTHS.length);
    },
    more(): DD.Input {
      const at: number[] = [];
      for (let i = 0; i < 2; i++) {
        turn += (random() - 0.5) * 0.8;
        x = clamp(x + Math.cos(turn) * 8, 0, DD.CANVAS_W - 1);
        y = clamp(y + Math.sin(turn) * 8, 0, DD.CANVAS_H - 1);
        at.push(Math.round(x), Math.round(y));
      }
      return { a: 'draw', id, c, w, p: at };
    },
  };
}

/**
 * Each game's plan, in the order of games/server.ts. A person's script is what their browser sends: fed to the room
 * unless `away`, and counted as what goes up either way.
 */
export const PLANS: Plan[] = [
  {
    game: 'boom-party',
    settings: { robots: 7, lives: 10 },
    people: 1,
    how: '1 person with a scripted browser (wanders, fires, drops bombs) and 7 robots: robots fill to 8 tanks at most. 10 lives each, as with 1 life the match is over by 23 s.',
    script: r => {
      const m = wander(r);
      const f = sometimes(r, 0.2, 20);
      const a = sometimes(r, 0.02, 6);
      return every(phase('play'), seq => ({ seq, ...m(), a: a(), f: f(), aim: r() * 6.28 - 3.14 }));
    },
  },
  {
    game: 'paintball',
    settings: { map: 3, fill: 3 },
    people: 4,
    how: '4 people with scripted browsers (run at and shoot the nearest enemy, through the real Predictor and packing) and 20 robots on Castle Creek, the large map: all 24 seats, Team Battle, day.',
    script: paintballer,
  },
  {
    game: 'putter-cove',
    people: 8,
    settings: { holes: 9 },
    how: '8 players putting in different directions when their balls stop.',
    script: random => {
      let last = -1;
      return {
        tick({ view, id }) {
          const v: Golf | null = view;
          const p = v?.players.find(q => q.id === id);
          if (v?.phase !== 'play' || !p || p.ball.in || p.ball.vx || p.ball.vy || p.strokes >= 6) return null;
          const key = v.hole * 10 + p.strokes;
          if (last === key) return null;
          last = key;
          return input({ hole: v.hole, stroke: p.strokes, angle: random() * Math.PI * 2, power: 0.5 + random() * 0.5 });
        },
      };
    },
  },
  {
    game: 'splashdown',
    settings: { fill: 3 },
    people: 4,
    how: '4 people with scripted browsers (run about the plane until they are hurried out of it, then about the island) and 20 robots: all 24 seats, friends on one side.',
    script: r => {
      const m = wander(r, 2);
      return every(phase('play'), seq => {
        const { dx, dy } = m();
        return {
          a: 'run',
          k: [
            SD.pack(
              seq,
              SD.tidy({
                b: SD.holding(PISTOL) | (seq % 1200 > 1190 ? SD.JUMP : 0),
                side: dx,
                fwd: dy,
                yaw: seq / 300,
                pitch: -0.2,
              }),
            ),
          ],
        };
      });
    },
  },
  {
    game: 'signal-cabin',
    settings: {},
    people: 8,
    how: '8 operators working their switches twice a second on the local timetable.',
    script: random => {
      let wait = 0;
      return {
        tick({ view, id }) {
          const v: Railway | null = view;
          if (v?.phase !== 'play' || wait-- > 0) return null;
          wait = 29;
          const mine = PLATFORMS.filter(i => v.players[post(i, v.players.length)]?.id === id);
          if (!mine.length) return null;
          const point = mine[Math.floor(random() * mine.length)];
          return input({ point, serial: v.points[point].serial });
        },
      };
    },
  },
  {
    game: 'moving-day',
    settings: { house: 0, robots: 7, notes: 0 },
    people: 1,
    how: '1 person walks, grabs, turns and heaves with 7 robots at Number 9, without a customer note.',
    script: r => {
      const move = wander(r);
      const grabs = sometimes(r, 0.02);
      const heaves = sometimes(r, 0.1, 30);
      return every(phase('play'), seq => ({
        seq,
        ...move(),
        grab: grabs(),
        heave: heaves(),
        turn: r() < 0.01 ? 1 : 0,
      }));
    },
  },
  {
    game: 'moon-market',
    settings: { shoppers: 8, rounds: 9 },
    people: 4,
    how: '4 people bidding at random after a short think, trading with 4 robots.',
    script: random => {
      let sent = 0;
      let wait = s(1 + random() * 3);
      return {
        tick(c) {
          const v = c.view as Auction | null;
          if (v?.phase !== 'bid' || sent === v.round) return null;
          const seat = v.players.find(p => p.id === c.id);
          if (!seat || seat.locked || --wait > 0) return null;
          sent = v.round;
          wait = s(1 + random() * 3);
          return input({
            round: v.round,
            fruit: Math.floor(random() * 3),
            coins: 1 + Math.floor(random() * seat.coins),
          });
        },
      };
    },
  },
  {
    game: 'night-shift',
    settings: {},
    people: 8,
    how: '8 people with scripted browsers (wander, grab, pose and light switches): Night Shift has no robot thieves, only a robot guard for a guard who is away. The first person in turn is the guard.',
    script: r => {
      const m = wander(r);
      const a = sometimes(r, 0.15, 30);
      const b = sometimes(r, 0.03, 10);
      const c = sometimes(r, 0.005, 2);
      let aim = 0;
      const s: Script = every(phase('play'), seq => ({
        seq,
        ...m(),
        a: a(),
        b: b(),
        c: c(),
        aim: guard ? (aim += (r() - 0.5) * 0.2) : null,
      }));
      let guard = false;
      return {
        ...s,
        view: (_c, _v, own) => {
          guard = own?.role === 'guard';
        },
      };
    },
  },
  {
    game: 'hung-out-to-dry',
    settings: { robots: 7 },
    people: 1,
    how: "1 person whose connection drops at the start, so a robot flies their plane, and 7 robots: all 8 seats. Up: a fixture at the client's rate, not fed to the match.",
    away: true,
    script: r =>
      every(phase('play'), seq => ({
        seq,
        x: Math.round((r() - 0.5) * 64) / 64,
        y: Math.round((r() - 0.5) * 32) / 64,
        boost: r() < 0.2,
        fire: r() < 0.1,
        roll: false,
        at: Math.round((seq * 100) / 60),
      })),
  },
  {
    game: 'rapid-rescue',
    settings: { pups: 24 },
    people: 8,
    how: 'Eight paddlers steering together and throwing life rings.',
    script: random => {
      const move = wander(random);
      return every(phase('play'), seq => ({ seq, ...move(), cast: random() < 0.012 }));
    },
  },
  {
    game: 'jailbreak',
    settings: { robots: 7 },
    people: 1,
    how: "1 person whose connection drops at the start, so a robot plays them, and 7 robots: all 8 seats. Up: a fixture at the client's rate, not fed to the match.",
    away: true,
    script: r => {
      const m = wander(r);
      let look = 0;
      return every(phase('play'), seq => {
        const w = m();
        return {
          seq,
          dx: w.dx,
          dy: w.dy,
          hit: r() < 0.1,
          alt: false,
          jump: r() < 0.01,
          look: (look += (r() - 0.5) * 0.1),
          pitch: -0.1,
          slot: 0,
          deal: 0,
        };
      });
    },
  },
  {
    game: 'doodle-dash',
    settings: { robots: 5 },
    people: 3,
    how: '3 people with scripted browsers (the first draws all along, the others guess wrong now and then) and 5 robots who guess: all 8 seats.',
    script: doodler,
  },
  {
    game: 'last-wizard-standing',
    settings: { map: 1, robots: 1 },
    people: 2,
    how: '2 people with a scripted browser (run about and attack) and 10 robots: all 12 places, in the Forest.',
    script: r => {
      const move = wander(r);
      const fires = sometimes(r, 0.05, 20);
      return every(
        () => true,
        seq => {
          const { dx, dy } = move();
          const keys = 15 + dy * 15 + ((15 + dx * 15) << 5) + (fires() ? 2048 : 0);
          return { a: 'run', seq, keys, yaw: Math.round(Math.sin(seq / 90) * 3140) / 1000, pitch: 0, seen: seq };
        },
      );
    },
  },
  {
    game: 'tanks-rebirth',
    settings: { mode: 1, rounds: 7, robots: 7 },
    people: 1,
    how: '1 person with a scripted browser (wanders, fires, lays mines) and 7 robots: all 8 seats, Versus, first to 7 so that the match lasts.',
    script: r => {
      const move = wander(r);
      const fires = sometimes(r, 0.05, 4);
      const mines = sometimes(r, 0.005);
      return every(phase('play'), seq => ({
        seq,
        ...move(),
        aim: Math.round(Math.sin(seq / 90 + r() * 0.1) * 3140) / 1000,
        fire: fires(),
        mine: mines(),
      }));
    },
  },
  {
    game: 'button-bonk',
    settings: { table: 2, robots: 7, rounds: 7 },
    people: 4,
    how: '4 people with scripted browsers (aim at the rings and lock once per round) and 4 robots, on the Pinwheel table.',
    script: random => {
      let locked = 0;
      let think = s(1 + random() * 2);
      return {
        tick(c) {
          const v = c.view as ButtonTable | null;
          if (v?.phase !== 'aim' || locked === v.round) return null;
          const b = v.players.find(p => p.id === c.id);
          if (!b || b.locked || --think > 0) return null;
          locked = v.round;
          think = s(1 + random() * 2);
          return input({ round: v.round, angle: Math.atan2(-b.y, -b.x), power: 0.45 + random() * 0.3 });
        },
      };
    },
  },
];
