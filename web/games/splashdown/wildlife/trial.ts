// Somebody and some animals on the island, by themselves and not in a match, for the tests here to try them out with.
import { finish } from '../../../kit/steps.ts';
import assert from 'node:assert/strict';
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../fight/players.ts';
import * as G from '../fight/numbers.ts';
import type { Ring } from '../fight/ring.ts';
import type { Kind as Find } from '../gear.ts';
import { island } from '../island.ts';
import type { Host } from '../parts.ts';
import { Herds, type Animal } from './herds.ts';
import type { Name } from './kinds.ts';
import { can, cellAt, floorAt, landOf } from './land.ts';

export const seeded = (seed: number) => {
  let r = seed * 7919 + 1;
  return () => {
    r = (r + 0x6d2b79f5) | 0;
    let n = r;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
};
export const W = island();
export const L = landOf(W);
type Lying = { kind: Find; n: number; p: [number, number, number] };
/** Some animals with somebody to bother them. */
export function setup(only: readonly Name[], seed = 1) {
  const laid: Lying[] = [];
  const state = { ticks: 0 };
  const someone = (id: number, team = 0) =>
    ({
      id,
      alive: true,
      team,
      color: id,
      yaw: 0,
      pitch: 0,
      weapon: { gun: G.PISTOL, cool: 0 },
      body: { x: 300, y: 0, z: 270, vx: 0, vy: 0, vz: 0, ground: true, climb: false, crouch: false },
    }) as unknown as Player;
  const p = someone(1);
  const players = [p];
  const host = {
    world: W,
    players,
    teams: true,
    rnd: seeded(seed),
    get ticks() {
      return state.ticks;
    },
    played: 60,
    left: 300,
    lying: [],
    ring: {} as Ring,
    find: () => p,
    inside: () => true,
    wants: () => true,
    disarm: () => null,
    drown() {},
    lay(kind: Find, at: readonly [number, number, number], n = 0) {
      laid.push({ kind, n, p: [...at] });
      return laid.length;
    },
    *finds() {
      for (const f of [...laid])
        yield {
          ...f,
          take: () => {
            laid.splice(laid.indexOf(f), 1);
          },
        };
    },
    did() {},
  } as unknown as Host;
  const w = finish(Herds.settled(host, only));
  const go = (seconds: number, each?: () => void) => {
    for (let i = 0; i < seconds / TICK; i++) {
      state.ticks++;
      w.tick();
      each?.();
    }
  };
  const put = (x: number, z: number, who = p) => {
    Object.assign(who.body, { x, z, y: floorAt(L, x, z), vx: 0, vy: 0, vz: 0, ground: true });
  };
  /** Somewhere to stand `d` metres from an animal, that it could walk to. */
  const beside = (a: Animal, d: number) => {
    for (let i = 0; i < 32; i++) {
      // Try the eight compass directions first, then the gaps between them on a narrow ledge.
      const t = (i % 8) * (Math.PI / 4) + Math.floor(i / 8) * (Math.PI / 16);
      const x = a.at.x + Math.sin(t) * d;
      const z = a.at.z + Math.cos(t) * d;
      if (can(L, { ...a.k.needs, wide: 0 }, cellAt(L, x, z)) && Math.abs(floorAt(L, x, z) - a.at.y) < 1.2) {
        put(x, z);
        return true;
      }
    }
    return false;
  };
  const near = (a: Animal, d: number) => assert.ok(beside(a, d), 'nowhere to stand');
  return { w, p, host, laid, state, go, put, near, beside, someone, players };
}
