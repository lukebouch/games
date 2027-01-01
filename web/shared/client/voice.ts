// The room's voice call. Browsers talk straight to each other (WebRTC); the server only introduces them, and no sound
// passes through it. Where they can't reach each other, a relay passes the sound on, still encrypted, if the server has
// one (shared/server/relay.ts).
import type { ClientMsg, Person, Relay, RoomView, VoiceLink } from '../protocol.ts';
import type { Hearing } from './game.ts';
import { recentCall } from './memory.ts';
import { gainOf } from './volume.ts';
import { Sending, lossOf, sparing } from './sending.ts';
import { Speech, gainOfDb } from './speech.ts';
import { setVoiceLevel, voiceLevel } from './voices.ts';
import { report, reportError } from './report.ts';

/** Tells a browser its own address from outside, so others can reach it. */
export const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const servers = (relay?: Relay): RTCIceServer[] => (relay ? [...ICE, relay] : ICE);
const RETRY = 10;
/** Seconds between telling the server how the call goes, and before the first time. */
const REPORT = 5;
const FIRST_REPORT = 2;
/** The quietest a working microphone gets. One switched off, or the wrong one, gives nothing at all. */
const DEAD_QUIET = 0.0001;
const WAYS: Record<string, string> = { host: 'h', srflx: 's', prflx: 'p', relay: 'r' };
/** From 0 to 1. Anything louder is somebody speaking. */
export const LOUD = 0.02;
const HOLD = 0.35; // seconds, as is RETRY
/** How the call asks for the microphone. */
export const MIC_WANTED = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };

/** Everything one browser says to another. */
type Note = { sdp?: RTCSessionDescriptionInit; ice?: RTCIceCandidateInit[] };
type Ports = { send: (m: ClientMsg) => void; changed: () => void; tell: (text: string) => void; spoke: () => void };
export type Talk = '' | 'on' | 'muted' | 'connecting' | 'unreachable' | 'asking';
/** How someone sounds right now: the listener's own level for them, times what the game makes of it. */
type Sound = { gain: number; pan: number; muffle: number };
const PLAIN: Sound = { gain: 1, pan: 0, muffle: 0 };
/** Quieter than this, they don't light up as speaking: the game has them out of earshot. */
const HEARD = 0.03;
/** Hz: what is left of a voice through the most walls, and all of it. */
const MUFFLED = 700;
const OPEN = 20_000;
function soundOf(h: Hearing, gain: number): Sound {
  const n = (v: unknown, lo: number, or: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(lo, v)) : or;
  if (typeof h === 'number') return { ...PLAIN, gain: gain * n(h, 0, 1) };
  return { gain: gain * n(h?.gain, 0, 1), pan: n(h?.pan, -1, 0), muffle: n(h?.muffle, 0, 0) };
}
/**
 * Holds down sudden shouting, which evening voices out is too slow for. A compressor also turns everything up by a
 * fixed amount that can't be switched off, so that is taken off again.
 */
const LIMIT = { threshold: -10, knee: 0, ratio: 8, attack: 0.003, release: 0.25 };
const MADE_UP = -0.6 * LIMIT.threshold * (1 - 1 / LIMIT.ratio);
/** Seconds over which someone is brought to their even level. */
const EVENLY = 1;

/**
 * One person's voice on its way through the mixer: evened out if `even` is there, muffled, placed left or right, and
 * turned up or down.
 */
type Amp = {
  even?: GainNode;
  muffle: BiquadFilterNode;
  pan: StereoPannerNode;
  gain: GainNode;
  all: AudioNode[];
};
function amp(mixer: AudioContext, stream: MediaStream, evened: boolean): Amp {
  const from = mixer.createMediaStreamSource(stream);
  const muffle = mixer.createBiquadFilter();
  const pan = mixer.createStereoPanner();
  const gain = mixer.createGain();
  muffle.type = 'lowpass';
  muffle.frequency.value = OPEN;
  const all: AudioNode[] = [from, muffle, pan, gain];
  let even: GainNode | undefined;
  if (evened) {
    even = mixer.createGain();
    const limit = mixer.createDynamicsCompressor();
    const back = mixer.createGain();
    for (const k of Object.keys(LIMIT) as (keyof typeof LIMIT)[]) limit[k].value = LIMIT[k];
    back.gain.value = gainOfDb(-MADE_UP);
    from.connect(even).connect(limit).connect(back).connect(muffle);
    all.push(even, limit, back);
  } else from.connect(muffle);
  muffle.connect(pan).connect(gain).connect(mixer.destination);
  return { even, muffle, pan, gain, all };
}

