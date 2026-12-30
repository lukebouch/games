// The scores: the two at the top, everyone's, and how it ended.
import { mmss } from '../../../kit/format.ts';
import { placeOf, ranked } from '../../../kit/match/standings.ts';
import { ordinal, outcome, verdict, type Board, type End, type Score } from '../../../engine/screen/hud/scores.ts';
import { ALIVE, AWAY, type PlayerView, type View } from '../fight/messages.ts';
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
const lasted = (p: PlayerView) => -(p.place ?? 0);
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
  const { v, own, myId, name } = s;
  const won = v.won ?? [];
  // On their own it is won by lasting, however many they soaked. With sides, whoever soaked most comes first.
  const keys = v.teams ? [soaked, fewestOuts] : [lasted];
  const order = ranked(v.players, ...keys, soaked);
  const me = s.spectating || own.out === 'late' ? undefined : s.me;
  const you = outcome(won, me ? sideName(s, me) : null);
  const stillIn = (p: PlayerView) => !!(p.f & ALIVE);
  const robotsWon = !v.teams && won.length > 1 && v.players.some(stillIn);
  return {
    headline: robotsWon ? 'The robots win!' : verdict(won),
    color: winnerColor(s, order, won),
    tally: v.teams?.map((score, t) => ({ score, color: TEAM_COLORS[t] })) ?? null,
    you,
    ...(you === 'lost' && me?.place ? { how: `You came ${ordinal(me.place)}` } : {}),
    about: s.map ?? NAME,
    players: order.map(p => {
      const place = placeOf(order, p, ...keys);
      return {
        id: p.id,
        name: name(p.id),
        team: p.team,
        color: colorOf(p),
        place,
        stillIn: robotsWon && stillIn(p),
        step: Math.min(place, 3),
        points: `${p.splats} soaked`,
        me: p.id === myId,
        away: !!(p.f & AWAY),
      };
    }),
  };
}
const sideName = ({ v, name }: Looking, p: PlayerView) => (v.teams ? TEAM_NAMES[p.team] : name(p.id));
function winnerColor({ v, name }: Looking, order: PlayerView[], won: string[]) {
  if (won.length !== 1) return NOBODY;
  if (v.teams) return TEAM_COLORS[TEAM_NAMES.indexOf(won[0])] ?? NOBODY;
  return colorOf(order.find(p => name(p.id) === won[0]));
}
