import * as P from './physics.ts';
import type * as G from './rules.ts';
import type * as T from './track.ts';
import { TICK } from '../../shared/protocol.ts';
import { angle } from '../../kit/math.ts';
import { Ahead } from '../../kit/net/ahead.ts';

export type Ran = P.Car & { k: P.Control };
/** `track` says which road it is at the moment. */
export const predict = (me: number, track: () => T.Track) => new Ahead({
  step(cars: Ran[], mine: P.Control, t) {
    const by = new Map(cars.map(c => [c.id, c.k]));
    return P.step(track(), cars, id => (id === me ? mine : by.get(id) ?? P.IDLE), t, TICK);
  },
  smooth: { axes: ['x', 'y', 'z', 'h'], angles: ['h'], angle: (off, was, now) => off + angle(was - now), jump: 7, rate: 11 },
});
/** One tick of our own controls. Nobody without a seat is ever answered, so theirs are neither sent nor kept. */
export function drive(ahead: ReturnType<typeof predict>, me: number, m: G.View, k: P.Control, send: (k: P.Control & { seq: number }) => void): P.Hit[] {
  const seated = m.racers.some(r => r.id === me), sent = ahead.send(k, seated);
  if (seated) send(sent);
  return m.phase === 'race' ? ahead.run(sent) : [];
}
