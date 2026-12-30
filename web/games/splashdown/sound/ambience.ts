// Plays what the island is heard to do of itself (wilds.ts) round whoever is listening: loops that swell as they near
// the sea, a waterfall or the fair, and calls from the trees and the shore. All of it goes with the effects, under
// everything a player has to listen for.
import { bed, type Bed } from '../../../shared/client/audio.ts';
import { volume } from '../../../shared/client/volume.ts';
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { carAt } from '../../../engine/coaster.ts';
import { bell, coyote, creak, eagle, horn, owl, type Sound } from '../../../engine/sounds.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import type { Stage } from '../parts.ts';
import { FINE, type Day } from './day.ts';
import { Habitat, KINDS, inCave } from './habitat.ts';
import { HZ, LOOPS, takesOf, type Call, type Loop } from './nature.ts';
import { nearness, regionsOf, REGIONS, type District } from './regions.ts';
import { HABITS, INSIDE, LOOPING, Wilds, outdoors, type Around, type Habitual } from './wilds.ts';
import type { Ask, Made } from './worker.ts';

/** Seconds between one look round and the next. */
const LOOK = 0.4;
/** Seconds a loop takes to come most of the way to how loud it should be. */
const EASE = 0.7;
/** Below this a loop isn't played at all, and nothing is made that isn't yet wanted by this much. */
const FAINT = 0.004;
/** Where a ship is warned off: the lighthouse. */
const CAPE = { x: 289, z: 19 };
/** Seconds the worker is kept once there is nothing more to make. */
const IDLE = 15;

/**
 * Everything made so far, for as long as the page is open: a loop is about a megabyte, and most matches want five or
 * six.
 */
const made = new Map<string, AudioBuffer>();
/** Makes sounds one at a time, in a worker of its own so that the band never waits for it. */
class Maker {
  private worker: Worker | null = null;
  private asked = new Set<string>();
  private idle: ReturnType<typeof setTimeout> | undefined;
  /** The sound, or null until it has been made. */
  get(what: Loop | Call, take = 0): AudioBuffer | null {
    const key = `${what}${take}`;
    const have = made.get(key);
    if (have || this.asked.size) return have ?? null;
    this.asked.add(key);
    clearTimeout(this.idle);
    this.worker ??= this.open();
    this.worker.postMessage({ make: what, take } satisfies Ask);
    return null;
  }
  private open() {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = ({ data: { made: what, take, sound } }: MessageEvent<Made>) => {
      const b = new AudioBuffer({ length: sound.length, sampleRate: HZ, numberOfChannels: 1 });
      b.copyToChannel(sound, 0);
      made.set(`${what}${take}`, b);
      this.asked.clear();
      this.idle = setTimeout(() => this.close(), IDLE * 1000);
    };
    return w;
  }
  close() {
    clearTimeout(this.idle);
    this.worker?.terminate();
    this.worker = null;
    this.asked.clear();
  }
}

/**
 * One loop, playing: twice over, half its length apart and to either side, so that it is all round and never the same
 * in both ears.
 */
class Going {
  private gain: GainNode;
  private pans: StereoPannerNode[];
  private sources: AudioBufferSourceNode[];
  constructor({ ctx, out }: Bed, b: AudioBuffer) {
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(out);
    this.pans = [0, 1].map(() => {
      const p = ctx.createStereoPanner();
      p.connect(this.gain);
      return p;
    });
    this.sources = this.pans.map((p, i) => {
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.loop = true;
      s.playbackRate.value = i ? 0.97 : 1;
      s.connect(p);
      s.start(0, (i * b.duration) / 2);
      return s;
    });
  }
  /** `side` is which way it lies, -1 to 1, and `wide` how far round them it is. */
  set(loud: number, side: number, wide: number) {
    const t = this.gain.context.currentTime;
    this.gain.gain.setTargetAtTime(loud * 0.75, t, EASE);
    this.pans.forEach((p, i) =>
      p.pan.setTargetAtTime(clamp(side * (1 - wide) * 0.8 + (i ? wide : -wide) * 0.7, -1, 1), t, EASE / 2),
    );
  }
  stop() {
    for (const s of this.sources) s.stop();
    this.gain.disconnect();
    for (const p of this.pans) p.disconnect();
  }
}

