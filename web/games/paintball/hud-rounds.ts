// What is said of Attack & Defend's rounds: who attacks what, and how the last one went.
import { h } from '../../kit/ui/parts.ts';
import { whoParts } from '../../engine/screen/hud/who.ts';
import { defenseAt } from './maps/defense.ts';
import { MAP_NAMES, TEAM_COLORS, TEAM_NAMES } from './rules.ts';
import type { View } from './protocol.ts';

type Round = NonNullable<View['round']>;
type Result = NonNullable<Round['result']>;
const { Badge } = whoParts('pb');

/** What the place that is attacked is called on this map. */
export const siteOf = (map: number) => defenseAt(MAP_NAMES[map])?.site ?? 'point';
/** What there is to do in it, for `team` or, if there is none, for whoever watches. */
export const orderFor = (attack: number, team: number | undefined, site: string) =>
  team === undefined
    ? `${TEAM_NAMES[attack]} attacks the ${site}`
    : `${team === attack ? 'Attack' : 'Defend'} the ${site}`;
export const reasonFor = ({ reason }: Result, site: string) =>
  reason === 'time' ? 'Time ran out' : `The ${site} was captured`;

export type Recap = { number: number; result: Result; scores: [number, number]; next: string; site: string };
/** Shown between one and the next, while sides are switched. */
export const Recap = ({ number, result, scores, next, site }: Recap) =>
  h(
    'section',
    { style: { '--winner': TEAM_COLORS[result.winner] } },
    h('small', null, `Round ${number} complete`),
    h('h2', null, `${TEAM_NAMES[result.winner]} wins`),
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
export function recapOf(v: View, team: number | undefined): Recap | null {
  const { round, teams } = v;
  if (v.phase !== 'switch' || !round?.result || !teams) return null;
  const site = siteOf(v.map);
  return {
    number: round.number,
    result: round.result,
    scores: teams,
    site,
    next: orderFor(1 - round.attack, team, site),
  };
}
