// Runs scripts/deploy.sh for real, in a repo of its own, against the real server. Only Docker is made up: an image is a
// folder, and its container a process.
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { PROTOCOL } from '../shared/protocol.ts';

const web = fileURLToPath(new URL('..', import.meta.url));
const missing = ['jq', 'git', 'curl'].filter(c => spawnSync('which', [c]).status !== 0);
const id = (s: string) => s.repeat(12).slice(0, 12);

/** Its state is in $FAKE: images by id, tags, containers made to be looked in, and the one running. */
const DOCKER = `#!${process.execPath}
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const at = process.env.FAKE, port = process.env.FAKE_PORT, a = process.argv.slice(2), cwd = process.cwd();
const has = (...w) => w.every((x, i) => a[i] === x), out = s => process.stdout.write(s + '\\n');
const get = f => { try { return readFileSync(join(at, f), 'utf8'); } catch { return ''; } }, put = (f, s) => writeFileSync(join(at, f), s);
// One that no tag names is gone, as it is with Docker's containerd store.
const image = n => readdirSync(join(at, 'tags')).some(t => get('tags/' + t) === n) ? n : get('tags/' + n);
const box = () => { const r = get('running'); return r ? JSON.parse(r) : null; };
const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
const config = () => createHash('sha256').update(readFileSync(join(cwd, 'compose.yaml'))).digest('hex');
if (has('compose', '--progress')) {
  const src = JSON.parse(readFileSync(join(cwd, 'src.json'), 'utf8')), n = createHash('sha256').update(JSON.stringify(src)).digest('hex').slice(0, 12), dist = join(at, 'images', n, 'dist');
  if (src.fails) process.exit(1);
  out('#5 [build 2/3] RUN npm ci');
  if (!existsSync(dist)) {
    mkdirSync(join(dist, 'assets'), { recursive: true });
    writeFileSync(join(dist, 'index.html'), '<meta name="build" content="' + src.build + '">'); writeFileSync(join(dist, 'admin.html'), '<div id="panel"></div>');
    writeFileSync(join(dist, 'assets', 'part-' + src.build + '.js'), src.build); writeFileSync(join(dist, 'assets', 'song.mp3'), 'la'.repeat(1000));
    if (src.old) writeFileSync(join(dist, 'build.txt'), src.build);
    else writeFileSync(join(dist, 'release.json'), JSON.stringify({ build: src.build, server: src.server, protocol: src.protocol }));
    if (src.broken) writeFileSync(join(at, 'images', n, 'broken'), '');
  }
  put('tags/games-game', n);
} else if (has('compose', 'config', '--images')) out('games-game');
else if (has('compose', 'config', '--hash')) out('game ' + config());
else if (has('compose', 'ps')) { const b = box(); if (b && alive(b.pid)) out('live'); }
else if (has('compose', 'logs')) out('its logs');
else if (has('compose', 'exec')) {
  const w = a.slice(5), url = w.at(-1).replace(':3000', ':' + port), post = w.find(x => x.startsWith('--post-data='))?.slice(12);
  const r = spawnSync('curl', ['-fsS', '-m', '5', ...(post ? ['-H', 'Content-Type: text/plain', '-d', post] : []), url], { stdio: ['ignore', 'inherit', 'ignore'] });
  process.exit(r.status);
} else if (has('compose', 'up')) {
  const n = get('tags/games-game'), b = box(), set = config();
  put('ups', get('ups') + n + '\\n');
  if (b && alive(b.pid) && b.image === n && b.config === set && !a.includes('--force-recreate')) process.exit(0);
  if (b) { try { process.kill(b.pid, 'SIGTERM'); } catch {} while (alive(b.pid)) spawnSync('sleep', ['0.05']); }
  if (existsSync(join(at, 'images', n, 'broken'))) { rmSync(join(at, 'running'), { force: true }); process.exit(1); }
  const child = spawn(process.execPath, [process.env.FAKE_SERVER], { detached: true, stdio: ['ignore', openSync(join(at, 'log'), 'a'), 'ignore'],
    env: { ...process.env, PORT: port, LOG_DIR: join(cwd, 'logs'), ADMIN_PASSWORD: 'test', DIST_DIR: join(at, 'images', n, 'dist'), RELEASES_DIR: join(cwd, 'releases') } });
  child.unref();
  put('running', JSON.stringify({ pid: child.pid, image: n, config: set, cwd }));
  for (let i = 0; i < 100; i++) { if (spawnSync('curl', ['-fs', '-o', '/dev/null', 'http://127.0.0.1:' + port + '/']).status === 0) process.exit(0); spawnSync('sleep', ['0.1']); }
  process.exit(1);
} else if (has('inspect')) {
  const b = box();
  out(a[2].includes('working_dir') ? b.cwd : a[2].includes('config-hash') ? b.config : b.image);
} else if (has('image', 'inspect')) { const n = image(a.at(-1)); if (!n) process.exit(1); out(n); }
else if (has('tag')) { const n = image(a[1]); if (!n) process.exit(1); put('tags/' + a[2], n); }
else if (has('rmi')) rmSync(join(at, 'tags', a[1]));
else if (has('create')) { const n = image(a[1]); if (!n) process.exit(1); out('made-' + n); }
else if (has('rm')) out(a[1]);
else if (has('cp')) {
  const [c, path] = a[1].split(':'), n = c === 'live' ? box().image : c.slice(5), dist = join(at, 'images', n, 'dist');
  if (a[2] === '-') process.exit(spawnSync('tar', ['-cf', '-', '-C', dist, 'release.json'], { stdio: ['ignore', 'inherit', 'ignore'] }).status);
  cpSync(dist, a[2], { recursive: true });
} else if (has('build')) out('sha256:edge');
else if (has('run')) {
  // Cloudflare, as far as the container that talks to it goes. Its versions are in cloudflare/, and what visitors get in public.
  const [what, which] = a.slice(a.indexOf('games-edge') + 1);
  put('edge-calls', get('edge-calls') + what + '\\n');
  if (existsSync(join(at, 'edge-' + what + '-fails'))) process.exit(1);
  if (what === 'upload') {
    const { build } = JSON.parse(readFileSync(join(a[a.indexOf('-v') + 1].split(':')[0], 'release.json'), 'utf8'));
    const version = build.slice(0, 8) + '-0000-4000-8000-' + String(Date.now()).slice(-12);
    mkdirSync(join(at, 'cloudflare'), { recursive: true }); put('cloudflare/' + version, build);
    out('Uploading'); out(version);
  } else put('public', 'HTTP/2 200\\nx-bonus-room-served: edge\\n\\n<meta name="build" content="' + get('cloudflare/' + which) + '">');
} else { process.stderr.write('docker: ' + a.join(' ') + '\\n'); process.exit(64); }
`;

