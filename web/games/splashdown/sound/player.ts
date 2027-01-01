// Plays the island's music in the browser: asks the conductor what each bar is of, the score for its notes and the
// band, in its worker, for its sound, and lays the bars end to end on the server's clock. Everything it goes by is in
// `ears`, which show.ts keeps.
import type { Cue } from '../../../shared/music.ts';
import { perform, type Performer } from '../../../shared/client/stems.ts';
import { clamp } from '../../../kit/math.ts';
import { field } from '../screen/open.ts';
import { LAP, fromClick } from './band.ts';
import { RATE, type Instruments } from './bank.ts';
import { Conductor, soon, type Now } from './conductor.ts';
import { MOMENTS, wanted, type Moment } from './moments.ts';
import { BEATS, barSeconds, sayChords, setKey } from './music.ts';
import { DISTRICTS, REGIONS } from './regions.ts';
import { CALM, barOf, castOf, chordAt, chordOf, type Chord, type Scene } from './score.ts';
import type { Ask, Played } from './worker.ts';

/**
 * What the music goes by, set as often as you like. `known` once there is somewhere to listen from, `under` is how far
 * under water they are, 0 to 1, `talk` whether the radio is talking, `guest` how near somebody is who is playing an
 * instrument (band/) and `solo` how near one who has the tune, and `won` how the match ended for them, null until it
 * has.
 */
export const ears = {
  regions: REGIONS,
  known: false,
  x: 0,
  z: 0,
  ring: 0,
  fight: 0,
  under: 0,
  talk: false,
  guest: 0,
  solo: 0,
  dark: 0,
  snow: 0,
  won: null as boolean | null,
};

/**
 * Seconds before a bar begins that it is asked for: no earlier than it has to be, so that the music can turn at the
 * next bar line. A hidden page wakes only once a second.
 */
const LEAD = 0.55;
const HIDDEN = 3.4;
/**
 * Seconds the clocks may drift apart before the music starts again from where it should be, and how much longer or
 * shorter a bar may be to make up for less.
 */
const LOST = 0.12;
const BEND = 0.006;
/** Seconds the instruments are kept after the last of the music, as the end of a match has its own. */
const KEEP = 20;
/** How far off a district's instruments are fetched, in metres. */
const NEAR = 150;
/**
 * How much louder the band is played than it comes, which leaves the calm of it about where the music of the other
 * games is at its calmest and no moment louder than that at its height.
 */
const LOUD = 1.6;
/** How much of it is taken off by the thick of a fight, by the radio talking, and by somebody playing beside them. */
const FIGHT = 0.35;
const TALK = 0.3;
const GUEST = 0.3;
/** Hertz that get through under water, and out of it. */
const MURK = 520;
const CLEAR = 15000;
/** Seconds before a fetch that failed is tried again. */
const RETRY = 5;

const files = import.meta.glob<string>('./bank/*.mp3', { eager: true, import: 'default', query: '?url' });

/**
 * The band's worker and what it has been given. One is shared by all of a match's music and by whoever plays along with
 * it (band/), and let go some time after it.
 */
export class House {
  private static open: House | null = null;
  private worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  private had = new Set<Instruments>();
  private coming = new Set<Instruments>();
  private failed = new Map<Instruments, number>();
  private waiting = new Map<number, (p: Played) => void>();
  private asked = 0;
  private users = 0;
  private closing: ReturnType<typeof setTimeout> | undefined;
  /** How long the slowest bar took to play, in milliseconds. */
  slowest = 0;
  static enter() {
    const h = (House.open ??= new House());
    h.users++;
    clearTimeout(h.closing);
    return h;
  }
  leave() {
    if (!--this.users)
      this.closing = setTimeout(() => {
        this.worker.terminate();
        if (House.open === this) House.open = null;
      }, KEEP * 1000);
  }
  private constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<Played>) => {
      this.slowest = Math.max(this.slowest, data.ms);
      this.waiting.get(data.played)?.(data);
      this.waiting.delete(data.played);
    };
    this.worker.onerror = e => console.warn('The band stopped:', e.message);
  }
  private send(ask: Ask, give: Transferable[] = []) {
    this.worker.postMessage(ask, give);
  }
  owns = (i: Instruments) => this.had.has(i);
  has = (s: Scene, seed: number) => this.cast(seed, s).every(i => this.had.has(i));
  private casts = new Map<string, Instruments[]>();
  cast(seed: number, s: Scene) {
    const key = `${seed},${s.moment ?? s.at}`;
    let c = this.casts.get(key);
    if (!c)
      this.casts.set(
        key,
        (c = castOf(seed, { ...CALM, at: s.at, moment: s.moment, level: 1, ring: s.moment ? 0 : 0.7 })),
      );
    return c;
  }
  /**
   * Fetches the first of these there isn't yet, two at a time. Call it often. The island comes first: on a slow
   * connection the instruments would hold it up for seconds.
   */
  want(list: Iterable<Instruments>) {
    if (field.coming) return;
    for (const i of list) {
      if (this.coming.size > 1) return;
      if (!this.had.has(i) && !this.coming.has(i) && performance.now() / 1000 > (this.failed.get(i) ?? 0))
        void this.fetch(i);
    }
  }
  private async fetch(i: Instruments) {
    this.coming.add(i);
    try {
      const r = await fetch(files[`./bank/${i}.mp3`], { signal: AbortSignal.timeout(90_000) });
      if (!r.ok) throw new Error(`${i}: ${r.status}`);
      const tape = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await r.arrayBuffer());
      const data = fromClick(tape.getChannelData(0));
      this.send({ bring: i, data }, [data.buffer]);
      this.had.add(i);
    } catch (e) {
      console.warn(e);
      this.failed.set(i, performance.now() / 1000 + RETRY);
    }
    this.coming.delete(i);
  }
  play(ask: Omit<Extract<Ask, { play: number }>, 'play'>, then: (p: Played) => void) {
    this.waiting.set(++this.asked, then);
    this.send({ play: this.asked, ...ask });
  }
  /** One player who has stopped. */
  gone(who: number) {
    this.send({ gone: who });
  }
}

