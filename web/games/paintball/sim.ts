// Plays whole matches of robots and prints how they went, to tune the numbers in rules.ts:
//   node games/paintball/sim.ts [matches] [maps] [modes] [crowd] [skill] [guns] [day|night]
// maps: all, small, large, or a list such as 0,8 or old,alpine. modes: all, or a list such as
// battle,ffa,hill,king,flag,elimination,last,attack or 0,2.
// crowd: few, normal, lots, or how many play. skill: 0 to 2. guns: own (each robot's choice), one gun for all (pistol),
// or one side's
// against the other's (pistol-rifle), which swap sides every other match and, without teams, are dealt out alternately.
// Matches are by day unless night is asked for.
// Every match of a map and mode has its own seed, so a run is the same every time. Learning a map happens once, before
// its first match.
import * as G from './rules.ts';
import * as K from './protocol.ts';
import { PaintballMatch, paintball } from './match.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { guideOf } from '../../engine/nav.ts';
import { plain } from './sight.ts';
import type { Crew } from './crew.ts';
import { baseAt, inZone, isLarge } from '../../engine/world.ts';
import { dice, testMatch } from '../../kit/testing/match.ts';

const arg = (i: number) => ((process.argv[2 + i] ?? '-') === '-' ? undefined : process.argv[2 + i]!.toLowerCase());
const runs = Number(arg(0) ?? 2);
const key = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
const pickMaps = (s = 'all') =>
  s === 'all'
    ? MAPS.map((_, i) => i)
    : s === 'small'
      ? MAPS.map((_, i) => i).filter(i => !G.LARGE.includes(i))
      : s === 'large'
        ? [...G.LARGE]
        : s.split(',').map(w => (/^\d+$/.test(w) ? +w : G.MAP_NAMES.findIndex(n => key(n).startsWith(key(w)))));
const MODE_KEYS = ['battle', 'ffa', 'hill', 'king', 'flag', 'elimination', 'last', '', 'attack'];
const MODE_NAMES = G.MODE_NAMES;
const pickModes = (s = 'all') =>
  s === 'all'
    ? MODE_KEYS.map((_, i) => i).filter(i => MODE_KEYS[i])
    : s.split(',').map(w => (/^\d+$/.test(w) ? +w : MODE_KEYS.findIndex(k => k.startsWith(key(w)))));
const maps = pickMaps(arg(1));
const modes = pickModes(arg(2));
const crowd = arg(3) ?? 'normal';
const skill = Number(arg(4) ?? 1);
const gunOf = (w: string) => {
  const i = G.GUNS.findIndex(g => key(g.name).startsWith(key(w)));
  if (i < 0) throw new Error(`no gun ${w}`);
  return i as G.Gun;
};
const time = arg(6) === 'night' ? 1 : 0;
const guns = arg(5) ?? 'own';
const forced = guns === 'own' ? null : guns.split('-').map(gunOf);
if (!runs || maps.some(i => !MAPS[i]) || modes.some(i => !MODE_KEYS[i]) || !(skill >= 0 && skill <= 2)) {
  console.log('usage: node games/paintball/sim.ts [matches] [maps] [modes] [crowd] [skill] [guns] [day|night]');
  process.exit(1);
}

// Robots look for ways for at most a millisecond a tick. That is wall-clock time, which would make no two runs alike,
// so here the clock stands still
// and only their own count of steps a tick stops them. Our own timing uses the real one.
const now = performance.now.bind(performance);
Object.defineProperty(performance, 'now', { value: () => 0, configurable: true, writable: true });

const SEC = 60;
const BANDS = [15, 36];
const NAMES = G.GUNS.map(g => g.name);
const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
const median = (l: number[]) => {
  const s = [...l].sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : NaN;
};
const mean = (l: number[]) => (l.length ? sum(l) / l.length : NaN);
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '-');
const f1 = (n: number) => (Number.isFinite(n) ? n.toFixed(1) : '-');
const f2 = (n: number) => (Number.isFinite(n) ? n.toFixed(2) : '-');
const pad = (s: string | number, n: number) => String(s).padStart(n);

