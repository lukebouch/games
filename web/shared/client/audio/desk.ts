// The mixing desk: what every sound passes through on its way to the speakers.
import { CHANNELS, gainOf, volume, type Channel } from '../volume.ts';
import { Synth } from './synth.ts';

/** How loud the music is, and how loud while it is held back for a sound. */
const MUSIC = 0.5;
const DUCKED = 0.26;

/** Holds down peaks, which music and effects together can push past what speakers take. */
function limiter(c: AudioContext) {
  const hold = c.createDynamicsCompressor();
  const trim = c.createGain();
  const clip = c.createWaveShaper();
  hold.threshold.value = -3;
  hold.knee.value = 0;
  hold.ratio.value = 20;
  hold.attack.value = 0.001;
  hold.release.value = 0.1;
  // Browsers' compressors make up for what they might take away, by 0.6 of it. This takes that back, and scales for the
  // curve.
  const range = 4;
  const makeup = 10 ** ((3 * (1 - 1 / 20) * 0.6) / 20);
  trim.gain.value = 1 / makeup / range;
  // Whatever is still too loud is rounded off. It leaves everything below 0.85 alone.
  const soft = (x: number) =>
    Math.abs(x) < 0.85 ? x : Math.sign(x) * (0.85 + 0.14 * Math.tanh((Math.abs(x) - 0.85) / 0.14));
  clip.curve = Float32Array.from({ length: 4097 }, (_, i) => soft((i / 2048 - 1) * range));
  hold.connect(trim).connect(clip).connect(c.destination);
  return hold;
}

/** `gate` is the channel's volume. It is apart from the music's own gain, which ducking moves. */
type Strip = { input: GainNode; gate: GainNode };
/** Each is squashed on its own, before its volume, so that neither changes how the other sounds. */
function strip(c: AudioContext, ch: Channel, out: AudioNode): Strip {
  const input = c.createGain();
  const squash = c.createDynamicsCompressor();
  const gate = c.createGain();
  input.gain.value = 0.8;
  gate.gain.value = gainOf(volume(ch));
  squash.threshold.value = -14;
  squash.ratio.value = 8;
  squash.attack.value = 0.003;
  squash.release.value = 0.12;
  input.connect(squash).connect(gate).connect(out);
  return { input, gate };
}

/** One short echo gives the thin chip voices some space. */
function echo(c: AudioContext, out: AudioNode) {
  const room = c.createDelay(1);
  room.delayTime.value = 0.19;
  const back = c.createGain();
  const wet = c.createGain();
  back.gain.value = 0.3;
  wet.gain.value = 0.22;
  room.connect(back).connect(room);
  room.connect(wet).connect(out);
  return room;
}

export class Desk {
  readonly ctx: AudioContext;
  readonly music: GainNode;
  readonly effects: GainNode;
  readonly synth: Synth;
  private readonly strips = {} as Record<Channel, Strip>;

  constructor(c: AudioContext) {
    this.ctx = c;
    const safe = limiter(c);
    for (const ch of CHANNELS) this.strips[ch] = strip(c, ch, safe);
    this.music = c.createGain();
    this.music.gain.value = MUSIC;
    this.music.connect(this.input('music'));
    this.effects = c.createGain();
    this.effects.gain.value = 0.8;
    this.effects.connect(this.input('effects'));
    this.synth = new Synth(c, echo(c, this.music));
  }
  input(ch: Channel) {
    return this.strips[ch].input;
  }
  turnEffects() {
    this.turn('effects', volume('effects'));
  }
  turnMusic(level: number) {
    this.turn('music', level);
  }
  /** Turns the music at `t`, quickly, after whatever `turnMusic` was last told. */
  turnMusicAt(level: number, t: number) {
    this.strips.music.gate.gain.setTargetAtTime(gainOf(level), Math.max(this.ctx.currentTime, t), 0.008);
  }
  private turn(ch: Channel, level: number) {
    const { gain } = this.strips[ch].gate;
    const { currentTime } = this.ctx;
    gain.cancelScheduledValues(currentTime);
    gain.setTargetAtTime(gainOf(level), currentTime, 0.04);
  }
  /** Pulls the music back for a moment, for a sound at `t`. */
  duck(t: number) {
    const { gain } = this.music;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(DUCKED, t, 0.01);
    gain.setTargetAtTime(MUSIC, t + 0.12, 0.12);
  }
}
