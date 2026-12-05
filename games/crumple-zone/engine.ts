// Everything in the arena that sounds for as long as it goes on: each car's engine, fire, boiling radiator, scraping and skidding,
// fainter the further off it is, and for the car being followed, the road, mud and metal dragging under it. One-off sounds are in sounds.ts.
import type { Bed } from '../../shared/client/audio.ts';
import { random } from '../../shared/music.ts';
import { clamp } from '../../kit/math.ts';

export const IDLE_RPM = 700, REDLINE = 5200;
/** An old three-speed automatic: the fastest each gear goes, in metres a second. Reverse has one. */
const GEARS = [8.5, 15, 24];
const SHIFT = 0.22;

/** Turns how a car moves into how its engine turns. Only the sound depends on it. */
class Gearbox {
  gear = 0; rpm = IDLE_RPM; load = 0;
  private shifting = 0;
  step(v: number, gas: number, air: boolean, running: boolean, dt: number): 'up' | 'down' | null {
    const s = Math.abs(v);
    let did: 'up' | 'down' | null = null;
    this.shifting = Math.max(0, this.shifting - dt);
    if (v < -0.5) this.gear = 0;
    else if (!this.shifting && !air) {
      if (this.gear < GEARS.length - 1 && s > GEARS[this.gear] * 0.92) { this.gear++; this.shifting = SHIFT; did = 'up'; }
      else if (this.gear > 0 && s < GEARS[this.gear - 1] * 0.7) { this.gear--; this.shifting = SHIFT / 2; did = 'down'; }
    }
    // The torque converter slips, so the engine revs ahead of the wheels when floored.
    const top = v < -0.5 ? 9 : GEARS[this.gear], slip = gas * (this.gear === 0 ? 0.45 : 0.18);
    let want = !running ? 0 : air ? (gas ? REDLINE * 0.95 : IDLE_RPM) : IDLE_RPM + (REDLINE - IDLE_RPM) * Math.min(1.05, s / top + slip);
    if (this.shifting) want *= 0.82;
    this.rpm += (want - this.rpm) * (1 - Math.exp(-dt * (running ? 9 : 2.5)));
    this.load += ((gas && !this.shifting ? gas : 0) - this.load) * (1 - Math.exp(-dt * 12));
    return did;
  }
}

