// The bar of what they carry, with their light, and how far they are from their next rank.
import { h } from '../../kit/ui/parts.ts';
import { GRENADE, ITEMS, RANK_POINTS, REWARD_POINTS, SENTRY, THERMAL, slotOf, type Gun, type Item } from './rules.ts';

/** `n` is how many there are, for what runs out. */
type Slot = { item: Item; key: number; name: string; n: number | null; on: boolean };
/** Their match rank, and the match points they have toward the one after. */
type Rank = { n: number; points: number };
/** `light` is whether theirs is on, or null by day. */
export type Bar = {
  /** Whether their bucket is full, and what throws it. */
  bucket: { brush: boolean; full: boolean; key: string };
  slots: Slot[];
  light: boolean | null;
  rank: Rank | null;
};

/** `use` is told which item, or the light, was tapped. */
export const drawBar = (use: (i: Item | 'light') => void) => (m: Bar) => [
  m.slots.map((s, i) =>
    h(
      'div',
      { key: i, class: `${s.on ? 'on ' : ''}${s.n === 0 ? 'none' : ''}`, onPointerDown: () => use(s.item) },
      h('kbd', null, s.key),
      s.name,
      s.n ? h('b', null, `×${s.n}`) : null,
    ),
  ),
  h(
    'div',
    { key: 'bucket', class: `bucket${m.bucket.full ? '' : ' none'}` },
    h('kbd', null, m.bucket.key),
    m.bucket.brush ? 'Brush' : 'Bucket',
  ),
  m.light !== null &&
    h(
      'div',
      { key: 'light', class: m.light ? 'on' : '', onPointerDown: () => use('light') },
      h('kbd', null, 'T'),
      m.light ? 'Light on' : 'Light off',
    ),
  m.rank && h(Progress, { key: 'rank', ...m.rank }),
];

/** The gun they have, and everything that isn't one, the binoculars only by night. */
export function slotsOf(kit: { grenades: number; sentries: number }, gun: Gun, inHand: Item, night: boolean): Slot[] {
  const count = (i: Item) => {
    if (i === GRENADE) return kit.grenades;
    return i === SENTRY ? kit.sentries : null;
  };
  return ITEMS.map((name, n): Slot => {
    const item = n as Item;
    return { item, name, n: count(item), on: item === inHand, key: slotOf(item) };
  }).filter(({ item }) => (item === THERMAL ? night : item >= GRENADE || item === gun));
}

const icon = (d: string) => h('svg', { viewBox: '0 0 10 10' }, h('path', { d }));
const GRENADE_ICON = 'M4 0h4v1H6v1h1v1h1v1h1v4H8v1H7v1H3V9H2V8H1V4h1V3h1V2h1z';
const SENTRY_ICON = 'M0 2h5V1h4v4H7v1l3 4H8L6 7l-2 3H2l3-4V4H0z';
/**
 * The stretch from their rank to the next: a small mark for each grenade on the way, and the next rank and its sentry
 * at the end.
 */
const Progress = ({ n, points }: Rank) => {
  const grenades = RANK_POINTS / REWARD_POINTS - 1;
  const passed = Math.floor(points / REWARD_POINTS);
  const left = (passed + 1) * REWARD_POINTS - points;
  const next = passed < grenades ? 'A grenade' : `Rank ${n + 1} and a sentry`;
  return h(
    'p',
    {
      class: 'rank',
      role: 'progressbar',
      'aria-label': `Rank ${n}`,
      'aria-valuemin': 0,
      'aria-valuemax': RANK_POINTS,
      'aria-valuenow': points,
      'aria-valuetext': `${points} of ${RANK_POINTS} points. ${next} in ${left} more`,
    },
    `Rank ${n}`,
    h(
      'span',
      { class: 'track', style: { '--n': (points / RANK_POINTS).toFixed(3) } },
      Array.from({ length: grenades }, (_, i) =>
        h(
          'i',
          { key: i, class: i < passed ? 'got' : '', style: { '--at': (i + 1) / (grenades + 1) } },
          icon(GRENADE_ICON),
        ),
      ),
    ),
    h('span', { class: 'end' }, icon(SENTRY_ICON), `Rank ${n + 1}`),
  );
};