type Src = {
  build: string;
  server: string;
  protocol?: number;
  broken?: boolean;
  fails?: boolean;
  old?: boolean;
  compose?: string;
};
async function setUp() {
  const top = realpathSync(mkdtempSync(join(tmpdir(), 'deploy-sh-')));
  const bin = join(top, 'bin');
  const fake = join(top, 'fake');
  const origin = join(top, 'origin.git');
  const repo = join(top, 'repo');
  const dev = join(top, 'dev');
  for (const d of [bin, join(fake, 'images'), join(fake, 'tags')]) mkdirSync(d, { recursive: true });
  const program = (name: string, text: string) => {
    writeFileSync(join(bin, name), text);
    chmodSync(join(bin, name), 0o755);
  };
  writeFileSync(join(bin, 'package.json'), '{"type":"module"}');
  program('docker', DOCKER);
  program(
    'curl',
    `#!/bin/sh\ncase "$*" in *games.lukebouch.com*) cat "$FAKE/public" 2>/dev/null; exit 0 ;; esac\nexec ${execFileSync('which', ['curl'], { encoding: 'utf8' }).trim()} "$@"\n`,
  ); // never the real site
  program('sleep', '#!/bin/sh\ncase "$1" in 1|5) set -- 0.2 ;; esac\nexec /bin/sleep "$1"\n');
  if (process.platform === 'darwin') {
    // the script is for Linux
    program('flock', '#!/bin/sh\nexit 0\n');
    program(
      'date',
      '#!/bin/sh\n[ "$1" = +%s%3N ] && exec ' + process.execPath + ' -p "Date.now()"\nexec /bin/date "$@"\n',
    );
    program('stat', '#!/bin/sh\necho 1000\n');
  }
  const s = createServer().listen(0, '127.0.0.1');
  await once(s, 'listening');
  const { port } = s.address() as AddressInfo;
  s.close();
  await once(s, 'close');
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    FAKE: fake,
    FAKE_PORT: String(port),
    FAKE_SERVER: join(web, 'shared/server/main.ts'),
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_AUTHOR_NAME: 'T',
    GIT_AUTHOR_EMAIL: 't@example.org',
    GIT_COMMITTER_NAME: 'T',
    GIT_COMMITTER_EMAIL: 't@example.org',
  };
  const git = (cwd: string, ...a: string[]) =>
    execFileSync('git', a, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  mkdirSync(dev);
  git(dev, 'init', '-b', 'main');
  git(top, 'init', '--bare', '-b', 'main', origin);
  git(dev, 'remote', 'add', 'origin', origin);
  mkdirSync(join(dev, 'scripts'));
  mkdirSync(join(dev, 'releases'));
  mkdirSync(join(dev, 'web/edge'), { recursive: true });
  writeFileSync(join(dev, 'web/edge/worker.ts'), '');
  writeFileSync(join(dev, 'releases/.gitkeep'), '');
  cpSync(join(web, '../scripts/deploy.sh'), join(dev, 'scripts/deploy.sh'));
  writeFileSync(join(dev, '.gitignore'), 'logs\n.env.*\nreleases/*\n!releases/.gitkeep\n');
  let n = 0;
  /** A new commit on origin's main. */
  const push = ({ compose = 'a', ...src }: Src) => {
    writeFileSync(join(dev, 'src.json'), JSON.stringify({ protocol: PROTOCOL, ...src }));
    writeFileSync(join(dev, 'compose.yaml'), compose);
    git(dev, 'add', '-A');
    git(dev, 'commit', '--allow-empty', '-m', `Change ${++n}`);
    git(dev, 'push', 'origin', 'main');
    return git(dev, 'rev-parse', 'HEAD');
  };
  const start = (...a: string[]) => {
    const p = spawn('bash', [join(repo, 'scripts/deploy.sh'), ...a], { env, cwd: repo });
    const r: { p: typeof p; out: string; done: Promise<{ code: number; out: string }> } = {
      p,
      out: '',
      done: once(p, 'close').then(([code]) => ({ code: code as number, out: r.out })),
    };
    for (const o of [p.stdout, p.stderr])
      o.setEncoding('utf8').on('data', (d: string) => {
        r.out += d;
      });
    return r;
  };
  const deploy = (...a: string[]) => start(...a).done;
  const read = (f: string) => {
    try {
      return readFileSync(f, 'utf8').trim();
    } catch {
      return '';
    }
  };
  const running = () => JSON.parse(read(join(fake, 'running')) || 'null') as { pid: number; image: string } | null;
  const status = async () => (await fetch(`http://127.0.0.1:${port}/status`)).json() as Promise<any>;
  const code = async (path: string) => (await fetch(`http://127.0.0.1:${port}${path}`)).status;
  const sockets: WebSocket[] = [];
  /** Someone in a match, and what has happened to them since. */
  const play = async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const p = { ws, room: null as any, views: 0, closed: 0 };
    sockets.push(ws);
    ws.on('message', d => {
      const m = JSON.parse(String(d));
      if (m.t === 'room') p.room = m.room;
      else if (m.t === 'view' || m.t === 'v') p.views++;
    });
    ws.on('close', c => {
      p.closed = c;
    });
    ws.on('error', () => {});
    await once(ws, 'open');
    ws.send(JSON.stringify({ t: 'join', protocol: PROTOCOL, name: 'Ann', code: 'DEP', token: '' }));
    await until(() => p.room);
    ws.send(JSON.stringify({ t: 'pick', game: 'boom-party' }));
    await until(() => p.room.phase === 'setup');
    ws.send(JSON.stringify({ t: 'start' }));
    await until(() => p.views > 5);
    return p;
  };
  return {
    top,
    repo,
    push,
    start,
    deploy,
    running,
    status,
    code,
    play,
    port,
    at: (f: string) => read(join(repo, f)),
    /** Which build visitors get from Cloudflare, and a file beside the made-up Docker's. */
    edge: () => /content="(\w+)"/.exec(read(join(fake, 'public')))?.[1],
    fake: (f: string) => join(fake, f),
    kept: () =>
      readdirSync(join(repo, 'releases'))
        .filter(f => f.includes('-'))
        .sort(),
    tag: (t: string) => read(join(fake, 'tags', t)),
    phase: () => JSON.parse(read(join(repo, 'logs/deploy.json')) || '{}').phase as string,
    clone: () => git(top, 'clone', origin, repo),
    end() {
      for (const ws of sockets) ws.terminate();
      const r = running();
      if (r) {
        try {
          process.kill(r.pid, 'SIGKILL');
        } catch {}
      }
      rmSync(top, { recursive: true, force: true });
    },
  };
}
const until = async (is: () => unknown) => {
  for (const end = Date.now() + 15_000; !(await is());) {
    if (Date.now() > end) throw new Error('it never happened: ' + is);
    await new Promise(r => setTimeout(r, 20));
  }
};
const A = id('a');
const B = id('b');
const C = id('c');
const S = id('1');
const T = id('2');
const opts = { timeout: 120_000, skip: missing.length ? `needs ${missing}` : false };

