// What a match lets the parts of the island do (parts.ts Host).
import { TICK } from '../../shared/protocol.ts';
import { inRing } from './fight/ring.ts';
import type { Splashdown } from './match.ts';
import type { Host } from './parts.ts';

export const hostOf = (m: Splashdown): Host => ({
  world: m.land,
  teams: m.teams,
  ring: m.ring,
  rnd: m.rnd,
  find: id => m.find(id),
  get players() {
    return m.players;
  },
  get ticks() {
    return m.ticks;
  },
  get played() {
    return m.phase.is('play') ? m.phase.t * TICK : 0;
  },
  get left() {
    return m.phase.left * TICK;
  },
  get lying() {
    return m.finds.dropped;
  },
  get over() {
    return m.phase.is('over');
  },
  get sight() {
    return m.sight;
  },
  get guide() {
    return m.crew?.guide ?? null;
  },
  inside: (x, z, seconds) => inRing(m.ring, m.phase.left * TICK - seconds, x, z),
  lay: (kind, at, n) => m.finds.lay(kind, at, n),
  wants: (p, { kind, n }) => m.finds.wants(p, { kind, n: n ?? m.finds.loaded(kind) }),
  disarm: p => m.finds.disarm(p),
  wash: (wet, rough) => {
    m.barrage.wash(wet, rough);
    for (const q of m.having('soaked')) q.soaked(rough);
  },
  surge: top => {
    m.world.surge = m.land.surge = top;
  },
  nature: to => {
    Object.assign(m.world, to);
    Object.assign(m.land, to);
  },
  drown: p => m.lose(p, 'sea'),
  giveUp: p => m.falls.sink(p, true),
  helpUp: (p, by) => m.falls.helpUp(p, by),
  fights: p => !!m.crew?.about(p)?.foe,
  hid: (p, from, o) => m.hides(o, p) || m.veils(from.x, from.y, from.z, o.body.x, o.body.y + 1.2, o.body.z),
  finds: () => m.finds.lying(),
  sweep: covered =>
    [...m.finds.lying()]
      .filter(f => covered(...f.p))
      .map(f => {
        f.take();
        return { kind: f.kind, n: f.n, p: f.p };
      }),
  reached: p => [
    ...m.having('reach').flatMap(q => q.reach(p) ?? []),
    ...[...m.finds.takes(p, true)].map(({ p: [x, y, z] }) => ({ x, y, z })),
  ],
  loud: (p, far) => {
    m.crew?.hear(p, far);
  },
  did: (p, what, which) => {
    m.diary.did(p, what, which);
    for (const q of m.having('did')) q.did(p, what, which);
  },
  squirt: (by, x, y, z, yaw, pitch, gun) => m.barrage.squirt(by, { x, y, z }, { yaw, pitch }, gun),
});
