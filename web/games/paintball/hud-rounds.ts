// What is said of Attack & Defend's rounds: who attacks what, and how the last one went.
import { h } from '../../kit/ui/parts.ts';
import { whoParts } from '../../engine/screen/hud/who.ts';
import { defenseAt } from './maps/defense.ts';
import { MAP_NAMES, TEAM_COLORS, TEAM_NAMES } from './rules.ts';
import { mmss } from '../../kit/format.ts';
import type { Attempt, PlayerView, Round, View } from './protocol.ts';

type Result = NonNullable<Round['result']>;
const { Badge } = whoParts('pb');

/** What the place that is attacked is called on this map. */
export const siteOf = (map: number) => defenseAt(MAP_NAMES[map])?.site ?? 'point';
/** Whether the side of `me` defends the point and the other is capturing it. */
export const isLosing = ({ phase, round }: View, me: PlayerView | undefined) =>
  phase === 'play' && !!round?.capture && !!me && me.team !== round.attack;
/** What there is to do in it, for `team` or, if there is none, for whoever watches. */
export const orderFor = (attack: number, team: number | undefined, site: string) =>
  team === undefined
    ? `${TEAM_NAMES[attack]} attacks the ${site}`
    : `${team === attack ? 'Attack' : 'Defend'} the ${site}`;
export const reasonFor = ({ captured, held }: Result, site: string) => {
  if (captured) return `The ${site} was captured in ${mmss(captured)}`;
  return held ? `Time ran out · held for ${tenths(held)} s at most` : 'Time ran out';
};
const tenths = (seconds: number) => seconds.toFixed(1);
/** What it takes to win the set, for whoever attacks second in it and whoever defends. */
export const beatFor = ({ captured, held }: Attempt, site: string) => ({
  attack: captured
    ? `Capture the ${site} faster than ${mmss(captured)}`
    : `Capture the ${site}${held ? `, or hold it longer than ${tenths(held)} s` : ''}`,
  defend: captured ? `Hold out for ${mmss(captured)}` : 'Keep them off until time runs out',
});
/** Who took what the round was for: the set, once both sides have attacked. */
export const wonWhat = ({ winner, set }: Result) => {
  if (set === undefined) return `${TEAM_NAMES[winner]} wins the round`;
  return set < 0 ? 'Nobody wins the set' : `${TEAM_NAMES[set]} wins the set`;
};
export const setOf = (round: number) => Math.ceil(round / 2);

export type Recap = { number: number; result: Result; scores: [number, number]; next: string; site: string };
/** Shown between one and the next, while sides are switched. */
export const Recap = ({ number, result, scores, next, site }: Recap) =>
  h(
    'section',
    { style: { '--winner': TEAM_COLORS[result.set ?? result.winner] ?? '#fff' } },
    h('small', null, `Set ${setOf(number)} · Round ${number} complete`),
    h('h2', null, wonWhat(result)),
    h('p', null, reasonFor(result, site)),
    h(
      'div',
      { class: 'tally' },
      scores.map((score, team) =>
        h(
          'span',
          { key: team, style: { background: TEAM_COLORS[team] } },
          h(Badge, { team }),
          TEAM_NAMES[team],
          h('b', null, score),
        ),
      ),
    ),
    h('footer', null, h('small', null, `Round ${number + 1} · Switch sides`), next),
  );
/** After the first round of a set, that is also what there is to beat. */
function nextFor(round: Round, result: Result, team: number | undefined, site: string) {
  const attack = 1 - round.attack;
  if (result.set !== undefined || team === undefined) return orderFor(attack, team, site);
  return beatFor(result, site)[team === attack ? 'attack' : 'defend'];
}
export function recapOf(v: View, team: number | undefined): Recap | null {
  const { round, teams } = v;
  if (v.phase !== 'switch' || !round?.result || !teams) return null;
  const site = siteOf(v.map);
  return {
    number: round.number,
    result: round.result,
    scores: teams,
    site,
    next: nextFor(round, round.result, team, site),
  };
}
