// Makes the sounds of the soundtrack and the effects: tones, and bursts of noise.
export type Tone = {
  wave: string;
  from: number;
  to?: number;
  t: number;
  len: number;
  vol: number;
  out: AudioNode;
  hold?: boolean;
  vibrato?: boolean;
};
export type Filter = [type: BiquadFilterType, from: number, to?: number];
export type Amps = { left: AudioNode; right: AudioNode; lead: AudioNode };

/** The frequency of a MIDI note. */
export const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** A second of noise that only changes every `hold` samples: the longer, the rougher. */
function rough(c: AudioContext, hold: number) {
  const b = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0, v = 0; i < d.length; i++) {
    if (i % hold === 0) v = Math.random() < 0.5 ? -1 : 1;
    d[i] = v;
  }
  return b;
}
/** The square wave of an old games console, up for `duty` of each cycle. */
function pulse(c: AudioContext, duty: number) {
  const n = 24;
  const im = new Float32Array(n);
  const re = new Float32Array(n);
  for (let h = 1; h < n; h++) {
    re[h] = (2 / (h * Math.PI)) * Math.sin(2 * Math.PI * h * duty);
    im[h] = (2 / (h * Math.PI)) * (1 - Math.cos(2 * Math.PI * h * duty));
  }
  return c.createPeriodicWave(re, im);
}

/** Everything below `low` and above `high`, in Hz, is cut. */
type Amp = { drive: number; vol: number; pan: number; low: number; high: number };
function amp(c: BaseAudioContext, out: AudioNode, { drive, vol, pan, low, high }: Amp) {
  const into = c.createGain();
  const shape = c.createWaveShaper();
  const cut = c.createBiquadFilter();
  const bite = c.createBiquadFilter();
  const cab = c.createBiquadFilter();
  const side = c.createStereoPanner();
  const g = c.createGain();
  shape.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(drive * (i / 512 - 1)));
  shape.oversample = '2x';
  cut.type = 'highpass';
  cut.frequency.value = low;
  bite.type = 'peaking';
  bite.frequency.value = 1700;
  bite.gain.value = 4;
  bite.Q.value = 0.8;
  cab.type = 'lowpass';
  cab.frequency.value = high;
  cab.Q.value = 0.9;
  side.pan.value = pan;
  g.gain.value = vol;
  into.connect(shape).connect(cut).connect(bite).connect(cab).connect(side).connect(g).connect(out);
  return into;
}

export class Synth {
  readonly noise: AudioBuffer;
  readonly crunch: AudioBuffer;
  /** What is also sent here comes back as an echo. */
  readonly room: AudioNode;
  private readonly ctx: AudioContext;
  private readonly waves: Record<string, PeriodicWave>;
  private readonly amps = new WeakMap<AudioNode, Amps>();

  constructor(c: AudioContext, room: AudioNode) {
    this.ctx = c;
    this.room = room;
    this.noise = rough(c, 2);
    this.crunch = rough(c, Math.round(c.sampleRate / 3000));
    this.waves = { p12: pulse(c, 0.125), p25: pulse(c, 0.25), p50: pulse(c, 0.5) };
  }

  tone({ wave, from, to, t, len, vol, out, hold, vibrato }: Tone) {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    if (this.waves[wave]) o.setPeriodicWave(this.waves[wave]);
    else o.type = wave as OscillatorType;
    o.frequency.setValueAtTime(from, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    if (vibrato && len > 0.25) {
      const l = c.createOscillator();
      const a = c.createGain();
      l.frequency.value = 6;
      a.gain.setValueAtTime(0, t);
      a.gain.linearRampToValueAtTime(14, t + len);
      l.connect(a).connect(o.detune);
      l.start(t);
      l.stop(t + len);
    }
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    if (hold) g.gain.setValueAtTime(vol * 0.8, t + Math.max(0.005, len - 0.03));
    g.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.02, len));
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + Math.max(0.02, len) + 0.01);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
    return g;
  }

  hiss(buf: AudioBuffer, t: number, len: number, vol: number, out: AudioNode, filter?: Filter) {
    const c = this.ctx;
    const n = c.createBufferSource();
    const g = c.createGain();
    n.buffer = buf;
    n.loop = true;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    if (filter) {
      const f = c.createBiquadFilter();
      f.type = filter[0];
      f.frequency.setValueAtTime(filter[1], t);
      if (filter[2]) f.frequency.exponentialRampToValueAtTime(filter[2], t + len);
      n.connect(f).connect(g);
    } else {
      n.connect(g);
    }
    g.connect(out);
    n.start(t, Math.random() * 0.5);
    n.stop(t + len);
    n.onended = () => {
      n.disconnect();
      g.disconnect();
    };
  }

  /**
   * Guitar amps, made for each song that has guitars: a hard-driven one at either side for the riff, and a smoother one
   * for the lead.
   */
  ampsFor(out: AudioNode): Amps {
    const made = this.amps.get(out);
    if (made) return made;
    const amps = {
      left: amp(this.ctx, out, { drive: 9, vol: 0.17, pan: -0.75, low: 85, high: 3600 }),
      right: amp(this.ctx, out, { drive: 9, vol: 0.17, pan: 0.75, low: 85, high: 3900 }),
      lead: amp(this.ctx, out, { drive: 4, vol: 0.24, pan: 0, low: 250, high: 4600 }),
    };
    this.amps.set(out, amps);
    return amps;
  }
}
