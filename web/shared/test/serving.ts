// The real server in a process of its own, for tests to talk to, with its rooms on its one thread or on several.
import { test as run, type TestContext } from 'node:test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { tmpdir } from 'node:os';
import { join as path } from 'node:path';
import WebSocket from 'ws';
import type { Update } from '../monitor.ts';
import { PROTOCOL } from '../protocol.ts';

/** How many threads the rooms of the test that is on run on, or 0 for the one with the connections. */
let workers = 0;
type Body = (t: TestContext) => Promise<void>;
/** A test run both ways, as nobody playing may be able to tell. */
export function test(name: string, options: { timeout: number } | Body, body = options as Body) {
  for (const n of [0, 2])
    run(n ? `${name} (on ${n} threads)` : name, typeof options === 'object' ? options : {}, t => {
      workers = n;
      return body(t);
    });
}

const ROOM = JSON.stringify(new URL('../server/room.ts', import.meta.url).href);
/** Rooms that can be made to break: BAD on every tick, BYE when someone leaves. */
const BREAK = `for (const [on, code] of [['tick', 'BAD'], ['leave', 'BYE']]) {
    const real = Room.prototype[on];
    Room.prototype[on] = function (...a) { if (this.code === code) throw new Error('rigged'); return real.apply(this, a); };
  }`;

type Rig = {
  logs?: string;
  password?: string;
  /** Run on every thread before the server, with Room in reach. */
  rig?: string;
  threads?: number;
  env?: Record<string, string>;
};
/** The server, on a free port. */
export async function serve({ logs, password = '', rig = BREAK, threads = workers, env }: Rig = {}) {
  const dir = logs ?? mkdtempSync(path(tmpdir(), 'logs-'));
  // Let the child bind its own free port. A port probed and released here can be taken before it starts.
  const child = spawn(
    process.execPath,
    [
      '--import',
      'data:text/javascript,' + encodeURIComponent(`import { Room } from ${ROOM};\n${rig}`),
      new URL('../server/main.ts', import.meta.url).pathname,
    ],
    {
      env: {
        ...process.env,
        PORT: '0',
        LOG_DIR: dir,
        ADMIN_PASSWORD: password,
        ROOM_WORKERS: String(threads),
        ...env,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  const lines = createInterface({ input: child.stdout! });
  let errors = '';
  const keep = (s: string) => {
    errors = (errors + s).slice(-4096);
  };
  child.stderr!.setEncoding('utf8').on('data', keep);
  const port = await new Promise<number>((ready, fail) => {
    child.once('error', fail);
    child.once('close', (code, signal) =>
      fail(new Error(`Server stopped before listening (${signal ?? code}). ${errors.trim()}`)),
    );
    lines.on('line', line => {
      if (!line.startsWith('{')) return;
      const entry = JSON.parse(line);
      if (entry.event === 'server.start') ready(entry.port);
      else if (entry.level === 'error') keep(line);
    });
  }).finally(() => {
    lines.close();
    child.stdout!.resume();
    child.stderr!.off('data', keep).resume();
  });
  /** Everything it has written down so far. */
  const logged = () =>
    readdirSync(dir)
      .filter(f => f.endsWith('.jsonl'))
      .flatMap(f => readFileSync(path(dir, f), 'utf8').trimEnd().split('\n'))
      .map(l => JSON.parse(l));
  return { child, port, logged, logs: dir };
}

/** Sends one message and returns the first thing that comes back and how to watch the socket. */
export async function say(port: number, msg: object, endpoint = '/ws') {
  const ws = new WebSocket(`ws://127.0.0.1:${port}${endpoint}`);
  const closed = once(ws, 'close').then(([code]) => code as number);
  const reply = new Promise<any>(done => {
    ws.once('message', d => done(JSON.parse(String(d))));
    closed.then(code => done({ t: 'closed', code }));
  });
  await once(ws, 'open');
  ws.send(JSON.stringify(msg));
  return { ws, closed, reply: await reply };
}
export const join = (name: unknown, code: unknown) => ({ t: 'join', protocol: PROTOCOL, name, code, token: '' });

/** A connection that keeps everything it hears, having said one thing. */
export async function connect(port: number, msg: object, endpoint = '/ws') {
  const ws = new WebSocket(`ws://127.0.0.1:${port}${endpoint}`);
  const all: any[] = [];
  const closed = once(ws, 'close').then(([code]) => code as number);
  ws.on('message', d => all.push(JSON.parse(String(d))));
  await once(ws, 'open');
  const send = (...messages: object[]) => {
    for (const m of messages) ws.send(JSON.stringify(m));
  };
  /** The next message like that, from now on unless `from` says from where. */
  const next = async (is: string | ((m: any) => boolean), from = all.length) => {
    const fits = typeof is === 'string' ? (m: any) => m.t === is : is;
    for (const end = Date.now() + 10_000; Date.now() < end;) {
      const found = all.find((m, i) => i >= from && fits(m));
      if (found) return found;
      await new Promise(r => setTimeout(r, 5));
    }
    throw new Error(`never heard ${is}: ${JSON.stringify(all.at(-1))}`);
  };
  send(msg);
  return { ws, all, closed, send, next };
}

type Client = Awaited<ReturnType<typeof connect>>;
type Served = Awaited<ReturnType<typeof serve>>;
/** A server, and everyone connected to it, gone again afterwards. */
export async function using(
  rig: Parameters<typeof serve>[0],
  play: (s: Served & { go: (m: object, endpoint?: string) => Promise<Client> }) => Promise<void>,
) {
  const s = await serve(rig);
  const opened: Client[] = [];
  const go = async (m: object, endpoint?: string) => {
    const c = await connect(s.port, m, endpoint);
    opened.push(c);
    return c;
  };
  try {
    await play({ ...s, go });
  } finally {
    for (const c of opened) c.ws.terminate();
    s.child.kill('SIGKILL');
  }
}
export const quick = { t: 'quick', protocol: PROTOCOL, token: '' };
export const watch = (code: string) => ({ t: 'watch', protocol: PROTOCOL, code });
/** Enters, and starts a match for everyone in the room. */
export const play = async (c: Client, game = 'boom-party') => {
  await c.next('joined', 0);
  c.send({ t: 'pick', game }, { t: 'start' });
  await c.next('view', 0);
};
/** Signs in to the admin page. */
export async function admin(port: number) {
  const url = `http://127.0.0.1:${port}`;
  const { headers } = await fetch(url + '/admin/login', {
    method: 'POST',
    redirect: 'manual',
    body: new URLSearchParams({ password: 'test' }),
  });
  const cookie = headers.get('set-cookie')!.split(';')[0];
  return {
    get: (path: string) => fetch(url + path, { headers: { cookie } }),
    look: async (room = '') =>
      (await (await fetch(`${url}/admin/api/snapshot?room=${room}`, { headers: { cookie } })).json()) as Update,
    post: (path: string, action: string, body: object) =>
      fetch(url + path, {
        method: 'POST',
        headers: { cookie, 'x-admin-action': action, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
  };
}
