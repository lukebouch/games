// The server's side of the wardrobe: the hats on their stands and on the ground, who has put on which, and what people
// asked to come in. It is all for looks: nothing here changes how anyone moves, is hit or is seen.
import { isRobot } from '../../../kit/robots.ts';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import type { Player } from '../fight/players.ts';
import { cast, sees } from '../../../engine/world.ts';
import type { Host, Part } from '../parts.ts';
import type { Jumper } from '../jumper.ts';
import { LAID, REACH, lookOf } from './deal.ts';
import { HAT_ROOM, setOut, type Taken } from './homes.ts';

/**
 * How far away from a hat they put on they have to go before they can have it back, in metres, and the most lying on
 * the ground at once.
 */
const AWAY = 2.2;
const STREWN = 40;
export type Told = {
  /** What everyone starts in follows from this and their id. See deal.ts. */ outfits: number;
  /** Where the stands are, x, y and z each, and which hat is on each now. */ stands: number[];
  racks: number[];
  /** Hats on the ground, LAID numbers each. */ strewn: number[];
  /** Whoever has another hat or canopy than they were dealt: their id and which, one after another. */ hats: number[];
  cloths: number[];
};
/**
 * What someone asked for: a hat and a canopy, by their places in HATS and CLOTHS, or -1 for whatever they are dealt.
 */
type Wish = { hat: number; canopy: number };
export type Wardrobe = Part & { readonly sites: readonly Taken[]; wish(p: Player, w: Wish): void };

export function* wardrobe(h: Host, occupied: readonly Taken[] = []): Generator<void, Wardrobe> {
  const outfits = Math.floor(h.rnd() * 0x7fffffff);
  const out = yield* setOut(h.world, h.rnd, occupied);
  const stands = out.flatMap(o => o.p.map(K.mm));
  const hats = new Map<number, number>();
  const cloths = new Map<number, number>();
  let racks = out.map(o => o.hat);
  let strewn: number[] = [];
  /**
   * Where each person last put on a hat, until they have been away from it, so that they don't swap back and forth on
   * the spot.
   */
  const from = new Map<number, readonly [number, number, number]>();
  const dealt = new Map<number, number>();
  /** The hat each last asked for. */
  const asked = new Map<number, number>();
  const own = (id: number) => {
    let hat = dealt.get(id);
    if (hat === undefined) dealt.set(id, (hat = lookOf(outfits, id).hat));
    return hat;
  };
  const wears = (id: number) => hats.get(id) ?? own(id);
  const flat = (m: Map<number, number>) => [...m].flat();
  return {
    sites: out.map(({ p: [x, , z] }) => ({ x, z, room: HAT_ROOM })),
    /** Whoever walks up to a hat puts it on, and leaves the one they had there. Robots keep to their own. */
    tick() {
      if (h.ticks % 6) return;
      for (const p of h.players) {
        const b = p.body as Jumper;
        if (!p.alive || isRobot(p.id) || !b.ground || b.aboard) continue;
        const near = (l: readonly number[], i: number, far: number) =>
          Math.abs(l[i + 1] - b.y) < 1.3 && Math.hypot(l[i] - b.x, l[i + 2] - b.z) < far;
        const last = from.get(p.id);
        if (last) {
          if (near(last, 0, AWAY)) continue;
          from.delete(p.id);
        }
        const had = wears(p.id);
        const i = racks.findIndex((hat, i) => hat !== had && near(stands, i * 3, REACH));
        if (i >= 0) {
          hats.set(p.id, racks[i]);
          racks = racks.with(i, had);
          from.set(p.id, [stands[i * 3], stands[i * 3 + 1], stands[i * 3 + 2]]);
          continue;
        }
        for (let j = 0; j < strewn.length; j += LAID) {
          if (strewn[j + 1] !== had && near(strewn, j + 2, REACH)) {
            hats.set(p.id, strewn[j + 1]);
            from.set(p.id, [strewn[j + 2], strewn[j + 3], strewn[j + 4]]);
            strewn = strewn.with(j, 0).with(j + 1, had);
            break;
          }
        }
      }
    },
    /** Their hat falls off, and lies a little behind them for anyone to have. */
    out(p) {
      const b = p.body;
      const w = h.world;
      const hat = wears(p.id);
      if ((b as Jumper).aboard || (b as Jumper).air || p.fate === 'away') return;
      for (const turn of [0, 0.8, -0.8, 1.6, -1.6, Math.PI]) {
        for (const far of [1.9, 1.2]) {
          const x = b.x + Math.sin(p.yaw + turn) * far;
          const z = b.z + Math.cos(p.yaw + turn) * far;
          const down = cast(w, x, b.y + 1, z, 0, -1, 0, 5);
          if (!down || !P.fits(w, x, down.y + 0.05, z) || !sees(w, b.x, b.y + 1, b.z, x, b.y + 1, z)) continue;
          strewn = [...strewn, p.id, hat, K.mm(x), K.mm(down.y), K.mm(z)].slice(-STREWN * LAID);
          return;
        }
      }
    },
    /** They have their own hat back on, unless somebody has had it. */
    up(p) {
      strewn = strewn.filter((_, i) => strewn[i - (i % LAID)] !== p.id);
    },
    /**
     * Both are asked for together, and again whenever they come back, so a hat they found stays on until they ask for
     * another than last time.
     */
    wish(p, { hat, canopy }) {
      if (hat !== (asked.get(p.id) ?? -1)) {
        asked.set(p.id, hat);
        if (hat < 0 || hat === own(p.id)) hats.delete(p.id);
        else hats.set(p.id, hat);
      }
      if (canopy < 0) cloths.delete(p.id);
      else cloths.set(p.id, canopy);
    },
    view: () => ({ outfits, stands, racks, strewn, hats: flat(hats), cloths: flat(cloths) }),
  };
}