describe('scripts/deploy.sh', { concurrency: true }, () => {
  test('a new page goes live at once during a match, even when told to wait, and can be taken back', opts, async () => {
    const t = await setUp();
    try {
      const first = t.push({ build: A, server: S });
      t.clone();
      let r = await t.deploy();
      assert.equal(r.code, 0, r.out);
      assert.match(r.out, /nothing is running/);
      const ann = await t.play();
      const was = t.running();
      for (const [flag, build] of [
        ['--when-empty', B],
        ['--drain', C],
      ] as const) {
        t.push({ build, server: S });
        r = await t.deploy(flag);
        assert.equal(r.code, 0, r.out);
        assert.match(r.out, /Only the page changed/);
        assert.equal((await t.status()).build, build);
      }
      r = await t.deploy();
      assert.match(r.out, /Nothing that is live changed/);
      const seen = ann.views;
      await until(() => ann.views > seen + 20);
      assert.deepEqual(
        [t.running(), ann.closed, ann.room.phase, (await t.status()).rooms, (await t.status()).draining],
        [was, 0, 'match', 1, undefined],
      );
      assert.deepEqual(
        [await t.code(`/assets/part-${C}.js`), await t.code(`/assets/part-${A}.js`), t.phase()],
        [200, 200, 'live'],
      );
      assert.equal(t.at('.git/deployed-server'), first);
      assert.equal(t.at('.git/deployed-page'), t.at('.git/deployed'));
      assert.notEqual(t.at('.git/deployed'), first);
      assert.equal(t.tag('games-game'), was!.image, 'the image to start by hand is still the one that runs');
      // The same file is on the disk once.
      assert.equal(
        statSync(join(t.repo, `releases/${C}-${S}/assets/song.mp3`)).ino,
        statSync(join(t.repo, `releases/${A}-${S}/assets/song.mp3`)).ino,
      );

      r = await t.deploy('--rollback', 'page');
      assert.equal(r.code, 0, r.out);
      assert.deepEqual([(await t.status()).build, t.running(), ann.closed], [B, was, 0]);
      assert.match(
        (await t.deploy('--status')).out,
        new RegExp(`Page: +${B} from ${t.at('.git/deployed-page')}, before it ${C}`),
      );
      r = await t.deploy('--rollback', 'page');
      assert.equal((await t.status()).build, C, 'and forward again');
      r = await t.deploy('--rollback', 'server');
      assert.equal(r.code, 1);
      assert.match(r.out, /no server to go back to/);
    } finally {
      t.end();
    }
  });

  test(
    'a new server waits for the rooms to close and brings its page, and a page is only for its own server',
    opts,
    async () => {
      const t = await setUp();
      try {
        t.push({ build: A, server: S });
        t.clone();
        assert.equal((await t.deploy()).code, 0);
        t.push({ build: B, server: S });
        assert.equal((await t.deploy()).code, 0);
        const ann = await t.play();
        const was = t.running();
        // Waiting, then stopped.
        t.push({ build: C, server: T });
        let d = t.start('--drain');
        await until(() => t.phase() === 'waiting');
        assert.equal((await t.status()).draining, true);
        d.p.kill('SIGTERM');
        assert.notEqual((await d.done).code, 0);
        assert.deepEqual(
          [(await t.status()).draining, (await t.status()).build, t.running(), t.tag('games-game'), t.phase()],
          [undefined, B, was, was!.image, 'failed'],
        );
        // Waiting, then an admin says now.
        d = t.start('--when-empty');
        await until(() => t.phase() === 'waiting');
        const { commit, started } = JSON.parse(t.at('logs/deploy.json'));
        const base = `http://127.0.0.1:${t.port}`;
        const cookie = (
          await fetch(base + '/admin/login', {
            method: 'POST',
            redirect: 'manual',
            body: new URLSearchParams({ password: 'test' }),
          })
        ).headers
          .get('set-cookie')!
          .split(';')[0];
        await until(
          async () =>
            (
              await fetch(base + '/admin/deploy', {
                method: 'POST',
                headers: { cookie, 'x-apply-deploy': `${commit}-${started}` },
              })
            ).status === 202,
        );
        let r = await d.done;
        assert.equal(r.code, 0, r.out);
        // The waiting phase can reach disk before the earlier line arrives on stdout.
        assert.match(r.out, /Replacing the server and the page together/);
        assert.match(r.out, /immediate swap/);
        assert.equal(ann.closed, 1012);
        assert.notEqual(t.running()!.pid, was!.pid);
        assert.deepEqual(
          [(await t.status()).build, (await t.status()).server, await t.code(`/assets/part-${A}.js`)],
          [C, T, 200],
        );
        // Back to the server before, which comes with the page it last had, not the one it was built with.
        r = await t.deploy('--rollback', 'server');
        assert.equal(r.code, 0, r.out);
        assert.deepEqual([(await t.status()).build, (await t.status()).server], [B, S]);
        // The server alone: the page's name stays, so nobody reloads.
        t.push({ build: B, server: T });
        r = await t.deploy();
        assert.match(r.out, /The page stays the same/);
        assert.deepEqual([(await t.status()).build, (await t.status()).server], [B, T]);
      } finally {
        t.end();
      }
    },
  );

  test('a server that does not start is put back with its page, and a failed build changes nothing', opts, async () => {
    const t = await setUp();
    try {
      t.push({ build: A, server: S });
      t.clone();
      assert.equal((await t.deploy()).code, 0);
      const good = t.push({ build: B, server: S });
      assert.equal((await t.deploy()).code, 0);
      const was = t.running();
      t.push({ build: C, server: T, fails: true });
      let r = await t.deploy();
      assert.equal(r.code, 1);
      assert.deepEqual([t.running(), (await t.status()).build], [was, B]);
      t.push({ build: C, server: T, broken: true });
      r = await t.deploy();
      assert.equal(r.code, 2, r.out);
      assert.match(r.out, /The previous version is back/);
      assert.deepEqual(
        [
          (await t.status()).build,
          (await t.status()).server,
          t.at('.git/deployed'),
          t.phase(),
          existsSync(join(t.repo, `releases/live/${T}`)),
        ],
        [B, S, good, 'failed', false],
      );
      // A page the server won't take, as its files say another protocol.
      t.push({ build: C, server: S });
      mkdirSync(join(t.repo, `releases/${C}-${S}`));
      writeFileSync(join(t.repo, `releases/${C}-${S}/release.json`), '{}');
      r = await t.deploy();
      assert.equal(r.code, 2, r.out);
      assert.deepEqual([(await t.status()).build, t.at('.git/deployed')], [B, good]);
    } finally {
      t.end();
    }
  });

  test(
    'it replaces both when it cannot be sure, and starts from a server from before there were releases',
    opts,
    async () => {
      const t = await setUp();
      try {
        t.push({ build: A, server: '', old: true });
        t.clone();
        assert.equal((await t.deploy()).code, 0);
        let pid = t.running()!.pid;
        const deploy = async (src: Src, says: RegExp, swapped: boolean) => {
          t.push(src);
          const r = await t.deploy();
          assert.equal(r.code, 0, r.out);
          assert.match(r.out, says);
          assert.equal(t.running()!.pid !== pid, swapped, r.out);
          pid = t.running()!.pid;
        };
        await deploy({ build: B, server: S }, /together: the live version doesn't say what it is/, true);
        assert.equal(await t.code(`/assets/part-${A}.js`), 200, 'pages from before keep their parts');
        await deploy({ build: C, server: S }, /Only the page changed/, false);
        await deploy({ build: C, server: S, compose: 'b' }, /settings changed. The page stays/, true);
        await deploy({ build: A, server: S, protocol: PROTOCOL + 1, compose: 'b' }, /can't play together/, true);
        const r = await t.deploy('--full');
        assert.match(r.out, /asked to/);
        assert.notEqual(t.running()!.pid, pid);
        // Pages nobody has had for two weeks go, but never the live one or the way back.
        const long = new Date(Date.now() - 20 * 864e5);
        for (const d of t.kept()) utimesSync(join(t.repo, 'releases', d), long, long);
        t.push({ build: id('d'), server: S, protocol: PROTOCOL, compose: 'b' });
        assert.equal((await t.deploy()).code, 0);
        assert.ok(t.kept().includes(`${id('d')}-${S}`));
        assert.ok(!t.kept().includes(`old-${A}`));
        assert.ok(t.kept().length < 4, String(t.kept()));
      } finally {
        t.end();
      }
    },
  );

  test('Cloudflare gets each page before the server, and goes back when the server does not follow', opts, async () => {
    const t = await setUp();
    const calls = () => readFileSync(t.fake('edge-calls'), 'utf8').trim().split('\n').length;
    try {
      t.push({ build: A, server: S });
      t.clone();
      assert.equal((await t.deploy()).code, 0);
      assert.equal(t.edge(), undefined, 'not without .env.edge');
      writeFileSync(join(t.repo, '.env.edge'), '');
      let r = await t.deploy();
      assert.match(r.out, /Nothing that is live changed/);
      assert.deepEqual([r.code, t.edge()], [0, A], r.out);
      r = await t.deploy();
      assert.deepEqual([r.code, calls()], [0, 2], 'nor again when it is there already');

      t.push({ build: B, server: S });
      assert.equal((await t.deploy()).code, 0);
      assert.deepEqual([t.edge(), (await t.status()).build], [B, B]);
      // The server alone.
      t.push({ build: B, server: T });
      assert.equal((await t.deploy()).code, 0);
      assert.equal(calls(), 4);

      // Cloudflare doesn't take it, so nothing goes live.
      for (const what of ['upload', 'activate']) {
        writeFileSync(t.fake(`edge-${what}-fails`), '');
        t.push({ build: C, server: S });
        r = await t.deploy();
        assert.equal(r.code, 1, r.out);
        assert.deepEqual([t.edge(), (await t.status()).build, (await t.status()).server], [B, B, T]);
        rmSync(t.fake(`edge-${what}-fails`));
      }
      // Cloudflare takes it, but the server doesn't start.
      t.push({ build: C, server: S, broken: true });
      r = await t.deploy();
      assert.equal(r.code, 2, r.out);
      assert.match(r.out, /Cloudflare shows the previous page again/);
      assert.deepEqual([t.edge(), (await t.status()).build], [B, B]);

      // Both back together.
      t.push({ build: C, server: S });
      assert.equal((await t.deploy()).code, 0);
      assert.deepEqual([t.edge(), (await t.status()).server], [C, S]);
      r = await t.deploy('--rollback', 'server');
      assert.equal(r.code, 0, r.out);
      assert.deepEqual([t.edge(), (await t.status()).build, (await t.status()).server], [B, B, T]);
      t.push({ build: A, server: T });
      assert.equal((await t.deploy()).code, 0);
      assert.equal(t.edge(), A);
      r = await t.deploy('--rollback', 'page');
      assert.deepEqual([r.code, t.edge(), (await t.status()).build], [0, B, B], r.out);
    } finally {
      t.end();
    }
  });
});
