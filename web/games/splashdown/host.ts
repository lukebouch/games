// What a match lets the parts of the island do (parts.ts Host).
import { TICK } from '../../shared/protocol.ts';
import { Phases } from '../../kit/match/phase.ts';
import { COUNTDOWN, ticks } from './fight/numbers.ts';
import { inRing } from './fight/ring.ts';
import type { Splashdown } from './match.ts';
import type { Host } from './parts.ts';
import type { Phase } from './fight/messages.ts';

/** How every match begins. */
export const countdown = () => new Phases<Phase>('ready', ticks(COUNTDOWN));
/**
 * What stands in for a match until there is one, as it is before its first tick. Whatever asks it who is playing, or
 * anything else that is only settled at the start, would get a wrong answer, so it gets none: it throws.
 */
export const nobodyYet = (): Splashdown =>
  new Proxy({ ticks: 0, phase: countdown() } as Partial<Splashdown> as Splashdown, {
    get(it, key) {
      if (Object.hasOwn(it, key)) return Reflect.get(it, key);
      throw new Error(`Asked for ${String(key)} before there was a match`);
    },
    set(_, key) {
      throw new Error(`Set ${String(key)} before there was a match`);
    },
  });
/** `match` gives the one going on there, which may come only once everything is laid out (ready.ts). */
export const hostOf = (
  match: () => Splashdown,
  { world, land, teams, ring, rnd }: Pick<Splashdown, 'world' | 'land' | 'teams' | 'ring' | 'rnd'>,
): Host => ({
  world: land,
  teams,
  ring,
  rnd,
  find: id => match().find(id),
  get players() {
    return match().players;
  },
  get ticks() {
    return match().ticks;
  },
  get played() {
    return match().phase.is('play') ? match().phase.t * TICK : 0;
  },
  get left() {
    return match().phase.left * TICK;
  },
  get lying() {
    return match().finds.dropped;
  },
  get over() {
    return match().phase.is('over');
  },
  get sight() {
    return match().sight;
  },
  get guide() {
    return match().crew?.guide ?? null;
  },
  inside: (x, z, seconds) => inRing(ring, match().phase.left * TICK - seconds, x, z),
  lay: (kind, at, n) => match().finds.lay(kind, at, n),
  wants: (p, { kind, n }) => match().finds.wants(p, { kind, n: n ?? match().finds.loaded(kind) }),
  disarm: p => match().finds.disarm(p),
  wash: (wet, rough) => {
    match().barrage.wash(wet, rough);
    for (const q of match().having('soaked')) q.soaked(rough);
  },
  surge: top => {
    world.surge = land.surge = top;
  },
  nature: to => {
    Object.assign(world, to);
    Object.assign(land, to);
  },
  drown: p => match().lose(p, 'sea'),
  giveUp: p => match().falls.sink(p, true),
  helpUp: (p, by) => match().falls.helpUp(p, by),
  fights: p => !!match().crew?.about(p)?.foe,
  hid: (p, from, o) => match().hides(o, p) || match().veils(from.x, from.y, from.z, o.body.x, o.body.y + 1.2, o.body.z),
  finds: () => match().finds.lying(),
  sweep: covered =>
    [...match().finds.lying()]
      .filter(f => covered(...f.p))
      .map(f => {
        f.take();
        return { kind: f.kind, n: f.n, p: f.p };
      }),
  reached: p => [
    ...match()
      .having('reach')
      .flatMap(q => q.reach(p) ?? []),
    ...[...match().finds.takes(p, true)].map(({ p: [x, y, z] }) => ({ x, y, z })),
  ],
  loud: (p, far) => {
    match().crew?.hear(p, far);
  },
  did: (p, what, which) => {
    match().diary.did(p, what, which);
    for (const q of match().having('did')) q.did(p, what, which);
  },
  squirt: (by, x, y, z, yaw, pitch, gun) => match().barrage.squirt(by, { x, y, z }, { yaw, pitch }, gun),
});
