// Authentic TanksRebirth SFX, fanfares, and dynamic TankMusicSystem (layered by highest active enemy tier).
import { CHANNELS, gainOf, onVolume, volume, type Channel } from '../../shared/client/volume.ts';
import { TIERS, type ShellKind, type TankTier } from './rules.ts';

const SFX_URLS = import.meta.glob<string>('./assets/sfx/*.mp3', { eager: true, import: 'default', query: '?url' });
const MUSIC_URLS = import.meta.glob<string>('./assets/music/*.mp3', { eager: true, import: 'default', query: '?url' });

const MAX_SONG: Record<TankTier, number> = {
  brown: 1, ash: 2, marine: 3, yellow: 3, pink: 3, green: 4, violet: 3, white: 3, black: 1,
  bronze: 1, silver: 2, sapphire: 3, citrine: 3, ruby: 3, emerald: 4, amethyst: 3, gold: 3, obsidian: 1,
};
const SKIP2 = new Set<TankTier>(['ash', 'silver']);
const SKIP3 = new Set<TankTier>(['marine', 'sapphire']);

function urlFor(map: Record<string, string>, name: string): string | undefined {
  for (const [k, v] of Object.entries(map)) {
    if (k.endsWith(`/${name}.mp3`)) return v;
  }
  return undefined;
}

/** Exact port of TankMusicSystem.GetSongSuffix from TanksRebirth. */
export function musicTrackFor(enemies: { tier: TankTier; alive: boolean }[]): string | null {
  let highest: TankTier | null = null;
  let highId = 0;
  for (const e of enemies) {
    if (!e.alive) continue;
    const id = TIERS[e.tier].id;
    if (id > highId) { highId = id; highest = e.tier; }
  }
  if (!highest) return null;
  let count = 0;
  for (const e of enemies) {
    if (e.alive && TIERS[e.tier].id <= highId) count++;
  }
  const max = MAX_SONG[highest] ?? 1;
  if (max <= 1) return highest;
  let num = count;
  if (SKIP2.has(highest)) num = count <= 2 ? 1 : 2;
  else if (SKIP3.has(highest)) num = count <= 1 ? 1 : count <= 3 ? 2 : 3;
  num = Math.max(1, Math.min(max, num));
  return `${highest}${num}`;
}

export class RebirthAudio {
  private ctx: AudioContext | null = null;
  /** What music and effects each pass through, as loud as the player has them. */
  private gates: Record<Channel, GainNode> | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loading = new Set<string>();
  private currentMusicName: string | null = null;
  private musicSource: AudioBufferSourceNode | null = null;
  private musicGain: GainNode | null = null;
  private closed = false;

  constructor(signal: AbortSignal) {
    onVolume(() => {
      if (!this.ctx || !this.gates) return;
      for (const ch of CHANNELS) this.gates[ch].gain.setTargetAtTime(gainOf(volume(ch)), this.ctx.currentTime, 0.04);
    }, signal);
  }

  private gate(ctx: AudioContext, ch: Channel): GainNode {
    const gate = ctx.createGain();
    gate.gain.value = gainOf(volume(ch));
    gate.connect(ctx.destination);
    return gate;
  }

  private ensureContext(): AudioContext | null {
    if (this.closed || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      try { this.ctx = new Ctx(); } catch { return null; }
      this.gates = { music: this.gate(this.ctx, 'music'), effects: this.gate(this.ctx, 'effects') };
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private async load(key: string, url: string): Promise<AudioBuffer | null> {
    if (this.buffers.has(key)) return this.buffers.get(key)!;
    if (this.loading.has(key)) return null;
    const ctx = this.ensureContext();
    if (!ctx) return null;
    this.loading.add(key);
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const buf = await ctx.decodeAudioData(arr);
      if (!this.closed) this.buffers.set(key, buf);
      return buf;
    } catch {
      return null;
    } finally {
      this.loading.delete(key);
    }
  }

  playSfx(name: string, volume = 0.5, pan = 0) {
    const url = urlFor(SFX_URLS, name);
    if (!url) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const key = `sfx:${name}`;
    const play = (buf: AudioBuffer) => {
      if (this.closed || ctx.state !== 'running') return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.value = volume;
      if (typeof ctx.createStereoPanner === 'function') {
        const p = ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        src.connect(gain).connect(p).connect(this.gates!.effects);
      } else {
        src.connect(gain).connect(this.gates!.effects);
      }
      src.start();
    };
    const cached = this.buffers.get(key);
    if (cached) play(cached);
    else void this.load(key, url).then(b => { if (b) play(b); });
  }

  playShoot(kind: ShellKind, pan: number) {
    if (kind === 'rocket') this.playSfx('tnk_shoot_rocket', 0.45, pan);
    else if (kind === 'trailed') this.playSfx('tnk_shoot_ricochet_rocket', 0.45, pan);
    else this.playSfx(Math.random() < 0.5 ? 'tnk_shoot_regular_1' : 'tnk_shoot_regular_2', 0.42, pan);
  }

  /** Updates the dynamic TankMusicSystem loop based on currently alive enemy tiers. */
  updateMusic(trackName: string | null) {
    if (trackName === this.currentMusicName) return;
    this.currentMusicName = trackName;
    if (this.musicSource) {
      try { this.musicSource.stop(); } catch { /* ignore */ }
      this.musicSource = null;
    }
    if (!trackName) return;
    const url = urlFor(MUSIC_URLS, trackName);
    if (!url) return;
    const key = `music:${trackName}`;
    const startLoop = (buf: AudioBuffer) => {
      if (this.closed || this.currentMusicName !== trackName) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0.28;
      src.connect(gain).connect(this.gates!.music);
      src.start();
      this.musicSource = src;
      this.musicGain = gain;
    };
    const cached = this.buffers.get(key);
    if (cached) startLoop(cached);
    else void this.load(key, url).then(b => { if (b) startLoop(b); });
  }

  dispose() {
    this.closed = true;
    this.currentMusicName = null;
    if (this.musicSource) {
      try { this.musicSource.stop(); } catch { /* ignore */ }
      this.musicSource = null;
    }
    if (this.musicGain) {
      this.musicGain.disconnect();
      this.musicGain = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
