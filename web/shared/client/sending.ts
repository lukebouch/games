// What each person's page sends everyone else in the voice call, kept to what they need: a few packets a second while
// nobody talks, and none at all while muted. Where a browser won't have it, it goes on sending silence instead.

/**
 * Seconds someone stays muted before sending to them stops. Until then it is silence that is sent, so that the last
 * word ends rather than breaks off, and a quick press on and off changes nothing.
 */
export const HUSH = 1;
/** Packets, about a second of talking. Someone quiet sends two or three a second. */
const TELLING = 50;

/**
 * The other side's description, with a request to spare them silence (Opus's DTX). A browser goes by what the other's
 * says, so it needs nothing of theirs, whichever page they have.
 */
export function sparing(d: RTCSessionDescriptionInit): RTCSessionDescriptionInit {
  const { type, sdp } = d;
  const opus = typeof sdp === 'string' && /^a=rtpmap:(\d+) opus\//im.exec(sdp)?.[1];
  if (!opus) return d;
  const line = new RegExp(`^a=fmtp:${opus} (?!.*usedtx=).+`, 'm');
  return line.test(sdp) ? { type, sdp: sdp.replace(line, '$&;usedtx=1') } : d;
}

/** The percentage of sound lost on the way. One packet lost of a quiet person's few says nothing. */
export const lossOf = (got: number, lost: number) =>
  got + lost < TELLING ? 0 : Math.round((lost / (got + lost)) * 1000) / 10;

/**
 * The microphone on its way to one person. Whether anything can be heard is up to the track, which is off while muted.
 * This only saves sending the silence. The track stays where it is: taken out and put back, Chrome plays whatever comes
 * after it a second late, and stays behind.
 */
export class Sending {
  private sender: Pick<RTCRtpSender, 'getParameters' | 'setParameters'>;
  private failed: (e: unknown) => void;
  /** Muted since then, in seconds, or -1. */
  private since = -1;
  /** Told to stop, and not known to have started again since. */
  private stopped = false;
  /** The browser won't stop. */
  private refused = false;
  /** Goes up with each request, as only the answer to the last one counts. */
  private asked = 0;
  constructor(sender: Sending['sender'], failed: (e: unknown) => void) {
    this.sender = sender;
    this.failed = failed;
  }
  /** Called often while they are connected, and at once when unmuted. */
  keep(muted: boolean, now: number) {
    if (!muted) {
      this.since = -1;
      // Until it has worked.
      if (this.stopped) void this.start();
      return;
    }
    if (this.since < 0) this.since = now;
    if (!this.stopped && !this.refused && now - this.since >= HUSH) void this.stop();
  }
  private async stop() {
    const turn = ++this.asked;
    this.stopped = true;
    try {
      await this.set(false);
    } catch (e) {
      this.refused = true;
      if (turn === this.asked) this.stopped = !this.on();
      this.failed(e);
    }
  }
  private async start() {
    const turn = ++this.asked;
    try {
      await this.set(true);
      // Muted again meanwhile, it is stopped anew once that has lasted.
      if (turn === this.asked && this.on()) this.stopped = false;
    } catch (e) {
      this.failed(e);
    }
  }
  private on() {
    return this.sender.getParameters?.().encodings?.every(e => e.active !== false) ?? true;
  }
  private set(active: boolean) {
    const p = this.sender.getParameters();
    // Firefox had none to set before it followed the standard.
    if (!p.encodings?.length) throw new Error('nothing to set');
    for (const e of p.encodings) e.active = active;
    return this.sender.setParameters(p);
  }
}
