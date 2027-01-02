// Turns the views a room sends into what the game's own copy of the match (play/code/mirror.js) is fed. It was made for
// a server that says what changed, by rows of [id, field, value, field, value…], and here is given every value each time.
import type { Own, Row, View } from './rules.ts';

type Pairs = (string | number | boolean | null)[];
const pairs = (id: number | string, row: Row): Pairs => [id, ...row.flatMap((v, i) => [i, v])];
/** Shots and souls are numbered by the rules, and only named by text as they travel. */
const numbered = (rows: Record<string, Row>) => Object.entries(rows).map(([id, r]) => pairs(+id, r));
const won = (v: View) => v.won && [...v.won, null, null];

/** What the copy is made from. */
export const opening = (v: View, own: Own, watching: boolean) => ({
  map: v.map,
  kinds: v.kinds,
  phase: v.phase === 'opening' ? 'intro' : 'play',
  me: watching ? -1 : own.seat,
  tick: v.tick,
  roster: v.fighters.map((_, seat) => ({ name: '', team: seat < 6 ? 0 : 1, role: ROLES[seat % 6], human: false })),
  p: v.fighters.map((r, seat) => pairs(seat, r)),
  s: numbered(v.shots),
  q: numbered(v.souls),
  o: v.held,
  c: v.carts,
  end: won(v),
  next: null,
  wait: null,
  own: watching ? null : own.self,
});
const ROLES = ['wizard', 'wizard', 'wizard', 'warrior', 'hunter', 'assassin'];

/** Each later view, which also says what is no longer there. */
export function feed() {
  let was: View | null = null;
  const gone = (now: Record<string, Row>, before: Record<string, Row> = {}) =>
    Object.keys(before)
      .filter(id => !(id in now))
      .map(Number);
  return {
    /** Takes the first, or one after a gap, as what there is now. */
    from(v: View) {
      was = v;
    },
    next(v: View, own: Own, watching: boolean) {
      const m = {
        n: v.tick,
        p: v.fighters.map((r, seat) => pairs(seat, r)),
        s: numbered(v.shots),
        g: gone(v.shots, was?.shots),
        q: numbered(v.souls),
        h: gone(v.souls, was?.souls),
        o: v.held,
        c: v.carts,
        e: v.events,
        ...(v.won && { w: won(v) }),
        ...(!watching && own.self && { a: own.ack, b: own.queued, y: own.self }),
      };
      was = v;
      return m;
    },
  };
}