/** The speeds the engine is recorded at. Those between are the nearest two, sped up or slowed down and mixed. */
const LOOPS = [900, 2100, 4200];
function mix(rpm: number): number[] {
  const at = Math.log(clamp(rpm, LOOPS[0], LOOPS[2])), [a, b, c] = LOOPS.map(Math.log), low = at < b, f = (low ? (at - a) / (b - a) : (at - b) / (c - b)) * Math.PI / 2;
  return low ? [Math.cos(f), Math.sin(f), 0] : [0, Math.cos(f), Math.sin(f)];
}
// A tired V8 with the mufflers cut off: uneven, loose and loud.
const BANK = [0, 1, 0, 0, 1, 0, 1, 1];
function engineLoop(rate: number, rpm: number, rnd: () => number): Float32Array<ArrayBuffer> {
  const gap = rate * 120 / rpm / BANK.length, cycles = Math.max(6, Math.round(0.9 * rpm / 120)), n = Math.round(gap * BANK.length * cycles), d = new Float32Array(n);
  const strength = BANK.map(() => 0.7 + rnd() * 0.6), tail = Math.round(rate * 0.07);
  for (let b = 0; b < BANK.length * cycles; b++) {
    const cyl = b % BANK.length, side = BANK[cyl], at = Math.round(b * gap + (rnd() - 0.5) * gap * 0.1), g = strength[cyl] * (0.8 + rnd() * 0.4);
    let grit = 0;
    for (let i = 0; i < tail; i++) {
      const t = i / rate;
      grit += (rnd() * 2 - 1 - grit) * 0.35;
      const thump = Math.sin(6.2832 * (side ? 62 : 71) * t) * Math.exp(-t * 48), pipe = Math.sin(6.2832 * (side ? 160 : 182) * t) * Math.exp(-t * 80), rattle = Math.sin(6.2832 * (side ? 430 : 470) * t) * Math.exp(-t * 150);
      d[(at + i + n) % n] += g * Math.min(1, i / (rate * 0.0006)) * (thump + pipe * 0.7 + rattle * 0.35 + grit * 1.1 * Math.exp(-t * 110));
    }
  }
  let sum = 0;
  for (const x of d) sum += x;
  const mean = sum / n;
  let sq = 0;
  for (let i = 0; i < n; i++) sq += (d[i] -= mean) ** 2;
  const drive = 1.6 / Math.sqrt(sq / n);
  sq = 0;
  for (let i = 0; i < n; i++) sq += (d[i] = Math.tanh(d[i] * drive)) ** 2;
  const level = 0.3 / Math.sqrt(sq / n);
  for (let i = 0; i < n; i++) d[i] *= level;
  return d;
}
/** Fire: a hiss that pops and snaps. */
function crackle(rate: number, rnd: () => number): Float32Array<ArrayBuffer> {
  const n = rate * 2, d = new Float32Array(n);
  let low = 0;
  for (let i = 0; i < n; i++) { low += (rnd() * 2 - 1 - low) * 0.04; d[i] = low * 0.6; }
  for (let k = 0; k < 90; k++) { const at = Math.floor(rnd() * n), len = Math.floor(rate * (0.002 + rnd() * 0.01)), v = 0.3 + rnd() * 0.7; for (let i = 0; i < len; i++) d[(at + i) % n] += (rnd() * 2 - 1) * v * Math.exp(-i / (len * 0.3)); }
  return d;
}
const made = new WeakMap<BaseAudioContext, { loops: AudioBuffer[]; fire: AudioBuffer }>();
function recorded(c: BaseAudioContext) {
  let r = made.get(c);
  if (!r) {
    const buf = (d: Float32Array<ArrayBuffer>) => { const o = c.createBuffer(1, d.length, c.sampleRate); o.copyToChannel(d, 0); return o; };
    made.set(c, r = { loops: LOOPS.map((rpm, i) => buf(engineLoop(c.sampleRate, rpm, random(310 + i)))), fire: buf(crackle(c.sampleRate, random(77))) });
  }
  return r;
}

export type Heard = {
  id: number; x: number; y: number;
  /** Forward speed, how far the gas is down (0 to 1), and whether the engine is running at all. */
  v: number; gas: number; running: boolean;
  /** Missing a beat just now. */
  misfire: boolean; air: boolean; burning: boolean; steam: boolean;
  /** Metal scraping and tyres skidding just now, 0 to 1 each. */
  scrape: number; skid: number;
  /** Its own note, so cars are told apart. */
  note: number;
};
/** How loud the car being followed is scraping, skidding and in mud, 0 to 1 each. */
export type Feel = { scrape: number; skid: number; mud: number; speed: number };
/** Distance at which another car is half as loud, beyond which it can't be heard, and how many engines play at once. */
const NEAR = 32, FAR = 150, VOICES = 8;
/** How loud a car is at a distance: 1 right here, half at NEAR, fading out to nothing at FAR rather than stopping there. */
const reach = (d: number) => d >= FAR ? 0 : 1 / (1 + (d / NEAR) ** 2) * Math.min(1, (FAR - d) / 40);

type Engine = { box: Gearbox; sources: AudioBufferSourceNode[]; gains: GainNode[]; tone: BiquadFilterNode; level: GainNode; side: StereoPannerNode; seen: boolean; fire: GainNode; fireSrc: AudioBufferSourceNode;
  /** A hiss of its own, shaped into grinding metal, skidding tyres and steam. */
  hissSrc: AudioBufferSourceNode; grind: GainNode; tyres: GainNode; steam: GainNode };
