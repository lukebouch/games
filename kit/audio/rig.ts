// What a game's rig of sounds that go on for as long as it is on screen is made of: engines (engine.ts) and noise shaped into
// hiss, rumble and puffs. All of it stops soon after `signal`. Browser only.
import type { Bed } from '../../shared/client/audio.ts';

/** An engine as it plays: each loop through a gain of its own, into a lowpass `tone`, its `level`, and `side`, which pans it. */
export type Voice = { sources: AudioBufferSourceNode[]; gains: GainNode[]; tone: BiquadFilterNode; level: GainNode; side: StereoPannerNode };
/** A steady hiss, shaped by `f`, at a loudness of `g`. */
export type Wash = { f: BiquadFilterNode; g: AudioParam };

export function sounds({ ctx: c, out, noise }: Bed, signal: AbortSignal) {
  const playing = new Set<AudioScheduledSourceNode>();
  /** Glides toward `v`, over about `slow` seconds. */
  const set = (p: AudioParam, v: number, slow = 0.03) => p.setTargetAtTime(v, c.currentTime, slow);
  const start = <N extends AudioScheduledSourceNode>(n: N) => { playing.add(n); n.start(); return n; };
  const end = (n: AudioScheduledSourceNode) => { playing.delete(n); n.stop(); n.disconnect(); };
  signal.addEventListener('abort', () => setTimeout(() => { for (const n of playing) end(n); }, 300), { once: true });

  /** An engine, silent until it is turned. `loops` are its buffers, as `blend` mixes them; `q` is how much its tone rings. */
  function voice(loops: readonly AudioBuffer[], q: number): Voice {
    const tone = c.createBiquadFilter(), level = c.createGain(), side = c.createStereoPanner();
    tone.type = 'lowpass'; tone.frequency.value = 600; tone.Q.value = q; level.gain.value = 0;
    tone.connect(level).connect(side).connect(out);
    const gains = loops.map(() => { const g = c.createGain(); g.gain.value = 0; g.connect(tone); return g; });
    const sources = loops.map((b, i) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(gains[i]); return start(s); });
    return { sources, gains, tone, level, side };
  }
  /** Plays each loop, made at the speeds in `rpms`, as fast as an engine at `rpm` with its own `note`, as loud as `parts` says. */
  function turn(v: Voice, rpms: readonly number[], rpm: number, note: number, parts: readonly number[]) {
    v.sources.forEach((s, i) => { set(s.playbackRate, rpm * note / rpms[i], 0.02); set(v.gains[i].gain, parts[i]); });
  }
  /** An engine gone for good. */
  function quiet(v: Voice) { v.sources.forEach(end); v.side.disconnect(); }

  /** A steady hiss to be shaped, silent until it is turned up. `panned` gives it a `pan` of its own. */
  function wash(type: BiquadFilterType, hz: number, q?: number): Wash;
  function wash(type: BiquadFilterType, hz: number, q: number, panned: true): Wash & { pan: AudioParam };
  function wash(type: BiquadFilterType, hz: number, q = 0.7, panned = false) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.value = 0;
    const into = s.connect(f).connect(g);
    if (!panned) { into.connect(out); start(s); return { f, g: g.gain }; }
    const pan = c.createStereoPanner();
    into.connect(pan).connect(out); start(s);
    return { f, g: g.gain, pan: pan.pan };
  }
  /** One noise, gone as soon as it is made: a filter sweeping `from` `to` while it dies away over `len` seconds. Panned only if `pan` is given. */
  function puff(type: BiquadFilterType, from: number, to: number, len: number, vol: number, after = 0, pan?: number) {
    const t = c.currentTime + after, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noise; f.type = type; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    let last: AudioNode = s.connect(f).connect(g);
    if (pan !== undefined) { const p = c.createStereoPanner(); p.pan.value = pan; last = last.connect(p); }
    last.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len);
    s.onended = () => { s.disconnect(); last.disconnect(); };
  }
  return { set, start, end, voice, turn, quiet, wash, puff };
}
