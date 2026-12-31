// What lives and moves about on each of Paintball's maps, by name: fish, butterflies, what is on its clockwork duck's
// head, and who goes by beyond the fence.
import type { Pattern } from '../../../engine/butterflies.ts';
import type { Decor } from '../../../engine/decor.ts';

const monarch: Pattern = ['#ff831c', '#ffd43b', '#ffffdf'];
const morpho: Pattern = ['#00d9e9', '#3086ff', '#fff3bd'];
const copper: Pattern = ['#ff637b', '#ffac29', '#fff6b8'];
const gold = '#f9b437';
const glint = '#ffe887';
const brass = '#ac5829';
const ink = '#17233d';
const cream = '#fff1ce';
const red = '#dd3433';
const sides = [-1, 1] as const;
const TAU = Math.PI * 2;

// Broadside to someone crossing a bridge or looking out from a jetty. Each
// jump has a clear strip of open water, checked against the built maps.
// Flowers: tops of sunlit flower heads beside the walking routes. Each loop stays among the flowers, with at least two
// viewing radii to the next loop.
// Hats: local +Z faces the bill. Each fits the 40 cm square head, including on the three ducks hidden under a low
// bridge or in a tunnel.
export const DECOR: Record<string, Decor> = {
  'Dragon’s Keep': {
    aurora: true,
    hat: r => {
      r.up(0.51, 0.08, 0.52, '#177080').up(0.38, 0.13, 0.42, '#1fabb5', 0, 0.08);
      for (const s of sides)
        r.push()
          .move(s * 0.15, 0.16, 0)
          .rz(-s * 0.49)
          .up(0.09, 0.17, 0.09, glint)
          .pop();
    },
    rounds: ({ walk }) => walk([-25, 66], [25, 66], 0, '#bf2847'),
  },
  'Old Town': {
    flowers: [
      [[-57.54, 1.42, 14.35], [-55.52, 1.42, 13.84], monarch],
      [[56.87, 1.92, 27.69], [56.36, 1.92, 27.36], morpho],
      [[-56.87, 1.92, -27.69], [-56.36, 1.92, -27.36], morpho],
      [[27.86, 0.42, 49.22], [28.59, 0.42, 49.19], copper],
    ],
    // A mandarin with a pair of fresh leaves
    hat: r => {
      r.up(0.42, 0.047, 0.42, '#197457')
        .up(0.37, 0.1, 0.37, '#ff7420', 0, 0.047)
        .up(0.26, 0.06, 0.26, '#ff9423', 0, 0.147);
      for (const s of sides)
        r.push()
          .move(0, 0.21, 0)
          .rz(0.34 * s)
          .box(0.17, 0.046, 0.1, s > 0 ? '#6dc42c' : '#399643', 0.08 * s)
          .pop();
    },
    rounds: ({ drive }) => {
      drive('van', -28, 3, 0, '#17b6ad');
    },
  },
  'Fort Paintball': {
    // A crystal cavern miner’s headlamp
    hat: r => {
      r.up(0.47, 0.046, 0.52, '#255889', 0, 0, 0.04)
        .up(0.39, 0.103, 0.4, '#278cb1', 0, 0.046)
        .up(0.3, 0.06, 0.31, '#42b4d0', 0, 0.149);
      r.box(0.14, 0.14, 0.056, ink, 0, 0.112, 0.21)
        .box(0.1, 0.1, 0.04, '#68fff6', 0, 0.112, 0.255)
        .box(0.044, 0.044, 0.02, cream, -0.018, 0.13, 0.278);
    },
    rounds: ({ drive }) => {
      drive('camper', -72, -59, 1, '#e65938');
    },
  },
  'Mill Creek': {
    hat: (r, turn) => {
      r.up(0.418, 0.052, 0.414, red).up(0.28, 0.15, 0.28, cream, 0, 0.052).up(0.19, 0.055, 0.19, red, 0, 0.202);
      r.move(0, 0.167, 0.18)
        .rz(0.69 + turn * 3)
        .box(0.079, 0.079, 0.087, gold);
      for (let i = 0; i < 4; i++)
        r.rz(TAU / 4)
          .box(0.026, 0.128, 0.029, brass, 0, 0.092)
          .box(0.068, 0.084, 0.025, '#ffe096', 0.036, 0.119);
    },
    rounds: ({ drive, walk, loop }) => {
      drive('van', -3, 34, 1, '#2aacbc');
      loop(
        'tractor',
        '#ef4932',
        0,
        [
          [-71.5, -107],
          [-71.5, -85],
        ],
        2.9,
        2.2,
      );
      walk([-37, 108], [-26, 108], 2, '#167d92');
    },
  },
  'Castle Creek': {
    flowers: [
      // Daisies under the maypole ribbons and the two neighbouring water lilies.
      [[-120.5, 2.7, 0], [-120.53, 2.7, -0.85], copper],
      [[120.5, 2.7, 0], [120.53, 2.7, 0.85], monarch],
      [[-73.7, -0.03, -61.45], [-74, -0.03, -60.9], morpho],
      [[73.7, -0.03, 61.45], [74, -0.03, 60.9], morpho],
    ],
    hat: r => {
      r.up(0.42, 0.05, 0.42, gold).up(0.35, 0.089, 0.35, '#ab2044', 0, 0.05).up(0.395, 0.038, 0.39, glint, 0, 0.139);
      for (let i = 0; i < 4; i++)
        r.ry(TAU / 4)
          .up(0.068, 0.063, 0.068, gold, 0.16, 0.177, 0.16)
          .box(0.068, 0.068, 0.038, '#12bcac', 0, 0.096, 0.181);
      r.up(0.077, 0.067, 0.077, glint, 0, 0.177);
    },
    rounds: ({ walk, loop }) => {
      loop(
        'cart',
        '#b7382f',
        0,
        [
          [178, 6],
          [178, 55],
        ],
        2.9,
        2.6,
      );
      walk([-178, -50], [-178, -24], 0, '#087874');
    },
  },
  'Lakeside Camp': {
    fish: {
      body: '#71dac0',
      stripe: '#ffd36c',
      fins: '#1d5666',
      places: [
        [26, -8],
        [-26, 8],
        [21, 40, true],
        [-21, -40, true],
        [27, 21, true],
        [-27, -21, true],
      ],
    },
    // A scout’s broad brim, pine badge and hat cord
    hat: r => {
      r.up(0.57, 0.044, 0.51, '#a2662c')
        .up(0.35, 0.129, 0.35, '#db9a46', 0, 0.044)
        .up(0.24, 0.044, 0.24, '#e8b45d', 0, 0.173);
      r.up(0.37, 0.055, 0.37, '#17634a', 0, 0.05)
        .box(0.092, 0.041, 0.025, '#9add54', 0, 0.107, 0.19)
        .box(0.052, 0.043, 0.025, '#9add54', 0, 0.149, 0.19);
    },
    rounds: ({ drive, sail }) => {
      drive('camper', 48, 69, 0, '#ffb523');
      sail(30, 82, 198, '#dc4a37');
    },
  },
  'Alpine Pass': {
    aurora: true,
    flowers: [
      [[-77.43, 0.42, 21.21], [-76.75, 0.42, 21.84], monarch],
      [[77.43, 0.42, -21.21], [76.75, 0.42, -21.84], monarch],
      [[-91.29, 0.92, -38.69], [-90.51, 0.92, -39.72], copper],
      [[91.29, 0.92, 38.69], [90.51, 0.92, 39.72], copper],
    ],
    hat: r => {
      r.up(0.478, 0.053, 0.44, '#0b644f')
        .up(0.37, 0.11, 0.35, '#1a916b', 0, 0.053)
        .up(0.268, 0.06, 0.266, '#40ae71', 0, 0.163);
      r.up(0.39, 0.042, 0.37, red, 0, 0.062).move(-0.166, 0.077, 0.105).rz(0.46);
      r.up(0.039, 0.209, 0.032, cream).up(0.086, 0.115, 0.046, cream, 0, 0.123).up(0.062, 0.056, 0.045, red, 0, 0.238);
    },
    rounds: ({ drive }) => {
      drive('camper', 170, 179.75, 0, '#fb4631');
    },
  },
  'Harbour Town': {
    fish: {
      body: '#b7e5f1',
      stripe: '#3d7393',
      fins: '#ffb737',
      places: [
        [-18, -15],
        [22, 10],
        [-45, 14],
        [48, -15],
        [-73, -2, true],
        [73, 2, true],
      ],
    },
    // The ferry captain
    hat: r => {
      r.up(0.41, 0.043, 0.465, ink, 0, 0, 0.046)
        .up(0.391, 0.078, 0.393, '#224e81', 0, 0.043)
        .up(0.466, 0.077, 0.462, cream, 0, 0.121);
      r.up(0.355, 0.033, 0.35, cream, 0, 0.198).box(0.033, 0.11, 0.03, gold, 0, 0.111, 0.238);
      for (const s of sides)
        r.push()
          .move(0, 0.064, 0.238)
          .rz(0.39 * s)
          .box(0.083, 0.025, 0.029, gold, s * 0.039)
          .pop();
    },
    rounds: ({ drive, sail }) => {
      drive('van', -166, -119, 0, '#fc682e');
      sail(71, 86, 171, '#177e98');
    },
  },
  'Operation Sandcastle': {
    // A little upturned pail on the clockwork duck.
    hat: r => {
      r.up(0.48, 0.05, 0.48, cream).up(0.4, 0.16, 0.4, '#00adb6', 0, 0.05).up(0.34, 0.09, 0.34, '#16cccc', 0, 0.21);
      for (const s of sides) r.box(0.034, 0.19, 0.04, gold, s * 0.21, 0.18, 0.16);
      r.box(0.45, 0.04, 0.04, gold, 0, 0.275, 0.16);
    },
    rounds: ({ sail }) => sail(-40, 40, 80, '#fe674d'),
  },
  'Blast Off': {
    // A pressure helmet with a gold visor and a radio aerial.
    hat: r => {
      r.up(0.46, 0.12, 0.47, '#f9f6ee')
        .up(0.36, 0.07, 0.38, '#d8e9ef', 0, 0.12)
        .box(0.36, 0.11, 0.05, ink, 0, 0.046, 0.227)
        .box(0.32, 0.076, 0.029, gold, 0, 0.045, 0.258)
        .box(0.1, 0.024, 0.012, cream, -0.082, 0.06, 0.277);
      for (const s of sides) r.box(0.074, 0.14, 0.15, '#008c93', s * 0.24, 0.012);
      r.up(0.022, 0.23, 0.022, ink, 0.244, 0.07).box(0.052, 0.052, 0.052, '#f64e28', 0.244, 0.3);
    },
    rounds: ({ drive }) => drive('van', -39, 39, 0, '#e55033'),
  },
  'Deep Freeze': {
    aurora: true,
    // A striped woolly hat with a pompom.
    hat: r => {
      r.up(0.47, 0.08, 0.47, '#193a6c')
        .up(0.41, 0.066, 0.41, '#e84727', 0, 0.08)
        .up(0.37, 0.04, 0.37, cream, 0, 0.146)
        .up(0.32, 0.061, 0.32, '#e84727', 0, 0.186)
        .up(0.16, 0.14, 0.16, '#f7fcff', 0, 0.247)
        .box(0.205, 0.084, 0.085, '#d0ebff', 0, 0.317);
    },
    rounds: ({ sail }) => sail(-32, 32, 83, '#ff6723'),
  },
  Soundcheck: {
    // The sound engineer's headphones.
    hat: r => {
      r.up(0.39, 0.065, 0.11, '#29ddd5');
      for (const s of sides) {
        r.box(0.066, 0.125, 0.11, ink, s * 0.21, -0.014)
          .box(0.095, 0.21, 0.21, '#50235d', s * 0.24, -0.145)
          .box(0.055, 0.157, 0.16, '#fb488f', s * 0.302, -0.145)
          .box(0.018, 0.078, 0.077, gold, s * 0.33, -0.145);
      }
    },
    rounds: ({ drive }) => drive('camper', -37, 37, 0, '#f44591'),
  },
  'Pirate Cove': {
    fish: {
      body: '#ff8333',
      stripe: '#fff2cb',
      fins: '#ffb72f',
      places: [
        [-11, -9, true],
        [69, 51],
        [9.5, 10, true],
        [-67, -51],
        [11, -9, true],
        [-67, 51],
        [-9.5, 10, true],
        [67, -51],
      ],
    },
    flowers: [
      [[-25.58, 0.7, -4.66], [-24.36, 0.6, -4.74], morpho],
      [[26.64, 0.6, 4.26], [25.42, 0.7, 4.34], morpho],
      [[4.24, 0.6, 26.26], [3.02, 0.7, 26.34], morpho],
      [[7.64, 0.6, -24.74], [6.42, 0.7, -24.66], morpho],
    ],
    hat: r => {
      r.up(0.51, 0.041, 0.41, '#c6272c').up(0.41, 0.208, 0.39, ink, 0, 0.041).up(0.27, 0.041, 0.3, ink, 0, 0.249);
      for (const s of sides)
        r.push()
          .move(s * 0.19, 0.14, 0)
          .rz(s * 0.49)
          .box(0.216, 0.133, 0.427, ink, s * 0.037)
          .box(0.217, 0.032, 0.424, gold, s * 0.037, 0.08)
          .pop();
      r.box(0.135, 0.096, 0.025, cream, 0, 0.173, 0.199).box(0.082, 0.041, 0.025, cream, 0, 0.105, 0.199);
      for (const s of sides) r.box(0.033, 0.039, 0.019, ink, s * 0.032, 0.167, 0.216);
    },
    rounds: ({ sail }) => {
      sail(-50, 52, -80, '#e2532e');
      sail(-32, 64, 82, '#219b92');
    },
  },
  'Adventure Island': {
    hat: (r, turn) => {
      r.up(0.425, 0.041, 0.46, '#2478cc', 0, 0, 0.028);
      for (const s of sides) r.up(0.19, 0.102, 0.37, s < 0 ? red : '#5bca93', s * 0.095, 0.041);
      r.up(0.25, 0.057, 0.25, gold, 0, 0.143).up(0.039, 0.086, 0.039, ink, 0, 0.2);
      r.move(0, 0.269, 0)
        .ry(turn * 4)
        .box(0.085, 0.068, 0.085, red);
      for (const s of sides) r.box(0.218, 0.036, 0.086, s < 0 ? '#2378eb' : '#ff6926', s * 0.134);
    },
    rounds: ({ sail }) => {
      sail(-65, 62, 124, '#ed4874');
    },
  },
  'Lantern Express': {
    rain: true,
    fish: {
      body: '#fff2cd',
      stripe: '#ec6436',
      fins: '#ff9334',
      places: [
        [-22, 70],
        [22, 70],
        [-57, 64],
        [57, 64],
        [-103, 66],
        [103, 66],
      ],
    },
    // A lotus that opens on the bell’s loop
    hat: (r, turn) => {
      r.up(0.142, 0.042, 0.142, '#3cac82').up(0.104, 0.1, 0.104, '#ffb629', 0, 0.042);
      for (let i = 0; i < 6; i++)
        r.ry(TAU / 6)
          .push()
          .move(0, 0.037, 0.044)
          .rx(0.37 + 0.8 * Math.sin(turn * 0.5) ** 2)
          .up(0.1, 0.143, 0.055, i % 2 ? '#ff7890' : '#ffb6ba')
          .pop();
    },
    rounds: ({ walk }) => {
      walk([-25, -135.25], [-16, -135.25], 1, '#c0482e');
      walk([19, -135.25], [25, -135.25], 9, '#317885');
    },
  },
  'Gumball Grove': {
    hat: r => {
      r.up(0.53, 0.08, 0.51, '#e43455')
        .up(0.43, 0.15, 0.41, cream, 0, 0.08)
        .up(0.32, 0.08, 0.31, cream, 0, 0.23)
        .up(0.16, 0.13, 0.16, '#e43455', 0, 0.31);
    },
    rounds: ({ drive, loop }) => {
      drive('van', -32, 32, 0, '#ff5792');
      loop(
        'cart',
        '#ffe166',
        0,
        [
          [-25, 63],
          [25, 63],
        ],
        1.45,
        2.6,
      );
    },
  },
  'Skyline Gardens': {
    flowers: [
      [[-29.25, 1.31, -21.65], [-30.75, 1.31, -20.99], monarch],
      [[31.85, 1.31, -36.65], [30.25, 1.31, -35.99], morpho],
      [[28.7, 1.57, 7.33], [27.3, 1.57, 6.67], copper],
      [[-35.3, 1.67, 11.33], [-36.7, 1.67, 10.67], morpho],
      [[-18.3, 2.67, 38.33], [-19.7, 2.67, 37.67], monarch],
    ],
    // A little bumblebee cap for the duck floating in the fountain.
    hat: (r, turn) => {
      r.up(0.43, 0.052, 0.45, ink)
        .up(0.36, 0.085, 0.37, gold, 0, 0.052)
        .up(0.31, 0.04, 0.32, ink, 0, 0.137)
        .up(0.21, 0.038, 0.22, glint, 0, 0.177);
      for (const s of sides)
        r.push()
          .move(s * 0.09, 0.19, 0.045)
          .rz(-s * (0.4 + 0.25 * Math.sin(turn * 3)))
          .up(0.026, 0.12, 0.026, ink)
          .box(0.064, 0.064, 0.064, ink, 0, 0.12)
          .pop();
    },
    rounds: ({ drive, loop }) => {
      drive('van', -48, 48, 0, '#ffad29');
      loop(
        'camper',
        '#48b6ab',
        0,
        [
          [-51, 59],
          [51, 59],
        ],
        0.85,
        4.2,
      );
    },
  },
  'Gold Rush Gulch': {
    // A curled cowboy brim in Gold Rush Gulch
    hat: r => {
      r.up(0.47, 0.049, 0.51, '#914620')
        .up(0.343, 0.122, 0.32, '#d58c3a', 0, 0.049)
        .up(0.29, 0.051, 0.258, '#e0a14b', 0, 0.171);
      r.up(0.36, 0.066, 0.34, red, 0, 0.052);
      for (const s of sides)
        r.push()
          .move(0.224 * s, 0.021, 0)
          .rz(s * 0.48)
          .box(0.136, 0.049, 0.494, '#ad5e2e', s * 0.061)
          .pop();
      r.move(0, 0.09, 0.174)
        .rz(Math.PI / 4)
        .box(0.069, 0.069, 0.038, glint);
    },
    rounds: ({ drive, walk }) => {
      drive('cart', 165, 182, 2, '#e19332');
      walk([-178, 74], [-153, 74], 2, '#4063a1');
    },
  },
};