type Earned = 'ahead' | 'behind' | 'level';
/** Everything counted over a map and mode's matches. */
function tally() {
  return {
    matches: 0,
    captures: 0,
    defenses: 0,
    ticks: 0,
    ms: 0,
    lives: G.GUNS.map(() => 0),
    splats: G.GUNS.map(() => 0),
    outs: G.GUNS.map(() => 0),
    alive: G.GUNS.map(() => 0),
    bands: G.GUNS.map(() => [0, 0, 0]),
    dist: G.GUNS.map((): number[] => []),
    /** Splats not from a gun in hand. */
    other: { grenade: 0, sentry: 0 },
    wins: [0, 0, 0],
    sideWins: [0, 0, 0, 0],
    sideScore: G.GUNS.map((): number[] => []),
    score: [[] as number[], [] as number[]],
    seen: [] as number[],
    fired: [] as number[],
    length: [] as number[],
    early: 0,
    bare: 0,
    ended: 0,
    unseen: 0,
    lives_: 0,
    /**
     * Seconds between one splat and the next in a match, and the share of match time with nobody firing for 10 seconds.
     */
    gaps: [] as number[],
    quiet: 0,
    play: 0,
    held: [0, 0],
    contested: 0,
    empty: 0,
    changes: 0,
    trip: [] as number[],
    tripBy: G.GUNS.map((): number[] => []),
    waits: [] as number[],
    caps: [] as number[],
    takes: 0,
    carried_: [] as number[],
    fromStand: 0,
    home: [0, 0],
    out: [0, 0],
    earned: { grenade: { ahead: 0, behind: 0, level: 0 }, sentry: { ahead: 0, behind: 0, level: 0 } },
    by: { grenade: { ahead: 0, behind: 0, level: 0 }, sentry: { ahead: 0, behind: 0, level: 0 } },
    /** Players, and the grenades and sentries they were given. */
    players: 0,
    given: { grenade: 0, sentry: 0 },
    totalSplats: 0,
    /**
     * Robots' own shots, those that hit someone of the other side and a teammate, grenades thrown, fights begun, and
     * fights taken up again on the same foe within a second of losing them.
     */
    shots: 0,
    hits: 0,
    mates: 0,
    tossed: 0,
    fights: 0,
    flips: 0,
    /**
     * Robots' ticks alive, those of them stood still between fights while not holding a spot, changes of part in a
     * raid, and sentries put down and broken.
     */
    botTicks: 0,
    stood: 0,
    roles: 0,
    placed: 0,
    wrecked: 0,
    /** Ticks someone had a flag, and of those, ticks with a robot of the flag's side within 30 m of them. */
    carried: 0,
    hunted: 0,
    /** Ticks alive and wading, of all ticks alive, and outs while wading. */
    wading: 0,
    living: 0,
    wet: 0,
    /** Outs in Elimination from staying outside the ring. */
    ringed: 0,
  };
}
type Tally = ReturnType<typeof tally>;

type Life = { start: number; gun: G.Gun; seen: number; fired: number; shieldEnd: number; trip: number };
type Ball = { by: number; gun: G.Gun; at: K.Vec; sentry: boolean; earned: Earned };

