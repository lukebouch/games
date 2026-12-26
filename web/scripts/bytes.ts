// The scoreboard for what the server sends each browser: `npm run bytes` writes docs/bytes.json and prints a table.
// `npm run bytes -- --check` measures again and fails if anything but the cpu section differs from the committed file.
// `--cpu-only` prints only the cpu section, as JSON, and writes nothing. `--no-build` reads dist as it is. Otherwise it
// builds first, with the build time pinned so that two builds are the same.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Views, type Seen } from '../shared/client/views.ts';
import { TICK, type ServerMsg } from '../shared/protocol.ts';
import { worldOf, MAPS } from '../games/paintball/maps/index.ts';
import { guideOf } from '../engine/nav.ts';
import type { Headless, Kind } from './bytes/client.ts';
import { firstLoad } from './bytes/load.ts';
import { FILES } from '../games/paintball/maps/files.ts';
import { LARGE } from '../games/paintball/rules.ts';
import { PLANS } from './bytes/plans.ts';
import { play, type Plan, type Played } from './bytes/room.ts';
import { DEFLATE_MODEL, fieldBytes, patchBytes, mean, percentile, r1, sum, utf8 } from './bytes/wire.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
const out = join(root, '../docs/bytes.json');
const args = new Set(process.argv.slice(2));
const check = args.has('--check');
/** 60 seconds of match. */
const TICKS = 3600;
const SECONDS = TICKS * TICK;
const SEED = 1;
/** A real timestamp's length, so the lobby's "updated" date costs what it does. */
const BUILT_AT = '1767225600000';
/** The least of the repeats is what is kept: a busy machine only ever makes a run slower. */
const CPU = { warm: 1, repeats: 9, ticks: 1800 };
const t0 = performance.now();
const log = (s: string) => process.stderr.write(s + '\n');

// ---- per browser ----

const perSec = (n: number) => r1(n / SECONDS);
/** One kind of message, as one browser got it. */
function kind(c: Headless, k: Kind) {
  const { raw, deflated } = c.down[k];
  return {
    bytesPerSec: sum(raw) / SECONDS,
    deflatedPerSec: sum(deflated) / SECONDS,
    msgsPerSec: raw.length / SECONDS,
    mean: mean(raw),
    p95: percentile(raw, 95),
    deflatedMean: mean(deflated),
    deflatedP95: percentile(deflated, 95),
  };
}
/** Averaged over browsers, rounded. */
function average<T extends Record<string, number>>(list: T[]): T {
  return Object.fromEntries(Object.keys(list[0]).map(k => [k, r1(mean(list.map(o => o[k])))])) as T;
}
function down(cs: Headless[]) {
  const view = average(cs.map(c => kind(c, 'view')));
  const room = average(cs.map(c => kind(c, 'room')));
  const other = average(cs.map(c => kind(c, 'other')));
  return {
    view,
    room,
    other,
    total: {
      bytesPerSec: r1(view.bytesPerSec + room.bytesPerSec + other.bytesPerSec),
      deflatedPerSec: r1(view.deflatedPerSec + room.deflatedPerSec + other.deflatedPerSec),
    },
  };
}
/** `resyncs` is every time any of them lost track of the views and asked for everything: none, in a healthy run. */
const up = (cs: Headless[]) => ({
  bytesPerSec: perSec(mean(cs.map(c => sum(c.up)))),
  msgsPerSec: perSec(mean(cs.map(c => c.up.length))),
  resyncs: sum(cs.map(c => c.said.filter(m => m.t === 'resync').length)),
});
function late(p: Played) {
  const c = p.late!;
  const f = c.first!;
  return {
    seated: !!c.room?.seated?.includes(c.id),
    beforeAndFirstView: f.raw,
    beforeAndFirstViewDeflated: f.deflated,
    firstView: f.view,
    firstViewDeflated: f.viewDeflated,
  };
}

// ---- Paintball's view, field by field ----

