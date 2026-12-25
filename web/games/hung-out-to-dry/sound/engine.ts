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
type Loops = NonNullable<ReturnType<typeof loops>>;

let hushed = 0;
/** What goes on makes way, for this many seconds, for something that matters more. */
export const quieten = (seconds: number) => {
  hushed = performance.now() / 1000 + seconds;
};
export const quiet = () => performance.now() / 1000 < hushed;

/** The parts any of these are made of. */
export function parts({ ctx }: Bed) {
  return {
    gain: (v = 0) => {
      const g = ctx.createGain();
      g.gain.value = v;
      return g;
    },
    pass: (type: BiquadFilterType, f: number, q = 0.7) => {
      const n = ctx.createBiquadFilter();
      n.type = type;
      n.frequency.value = f;
      n.Q.value = q;
      return n;
    },
    loop: (b: AudioBuffer, at = 0, rate = 1) => {
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.loop = true;
      s.playbackRate.value = rate;
      s.start(0, at);
      return s;
    },
    to: (p: AudioParam, x: number, s = 0.1) => {
      p.setTargetAtTime(x, ctx.currentTime, s);
    },
  };
}
/** One engine: how fast it goes round, how hard it works, how clearly it is heard. */
export function motor(b: Bed, { engine }: Loops, at: number) {
  const { gain, pass, loop, to } = parts(b);
  const src = loop(engine, at);
  const split = b.ctx.createChannelSplitter(2);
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
    set(rate: number, work: number, clear: number, s = 0.1) {
      to(src.playbackRate, rate, s);
      to(easy.gain, 1 - 0.75 * work, s);
      to(hard.gain, 0.95 * work, s);
      to(low.frequency, clear, s);
    },
  };
}

/** Seconds between adjustments. Any oftener only fills the timeline. */
const EVERY = 0.04;
type Parts = {
  b: Bed;
  to: ReturnType<typeof parts>['to'];
  motor: ReturnType<typeof motor>;
  lope: OscillatorNode;
  heave: GainNode;
  wind: GainNode;
  rush: BiquadFilterNode;
  wires: GainNode;
  sing: BiquadFilterNode;
  flap: GainNode;
  cloth: AudioBufferSourceNode;
  stop: () => void;
};
export class Engine {
  private p: Parts | null = null;
  private signal: AbortSignal;
  /** The nose: up is more. Set by whoever knows. */
  pitch = 0;
  /** How much has changed of late. Flying along steadily, the engine settles back, as ears do. */
  private stir = 1;
  private rate = 0.8;
  private work = 0;
  private last = 0;
  constructor(signal: AbortSignal) {
    this.signal = signal;
    signal.addEventListener('abort', () => this.p?.stop());
  }
  private start() {
    const made = loops();
    const b = made && bed(this.signal);
    if (!b) return;
    const { gain, pass, loop, to } = parts(b);
    const m = motor(b, made, 0);
    const body = gain(1);
    const heave = gain();
    const lope = b.ctx.createOscillator();
    // With a heavy line it labours, round and round.
    lope.frequency.value = FIRING / 7;
    lope.connect(heave).connect(body.gain);
    lope.start();
    m.out.connect(body).connect(b.out);
    const src = loop(made.air);
    const rush = pass('bandpass', 500, 0.6);
    const wind = gain();
    const sing = pass('bandpass', 700, 26);
    const wires = gain();
    const cloth = loop(made.flaps);
    const flap = gain();
    src.connect(rush).connect(wind).connect(b.out);
    src.connect(sing).connect(wires).connect(b.out);
    cloth
      .connect(pass('lowpass', 2600, 0.5))
      .connect(flap)
      .connect(b.out);
    this.p = {
      b,
      to,
      motor: m,
      lope,
      heave,
      wind,
      rush,
      wires,
      sing,
      flap,
      cloth,
      stop: () => {
        for (const n of [m.src, src, cloth, lope]) n.stop();
      },
    };
  }
  /**
   * `v` is 1 at a cruise, and nothing is heard at 0. `n` is how much is on the line. `idle` is before the start,
   * turning over slowly.
   */
  set(v: number, boost: boolean, n: number, idle = false) {
    const now = performance.now() / 1000;
    const dt = Math.min(0.2, now - this.last);
    if (dt < EVERY) return;
    this.last = now;
    if (!this.p && v) this.start();
    const p = this.p;
    if (!p) return;
    const { to } = p;
    const heavy = clamp(n / 22, 0, 1);
    const up = clamp(this.pitch * 1.4, 0, 1);
    const down = clamp(-this.pitch * 1.4, 0, 1);
    const hush = quiet() ? 0.3 : 1;
    // Climbing and hauling hold it back and work it harder. Diving lets it run.
    const rate =
      (0.98 - (idle ? 0.34 : 0) + 0.12 * (v - 1) + (boost ? 0.24 : 0) - 0.08 * up - 0.1 * heavy + 0.05 * down) *
      (1 + 0.012 * Math.sin(now * 0.9) + 0.009 * Math.sin(now * 2.3));
    const work = clamp(0.1 + (boost ? 0.62 : 0) + 0.5 * up + 0.3 * heavy - 0.1 * down, 0, 1);
    this.stir = clamp(
      this.stir + (Math.abs(rate - this.rate) * 5 + Math.abs(work - this.work) * 2.4) - (dt * this.stir) / 3.2,
      0,
      1,
    );
    this.rate = rate;
    this.work = work;
    // Quick to pick up and slow to wind down.
    const slow = boost ? 0.13 : 0.5;
    p.motor.set(v ? rate : 0.6, work, 720 + 1700 * work + 500 * Math.max(0, v - 1), slow);
    to(
      p.motor.out.gain,
      v ? hush * (idle ? 0.07 : 0.075 + 0.04 * this.stir + 0.035 * work) * (1 - 0.3 * down) : 0,
      hush < 1 ? 0.02 : 0.15,
    );
    to(p.heave.gain, 0.05 + 0.26 * heavy, 0.3);
    to(p.lope.frequency, (FIRING / 7) * rate, 0.2);
    const fast = v * (1 + 0.35 * down);
    const rush = clamp((fast - 0.7) / 1.1, 0, 1);
    to(p.wind.gain, v ? hush * (0.014 + 0.13 * rush ** 1.6) : 0, 0.25);
    to(p.rush.frequency, 320 + 900 * rush, 0.25);
    to(p.wires.gain, v ? hush * 0.09 * clamp((fast - 1.12) / 0.6, 0, 1) : 0, 0.35);
    to(p.sing.frequency, 460 + 330 * fast, 0.3);
    to(p.flap.gain, v ? hush * 0.26 * Math.sqrt(Math.min(1, n / 18)) : 0, 0.2);
    to(p.cloth.playbackRate, 0.55 + 0.45 * v, 0.2);
  }
}