function play(map: number, mode: number, r: number, t: Tally) {
  const world = worldOf(map);
  const level = MAPS[map].level;
  const was = level.robots;
  const n = /^\d+$/.test(crowd) ? +crowd : (was ?? G.CROWDS)[crowd as keyof G.Crowds];
  level.robots = { few: n, normal: n, lots: n };
  // Odd matches swap which side has which gun, so a map's lean doesn't count for a gun.
  const armed = (p: { id: number; team: number }) =>
    forced!.length === 1 ? forced![0] : forced![((p.team < 0 ? -p.id : p.team) + r) % 2];
  const seed = 1000 + map * 101 + mode * 13 + r * 7919;
  const sim = testMatch(
    {
      ...paintball,
      start: ctx => {
        const m = new PaintballMatch({ ...ctx, settings: ctx.settings as G.Settings }, world, dice(seed * 3 + 1));
        if (forced) (m['crew'] as Crew).arms = armed;
        return m;
      },
    },
    0,
    { ...G.defaults(), map, mode, fill: 2, skill, time },
    { seed },
  );
  level.robots = was;
  const m = sim.m as PaintballMatch;
  const events = m['events'] as { take(): K.GameEvent[] };
  const lives = new Map<number, Life>();
  const balls = new Map<number, Ball>();
  const points = new Map<number, number>();
  const shield = new Map<number, number>();
  const queue = new Map<number, { grenade: Earned[]; sentry: Earned[] }>();
  const thrown = new Map<number, Earned>();
  const placed = new Map<number, Earned>();
  for (const p of m.players) queue.set(p.id, { grenade: Array<Earned>(G.START_NADES).fill('level'), sentry: [] });
  let hit: { b: number; on: number; at: K.Vec } | null = null;
  let lastSplat = -1;
  let lastShot = 0;
  let owner = -2;
  const standing = (p: (typeof m.players)[number]): Earned => {
    const mine = m.teams ? m.tally[p.team] : m.scoreOf(p);
    const best = m.teams ? m.tally[1 - p.team] : Math.max(...m.players.filter(o => o !== p).map(o => m.scoreOf(o)));
    return mine > best ? 'ahead' : mine < best ? 'behind' : 'level';
  };
  const end = (id: number, out: boolean) => {
    const l = lives.get(id);
    if (!l) return;
    lives.delete(id);
    const g = l.gun;
    const len = m.ticks - l.start;
    t.lives[g]++;
    t.alive[g] += len;
    t.lives_++;
    if (l.seen >= 0) t.seen.push((l.seen - l.start) / SEC);
    else t.unseen++;
    if (l.fired >= 0) t.fired.push((l.fired - l.start) / SEC);
    if (!out) return;
    t.outs[g]++;
    t.ended++;
    t.length.push(len / SEC);
    if (len < 3 * SEC) t.early++;
    if (l.shieldEnd >= 0 && m.ticks - l.shieldEnd < 3 * SEC) t.bare++;
  };
  const took = new Map<number, number>();
  const used = { grenade: 0, sentry: 0 };
  const crew = m['crew'] as Crew;
  const doing = new Map<number, { d: string; foe: number; left: number; lost: number }>();
  const parts = new Map<number, string>();
  const a = now();
  while (!sim.over) {
    const previous = m.round?.result;
    sim.tick();
    if (!previous && m.round?.result) {
      if (m.round.result.reason === 'capture') t.captures++;
      else t.defenses++;
    }
    t.ticks++;
    const playing = m.phase.is('play');
    for (const e of events.take()) {
      if (e.e === 'shot' && !e.sentry) t.shots++;
      if (e.e === 'hit' && !e.safe) {
        const q = balls.get(e.b);
        if (q && !q.sentry) t.hits++;
      }
      if (e.e === 'hit' && m.teams) {
        const q = balls.get(e.b);
        const by = m.find(e.by);
        const on = m.find(e.on);
        if (q && !q.sentry && by && on && by !== on && by.team === on.team) t.mates++;
      }
      if (e.e === 'toss') {
        t.tossed++;
        used.grenade++;
      }
      if (e.e === 'placed') {
        t.placed++;
        used.sentry++;
      }
      if ((e as { e: string }).e === 'wreck') t.wrecked++;
      if (e.e === 'shot') {
        balls.set(e.b, {
          by: e.by,
          gun: e.gun as G.Gun,
          at: e.at,
          sentry: !!e.sentry,
          earned: e.sentry ? (placed.get(e.by) ?? 'level') : 'level',
        });
        if (!e.sentry) lastShot = m.ticks;
      } else if (e.e === 'paint' || e.e === 'gone') balls.delete(e.b);
      else if (e.e === 'hit') {
        if (hit) balls.delete(hit.b);
        hit = e.safe ? null : { b: e.b, on: e.on, at: e.at };
        if (e.safe) balls.delete(e.b);
      }
      // The first life starts when the countdown ends.
      else if (e.e === 'back')
        lives.set(e.on, {
          start: Math.max(m.ticks, G.ticks(G.COUNTDOWN)),
          gun: m.find(e.on)!.weapon.gun,
          seen: -1,
          fired: -1,
          shieldEnd: -1,
          trip: -1,
        });
      else if (e.e === 'toss') thrown.set(e.by, queue.get(e.by)!.grenade.shift() ?? 'level');
      else if (e.e === 'placed') placed.set(e.by, queue.get(e.by)!.sentry.shift() ?? 'level');
      else if (e.e === 'hill') {
        if (owner !== -2) t.changes++;
        owner = e.by;
      } else if (e.e === 'flag' && e.did === 'take') {
        t.takes++;
        took.set(e.of, m.ticks);
        const f = m.flags!.list[e.of];
        const s = m.flags!.stands[e.of];
        if (Math.hypot(f.x - s.x, f.z - s.z) < 2) t.fromStand++;
      } else if (e.e === 'flag' && (e.did === 'drop' || e.did === 'score')) {
        const at = took.get(e.of);
        if (at !== undefined) {
          t.carried_.push((m.ticks - at) / SEC);
          took.delete(e.of);
        }
      } else if (e.e === 'out') {
        const q = m.find(e.by);
        const p = m.find(e.on);
        if (q && p && (!m.teams || q.team !== p.team) && q !== p) {
          t.totalSplats++;
          if (lastSplat >= 0) t.gaps.push((m.ticks - lastSplat) / SEC);
          lastSplat = m.ticks;
          const b = hit && hit.on === e.on ? (balls.get(hit.b) ?? null) : null;
          if (!b) {
            t.other.grenade++;
            t.by.grenade[thrown.get(e.by) ?? 'level']++;
          } else if (b.sentry) {
            t.other.sentry++;
            t.by.sentry[b.earned]++;
          } else {
            t.splats[b.gun]++;
            const d = Math.hypot(hit!.at[0] - b.at[0], hit!.at[1] - b.at[1], hit!.at[2] - b.at[2]);
            t.bands[b.gun][d < BANDS[0] ? 0 : d < BANDS[1] ? 1 : 2]++;
            t.dist[b.gun].push(d);
          }
        }
        if (m.find(e.on)?.body.wade) t.wet++;
        if (e.ring) {
          t.ringed++;
          if (process.env.RINGED) {
            const p = m.find(e.on)!.body;
            const q = m.ring!;
            console.log(
              `  ringed ${G.MAP_NAMES[map]} at ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)} ring ${q.x.toFixed(1)},${q.z.toFixed(1)}`,
            );
          }
        }
        end(e.on, true);
        if (hit) balls.delete(hit.b);
        hit = null;
      }
    }
    if (!playing) continue;
    t.play++;
    if (m.ticks - lastShot > 10 * SEC) t.quiet++;
    if (m.flags) {
      for (const f of m.flags.list) {
        const c = f.state === 'carried' ? m.find(f.by) : undefined;
        if (c) {
          t.carried++;
          if (
            m.players.some(
              o =>
                o.alive &&
                o.team === f.team &&
                crew.about(o) &&
                Math.hypot(o.body.x - c.body.x, o.body.z - c.body.z) < 30,
            )
          )
            t.hunted++;
        }
      }
    }
    if (m.onHill) {
      const h = m.hill;
      if (h.state === 'contested') t.contested++;
      else if (h.state === 'empty') t.empty++;
      else if (m.teams) t.held[h.by as number]++;
    }
    for (const p of m.players) {
      const r = p.alive ? crew.about(p) : undefined;
      if (r) {
        const w = doing.get(p.id) ?? { d: 'wander', foe: 0, left: 0, lost: -1 };
        const d = r.doing;
        if (d === 'fight' && w.d !== 'fight') {
          t.fights++;
          if (r.foe === w.left && m.ticks - w.lost <= SEC) t.flips++;
        }
        if (d !== 'fight' && w.d === 'fight') {
          w.left = w.foe;
          w.lost = m.ticks;
        }
        w.d = d;
        w.foe = r.foe;
        doing.set(p.id, w);
        t.botTicks++;
        if (d === 'wander' && !r.waiting && Math.hypot(p.body.vx, p.body.vz) < 0.5) t.stood++;
        const part = r.role?.kind ?? '';
        const had = parts.get(p.id);
        if (had !== undefined && had !== part && part) t.roles++;
        parts.set(p.id, part);
      }
      if (!p.alive && crew.about(p)) parts.delete(p.id);
      if (!p.alive) continue;
      t.living++;
      if (p.body.wade) t.wading++;
      const l = lives.get(p.id);
      if (l) {
        // A robot's gun is in hand by its first tick of a life.
        if (m.ticks - l.start <= 2) l.gun = p.weapon.gun;
        const s = shield.get(p.id) ?? 0;
        if (s > 0 && !p.shield && l.shieldEnd < 0) l.shieldEnd = m.ticks;
        if (l.fired < 0 && p.weapon.cool > 0 && m.ticks > l.start + 1) l.fired = m.ticks;
        if (
          l.seen < 0 &&
          (m.ticks + p.id) % 6 === 0 &&
          m.players.some(
            o =>
              o.alive &&
              o !== p &&
              (!m.teams || o.team !== p.team) &&
              Math.hypot(o.body.x - p.body.x, o.body.z - p.body.z) < 60 &&
              plain(m, p, o),
          )
        )
          l.seen = m.ticks;
        if (m.onHill && l.trip < 0 && inZone(m.world.zone, p.body.x, p.body.y, p.body.z)) {
          l.trip = m.ticks;
          t.trip.push((m.ticks - l.start) / SEC);
          t.tripBy[l.gun].push((m.ticks - l.start) / SEC);
        }
      }
      shield.set(p.id, p.shield);
      if (m.teams && mode === G.TEAM_BATTLE) {
        t.out[p.team]++;
        if (baseAt(world, p.body.x, p.body.y, p.body.z)?.side === p.team) t.home[p.team]++;
      }
    }
    // Points also come while they are out, as from a grenade they had thrown.
    for (const p of m.players) {
      const got = G.rewards(points.get(p.id) ?? 0, p.points);
      if (got.grenades || got.sentries) {
        const q = queue.get(p.id)!;
        const how = standing(p);
        for (let i = 0; i < got.grenades; i++) {
          q.grenade.push(how);
          t.earned.grenade[how]++;
        }
        for (let i = 0; i < got.sentries; i++) {
          q.sentry.push(how);
          t.earned.sentry[how]++;
        }
      }
      points.set(p.id, p.points);
    }
  }
  for (const id of [...lives.keys()]) end(id, false);
  t.ms += now() - a;
  t.matches++;
  // Whatever was given was used or is still there.
  t.players += m.players.length;
  t.given.grenade += used.grenade + sum(m.players.map(p => p.grenades));
  t.given.sentry += used.sentry + sum(m.players.map(p => p.sentries));
  if (m.teams) {
    const s = m.teamScores;
    t.score[0].push(s[0]);
    t.score[1].push(s[1]);
    // Who won as the match says, as the last side in wins Elimination whatever the score.
    const won = m['won'] as string[];
    const w = won.length === 1 ? G.TEAM_NAMES.indexOf(won[0]) : 2;
    t.wins[w]++;
    // With a gun for each side, how each gun's side did.
    if (forced?.length === 2) {
      const of = (team: number) => armed({ id: 0, team });
      if (w < 2) t.sideWins[of(w)]++;
      t.sideScore[of(0)].push(s[0]);
      t.sideScore[of(1)].push(s[1]);
    }
    if (G.isFlag(mode)) t.caps.push(s[0] + s[1]);
  }
}