/** Bytes per field over the run, per player, and which never changed after the first view. */
function fields() {
  const bytes = new Map<string, number>();
  const moved = new Set<string>();
  let total = 0;
  let people = 0;
  /** What each person has seen of each field so far. A field that changes, or comes and goes, is not constant. */
  const firsts: Map<string, string>[] = [];
  const columns = (prefix: string, o: Record<string, unknown> | null, into: Map<string, string>) => {
    for (const [k, v] of Object.entries(o ?? {})) {
      if (Array.isArray(v) && v.length && v.every(x => x && typeof x === 'object' && !Array.isArray(x))) {
        for (const s of new Set(v.flatMap(x => Object.keys(x))))
          into.set(`${prefix}${k}.${s}`, JSON.stringify(v.map(x => x[s])));
      } else {
        into.set(`${prefix}${k}`, JSON.stringify(v));
      }
    }
  };
  /** Each person's views made whole, as their browser makes them. */
  const views: Views[] = [];
  const last: (Seen | undefined)[] = [];
  const listen = (i: number, s: string) => {
    const m = JSON.parse(s) as ServerMsg;
    if (m.t !== 'view' && m.t !== 'v') return;
    people = Math.max(people, i + 1);
    const before = last[i];
    const seen = (views[i] ??= new Views(() => {})).take(m);
    if (!seen) throw new Error('Out of step');
    last[i] = seen;
    const n = utf8(s);
    const parts = new Map<string, number>();
    // A whole view by its fields, and a change by the fields it changes.
    if (m.t === 'view') {
      fieldBytes(m.view as Record<string, unknown>, parts, 'view.');
      if (m.own) fieldBytes(m.own as Record<string, unknown>, parts, 'own.');
      else parts.set('own', 4);
    } else {
      if ('d' in m) patchBytes(m.d, seen.view, parts, 'view.', before?.view);
      if ('o' in m) patchBytes(m.o, seen.own, parts, 'own.', before?.own);
    }
    parts.set('message', n - sum([...parts.values()]));
    for (const [k, b] of parts) bytes.set(k, (bytes.get(k) ?? 0) + b);
    total += n;
    const now = new Map<string, string>();
    const was = firsts[i];
    columns('view.', seen.view as Record<string, unknown>, now);
    columns('own.', seen.own as Record<string, unknown>, now);
    if (!was) {
      firsts[i] = now;
      return;
    }
    for (const k of new Set([...was.keys(), ...now.keys()])) {
      if (was.get(k) !== now.get(k)) moved.add(k);
    }
  };
  const result = () =>
    [...bytes.entries()]
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .map(([field, b]) => {
        const constant =
          !field.endsWith('.[]') &&
          !field.endsWith('.{}') &&
          field !== 'message' &&
          field !== 'own' &&
          !moved.has(field);
        return {
          field,
          bytes: Math.round(b / people),
          bytesPerSec: perSec(b / people),
          share: r1((b / total) * 100),
          ...(constant && { constant }),
        };
      });
  return { listen, result };
}

// ---- runs ----

function measure(plan: Plan, extra: Partial<Parameters<typeof play>[0]> = {}) {
  const p = play({ plan, ticks: TICKS, seed: SEED, late: true, ...extra });
  return { p, plan, down: down(p.people), up: up(p.people) };
}
function summary(m: ReturnType<typeof measure>) {
  return {
    how: m.plan.how,
    seats: m.p.seats,
    people: m.plan.people,
    settings: m.plan.settings,
    endedAtTick: m.p.ended,
    down: m.down,
    lateJoiner: late(m.p),
    up: m.up,
  };
}

/** µs per room.tick(), with every send a counter and the same inputs as the measured run. */
function cpu(plan: Plan, p: Played) {
  let sent = 0;
  let spent = 0n;
  let from = 0n;
  const timer = {
    start() {
      from = process.hrtime.bigint();
    },
    stop() {
      spent += process.hrtime.bigint() - from;
    },
  };
  const times: number[] = [];
  for (let i = 0; i < CPU.warm + CPU.repeats; i++) {
    spent = 0n;
    play({
      plan,
      ticks: CPU.ticks,
      seed: SEED,
      stub: s => {
        sent += s.length;
      },
      replay: p.sent,
      timer,
    });
    if (i >= CPU.warm) times.push(Number(spent) / 1000 / CPU.ticks);
  }
  return { usPerTick: r1(Math.min(...times)), sent };
}

// --cpu-only: only the cpu section, as one JSON object on stdout. No build, and nothing written.
if (args.has('--cpu-only')) {
  for (const [i] of MAPS.entries()) guideOf(worldOf(i), Infinity);
  const only: Record<string, number> = {};
  for (const plan of PLANS) only[plan.game] = cpu(plan, play({ plan, ticks: TICKS, seed: SEED })).usPerTick;
  console.log(JSON.stringify(only));
  process.exit(0);
}

