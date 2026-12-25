// What each kind of small animal has to say, and when: glad of somebody, by itself where it waits, along with its
// person, soaked, or about to do something.
import type { Sound } from '../../../engine/sounds.ts';
import {
  BEG,
  CRAB,
  DIG,
  DOG,
  DUCK,
  FOX,
  GREET,
  KID,
  LOOK,
  PARROT,
  PIGLET,
  RACCOON,
  ROLL,
  SLEEP,
  SNIFF,
} from './kinds.ts';
import { GROUND, MOPES, ROOTS, SHAKES } from './pal.ts';
import type { One } from './seen.ts';
import * as sounds from './sounds.ts';
import { BUTT, GLAD, POINT, STAY, WAIT } from './told.ts';

/** Has it say something, `loud` so, for `talks` seconds with its mouth open. */
export type Say = (o: One, sound: Sound, loud: number, talks?: number) => void;
type Voice = (say: Say, o: One) => void;
/** What each kind has to say, by number (kinds.ts). */
type ByKind = Readonly<Record<number, Voice>>;

const upTo = (n: number) => 1 + Math.floor(Math.random() * n);

/** Glad of somebody. */
const CHEERS: ByKind = {
  [DOG]: (say, o) => say(o, sounds.woof(2, 1.12), 0.9),
  [DUCK](say, o) {
    say(o, sounds.quack, 0.8);
    say(o, sounds.peeps(6), 0.9);
  },
  [PARROT]: (say, o) => say(o, sounds.squawk, 0.7),
  [FOX]: (say, o) => say(o, sounds.yelp, 0.7),
  [RACCOON]: (say, o) => say(o, sounds.chitter, 0.8),
  [PIGLET]: (say, o) => say(o, sounds.oink(3), 0.8),
  [KID](say, o) {
    say(o, sounds.maa, 0.8);
    say(o, sounds.tinkle, 0.8);
  },
  [CRAB]: (say, o) => say(o, sounds.clack, 0.9),
};
/** How loud that has to be to carry. */
const FAR = 1.5;
/** What each says to itself where it waits, to be heard from a good way off. */
const CALLS: ByKind = {
  [DOG]: (say, o) => say(o, sounds.woof(upTo(3)), FAR),
  [DUCK]: (say, o) => say(o, Math.random() < 0.5 ? sounds.quack : sounds.peeps(5), FAR * 0.8),
  [PARROT]: (say, o) => say(o, Math.random() < 0.5 ? sounds.says(upTo(3)) : sounds.squawk, FAR),
  [FOX]: (say, o) => say(o, sounds.yelp, FAR * 0.8),
  [RACCOON](say, o) {
    say(o, sounds.rattle, FAR);
    if (Math.random() < 0.4) say(o, sounds.chitter, FAR * 0.6);
  },
  [PIGLET]: (say, o) => say(o, Math.random() < 0.5 ? sounds.wheee : sounds.oink(3), FAR),
  [KID]: (say, o) => say(o, sounds.maa, FAR),
  [CRAB]: (say, o) => say(o, Math.random() < 0.6 ? sounds.chink : sounds.clack, FAR),
};
export const calls: Voice = (say, o) => CALLS[o.kind](say, o);
/** What each sings along with an instrument, and says of being soaked. */
const SONGS: Readonly<Record<number, Sound>> = {
  [DOG]: sounds.howl,
  [KID]: sounds.maa,
  [PIGLET]: sounds.wheee,
  [FOX]: sounds.yelp,
  [PARROT]: sounds.says(3),
  [RACCOON]: sounds.chitter,
  [CRAB]: sounds.chitter,
};
const YELPS: Readonly<Record<number, Sound>> = {
  [DOG]: sounds.woof(1, 1.3),
  [DUCK]: sounds.quack,
  [PARROT]: sounds.squawk,
  [FOX]: sounds.yelp,
  [RACCOON]: sounds.yelp,
  [PIGLET]: sounds.wheee,
  [KID]: sounds.maa,
  [CRAB]: sounds.clack,
};
export const complains: Voice = (say, o) => say(o, YELPS[o.kind], 0.8);

/** Along with somebody, and only now and then. */
export function chats(say: Say, o: One) {
  if (o.kind === DUCK) {
    fussesOver(say, o);
    return;
  }
  const { doing } = o.pal;
  o.chat = 7 + Math.random() * 11;
  if (doing === SLEEP) return;
  if (o.sings) {
    say(o, SONGS[o.kind], 0.8, 1);
    o.chat = 4 + Math.random() * 6;
  } else if (doing === MOPES) {
    if (o.kind === DOG || o.kind === FOX) say(o, sounds.whine, 0.7);
    else calls(say, o);
  } else CHATS[o.kind]?.(say, o);
}
const CHATS: Partial<ByKind> = {
  [DOG](say, o) {
    const { doing } = o.pal;
    if (doing === BEG) say(o, sounds.whine, 0.5);
    else if (doing === LOOK) say(o, sounds.woof(1), 0.5);
  },
  [RACCOON]: (say, o) => say(o, sounds.chitter, 0.35),
  [PIGLET]: (say, o) => say(o, sounds.oink(upTo(3)), 0.45),
  [KID]: (say, o) => say(o, sounds.maa, 0.4),
  [CRAB](say, o) {
    if (o.pal.place === GROUND) say(o, sounds.clack, 0.4);
  },
};
/**
 * The duck has something to say about being hurried, and everybody hears it. Creeping, she and hers all keep their
 * voices down.
 */
function fussesOver(say: Say, o: One) {
  if (o.lead.crouch || o.pal.doing === SLEEP) {
    say(o, sounds.mutter, 0.25, 0.1);
    o.chat = 7;
    return;
  }
  if (o.lead.speed > 3) {
    say(o, sounds.quack, 0.95, 0.3);
    say(o, sounds.peeps(5), 0.9, 0.3);
    o.chat = 1.7 + Math.random() * 1.6;
  } else {
    say(o, sounds.quack, 0.5, 0.3);
    say(o, sounds.peeps(2), 0.5, 0.3);
    o.chat = 6 + Math.random() * 7;
  }
}

/** It has begun doing something else. */
export function begins(say: Say, o: One) {
  const { kind } = o;
  const { doing } = o.pal;
  if (doing === SHAKES) say(o, sounds.shake, 0.9);
  else if (doing === DIG || doing === ROOTS) say(o, sounds.snuffle, 0.6);
  else if (doing === SNIFF && kind !== DUCK && kind !== CRAB && kind !== PARROT) say(o, sounds.snuffle, 0.25, 0);
  else if (doing === GREET && kind === DOG) say(o, sounds.whine, 0.3);
  else if (doing === ROLL && kind === PIGLET) say(o, sounds.oink(3), 0.5);
}
/** The server's word that it is about something else than `was`. */
export function turns(say: Say, o: One, was: number) {
  const what = o.act[0];
  if (what === POINT) say(o, sounds.growl, 0.6, 0);
  else if (what === BUTT) say(o, sounds.snort, 0.7);
  else if (what === STAY) o.chat = 2.5;
  else if (what === GLAD) {
    CHEERS[o.kind](say, o);
    if (was === WAIT || was === STAY) leavesScene(say, o);
  }
}
/** What it was waiting in makes a noise too, the first time. */
function leavesScene(say: Say, o: One) {
  if (o.kind === RACCOON && !o.done) say(o, sounds.clang, 1);
  if (o.kind === PIGLET && !o.done) say(o, sounds.gate, 0.9);
  if (o.kind === CRAB) say(o, sounds.chink, 1);
}
