// Plays the shared soundtrack and the sound effects, locked to the server's clock.
import * as M from '../music.ts';
import { audioTime, forgetAudio, forgetServer, knowsServer, measure, measured, serverNow } from './audio/clock.ts';
import { Desk } from './audio/desk.ts';
import { play } from './audio/instruments.ts';
import { hz, type Synth } from './audio/synth.ts';
import { replaying } from './replay.ts';
import { Stems, performerOf, recordingOf, type Performer } from './stems.ts';
import { musicVolume, onVolume } from './volume.ts';

export { clockSample, resetClock, serverTime } from './audio/clock.ts';

const AHEAD = 0.3;
const HIDDEN_AHEAD = 2.5; // hidden tabs wake about once a second, so they queue further ahead
let desk: Desk | null = null;
/** The desk, while it can be heard. */
const running = () => (desk?.ctx.state === 'running' ? desk : null);

// ---- setup ----
export function startAudio() {
  try {
    if (!desk) {
      desk = new Desk(new AudioContext({ latencyHint: 'interactive' }));
      setInterval(pump, 50);
    }
    void desk.ctx.resume();
  } catch {
    desk = null;
  }
}
// iOS only lets a finger start sound as it lifts.
for (const e of ['pointerdown', 'pointerup', 'keydown'])
  addEventListener(e, () => {
    if (desk && desk.ctx.state !== 'running') void desk.ctx.resume();
  });
document.addEventListener('visibilitychange', () => pump());
onVolume(() => {
  if (!desk) return;
  desk.turnEffects();
  pump(); // sees to the music
});

/**
 * Somewhere for a game to keep sounds that never stop, such as engines. Silent while the page is hidden, since nothing
 * is steering them then.
 */
export type Bed = { ctx: AudioContext; out: GainNode; noise: AudioBuffer };
export function bed(signal: AbortSignal): Bed | null {
  const d = running();
  if (!d || signal.aborted) return null;
  const c = d.ctx;
  const out = c.createGain();
  const seen = () => out.gain.setTargetAtTime(document.hidden ? 0 : 1, c.currentTime, 0.05);
  out.gain.value = 0;
  out.connect(d.input('effects'));
  seen();
  document.addEventListener('visibilitychange', seen, { signal });
  signal.addEventListener(
    'abort',
    () => {
      out.gain.cancelScheduledValues(c.currentTime);
      out.gain.setTargetAtTime(0, c.currentTime, 0.03);
      setTimeout(() => out.disconnect(), 300);
    },
    { once: true },
  );
  return { ctx: c, out, noise: d.synth.noise };
}

// ---- music ----
/** One cue being played: `next` is the step to queue next, and `until` the server time the next cue takes over. */
type Bus = { cue: M.Cue; gain: GainNode; next: number; until: number; stems?: Performer };
let cues: M.Cue[] = [];
const buses = new Map<string, Bus>();
const key = (c: M.Cue) => `${c.mode},${c.seed},${c.start}`;

let intensity = 0;
/**
 * How much of a recorded song is heard, 0 to 1: at 0 only its quietest layer, at 1 all of it. It eases to it, so this
 * may be called every frame. Songs played from notes ignore it. A game that sets it puts it back to 0 as it closes.
 */
export function setIntensity(n: number) {
  intensity = Math.max(0, Math.min(1, n));
}
export function setCues(c: M.Cue[]) {
  cues = c;
  pump();
}
export function stopMusic() {
  cues = [];
  forgetServer();
  if (desk) stopBuses(desk.ctx, () => true);
}
function stopBuses({ currentTime }: AudioContext, which: (key: string) => boolean) {
  for (const [k, { stems, gain }] of buses) {
    if (!which(k)) continue;
    stems?.stop();
    gain.gain.cancelScheduledValues(currentTime);
    gain.gain.setTargetAtTime(0, currentTime, 0.008);
    setTimeout(() => gain.disconnect(), 300);
    buses.delete(k);
  }
}
/** The level the music is on its way to, and what that was last worked out from. */
let heading = -1;
let gated = '';
/**
 * Sets how loud the music is for the cue now playing, and turns it as the next one starts, so that nothing of either is
 * heard at the other's level.
 */
