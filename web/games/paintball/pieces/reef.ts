// What grows and lies on the sea bed off Splashdown's island, at 0: coral, kelp, bones and vents, and a way in under the land.
import { choice, data, num, piece } from './piece.ts';

/** Coral of every shape inside `r` metres, thickest in the middle. */
piece('Nature and rock', 'ground', 'Coral garden', { r: num(10, 3, 26, 1), look: choice('bright', 'bright', 'pale', 'deep'), seed: num(1, 0, 99, 1) }, (k, { r }) => { for (let i = 0; i < 8; i++) k.off(1.2, 1 + i % 3, 1.2, ['#ff7a8a', '#ffb347', '#8f6cf0'][i % 3], Math.cos(i * 2.4) * r * 0.7, 0, Math.sin(i * 2.4) * r * 0.7); });
/** Kelp in rows with lanes between, up to `h` metres high, to hide in. */
piece('Nature and rock', 'ground', 'Kelp forest', { w: num(20, 6, 60, 1), d: num(20, 6, 60, 1), h: num(8, 2, 14, 0.5), seed: num(1, 0, 99, 1) }, (k, { w, d, h }) => { for (let i = 0; i < 10; i++) k.veil(0.8, h, 0.8, '#5f8a35', ((i * 7) % 10 / 10 - 0.45) * w, 0, ((i * 3) % 10 / 10 - 0.45) * d); });
/** A clam as big as a bed, a pearl or something better in it. */
piece('Nature and rock', 'ground', 'Giant clam', { seed: num(1, 0, 99, 1) }, k => { k.off(3, 0.8, 2.2, '#c9b7d6', 0, 0, 0); k.mark('loot', 0, 0.8, 0); });
/** An arch of rock to swim through. */
piece('Nature and rock', 'ground', 'Sea arch', { w: num(12, 6, 24, 1), h: num(7, 3, 11, 0.5), seed: num(1, 0, 99, 1) }, (k, { w, h }) => { for (const s of [-1, 1]) k.off(3, h - 2, 3, '#7c818c', s * (w / 2 - 1.5), 0, 0); k.off(w, 2, 3, '#8c909a', 0, h - 2, 0); });
/** A whale's skeleton, its ribs to swim between. */
piece('Nature and rock', 'ground', 'Whale fall', { l: num(20, 10, 30, 1) }, (k, { l }) => { k.off(l, 0.6, 0.8, '#f1ead8', 0, 0, 0); k.mark('loot', 0, 0.6, 1.5); });
/** Chimneys that give off smoke, and bubbles of air to breathe. */
piece('Nature and rock', 'ground', 'Sea vents', { seed: num(1, 0, 99, 1) }, k => { k.off(1.4, 3, 1.4, '#4a4650', 0, 0, 0); k.mark('vent', 2, 0, 0); });
/** A cave under water from mouth to mouth, dug into the land or the bed. Each of `keys` is an x, how high its floor is there, a z, how wide it is and how high its roof is over the floor, and any with a 1 after that has air under its roof from `sea` up. */
piece('Underground', 'underground', 'Sea cave', { keys: data(), sea: num(-0.6, -20, 20), seed: num(1, 0, 99, 1) }, () => {});
