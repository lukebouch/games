// What someone does with what they carry: trading, moving it round, wearing it and eating it.
import {
  BURGER,
  DISGUISE,
  ITEMS,
  PIECES,
  SHOPS,
  add,
  count,
  copyBag,
  has,
  item,
  readDeal,
  take,
  type ItemId,
  type Offer,
} from './items.ts';
import { NPCS } from './level.ts';
import { apart } from './physics.ts';
import { HEALTH, REACH } from './rules.ts';
import { dress, pieceOf, type Seat } from './seat.ts';

/** What someone is told: that it is done, or why it isn't. */
export type Answer = { ok: boolean; text: string };
const yes = (text: string): Answer => ({ ok: true, text });
const no = (text: string): Answer => ({ ok: false, text });
/** They may be a step further away here than on their own screen. */
const LEEWAY = 0.5;

/** Does what a `deal` in the controls asks for: see `readDeal`. */
export function deal(s: Seat, code: number, pay: number): Answer | null {
  const asked = readDeal(code);
  if (!asked || s.dead) return null;
  if ('swap' in asked) {
    const [a, b] = asked.swap;
    [s.inv[a], s.inv[b]] = [s.inv[b], s.inv[a]];
    return null;
  }
  if ('unequip' in asked) return takeOff(s, asked.unequip);
  const npc = NPCS[asked.shop];
  const offer = npc && SHOPS[npc.id].offers[asked.offer];
  if (!offer || apart(s, npc) > REACH + LEEWAY) return null;
  return trade(s, offer, pay);
}
function takeOff(s: Seat, bit: number): Answer | null {
  if (!(s.worn & bit)) return null;
  const [, id] = PIECES.find(([b]) => b === bit)!;
  if (add(s.inv, id, 1)) return no('No room in your inventory to take it off.');
  s.worn &= ~bit;
  return null;
}

const name = (what: ItemId | '$', n: number) => {
  if (what === '$') return `$${n}`;
  return `${n > 1 ? `${n} ` : ''}${ITEMS[item(what)].name.toLowerCase()}`;
};
function trade(s: Seat, { give: [give, giveN], get: [get, getN], all }: Offer, pay: number): Answer {
  const have = give === '$' ? s.money : count(s.inv, give);
  if (have < giveN) return no(`You need ${name(give, giveN)}.`);
  const times = all ? Math.floor(have / giveN) : 1;
  if (get !== '$' && ITEMS[item(get)].stack === 1 && owns(s, get)) return no(`You already have the ${name(get, 1)}.`);
  // Paying with an entire stack can make room for the purchase. Commit both changes together.
  const after = get === '$' ? s.inv : copyBag(s.inv);
  if (give !== '$') take(after, give, giveN * times);
  if (get !== '$' && add(after, get, getN * times)) return no('No room in your inventory.');
  s.inv = after;
  if (give === '$') s.money -= giveN * times;
  if (get === '$') {
    const earned = getN * times * pay;
    s.money += earned;
    return yes(`Sold ${name(give, giveN * times)} for $${earned}`);
  }
  if (give === '$') return yes(`Bought the ${name(get, 1)}!`);
  return yes(`Traded ${name(give, giveN * times)} for the ${name(get, 1)}!`);
}
const owns = (s: Seat, id: ItemId) => has(s.inv, id) || PIECES.some(([bit, piece]) => piece === id && s.worn & bit);

/** Right click: eats the burger in hand, or puts on the armor piece, swapping out one already worn there. */
export function wear(s: Seat): Answer | null {
  if (s.dead) return null;
  const slot = s.inv[s.k.slot];
  if (slot && slot[0] === item('burger')) return eat(s);
  const piece = pieceOf(slot);
  if (!piece) return null;
  const [bit, id] = piece;
  s.inv[s.k.slot] = s.worn & bit ? [item(id), 1] : null;
  s.worn |= bit;
  dress(s);
  return yes(`You put on the ${name(id, 1)}!`);
}
function eat(s: Seat): Answer {
  if (s.hp >= HEALTH) return no('You’re not hungry.');
  s.hp = Math.min(HEALTH, s.hp + BURGER);
  take(s.inv, 'burger', 1);
  return yes(`Yum! +${BURGER / 2} hearts`);
}
/** The disguise keeps the police off you. */
export const disguised = (s: Seat) => !!(s.worn & DISGUISE);
