import type { Kit } from '../../shared/client/audio.ts';

// Engines, tyres, scraping and fire go on for as long as they last, so they are in engine.ts.
// `vol` is how near: 1 is right here.
/** Struck sheet steel: partials that don't belong together, ringing off one by one. */
const steel = ({ out, tone, hiss, noise }: Kit, t: number, f: number, vol: number, len = 0.5) => {
  for (const [m, v, l] of [[1, 0.2, 1], [1.47, 0.15, 0.8], [2.21, 0.12, 0.6], [3.43, 0.08, 0.42], [4.9, 0.05, 0.28]]) tone({ wave: 'triangle', from: f * m, to: f * m * 0.97, t, len: len * l, vol: v * vol, out });
  hiss(noise, t, 0.04, 0.3 * vol, out, ['highpass', 2400]);
};
const thud = ({ out, tone, hiss, noise }: Kit, t: number, vol: number, len = 0.25, low = 34) => { tone({ wave: 'sine', from: 130, to: low, t, len, vol, out }); hiss(noise, t, len * 0.6, vol * 0.4, out, ['lowpass', 800, 120]); };
/** Bits coming down afterwards. */
const rattle = (k: Kit, n: number, vol: number, from = 0.08) => { for (let i = 0; i < n; i++) steel(k, k.t + from + i * 0.05 + Math.random() * 0.06, 600 + Math.random() * 1400, vol * (1 - i / n) * 0.6, 0.12); };

/** A hit, by how hard (0 to about 2). Two cars meeting is heavier than a car meeting a wall.
 * A boom felt in the chest, a slap of body on body, sheet metal folding in a run of crunches, a clang, then things falling off. */
