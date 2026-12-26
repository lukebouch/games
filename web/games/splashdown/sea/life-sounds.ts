// What there is to hear under water: air coming up, shrimps snapping on the reef, and far off, dolphins and a whale.
// Little above 620 Hz is heard down there (engine/spatial.ts), so all of it is lower than it would be, and what is
// highest is loud.
import type { Sound } from '../../../engine/sounds.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);

/** A second or so of a stream of bubbles, each a small round note going up. Laid end over end it never stops. */
export const bubbling: Sound = ({ t, out, tone, hiss, crunch }) => {
  for (let i = 0; i < 11; i++) {
    const f = between(210, 620);
    const at = t + i * 0.1 + between(0, 0.07);
    tone({
      wave: 'sine',
      from: f,
      to: f * between(1.35, 1.9),
      t: at,
      len: between(0.05, 0.11),
      vol: between(0.05, 0.13),
      out,
    });
  }
  hiss(crunch, t, 1.5, 0.11, out, ['lowpass', 420, 300]);
};
/** Shrimps, cracking like a pan of hot fat. */
export const snaps: Sound = ({ t, out, hiss, noise }) => {
  let at = t;
  for (let i = 0; i < 12; i++) {
    at += between(0.02, 0.16);
    hiss(noise, at, 0.022, between(0.3, 0.85), out, ['bandpass', between(800, 1500), 700]);
  }
};
/** A dolphin looking about by ear, faster as it finds something, and then a whistle to the others. */
export const clicks: Sound = ({ t, out, tone, hiss, noise }) => {
  let at = t;
  for (let i = 0; i < 22; i++) {
    at += 0.085 * 0.91 ** i + 0.012;
    hiss(noise, at, 0.016, 0.6, out, ['bandpass', 1100, 850]);
  }
  const f = between(520, 660);
  tone({ wave: 'sine', from: f, to: f * 1.7, t: at + 0.12, len: 0.22, vol: 0.2, out });
  tone({ wave: 'sine', from: f * 1.7, to: f * 1.2, t: at + 0.32, len: 0.3, vol: 0.18, out });
};
/** Three or four long notes that slide, from a very long way off. */
export const song: Sound = ({ t, out, tone, hiss, crunch }) => {
  let at = t;
  const low = between(88, 118);
  for (const [from, to, len] of [
    [1, 1.5, 1.7],
    [1.5, 1.12, 1.3],
    [2, 3.1, 0.9],
    [1.5, 0.75, 2.4],
  ]) {
    if (Math.random() < 0.15) continue;
    // Each comes back off the sea bed, fainter.
    for (const [late, loud] of [
      [0, 1],
      [0.42, 0.35],
      [0.95, 0.14],
    ]) {
      for (const [n, vol] of [
        [1, 0.16],
        [2.01, 0.05],
        [3, 0.018],
      ])
        tone({
          wave: 'sine',
          from: low * from * n,
          to: low * to * n,
          t: at + late,
          len,
          vol: vol * loud,
          out,
          hold: true,
        });
    }
    at += len + between(0.15, 0.5);
  }
  hiss(crunch, t, at - t + 1, 0.05, out, ['lowpass', 180]);
};
/** Something soft that wasn't there a moment ago leaves in a hurry. */
export const ink: Sound = ({ t, out, tone, hiss, crunch, noise }) => {
  hiss(crunch, t, 0.4, 0.4, out, ['lowpass', 900, 160]);
  hiss(noise, t, 0.18, 0.12, out, ['bandpass', 1400, 400]);
  for (let i = 0; i < 6; i++) {
    const f = between(260, 520);
    tone({ wave: 'sine', from: f, to: f * 1.8, t: t + 0.05 * i, len: 0.06, vol: 0.08, out });
  }
};