/** The pair of addresses that a connection goes between, if it has settled on one. */
function pairIn(stats: RTCStatsReport): any {
  let pair: any;
  stats.forEach(s => {
    if (s.type === 'transport' && s.selectedCandidatePairId) pair = stats.get(s.selectedCandidatePairId);
  });
  if (!pair)
    stats.forEach(s => {
      if (s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded') pair = s;
    });
  return pair;
}

/** The connection to one other person, for as long as both of their calls last. */
class Peer {
  readonly pc: RTCPeerConnection;
  readonly audio = new Audio();
  readonly call: number;
  /** Whoever joined the call later does the offering, so they never both do. */
  readonly offers: boolean;
  tried = 0;
  heard = -1;
  /** Took too long or fell apart, and hasn't worked since. */
  lost = false;
  /** What they are sent, if we have a microphone. */
  private sending?: Sending;
  private queue = Promise.resolve();
  private out: RTCIceCandidateInit[] = [];
  private timer = 0;
  private sound = PLAIN;
  /** Whether the game shapes how they sound, so they always go through the mixer. */
  private shaped = false;
  /** How much louder they are to be to sound as loud as anyone else, in dB, or null while voices aren't evened out. */
  private even: number | null = null;
  private mixer: AudioContext | null = null;
  private amp: Amp | null = null;
  private post: (n: Note) => void;
  /** For the server's log: when this began, which kinds of address each side offered, and what has been said of it. */
  private began = performance.now() / 1000;
  private routes = { mine: new Set<string>(), theirs: new Set<string>() };
  private told: '' | 'connected' | 'failed' = '';
  constructor(
    call: number,
    offers: boolean,
    mic: MediaStream | null,
    relay: Relay | undefined,
    post: (n: Note) => void,
    changed: () => void,
  ) {
    this.pc = new RTCPeerConnection({ iceServers: servers(relay) });
    this.call = call;
    this.offers = offers;
    this.post = post;
    const { pc, audio } = this;
    const track = mic?.getAudioTracks()[0];
    audio.autoplay = true;
    if (track) {
      this.sending = new Sending(pc.addTrack(track, mic!), e => {
        if (pc.connectionState !== 'closed') reportError('voice sending', e);
      });
    } else if (offers) pc.addTransceiver('audio', { direction: 'recvonly' });
    pc.ontrack = e => {
      audio.srcObject = new MediaStream([e.track]);
      this.unplug();
      this.loud(this.sound, this.shaped, this.even, this.mixer);
      this.play();
    };
    // Sent in batches: each costs a message, and the server only takes so many.
    pc.onicecandidate = e => {
      if (e.candidate) {
        if (e.candidate.type) this.routes.mine.add(e.candidate.type);
        this.out.push(e.candidate.toJSON());
        this.timer ||= window.setTimeout(() => this.flush(), 60);
      }
    };
    pc.onconnectionstatechange = () => {
      if (this.connected) {
        this.lost = false;
        this.tell('connected');
      }
      if (pc.connectionState === 'failed') this.gaveUp();
      changed();
    };
    if (offers) this.offer();
    else this.tried = performance.now() / 1000;
  }
  get connected() {
    return this.pc.connectionState === 'connected';
  }
  /** Called often, and at once when unmuted. Until they are connected nothing is held back. */
  mute(muted: boolean, now: number) {
    if (!muted || this.connected) this.sending?.keep(muted, now);
  }
  /** From the next try on: a connection that works is left alone. */
  relayed(relay: Relay) {
    try {
      this.pc.setConfiguration({ iceServers: servers(relay) });
    } catch (e) {
      reportError('voice relay', e);
    }
  }
  play() {
    if (this.audio.srcObject) void this.audio.play().catch(() => {});
  }
  /**
   * Whether the game has them in earshot, to light up as speaking. Turned down by the listener themselves, they still
   * are.
   */
  earshot = true;
  /**
   * Sets how they sound. An <audio> can't go above normal, and on iPhone can't be turned down either, so anything
   * between off and normal is mixed, as is everyone while a game shapes how they sound or voices are evened out: it
   * changes all the time, and moving between the two would click.
   */
  loud(sound: Sound, shaped: boolean, even: number | null, mixer: AudioContext | null) {
    if (this.amp && !!this.amp.even !== (even !== null)) this.unplug();
    const fresh = !this.amp;
    this.sound = sound;
    this.shaped = shaped;
    this.even = even;
    this.mixer = mixer;
    const { audio } = this;
    const stream = audio.srcObject as MediaStream | null;
    const { gain } = sound;
    const mixed = (shaped || even !== null || (!!gain && gain !== 1)) && mixer?.state === 'running';
    if (mixed && stream && !this.amp) this.amp = amp(mixer, stream, even !== null);
    if (!mixed) this.unplug();
    const a = this.amp;
    if (a) {
      // Straight to where they are when it starts, then smoothly as they move.
      const t = mixer!.currentTime;
      const to = (p: AudioParam, v: number, k: number) => (fresh ? p.setValueAtTime(v, t) : p.setTargetAtTime(v, t, k));
      to(a.gain.gain, gain, 0.05);
      if (a.even) to(a.even.gain, gainOfDb(even!), EVENLY);
      to(a.pan.pan, sound.pan, 0.1);
      to(a.muffle.frequency, OPEN * (MUFFLED / OPEN) ** sound.muffle, 0.1);
    }
    // It has to keep playing even so, or Chrome mixes silence. Until mixing can start, they are at their normal level.
    audio.muted = !gain || !!a;
  }
  private unplug() {
    for (const n of this.amp?.all ?? []) n.disconnect();
    this.amp = null;
  }
  offer() {
    this.tried = performance.now() / 1000;
    this.then(async () => {
      await this.pc.setLocalDescription(await this.pc.createOffer({ iceRestart: true }));
      this.flush({ sdp: this.pc.localDescription!.toJSON() });
    });
  }
  hear(n: Note) {
    this.then(async () => {
      if (n.sdp && (n.sdp.type === 'offer') !== this.offers) {
        await this.agree(n.sdp);
        if (!this.offers) {
          await this.pc.setLocalDescription();
          this.flush({ sdp: this.pc.localDescription!.toJSON() });
        }
      }
      // Ones from before a restart are of no use, and refused.
      for (const c of Array.isArray(n.ice) ? n.ice : []) {
        const type = /\btyp (\w+)/.exec(typeof c?.candidate === 'string' ? c.candidate : '')?.[1];
        if (type) this.routes.theirs.add(type);
        await this.pc.addIceCandidate(c).catch(() => {});
      }
    });
  }
  /** Takes their description, just as it came if the browser won't have it with our request in it. */
  private async agree(sdp: RTCSessionDescriptionInit) {
    const spare = sparing(sdp);
    try {
      await this.pc.setRemoteDescription(spare);
    } catch (e) {
      if (spare === sdp) throw e;
      await this.pc.setRemoteDescription(sdp);
    }
  }
  /** Took too long or fell apart. */
  gaveUp() {
    this.lost = true;
    this.tell('failed');
  }
  /** Each only once: the first time it fails, and if it then connects. */
  private tell(outcome: 'connected' | 'failed') {
    if (this.told === outcome || (outcome === 'failed' && this.told)) return;
    const was = this.told;
    const list = (s: Set<string>) => [...s].sort().join(' ') || 'none';
    this.told = outcome;
    const detail = {
      outcome,
      call: this.call,
      after: Math.round((performance.now() / 1000 - this.began) * 10) / 10,
      mine: list(this.routes.mine),
      theirs: list(this.routes.theirs),
      state: this.pc.iceConnectionState,
      ...(was && { retried: true }),
    };
    if (outcome === 'failed') return report('voice', 'peer', outcome, { detail });
    void this.route().then(route => report('voice', 'peer', outcome, { detail: { ...detail, ...route } }));
  }
  /** What was counted when it was last measured. */
  private counted = { got: 0, lost: 0 };
  private hushed = false;
  /** How it goes, for an admin to see. Nothing had to arrive from someone who is muted, or was when last measured. */
  async measure(id: number, level: number, muted: boolean): Promise<VoiceLink> {
    const excused = muted || this.hushed;
    this.hushed = muted;
    const off: VoiceLink = [id, this.lost ? 2 : 0, '??', -1, 0, 0, level];
    if (!this.connected) return off;
    try {
      const stats = await this.pc.getStats();
      const pair = pairIn(stats);
      const way = (c: unknown) => WAYS[stats.get(c as string)?.candidateType] ?? '?';
      const now = { got: 0, lost: 0 };
      stats.forEach(s => {
        if (s.type !== 'inbound-rtp') return;
        now.got += s.packetsReceived ?? 0;
        now.lost += Math.max(0, s.packetsLost ?? 0);
      });
      const got = Math.max(0, now.got - this.counted.got);
      const lost = Math.max(0, now.lost - this.counted.lost);
      this.counted = now;
      const rtt = pair?.currentRoundTripTime;
      return [
        id,
        1,
        way(pair?.localCandidateId) + way(pair?.remoteCandidateId),
        typeof rtt === 'number' ? Math.min(60_000, Math.round(rtt * 1000)) : -1,
        lossOf(got, lost),
        got || excused ? 1 : 0,
        level,
      ];
    } catch {
      return off;
    }
  }
  /** Which kinds of address the call goes between. */
  private async route(): Promise<{ via?: string }> {
    try {
      const stats = await this.pc.getStats();
      const pair = pairIn(stats);
      const kind = (id: unknown) => stats.get(id as string)?.candidateType ?? '?';
      return pair ? { via: `${kind(pair.localCandidateId)}-${kind(pair.remoteCandidateId)}` } : {};
    } catch {
      return {};
    }
  }
  level() {
    return Math.max(
      0,
      ...this.pc.getReceivers().flatMap(r => r.getSynchronizationSources().map(s => s.audioLevel ?? 0)),
    );
  }
  close() {
    clearTimeout(this.timer);
    this.pc.close();
    this.unplug();
    this.audio.srcObject = null;
  }
  private flush(n: Note = {}) {
    clearTimeout(this.timer);
    this.timer = 0;
    const ice = this.out.splice(0);
    if (n.sdp || ice.length) this.post({ ...n, ice });
  }
  /** One at a time, in the order they came. What another browser sent may be nonsense. */
  private then(run: () => Promise<void>) {
    this.queue = this.queue
      .then(async () => {
        if (this.pc.connectionState !== 'closed') await run();
      })
      .catch(e => {
        if (this.pc.connectionState !== 'closed') {
          console.warn('Voice:', e);
          reportError('voice signal', e);
        }
      });
  }
}

export class Voice {
  /** In the call, or on the way into it. */
  on = false;
  muted = false;
  /** No microphone, so they only listen. */
  listening = false;
  static readonly works = typeof RTCPeerConnection === 'function';
  private mic: MediaStream | null = null;
  private meter: { ctx: AudioContext; node: AnalyserNode; data: Float32Array<ArrayBuffer> } | null = null;
  private mixer: AudioContext | null = null;
  private peers = new Map<number, Peer>();
  /** Which call of ours this is, as the server counts them. 0 until it has let us in. */
  private call = 0;
  private relay?: Relay;
  private recent?: ReturnType<typeof recentCall>;
  private saved = 0;
  private spoke = -1;
  /** When the server is next told how the call goes, and the loudest the microphone has been since the last time. */
  private reportAt = 0;
  private loudest = 0;
  /** Kept from call to call, as it is the same person at the same microphone. */
  private speech = new Speech();
  private tries = 0;
  private timer = 0;
  private room: RoomView | null = null;
  private id = 0;
  private ports: Ports;
  /** What the game on screen makes of how each person sounds, if it says. */
  private shape: ((id: number) => Hearing) | null = null;
  constructor(ports: Ports) {
    this.ports = ports;
    addEventListener('pagehide', () => this.remember());
    // A browser may not let sound start by itself.
    if (Voice.works) {
      for (const e of ['pointerup', 'keydown'])
        addEventListener(e, () => {
          if (this.mixer && this.mixer.state !== 'running') void this.mixer.resume().catch(() => {});
          for (const p of this.peers.values()) {
            if (p.audio.paused) p.play();
          }
        });
    }
  }

  async join(muted = false) {
    if (this.on) return;
    const n = ++this.tries;
    this.on = true;
    this.muted = muted;
    this.listening = false;
    this.ports.changed();
    let mic: MediaStream | null = null;
    let why = '';
    try {
      if (!navigator.mediaDevices) why = 'Microphones only work over https.';
      else mic = await navigator.mediaDevices.getUserMedia({ audio: MIC_WANTED });
    } catch (e) {
      why =
        (e as Error).name === 'NotAllowedError'
          ? 'Your browser didn’t allow the microphone.'
          : 'No microphone could be used.';
      report('voice', 'mic', String((e as Error).name ?? e));
    }
    if (n !== this.tries) {
      for (const t of mic?.getTracks() ?? []) t.stop();
      return;
    } // they left again meanwhile
    this.mic = mic;
    this.listening = !mic;
    this.muted ||= !mic; // they may have muted while it opened
    for (const t of mic?.getAudioTracks() ?? []) {
      t.enabled = !this.muted;
      t.onended = () => {
        this.leave();
        this.ports.tell('You left the call because the microphone stopped.');
      };
    }
    if (mic) this.measure(mic);
    if (why) this.ports.tell(`${why} You can hear the call but not speak.`);
    this.timer = window.setInterval(() => this.watch(), 120);
    this.say();
    this.ports.changed();
  }
  private remember() {
    if (!this.call) return;
    this.recent?.set(this.muted);
    this.saved = Date.now();
  }
  leftRoom() {
    this.remember();
    this.recent = undefined;
    this.leave();
  }
  leave() {
    if (!this.on) return;
    this.recent?.set();
    this.tries++;
    this.on = false;
    clearInterval(this.timer);
    this.drop();
    for (const t of this.mic?.getTracks() ?? []) {
      t.onended = null;
      t.stop();
    }
    void this.meter?.ctx.close();
    void this.mixer?.close().catch(() => {});
    this.mic = this.meter = this.mixer = null;
    this.say();
    this.show();
    this.ports.changed();
  }
  /** Leaves the call and joins it again, with the microphone opened afresh. Never unmutes them. */
  redial() {
    if (!this.on) return;
    const { muted } = this;
    this.leave();
    void this.join(muted);
  }
  /** They go by another name in the room they are in, so that is what the call is remembered under. */
  renamed(code: string, name: string) {
    this.recent?.set();
    this.recent = recentCall(code, name);
    this.remember();
  }
  toggleMute() {
    if (!this.on || this.listening) return;
    this.muted = !this.muted;
    // Still opening: `join` goes by it once there is a microphone.
    if (!this.mic) return this.ports.changed();
    this.remember();
    for (const t of this.mic.getAudioTracks()) t.enabled = !this.muted;
    for (const p of this.peers.values()) p.mute(this.muted, performance.now() / 1000);
    this.say();
    this.ports.changed();
  }

  /** In the room on a new connection, where the server has forgotten the call. */
  entered(code: string, name: string) {
    this.drop();
    this.room = null;
    this.recent = recentCall(code, name);
    if (this.on) {
      if (this.timer) this.say();
      return;
    }
    const last = this.recent.get();
    if (last && Voice.works) void this.join(last.muted);
  }
  /**
   * Back in the same room on a new connection, where the server kept our place in the call: those we were talking to
   * may never have stopped hearing us. It is told whether we are still in it, as we may have left it meanwhile.
   */
  again() {
    if (this.timer || !this.on) this.say();
  }
  /** Asking to join, and waiting for the host to let us in. */
  get waiting() {
    return this.on && !this.call && !!this.room?.players.find(p => p.id === this.id)?.asking;
  }
  /** The host said no, or we asked again too soon. */
  turned(refused: boolean, wait: number) {
    if (!this.on) return;
    this.leave();
    const then = wait >= 90 ? `${Math.round(wait / 60)} minutes` : wait > 1 ? `${wait} seconds` : 'a moment';
    this.ports.tell(
      `${refused ? 'The host didn’t let you into the call.' : 'You stopped asking a moment ago.'} You can ask again in ${then}.`,
    );
  }
  /** The server let us in, or has a new relay for the call we are in. Everyone hears of it after this. */
  joined(call: number, relay?: Relay) {
    if (!this.on) return;
    this.relay = relay;
    if (call === this.call) {
      if (relay) {
        for (const p of this.peers.values()) p.relayed(relay);
      }
      return;
    }
    this.drop();
    this.call = call;
    this.reportAt = performance.now() / 1000 + FIRST_REPORT;
    this.loudest = 0;
    this.remember();
    this.match();
  }
  saw(room: RoomView, id: number) {
    this.room = room;
    this.id = id;
    this.match();
  }
  heard(from: number, call: number, data: string) {
    if (!this.on || !this.call) return;
    let n: Note | null = null;
    try {
      n = JSON.parse(data);
    } catch {
      /* nonsense */
    }
    if (!n || typeof n !== 'object') return;
    const p = this.peers.get(from);
    // Theirs may come before word that they joined.
    if (p && call < p.call) return;
    (p?.call === call ? p : this.add(from, call)).hear(n);
  }
  /** How someone is in the call, to show beside their name. */
  talk(id: number): Talk {
    const p = this.room?.players.find(q => q.id === id);
    const peer = this.peers.get(id);
    if (p?.asking) return 'asking';
    if (!p?.voice) return '';
    if (this.on && id !== this.id && !peer?.connected) return peer?.lost ? 'unreachable' : 'connecting';
    return p.muted ? 'muted' : 'on';
  }

  /** Everyone else in our call. */
  others(): Person[] {
    return this.on ? (this.room?.players.filter(p => p.voice && p.id !== this.id) ?? []) : [];
  }
  setLevel(name: string, level: number) {
    setVoiceLevel(name, level);
    this.levels();
    this.ports.changed();
  }
  /** For the game on screen: see GameContext.hearing. */
  hearing(of: ((id: number) => Hearing) | null) {
    this.shape = of;
    this.levels();
  }

  private levels(): void {
    const { shape } = this;
    const evened = !!this.room?.roomSettings.leveling;
    for (const { id, name, trim = 0, auto = 0 } of this.others()) {
      const level = gainOf(voiceLevel(name)) * gainOfDb(trim);
      const even = evened ? auto : null;
      const p = this.peers.get(id);
      let sound = PLAIN;
      if (shape) {
        try {
          sound = soundOf(shape(id), 1);
        } catch (e) {
          this.shape = null;
          reportError('voice hearing', e);
          return this.levels();
        }
      }
      if (p) p.earshot = sound.gain >= HEARD;
      if (level !== 1) sound = { ...sound, gain: sound.gain * level };
      if ((shape || evened || (sound.gain && sound.gain !== 1)) && !this.mixer) this.startMixer();
      p?.loud(sound, !!shape, even, this.mixer);
    }
  }
  private startMixer() {
    try {
      const m = (this.mixer = new AudioContext({ latencyHint: 'interactive' }));
      m.onstatechange = () => {
        if (this.mixer === m) this.levels();
      };
      void m.resume().catch(() => {});
    } catch {
      /* they stay at their normal level */
    }
  }
  private say() {
    this.ports.send({ t: 'call', on: this.on, muted: this.muted });
  }
  private drop() {
    for (const p of this.peers.values()) p.close();
    this.peers.clear();
    this.call = 0;
  }
  /** Has a connection to everyone else in the call, and no one who isn't. */
  private match() {
    if (!this.on || !this.call || !this.room) return;
    const there = new Map(this.room.players.filter(p => p.voice && p.id !== this.id).map(p => [p.id, p.voice!]));
    for (const [id, p] of this.peers) {
      if (!there.has(id)) {
        p.close();
        this.peers.delete(id);
      }
    }
    for (const [id, call] of there) {
      if (this.peers.get(id)?.call !== call) this.add(id, call);
    }
    this.levels();
  }
  private add(id: number, call: number) {
    const mine = this.call;
    this.peers.get(id)?.close();
    const p = new Peer(
      call,
      mine > call,
      this.mic,
      this.relay,
      n => this.ports.send({ t: 'signal', to: id, call, mine, data: JSON.stringify(n) }),
      () => this.ports.changed(),
    );
    this.peers.set(id, p);
    this.levels();
    return p;
  }
  private measure(mic: MediaStream) {
    try {
      const ctx = new AudioContext();
      const node = ctx.createAnalyser();
      ctx.createMediaStreamSource(mic).connect(node);
      this.meter = { ctx, node, data: new Float32Array(node.fftSize) };
    } catch {
      /* only the picture of their own voice is lost */
    }
  }
  private watch() {
    // A tab can disappear without pagehide, even hours into a call.
    if (this.call && Date.now() - this.saved >= 10_000) this.remember();
    const now = performance.now() / 1000;
    if (this.shape) this.levels();
    if (this.meter && !this.muted) {
      const { node, data } = this.meter;
      node.getFloatTimeDomainData(data);
      const level = Math.sqrt(data.reduce((a, v) => a + v * v, 0) / data.length);
      this.loudest = Math.max(this.loudest, level);
      if (this.meter.ctx.state === 'running') this.speech.hear(level);
      if (level > LOUD) {
        this.spoke = now;
        this.ports.spoke();
      }
    }
    for (const p of this.peers.values()) {
      p.mute(this.muted, now);
      if (p.connected) {
        if (p.level() > LOUD) p.heard = now;
        continue;
      }
      if (now - p.tried < RETRY) continue;
      p.gaveUp();
      if (p.offers) p.offer();
      else p.tried = now;
      this.ports.changed();
    }
    this.show();
    if (this.call && now >= this.reportAt) {
      this.reportAt = now + REPORT;
      void this.tellHow();
    }
  }
  /** Tells the server how the call goes, for an admin to help with. Nothing of what is said. */
  private async tellHow() {
    const { call, meter, mixer, loudest } = this;
    this.loudest = 0;
    const peers = [...this.peers];
    const others = new Map(this.others().map(p => [p.id, p]));
    const speech = this.speech.report();
    const blocked = (p: Peer) => p.connected && !!p.audio.srcObject && p.audio.paused;
    const held = peers.some(([, p]) => blocked(p)) || mixer?.state === 'suspended';
    // One whose meter isn't running says nothing.
    const silent = !!this.mic && !this.muted && meter?.ctx.state === 'running' && loudest < DEAD_QUIET;
    const links = await Promise.all(
      peers.map(([id, p]) => {
        const { name = '', muted = false } = others.get(id) ?? {};
        return p.measure(id, voiceLevel(name), muted);
      }),
    );
    if (call !== this.call) return;
    this.ports.send({ t: 'voice', call, mic: !!this.mic, silent, held, relay: !!this.relay, speech, links });
  }
  /**
   * Lights up whoever is speaking, wherever they are on the page. Straight to the page, as it changes too often to draw
   * everything again.
   */
  private show() {
    const now = performance.now() / 1000;
    for (const e of document.querySelectorAll<HTMLElement>('[data-who]')) {
      const id = Number(e.dataset.who);
      const peer = this.peers.get(id);
      const at = id === this.id ? this.spoke : peer?.earshot ? peer.heard : -1;
      e.toggleAttribute('data-speaking', this.on && at >= 0 && now - at < HOLD && this.talk(id) === 'on');
    }
  }
}
