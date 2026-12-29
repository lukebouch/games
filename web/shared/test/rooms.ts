// What tests of a room share: games that only write down what they are told, and a room of people playing them.
import { type RoomView, type ServerMsg } from '../protocol.ts';
import type { Match, MatchContext, ServerGame } from '../server/match.ts';
import { Room, type Player } from '../server/room.ts';
import { Views, type Seen } from '../client/views.ts';

/** The views a browser would have made of these messages. */
export function views(got: ServerMsg[]): Seen[] {
  const v = new Views(() => {
    throw new Error('out of step');
  });
  const all: Seen[] = [];
  for (const m of got) {
    if (m.t === 'view' || m.t === 'v') {
      const s = v.take(m);
      if (s) all.push(s);
    }
  }
  return all;
}

export class Fake implements Match {
  result: string | null = null;
  calls: unknown[] = [];
  ctx: MatchContext;
  constructor(ctx: MatchContext) {
    this.ctx = ctx;
  }
  tick() {}
  input(id: number, data: unknown) {
    this.calls.push(['input', id, data]);
  }
  join(id: number, _color: number, was?: number) {
    this.calls.push(was === undefined ? ['join', id] : ['join', id, was]);
  }
  leave(id: number) {
    this.calls.push(['leave', id]);
  }
  remove(id: number) {
    this.calls.push(['remove', id]);
  }
  view() {
    return { v: 1 };
  }
  viewFor?: (id: number) => unknown;
  journal() {
    return `journal of ${this.ctx.settings.size}\n`;
  }
  configure(s: unknown) {
    this.calls.push(['configure', s]);
  }
}
export const fake = (id: string, players: [number, number]): ServerGame => ({
  info: {
    id,
    name: id,
    tagline: '',
    about: '',
    players,
    settings: {
      size: {
        label: 'Size',
        value: 1,
        options: [
          [0, 'S', 3],
          [1, 'M'],
          [2, 'L'],
        ],
      },
      loud: {
        label: 'Loud',
        value: 1,
        options: [
          [0, 'Off'],
          [1, 'On'],
        ],
        live: true,
      },
    },
  },
  start: ctx => new Fake(ctx),
});
export function setup(n: number) {
  const room = new Room('TST', [fake('one', [1, 8]), fake('duo', [2, 2]), fake('big', [1, 24])]);
  const got: ServerMsg[][] = [];
  const ps = Array.from({ length: n }, (_, i) => {
    got.push([]);
    return room.join('p' + i, 't' + i, s => got[i].push(JSON.parse(s))) as Player;
  });
  const run = (s: number) => {
    for (let i = 0; i < s * 60; i++) room.tick();
  };
  return {
    room,
    ps,
    got,
    run,
    match: () => room.match as Fake,
    seen: (i: number) => (got[i].findLast(m => m.t === 'room') as { room: RoomView }).room,
  };
}
