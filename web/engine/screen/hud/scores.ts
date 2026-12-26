// The scores: the two at the top, the table of everyone, and the podium at the end.
import { h, type ComponentChild } from '../../../kit/ui/parts.ts';
import { readableOn, whoParts, type Who } from './who.ts';

/** One side's score, by the side's name, or one player's. */
export type Score = { score: number; team: number; color: string; name?: string };

type Row = Who & {
  id: number;
  me: boolean;
  away: boolean;
  /** The sort of player a robot is. */
  style?: string;
  nums: (string | number)[];
};
export type Board = { heads: string[]; groups: { label: string; color?: string; rows: Row[] }[] };

/**
 * Someone at the end, best first. `points` says what they scored, in words, and `short` in a few letters, for a list
 * without room for words.
 */
export type Finisher = Who & {
  id: number;
  place: number;
  /** In place of a place, for robots nobody was left to beat. */
  stillIn?: boolean;
  /** Which block of the podium they stand on, 1 the tallest, if not simply by their order. */
  step?: number;
  points: string;
  short?: string | number;
  me: boolean;
  away: boolean;
  /** Which of the game's looks they have, if there are several. */
  outfit?: number;
};
export type End = {
  headline: string;
  /** How it went for whoever is looking, unless they only watched. */
  you: 'won' | 'tied' | 'lost' | null;
  /** The same in words, if there is more to say. */
  how?: string;
  /** The winner's colour, which fills the screen. */
  color: string;
  /** Each side's score and colour, where there are sides. */
  tally: { score: number; color: string }[] | null;
  about: string;
  players: Finisher[];
};

export const verdict = (won: string[]) => {
  if (!won.length) return 'Nobody is left.';
  return won.length === 1 ? `${won[0]} wins!` : 'It’s a tie!';
};
/** How it went for someone who won if `mine` did, or null for someone who only watched. */
export const outcome = (won: string[], mine: string | null): End['you'] => {
  if (mine === null) return null;
  if (!won.includes(mine)) return 'lost';
  return won.length > 1 ? 'tied' : 'won';
};
const ENDINGS = ['th', 'st', 'nd', 'rd'];
export const ordinal = (n: number) => {
  const teens = n % 100 >= 11 && n % 100 <= 13;
  return n + (teens ? 'th' : (ENDINGS[n % 10] ?? 'th'));
};
const placeInWords = (p: Finisher) => (p.stillIn ? 'Still in' : ordinal(p.place));
const classes = (p: { me: boolean; away: boolean }) => `${p.me ? 'me ' : ''}${p.away ? 'away' : ''}`;

/** `cls` starts the names of a game's classes, and `portrait` draws someone as they stand on the podium. */
export function scoreParts(cls: string, portrait: (e: HTMLCanvasElement | null, p: Finisher) => void) {
  const { Badge } = whoParts(cls);

  const ScoreAt = ({ at, side: s }: { at: string; side: Score | null }) =>
    s &&
    h(
      'span',
      {
        class: at,
        style: { background: s.color, color: s.team < 0 ? readableOn(s.color) : undefined },
        'aria-label': s.name,
      },
      h(Badge, { team: s.team }),
      s.team < 0 ? s.score : h('em', null, s.score),
    );

  /** Both sides in one table, so that their columns line up. */
  const Table = ({ groups, heads }: Board) =>
    h(
      'table',
      null,
      groups.map((g, i) =>
        h(
          'tbody',
          { key: i },
          h(
            'tr',
            { class: 'head', style: { background: g.color } },
            h('th', null, g.label),
            heads.map(s => h('td', null, s)),
          ),
          g.rows.map(p =>
            h(
              'tr',
              { key: p.id, class: classes(p) },
              h(
                'th',
                null,
                p.team >= 0 ? h(Badge, { team: p.team }) : h('i', { class: 'dot', style: { background: p.color } }),
                p.name,
                p.style && h('small', null, p.style),
              ),
              p.nums.map(n => h('td', null, n)),
            ),
          ),
        ),
      ),
    );

  const Step = ({ p, rank }: { p: Finisher; rank: number }) =>
    h(
      'div',
      { class: `step s${p.step ?? rank}${p.me ? ' me' : ''}${p.away ? ' away' : ''}` },
      h('canvas', {
        width: 160,
        height: 200,
        'aria-hidden': 'true',
        ref: (e: HTMLCanvasElement | null) => portrait(e, p),
      }),
      h(
        'div',
        { style: { background: p.color, color: readableOn(p.color) } },
        h('b', { class: p.stillIn ? 'in' : '' }, placeInWords(p)),
        h('span', null, h(Badge, { team: p.team }), p.name),
        h('small', null, p.points),
      ),
    );

  /**
   * The end of the match, over the whole screen: who won, the best three on a podium, and everyone else after them, with
   * `more` between.
   */
  const EndOf = ({ m, more }: { m: End; more?: ComponentChild }) => {
    const [first, second, third] = m.players;
    const rest = m.players.slice(3);
    return h(
      'section',
      { style: { '--w': m.color }, 'aria-label': 'Final scores' },
      h(
        'header',
        null,
        m.you && h('p', { class: `you ${m.you}` }, m.how ?? `You ${m.you}`),
        h('h2', null, m.headline),
        m.tally &&
          h(
            'p',
            { class: 'tally' },
            m.tally.map((t, i) => h('b', { key: i, style: { color: t.color } }, t.score)),
          ),
        h('p', { class: 'about' }, m.about),
      ),
      h(
        'div',
        { class: 'steps' },
        second && h(Step, { p: second, rank: 2 }),
        first && h(Step, { p: first, rank: 1 }),
        third && h(Step, { p: third, rank: 3 }),
      ),
      more,
      rest.length > 0 &&
        h(
          'ol',
          null,
          rest.map(p =>
            h(
              'li',
              { key: p.id, class: classes(p), style: { '--c': p.color } },
              h('i', null, p.short === undefined ? placeInWords(p) : p.place),
              h(Badge, { team: p.team }),
              p.name,
              h('b', null, p.short ?? p.points),
            ),
          ),
        ),
    );
  };
  return { ScoreAt, Table, EndOf };
}