/**
 * What is on the music stands, for whoever plays along: the match, the audio time it began at, and what each of the
 * last few bars is of. It is kept up whether or not anyone has the music on.
 */
export const sheet = { c: null as AudioContext | null, seed: 0, zero: 0, scenes: new Map<number, Scene>() };
/**
 * How far into the match its music is, in beats, or null while nothing says. It goes by what comes out of the speakers,
 * so hands and feet that go by it are in time to the ear.
 */
export function beatNow(): number | null {
  const { c, seed, zero } = sheet;
  return !c || c.state !== 'running'
    ? null
    : Math.max(0, ((c.currentTime - (c.outputLatency || 0) - zero) / barSeconds(seed)) * BEATS);
}
/** Which chord each of the last few bars is on, for effects to be in tune with. */
const chords = new Map<string, Chord>();
sayChords((seed, bar, beat) => chordAt(chords.get(`${seed},${bar}`) ?? 0, beat));

/** One cue, playing. `now` is what it goes by at the moment. */
class Playing implements Performer {
  private house: House | null = null;
  private conductor = new Conductor();
  /**
   * Everything goes through these: the murk of being under water, and a hand that turns it down while there are shots
   * about or somebody is on the radio.
   */
  private murk: BiquadFilterNode;
  private hand: GainNode;
  private out: GainNode;
  /** The next bar, and the audio time it begins at, or null before there is one that follows on. */
  private n = 0;
  private at: number | null = null;
  private sent = { under: -1, hand: -1 };
  private sources = new Set<AudioBufferSourceNode>();
  private seed: number;
  private bar: number;
  private c: AudioContext;
  private now: () => Now | null;
  private bound: () => Scene[];
  /**
   * `now` says nothing while it isn't known what to play, and `bound` is what else to have the instruments ready for,
   * soonest first.
   */
  constructor(seed: number, c: AudioContext, into: AudioNode, now: () => Now | null, bound: () => Scene[]) {
    this.seed = seed;
    this.bar = barSeconds(seed);
    setKey(seed);
    this.c = c;
    this.now = now;
    this.bound = bound;
    this.murk = c.createBiquadFilter();
    this.murk.type = 'lowpass';
    this.murk.frequency.value = CLEAR;
    this.murk.Q.value = 0.4;
    this.hand = c.createGain();
    this.hand.gain.value = LOUD;
    this.murk.connect(this.hand).connect(into);
    this.out = c.createGain();
    this.out.connect(this.murk);
  }
  keep(zero: number, _level: number, wanted: boolean) {
    if (sheet.seed !== this.seed) sheet.scenes.clear();
    Object.assign(sheet, { c: this.c, seed: this.seed, zero });
    if (!wanted) {
      if (this.at !== null) this.cut();
      this.idle(zero);
      return;
    }
    const house = (this.house ??= House.enter());
    const c = this.c;
    const now = c.currentTime;
    const { bar, seed } = this;
    const at = this.now();
    if (!at) return;
    house.want(this.needs(house, at));
    this.steer(now, at);
    if (this.at !== null && (this.at < now - 0.2 || Math.abs(zero + this.n * bar - this.at) > LOST)) this.cut();
    const lead = document.hidden ? HIDDEN : LEAD;
    let fresh = false;
    if (this.at === null) {
      const n = Math.max(0, Math.ceil((now + LEAD * 0.6 - zero) / bar));
      const first = {
        ...CALM,
        at: soon(at.x, at.z, DISTRICTS, Infinity, at.regions)[0],
        moment: at.moment?.moment ?? null,
      };
      // It begins once everyone it begins with is there.
      if (zero + n * bar - now > lead || !house.has(first, seed)) return;
      this.n = n;
      this.at = zero + n * bar;
      fresh = true;
    }
    while (this.at! - now < lead) {
      const scene = this.conductor.next(this.n, at, s => house.has(s, seed));
      const notes = barOf(seed, this.n, scene);
      const starts: number = this.at!;
      const out = this.out;
      this.set(this.n, scene);
      const length = 2 * Math.round((clamp(zero + (this.n + 1) * bar - starts, bar - BEND, bar + BEND) * RATE) / 2);
      house.play({ notes, n: length, beat: length / 4, fresh }, p => {
        if (out === this.out) this.lay(p, starts, length);
      });
      this.at = starts + length / RATE;
      this.n++;
      fresh = false;
    }
  }
  /** Notes down what a bar is of, for whoever goes by it. */
  private set(n: number, scene: Scene) {
    sheet.scenes.set(n, scene);
    sheet.scenes.delete(n - 8);
    chords.set(`${this.seed},${n}`, chordOf(this.seed, n, scene));
    chords.delete(`${this.seed},${n - 8}`);
  }
  /** With the music off, only the pages are turned. */
  private idle(zero: number) {
    const at = this.now();
    const n = Math.floor((this.c.currentTime + LEAD - zero) / this.bar);
    if (at && n >= 0 && !sheet.scenes.has(n)) this.set(n, this.conductor.next(n, at));
  }
  private lay({ sides }: Played, at: number, length: number) {
    const c = this.c;
    const late = c.currentTime + 0.02 - at;
    const buffer = c.createBuffer(2, length + LAP, RATE);
    const source = c.createBufferSource();
    if (late > length / RATE) return;
    sides.forEach((s, k) => buffer.copyToChannel(s, k));
    source.buffer = buffer;
    this.sources.add(source);
    if (late <= 0) {
      source.connect(this.out);
      source.start(at);
      source.onended = () => {
        source.disconnect();
        this.sources.delete(source);
      };
      return;
    }
    // It comes in partway through, from nothing, rather than start late and have the next bar on top of it.
    const g = c.createGain();
    g.gain.setValueAtTime(0, at + late);
    g.gain.linearRampToValueAtTime(1, at + late + 0.04);
    source.connect(g).connect(this.out);
    source.start(at + late, late);
    source.onended = () => {
      source.disconnect();
      g.disconnect();
      this.sources.delete(source);
    };
  }
  /**
   * What is there at once, without waiting for a bar line. Told only what has changed, so as not to fill the timeline.
   */
  private steer(now: number, { fight }: Now) {
    const under = Math.round(ears.under * 20) / 20;
    const hand =
      Math.round(LOUD * (1 - FIGHT * fight) * (ears.talk ? 1 - TALK : 1) * (1 - GUEST * ears.guest) * 20) / 20;
    const { sent } = this;
    if (under !== sent.under) {
      sent.under = under;
      this.murk.frequency.setTargetAtTime(CLEAR * (MURK / CLEAR) ** under, now, 0.09);
    }
    if (hand !== sent.hand) {
      this.hand.gain.setTargetAtTime(hand, now, hand < sent.hand ? 0.12 : 1.2);
      sent.hand = hand;
    }
  }
  /** Every instrument there is any call for, those for now first. */
  private *needs(house: House, at: Now): Generator<Instruments> {
    if (at.moment) yield* house.cast(this.seed, { ...CALM, moment: at.moment.moment });
    for (const s of this.bound()) yield* house.cast(this.seed, s);
  }
  /** Stops short, softly. What comes next starts afresh. */
  private cut() {
    const { c, out, sources } = this;
    out.gain.setTargetAtTime(0, c.currentTime, 0.02);
    this.sources = new Set();
    this.at = null;
    this.out = c.createGain();
    this.out.connect(this.murk);
    setTimeout(() => {
      for (const s of sources) s.stop();
      out.disconnect();
    }, 200);
  }
  stop() {
    if (sheet.c === this.c && sheet.seed === this.seed) {
      sheet.c = null;
      sheet.scenes.clear();
    }
    this.cut();
    this.house?.leave();
    this.house = null;
    setTimeout(() => {
      this.murk.disconnect();
      this.hand.disconnect();
    }, 400);
  }
}

