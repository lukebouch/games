// An update to the page alone, while the server and everyone's games carry on.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import WebSocket from 'ws';
import { PROTOCOL } from '../protocol.ts';
import { Site } from '../server/site.ts';

const SERVER = 'aaaaaaaaaaaa';
const ONE = '111111111111';
const TWO = '222222222222';
const THREE = '333333333333';
/** A built page, with one part that only it has. */
function build(dir: string, id: string, o: object = {}) {
  mkdirSync(join(dir, 'assets'), { recursive: true });
  writeFileSync(join(dir, 'index.html'), `<p>page ${id}</p>`);
  writeFileSync(join(dir, 'privacy.html'), `<p>privacy ${id}</p>`);
  writeFileSync(
    join(dir, 'admin.html'),
    `<script type="importmap">{"imports":{"./assets/game.js":"./assets/game-${id}.js"}}</script>` +
      `<link href="./assets/admin-${id}.css"><div id="panel"></div>`,
  );
  writeFileSync(join(dir, 'assets', `game-${id}.js`), `part ${id}`);
  writeFileSync(join(dir, 'release.json'), JSON.stringify({ build: id, server: SERVER, protocol: PROTOCOL, ...o }));
}
function setUp() {
  const top = mkdtempSync(join(tmpdir(), 'site-'));
  const dist = join(top, 'dist');
  const releases = join(top, 'releases');
  mkdirSync(join(releases, 'live'), { recursive: true });
  build(dist, ONE);
  return {
    top,
    dist,
    releases,
    url: pathToFileURL(dist + '/'),
    add: (id: string, o?: object) => build(join(releases, `${id}-${SERVER}`), id, o),
    show(text: string, server = SERVER) {
      writeFileSync(join(releases, 'live/.new'), text);
      renameSync(join(releases, 'live/.new'), join(releases, 'live', server));
    },
    point(id: string) {
      this.show(JSON.stringify({ release: `${id}-${SERVER}` }));
    },
  };
}

test('it shows the page it was built with until another is made live for it, and only one that is whole and made for it', async () => {
  const t = setUp();
  const wrong: unknown[] = [];
  const site = new Site(t.url, t.releases, e => wrong.push(e));
  try {
    assert.deepEqual([site.build, site.server], [ONE, SERVER]);
    assert.equal(await site.look(), false);
    t.add(TWO);
    t.show(JSON.stringify({ release: `${TWO}-${SERVER}` }), 'bbbbbbbbbbbb');
    assert.equal(await site.look(), false, 'that is for another server');
    t.point(TWO);
    assert.equal(await site.look(), true);
    assert.equal(site.build, TWO);
    assert.match(site.admin!, /admin-2/);
    assert.equal(await site.look(), false);
    // Each of these leaves what is live as it is, and is complained of once.
    t.add(THREE, { protocol: PROTOCOL + 1 });
    for (const bad of [
      '',
      '{',
      'null',
      '{"release":"../../etc"}',
      JSON.stringify({ release: `444444444444-${SERVER}` }),
      JSON.stringify({ release: `${THREE}-${SERVER}` }),
    ]) {
      t.show(bad);
      wrong.length = 0;
      assert.equal(await site.look(), false, bad);
      await site.look();
      assert.equal(wrong.length, 1, bad);
      assert.equal(site.build, TWO);
    }
    t.add(THREE);
    rmSync(join(t.releases, `${THREE}-${SERVER}`, 'admin.html'));
    t.point(TWO);
    await site.look();
    t.point(THREE);
    await site.look();
    assert.equal(site.build, TWO, 'half a page');
    // A server that starts with a bad one shows its own.
    assert.equal(new Site(t.url, t.releases, () => {}).build, ONE);
    t.point(TWO);
    assert.equal(new Site(t.url, t.releases).build, TWO, 'as after a crash');
    rmSync(join(t.releases, 'live', SERVER));
    assert.equal(await site.look(), true);
    assert.equal(site.build, ONE);
  } finally {
    rmSync(t.top, { recursive: true });
  }
});

