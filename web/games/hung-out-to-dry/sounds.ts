// What is heard when something happens. Made of what is in foley.ts, in tune with the song wherever there is a note in it. `vol` is for what happens to somebody else, less the further off, and is left out for your own.
import * as F from './foley.ts';
import { quieten } from './engine.ts';
import { Run } from './hearing.ts';
import type { Kit } from '../../shared/client/audio.ts';

type Sound = (k: Kit) => void;
const some = (a: number, b: number) => a + (b - a) * Math.random();

/** A few of the same thing, no two quite alike, made when they are first wanted and played in turn. */
class Takes {
  private made: AudioBuffer[] = []; private next = 0; private make: (seed: number) => Float32Array; private count: number;
  constructor(make: (seed: number) => Float32Array, count = 1) { this.make = make; this.count = count; }
  private at(i: number) {
    if (!this.made[i]) { const d = this.make(i + 1), b = new AudioBuffer({ length: d.length, sampleRate: F.RATE }); b.copyToChannel(d as Float32Array<ArrayBuffer>, 0); this.made[i] = b; }
    return this.made[i];
  }
  get() { this.next = (this.next + 1) % this.count; return this.at(this.next); }
  /** Makes one that isn't made yet. False if they all are. */
  ready() { for (let i = 0; i < this.count; i++) if (!this.made[i]) { this.at(i); return true; } return false; }
}
const peg = new Takes(F.peg, 5), caught = new Takes(F.caught, 4), lost = new Takes(F.lost, 2), snipped = new Takes(F.snipped, 3), parted = new Takes(F.parted, 3), sprung = new Takes(F.sprung, 4), spun = new Takes(F.spun, 3), none = new Takes(F.none, 2), clipped = new Takes(F.clipped, 3),
  shove = new Takes(F.shove, 2), cough = new Takes(F.cough, 2), over = new Takes(F.over, 2), rasp = new Takes(F.rasp, 3), splashed = new Takes(F.splashed, 4), wreck = new Takes(F.wreck, 3), home = new Takes(F.home, 2), gust = new Takes(F.gust, 3), popped = new Takes(F.popped, 3), suds = new Takes(F.suds, 3), pulley = new Takes(F.pulley, 2), tock = new Takes(F.tock),
  bar = new Takes(F.bar), harp = new Takes(F.harp, 2), chime = new Takes(F.chime), reeds = new Takes(F.reeds), bell = new Takes(F.bell), handbell = new Takes(F.handbell), gulls = new Takes(F.gulls, 5), cowbells = new Takes(F.cowbells, 4);
const ALL = [peg, bar, harp, lost, snipped, caught, sprung, home, chime, parted, wreck, splashed, shove, cough, over, rasp, gust, popped, suds, pulley, tock, reeds, handbell, bell, spun, none, clipped, gulls, cowbells];
/** Makes them all, one at a time between frames, so that nothing has to be made as it happens. */
export function rehearse(signal: AbortSignal) { const go = () => { if (!signal.aborted && ALL.some(t => t.ready())) setTimeout(go, 30); }; setTimeout(go, 500); }

/** One, at a time after the sound begins. */
function play(k: Kit, out: AudioNode, what: Takes, vol: number, at = 0, rate = 1) { const g = out.context.createGain(); g.gain.value = vol; g.connect(out); k.sample(what.get(), k.t + Math.max(0, at), g, rate); }
/** A tuned one, at a pitch in hertz. */
const note = (k: Kit, out: AudioNode, what: Takes, hz: number, vol: number, at = 0) => play(k, out, what, vol, at, hz / F.TUNED);
/** Somewhere else: as loud as `vol`, and duller the quieter, as distance does. */
function away(k: Kit, vol: number) { const f = k.out.context.createBiquadFilter(), g = k.out.context.createGain(); f.frequency.value = 500 + 11000 * vol ** 1.4; f.Q.value = 0; g.gain.value = vol; f.connect(g).connect(k.out); return f; }
const from = (k: Kit, vol: number | undefined) => (vol === undefined ? k.out : away(k, vol));