const moment = (m: Moment): Scene => ({ ...CALM, moment: m, level: 1 });
/** On the way down in order, then wherever they could soon be, then the rest of what may happen. */
const ahead = (x: number, z: number): Scene[] => [
  ...(['plane', 'fall', 'canopy'] as const).map(moment),
  ...soon(x, z, DISTRICTS, NEAR, ears.regions).map(at => ({ ...CALM, at })),
  ...MOMENTS.map(moment),
];
perform(
  'island',
  (cue: Cue, c, into) =>
    new Playing(
      cue.seed,
      c,
      into,
      () => ({
        regions: ears.regions,
        x: ears.x,
        z: ears.z,
        ring: ears.ring,
        fight: ears.fight,
        guest: ears.solo,
        dark: ears.dark,
        snow: ears.snow,
        // Until the field is there to be seen, they are on their way to it.
        moment: ears.known ? wanted() : { moment: 'plane', level: 1 },
      }),
      () => ahead(ears.x, ears.z),
    ),
);
perform(
  'islandEnd',
  (cue: Cue, c, into) =>
    new Playing(
      cue.seed,
      c,
      into,
      () =>
        ears.won === null
          ? null
          : {
              regions: ears.regions,
              x: ears.x,
              z: ears.z,
              ring: 0,
              fight: 0,
              moment: { moment: ears.won ? 'won' : 'lost', level: 1 },
            },
      () => [],
    ),
);
