// What tests of whole matches share: a plain field, a match on it, and people to put somewhere and press buttons for.
import { FIRE, IDLE, pack, tidy, type Control } from '../protocol.ts';
import type { Settings } from '../rules.ts';
import { PaintballMatch, paintball, type Player } from '../match.ts';
import { newBody, newWeapon } from '../physics.ts';
import { Kit } from '../../../engine/kit.ts';
import type { World } from '../../../engine/world.ts';
import { testMatch, type TestMatch } from '../../../kit/testing/match.ts';

/** Numbers between 0 and 1 that are the same every time. */
export const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Open ground with the hill in the middle, or at `hill` along x, and eight spawns a side. `build` puts more on it. */
export function field(build: (k: Kit) => void = () => {}, hill = 0): World {
  const k = new Kit({ name: 't', w: 64, d: 56 });
  k.zone(hill, 0, 20, 6, 6);
  for (let i = 0; i < 8; i++) {
    k.spawn(0, -28, -14 + i * 4);
    k.spawn(1, 28, -14 + i * 4);
  }
  build(k);
  return k.done();
}

/** A match of `n` people there. */
export const matchOn = (w: World, n: number, settings: Partial<Settings>, rnd: () => number = () => 0.4) =>
  testMatch(
    { ...paintball, start: ctx => new PaintballMatch({ ...ctx, settings: ctx.settings as Settings }, w, rnd) },
    n,
    { map: 0, ...settings },
  );
type PaintballTest = TestMatch & { m: PaintballMatch };

/** Until the countdown is over. */
export function begin({ m, tick }: PaintballTest) {
  while (m.phase.is('ready')) tick();
}

/** Presses buttons for everyone who is here: `usual` ones, but for what is said of each by their id. */
export function pressing({ m, tick, input }: PaintballTest, usual: (p: Player) => Partial<Control> = () => ({})) {
  const seq = new Map<number, number>();
  return {
    go(controls: Record<number, Partial<Control>> = {}, ticks = 1) {
      for (let i = 0; i < ticks; i++) {
        for (const p of m.players) {
          if (p.away || p.id < 0) continue;
          const n = (seq.get(p.id) ?? 0) + 1;
          seq.set(p.id, n);
          input(p.id, { a: 'run', k: [pack(n, tidy({ ...IDLE, yaw: p.yaw, ...usual(p), ...controls[p.id] }))] });
        }
        tick();
      }
    },
    /** A new connection of theirs counts from the start again. */
    restart: (id: number) => seq.delete(id),
  };
}

/** Puts someone on their feet somewhere, without a shield. */
export function place(p: Player, x: number, z: number, y = 0) {
  p.body = newBody(x, y, z, p.team);
  p.body.ground = true;
  p.trail = [];
  p.shield = 0;
  return p;
}

/** People on a field, with nothing left to chance. */
export function setup(n: number, change: Partial<Settings> = {}, w = field(), skip = true) {
  const t = matchOn(w, n, { fill: 0, ...change }, seeded(5));
  const { m, people } = t;
  if (skip) begin(t);
  const { go, restart } = pressing(t);
  const put = (id: number, x: number, z: number, y = 0) => {
    const p = place(m.find(id)!, x, z, y);
    p.weapon = newWeapon();
    return p;
  };
  /** Once both are in, `a` splats `b`. */
  const splat = (a: number, b: number) => {
    for (const id of [b, a]) {
      for (let i = 0; i < 400 && !m.find(id)!.alive; i++) go();
    }
    put(a, 10, 0);
    put(b, 13, 0);
    go({ [a]: { b: FIRE, yaw: -Math.PI / 2 } });
    go({}, 12);
  };
  const join = (id: number) => {
    restart(id);
    t.join(id, id - 1);
  };
  const end = () => {
    t.tick(400);
    return m.result;
  };
  return { m, people, go, put, splat, leave: t.leave, join, remove: t.remove, end, input: t.input };
}
export const idsOf = (m: PaintballMatch, team: number) => m.players.filter(p => p.team === team).map(p => p.id);
