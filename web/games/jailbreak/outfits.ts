// Who wears what.
import type { Look } from './figures.ts';
import { DISGUISE } from './items.ts';
import type { NpcId } from './level.ts';
import { HELM_COLOR, IRON, IRON_DARK } from './props.ts';

const SKIN = ['#e8b58f', '#8d5a3b', '#f0c29e', '#6e4630', '#c99470'];
const HAIR = ['#6b4a2f', '#2b2b2b', '#c9772f', '#9a9a9a', '#3d2a1e'];
/** `armor` is the aggressive pieces worn: chestplate, leggings and boots as bits 1, 2 and 4. */
export function inmateLook(n: number, armor = 0): Look {
  const skin = SKIN[n % SKIN.length];
  // The disguise: a flannel shirt, jeans and a cap, over whatever else is worn.
  if (armor & DISGUISE)
    return {
      skin,
      hair: HAIR[n % HAIR.length],
      cap: '#2f7a4a',
      shirt: '#b23a3a',
      sleeve: '#8e2f2f',
      pants: '#3a5a8a',
      shoes: '#5b3f26',
      belt: '#3a2a1a',
    };
  return {
    skin,
    hair: HAIR[n % HAIR.length],
    beard: n % 3 === 1 ? HAIR[n % HAIR.length] : undefined,
    scar: n % 4 === 2,
    shirt: armor & 1 ? IRON : '#f08a24',
    sleeve: armor & 1 ? IRON_DARK : '#e57f1c',
    pants: armor & 2 ? IRON_DARK : '#f08a24',
    shoes: armor & 4 ? IRON : '#1e1e1e',
    patch: armor & 1 ? '#b23a3a' : '#3a2a1a',
    belt: armor & 2 ? '#b23a3a' : undefined,
  };
}
/** Police in town: navy, with a gold badge. */
export function copLook(n: number): Look {
  return {
    skin: SKIN[n % SKIN.length],
    mustache: n % 2 ? '#3a2a20' : undefined,
    cap: '#14213d',
    shirt: '#1f3a6e',
    pants: '#14213d',
    shoes: '#111',
    badge: '#f2c230',
    belt: '#111',
  };
}
/** The people who run the shops. */
export const KEEPER_OUTFITS: Record<NpcId, Look> = {
  trader: {
    skin: '#e8b58f',
    hair: '#9a9a9a',
    mustache: '#9a9a9a',
    shirt: '#4f7a4a',
    pants: '#5b4636',
    shoes: '#2a1f1a',
    apron: '#e8dcc2',
  },
  clothes: { skin: '#f0c29e', hair: '#c9772f', shirt: '#6a4a8a', pants: '#2b2b2b', shoes: '#1d1d1d' },
  food: {
    skin: '#8d5a3b',
    hair: '#2b2b2b',
    shirt: '#fafafa',
    pants: '#3a3a3a',
    shoes: '#1d1d1d',
    apron: '#c8553d',
  },
  garage: {
    skin: '#e8b58f',
    hair: '#3d2a1e',
    beard: '#3d2a1e',
    shirt: '#3a5a8a',
    pants: '#3a5a8a',
    shoes: '#2a1f1a',
    patch: '#f2c230',
  },
  angry: {
    skin: '#e0907a',
    hair: '#2b2b2b',
    beard: '#2b2b2b',
    angry: true,
    shirt: '#8e2f2f',
    pants: '#3d2b28',
    shoes: '#1d1d1d',
    straps: '#2a1f1a',
  },
  kc1: cardSeller('#f0c29e', '#3fa7e0'),
  kc2: cardSeller('#8d5a3b', '#8ed04b'),
  kc3: cardSeller('#f0c29e', '#e2402b'),
};
/** A guard on the side, with a badge the color of the card he sells. */
function cardSeller(skin: string, card: string): Look {
  return {
    skin,
    mustache: '#6b4a2f',
    cap: '#2f4a6b',
    shirt: '#56626d',
    pants: '#47525c',
    shoes: '#1e1e1e',
    badge: card,
    belt: '#1e1e1e',
  };
}
export const WARDEN_SIZE = 1.55;
/** `bare` is once his helmet has come off. */
export function wardenLook(bare: boolean): Look {
  return {
    skin: '#f0c29e',
    ...(bare ? { hair: '#6b4a2f', beard: '#6b4a2f' } : { helmet: HELM_COLOR }),
    shirt: '#2c3e7a',
    pants: '#24315f',
    shoes: '#1a1a1a',
    pads: '#b8bec6',
    star: true,
    belt: '#1a1a1a',
  };
}
export function guardLook(n: number): Look {
  return {
    skin: SKIN[n % SKIN.length],
    mustache: n % 2 ? '#7a4a26' : undefined,
    beard: n % 5 === 3 ? '#2b2b2b' : undefined,
    cap: '#2f4a6b',
    shirt: '#56626d',
    pants: '#47525c',
    shoes: '#1e1e1e',
    badge: '#c8ccd2',
    belt: '#1e1e1e',
  };
}