/** A steam organ on a roundabout, a phrase at a time: broken chords of whatever the music is on, in three. */
const calliope: Sound = ({ t, out, n, tone, hiss, noise }) => {
  const up = [
    [0, 2, 4, 5, 4, 2],
    [5, 4, 2, 4, 2, 0],
    [0, 2, 4, 2, 4, 5],
  ][Math.floor(Math.random() * 3)];
  const beat = 0.17;
  up.forEach((i, k) => {
    const f = n(i + 6);
    const at = t + k * beat;
    const long = k === up.length - 1 ? 0.5 : beat * 0.82;
    for (const [of, vol] of [
      [1, 0.1],
      [2.003, 0.05],
      [2.996, 0.02],
    ])
      tone({ wave: 'triangle', from: f * of, t: at, len: long, vol, hold: true, out });
    hiss(noise, at, 0.05, 0.03, out, ['bandpass', f * 2]);
    if (k % 3 === 0) tone({ wave: 'triangle', from: n(0) / (n(0) > 200 ? 2 : 1), t: at, len: 0.16, vol: 0.12, out });
  });
};
const foghorn: Sound = k => {
  const low = horn(0);
  low(k);
  low({ ...k, t: k.t + 1.9 });
};
const SYNTH: Partial<Record<Habitual, Sound>> = { eagle, owl, coyote, creak, bell, foghorn, calliope };