/** The song's scale, where these like to be: two octaves over the bass. */
const up = (k: Kit, i: number) => k.step(i) * 4;
const run = new Run();
/** One off a line. A run of them goes up the scale, a step at a time, from the root of the chord it began on, or from its third if there is a good deal on the line already. */
export const take = (n: number, vol?: number): Sound => k => {
  const out = from(k, vol), yours = vol === undefined, hz = yours ? run.next(i => up(k, i), k.t, n > 8 ? 2 : 0) : up(k, n % 5);
  play(k, out, peg, yours ? 0.5 : 0.6, 0, some(0.94, 1.07)); note(k, out, bar, hz, some(0.4, 0.46), 0.012); note(k, out, harp, hz * 2, 0.1, 0.014);
};
/** Something caught as it falls: an armful, and a lift to it. */
export const grab = (n: number, vol?: number): Sound => k => { const out = from(k, vol), i = [0, 2, 4][n % 3]; play(k, out, caught, 0.62, 0, some(0.92, 1.08)); note(k, out, harp, up(k, i), 0.36, 0.03); note(k, out, harp, up(k, i + 2), 0.4, 0.1); note(k, out, bar, up(k, i + 2), 0.18, 0.1); };
/** A line letting go. Yours is the one to hear over anything. Without `vol` and not yours, it was you that cut it. */
export const cut = (mine: boolean, vol?: number): Sound => k => {
  if (mine) { play(k, k.out, lost, 1.25, 0, some(0.97, 1.03)); quieten(0.9); k.duck(); }
  else if (vol === undefined) { play(k, k.out, snipped, 0.95, 0, some(0.97, 1.04)); note(k, k.out, chime, k.n(4) * 4, 0.2, 0.135); note(k, k.out, chime, k.n(5) * 4, 0.24, 0.2); note(k, k.out, bar, k.n(5) * 2, 0.26, 0.2); }
  else play(k, away(k, vol), parted, 0.95, 0, some(0.9, 1.08));
};
export const pin = (vol?: number): Sound => k => play(k, from(k, vol), sprung, 0.62, 0, some(0.94, 1.08));
/** One that went by. */
export const whizz = (vol: number): Sound => k => play(k, away(k, Math.min(1, vol * 1.3)), spun, 1, 0, some(0.92, 1.12));
export const empty: Sound = k => play(k, k.out, none, 0.5, 0, some(0.96, 1.04));
/** A pin is back. */
export const reload: Sound = k => play(k, k.out, clipped, 0.36, 0, some(0.96, 1.05));
/** Everything through the hoop and into the basket: up the scale as it goes, and a chord on a squeezebox as it lands, with more to both the more there was. */
export const bank = (n: number, vol?: number): Sound => k => {
  const out = from(k, vol), land = 0.45, steps = Math.min(12, n + 2), top = Math.max(3, Math.min(7, 3 + Math.floor(n / 3)));
  play(k, out, home, 0.7 + 0.02 * Math.min(15, n));
  for (let i = 0; i < steps; i++) { const at = land * (1 - (1 - i / steps) ** 0.8); note(k, out, bar, up(k, i), 0.24 + 0.014 * i, at); note(k, out, harp, up(k, i), 0.2, at + 0.004); }
  for (let i = 0; i < Math.min(5, 3 + (n >> 2)); i++) note(k, out, reeds, k.n(i) * 4, 0.24 - i * 0.02, land + i * 0.008);
  note(k, out, bar, k.n(0) * 2, 0.4, land); note(k, out, chime, k.n(top) * 4, 0.3, land); note(k, out, chime, k.n(top + 1) * 4, 0.2, land + 0.09);
  if (n >= 6) { note(k, out, bell, k.n(0) * 4, 0.24, land); play(k, out, suds, 0.3, land + 0.1); }
  // A real washday goes round again, higher.
  if (n >= 12) { for (let i = 0; i < 6; i++) note(k, out, chime, k.n(3 + i) * 4, 0.14 + 0.012 * i, land + 0.3 + i * 0.07); for (let i = 1; i < 5; i++) note(k, out, reeds, k.n(i) * 4, 0.2, land + 0.72); note(k, out, bell, k.n(3) * 4, 0.28, land + 0.72); play(k, out, suds, 0.34, land + 0.75, 1.2); }
};
export const crash = (vol?: number): Sound => k => { play(k, from(k, vol), wreck, vol === undefined ? 0.95 : 1, 0, some(0.95, 1.06)); if (vol === undefined) { quieten(1.6); k.duck(); } };
export const roll: Sound = k => play(k, k.out, over, 0.62, 0, some(0.96, 1.06));
export const boost: Sound = k => play(k, k.out, shove, 0.6, 0, some(0.96, 1.05));
/** The boost has run out. */
export const spent: Sound = k => play(k, k.out, cough, 0.55, 0, some(0.95, 1.05));
export const scrape = (vol?: number): Sound => k => play(k, from(k, vol), rasp, 0.7, 0, some(0.9, 1.1));
export const splash = (vol?: number): Sound => k => play(k, from(k, vol), splashed, 0.62, 0, some(0.92, 1.1));
/** Another plane going by, close: only the air of it, as its engine is heard all along. */
export const pass = (vol: number): Sound => k => play(k, away(k, vol), gust, 0.75, 0, some(0.88, 1.12));
/** In the air again. */
export const back: Sound = k => { play(k, k.out, shove, 0.3, 0, 1.15); [0, 1, 2, 3].forEach(i => note(k, k.out, harp, k.n(i) * 4, 0.24 + i * 0.03, i * 0.075)); };
/** The bubble round you goes: you can be cut again. */
export const bare: Sound = k => { play(k, k.out, popped, 0.7); note(k, k.out, harp, k.n(4) * 4, 0.18, 0.06); note(k, k.out, harp, k.n(3) * 4, 0.2, 0.15); };
/** The hoop is about to move, and then does. */
export const warn: Sound = k => { note(k, k.out, handbell, k.n(4) * 4, 0.34); note(k, k.out, handbell, k.n(4) * 4, 0.38, 0.2); };
export const move: Sound = k => { play(k, k.out, pulley, 0.42); [2, 3, 5].forEach((i, j) => note(k, k.out, handbell, k.n(i) * 4, 0.28 + 0.04 * j, 0.1 + j * 0.13)); };
export const tick: Sound = k => note(k, k.out, tock, k.n(2) * 4, 0.42);

// ---- the place. All of it is far off
export const gull = (vol: number): Sound => k => play(k, away(k, vol), gulls, 0.8, 0, some(0.85, 1.12));
export const cows = (vol: number): Sound => k => play(k, away(k, vol), cowbells, 0.8, 0, some(0.92, 1.08));
/** The village's: two strokes or three, on the song's own keynote. */
export const toll = (vol: number): Sound => k => { const out = away(k, vol), n = Math.random() < 0.5 ? 2 : 3; for (let i = 0; i < n; i++) note(k, out, bell, k.n(0) * 4, 0.9 - i * 0.12, i * 1.7); };
