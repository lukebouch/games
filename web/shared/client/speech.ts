// How loud somebody talks, told apart from the room around them, and how much to turn them up or down so that everyone
// in the call sounds about as loud. Levels are in dB, where 0 is as loud as sound goes.

import type { Speaking } from '../protocol.ts';

/** How loud everyone is brought to. Close to where a browser's own gain control aims. */
export const NORMAL = -26;
/** Somebody quiet is only turned up so far, as whatever is behind them comes up too. */
const MOST_UP = 6;
const MOST_DOWN = 12;
/** What is behind them is never turned up past this. */
const BACKGROUND = -45;
/** As quiet as it is measured. */
const SILENT = -80;
/** Talking is at least this loud, and this much louder than what is behind it. */
const FAINTEST = -50;
const ABOVE = 10;
// In samples, of which the call takes about eight a second.
/** What the background is judged by: half a minute, with pauses in it however much somebody talks. */
const AROUND = 250;
/** Of talking alone, however long ago: about 12 seconds of it, and 3 before it says anything. */
const TALK = 100;
const ENOUGH = 25;
/** Less of a change than this is left alone, or everyone would always be on the move. */
const WORTH = 2;

/** `dB` more, as what to multiply the sound by. */
export const gainOfDb = (dB: number) => 10 ** (dB / 20);
const dBOf = (rms: number) => Math.max(SILENT, 20 * Math.log10(Math.max(rms, 1e-9)));
const mean = (levels: number[]) => 10 * Math.log10(levels.reduce((a, l) => a + 10 ** (l / 10), 0) / levels.length);
/** As the ear has it: the quiet ends of words, and clicks between them, don't count. */
function loudness(levels: number[]) {
  const from = mean(levels) - 10;
  return mean(levels.filter(l => l >= from));
}
const last = (list: number[], level: number, most: number) => {
  list.push(level);
  if (list.length > most) list.shift();
};

export class Speech {
  private around: number[] = [];
  private talk: number[] = [];
  /** Talking since the last report. */
  private lately: number[] = [];
  private auto = 0;

  /** A moment of an open microphone, from 0 to 1. */
  hear(rms: number) {
    const level = dBOf(rms);
    last(this.around, level, AROUND);
    if (level < Math.max(FAINTEST, this.noise + ABOVE)) return;
    last(this.talk, level, TALK);
    last(this.lately, level, TALK);
  }
  private get noise() {
    const sorted = [...this.around].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 10)] ?? SILENT;
  }
  /** Since the last one. Nothing until the microphone has been open. */
  report(): Speaking | undefined {
    if (!this.around.length) return undefined;
    const { lately, talk, noise } = this;
    this.lately = [];
    const now = lately.length ? { now: Math.round(loudness(lately)) } : {};
    if (talk.length < ENOUGH) return { noise: Math.round(noise), ...now };
    const loud = loudness(talk);
    // Only by what they say: silence changes nothing.
    if (lately.length) {
      const up = Math.min(MOST_UP, Math.max(0, BACKGROUND - noise));
      const want = Math.round(Math.max(-MOST_DOWN, Math.min(up, NORMAL - loud)));
      if (Math.abs(want - this.auto) >= WORTH) this.auto = want;
    }
    return { noise: Math.round(noise), ...now, loud: Math.round(loud), auto: this.auto };
  }
}