function report(title: string, t: Tally, mode: number) {
  const mins = t.play / SEC / 60;
  const all = sum(t.splats) + t.other.grenade + t.other.sentry;
  console.log(
    `\n${title}: ${t.matches} matches, ${(t.ms / t.matches / 1000).toFixed(1)} s each to play (${Math.round(t.ticks / (t.ms / 1000))} ticks/s, ${Math.round(t.ticks / 60 / (t.ms / 1000))}x real time)`,
  );
  console.log(
    `  gun          lives  splats  outs  splats/life  splats/min  <${BANDS[0]}m  ${BANDS[0]}-${BANDS[1]}m  >${BANDS[1]}m  median m`,
  );
  for (let g = 0; g < G.GUNS.length; g++) {
    if (t.lives[g] || t.splats[g])
      console.log(
        `  ${NAMES[g].padEnd(12)}${pad(t.lives[g], 6)}${pad(t.splats[g], 8)}${pad(t.outs[g], 6)}${pad(f2(t.splats[g] / t.lives[g]), 13)}${pad(f2(t.splats[g] / (t.alive[g] / SEC / 60)), 12)}${pad(t.bands[g][0], 6)}${pad(t.bands[g][1], 8)}${pad(t.bands[g][2], 6)}${pad(f1(median(t.dist[g])), 10)}`,
      );
  }
  console.log(
    `  other        grenades ${t.other.grenade}, sentries ${t.other.sentry}; ${f1(all / t.matches)} splats a match`,
  );
  if (G.isTeams(mode) && forced?.length === 2)
    console.log(
      `  by gun       ${forced.map(g => `${NAMES[g]} side wins ${pct(t.sideWins[g], t.matches)}, scores ${f1(mean(t.sideScore[g]))}`).join('; ')}`,
    );
  if (G.isTeams(mode))
    console.log(
      `  sides        red wins ${pct(t.wins[0], t.matches)}, blue ${pct(t.wins[1], t.matches)}, drawn ${pct(t.wins[2], t.matches)}; mean score ${f1(mean(t.score[0]))} to ${f1(mean(t.score[1]))}`,
    );
  console.log(
    `  robots       hit with ${pct(t.hits, t.shots)} of ${t.shots} shots, ${t.mates} on teammates; ${f1(t.tossed / t.matches)} grenades thrown a match; ${t.fights} fights begun, ${pct(t.flips, t.fights)} of them on a foe lost within the second`,
  );
  if (G.isElimination(mode))
    console.log(`  ring         ${t.ringed} outs from the ring of ${t.ended} (${pct(t.ringed, t.ended)})`);
  if (t.wading)
    console.log(`  water        wading ${pct(t.wading, t.living)} of the time alive, ${pct(t.wet, t.ended)} of outs`);
  console.log(
    `  pacing       to an enemy in sight ${f1(median(t.seen))} s median (${pct(t.unseen, t.lives_)} of lives never), to first firing ${f1(median(t.fired))} s, life ${f1(median(t.length))} s median ${f1(mean(t.length))} mean`,
  );
  console.log(
    `               outs within 3 s of coming in ${pct(t.early, t.ended)}, within 3 s of the shield ending ${pct(t.bare, t.ended)}; a splat every ${f1(median(t.gaps))} s median, ${f1(mean(t.gaps))} mean; nobody firing for 10 s ${pct(t.quiet, t.play)} of the time`,
  );
  if (mode === G.ATTACK_DEFEND) console.log(`  rounds       ${t.captures} captured, ${t.defenses} defended`);
  if (G.isHill(mode)) {
    console.log(
      `  hill         ${G.isTeams(mode) ? `red holds ${pct(t.held[0], t.play)}, blue ${pct(t.held[1], t.play)}, ` : `held ${pct(t.play - t.contested - t.empty, t.play)}, `}contested ${f1((t.contested / t.play) * 100)}%, empty ${pct(t.empty, t.play)}; changes hands ${f1(t.changes / t.matches)} times a match`,
    );
    console.log(
      `               coming in to the hill ${f1(median(t.trip))} s median${G.GUNS.map((g, i) => (t.tripBy[i].length ? `, ${g.name} ${f1(median(t.tripBy[i]))}` : '')).join('')}`,
    );
  }
  if (G.isFlag(mode))
    console.log(
      `  flags        ${f1(mean(t.caps))} captures a match, ${t.caps.filter(c => !c).length} of ${t.matches} with none; ${f1(t.takes / t.matches)} taken a match; a robot of its side within 30 m of whoever has a flag ${pct(t.hunted, t.carried)} of the time`,
    );
  if (G.isFlag(mode))
    console.log(
      `               ${pct(t.fromStand, t.takes)} of takes from the stand; carried ${f1(median(t.carried_))} s median, ${pct(t.carried_.filter(v => v < 3).length, t.carried_.length)} dropped within 3 s; ${pct(sum(t.caps), t.takes)} of takes scored`,
    );
  console.log(
    `  robots       stood still between fights, not holding a spot, ${pct(t.stood, t.botTicks)} of the time; ${f1(t.roles / (t.botTicks / SEC / 60))} changes of part (lead, escort, guard) a minute each; sentries ${f1(t.placed / t.matches)} put down and ${f1(t.wrecked / t.matches)} broken a match`,
  );
  if (mode === G.TEAM_BATTLE)
    console.log(
      `  bases        red spends ${pct(t.home[0], t.out[0])} of its time alive in its own base, blue ${pct(t.home[1], t.out[1])}`,
    );
  console.log(
    `  rewards      ${f2(t.given.grenade / t.players)} grenades and ${f2(t.given.sentry / t.players)} sentries a player a match, with any they started with`,
  );
  const e = t.earned;
  const b = t.by;
  const row = (o: Record<Earned, number>) => `${o.ahead} ahead, ${o.behind} behind, ${o.level} level`;
  console.log(`               grenades earned ${row(e.grenade)}; splats from them ${row(b.grenade)}`);
  console.log(
    `               sentries earned ${row(e.sentry)}; splats from them ${row(b.sentry)}; ${pct(t.other.grenade + t.other.sentry, all)} of splats from both, ${f1(mins ? all / mins : NaN)} splats a minute`,
  );
}