export function rig({ ctx: c, out, noise }: Bed, signal: AbortSignal) {
  const engines = new Map<number, Engine>(), playing = new Set<AudioScheduledSourceNode>(), rec = recorded(c);
  const set = (p: AudioParam, v: number, slow = 0.03) => p.setTargetAtTime(v, c.currentTime, slow);
  const start = <N extends AudioScheduledSourceNode>(n: N) => { playing.add(n); n.start(); return n; };
  const end = (n: AudioScheduledSourceNode) => { playing.delete(n); n.stop(); n.disconnect(); };
  signal.addEventListener('abort', () => setTimeout(() => { for (const n of playing) end(n); }, 300), { once: true });

  function engine(): Engine {
    const tone = c.createBiquadFilter(), level = c.createGain(), side = c.createStereoPanner(), fire = c.createGain();
    tone.type = 'lowpass'; tone.frequency.value = 600; tone.Q.value = 1.1; level.gain.value = 0; fire.gain.value = 0;
    tone.connect(level).connect(side).connect(out); fire.connect(side);
    const gains = LOOPS.map(() => { const g = c.createGain(); g.gain.value = 0; g.connect(tone); return g; });
    const sources = rec.loops.map((b, i) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = 0; s.connect(gains[i]); return start(s); });
    const fireSrc = c.createBufferSource(); fireSrc.buffer = rec.fire; fireSrc.loop = true; fireSrc.playbackRate.value = 0.8 + Math.random() * 0.4; fireSrc.connect(fire); start(fireSrc);
    const hissSrc = c.createBufferSource(); hissSrc.buffer = noise; hissSrc.loop = true; hissSrc.loopStart = Math.random() * 0.5;
    const shaped = (type: BiquadFilterType, hz: number, q: number) => { const f = c.createBiquadFilter(), g = c.createGain(); f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.value = 0; hissSrc.connect(f).connect(g).connect(side); return g; };
    const grind = shaped('bandpass', 2300, 2.2), tyres = shaped('bandpass', 1050, 6), steam = shaped('highpass', 3200, 0.5);
    start(hissSrc);
    return { box: new Gearbox(), sources, gains, tone, level, side, seen: true, fire, fireSrc, hissSrc, grind, tyres, steam };
  }
  function drop(id: number, e: Engine) { e.sources.forEach(end); end(e.fireSrc); end(e.hissSrc); e.side.disconnect(); engines.delete(id); }
  /** A steady hiss to be shaped. */
  function wash(type: BiquadFilterType, hz: number, q = 0.7) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.value = 0;
    s.connect(f).connect(g).connect(out); start(s);
    return { f, g: g.gain };
  }
  const grind = wash('bandpass', 2300, 2.2), screech = wash('bandpass', 4200, 4), drag = wash('lowpass', 320), tyres = wash('bandpass', 1050, 6), slosh = wash('lowpass', 420, 2), road = wash('lowpass', 240);
  /** One noise, gone as soon as it is made. */
  function puff(type: BiquadFilterType, from: number, to: number, len: number, vol: number, after = 0, pan = 0) {
    const t = c.currentTime + after, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    s.buffer = noise; f.type = type; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len); p.pan.value = pan;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f).connect(g).connect(p).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len); s.onended = () => { s.disconnect(); p.disconnect(); };
  }
  const coughed = new Map<number, number>();

  /** `own` is the car heard from the driver's seat, `at` where the listener is, and `pan` turns a place into left and right. */
  function update(cars: readonly Heard[], own: number, at: { x: number; y: number }, pan: (x: number, y: number) => number, feel: Feel, live: boolean, dt: number) {
    for (const e of engines.values()) e.seen = false;
    const near = [...cars].map(b => ({ b, d: b.id === own ? -1 : Math.hypot(b.x - at.x, b.y - at.y) })).sort((p, q) => p.d - q.d).slice(0, VOICES);
    for (const { b, d } of near) {
      let e = engines.get(b.id);
      if (!e) engines.set(b.id, e = engine());
      e.seen = true;
      const mine = b.id === own, did = e.box.step(b.v, b.gas, b.air, b.running, dt), { rpm, load } = e.box, far = Math.max(0, d);
      const at = live ? (mine ? 1 : reach(far)) : 0, loud = mine ? 0.5 * at : 0.55 * at, rev = clamp(rpm / REDLINE, 0, 1), parts = mix(Math.max(IDLE_RPM * 0.6, rpm));
      e.sources.forEach((s, i) => { set(s.playbackRate, Math.max(0.3, rpm) * b.note / LOOPS[i], 0.02); set(e!.gains[i].gain, parts[i]); });
      set(e.tone.frequency, (300 + rev * 1300 + load * (800 + rev * 2400)) / (mine ? 1 : 1 + far / 90), 0.025);
      // A misfire is a beat missing: the engine drops out for a moment and coughs.
      const cut = b.misfire ? 0.12 : 1, running = b.running ? 1 : clamp(rpm / IDLE_RPM, 0, 1);
      set(e.level.gain, loud * running * cut * (0.5 + load * 0.35 + rev * 0.15), b.misfire ? 0.005 : 0.03);
      set(e.side.pan, mine ? 0 : clamp(pan(b.x, b.y), -1, 1) * 0.8);
      // Fire, steam, and for cars other than the followed one (whose are below, louder and fuller), scraping and skidding.
      set(e.fire.gain, b.burning ? (mine ? 0.5 : 0.45) * at : 0, 0.2);
      set(e.steam.gain, b.steam ? (mine ? 0.07 : 0.1) * at : 0, 0.3);
      set(e.grind.gain, mine ? 0 : b.scrape * 0.4 * at, 0.02);
      set(e.tyres.gain, mine ? 0 : b.skid * 0.3 * at, 0.04);
      if (b.misfire && live && loud > 0.05 && c.currentTime - (coughed.get(b.id) ?? 0) > 0.25) {
        coughed.set(b.id, c.currentTime);
        puff('bandpass', 900, 140, 0.09, 0.5 * loud * 2, 0, mine ? 0 : pan(b.x, b.y) * 0.8); puff('lowpass', 380, 70, 0.1, 0.6 * loud * 2, 0.02, mine ? 0 : pan(b.x, b.y) * 0.8);
      }
      if (mine && live && did === 'up') { puff('lowpass', 280, 60, 0.08, 0.35); puff('bandpass', 2800, 700, 0.12, 0.06); }
    }
    for (const [id, e] of engines) if (!e.seen) drop(id, e);
    // What the followed car feels: grinding metal, tyres, mud and steam.
    const v = live ? clamp(feel.speed / 20, 0, 1.3) : 0, clatter = 0.7 + 0.3 * Math.sin(c.currentTime * 43) * Math.sin(c.currentTime * 11.3);
    set(grind.g, live ? feel.scrape * 0.32 * clatter : 0, 0.02); set(grind.f.frequency, 1600 + feel.scrape * 1600);
    set(screech.g, live ? feel.scrape * 0.12 * clatter : 0, 0.02);
    set(drag.g, live ? feel.scrape * 0.35 : 0, 0.03);
    set(tyres.g, live ? feel.skid * 0.22 * (1 - feel.mud) : 0, 0.04); set(tyres.f.frequency, 900 + feel.skid * 400);
    set(slosh.g, live ? feel.mud * v * 0.4 : 0, 0.08); set(slosh.f.frequency, 250 + v * 500 + Math.sin(c.currentTime * 9) * 60);
    set(road.g, live ? 0.08 * v : 0); set(road.f.frequency, 140 + v * 360);
  }
  return { update };
}
export type Rig = ReturnType<typeof rig>;
