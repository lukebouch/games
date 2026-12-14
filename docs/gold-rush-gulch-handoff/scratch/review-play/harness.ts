// Plays whole robot matches headlessly and writes what happened, with where, as JSON.
//   node harness.ts MAP MODES RUNS CROWD OUT.json [day|night] [skill] [firstRun]
// MAP is an id (9 = Gold Rush Gulch). MODES a list such as 0,2,4 or all. CROWD few|normal|lots or a number.
import { readFileSync, writeFileSync } from 'node:fs';
import { buildLevel } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/level.ts';
import * as G from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/rules.ts';
import type * as K from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/protocol.ts';
import { PaintballMatch, paintball } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/match.ts';
import { MAPS, worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
import { guideOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/nav.ts';
import { plain, type Crew } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/robot.ts';
import { baseAt, inZone } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/world.ts';
import { exposed } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/spawns.ts';
import { fieldFor } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/ring.ts';
import { dice, testMatch } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/kit/testing/match.ts';
import { LAYERS, layerOf, regionOf } from './lib.ts';

const [mapArg, modesArg = 'all', runsArg = '4', crowd = 'normal', out = '/tmp/gold-rush-gulch/review-play/out.json', when = 'day', skillArg = '1', firstArg = '0'] = process.argv.slice(2);
const map = +mapArg, modes = modesArg === 'all' ? [0, 1, 2, 3, 4, 5, 6] : modesArg.split(',').map(Number), runs = +runsArg, time = when === 'night' ? 1 : 0, skill = +skillArg, first = +firstArg;

// As sim.ts: the clock stands still so that robots' searches stop by their own count of steps, and every run is the same.
const now = performance.now.bind(performance);
Object.defineProperty(performance, 'now', { value: () => 0, configurable: true, writable: true });

const SEC = 60, CELL = 2, SAMPLE = 12;
const r1 = (n: number) => Math.round(n * 10) / 10;
const world = process.env.LEVEL ? buildLevel(JSON.parse(readFileSync(process.env.LEVEL, 'utf8'))) : worldOf(map), GX = Math.ceil(world.w / CELL), GZ = Math.ceil(world.d / CELL);
const cellOf = (x: number, z: number) => Math.min(GZ - 1, Math.max(0, Math.floor((z + world.d / 2) / CELL))) * GX + Math.min(GX - 1, Math.max(0, Math.floor((x + world.w / 2) / CELL)));
guideOf(world, Infinity);

type Row = (number | string)[];
function play(mode: number, r: number) {
  const level = MAPS[map].level, was = level.robots;
  const n = /^\d+$/.test(crowd) ? +crowd : (was ?? G.CROWDS)[crowd as keyof G.Crowds];
  level.robots = { few: n, normal: n, lots: n };
  const seed = 1000 + map * 101 + mode * 13 + r * 7919;
  const field = fieldFor(world, mode);
  guideOf(field, Infinity);
  const sim = testMatch({ ...paintball, start: ctx => new PaintballMatch({ ...ctx, settings: ctx.settings as G.Settings }, world, dice(seed * 3 + 1)) }, 0, { ...G.defaults(), map, mode, fill: 2, skill, time }, { seed });
  level.robots = was;
  const m = sim.m as PaintballMatch, events = m['events'] as { take(): K.GameEvent[] }, crew = m['crew'] as Crew, w = m.world;
  const teams = m.teams, tm = (t: number) => (t < 0 ? 0 : t);
  // Presence by layer and side, as counts of samples in 2 m cells.
  const grids = LAYERS.map(() => [new Uint32Array(GX * GZ), new Uint32Array(GX * GZ)]), layerTime = LAYERS.map(() => [0, 0]);
  const regions: Record<string, [number, number]> = {};
  const outs: Row[] = [], backs: Row[] = [], stuck: Row[] = [], stills: Row[] = [];
  const lives = new Map<number, { start: number; shieldEnd: number; x: number; z: number }>();
  const balls = new Map<number, { by: number; at: K.Vec; sentry: boolean; gun: number }>();
  let hit: { b: number; on: number } | null = null;
  let firstSeen = -1, firstHit = -1, firstSplat = -1, playStart = -1, playTicks = 0, shots = 0;
  // The hill.
  const hill = { held: [0, 0], contested: 0, empty: 0, changes: 0, stints: [] as number[][] };
  let stint = { by: -9, n: 0 }, owner: number | null = null;
  // Flags: the way each went from the stand until it came home or scored.
  const carries: { of: number; by: number[]; t0: number; t1: number; end: string; drops: number; path: number[][] }[] = [];
  const carry: (typeof carries[number] | null)[] = [null, null];
  const takes = [0, 0], caps = [0, 0];
  // Standing about: ticks in a row hardly moving while meaning to go somewhere, and while with nothing to do.
  const idle = new Map<number, { n: number; x: number; y: number; z: number; way: number; what: string }>();
  const win = new Map<number, { x: number; y: number; z: number; t: number }[]>();
  let samples = 0;
  const a = now();
  while (!sim.over) {
    sim.tick();
    const playing = m.phase.is('play');
    if (playing && playStart < 0) playStart = m.ticks;
    for (const e of events.take()) {
      if (e.e === 'shot') { balls.set(e.b, { by: e.by, at: e.at, sentry: !!e.sentry, gun: e.gun }); if (!e.sentry) shots++; }
      else if (e.e === 'paint' || e.e === 'gone') balls.delete(e.b);
      else if (e.e === 'hit') { if (hit) balls.delete(hit.b); hit = e.safe ? null : { b: e.b, on: e.on }; if (e.safe) balls.delete(e.b); else if (firstHit < 0) firstHit = m.ticks - playStart; }
      else if (e.e === 'back') {
        const p = m.find(e.on)!;
        lives.set(e.on, { start: Math.max(m.ticks, G.ticks(G.COUNTDOWN)), shieldEnd: -1, x: e.at[0], z: e.at[2] });
        if (playing) {
          // Who of the other side sees them come in, and how near the nearest is.
          const foes = m.players.filter(o => o.alive && o !== p && (!teams || o.team !== p.team));
          const place = { x: e.at[0], y: e.at[1], z: e.at[2], yaw: 0 };
          const seen = foes.filter(o => !baseAt(w, o.body.x, o.body.y, o.body.z) && exposed(w, place, o.body)).length;
          const near = Math.min(999, ...foes.map(o => Math.hypot(o.body.x - e.at[0], o.body.z - e.at[2])));
          backs.push([r, m.ticks - playStart, r1(e.at[0]), r1(e.at[1]), r1(e.at[2]), tm(p.team), seen, r1(near)]);
        }
      } else if (e.e === 'hill') { if (owner !== null) hill.changes++; owner = e.by; }
      else if (e.e === 'flag') {
        const c = carry[e.of];
        if (e.did === 'take') {
          takes[1 - e.of]++;
          if (c) c.by.push(e.by); else carry[e.of] = { of: e.of, by: [e.by], t0: m.ticks - playStart, t1: -1, end: '', drops: 0, path: [] };
        } else if (e.did === 'drop') { if (c) c.drops++; }
        else if (e.did === 'home' || e.did === 'score') {
          if (c) { c.t1 = m.ticks - playStart; c.end = e.did; carries.push(c); carry[e.of] = null; }
          if (e.did === 'score') caps[1 - e.of]++;
        }
      } else if (e.e === 'out') {
        const q = m.find(e.by), p = m.find(e.on);
        if (p) {
          const l = lives.get(e.on), b = hit && hit.on === e.on ? balls.get(hit.b) ?? null : null;
          const foe = !!q && q !== p && (!teams || q.team !== p.team);
          if (foe && firstSplat < 0) firstSplat = m.ticks - playStart;
          const from = b ? b.at : q ? [q.body.x, q.body.y, q.body.z] : [0, 0, 0];
          const how = e.ring ? 'ring' : !b ? 'grenade' : b.sentry ? 'sentry' : G.GUNS[b.gun].name;
          // match, tick, victim x y z, from x y z, victim side, shooter side, seconds alive, seconds since the shield went, how, the victim's gun, whether on the hill, whether carrying a flag
          outs.push([r, m.ticks - playStart, r1(p.body.x), r1(p.body.y), r1(p.body.z), r1(from[0]), r1(from[1]), r1(from[2]), tm(p.team), q ? tm(q.team) : -1,
            l ? r1((m.ticks - l.start) / SEC) : -1, l && l.shieldEnd >= 0 ? r1((m.ticks - l.shieldEnd) / SEC) : -1, how, foe ? 1 : 0, inZone(w.zone, p.body.x, p.body.y, p.body.z) ? 1 : 0, p.id, q?.id ?? 0]);
        }
        lives.delete(e.on); idle.delete(e.on); win.delete(e.on);
        if (hit) balls.delete(hit.b);
        hit = null;
      }
    }
    if (!playing) continue;
    playTicks++;
    if (m.onHill) {
      const h = m.hill;
      if (h.state === 'contested') hill.contested++; else if (h.state === 'empty') hill.empty++; else hill.held[teams ? h.by as number : 0]++;
      const by = h.state === 'held' ? h.by as number : -9;
      if (by !== stint.by) { if (stint.by !== -9 && stint.n) hill.stints.push([teams ? stint.by : 0, r1(stint.n / SEC)]); stint = { by, n: 0 }; }
      stint.n++;
    }
    for (const p of m.players) {
      if (!p.alive) continue;
      const l = lives.get(p.id);
      if (l && l.shieldEnd < 0 && !p.shield) l.shieldEnd = m.ticks;
    }
    if (firstSeen < 0 && m.ticks % 6 === 0) {
      const live = m.players.filter(p => p.alive);
      if (live.some(p => live.some(o => o !== p && (!teams || o.team !== p.team) && Math.hypot(o.body.x - p.body.x, o.body.z - p.body.z) < 120 && plain(m, p, o)))) firstSeen = m.ticks - playStart;
    }
    if (m.flags && m.ticks % 30 === 0) for (const f of m.flags.list) { const c = carry[f.team]; if (c) c.path.push([r1(f.x), r1(f.y), r1(f.z), f.state === 'carried' ? 1 : 0]); }
    if (m.ticks % SAMPLE) continue;
    for (const p of m.players) {
      if (!p.alive) continue;
      const b = p.body, t = tm(p.team), robot = crew.about(p);
      if (baseAt(w, b.x, b.y, b.z)) continue;
      samples++;
      const li = LAYERS.indexOf(layerOf(w, b.x, b.y, b.z));
      grids[li][t][cellOf(b.x, b.z)]++; layerTime[li][t]++;
      if (map === 9) { const k = regionOf(w, b.x, b.y, b.z); (regions[k] ??= [0, 0])[t]++; }
      if (!robot) continue;
      // Hardly moved in 5 s while not holding a spot and not in a fight.
      const trail = win.get(p.id) ?? []; win.set(p.id, trail);
      trail.push({ x: b.x, y: b.y, z: b.z, t: m.ticks });
      while (trail.length && m.ticks - trail[0].t > 5 * SEC) trail.shift();
      const quiet = robot.doing === 'wander' && !robot.waiting, going = !!robot.feet && (robot.feet.ways.length > 0 || robot.feet.wanted >= 0);
      const far = trail.length >= 5 * SEC / SAMPLE - 1 ? Math.hypot(b.x - trail[0].x, b.y - trail[0].y, b.z - trail[0].z) : 99;
      const s = idle.get(p.id);
      if (quiet && far < 1.2) {
        if (s) { s.n += SAMPLE; if (going) s.way += SAMPLE; }
        else idle.set(p.id, { n: 5 * SEC, x: b.x, y: b.y, z: b.z, way: going ? 5 * SEC : 0, what: `${robot.plan?.kind ?? '-'}/${robot.role?.kind ?? '-'}` });
      } else if (s) { stuck.push([r, m.ticks - playStart, r1(s.x), r1(s.y), r1(s.z), t, r1(s.n / SEC), r1(s.way / SEC), s.what]); idle.delete(p.id); }
      if (Math.hypot(b.vx, b.vz) < 0.5 && robot.doing === 'wander') stills.push([cellOf(b.x, b.z), li, robot.waiting ? 1 : 0]);
    }
  }
  for (const [id, s] of idle) { const p = m.find(id); stuck.push([r, m.ticks - playStart, r1(s.x), r1(s.y), r1(s.z), p ? tm(p.team) : 0, r1(s.n / SEC), r1(s.way / SEC), s.what]); }
  for (const c of carry) if (c) { c.end = 'unfinished'; c.t1 = m.ticks - playStart; carries.push(c); }
  if (stint.by !== -9 && stint.n) hill.stints.push([teams ? stint.by : 0, r1(stint.n / SEC)]);
  const won = m['won'] as string[], score = teams ? m.teamScores : m.players.map(p => m.scoreOf(p)).sort((x, y) => y - x);
  const splats = teams ? [0, 1].map(t => m.players.filter(p => p.team === t).reduce((s, p) => s + p.splats, 0)) : [m.players.reduce((s, p) => s + p.splats, 0)];
  return {
    r, seed, n: m.players.length, ms: Math.round(now() - a), won: teams ? (won.length === 1 ? G.TEAM_NAMES.indexOf(won[0]) : 2) : -1, score, splats, playTicks, overtime: m.overtime ? 1 : 0,
    firstSeen: firstSeen / SEC, firstHit: firstHit / SEC, firstSplat: firstSplat / SEC, shots, samples,
    ring: m.ring ? { x: r1(m.ring.x), z: r1(m.ring.z), r: r1(m.ring.r), s: r1(m.ring.s) } : null,
    hill: m.onHill ? hill : null, takes, caps, carries, outs, backs, stuck, stills, grids, layerTime, regions,
  };
}

const result: Record<string, unknown> = { map, name: world.name, w: world.w, d: world.d, crowd, time, skill, cell: CELL, gx: GX, gz: GZ, layers: LAYERS, modes: {} };
for (const mode of modes) {
  const t = now(), matches: Record<string, unknown>[] = [];
  const grids = LAYERS.map(() => [new Array(GX * GZ).fill(0), new Array(GX * GZ).fill(0)]);
  const still = LAYERS.map(() => [new Array(GX * GZ).fill(0), new Array(GX * GZ).fill(0)]);
  const layerTime = LAYERS.map(() => [0, 0]), regions: Record<string, [number, number]> = {};
  const outs: Row[] = [], backs: Row[] = [], stuck: Row[] = [];
  for (let r = first; r < first + runs; r++) {
    const g = play(mode, r);
    g.grids.forEach((l, i) => l.forEach((s, j) => s.forEach((v, c) => { grids[i][j][c] += v; })));
    for (const [c, li, waiting] of g.stills as number[][]) still[li][waiting][c]++;
    g.layerTime.forEach((l, i) => { layerTime[i][0] += l[0]; layerTime[i][1] += l[1]; });
    for (const [k, v] of Object.entries(g.regions)) { const q = regions[k] ??= [0, 0]; q[0] += v[0]; q[1] += v[1]; }
    outs.push(...g.outs); backs.push(...g.backs); stuck.push(...g.stuck);
    const { grids: _g, stills: _s, layerTime: _l, regions: _r, outs: _o, backs: _b, stuck: _k, ...rest } = g;
    matches.push(rest);
  }
  (result.modes as Record<number, unknown>)[mode] = { mode, name: G.MODE_NAMES[mode], matches, grids, still, layerTime, regions, outs, backs, stuck };
  console.log(`${world.name} ${G.MODE_NAMES[mode]}: ${runs} matches in ${((now() - t) / 1000).toFixed(1)} s`);
}
writeFileSync(out, JSON.stringify(result));
console.log('wrote', out);