if (!args.has('--no-build')) {
  log('Building dist…');
  const b = spawnSync(join(root, 'node_modules/.bin/vite'), ['build'], {
    cwd: root,
    env: { ...process.env, BUILT_AT },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  if (b.status !== 0) {
    log('The build failed.');
    process.exit(1);
  }
} else if (!existsSync(join(dist, 'index.html'))) {
  log('No dist: run without --no-build.');
  process.exit(1);
}

// The robots' map guides are made once per server, a few milliseconds a tick. Made up front, every run finds them done.
for (const [i] of MAPS.entries()) guideOf(worldOf(i), Infinity);

const games: Record<string, ReturnType<typeof summary>> = {};
const played = new Map<string, Played>();
const pb = fields();
for (const plan of PLANS) {
  log(`Playing ${plan.game}…`);
  const m = measure(plan, plan.game === 'paintball' ? { listen: pb.listen } : {});
  games[plan.game] = summary(m);
  played.set(plan.game, m.p);
}

log('Paintball variants…');
const full = PLANS.find(p => p.game === 'paintball')!;
const variant = (plan: Plan, extra = {}) => summary(measure(plan, extra));
const spectating = measure(full, { spectator: true });
const paintball = {
  fields: pb.result(),
  runs: {
    full: games.paintball,
    minimal: variant({
      ...full,
      settings: { map: 0, fill: 1 },
      people: 1,
      how: '1 person with a scripted browser and 1 robot on Old Town: the smallest match with someone to play against.',
    }),
    night: variant({ ...full, settings: { ...full.settings, time: 1 }, how: 'As full, at night.' }),
    spectator: {
      how: 'As full, with a spectator watching from the start. These are what the spectator is sent.',
      down: down([spectating.p.spectator!]),
    },
  },
};

log('First load…');
// A Paintball match fetches the level of its map alone: counted is the one the plan plays, which is what a surprise is
// for a full room.
const built = readdirSync(join(dist, 'assets'));
const levelFiles = FILES.map(f => `assets/${built.find(b => b.startsWith(f + '-') && b.endsWith('.json'))!}`);
const pbMap = PLANS.find(p => p.game === 'paintball')!.settings.map;
const load = firstLoad(
  dist,
  PLANS.map(p => p.game),
  { paintball: { files: levelFiles, counted: levelFiles[pbMap >= 0 ? pbMap : LARGE[0]] } },
);
const songs = readdirSync(join(dist, 'assets'))
  .filter(f => f.endsWith('.mp3'))
  .sort();
const music = Object.fromEntries(songs.map(f => [`assets/${f}`, statSync(join(dist, 'assets', f)).size]));

log('CPU…');
const cpuTimes = Object.fromEntries(PLANS.map(plan => [plan.game, cpu(plan, played.get(plan.game)!).usPerTick]));

const rate = (g: ReturnType<typeof summary>) => g.down.view.bytesPerSec + g.down.room.bytesPerSec;
const score = {
  about:
    "Raw view and room bytes a second for one player, plus brotli bytes of first load. Phase 1: Paintball (full room) + the lobby + picking Paintball. Phase 2: every game's rate + the lobby + picking every game.",
  phase1: r1(rate(games.paintball) + load.lobby.total + load.games.paintball.total),
  phase2: r1(sum(Object.values(games).map(rate)) + load.lobby.total + sum(Object.values(load.games).map(g => g.total))),
};

const result = {
  about: {
    run: `${TICKS} ticks (${SECONDS} s) of a match per game in a real Room, seed ${SEED}, from the start of the match. A view goes out every second tick.`,
    down: "Per seated person in the plan, averaged over them. view: t:'view' messages (whole views) and t:'v' (what changed since the one before). room: t:'room'. other: what main.ts says outside the room (joined, answers to sync). bytesPerSec is UTF-8 bytes over match seconds; mean and p95 are per message.",
    deflated: DEFLATE_MODEL,
    lateJoiner:
      'Someone new joins after the last tick: everything they are sent up to and including their first view, which is whole, and that view alone.',
    up: "What the plan's people's browsers write to the socket, as shared/client/wire.ts writes it, including a sync every 2 s. See each game's how for whether it is the real input, a script, or a fixture at the client's rate. resyncs: how many times any of them lost track of the views and asked for a whole one: none, in a healthy run.",
    firstLoad:
      "Brotli bytes (the build's .br files) of js, css, html and svg, and fonts and the manifest as they are. lobby: index.html and what it loads before it is usable. games: what picking one fetches, from the chunks list, with the parts the game loads itself in a match (not the map editor), less what the lobby has. Paintball fetches the level of the map a match is on by itself: its total counts the one the plan plays, and oneOf has each.",
    cpu: `µs of room.tick() a tick, broadcast and JSON included, sends stubbed to a counter: the least of ${CPU.repeats} runs of ${CPU.ticks} ticks after ${CPU.warm} warm-up, replaying the measured run's inputs. Noisy, and ignored by --check.`,
  },
  score,
  games,
  paintball,
  firstLoad: {
    ...load,
    paintballMusic: {
      about: "Paintball's songs, 5 files for the one a match plays, fetched only with sound on. Not in the totals.",
      files: music,
    },
  },
  cpu: cpuTimes,
};

// ---- the table ----

const pad = (s: unknown, n: number) => String(s).padStart(n);
const rows = [
  [
    'game',
    'raw B/s',
    'defl B/s',
    'room B/s',
    'mean',
    'p95',
    'late B',
    'late view',
    'msg/s',
    'cpu µs',
    'up B/s',
    'ended',
  ],
];
for (const [id, g] of Object.entries(games))
  rows.push(
    [
      id,
      g.down.view.bytesPerSec + g.down.room.bytesPerSec,
      g.down.view.deflatedPerSec + g.down.room.deflatedPerSec,
      g.down.room.bytesPerSec,
      g.down.view.mean,
      g.down.view.p95,
      g.lateJoiner.beforeAndFirstView,
      g.lateJoiner.firstView,
      g.down.view.msgsPerSec + g.down.room.msgsPerSec,
      cpuTimes[id],
      g.up.bytesPerSec,
      g.endedAtTick ?? '-',
    ].map(v => (typeof v === 'number' ? String(r1(v)) : String(v))),
  );
const widths = rows[0].map((_, i) => Math.max(...rows.map(r => r[i].length)));
console.log(rows.map(r => r.map((c, i) => (i ? pad(c, widths[i]) : c.padEnd(widths[i]))).join('  ')).join('\n'));
console.log('\nPaintball by field (per player over the run):');
for (const f of paintball.fields.slice(0, 15))
  console.log(`  ${f.field.padEnd(22)} ${pad(f.bytes, 9)} B ${pad(f.share, 5)}%${f.constant ? '  constant' : ''}`);
console.log('\nPaintball runs (view+room raw B/s, deflated):');
for (const [k, v] of Object.entries(paintball.runs))
  console.log(
    `  ${k.padEnd(10)} ${pad(r1(v.down.view.bytesPerSec + v.down.room.bytesPerSec), 9)} ${pad(r1(v.down.view.deflatedPerSec + v.down.room.deflatedPerSec), 9)}`,
  );
console.log(
  `\nFirst load (brotli): lobby ${load.lobby.total} B; ` +
    Object.entries(load.games)
      .map(([k, v]) => `${k} +${v.total}`)
      .join(', '),
);
console.log(`\nScore: phase 1 ${score.phase1}, phase 2 ${score.phase2}`);
log(`Took ${((performance.now() - t0) / 1000).toFixed(1)} s`);

// ---- writing, or checking ----

const json = JSON.stringify(result, null, 2) + '\n';
if (!check) {
  writeFileSync(out, json);
  log(`Wrote ${out}`);
} else {
  const was = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : {};
  const now = JSON.parse(json);
  const leaves = (o: unknown, at = ''): [string, string][] =>
    o && typeof o === 'object'
      ? Object.entries(o).flatMap(([k, v]) => leaves(v, at ? `${at}.${k}` : k))
      : [[at, JSON.stringify(o)]];
  delete was.cpu;
  delete now.cpu;
  const a = new Map(leaves(was));
  const b = new Map(leaves(now));
  const keys = [...new Set([...a.keys(), ...b.keys()])].filter(k => a.get(k) !== b.get(k));
  if (keys.length) {
    for (const k of keys.slice(0, 50)) console.log(`differs: ${k}: ${a.get(k) ?? '(none)'} -> ${b.get(k) ?? '(none)'}`);
    if (keys.length > 50) console.log(`…and ${keys.length - 50} more`);
    process.exit(1);
  }
  console.log('Same as docs/bytes.json, but for cpu.');
}
