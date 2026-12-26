// What you see, hear and are told when something happens.
import type { Cast } from './cast.ts';
import type { Toast } from './hud.ts';
import { SWORD } from './items.ts';
import type { Labels } from './labels.ts';
import type { GameEvent } from './rules.ts';
import * as sounds from './sounds.ts';
import type { Kit } from '../../shared/client/audio.ts';

const WHITE = '#fff';
const YELLOW = '#ffd75a';
const RED = '#ff6a5a';
const GREEN = '#8ef06a';
const ALARM = '#ff3b2f';
/** Metres up, well over a cop's head. */
const OVERHEAD = 2.8;

export type Effects = {
  me: number;
  spectating: boolean;
  cast: Cast;
  labels: Labels;
  toast: Toast;
  nameOf: (id: number) => string;
  /** Plays a sound, from `x` across the map if it comes from somewhere. */
  play: (sound: (k: Kit) => void, x?: number) => void;
  /** Turns the edges of the screen red for a moment. */
  flash: () => void;
};
type Handlers = {
  [K in GameEvent['e']]: (e: Extract<GameEvent, { e: K }>, fx: Effects, mine: boolean) => void;
};

/** `mine` is whether it happened to you. For what happens to guards it means nothing, as `id` is the guard's. */
const HAPPEN: Handlers = {
  // ---- fighting ----
  swing(e, { play }, mine) {
    if (!mine) play(sounds.swing(e.armed), e.x);
  },
  hit(e, { cast, play, labels }) {
    cast.hit('guard', e.id);
    play(sounds.hit(e.n >= SWORD), e.x);
    labels.float(`-${e.n}`, e, { color: WHITE });
  },
  hurt(e, { cast, play, labels, flash }, mine) {
    cast.hit('inmate', e.id);
    play(sounds.ouch, e.x);
    if (mine) flash();
    labels.float(`-${e.n / 2}♥`, e, { color: RED });
  },
  slam(e, { cast, play }) {
    cast.slam(e.id);
    play(sounds.slam(e.warden), e.x);
  },
  fell(e, { play, labels }) {
    play(sounds.fell, e.x);
    labels.float(e.warden ? 'The Warden is down!' : 'Knocked out!', e, { color: YELLOW, big: true });
  },
  dead(e, { play, labels, nameOf }, mine) {
    play(sounds.down, e.x);
    if (!mine) labels.float(`${nameOf(e.id)} is out!`, e, { color: RED, big: true });
  },
  back(e, { play }) {
    play(sounds.back, e.x);
  },
  boss(_, { play, toast, spectating }) {
    play(sounds.slam(true));
    const words = spectating ? 'The Warden has the escape key!' : 'The Warden! Beat him for the escape key.';
    toast.say(words, { seconds: 3.5 });
  },

  // ---- earning and trading, which only the inmate it happens to is told of ----
  harvest: gathered,
  mined: gathered,
  smelted(e, { play, toast }, mine) {
    if (!mine) return;
    play(sounds.open, e.x);
    toast.say(e.text);
  },
  deal(e, { play, toast }, mine) {
    if (!mine) return;
    play(e.ok ? sounds.pick : sounds.ouch);
    toast.say(e.text, { good: e.ok });
  },
  key(_, { play, toast }, mine) {
    if (!mine) return;
    play(sounds.level);
    toast.say(
      'You got the ESCAPE KEY! Go out the door in the top wall of the Warden’s room, into town. Get a ' +
        'disguise, then the car keys and gas, and drive away!',
      { seconds: 8 },
    );
  },

  // ---- getting away ----
  spotted(e, { play, labels, flash, toast }, mine) {
    play(sounds.call, e.x);
    labels.float('!', e, { color: ALARM, big: true, up: OVERHEAD });
    if (!mine) return;
    flash();
    toast.say('The police saw you! Run, or get a disguise!', { good: false, seconds: 2.5 });
  },
  lost(e, { labels }) {
    labels.float('?', e, { color: YELLOW, big: true, up: OVERHEAD });
  },
  busted(e, { play, labels, toast, nameOf }, mine) {
    play(sounds.down, e.x);
    if (mine) {
      const words = 'BUSTED! The police took you back to the Hall. You kept your stuff.';
      toast.say(words, { good: false, seconds: 4 });
    } else {
      labels.float(`${nameOf(e.id)} got busted!`, e, { color: RED, big: true });
    }
  },
  drive(e, { play, toast, nameOf }, mine) {
    play(sounds.open);
    const words = mine
      ? 'You start the car and drive off down the highway. FREE!'
      : `${nameOf(e.id)} drove off in the getaway car!`;
    toast.say(words, { seconds: 6 });
  },
  won(_, { play }) {
    play(sounds.level);
  },
};
function gathered(e: Extract<GameEvent, { e: 'harvest' | 'mined' }>, { play, labels }: Effects, mine: boolean) {
  if (!mine) return;
  play(sounds.pick, e.x);
  labels.float(e.text, e, { color: GREEN, up: 1 });
}

export function happen(e: GameEvent, fx: Effects) {
  const handle = HAPPEN[e.e] as (e: GameEvent, fx: Effects, mine: boolean) => void;
  handle(e, fx, 'id' in e && e.id === fx.me);
}
