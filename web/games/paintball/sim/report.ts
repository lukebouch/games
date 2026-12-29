// Says how the simulated matches went.
import { ATTACK_DEFEND, GUNS, TEAM_BATTLE, isElimination, isFlag, isHill, isTeams, type Gun } from '../rules.ts';
import { BANDS, type Earned, type Tally } from './tally.ts';
import { SEC } from './watch.ts';

const NAMES = GUNS.map(g => g.name);

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
const mean = (list: number[]) => (list.length ? sum(list) / list.length : NaN);
const median = (list: number[]) => (list.length ? list.toSorted((a, b) => a - b)[list.length >> 1] : NaN);

const share = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '-');
const one = (n: number) => (Number.isFinite(n) ? n.toFixed(1) : '-');
const two = (n: number) => (Number.isFinite(n) ? n.toFixed(2) : '-');
const minutes = (ticks: number) => ticks / SEC / 60;

/** One line about something, or more about the last if it has no name. */
const line = (about: string, ...parts: string[]) => console.log(`  ${about.padEnd(13)}${parts.join('; ')}`);
/** A row of a table, with each cell as wide as it says. */
const row = (about: string, cells: [value: string | number, width: number][]) =>
  line(about, cells.map(([value, width]) => String(value).padStart(width)).join(''));

/** `forced` is the guns they were made to have, if they were. */
export function report(title: string, t: Tally, mode: number, forced: Gun[] | null) {
  const seconds = t.ms / 1000;
  const speed = `${Math.round(t.ticks / seconds)} ticks/s, ${Math.round(t.ticks / 60 / seconds)}x real time`;
  console.log(`\n${title}: ${t.matches} matches, ${(seconds / t.matches).toFixed(1)} s each to play (${speed})`);
  gunTable(t);
  const others = `grenades ${t.other.grenade}, sentries ${t.other.sentry}, buckets ${t.other.bucket}, brushes ${t.brushed} (${t.behind} from behind) of ${t.swipes} swipes`;
  line('other', others, `${one(splatsOf(t) / t.matches)} splats a match`);
  if (isTeams(mode)) sides(t, forced);
  line(
    'robots',
    `hit with ${share(t.hits, t.shots)} of ${t.shots} shots, ${t.mates} on teammates`,
    `${one(t.tossed / t.matches)} grenades thrown a match`,
    `${t.fights} fights begun, ${share(t.flips, t.fights)} of them on a foe lost within the second`,
  );
  const outs = sum(t.guns.map(g => g.outs));
  if (isElimination(mode)) line('ring', `${t.ringed} outs from the ring of ${outs} (${share(t.ringed, outs)})`);
  if (t.wading) line('water', `wading ${share(t.wading, t.living)} of the time alive, ${share(t.wet, outs)} of outs`);
  pacing(t, outs);
  if (mode === ATTACK_DEFEND) line('rounds', `${t.rounds.capture} captured, ${t.rounds.time} defended`);
  if (isHill(mode)) hill(t, isTeams(mode));
  if (isFlag(mode)) flags(t);
  line(
    'robots',
    `stood still between fights, not holding a spot, ${share(t.stood, t.robots)} of the time`,
    `${one(t.roles / minutes(t.robots))} changes of part (lead, escort, guard) a minute each`,
    `sentries ${one(t.placed / t.matches)} put down and ${one(t.wrecked / t.matches)} broken a match`,
  );
  if (mode === TEAM_BATTLE) {
    const [red, blue] = t.home.map((home, side) => share(home, t.alive[side]));
    line('bases', `red spends ${red} of its time alive in its own base, blue ${blue}`);
  }
  earnings(t);
}
const splatsOf = (t: Tally) =>
  sum(t.guns.map(g => g.splats)) + t.other.grenade + t.other.sentry + t.other.bucket + t.brushed;

function gunTable(t: Tally) {
  const [near, far] = BANDS;
  line('gun', `lives  splats  outs  splats/life  splats/min  <${near}m  ${near}-${far}m  >${far}m  median m`);
  t.guns.forEach((g, i) => {
    if (!g.lives && !g.splats) return;
    row(NAMES[i], [
      [g.lives, 5],
      [g.splats, 8],
      [g.outs, 6],
      [two(g.splats / g.lives), 13],
      [two(g.splats / minutes(g.alive)), 12],
      [g.bands[0], 6],
      [g.bands[1], 8],
      [g.bands[2], 6],
      [one(median(g.far)), 10],
    ]);
  });
}

