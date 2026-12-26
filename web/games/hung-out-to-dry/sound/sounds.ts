// What is heard when something happens. Made of what is in foley.ts, in tune with the song wherever there is a note in
// it. `vol` is for what happens to somebody else, less the further off, and is left out for your own.
// Notes are for what you do, and for word to everybody. What others do is the wood, rope and cloth of it, or eight
// planes would all be playing at once and none of them would be you.
import { TUNED } from './foley.ts';
import { quieten } from './engine.ts';
import { Handful, Run } from './hearing.ts';
import { one, stock } from './shelf.ts';
import type { Order } from './workshop.ts';
import type { Kit } from '../../../shared/client/audio.ts';

type Sound = (k: Kit) => void;
const some = (a: number, b: number) => a + (b - a) * Math.random();

/** How many different ones there are of each, played in turn, so that no two are quite alike. */
const HOW_MANY: Order = {
  catching: 1,
  peg: 5,
  caught: 4,
  lost: 2,
  snipped: 3,
  parted: 3,
  sprung: 4,
  band: 1,
  spun: 3,
  none: 2,
  clipped: 3,
  shove: 2,
  cough: 2,
  over: 2,
  rasp: 3,
  splashed: 4,
  wreck: 3,
  cork: 1,
  sheet: 2,
  tire: 2,
  stick: 4,
  home: 2,
  rim: 1,
  whirl: 1,
  gust: 3,
  popped: 3,
  suds: 3,
  pulley: 2,
  tock: 1,
  bar: 1,
  harp: 2,
  chime: 1,
  reeds: 1,
  bell: 1,
  handbell: 1,
  gulls: 5,
  mobbed: 2,
  grazing: 4,
  bleat: 3,
};
/**
 * Has them made, the one that is wanted first before the rest. Called as the island is being built, which takes longer.
 */
export const rehearse = () => stock(HOW_MANY);

/** One, at a time after the sound begins. */
function play(k: Kit, out: AudioNode, what: keyof Order, vol: number, at = 0, rate = 1) {
  const sound = one(what);
  if (!sound) return;
  const gain = out.context.createGain();
  gain.gain.value = vol;
  gain.connect(out);
  k.sample(sound, k.t + Math.max(0, at), gain, rate);
}
/** A tuned one, at a pitch in hertz. */
const note = (k: Kit, out: AudioNode, what: keyof Order, hz: number, vol: number, at = 0) =>
  play(k, out, what, vol, at, hz / TUNED);
/** Somewhere else: as loud as `vol`, and duller the quieter, as distance does. */
function away(k: Kit, vol: number) {
  const dull = k.out.context.createBiquadFilter();
  const gain = k.out.context.createGain();
  dull.frequency.value = 500 + 11000 * vol ** 1.4;
  dull.Q.value = 0;
  gain.gain.value = vol;
  dull.connect(gain).connect(k.out);
  return dull;
}
const from = (k: Kit, vol: number | undefined) => (vol === undefined ? k.out : away(k, vol));

/** The song's scale, where these like to be: two octaves over the bass. */
const up = (k: Kit, i: number) => k.step(i) * 4;
/** The note of the chord nearest a pitch, for what should always be about as high. */
const near = (k: Kit, hz: number) => {
  let best = 0;
  for (let i = 0; i < 3; i++) {
    const note = k.n(i);
    const octave = note * 2 ** Math.round(Math.log2(hz / note));
    if (Math.abs(Math.log2(octave / hz)) < Math.abs(Math.log2(best / hz))) best = octave;
  }
  return best;
};
const run = new Run();
const yours = new Handful();
const theirs = new Handful();
/**
 * One off a line. A run of them goes up the scale, a step at a time, from the root of the chord it began on, or from
 * its third if there is a good deal on the line already.
 */
export const take =
  (n: number, vol?: number): Sound =>
  k => {
    const out = from(k, vol);
    play(k, out, 'peg', vol === undefined ? 0.58 : 0.7, 0, some(0.94, 1.07));
    if (vol !== undefined) return;
    const hz = run.next(i => up(k, i), k.t, n > 8 ? 2 : 0);
    note(k, out, 'bar', hz, some(0.52, 0.58), 0.012);
    note(k, out, 'harp', hz * 2, 0.14, 0.014);
  };
/**
 * Something caught as it falls: an armful, and a lift to it. Cut a line and you may fly through all that was on it,
 * which is one armful and a quick run upward.
 */
export const grab =
  (n: number, vol?: number): Sound =>
  k => {
    const out = from(k, vol);
    const mine = vol === undefined;
    const turn = (mine ? yours : theirs).next(k.t);
    if (!turn || (!mine && turn.i)) return;
    if (turn.i) {
      play(k, out, 'caught', 0.2, turn.wait, some(1.05, 1.25));
      note(k, out, 'harp', up(k, 2 + turn.i * 2), 0.32, turn.wait + 0.08);
      return;
    }
    play(k, out, 'caught', 0.62, 0, some(0.92, 1.08));
    if (!mine) return;
    const step = [0, 2, 4][n % 3];
    note(k, out, 'harp', up(k, step), 0.36, 0.03);
    note(k, out, 'harp', up(k, step + 2), 0.4, 0.1);
    note(k, out, 'bar', up(k, step + 2), 0.18, 0.1);
  };
