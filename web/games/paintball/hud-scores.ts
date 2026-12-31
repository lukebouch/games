// The scores as they stand in each mode: the two at the top, everyone's, and how it ended.
import { mmss } from '../../kit/format.ts';
import { placeOf, ranked } from '../../kit/match/standings.ts';
import { outcome, verdict, type Board, type End, type Score } from '../../engine/screen/hud/scores.ts';
import { colorOf } from './look.ts';
import { reasonFor, siteOf } from './hud-rounds.ts';
import type { Looking } from './hud-words.ts';
import {
  BLUE,
  FREEZE_TAG,
  MAP_NAMES,
  MODE_NAMES,
  RED,
  TEAM_COLORS,
  TEAM_NAMES,
  isElimination,
  isFlag,
  isHill,
  isNight,
  isTeams,
  outfitOf,
  playSeconds,
} from './rules.ts';
import { AWAY, type PlayerView, type View } from './protocol.ts';

/** Seconds left when the clock starts to hurry. */
const HURRY = 30;
/** Fills the screen when nobody won, or several did. */
const NOBODY = '#3b4660';

export type Top = { left: Score | null; right: Score | null; time: string; hurry: boolean; extra: boolean };
/** Yours on the left. */
export function topScores({ v, me, settings }: Looking): Top {
  const [left, right] = isTeams(v.mode) ? sidesFor(v, me) : bestFor(v, me);
  const playing = v.phase === 'play';
  return {
    left,
    right,
    time: clockOf(v, playSeconds(settings)),
    hurry: playing && v.left <= HURRY,
    extra: playing && !!v.overtime,
  };
}
const clockOf = (v: View, total: number) => {
  if (v.phase === 'ready') return mmss(total);
  return v.phase === 'over' ? '0:00' : mmss(v.left);
};
const sidesFor = (v: View, me: PlayerView | undefined) =>
  (me?.team === BLUE ? [BLUE, RED] : [RED, BLUE]).map((team): Score => ({
    score: v.teams?.[team] ?? 0,
    team,
    color: TEAM_COLORS[team],
    name: TEAM_NAMES[team],
  }));
/** Theirs, or the best if they only watch, and the best of the rest. */
function bestFor(v: View, me: PlayerView | undefined) {
  const order = ranked(v.players, p => p.score);
  const first = me ?? order[0];
  return [first, order.find(p => p !== first)].map((p): Score | null =>
    p ? { score: p.score, team: -1, color: colorOf(p) } : null,
  );
}

export function boardOf({ v, myId, name }: Looking): Board {
  const hill = isHill(v.mode);
  const flag = isFlag(v.mode);
  const freeze = v.mode === FREEZE_TAG;
  /** Their points, where they aren't splats. */
  const points = (p: PlayerView) => {
    if (hill) return [`${p.score}s`];
    return flag || freeze ? [p.score] : [];
  };
  const rows = (list: PlayerView[]) =>
    ranked(
      list,
      p => (freeze ? p.score + p.splats : p.score),
      p => p.splats,
      p => -p.outs,
    ).map(p => ({
      id: p.id,
      name: name(p.id),
      style: p.style,
      team: p.team,
      color: colorOf(p),
      me: p.id === myId,
      away: !!(p.f & AWAY),
      nums: [...points(p), p.splats, p.outs],
    }));
  return {
    heads: [...(hill ? ['Hill'] : flag ? ['Flags'] : freeze ? ['Saves'] : []), 'Splats', 'Out'],
    groups: isTeams(v.mode)
      ? [RED, BLUE].map(t => ({
          label: `${TEAM_NAMES[t]} ${v.teams?.[t] ?? 0}`,
          color: TEAM_COLORS[t],
          rows: rows(v.players.filter(p => p.team === t)),
        }))
      : [{ label: MODE_NAMES[v.mode], rows: rows(v.players) }],
  };
}

export function endOf(s: Looking): End {
  const { v, myId, me, name } = s;
  const won = v.won ?? [];
  const teams = isTeams(v.mode);
  // Last One Standing is won by lasting, not splats, so whoever did comes first.
  const byLasting = !teams && isElimination(v.mode);
  const keys = [
    (p: PlayerView) => (byLasting && won.includes(name(p.id)) ? 1 : 0),
    (p: PlayerView) => (v.mode === FREEZE_TAG ? p.score + p.splats : p.score),
    (p: PlayerView) => p.splats,
    (p: PlayerView) => -p.outs,
  ];
  const order = ranked(v.players, ...keys);
  const mine = me && !s.spectating ? (teams ? TEAM_NAMES[me.team] : name(me.id)) : null;
  return {
    headline: verdict(won),
    color: winnerColor(s, order, won),
    tally: teams ? (v.teams ?? [0, 0]).map((score, t) => ({ score, color: TEAM_COLORS[t] })) : null,
    you: outcome(won, mine),
    about: aboutOf(s),
    players: order.map(p => ({
      id: p.id,
      name: name(p.id),
      team: p.team,
      color: colorOf(p),
      outfit: outfitOf(p.rank ?? 1),
      place: placeOf(order, p, ...keys),
      ...pointsOf(v, p),
      me: p.id === myId,
      away: !!(p.f & AWAY),
    })),
  };
}
function winnerColor({ v, name }: Looking, order: PlayerView[], won: string[]) {
  if (won.length !== 1) return NOBODY;
  if (isTeams(v.mode)) return TEAM_COLORS[TEAM_NAMES.indexOf(won[0])] ?? NOBODY;
  return colorOf(order.find(p => name(p.id) === won[0]));
}
const aboutOf = ({ v, settings }: Looking) =>
  v.round?.result
    ? `Round ${v.round.number} · ${reasonFor(v.round.result, siteOf(v.map))}`
    : `${MODE_NAMES[v.mode]} · ${MAP_NAMES[v.map] ?? ''}${isNight(settings) ? ' by night' : ''}`;
/** What they scored by, in words and in short. */
function pointsOf(v: View, p: PlayerView) {
  if (isHill(v.mode)) return { points: `${p.score}s on the hill`, short: `${p.score}s` };
  if (v.mode === FREEZE_TAG)
    return {
      points: `${p.splats} ${p.splats === 1 ? 'tag' : 'tags'} · ${p.score} ${p.score === 1 ? 'save' : 'saves'}`,
      short: `${p.splats} + ${p.score}`,
    };
  const [n, one] = isFlag(v.mode) ? [p.score, 'flag'] : [p.splats, 'splat'];
  return { points: `${n} ${one}${n === 1 ? '' : 's'}`, short: String(n) };
}