function sides(t: Tally, forced: Gun[] | null) {
  if (forced?.length === 2) {
    const how = (g: Gun) =>
      `${NAMES[g]} side wins ${share(t.guns[g].wins, t.matches)}, scores ${one(mean(t.guns[g].scores))}`;
    line('by gun', ...forced.map(how));
  }
  const [red, blue, drawn] = t.wins.map(n => share(n, t.matches));
  line(
    'sides',
    `red wins ${red}, blue ${blue}, drawn ${drawn}`,
    `mean score ${one(mean(t.scores[0]))} to ${one(mean(t.scores[1]))}`,
  );
}

function pacing(t: Tally, outs: number) {
  const never = share(t.unseen, sum(t.guns.map(g => g.lives)));
  line(
    'pacing',
    [
      `to an enemy in sight ${one(median(t.seen))} s median (${never} of lives never)`,
      `to first firing ${one(median(t.fired))} s`,
      `life ${one(median(t.length))} s median ${one(mean(t.length))} mean`,
    ].join(', '),
  );
  line(
    '',
    `outs within 3 s of coming in ${share(t.early, outs)}, within 3 s of the shield ending ${share(t.bare, outs)}`,
    `a splat every ${one(median(t.gaps))} s median, ${one(mean(t.gaps))} mean`,
    `nobody firing for 10 s ${share(t.quiet, t.play)} of the time`,
  );
}

function hill(t: Tally, teams: boolean) {
  const [red, blue] = t.held.map(held => share(held, t.play));
  const held = teams ? `red holds ${red}, blue ${blue}` : `held ${share(t.play - t.contested - t.empty, t.play)}`;
  line(
    'hill',
    `${held}, contested ${one((t.contested / t.play) * 100)}%, empty ${share(t.empty, t.play)}`,
    `changes hands ${one(t.changes / t.matches)} times a match`,
  );
  const byGun = t.guns.map((g, i) => (g.trips.length ? `, ${NAMES[i]} ${one(median(g.trips))}` : ''));
  line('', `coming in to the hill ${one(median(t.trips))} s median${byGun.join('')}`);
}

function flags(t: Tally) {
  const none = t.caps.filter(c => !c).length;
  const brief = t.carries.filter(s => s < 3).length;
  line(
    'flags',
    `${one(mean(t.caps))} captures a match, ${none} of ${t.matches} with none`,
    `${one(t.takes / t.matches)} taken a match`,
    `a robot of its side within 30 m of whoever has a flag ${share(t.hunted, t.carried)} of the time`,
  );
  line(
    '',
    `${share(t.fromStand, t.takes)} of takes from the stand`,
    `carried ${one(median(t.carries))} s median, ${share(brief, t.carries.length)} dropped within 3 s`,
    `${share(sum(t.caps), t.takes)} of takes scored`,
  );
}

function earnings(t: Tally) {
  const { grenade, sentry } = t.given;
  const from = (how: Record<Earned, number>) => `${how.ahead} ahead, ${how.behind} behind, ${how.level} level`;
  const all = splatsOf(t);
  line(
    'rewards',
    `${two(grenade / t.players)} grenades and ${two(sentry / t.players)} sentries a player a match, ` +
      'with any they started with',
  );
  line('', `grenades earned ${from(t.earned.grenade)}`, `splats from them ${from(t.splatsBy.grenade)}`);
  line(
    '',
    `sentries earned ${from(t.earned.sentry)}`,
    `splats from them ${from(t.splatsBy.sentry)}`,
    `${share(t.other.grenade + t.other.sentry, all)} of splats from both, ` +
      `${one(t.play ? all / minutes(t.play) : NaN)} splats a minute`,
  );
}

/** Over every map and mode. */
export function reportAll(t: Tally) {
  console.log('\nAll guns over everything above');
  const hits = `robots hit with ${share(t.hits, t.shots)} of ${t.shots} shots, ${t.mates} on teammates`;
  const flips = `${share(t.flips, t.fights)} of ${t.fights} fights on a foe lost within the second`;
  console.log(`  ${hits}; ${one(t.tossed / t.matches)} grenades a match; ${flips}`);
  const { grenade, sentry } = t.given;
  console.log(`  ${two(grenade / t.players)} grenades and ${two(sentry / t.players)} sentries a player a match`);
  t.guns.forEach((g, i) => {
    if (!g.lives) return;
    const minute = two(g.splats / minutes(g.alive)).padStart(6);
    row(NAMES[i], [
      [`${g.lives} lives`, 11],
      [`${g.splats} splats`, 14],
      [`${two(g.splats / g.lives)}/life`, 11],
      [`${minute}/min  bands ${g.bands.join(' / ')}`, 0],
    ]);
  });
}
