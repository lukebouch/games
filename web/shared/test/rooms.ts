// What tests of a room share: games that only write down what they are told, and a room of people playing them.
import assert from 'node:assert/strict';
import type { NewRoom } from '../monitor.ts';
import { type RoomView, type ServerMsg } from '../protocol.ts';
import type { Codes } from '../server/coordinator.ts';
import { Directory, type Listed } from '../server/directory.ts';
import type { Link } from '../server/link.ts';
import type { Match, MatchContext, ServerGame } from '../server/match.ts';
import { quickState } from '../server/quick.ts';
import { Room, type Player, type SavedRoom } from '../server/room.ts';
import { RoomManager, quickGame } from '../server/rooms.ts';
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

type ServerOptions = Omit<ConstructorParameters<typeof RoomManager>[0], 'closed'> & {
  draining: () => boolean;
  codes?: Codes;
};
/** The rooms of one thread and what keeps the codes and limits for all of them, without anyone's connection. */
export class Rooms {
  readonly directory: Directory;
  readonly manager: RoomManager;
  constructor({ draining, codes, ...options }: ServerOptions) {
    this.manager = new RoomManager({ ...options, closed: (r, facts) => this.directory.closed(r.code, facts) });
    const link: Link = {
      n: 1,
      busy: 0,
      post: m => {
        if (m.t === 'open') void (m.quick ? this.manager.openQuick(m.code) : this.manager.open(m.code, m));
        if (m.t === 'restore') for (const code of this.manager.restore(m.rooms)) this.directory.closed(code);
      },
      ask: async () => undefined,
    };
    const quick = quickGame(options.playable());
    this.directory = new Directory({
      draining,
      codes,
      links: () => [link],
      quick: () => quick && { game: quick.info.id, capacity: quick.playlist!().capacity },
      log: options.log,
    });
  }
  /** What each Quick Play room says of itself, as it would by now. */
  private heard() {
    for (const r of this.directory.values()) if (r.quick) r.quick = quickState(this.manager.get(r.code)!);
    return this.directory;
  }
  private opened<T extends { room: Listed }>(result: T | string) {
    return typeof result === 'string' ? result : { ...result, room: this.manager.get(result.room.code)! };
  }
  get size() {
    assert.equal(this.directory.size, this.manager.size);
    return this.manager.size;
  }
  get quickPlayers() {
    return this.heard().quickPlayers;
  }
  get(code: string) {
    return this.manager.get(code);
  }
  /** Without a coordinator to ask, which answers at once. */
  joinOrCreate(code: string, ip: string, back = false) {
    const found = this.directory.joinOrCreate(code, ip, back);
    if (found instanceof Promise) assert.fail('it had to ask');
    return this.opened(found);
  }
  async ask(code: string, ip: string, wanted?: () => boolean) {
    return this.opened(await this.directory.joinOrCreate(code, ip, false, wanted));
  }
  quick(ip: string, token: string) {
    return this.opened(this.heard().quick(ip, token));
  }
  createForAdmin(input: NewRoom, ip: string) {
    const room = this.directory.createForAdmin(input, ip);
    if (room instanceof Promise) assert.fail('it had to ask');
    return typeof room === 'string' ? room : this.manager.get(room.code)!;
  }
  async askForAdmin(input: NewRoom, ip: string) {
    const room = await this.directory.createForAdmin(input, ip);
    return typeof room === 'string' ? room : this.manager.get(room.code)!;
  }
  wait(code: string, ready: (room: Room) => void) {
    return this.directory.wait(code, r => ready(this.manager.get(r.code)!));
  }
  ready(room: Room) {
    this.directory.ready(room.code);
  }
  restore(saved: SavedRoom[]) {
    this.directory.restore(saved);
  }
}