const total = tally();
console.log(
  `${runs} matches each, ${crowd} crowd, ${['easy', 'normal', 'hard'][skill]} robots, guns: ${forced ? forced.map(g => NAMES[g]).join(' against ') : 'their own'}${time ? ', at night' : ''}`,
);
for (const map of maps) {
  const a = now();
  guideOf(worldOf(map), Infinity);
  const w = worldOf(map);
  const far = w.spawns.map(s => Math.hypot(s.x - w.zone.x, s.z - w.zone.z));
  console.log(
    `\n== ${G.MAP_NAMES[map]}${isLarge(w) ? ' (large)' : ''}: learnt in ${((now() - a) / 1000).toFixed(1)} s; spawns ${Math.round(Math.min(...far))} to ${Math.round(Math.max(...far))} m from the hill as the crow flies`,
  );
  for (const mode of modes) {
    const t = tally();
    for (let r = 0; r < runs; r++) play(map, mode, r, t);
    report(`${G.MAP_NAMES[map]}, ${MODE_NAMES[mode]}`, t, mode);
    for (const k of ['shots', 'hits', 'mates', 'tossed', 'fights', 'flips', 'matches', 'players'] as const)
      total[k] += t[k];
    total.given.grenade += t.given.grenade;
    total.given.sentry += t.given.sentry;
    for (let g = 0; g < G.GUNS.length; g++) {
      total.lives[g] += t.lives[g];
      total.splats[g] += t.splats[g];
      total.outs[g] += t.outs[g];
      total.alive[g] += t.alive[g];
      t.bands[g].forEach((n, i) => (total.bands[g][i] += n));
      total.dist[g].push(...t.dist[g]);
    }
  }
}
if (maps.length * modes.length > 1) {
  console.log('\nAll guns over everything above');
  console.log(
    `  robots hit with ${pct(total.hits, total.shots)} of ${total.shots} shots, ${total.mates} on teammates; ${f1(total.tossed / total.matches)} grenades a match; ${pct(total.flips, total.fights)} of ${total.fights} fights on a foe lost within the second`,
  );
  console.log(
    `  ${f2(total.given.grenade / total.players)} grenades and ${f2(total.given.sentry / total.players)} sentries a player a match`,
  );
  for (let g = 0; g < G.GUNS.length; g++) {
    if (total.lives[g])
      console.log(
        `  ${NAMES[g].padEnd(12)}${pad(total.lives[g], 6)} lives${pad(total.splats[g], 7)} splats${pad(f2(total.splats[g] / total.lives[g]), 6)}/life${pad(f2(total.splats[g] / (total.alive[g] / SEC / 60)), 6)}/min  bands ${total.bands[g].join(' / ')}`,
      );
  }
}