function gateMusic(d: Desk, now: number, horizon: number) {
  const next = cues.find(c => c.start > now && c.start <= horizon);
  const level = musicVolume(M.cueAt(cues, now)?.mode);
  const then = next ? musicVolume(next.mode) : level;
  const turns = next && then !== level;
  const id = turns ? `${level},${then},${next.start}` : `${level}`;
  if (id === gated) return;
  gated = id;
  if (!turns && level === heading) return;
  d.turnMusic(level);
  if (turns) d.turnMusicAt(then, audioTime(next.start)! - 0.03);
  heading = then;
}
/** Keeps the music queued a little way ahead. */
function pump() {
  const d = running();
  if (!d) {
    forgetAudio();
    return;
  }
  measure(d.ctx);
  if (!knowsServer()) return;
  const now = serverNow();
  const live = new Set<string>();
  const horizon = now + (document.hidden ? HIDDEN_AHEAD : AHEAD) + (d.ctx.outputLatency || 0);
  gateMusic(d, now, horizon);
  cues.forEach((cue, i) => {
    const end = cues[i + 1]?.start ?? Infinity;
    if (cue.start > horizon || end <= now) return;
    live.add(key(cue));
    const bus = busFor(cue, d, now);
    endAt(bus, end, d.ctx);
    if (!perform(bus, d.ctx)) queue(bus, d, now, Math.min(horizon, end - 0.001));
  });
  stopBuses(d.ctx, k => !live.has(k));
}
function busFor(cue: M.Cue, { ctx, music }: Desk, now: number) {
  let bus = buses.get(key(cue));
  if (!bus) {
    const gain = ctx.createGain();
    gain.connect(music);
    bus = { cue, gain, next: Math.max(0, Math.floor((now - cue.start) / M.stepLen(cue))), until: Infinity };
    buses.set(key(cue), bus);
  }
  return bus;
}
/** Notes may already be queued past the point where the next cue takes over. */
function endAt(bus: Bus, end: number, { currentTime }: AudioContext) {
  if (bus.until === end) return;
  bus.until = end;
  const { gain } = bus.gain;
  gain.cancelScheduledValues(0);
  gain.setValueAtTime(1, currentTime);
  if (end < Infinity) gain.setTargetAtTime(0, Math.max(currentTime, audioTime(end)! - 0.005), 0.008);
}
/** Plays it as a recording, or as the game makes it. False for a song that is played from its notes. */
function perform(bus: Bus, ctx: AudioContext) {
  const { cue, gain } = bus;
  // A game's recordings are known once it has loaded, which may be after its music has begun.
  const recording = bus.stems ? undefined : recordingOf(cue);
  if (recording) bus.stems = new Stems(ctx, recording, gain, intensity);
  bus.stems ??= performerOf(cue)?.(cue, ctx, gain);
  bus.stems?.keep(audioTime(cue.start)!, intensity, musicVolume(cue.mode) > 0);
  return !!bus.stems;
}
/** Queues the notes that begin before server time `until`. */
function queue(bus: Bus, { ctx, synth }: Desk, now: number, until: number) {
  const { cue, gain } = bus;
  const step = M.stepLen(cue);
  // Long gaps (sleep, suspended audio) are skipped, never caught up.
  bus.next = Math.max(bus.next, Math.floor((now - cue.start) / step) - 1);
  for (; M.stepTime(cue, bus.next) < until; bus.next++) {
    const t = audioTime(M.stepTime(cue, bus.next))!;
    if (t < ctx.currentTime - 0.04) continue;
    for (const n of M.notes(cue, bus.next)) play(synth, n, Math.max(t, ctx.currentTime), step, gain);
  }
}

// ---- effects ----
/**
 * What a game draws its sounds with. `n` gives notes of the chord now playing, and `step` those of the scale up from
 * its root; `sample` plays a buffer, faster or slower by `rate`; `duck` pulls the music back for a moment.
 */
export type Kit = {
  t: number;
  out: AudioNode;
  n: (i: number) => number;
  step: (i: number) => number;
  tone: Synth['tone'];
  hiss: Synth['hiss'];
  sample: (buffer: AudioBuffer, at: number, out: AudioNode, rate?: number) => void;
  noise: AudioBuffer;
  crunch: AudioBuffer;
  duck: () => void;
};
/** Provides a custom effects path and releases it after the last scheduled voice. */
type EffectRoute = (ctx: AudioContext, fx: GainNode) => { input: AudioNode; release: () => void };
/** From left (-1) to right (1). */
const panned =
  (placement: number): EffectRoute =>
  (ctx, fx) => {
    const pan = ctx.createStereoPanner();
    pan.pan.value = placement * 0.6;
    pan.connect(fx);
    return { input: pan, release: () => pan.disconnect() };
  };
/** Plays a moment after server time `clock`. Numeric placement pans from left (-1) to right (1). */
export function effect(sound: (k: Kit) => void, clock: number, placement: number | EffectRoute = 0) {
  const d = running();
  if (!d || replaying()) return;
  const { ctx, synth } = d;
  if (!measured()) measure(ctx);
  const at = clock + M.LEAD;
  const t = Math.max(audioTime(at) ?? 0, ctx.currentTime);
  const cue = M.cueAt(cues, at);
  const route = typeof placement === 'number' ? panned(placement) : placement;
  const { input, release } = route(ctx, d.effects);
  // Kept connected until its last voice has finished, so a long sound, such as a slow reload, isn't cut off.
  let end = t;
  const lasts = (until: number) => {
    end = Math.max(end, until);
  };
  sound({
    t,
    out: input,
    n: i => hz(M.chordTone(cue, at, i)),
    step: i => hz(M.scaleTone(cue, at, i)),
    tone: v => {
      lasts(v.t + Math.max(0.02, v.len) + 0.01);
      return synth.tone(v);
    },
    hiss: (buf, from, len, ...rest) => {
      lasts(from + len);
      synth.hiss(buf, from, len, ...rest);
    },
    sample: (buffer, from, out, rate = 1) => {
      const source = out.context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      source.connect(out);
      source.onended = () => source.disconnect();
      source.start(from);
      lasts(from + buffer.duration / rate);
    },
    noise: synth.noise,
    crunch: synth.crunch,
    duck: () => d.duck(t),
  });
  setTimeout(release, (end - ctx.currentTime) * 1000 + 500);
}
export const joinSound = ({ t, out, n, tone }: Kit) =>
  [0, 1, 2, 3].forEach(i => tone({ wave: 'p25', from: n(i + 3), t: t + i * 0.07, len: 0.12, vol: 0.2, out }));
/** Button blip: only the person who clicked hears it. */
export function click() {
  const d = running();
  if (!d) return;
  const cue = M.cueAt(cues, serverNow());
  const t = d.ctx.currentTime;
  [3, 5].forEach((i, k) =>
    d.synth.tone({
      wave: 'p25',
      from: hz(M.chordTone(cue, serverNow(), i)),
      t: t + k * 0.05,
      len: 0.08,
      vol: 0.16,
      out: d.effects,
    }),
  );
}
