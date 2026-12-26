// What is heard of whoever plays an instrument: each of them from where they are, on the band's own recorded
// instruments, laid on the same clock as the island's music.
// Everybody plays in whatever tune the listener's own ears are in, and not in the one that is on where they stand. The
// whole island shares a key and a time, so what they do comes out the same anywhere, and nobody ever hears two tunes at
// once.
import { clamp } from '../../../kit/math.ts';
import { orient } from '../../../kit/three/sound.ts';
import { bed, type Bed } from '../../../shared/client/audio.ts';
import { volume } from '../../../shared/client/volume.ts';
import { throughLeaves } from '../../../engine/lamps.ts';
import type { World } from '../../../engine/world.ts';
import type { Stage } from '../parts.ts';
import { LAP } from '../sound/band.ts';
import { RATE } from '../sound/bank.ts';
import { BEATS, barSeconds } from '../sound/music.ts';
import { House, ears, sheet } from '../sound/player.ts';
import { CALM, type Note, type Scene } from '../sound/score.ts';
import type { Played } from '../sound/worker.ts';
import { ABOUT, carries, type Kind } from './kinds.ts';
import { BANKS, LEVEL, PIECES_A_BAR, crowd, flourish, lands, piece, played, type Hand } from './play.ts';

/**
 * Somebody playing, or with no `kind` those round a few who play, who clap and stamp along. `more` is how often they
 * have shown off.
 */
export type Musician = Hand & { id: number; kind: Kind | null; x: number; y: number; z: number; more: number };

/** How loud they are beside the music, which only comes halfway as loud as it says. */
const LOUD = 1.5;
/**
 * Seconds ahead that each piece is asked for: as short as it can be, so that whatever they change is heard soon, and as
 * long as it turns out to have to be.
 */
const SOON = [0.16, 0.5] as const;
const SPARE = 0.03;
/**
 * Seconds the clocks may drift apart before somebody starts again from where they should be, and how much longer or
 * shorter a piece may be to make up for less.
 */
const LOST = 0.1;
const BEND = 0.0015;
/** The most who are heard at once, the nearest first. */
const MOST = 8;
/** Below this nobody is heard, and seconds between one look at whether there is a wall between and the next. */
const FAINT = 0.004;
const LOOK = 0.15;
/** Hertz that get through under water, and out of it. */
const MURK = 620;
const CLEAR = 17000;
/**
 * Metres within which the instruments standing about are made ready for whoever may pick one up, and seconds the band
 * is kept with nobody near one.
 */
export const READY = 45;
const KEEP = 12;
/** What claps and stamps along is numbered from here down, so as not to be anybody. */
const CROWD = -1_000_000;
/** The instruments that does it on. */
const CLAPS = ['drums', 'choir'] as const;
export const crowdOf = (id: number) => CROWD - id;

class Voice {
  /** What they play goes through `base`, which rests while they show off, and that and showing off through the rest. */
  base: GainNode;
  private level: GainNode;
  private air: BiquadFilterNode;
  private pan: PannerNode;
  /**
   * Which piece of the match's is next, and the audio time it begins at, or null before there is one that follows on.
   */
  next = 0;
  at: number | null = null;
  more: number;
  near = 0;
  looked = -1;
  blocked = false;
  alive = true;
  private sources = new Set<AudioBufferSourceNode>();
  private sent = [-1, -1];
  private ctx: AudioContext;
  private who: number;
  constructor({ ctx, out }: Bed, m: Musician) {
    this.ctx = ctx;
    this.who = m.id;
    this.more = m.more;
    this.base = ctx.createGain();
    this.level = ctx.createGain();
    this.level.gain.value = 0;
    this.air = ctx.createBiquadFilter();
    this.air.type = 'lowpass';
    this.air.Q.value = 0;
    this.air.frequency.value = CLEAR;
    this.pan = ctx.createPanner();
    this.pan.panningModel = 'HRTF';
    this.pan.rolloffFactor = 0;
    this.base.connect(this.level).connect(this.air).connect(this.pan).connect(out);
  }
  steer(m: Musician, loud: number, cut: number) {
    const t = this.ctx.currentTime;
    const { pan, sent } = this;
    if (pan.positionX) {
      pan.positionX.value = m.x;
      pan.positionY.value = m.y;
      pan.positionZ.value = m.z;
    } else {
      pan.setPosition(m.x, m.y, m.z);
    }
    if (Math.abs(loud - sent[0]) > 0.012 * (sent[0] + 0.1)) {
      sent[0] = loud;
      this.level.gain.setTargetAtTime(loud, t, 0.05);
    }
    if (Math.abs(cut - sent[1]) > 60) {
      sent[1] = cut;
      this.air.frequency.setTargetAtTime(cut, t, 0.05);
    }
  }
  lay({ sides }: Played, at: number, length: number, into: 'base' | 'level') {
    if (!this.alive) return;
    const c = this.ctx;
    const late = c.currentTime + 0.01 - at;
    const buffer = c.createBuffer(2, length + LAP, RATE);
    const source = c.createBufferSource();
    if (late > length / RATE) return;
    sides.forEach((s, k) => buffer.copyToChannel(s, k));
    source.buffer = buffer;
    this.sources.add(source);
    if (late <= 0) {
      source.connect(this[into]);
      source.start(at);
      source.onended = () => {
        source.disconnect();
        this.sources.delete(source);
      };
      return;
    }
    // Partway through, from nothing, rather than late and on top of the next.
    const g = c.createGain();
    g.gain.setValueAtTime(0, at + late);
    g.gain.linearRampToValueAtTime(1, at + late + 0.02);
    source.connect(g).connect(this[into]);
    source.start(at + late, late);
    source.onended = () => {
      source.disconnect();
      g.disconnect();
      this.sources.delete(source);
    };
  }
  /** Their hand goes to showing off, from one audio time to another, and then back to what they were at. */
  rest(from: number, to: number) {
    const g = this.base.gain;
    g.cancelScheduledValues(this.ctx.currentTime);
    g.setTargetAtTime(0, from, 0.02);
    g.setTargetAtTime(1, to, 0.05);
  }
  /** They have let go of it. It dies away as it would under a hand. */
  stop(house: House) {
    this.alive = false;
    const { ctx } = this;
    this.level.gain.cancelScheduledValues(0);
    this.level.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
    house.gone(this.who);
    setTimeout(() => {
      for (const s of this.sources) s.stop();
      this.base.disconnect();
      this.level.disconnect();
      this.air.disconnect();
      this.pan.disconnect();
    }, 500);
  }
}

