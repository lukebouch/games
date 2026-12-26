// The scores: the two at the top, everyone's, and how it ended.
import { mmss } from '../../../kit/format.ts';
import { placeOf, ranked } from '../../../kit/match/standings.ts';
import { outcome, verdict, type Board, type End, type Score } from '../../../engine/screen/hud/scores.ts';
import { AWAY, type PlayerView, type View } from '../fight/messages.ts';
import { BLUE, RED, TEAM_COLORS, TEAM_NAMES } from '../fight/numbers.ts';
import { NAME } from '../rules.ts';
import type { Looking } from './hud-words.ts';
import { colorOf } from './look.ts';

/** Seconds left when the clock starts to hurry. */
const HURRY = 30;
/** Fills the screen when nobody won, or several did. */
const NOBODY = '#3b4660';

/** How many times they have been out. */
const outs = (p: PlayerView) => p.out ?? 0;
const soaked = (p: PlayerView) => p.splats;
const fewestOuts = (p: PlayerView) => -outs(p);

export type Top = { left: Score | null; right: Score | null; time: string; hurry: boolean };
/** Yours on the left. */
export function topScores({ v, me, total }: Looking): Top {
  const [left, right] = v.teams ? sidesFor(v.teams, me) : bestFor(v, me);
  return { left, right, time: clockOf(v, total), hurry: v.phase === 'play' && v.left <= HURRY };
}
function clockOf(v: View, total: number) {
  if (v.phase === 'ready') return mmss(total);
  if (v.phase === 'over') return '0:00';
  return v.left === 0 ? 'OT' : mmss(v.left);
}
const sidesFor = (scores: readonly number[], me: PlayerView | undefined) =>
  (me?.team === BLUE ? [BLUE, RED] : [RED, BLUE]).map((team): Score => ({
    score: scores[team],
    team,
    color: TEAM_COLORS[team],
    name: TEAM_NAMES[team],
  }));
/** Theirs, or the best if they only watch, and the best of the rest. */
function bestFor(v: View, me: PlayerView | undefined) {
  const order = ranked(v.players, soaked);
  const first = me ?? order[0];
  return [first, order.find(p => p !== first)].map((p): Score | null =>
    p ? { score: p.splats, team: -1, color: colorOf(p) } : null,
  );
}

export function boardOf({ v, myId, name }: Looking): Board {
  const rows = (list: PlayerView[]) =>
    ranked(list, soaked, fewestOuts).map(p => ({
      id: p.id,
      name: name(p.id),
      style: p.style,
      team: p.team,
      color: colorOf(p),
      me: p.id === myId,
      away: !!(p.f & AWAY),
      nums: [p.splats, outs(p)],
    }));
  const { teams } = v;
  return {
    heads: ['Soaked', 'Out'],
    groups: teams
      ? [RED, BLUE].map(t => ({
          label: `${TEAM_NAMES[t]} ${teams[t]}`,
          color: TEAM_COLORS[t],
          rows: rows(v.players.filter(p => p.team === t)),
        }))
      : [{ label: 'Last One Standing', rows: rows(v.players) }],
  };
}

export function endOf(s: Looking): End {
  const { v, myId, me, name } = s;
  const won = v.won ?? [];
  // On their own it is won by lasting, however many they soaked, so whoever did comes first.
  const lasted = (p: PlayerView) => (!v.teams && won.includes(name(p.id)) ? 1 : 0);
  const keys = [lasted, soaked, fewestOuts];
  const order = ranked(v.players, ...keys);
  const mine = me && !s.spectating ? (v.teams ? TEAM_NAMES[me.team] : name(me.id)) : null;
  return {
    headline: verdict(won),
    color: winnerColor(s, order, won),
    tally: v.teams?.map((score, t) => ({ score, color: TEAM_COLORS[t] })) ?? null,
    you: outcome(won, mine),
    about: NAME,
    players: order.map(p => ({
      id: p.id,
      name: name(p.id),
      team: p.team,
      color: colorOf(p),
      place: placeOf(order, p, ...keys),
      points: `${p.splats} soaked`,
      short: p.splats,
      me: p.id === myId,
      away: !!(p.f & AWAY),
    })),
  };
}
function winnerColor({ v, name }: Looking, order: PlayerView[], won: string[]) {
  if (won.length !== 1) return NOBODY;
  if (v.teams) return TEAM_COLORS[TEAM_NAMES.indexOf(won[0])] ?? NOBODY;
  return colorOf(order.find(p => name(p.id) === won[0]));
}