export class Outdoors {
  private maker = new Maker();
  private wilds = new Wilds();
  private habitat: Habitat | null = null;
  private of: World | null = null;
  private regions = REGIONS;
  private bed: Bed | null = null;
  private going = new Map<Loop, Going>();
  private wait = 0;
  private dropping = false;
  private x = 0;
  private y = 0;
  private z = 0;
  private yaw = 0;
  private around: Around = {
    woods: 0,
    open: 0,
    dry: 0,
    rock: 0,
    marsh: 0,
    sea: 999,
    still: 999,
    running: 999,
    falls: 999,
    geyser: 999,
    fire: 999,
    mill: 999,
    fair: 999,
    up: 0,
    under: 0,
    cave: false,
    in: (d: District) => nearness(d, this.x, this.z, this.regions),
    cape: 999,
    parrots: 999,
    fight: 0,
    day: FINE,
  };
  private s: Stage;
  constructor(s: Stage) {
    this.s = s;
    s.signal.addEventListener('abort', () => {
      this.maker.close();
      for (const g of this.going.values()) g.stop();
      this.going.clear();
    });
  }
  /** Each frame. `tick` is the one others are drawn at. */
  frame(dt: number, tick: number, fight: number, under: number, day: Day) {
    const w = this.s.world();
    const a = this.around;
    const { position: p, rotation: r } = this.s.field.cam;
    if (!w || document.hidden || volume('effects') === 0) return;
    if (this.of !== w) {
      this.of = w;
      this.regions = regionsOf(w);
      this.habitat = new Habitat(w);
    }
    this.x = p.x;
    this.y = p.y;
    this.z = p.z;
    this.yaw = r.y;
    a.fight = fight;
    a.under = under;
    a.day = day;
    if ((this.wait -= dt) <= 0) {
      this.wait = LOOK;
      this.look(w, this.habitat!, tick);
    }
    this.wilds.tick(dt, a, h => this.call(h));
  }
  private nearest(list: readonly { x: number; y: number; z: number }[]) {
    let d = 999;
    for (const q of list) d = Math.min(d, Math.hypot(q.x - this.x, q.y - this.y, q.z - this.z));
    return d;
  }
  /** Looks round, and turns the loops up or down to match. */
  private look(w: World, h: Habitat, tick: number) {
    const { x, y, z, around: a } = this;
    const { things } = h;
    a.up = Math.max(0, y - groundAt(w, x, z) - 2);
    a.cave = inCave(w, x, y, z);
    // The sea and the streams are down there however high up they are.
    const down = Math.max(0, y - 8) * 0.8;
    a.sea = Math.hypot(h.far('sea', x, z), Math.max(0, y - 4) * 0.8);
    a.still = Math.hypot(h.far('still', x, z), a.up);
    a.running = Math.hypot(h.far('running', x, z), Math.min(a.up, down));
    a.falls = this.nearest(things.falls);
    a.geyser = this.nearest(things.geysers);
    a.fire = this.nearest(things.fires);
    a.mill = this.nearest(things.mills);
    a.fair = this.nearest(things.carousels);
    a.parrots = this.nearest(things.parrots);
    a.cape = Math.hypot(CAPE.x - x, CAPE.z - z);
    for (const k of KINDS) a[k] = h.of(k, x, z);
    this.bed ??= bed(this.s.signal);
    const reach = outdoors(a);
    if (this.bed) {
      for (const l of LOOPS) this.loop(l, LOOPING[l](a) * (INSIDE.has(l) ? 1 : reach), h);
    }
    if (things.coaster) {
      const now = tick * TICK;
      const car = carAt(things.coaster, now);
      const falls = car.y - carAt(things.coaster, now + 0.5).y > 3;
      if (falls && !this.dropping && a.fair < 130) this.at('whee', car.x, car.y, car.z, 1);
      this.dropping = falls;
    }
  }
  private loop(l: Loop, loud: number, h: Habitat) {
    let g = this.going.get(l);
    if (loud < FAINT) {
      if (g) {
        this.going.delete(l);
        g.set(0, 0, 1);
        setTimeout(() => g!.stop(), EASE * 5000);
      }
      return;
    }
    if (!g) {
      const b = this.maker.get(l);
      if (!b) return;
      this.going.set(l, (g = new Going(this.bed!, b)));
    }
    const { x, z } = this;
    const { things } = h;
    let dx = 0;
    let dz = 0;
    let wide = 1;
    const to = (list: readonly { x: number; z: number }[], close: number) => {
      let d = Infinity;
      for (const q of list) {
        const e = Math.hypot(q.x - x, q.z - z);
        if (e < d) {
          d = e;
          dx = (q.x - x) / (e || 1);
          dz = (q.z - z) / (e || 1);
        }
      }
      wide = clamp(1 - d / close, 0.12, 1);
    };
    if (l === 'surf' || l === 'brook') {
      [dx, dz] = h.toward(l === 'surf' ? 'sea' : 'running', x, z);
      wide = clamp(1 - h.far(l === 'surf' ? 'sea' : 'running', x, z) / 40, 0.3, 1);
    } else if (l === 'falls') to(things.falls, 26);
    else if (l === 'geyser') to(things.geysers, 26);
    else if (l === 'crowd') to(things.carousels, 70);
    else if (l === 'fire') to(things.fires, 4);
    else if (l === 'mill') to(things.mills, 10);
    g.set(loud, dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw), wide);
  }
  /** Something calls, from somewhere about them, or a long way off to one side. */
  private call(h: Habitual) {
    const { off, up, loud } = HABITS[h];
    const synth = SYNTH[h];
    const turn = Math.random() * Math.PI * 2;
    if (h === 'calliope') {
      const q = this.habitat!.things.carousels[0];
      if (q) this.s.sound(calliope, q.x, q.y, q.z, 0.8, { follow: () => q });
      return;
    }
    if (!off) {
      const side = 1.4 * Math.random() - 0.7;
      const by = loud * (0.7 + 0.3 * Math.random());
      if (synth) this.s.tell(synth, side, by);
      else this.play(h as Call, sound => this.s.tell(sound, side, by));
      return;
    }
    const d = off[0] + (off[1] - off[0]) * Math.random();
    const x = this.x + Math.cos(turn) * d;
    const z = this.z + Math.sin(turn) * d;
    // Birds are over the ground where they are, and not over the head of whoever hears them.
    const y = Math.max(this.y - 12, groundAt(this.of!, x, z)) + up![0] + (up![1] - up![0]) * Math.random() + 0.4;
    if (synth) this.s.sound(synth, x, y, z, loud);
    else this.at(h as Call, x, y, z, loud * 2.2);
  }
  private at(c: Call, x: number, y: number, z: number, loud: number) {
    const spot = { x, y, z };
    const motion = { follow: () => spot };
    this.play(c, s => this.s.sound(s, x, y, z, loud, motion));
  }
  /** One of its takes, a little higher or lower than last time. Until one is made it keeps quiet. */
  private play(c: Call, how: (s: Sound) => void) {
    const take = Math.floor(Math.random() * takesOf(c));
    const b = this.maker.get(c, take) ?? made.get(`${c}${(take + 1) % takesOf(c)}`) ?? made.get(`${c}0`);
    if (b) how(k => k.sample(b, k.t, k.out));
  }
}