export class Heard {
  private s: Stage;
  private bed: Bed | null = null;
  private house: House | null = null;
  private voices = new Map<number, Voice>();
  private soon: number = SOON[0];
  private idle = 0;
  private shows = 0;
  private ear = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  private near: { m: Musician; g: number }[] = [];
  private wanted = new Set<Kind>();
  /** How well the best heard of them all is, and of those who take the tune. */
  private guest = 0;
  private solo = 0;
  constructor(s: Stage) {
    this.s = s;
    s.signal.addEventListener('abort', () => {
      this.hush();
      this.house?.leave();
      this.house = null;
    });
  }
  private hush() {
    for (const v of this.voices.values()) {
      if (this.house) v.stop(this.house);
    }
    this.voices.clear();
    ears.guest = ears.solo = 0;
  }
  /** Each frame, with everyone who plays, and the instruments that stand near whoever listens. */
  frame(dt: number, all: readonly Musician[], close: Iterable<Kind>) {
    const { c } = sheet;
    const w = this.s.world();
    const { near, voices } = this;
    if (!c || !w || c.state !== 'running' || document.hidden || volume('effects') === 0) {
      if (voices.size) this.hush();
      return;
    }
    this.listen(all);
    for (const k of close) this.wanted.add(k);
    this.keep(dt);
    // Only once they can be, so that the music never makes room for nobody.
    const { house } = this;
    const out = house && near.length ? (this.bed ??= bed(this.s.signal)) : null;
    ears.guest = out ? this.guest : 0;
    ears.solo = out ? this.solo : 0;
    if (near.length > MOST) {
      near.sort((a, b) => b.g - a.g);
      near.length = MOST;
    }
    for (const [id, v] of voices) {
      if (house && near.some(q => q.m.id === id)) continue;
      if (house) v.stop(house);
      voices.delete(id);
    }
    if (!house || !out) return;
    orient(c.listener, this.ear);
    this.sound(c, w, house, out);
  }
  /** Gives each of those near a voice, once what they play is there to be played with. */
  private sound(c: AudioContext, w: World, house: House, out: GainNode) {
    const { voices } = this;
    for (const { m, g } of this.near) {
      if (!(m.kind ? BANKS[m.kind] : CLAPS).every(i => house.owns(i))) {
        if (!m.kind) house.want(CLAPS);
        continue;
      }
      let v = voices.get(m.id);
      if (!v) voices.set(m.id, (v = new Voice(out, m)));
      this.steer(c, w, v, m, g);
      this.play(house, c, v, m);
    }
  }
  /** Who is near enough to be heard, and how well, and whose instruments are worth having ready. */
  private listen(all: readonly Musician[]) {
    const { ear, near } = this;
    const { position, rotation } = this.s.field.cam;
    ear.x = position.x;
    ear.y = position.y;
    ear.z = position.z;
    ear.yaw = rotation.y;
    ear.pitch = rotation.x;
    near.length = 0;
    this.guest = this.solo = 0;
    this.wanted.clear();
    for (const m of all) {
      const d = this.far(m);
      const g = m.kind ? carries(m.kind, d) : carries('drums', d * 1.6);
      if (m.kind && d < ABOUT[m.kind].far * 1.1) this.wanted.add(m.kind);
      if (g < FAINT) continue;
      near.push({ m, g });
      if (!m.kind) continue;
      this.guest = Math.max(this.guest, g);
      if (ABOUT[m.kind].leads) this.solo = Math.max(this.solo, g);
    }
  }
  private far(m: Musician) {
    const { ear } = this;
    return Math.hypot(m.x - ear.x, m.y - ear.y, m.z - ear.z);
  }
  /** Has the instruments that are wanted made ready, and lets the band go once none has been for a while. */
  private keep(dt: number) {
    if (this.wanted.size) {
      this.idle = 0;
      this.house ??= House.enter();
      for (const k of this.wanted) this.house.want(BANKS[k]);
    } else if (this.house && (this.idle += dt) > KEEP) {
      this.hush();
      this.house.leave();
      this.house = null;
    }
  }
  /** Has them heard from where they are, through whatever is between. */
  private steer(c: AudioContext, w: World, v: Voice, m: Musician, g: number) {
    const { ear } = this;
    if (c.currentTime > v.looked) {
      v.looked = c.currentTime + LOOK;
      v.blocked = !throughLeaves(w, ear.x, ear.y, ear.z, m.x, m.y, m.z);
    }
    const clear = clamp(CLEAR / (1 + this.far(m) * 0.022 + (v.blocked ? 3.5 : 0)), 1200, CLEAR);
    v.steer(m, LOUD * g * (v.blocked ? 0.62 : 1), this.s.field.under ? MURK : clear);
  }
  /** What a bar is of, or the last there was. */
  private scene(n: number): Scene {
    let last: Scene | undefined;
    const had = sheet.scenes.get(n);
    if (had) return had;
    for (const s of sheet.scenes.values()) last = s;
    return last ?? CALM;
  }
  private play(house: House, c: AudioContext, v: Voice, m: Musician) {
    if (c.currentTime < sheet.zero) return;
    this.pieces(house, c, v, m);
    if (m.more === v.more || !m.kind) return;
    // Somebody met while they play has shown off before, and that is done with.
    v.more = m.more;
    this.flourish(house, c, v, m, m.kind);
  }
  /** Has as many pieces of the tune made as they need to be a little ahead. */
  private pieces(house: House, c: AudioContext, v: Voice, m: Musician) {
    const { seed, zero } = sheet;
    const bar = barSeconds(seed);
    const long = bar / PIECES_A_BAR;
    const now = c.currentTime;
    if (v.at !== null && (v.at < now - 0.1 || Math.abs(zero + v.next * long - v.at) > LOST)) v.at = null;
    if (v.at === null) {
      v.next = Math.ceil((now + this.soon - zero) / long);
      v.at = zero + v.next * long;
    }
    while (v.at - now < this.soon + SPARE) {
      const n = Math.floor(v.next / PIECES_A_BAR);
      const s = this.scene(n);
      const at: number = v.at;
      const notes: Note[] = piece(
        m.kind ? played(m.kind, seed, n, s, m) : crowd(seed, n, s, m.many),
        v.next % PIECES_A_BAR,
        m.kind ? LEVEL[m.kind] : 1,
      );
      const length = 2 * Math.round((clamp(zero + (v.next + 1) * long - at, long - BEND, long + BEND) * RATE) / 2);
      house.play({ notes, n: length, beat: beatOf(bar), fresh: false, who: m.id }, p => {
        const spare = at - c.currentTime;
        this.soon = clamp(spare < SPARE ? this.soon + 0.03 : this.soon - (spare > 0.1 ? 0.002 : 0), ...SOON);
        v.lay(p, at, length, 'base');
      });
      v.at = at + length / RATE;
      v.next++;
    }
  }
  /** They show off. */
  private flourish(house: House, c: AudioContext, v: Voice, m: Musician, kind: Kind) {
    const { seed, zero } = sheet;
    const bar = barSeconds(seed);
    const { from, lead, bar: n, on } = lands(((c.currentTime + 0.07 - zero) / bar) * BEATS);
    const at = zero + (from * bar) / BEATS;
    const who = CROWD * 2 - ++this.shows;
    const level = LEVEL[kind];
    const length = 2 * Math.round((bar * RATE) / 2);
    const notes = flourish(kind, seed, n, this.scene(n), m, on, lead).map(x => ({ ...x, g: x.g * level }));
    house.play({ notes, n: length, beat: beatOf(bar), fresh: true, who }, p => {
      v.lay(p, at, length, 'level');
      house.gone(who);
    });
    // Drums go on underneath.
    if (kind !== 'drums') v.rest(at, at + ((lead + 1) * bar) / BEATS);
  }
}
/** How many samples a beat is, of a bar of so many seconds. */
const beatOf = (bar: number) => Math.round((bar * RATE) / BEATS);
