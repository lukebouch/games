// How each district plays the island's tune: its chords, its own way of singing it, who takes the lead, and the band
// behind. All of them keep to the notes of the match's one key, each at home on another of its steps,
// which is what makes the peaks sound open, the canyon lonely and the temple strange, and lets any of them turn into
// any other at a bar line without a wrong note.
import type { Chords, Instrument, Line, Page, Tune } from './score.ts';
import type { District } from './regions.ts';

export type Lead = { i: Instrument; octave: number; g: number; pan?: number };
export type Theme = {
  /** What it is called where it is listed to be heard (page.ts), and what it should sound like. */
  name: string;
  chords: Record<Line, Chords>;
  tune: Record<Line, Tune>;
  leads: readonly Lead[];
  /** The chord held underneath, all there is of it out between places. */ bed(p: Page): void;
  /** Everyone else. */ band(p: Page): void;
  /** What answers the tune. */ answer?(p: Page): void;
};
const T = 1 / 3;

export const THEMES: Record<District, Theme> = {
  // The tune as it is, over picked guitar: a clear morning by the water.
  lake: {
    name: 'Mirror Lake and the meadows',
    chords: { a: [0, 3, 5, 4], b: [0, 3, [1, 4], 0], c: [5, 3, 1, 4] },
    tune: {
      a: ['0:1 4:1 9:1.5 8:.5', '7:1 5:.5 7:.5 4:2', '2:1 4:1 5:1.5 7:.5', '8:3 _:1'],
      b: ['0:1 4:1 9:1.5 8:.5', '7:1 5:.5 7:.5 4:2', '5:1 4:.5 2:.5 1:1.5 2:.5', '0:3 _:1'],
      c: ['5:1.5 7:.5 9:2', '8:1 7:1 5:2', '5:1.5 7:.5 8:1 9:1', '11:1 9:1 8:2'],
    },
    leads: [
      { i: 'flute', octave: 1, g: 0.42, pan: -0.15 },
      { i: 'piano', octave: 1, g: 0.55, pan: 0.1 },
      { i: 'clarinet', octave: 0, g: 0.42, pan: 0.15 },
    ],
    bed(p) {
      p.hold('strings', 55, 0.13);
      p.put('strings', p.low(40), 0, 4, 0.12);
    },
    band(p) {
      const way = p.pick(
        [
          [0, 2, 3, 4, 3, 2, 3, 2],
          [0, 3, 2, 4, 3, 5, 4, 2],
          [0, 2, 4, 3, 5, 3, 4, 3],
        ],
        1,
      );
      way.forEach((i, k) => p.put('guitar', p.tone(i, 50, k / 2), k / 2, 1.6, k % 4 ? 0.2 : 0.28, 0.25));
      p.put('bass', p.low(33), 0, 1.8, 0.34);
      p.put('bass', p.low(33, 2, true), 2, 1.6, 0.26);
      p.beat('shake', 'x.x.X.x.', 2, 0.035, -0.4);
      p.beat('brush', '..x...x.', 2, 0.05, 0.1);
    },
    answer(p) {
      if (p.bar === 3)
        [7, 9, 11].forEach((d, k) =>
          p.put('harp', p.deg(d + (p.part === 'b' ? 0 : -3), 0), 2.5 + k * 0.5, 2, 0.16, 0.45),
        );
    },
  },
  // Wide and slow, with a note in every chord that never quite settles: horns across a valley, and bells giving them
  // back.
  peaks: {
    name: 'The peaks and Granite Valley',
    chords: { a: [[3, 0], 0, 5, 4], b: [[3, 0], 0, 4, 3], c: [[3, 0], 1, 5, 4] },
    tune: {
      a: ['0:1 4:1 9:2', '7:1.5 5:.5 4:2', '2:1 4:1 5:1 7:1', '8:4'],
      b: ['0:1 4:1 9:2', '7:1.5 5:.5 4:2', '5:1 4:1 2:1 1:1', '0:4'],
      c: ['5:1 7:1 9:2', '8:1 7:1 5:2', '5:1 7:1 8:1 9:1', '11:2 8:2'],
    },
    leads: [
      { i: 'horn', octave: 0, g: 0.5, pan: -0.25 },
      { i: 'strings', octave: 1, g: 0.4 },
      { i: 'choir', octave: 0, g: 0.46, pan: 0.1 },
    ],
    bed(p) {
      p.hold('strings', 62, 0.11);
      p.put('strings', p.low(36), 0, 4, 0.15);
      if (p.pick([1, 0], 2)) p.hold('choir', 53, 0.07, 2);
    },
    band(p) {
      const way = p.pick(
        [
          [0, 1, 2, 3, 4, 5, 4, 3],
          [0, 2, 4, 6, 5, 4, 3, 2],
          [0, 3, 1, 4, 2, 5, 3, 4],
        ],
        1,
      );
      way.forEach((i, k) => p.put('harp', p.tone(i, 50, k / 2), k / 2, p.ring(k / 2, 2.4), k ? 0.17 : 0.24, 0.35));
      if (p.bar === 0) {
        p.put('timpani', p.low(38), 0, 3, 0.3);
        p.hit('cymbal', 0, 0.05, 0.3);
      }
      if (p.bar === 3) {
        for (const [at, g] of [
          [2, 0.12],
          [2.5, 0.14],
          [3, 0.18],
          [3.5, 0.24],
        ])
          p.put('timpani', p.low(38), at, 0.6, g);
      }
      if (p.chance() < 0.6) p.put('glock', p.tone(Math.floor(p.chance() * 4), 82, 1.5), 1.5, 2, 0.05, -0.5);
      if (p.chance() < 0.6) p.put('glock', p.tone(Math.floor(p.chance() * 4), 82, 3.5), 3.5, 2, 0.045, 0.5);
    },
    answer(p) {
      if (p.bar % 2 === 1) p.sing('chimes', p.bar === 1 ? '_:2 7:.5 5:.5 4:1' : '_:1 8:.5 9:.5 8:2', 1, 0.13, 0.5, 1.6);
    },
  },
  // Close, green and busy underfoot: marimba going round under the trees, hand drums and a wooden flute that stops to
  // listen.
  grove: {
    name: 'Giant Grove and the woods',
    chords: { a: [1, 4, 1, 5], b: [1, 4, 0, 1], c: [4, 2, 1, 4] },
    tune: {
      a: ['1:1.5 5:.5 10:1 9:1', '8:.5 _:.5 6:.5 5:2.5', '_:.5 3:.5 5:1 6:.5 8:1.5', '9:2.5 _:1.5'],
      b: ['1:1.5 5:.5 10:1 9:1', '8:.5 _:.5 6:.5 5:2.5', '_:.5 6:.5 5:1 3:.5 2:1.5', '1:2.5 _:1.5'],
      c: ['6:1.5 8:.5 10:2', '9:1 8:.5 6:2.5', '6:1 8:.5 9:.5 10:2', '12:1 10:1 8:2'],
    },
    leads: [
      { i: 'flute', octave: 1, g: 0.44, pan: 0.2 },
      { i: 'kalimba', octave: 1, g: 0.5, pan: -0.1 },
      { i: 'bamboo', octave: 1, g: 0.44, pan: 0.25 },
    ],
    bed(p) {
      p.hold('strings', 50, 0.1);
      p.strum('vibes', 57, 0, 4, 0.1, 0.3, 3, 0.12);
    },
    band(p) {
      const way = p.pick(
        [
          [0, 2, 1, 3, 2, 4],
          [0, 1, 3, 2, 3, 1],
          [0, 3, 2, 3, 1, 4],
        ],
        1,
      );
      [0, 0.75, 1.5, 2, 2.75, 3.5].forEach((at, k) =>
        p.put('marimba', p.tone(way[k], 48, at), at, 0.8, k ? 0.24 : 0.32, -0.3),
      );
      if (p.pick([1, 0], 3) || p.part === 'groove')
        [0.5, 1.25, 2.25, 3, 3.75].forEach((at, k) =>
          p.put('kalimba', p.tone([2, 1, 3, 2, 1][k], 67, at), at, 1, 0.13, 0.4),
        );
      p.put('bass', p.low(33), 0, 1.3, 0.32);
      p.put('bass', p.low(33, 2, p.bar % 2 === 1), 2.5, 1, 0.24);
      p.beat('frame', 'X.........x.....', 4, 0.22);
      p.beat('frameTap', '....x..x....x..x', 4, 0.09, 0.3);
      p.beat('shake', 'x.xXx.xXx.xXx.xX', 4, 0.028, -0.45);
      if (p.bar === 3) p.beat('log', '..........x.x.xX', 4, 0.12, -0.2);
    },
  },
  // Empty country: a whistle, a guitar with a shiver in it, and a rhythm that lopes along on its own.
  canyon: {
    name: 'The geysers and Red Canyon',
    chords: { a: [5, 3, 0, 4], b: [5, 3, 1, 5], c: [3, 1, 5, 4] },
    tune: {
      a: ['0:1 4:1 9:1.75 8:.25', '7:.75 5:.25 4:3', '2:1 4:1 5:1.75 7:.25', '8:3 _:1'],
      b: ['0:1 4:1 9:1.75 8:.25', '7:.75 5:.25 4:3', '5:1 4:1 2:1.75 1:.25', '-2:3 _:1'],
      c: ['5:1.5 7:.5 9:2', '8:1 7:1 5:2', '5:1.5 7:.5 8:1 9:1', '11:1.5 9:.5 8:2'],
    },
    leads: [
      { i: 'whistle', octave: 2, g: 0.4, pan: 0.1 },
      { i: 'twang', octave: 0, g: 0.52, pan: -0.15 },
      { i: 'trumpet', octave: 1, g: 0.42, pan: 0.2 },
      { i: 'harmonica', octave: 1, g: 0.42, pan: -0.2 },
    ],
    bed(p) {
      p.put('strings', p.low(41), 0, 4, 0.14);
      p.put('strings', p.low(41, 0, true), 0, 4, 0.1, 0.3);
      p.put('twang', p.low(38), 0, 4, 0.24, -0.35);
    },
    band(p) {
      p.put('bass', p.low(33), 0, 1.4, 0.34);
      p.put('bass', p.low(33, 2, true), 2, 1.4, 0.28);
      const lope = p.pick(
        [
          [1, 1.75, 3, 3.5, 3.75],
          [1, 1.5, 1.75, 3, 3.75],
          [0.75, 1, 2.75, 3, 3.5],
        ],
        1,
      );
      for (const at of lope) p.strum('steel', 55, at, 0.28, at % 1 ? 0.09 : 0.15, 0.35, 3, 0.012);
      p.put('steel', p.tone(0, 45), 0, 0.9, 0.2, 0.35);
      p.put('steel', p.tone(2, 45, 2), 2, 0.9, 0.17, 0.35);
      p.beat('shake2', 'X.xxX.xxX.xxX.xx', 4, 0.03, -0.45);
      p.beat('castanet', p.bar === 3 ? '........x.xxx.X.' : '....x.......x...', 4, 0.05, -0.3);
      if (p.bar === 0) p.hit('boom', 0, 0.2);
    },
    answer(p) {
      if (p.bar === 1 || p.bar === 3)
        p.sing('twang', p.bar === 1 ? '_:2.5 4:.5 2:.5 1:.5' : '_:3 1:.33 2:.33 4:.34', 0, 0.2, -0.4, 1.2);
    },
  },
  // A steam organ on a roundabout: the same tune as a waltz, two of its bars to one of everyone else's.
  fair: {
    name: 'The Boardwalk fair',
    chords: {
      a: [
        [0, 0],
        [3, 0],
        [0, 5],
        [1, 4],
      ],
      b: [
        [0, 0],
        [3, 0],
        [1, 4],
        [0, 0],
      ],
      c: [
        [5, 5],
        [1, 3],
        [5, 1],
        [0, 4],
      ],
    },
    tune: {
      a: ['0:4/3 4:2/3 9:4/3 8:2/3', '7:4/3 5:2/3 4:2', '2:4/3 4:2/3 5:4/3 7:2/3', '8:2/3 9:2/3 8:2/3 4:2'],
      b: ['0:4/3 4:2/3 9:4/3 8:2/3', '7:4/3 5:2/3 4:2', '5:4/3 4:2/3 2:4/3 1:2/3', '0:2/3 2:2/3 4:2/3 7:4/3 _:2/3'],
      c: [
        '5:2/3 6:2/3 7:2/3 9:2',
        '8:2/3 9:2/3 8:2/3 7:4/3 5:2/3',
        '5:2/3 6:2/3 7:2/3 8:4/3 9:2/3',
        '11:4/3 9:2/3 8:2',
      ],
    },
    leads: [
      { i: 'organ', octave: 1, g: 0.32, pan: -0.1 },
      { i: 'glock', octave: 2, g: 0.32, pan: 0.15 },
      { i: 'concertina', octave: 1, g: 0.32, pan: 0.2 },
      { i: 'recorder', octave: 2, g: 0.27, pan: -0.2 },
    ],
    bed(p) {
      p.hold('concertina', 55, 0.07);
      p.put('strings', p.low(41), 0, 4, 0.07);
    },
    band(p) {
      const pah = p.pick(['organ', 'pizz', 'concertina'] as const, 1);
      const soft = pah === 'pizz' ? 0.2 : 0.1;
      for (const half of [0, 2]) {
        p.put('tuba', p.low(34, half, half === 2 && p.bar % 2 === 1), half, 0.6, 0.34);
        for (const k of [2 * T, 4 * T]) p.strum(pah, 60, half + k, 0.34, soft, 0.3, 3, 0);
        p.hit('boom', half, 0.13);
        p.hit('brush', half + 2 * T, 0.05, -0.2);
        p.hit('brush', half + 4 * T, 0.05, -0.2);
      }
      if (p.bar % 2 === 0) p.hit('triangle', 0, 0.045, 0.5);
      if (p.bar === 3) [2, 2 + 2 * T, 2 + 4 * T].forEach((at, k) => p.hit(k === 2 ? 'tamb' : 'jingle', at, 0.06, 0.4));
    },
    answer(p) {
      if (p.part === 'b' && p.bar < 2) {
        for (let k = 0; k < 12; k++)
          p.put('glock', p.tone([0, 1, 2, 3, 2, 1][k % 6], 80, k * T), k * T, 0.5, 0.045, 0.5);
      }
    },
  },
  // Three to a beat, a shanty on a squeezebox and a tin whistle, with a drum like a hull on the swell.
  coast: {
    name: 'The coast and Lighthouse Point',
    chords: { a: [4, 0, 4, 3], b: [4, 0, [3, 4], 4], c: [2, 0, 5, 4] },
    tune: {
      a: [
        '-3:2/3 -3:1/3 1:2/3 1:1/3 6:4/3 5:2/3',
        '4:2/3 5:1/3 4:2/3 2:1/3 1:2',
        '-1:2/3 0:1/3 1:2/3 1:1/3 2:4/3 4:2/3',
        '5:3 _:1',
      ],
      b: [
        '-3:2/3 -3:1/3 1:2/3 1:1/3 6:4/3 5:2/3',
        '4:2/3 5:1/3 4:2/3 2:1/3 1:2',
        '2:2/3 2:1/3 1:2/3 1:1/3 -1:4/3 -2:2/3',
        '-3:3 _:1',
      ],
      c: ['2:4/3 4:2/3 6:2', '5:2/3 6:1/3 5:2/3 4:1/3 2:2', '2:4/3 4:2/3 5:1 6:1', '8:1 6:2/3 5:1/3 5:2'],
    },
    leads: [
      { i: 'recorder', octave: 2, g: 0.36, pan: 0.2 },
      { i: 'concertina', octave: 1, g: 0.4, pan: -0.15 },
      { i: 'fiddle', octave: 1, g: 0.54, pan: 0.15 },
    ],
    bed(p) {
      p.put('concertina', p.low(45), 0, 4, 0.12, -0.2);
      p.put('concertina', p.low(45, 0, true), 0, 4, 0.09, 0.2);
      p.hold('strings', 57, 0.07);
    },
    band(p) {
      const strum = p.pick(
        [
          [0, 2 * T, 1, 5 * T, 2, 8 * T, 3, 11 * T],
          [0, 1, 4 * T, 5 * T, 2, 3, 10 * T, 11 * T],
          [2 * T, 1, 5 * T, 8 * T, 3, 11 * T],
        ],
        1,
      );
      for (const at of strum) p.strum('strumstick', 57, at, 0.5, at % 1 ? 0.09 : 0.14, 0.35, 3, 0.02);
      p.put('bass', p.low(33), 0, 1.2, 0.32);
      p.put('bass', p.low(33, 2, true), 2, 1.2, 0.26);
      p.beat('frame', 'X.....X.....', 3, 0.22);
      p.beat('frameMute', p.bar === 3 ? '..xx.xx.xxxx' : '..xx.x..xx.x', 3, 0.1, 0.15);
      p.beat('tamb', '...x.....x..', 3, 0.05, -0.35);
    },
    answer(p) {
      if (p.bar === 3) p.sing('concertina', '_:2 1:2/3 2:1/3 4:2/3 5:1/3', 1, 0.14, 0.4, 0.8);
    },
  },
  // Quick and dusty: banjo rolls, a thumped bass, and a fiddle with its foot tapping.
  farm: {
    name: 'The farm and Maple Mill',
    chords: { a: [3, 1, 3, 0], b: [3, 1, 0, 3], c: [1, 3, 1, 0] },
    tune: {
      a: ['-4:1 0:.5 -2:.5 5:1 4:1', '3:.5 4:.5 3:.5 1:.5 0:2', '-2:.5 0:.5 0:1 1:1 3:1', '4:.5 3:.5 4:2 _:1'],
      b: ['-4:1 0:.5 -2:.5 5:1 4:1', '3:.5 4:.5 3:.5 1:.5 0:2', '1:.5 1:.5 0:1 -2:1 -3:1', '-4:2.5 _:1.5'],
      c: ['1:1 3:1 5:1.5 3:.5', '4:.5 5:.5 4:.5 3:.5 1:2', '1:1 3:1 4:1 5:1', '7:.5 8:.5 7:.5 5:.5 4:2'],
    },
    leads: [
      { i: 'fiddle', octave: 1, g: 0.48, pan: -0.15 },
      { i: 'harmonica', octave: 1, g: 0.42, pan: 0.15 },
      { i: 'whistle', octave: 2, g: 0.34, pan: 0.1 },
      { i: 'strumstick', octave: 1, g: 0.5, pan: -0.1 },
    ],
    bed(p) {
      p.hold('strings', 55, 0.08);
      p.put('concertina', p.low(43), 0, 4, 0.07);
    },
    band(p) {
      const roll = p.pick(
        [
          [0, 2, 4, 1, 3, 5, 2, 4],
          [0, 3, 1, 4, 2, 5, 3, 4],
          [2, 0, 4, 2, 1, 4, 2, 3],
        ],
        1,
      );
      for (let k = 0; k < 16; k++) {
        if (k % 8 !== 7) p.put('banjo', p.tone(roll[k % 8], 55, k / 4), k / 4, 0.4, k % 4 ? 0.1 : 0.15, 0.35);
      }
      p.put('bass', p.low(33), 0, 0.9, 0.36);
      p.put('bass', p.low(33, 2, true), 2, 0.9, 0.32);
      if (p.bar === 3) p.put('bass', p.low(33, 3) + 2, 3.5, 0.4, 0.2);
      for (const at of [1, 3]) {
        p.strum('steel', 55, at, 0.2, 0.13, -0.35, 3, 0.01);
        p.hit('brush2', at, 0.07, -0.1);
      }
      p.beat('castanet', '..x...x...x...xx', 4, 0.03, 0.45);
      p.hit('cajon', 0, 0.12);
      p.hit('cajon', 2, 0.1);
    },
    answer(p) {
      if (p.bar === 3) p.sing('banjo', '_:2.5 4:.25 5:.25 7:.25 8:.25 7:.5', 1, 0.16, 0.3, 1);
    },
  },
  // Old and far away: a flute with a lot of air in it, bells that answer each other, and long gongs.
  temple: {
    name: 'The Lost Temple',
    chords: { a: [2, 2, 0, 3], b: [2, 2, 3, 2], c: [0, 3, 3, 4] },
    tune: {
      a: ['2:1 6:1 11:1.5 10:.5', '9:.5 10:.25 9:.25 7:.5 6:2.5', '4:1 6:1 7:1.5 9:.5', '10:3 _:1'],
      b: ['2:1 6:1 11:1.5 10:.5', '9:.5 10:.25 9:.25 7:.5 6:2.5', '7:1 6:1 4:1 3:1', '2:3.5 _:.5'],
      c: ['7:1.5 9:.5 11:2', '10:1 9:1 7:2', '7:1.5 9:.5 10:1 11:1', '13:1 11:1 10:2'],
    },
    leads: [
      { i: 'bamboo', octave: 0, g: 0.46, pan: 0.1 },
      { i: 'zither', octave: 1, g: 0.5, pan: -0.15 },
      { i: 'chimes', octave: 1, g: 0.36, pan: 0.15 },
    ],
    bed(p) {
      p.put('choir', p.low(48), 0, 4, 0.11, -0.2);
      p.put('strings', p.low(36), 0, 4, 0.13);
      if (p.bar === 0) p.hit('gongLow', 0, 0.2);
      if (p.bar === 2 && p.chance() < 0.7) p.hit('bowl', 1, 0.07, 0.5);
    },
    band(p) {
      // Two players share one line between them, each filling the other's gaps.
      const one = p.pick(
        [
          [0, 1, 0, 2, 0, 1, 2, 1],
          [0, 2, 1, 2, 0, 2, 1, 0],
          [2, 1, 0, 1, 2, 1, 0, 2],
        ],
        1,
      );
      one.forEach((i, k) => {
        p.put('balafon', p.tone(i, 62, k / 2), k / 2, 0.6, k % 4 ? 0.13 : 0.18, -0.4);
        if (k % 2 || p.part === 'groove') p.put('chimes', p.tone(i + 1, 74, k / 2), k / 2 + 0.25, 1.2, 0.055, 0.45);
      });
      p.beat('darbuka', 'X.....x...x.....', 4, 0.16);
      p.beat('darbukaTap', '...x....x..x..x.', 4, 0.07, 0.3);
      p.hit('finger', 2, 0.05, -0.5);
      if (p.bar === 3) p.hit('frame', 2.5, 0.18);
    },
    answer(p) {
      if (p.bar === 1 || p.bar === 3)
        p.sing(
          'zither',
          p.bar === 1 ? '_:2.5 6:.25 7:.25 9:1' : '_:2 11:.25 10:.25 9:.25 7:.25 6:1',
          1,
          0.17,
          -0.45,
          1.6,
        );
    },
  },
  // Hot, still and a little crooked: brushes, a bass out for a walk, and a slide that takes its time.
  swamp: {
    name: 'Stilt Town and the swamp',
    chords: { a: [1, 1, 3, 1], b: [1, 1, 4, 1], c: [3, 1, 1, 4] },
    tune: {
      a: ['0:2/3 1:1/3 4:1 9:4/3 8:2/3', '7:2/3 8:1/3 7:2/3 5:1/3 4:2', '_:1 2:2/3 4:1/3 5:4/3 7:2/3', '8:2 _:2'],
      b: ['0:2/3 1:1/3 4:1 9:4/3 8:2/3', '7:2/3 8:1/3 7:2/3 5:1/3 4:2', '_:1 5:2/3 4:1/3 2:4/3 0:2/3', '1:3 _:1'],
      c: ['5:4/3 7:2/3 9:2', '8:2/3 9:1/3 8:2/3 7:1/3 5:2', '_:1 5:2/3 7:1/3 8:1 9:1', '11:1 9:2/3 7:1/3 8:2'],
    },
    leads: [
      { i: 'harmonica', octave: 1, g: 0.48, pan: 0.15 },
      { i: 'slide', octave: 0, g: 0.55, pan: -0.1 },
      { i: 'clarinet', octave: 0, g: 0.42, pan: 0.1 },
    ],
    bed(p) {
      p.put('strings', p.low(41), 0, 4, 0.1);
      p.put('strings', p.low(53, 0, true), 0, 4, 0.06);
      if (p.bar % 2 === 0) p.put('slide', p.low(45), 0, 5, 0.2, -0.4, -2);
    },
    band(p) {
      const walk = p.pick(
        [
          [0, 1, 2, 1],
          [0, 2, 3, 2],
          [0, 1, 2, 3],
        ],
        1,
      );
      walk.forEach((i, k) => p.put('bass', k ? p.tone(i, 31, k) : p.low(31), k, 0.85, k % 2 ? 0.28 : 0.36));
      p.beat('brush', 'x..X.xx..X.x', 3, 0.06, 0.2);
      p.beat('softKick', 'X.....x.....', 3, 0.16);
      const stab = p.pick(
        [
          [2 * T, 3 - T],
          [2 - T, 2 + 2 * T],
          [1 + 2 * T, 3 + 2 * T],
        ],
        2,
      );
      for (const at of stab) p.strum('guitar', 53, at, 0.25, 0.13, 0.4, 3, 0.02);
      if (p.bar % 2) p.hit('guiro', 2, 0.035, -0.5);
      if (p.bar === 3) p.beat('log', '......x.xx.X', 3, 0.1, -0.3);
    },
    answer(p) {
      if (p.bar === 1 || p.bar === 3) p.put('slide', p.tone(2, 60, 2), 2.5, 1.4, 0.2, -0.4, p.bar === 1 ? -2 : 2);
    },
  },
};
