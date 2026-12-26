import type { Sound } from '../../../engine/sounds.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);
/** A ranger holding the microphone too close: a click, a mumble with the words' own rhythm and tune, and a click. */
export const voice =
  (words: string): Sound =>
  ({ t, out, tone, hiss, noise, crunch }) => {
    hiss(noise, t, 0.05, 0.2, out, ['bandpass', 2400, 1500]);
    tone({ wave: 'square', from: 1180, t: t + 0.03, len: 0.05, vol: 0.02, out });
    let at = t + 0.16;
    const all = words.split(/\s+/);
    const low = between(118, 132);
    for (const [i, w] of all.entries()) {
      const n = Math.max(1, Math.min(4, Math.round(w.replace(/[^a-z]/gi, '').length / 2.8)));
      const stop = /[.,:!?]$/.test(w);
      for (let j = 0; j < n; j++) {
        // Up as a sentence gets going, and down to its end.
        const c = w.charCodeAt(j % w.length);
        const hz = low * (1 + (c % 7) * 0.035 + (i % 4 === 1 && !j ? 0.16 : 0) - (stop && j === n - 1 ? 0.2 : 0));
        const len = 0.055 + (c % 3) * 0.012;
        const open = 480 + ((c * 37) % 620);
        tone({ wave: 'sawtooth', from: hz, to: hz * 0.93, t: at, len, vol: 0.035, out });
        tone({ wave: 'triangle', from: open, to: open * 0.8, t: at, len: len * 0.9, vol: 0.05, out });
        tone({ wave: 'sine', from: open * 2.3, to: open * 2, t: at, len: len * 0.8, vol: 0.018, out });
        if (c % 5 === 0) hiss(noise, at, 0.03, 0.05, out, ['bandpass', 3000, 2400]);
        at += len + 0.022;
      }
      at += stop ? 0.2 : 0.035;
      if (at > t + 5.5) break;
    }
    hiss(crunch, t + 0.05, at - t, 0.035, out, ['bandpass', 1900, 1900]);
    hiss(noise, at + 0.03, 0.09, 0.22, out, ['bandpass', 1500, 2600]);
    tone({ wave: 'square', from: 880, t: at + 0.05, len: 0.05, vol: 0.02, out });
  };