test(
  'a new page goes live while a match is played: same process, same connections, and old parts still load',
  { timeout: 40_000 },
  async () => {
    const t = setUp();
    const logs = join(t.top, 'logs');
    const s = createServer().listen(0, '127.0.0.1');
    await once(s, 'listening');
    const { port } = s.address() as AddressInfo;
    s.close();
    await once(s, 'close');
    const child = spawn(process.execPath, [new URL('../server/main.ts', import.meta.url).pathname], {
      env: {
        ...process.env,
        PORT: String(port),
        LOG_DIR: logs,
        ADMIN_PASSWORD: 'test',
        DIST_DIR: t.dist,
        RELEASES_DIR: t.releases,
      },
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    await once(child.stdout!, 'data');
    child.stdout!.resume();
    const base = `http://127.0.0.1:${port}`;
    const body = async (path: string, o?: RequestInit) => {
      const r = await fetch(base + path, o);
      return { code: r.status, text: await r.text() };
    };
    const until = async (is: () => unknown, what: string) => {
      for (const end = Date.now() + 10_000; !(await is());) {
        if (Date.now() > end) throw new Error('never ' + what);
        await new Promise(r => setTimeout(r, 20));
      }
    };
    const feed = new AbortController();
    const told: any[] = [];
    const sockets: WebSocket[] = [];
    try {
      const player = async (name: string) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
        const p = { ws, joined: null as any, room: null as any, views: 0, closed: 0 };
        sockets.push(ws);
        ws.on('message', d => {
          const m = JSON.parse(String(d));
          if (m.t === 'joined') p.joined = m;
          else if (m.t === 'room') p.room = m.room;
          else if (m.t === 'view' || m.t === 'v') p.views++;
        });
        ws.on('close', () => p.closed++);
        await once(ws, 'open');
        ws.send(JSON.stringify({ t: 'join', name, code: 'LIV', token: '', protocol: PROTOCOL }));
        await until(() => p.room, 'in');
        return p;
      };
      const ann = await player('Ann');
      const ben = await player('Ben');
      assert.equal(ann.joined.build, ONE);
      ann.ws.send(JSON.stringify({ t: 'pick', game: 'boom-party' }));
      await until(() => ann.room.phase === 'setup', 'set up');
      ann.ws.send(JSON.stringify({ t: 'start' }));
      await until(() => ann.room.phase === 'match' && ann.views > 10 && ben.views > 10, 'playing');
      const news = await fetch(base + '/deploy', { signal: feed.signal });
      void (async () => {
        let buf = '';
        for await (const c of news.body!.pipeThrough(new TextDecoderStream())) {
          buf += c;
          for (let i; (i = buf.indexOf('\n\n')) >= 0; buf = buf.slice(i + 2)) {
            const m = /^data: (.*)$/m.exec(buf.slice(0, i));
            if (m) told.push(JSON.parse(m[1]));
          }
        }
      })().catch(() => {});
      await until(() => told.length, 'told');
      const cookie = (
        await fetch(base + '/admin/login', {
          method: 'POST',
          redirect: 'manual',
          body: new URLSearchParams({ password: 'test' }),
        })
      ).headers
        .get('set-cookie')!
        .split(';')[0];
      const status = async () => JSON.parse((await body('/status')).text);
      const snapshot = async () =>
        (await fetch(base + '/admin/api/snapshot', { headers: { cookie } })).json() as Promise<any>;
      const was = { status: await status(), boot: (await snapshot()).boot, room: ann.room };
      assert.deepEqual(was.status, { rooms: 1, players: 2, build: ONE, server: SERVER, protocol: PROTOCOL });
      assert.match((await body('/')).text, /page 1/);

      t.add(TWO);
      t.point(TWO);
      await until(() => told.at(-1).build === TWO, 'told of the new page');
      const views = [ann.views, ben.views];
      for (const [path, what] of [
        ['/', `page ${TWO}`],
        ['/tv', `page ${TWO}`],
        ['/privacy', `privacy ${TWO}`],
        [`/assets/game-${TWO}.js`, `part ${TWO}`],
        [`/assets/game-${ONE}.js`, `part ${ONE}`],
        ['/admin', `"/assets/admin-${TWO}.css"`],
        ['/admin/rooms/ABC', `{"/assets/game.js":"/assets/game-${TWO}.js"}`],
      ])
        assert.ok((await body(path)).text.includes(what), path);
      assert.equal((await body('/assets/game-9.js')).code, 404);
      assert.equal((await body(`/live/${SERVER}`)).code, 404);
      assert.equal((await body('/release.json')).code, 404);

      // The same match goes on, for the same people, on the same connections, in the same process.
      await until(() => ann.views > views[0] + 30 && ben.views > views[1] + 30, 'still playing');
      const now = { status: await status(), admin: await snapshot() };
      assert.deepEqual(now.status, { ...was.status, build: TWO });
      assert.deepEqual([now.admin.boot, now.admin.build, now.admin.serverBuild], [was.boot, TWO, SERVER]);
      assert.deepEqual(
        [ann.room.phase, ann.room.matches, ann.closed, ben.closed, child.exitCode],
        ['match', was.room.matches, 0, 0, null],
      );
      assert.equal((await player('Cat')).joined.build, TWO, 'whoever comes next hears of the new page');

      // Two updates on, and back again.
      t.add(THREE);
      t.point(THREE);
      await until(() => told.at(-1).build === THREE, 'told of the third');
      assert.equal((await body(`/assets/game-${TWO}.js`)).code, 200);
      assert.equal((await body(`/assets/game-${ONE}.js`)).code, 200);
      t.point(TWO);
      await until(() => told.at(-1).build === TWO, 'put back');
      assert.match((await body('/')).text, /page 2/);
      assert.deepEqual([ann.closed, ben.closed], [0, 0]);
      const lines = readdirSync(logs)
        .filter(f => f.endsWith('.jsonl'))
        .flatMap(f => readFileSync(join(logs, f), 'utf8').trim().split('\n'))
        .map(l => JSON.parse(l));
      assert.equal(lines.filter(l => l.event === 'server.start').length, 1);
      assert.deepEqual(
        lines.filter(l => l.event === 'release.live').map(l => [l.from, l.build]),
        [
          [ONE, TWO],
          [TWO, THREE],
          [THREE, TWO],
        ],
      );
    } finally {
      feed.abort();
      for (const ws of sockets) ws.terminate();
      // It writes to its folder as it goes.
      const gone = once(child, 'exit');
      child.kill();
      await gone;
      rmSync(t.top, { recursive: true, force: true });
    }
  },
);
