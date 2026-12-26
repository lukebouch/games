// What goes on as long as you fly: the engine, the wind past it, and your line flapping behind.
import { FIRING } from './foley.ts';
import { one } from './shelf.ts';
import { bed, type Bed } from '../../../shared/client/audio.ts';
import { clamp } from '../../../kit/math.ts';

/** What loops, once it is made. The engine is easy on one side and working hard on the other. */
export const loops = () => {
  const engine = one('engine');
  const air = one('air');
  const flaps = one('flaps');
  return engine && air && flaps && { engine, air, flaps };
};
export type Loops = NonNullable<ReturnType<typeof loops>>;

let hushed = 0;
/** What goes on makes way, for this many seconds, for something that matters more. */
export const quieten = (seconds: number) => {
  hushed = performance.now() / 1000 + seconds;
};
export const quiet = () => performance.now() / 1000 < hushed;

/** The parts any of these are made of. */
export function parts({ ctx }: Bed) {
  return {
    gain: (vol = 0) => {
      const node = ctx.createGain();
      node.gain.value = vol;
      return node;
    },
    pass: (type: BiquadFilterType, hz: number, q: number) => {
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = hz;
      filter.Q.value = q;
      return filter;
    },
    /** From `at` seconds in. */
    loop: (buffer: AudioBuffer, at = 0) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.playbackRate.value = 1;
      source.start(0, at);
      return source;
    },
    /** Takes something most of the way to `x` in so many seconds. */
    to: (param: AudioParam, x: number, seconds: number) => {
      param.setTargetAtTime(x, ctx.currentTime, seconds);
    },
  };
}
/** One engine, from `at` seconds into the loop. */
export function motor(bed: Bed, { engine }: Loops, at: number) {
  const { gain, pass, loop, to } = parts(bed);
  const src = loop(engine, at);
  const split = bed.ctx.createChannelSplitter(2);
  const easy = gain(1);
  const hard = gain();
  const low = pass('lowpass', 900, 0.5);
  const out = gain();
  src.connect(split);
  split.connect(easy, 0).connect(low);
  split.connect(hard, 1).connect(low);
  low.connect(out);
  return {
    src,
    out,
    /** How fast it goes round, how hard it works and how clearly it is heard, in so many seconds. */
    set(rate: number, work: number, clear: number, seconds: number) {
      to(src.playbackRate, rate, seconds);
      to(easy.gain, 1 - 0.75 * work, seconds);
      to(hard.gain, 0.95 * work, seconds);
      to(low.frequency, clear, seconds);
    },
  };
}