export const crash = (n: number, vol: number, cars = true) => (k: Kit) => {
  const s = Math.min(2, n) * vol, w = cars ? 1 : 0.75, big = Math.min(1, s);
  // The boom: two low sines falling, longer the harder the hit.
  k.tone({ wave: 'sine', from: 110, to: 28, t: k.t, len: 0.35 + s * 0.4, vol: Math.min(1, 0.45 + s * 0.45) * w, out: k.out });
  k.tone({ wave: 'sine', from: 72, to: 22, t: k.t + 0.01, len: 0.45 + s * 0.45, vol: Math.min(0.8, 0.25 + s * 0.4) * w, out: k.out });
  // The slap: a short loud burst at the moment of contact.
  k.hiss(k.noise, k.t, 0.05 + s * 0.03, Math.min(0.9, 0.35 + s * 0.4) * w, k.out, ['lowpass', 2400 + s * 2000, 300]);
  thud(k, k.t, Math.min(1, 0.4 + s * 0.5), 0.2 + s * 0.2, 26);
  // The metal giving way: a ripple of crunches, more and longer the harder it was.
  k.hiss(k.crunch, k.t, 0.15 + s * 0.35, Math.min(0.75, 0.2 + s * 0.35), k.out, ['lowpass', 2200 + s * 1400, 220]);
  const folds = 2 + Math.round(s * 4);
  for (let i = 0; i < folds; i++) k.hiss(k.crunch, k.t + 0.02 + i * (0.03 + Math.random() * 0.03), 0.06 + Math.random() * 0.06, Math.min(0.6, 0.15 + s * 0.3) * (1 - i / (folds + 1)), k.out, ['bandpass', 700 + Math.random() * 1600, 300]);
  steel(k, k.t, 120 + Math.random() * 60, Math.min(1, 0.45 + s * 0.45), 0.35 + s * 0.45);
  if (s > 0.3) { steel(k, k.t + 0.025, 230 + Math.random() * 90, Math.min(1, s * 0.6), 0.55); k.hiss(k.crunch, k.t + 0.05, 0.3 + s * 0.25, s * 0.3, k.out, ['bandpass', 900, 2600]); }
  if (s > 0.55) { rattle(k, 4 + Math.round(s * 4), Math.min(1, s * 0.6)); k.duck(); }
  // The biggest: a second, deeper boom as the cars settle back down on their springs.
  if (s > 1) { thud(k, k.t + 0.12, big * 0.7, 0.4, 20); k.hiss(k.crunch, k.t + 0.1, 0.5, 0.3 * big, k.out, ['lowpass', 900, 120]); }
};
/** Safety glass bursting into cubes, then tinkling down. A headlight is smaller. */
export const glass = (light: boolean, vol: number) => (k: Kit) => {
  const v = (light ? 0.45 : 1) * vol;
  k.hiss(k.noise, k.t, 0.08, 0.5 * v, k.out, ['highpass', 3800]);
  for (let i = 0; i < (light ? 4 : 12); i++) k.tone({ wave: 'sine', from: 2600 + Math.random() * 4200, t: k.t + 0.02 + Math.random() * (light ? 0.15 : 0.5), len: 0.05 + Math.random() * 0.08, vol: 0.06 * v, out: k.out });
};
/** A panel or a wheel tearing off. */
export const tear = (vol: number) => (k: Kit) => { k.hiss(k.crunch, k.t, 0.22, 0.32 * vol, k.out, ['bandpass', 1500, 3200]); steel(k, k.t + 0.03, 340 + Math.random() * 120, 0.5 * vol, 0.4); rattle(k, 3, 0.5 * vol, 0.25); };
/** The engine gives out: a bang, a whoomp of fire, and the crowd. */
export const wreck = (mine: boolean, vol: number) => (k: Kit) => {
  thud(k, k.t, vol, 0.6, 24); k.hiss(k.crunch, k.t, 0.5, 0.45 * vol, k.out, ['lowpass', 1400, 120]);
  k.hiss(k.noise, k.t + 0.08, 1.2, 0.35 * vol, k.out, ['bandpass', 280, 1600]);
  steel(k, k.t + 0.02, 110, 0.6 * vol, 0.8); rattle(k, 5, 0.5 * vol, 0.2);
  if (mine) { for (const [f, d] of [[220, 0], [196, 0.18], [147, 0.36]]) k.tone({ wave: 'sawtooth', from: f, to: f * 0.97, t: k.t + 0.3 + d, len: 0.3, vol: 0.09, out: k.out, hold: true }); k.duck(); }
};
/** Into the pit: a long way down, then the landing. */
export const fall = (vol: number) => (k: Kit) => { k.tone({ wave: 'sine', from: 600, to: 120, t: k.t, len: 1.2, vol: 0.12 * vol, out: k.out }); k.hiss(k.noise, k.t, 1.1, 0.12 * vol, k.out, ['bandpass', 700, 300]); thud(k, k.t + 1.25, 0.8 * vol, 0.5, 20); };
/** A thousand people at once. */
export const roar = (n: number) => (k: Kit) => {
  const v = Math.min(1, n);
  k.hiss(k.noise, k.t, 1.8 + v, 0.09 + v * 0.12, k.out, ['bandpass', 650, 900]);
  k.hiss(k.noise, k.t + 0.1, 1.4 + v, 0.05 + v * 0.08, k.out, ['bandpass', 1500, 2400]);
  for (let i = 0; i < 6 * v; i++) k.tone({ wave: 'sine', from: 1800 + Math.random() * 900, to: 2400 + Math.random() * 800, t: k.t + 0.1 + Math.random() * 0.6, len: 0.25, vol: 0.012, out: k.out, vibrato: true });
};
export const land = (vol: number) => (k: Kit) => { thud(k, k.t, 0.6 * vol, 0.22); steel(k, k.t + 0.02, 290, 0.3 * vol, 0.15); k.hiss(k.noise, k.t, 0.15, 0.15 * vol, k.out, ['lowpass', 900, 200]); };
export const bale = (vol: number) => (k: Kit) => { thud(k, k.t, 0.5 * vol, 0.2, 60); k.hiss(k.noise, k.t, 0.3, 0.2 * vol, k.out, ['bandpass', 2200, 900]); };
/** Old car horns: two notes, a little flat, each car its own. */
export const horn = (who: number, vol: number) => ({ t, out, tone }: Kit) => {
  const f = 330 + (((who % 7) + 7) % 7) * 18;
  for (const m of [1, 1.26]) for (const d of [0, 3]) tone({ wave: 'square', from: f * m * 0.98, to: f * m, t, len: 0.45, vol: 0.035 * vol, out, hold: true, vibrato: d > 0 });
};
export const crown = (mine: boolean) => ({ t, out, n, tone }: Kit) => { [0, 2, 4, 7].forEach((i, k) => tone({ wave: 'p25', from: n(i + 7), t: t + k * 0.08, len: 0.2, vol: mine ? 0.16 : 0.08, out })); };
export const back = ({ t, out, tone }: Kit) => { for (const [f, d] of [[440, 0], [660, 0.09]]) tone({ wave: 'p50', from: f, t: t + d, len: 0.12, vol: 0.1, out }); };
export const tick = (k: Kit) => { for (const f of [440, 443]) k.tone({ wave: 'p50', from: f, t: k.t, len: 0.16, vol: 0.12, out: k.out, hold: true }); };
export const go = (k: Kit) => { for (const f of [880, 885, 440]) k.tone({ wave: 'p50', from: f, t: k.t, len: 0.7, vol: 0.1, out: k.out, hold: true }); k.hiss(k.noise, k.t, 1.2, 0.15, k.out, ['bandpass', 800, 3000]); };