/** A line letting go. Yours is the one to hear over anything. Without `vol` and not yours, it was you that cut it. */
export const cut =
  (mine: boolean, vol?: number): Sound =>
  k => {
    if (mine) {
      play(k, k.out, 'lost', 1.55, 0, some(0.97, 1.03));
      quieten(0.9);
      k.duck();
    } else if (vol === undefined) {
      play(k, k.out, 'snipped', 0.78, 0, some(0.97, 1.04));
      note(k, k.out, 'chime', k.n(4) * 4, 0.2, 0.135);
      note(k, k.out, 'chime', k.n(5) * 4, 0.24, 0.2);
      note(k, k.out, 'bar', k.n(5) * 2, 0.26, 0.2);
    } else {
      play(k, away(k, vol), 'parted', 0.95, 0, some(0.9, 1.08));
    }
  };
export const pin =
  (vol?: number): Sound =>
  k => {
    const out = from(k, vol);
    play(k, out, 'sprung', 0.52, 0, some(0.94, 1.08));
    if (vol === undefined) note(k, out, 'band', near(k, some(230, 330)), 0.42, 0.008);
  };
/** One that went by. */
export const whizz =
  (vol: number): Sound =>
  k =>
    play(k, away(k, Math.min(1, vol * 1.3)), 'spun', 1, 0, some(0.92, 1.12));
export const empty: Sound = k => play(k, k.out, 'none', 0.5, 0, some(0.96, 1.04));
/** A pin is back. */
export const reload: Sound = k => play(k, k.out, 'clipped', 0.36, 0, some(0.96, 1.05));
/**
 * Everything through the hoop and into the basket. The hoop rings and its suds fly, it all goes in up the scale, and a
 * squeezebox has a chord for it as it lands. There is more to each of them the more there was. Somebody else's is the
 * hoop ringing and the washing going in, and that's all.
 */
export const bank =
  (n: number, vol?: number): Sound =>
  k => {
    const out = k.out.context.createGain();
    const land = 0.55;
    const big = Math.min(1, 0.35 + n / 14);
    const steps = Math.min(12, n + 2);
    const top = Math.max(3, Math.min(7, 3 + Math.floor(n / 3)));
    out.gain.value = (vol === undefined ? 1.3 : 1) * (0.78 + 0.022 * Math.min(16, n));
    out.connect(from(k, vol));
    play(k, out, 'home', 0.8);
    note(k, out, 'rim', near(k, 330), 0.42 * big);
    if (vol !== undefined) return;
    play(k, out, 'suds', 0.34 * big, 0.03);
    for (let i = 0; i < steps; i++) {
      const at = land * (1 - (1 - i / steps) ** 0.8);
      note(k, out, 'bar', up(k, i), 0.24 + 0.014 * i, at);
      note(k, out, 'harp', up(k, i), 0.2, at + 0.004);
    }
    for (let i = 0; i < Math.min(5, 3 + (n >> 2)); i++)
      note(k, out, 'reeds', k.n(i) * 4, 0.24 - i * 0.02, land + i * 0.008);
    note(k, out, 'bar', k.n(0) * 2, 0.4, land);
    note(k, out, 'chime', k.n(top) * 4, 0.3, land);
    note(k, out, 'chime', k.n(top + 1) * 4, 0.2, land + 0.09);
    if (n >= 6) play(k, out, 'suds', 0.3, land + 0.1, 1.15);
    // A real washday goes round again, higher.
    if (n >= 12) {
      for (let i = 0; i < 6; i++) note(k, out, 'chime', k.n(3 + i) * 4, 0.14 + 0.012 * i, land + 0.3 + i * 0.07);
      for (let i = 1; i < 5; i++) note(k, out, 'reeds', k.n(i) * 4, 0.2, land + 0.72);
      note(k, out, 'bell', k.n(3) * 4, 0.28, land + 0.72);
      play(k, out, 'suds', 0.34, land + 0.75, 1.2);
    }
  };
/** The crash, and then the pilot: up like a cork, and a bed sheet filling. */
export const crash =
  (vol?: number): Sound =>
  k => {
    const out = from(k, vol);
    play(k, out, 'wreck', vol === undefined ? 0.95 : 0.72, 0, some(0.95, 1.06));
    play(k, out, 'cork', 0.75, 0.17);
    play(k, out, 'sheet', 0.75, 0.2);
    if (vol === undefined) {
      quieten(1.6);
      k.duck();
    }
  };
const LANDS = { wheel: 'tire', stick: 'stick', sea: 'splashed' } as const;
/**
 * A piece of a plane as it lands: a wheel, or else sticks, or into the sea, which is a small splash. `hard` is how fast
 * it came down.
 */
