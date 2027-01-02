// What tests of a page's session share: a page whose connections, clock and timers are in the test's hands.
import { Session } from '../client/session.ts';
import type { Socket } from '../client/connection.ts';
import { PROTOCOL, type ClientMsg, type RoomView, type ServerMsg } from '../protocol.ts';

export type Fake = Socket & {
  said: ClientMsg[];
  closed: boolean;
  /** Whether it was to be compressed. */
  small: boolean;
  opens(extensions?: string): void;
  hears(m: ServerMsg): void;
  dies(code?: number): void;
};
function fake(small: boolean): Fake {
  const f: Fake = {
    readyState: 0,
    extensions: '',
    said: [],
    closed: false,
    small,
    onopen: null,
    onmessage: null,
    onclose: null,
    send: s => {
      f.said.push(JSON.parse(s));
    },
    close: () => {
      f.closed = true;
      (f as any).readyState = 2;
    },
    opens: (extensions = '') => {
      (f as any).extensions = extensions;
      (f as any).readyState = 1;
      f.onopen?.({});
    },
    hears: m => f.onmessage?.({ data: JSON.stringify(m) }),
    dies: (code = 1006) => {
      (f as any).readyState = 3;
      f.onclose?.({ code });
    },
  };
  return f;
}
export const person = (id: number, connected = true) => ({ id, name: `P${id}`, color: id, connected });
export const room = (o: Partial<RoomView> = {}): RoomView => ({
  phase: 'pick',
  game: '',
  settings: {},
  roomSettings: { proximity: 1, carry: 30, radio: 1, leveling: 1 },
  host: 1,
  players: [person(1), person(2)],
  spectators: 0,
  matches: 0,
  result: null,
  music: [],
  clock: 0,
  ...o,
});
export function page() {
  const socks: Fake[] = [];
  const log: string[] = [];
  const kept = new Map<string, string>();
  let due: [() => void, number][] = [];
  let clock = 5;
  const s = new Session(
    {
      open: small => {
        const f = fake(small);
        socks.push(f);
        return f;
      },
      now: () => clock,
      later: (run, ms) => {
        due.push([run, ms]);
      },
      tokens: {
        get: c => kept.get(c) ?? '',
        set: (c, t) => {
          kept.set(c, t);
        },
      },
      tv: {
        key: () => 'k',
        get: () => kept.get('tv') ?? '',
        set: c => {
          kept.set('tv', c);
        },
      },
      roomSettings: () => JSON.parse(kept.get('room') ?? '{}'),
      lasting: () => true,
      clock: { reset: () => log.push('reset'), sample: (a, b) => log.push(`sample ${a} ${b}`) },
    },
    {
      changed: () => log.push('changed'),
      entered: (again, restarted) => log.push((again ? 'entered again' : 'entered') + (restarted ? ' restarted' : '')),
      room: (now, was) => log.push(`room ${was?.phase ?? 'none'} ${now.phase}`),
      view: (v, own) => log.push(`view ${v} ${own}`),
      news: t => log.push(`news ${t}`),
      call: c => log.push(`call ${c}`),
      nocall: (r, w) => log.push(`nocall ${r} ${w}`),
      signal: (f, c, d) => log.push(`signal ${f} ${c} ${d}`),
      help: h => log.push(`help ${JSON.stringify(h)}`),
      tune: (m, o) => log.push(`tune ${m} ${JSON.stringify(o)}`),
      unlocked: (c, r) => log.push(`unlocked ${c} ${r}`),
      adrift: () => log.push('adrift'),
      left: () => log.push('left'),
    },
  );
  const sock = () => socks.at(-1)!;
  /** Runs what is due. `ms` runs only what was due that soon. */
  const wait = (ms = Infinity) => {
    const d = due.filter(([, t]) => t <= ms);
    due = due.filter(([, t]) => t > ms);
    for (const [run] of d) run();
  };
  return {
    s,
    socks,
    sock,
    log,
    kept,
    take: () => log.splice(0),
    wait,
    at: (t: number) => {
      clock = t;
    },
  };
}
export function inRoom(code = 'ABC') {
  const p = page();
  p.s.enter({ code, spectating: false, name: 'Ann' });
  p.sock().opens();
  p.sock().hears({ t: 'joined', protocol: PROTOCOL, id: 1, code: 'ABC', token: 'key', created: false });
  p.sock().hears({ t: 'room', room: room() });
  p.take();
  return p;
}