/** Seconds between adjustments. Any oftener only fills the timeline. */
const EVERY = 0.04;
/** What is heard of your own plane, all wired up. */
class Cockpit {
  private to: ReturnType<typeof parts>['to'];
  private motor: ReturnType<typeof motor>;
  /** Round and round, louder and quieter, as it labours with a heavy line. */
  private lope: { rate: OscillatorNode; gain: GainNode };
  private wind: { gain: GainNode; pass: BiquadFilterNode };
  private wires: { gain: GainNode; pass: BiquadFilterNode };
  private flaps: { gain: GainNode; source: AudioBufferSourceNode };
  private air: AudioBufferSourceNode;
  constructor(bed: Bed, made: Loops) {
    const { ctx, out } = bed;
    const { gain, pass, loop, to } = parts(bed);
    this.to = to;
    this.motor = motor(bed, made, 0);
    const body = gain(1);
    this.lope = { gain: gain(), rate: ctx.createOscillator() };
    this.lope.rate.frequency.value = FIRING / 7;
    this.lope.rate.connect(this.lope.gain).connect(body.gain);
    this.lope.rate.start();
    this.motor.out.connect(body).connect(out);
    this.air = loop(made.air);
    this.wind = { pass: pass('bandpass', 500, 0.6), gain: gain() };
    this.wires = { pass: pass('bandpass', 700, 26), gain: gain() };
    this.flaps = { source: loop(made.flaps), gain: gain() };
    this.air.connect(this.wind.pass).connect(this.wind.gain).connect(out);
    this.air.connect(this.wires.pass).connect(this.wires.gain).connect(out);
    this.flaps.source
      .connect(pass('lowpass', 2600, 0.5))
      .connect(this.flaps.gain)
      .connect(out);
  }
  stop() {
    for (const source of [this.motor.src, this.air, this.flaps.source, this.lope.rate]) source.stop();
  }
  /** `stir` is how much has changed of late, 0 to 1. */
  hear({ v, boost, many, idle }: Running, { rate, work, heavy, down }: Load, stir: number) {
    const { to } = this;
    const hush = quiet() ? 0.3 : 1;
    const vol = v ? hush : 0;
    // Quick to pick up and slow to wind down.
    this.motor.set(v ? rate : 0.6, work, 720 + 1700 * work + 500 * Math.max(0, v - 1), boost ? 0.13 : 0.5);
    const loud = idle ? 0.07 : 0.075 + 0.04 * stir + 0.035 * work;
    to(this.motor.out.gain, vol * loud * (1 - 0.3 * down), hush < 1 ? 0.02 : 0.15);
    to(this.lope.gain.gain, 0.05 + 0.26 * heavy, 0.3);
    to(this.lope.rate.frequency, (FIRING / 7) * rate, 0.2);
    const fast = v * (1 + 0.35 * down);
    const rush = clamp((fast - 0.7) / 1.1, 0, 1);
    to(this.wind.gain.gain, vol * (0.014 + 0.13 * rush ** 1.6), 0.25);
    to(this.wind.pass.frequency, 320 + 900 * rush, 0.25);
    to(this.wires.gain.gain, vol * 0.09 * clamp((fast - 1.12) / 0.6, 0, 1), 0.35);
    to(this.wires.pass.frequency, 460 + 330 * fast, 0.3);
    to(this.flaps.gain.gain, vol * 0.26 * Math.sqrt(Math.min(1, many / 18)), 0.2);
    to(this.flaps.source.playbackRate, 0.55 + 0.45 * v, 0.2);
  }
}
/** How a plane is flown. */
type Running = {
  /** How fast it goes: 1 at a cruise, and nothing is heard at 0. */
  v: number;
  boost: boolean;
  /** How much is on the line. */
  many: number;
  /** Before the start, turning over slowly. */
  idle: boolean;
};
/** What that asks of the engine: how fast it goes round and how hard it works, and why. */
type Load = { rate: number; work: number; heavy: number; down: number };
/** Climbing and hauling hold it back and work it harder. Diving lets it run. `pitch` is how far up its nose is. */
function load({ v, boost, many, idle }: Running, pitch: number, now: number): Load {
  const heavy = clamp(many / 22, 0, 1);
  const up = clamp(pitch * 1.4, 0, 1);
  const down = clamp(-pitch * 1.4, 0, 1);
  const steady = 0.98 - (idle ? 0.34 : 0) + 0.12 * (v - 1) + (boost ? 0.24 : 0) - 0.08 * up - 0.1 * heavy + 0.05 * down;
  const wander = 1 + 0.012 * Math.sin(now * 0.9) + 0.009 * Math.sin(now * 2.3);
  const work = clamp(0.1 + (boost ? 0.62 : 0) + 0.5 * up + 0.3 * heavy - 0.1 * down, 0, 1);
  return { rate: steady * wander, work, heavy, down };
}
export class Engine {
  private playing: Cockpit | null = null;
  private signal: AbortSignal;
  /** The nose: up is more. Set by whoever knows. */
  pitch = 0;
  /** How much has changed of late. Flying along steadily, the engine settles back, as ears do. */
  private stir = 1;
  private was = { rate: 0.8, work: 0 };
  private last = 0;
  constructor(signal: AbortSignal) {
    this.signal = signal;
    signal.addEventListener('abort', () => this.playing?.stop());
  }
  private start() {
    const made = loops();
    const out = made && bed(this.signal);
    if (out) this.playing = new Cockpit(out, made);
  }
  /** Every frame. */
  set(running: Running) {
    const now = performance.now() / 1000;
    const dt = Math.min(0.2, now - this.last);
    if (dt < EVERY) return;
    this.last = now;
    if (!this.playing && running.v) this.start();
    if (!this.playing) return;
    const asked = load(running, this.pitch, now);
    const change = Math.abs(asked.rate - this.was.rate) * 5 + Math.abs(asked.work - this.was.work) * 2.4;
    this.stir = clamp(this.stir + change - (dt * this.stir) / 3.2, 0, 1);
    this.was = asked;
    this.playing.hear(running, asked, this.stir);
  }
}