export const clatter =
  (what: keyof typeof LANDS, hard: number, vol: number): Sound =>
  k => {
    const rate = what === 'sea' ? some(1.3, 1.6) : some(0.9, 1.15);
    play(k, away(k, vol), LANDS[what], Math.min(0.6, hard * 0.035), 0, rate);
  };
export const roll: Sound = k => play(k, k.out, 'over', 0.62, 0, some(0.96, 1.06));
export const boost: Sound = k => play(k, k.out, 'shove', 0.6, 0, some(0.96, 1.05));
/** The boost has run out. */
export const spent: Sound = k => play(k, k.out, 'cough', 0.55, 0, some(0.95, 1.05));
export const scrape =
  (vol?: number): Sound =>
  k =>
    play(k, from(k, vol), 'rasp', 0.7, 0, some(0.9, 1.1));
export const splash =
  (vol?: number): Sound =>
  k =>
    play(k, from(k, vol), 'splashed', 0.62, 0, some(0.92, 1.1));
/** Another plane going by, close: only the air of it, as its engine is heard all along. */
export const pass =
  (vol: number): Sound =>
  k =>
    play(k, away(k, vol), 'gust', 0.75, 0, some(0.88, 1.12));
/** Your engine, before the start. It has caught by the time this is over, and engine.ts goes on from there. */
export const start: Sound = k => play(k, k.out, 'catching', 0.3);
/** In the air again. */
export const back: Sound = k => {
  play(k, k.out, 'shove', 0.3, 0, 1.15);
  [0, 1, 2, 3].forEach(i => note(k, k.out, 'harp', k.n(i) * 4, 0.24 + i * 0.03, i * 0.075));
};
/** The bubble round you goes: you can be cut again. It swells first, for a moment. */
export const bare: Sound = k => {
  play(k, k.out, 'popped', 0.88, 0.14);
  note(k, k.out, 'harp', k.n(4) * 4, 0.18, 0.2);
  note(k, k.out, 'harp', k.n(3) * 4, 0.2, 0.29);
};
/** The same round somebody else. */
export const pop =
  (vol: number): Sound =>
  k =>
    play(k, away(k, vol), 'popped', 0.8, 0.14, some(0.85, 1.1));
/** The hoop is about to move, and then does. */
export const warn: Sound = k => {
  note(k, k.out, 'handbell', k.n(4) * 4, 0.74);
  note(k, k.out, 'handbell', k.n(4) * 4, 0.82, 0.2);
};
export const move: Sound = k => {
  play(k, k.out, 'pulley', 0.36);
  play(k, k.out, 'whirl', 0.4);
  play(k, k.out, 'suds', 0.3, 0.08);
  [2, 3, 5].forEach((i, j) => note(k, k.out, 'handbell', k.n(i) * 4, 0.28 + 0.04 * j, 0.1 + j * 0.13));
};
/**
 * Every second before the start, and of the last ten, over the song at its fullest. In two octaves, as one of them
 * alone goes under whenever the band has that note.
 */
export const tick: Sound = k => {
  note(k, k.out, 'tock', k.n(2) * 4, 1.1);
  note(k, k.out, 'tock', k.n(2) * 8, 1.1);
  note(k, k.out, 'bar', k.n(2) * 8, 0.45);
};

// ---- the place. All of it is far off
export const gull =
  (vol: number): Sound =>
  k =>
    play(k, away(k, vol), 'gulls', 0.8, 0, some(0.85, 1.12));
/** Gulls that somebody has flown through. */
export const scatter =
  (vol: number): Sound =>
  k =>
    play(k, away(k, vol), 'mobbed', 0.8, 0, some(0.92, 1.08));
/** Sheep grazing, by their bells, and with somebody coming low over them. */
export const sheep =
  (vol: number): Sound =>
  k =>
    play(k, away(k, vol), 'grazing', 0.8, 0, some(0.92, 1.08));
export const bleat =
  (vol: number): Sound =>
  k =>
    play(k, away(k, vol), 'bleat', 0.8, 0, some(0.9, 1.12));
/** The church's: two strokes or three, on the song's own keynote. */
export const toll =
  (vol: number): Sound =>
  k => {
    const out = away(k, vol);
    const strokes = Math.random() < 0.5 ? 2 : 3;
    for (let i = 0; i < strokes; i++) note(k, out, 'bell', k.n(0) * 4, 0.9 - i * 0.12, i * 1.7);
  };
/** The lap of honor begins: the village rings for whoever won, and there are bubbles. */
export const honor: Sound = k => {
  const out = away(k, 0.42);
  for (let i = 0; i < 5; i++) note(k, out, 'bell', k.n([0, 2, 1, 0, 0][i]) * 4, 0.8 - i * 0.07, 0.5 + i * 1.25);
  play(k, k.out, 'suds', 0.24);
};
/** A few bubbles, going by. */
export const bubbles =
  (vol: number): Sound =>
  k =>
    play(k, away(k, vol), 'suds', 0.8, 0, some(0.8, 1.25));
