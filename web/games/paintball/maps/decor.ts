// What lives and moves about on each of Paintball's maps, by name: fish, butterflies, what is on its clockwork duck's head, and who goes by beyond the fence.
import type { Pattern } from '../../../engine/butterflies.ts';
import type { Decor } from '../../../engine/decor.ts';

const monarch: Pattern = ['#ff831c', '#ffd43b', '#ffffdf'];
const morpho: Pattern = ['#00d9e9', '#3086ff', '#fff3bd'];
const copper: Pattern = ['#ff637b', '#ffac29', '#fff6b8'];
const gold = '#f9b437', glint = '#ffe887', brass = '#ac5829', ink = '#17233d', cream = '#fff1ce', red = '#dd3433';
const sides = [-1, 1] as const, TAU = Math.PI * 2;

// Broadside to someone crossing a bridge or looking out from a jetty. Each
// jump has a clear strip of open water, checked against the built maps.
// Flowers: tops of sunlit flower heads beside the walking routes. Each loop stays among the flowers, with at least two viewing radii to the next loop.
// Hats: local +Z faces the bill. Each fits the 40 cm square head, including on the three ducks hidden under a low bridge or in a tunnel.
export const DECOR: Record<string, Decor> = {
  'Old Town': {
    flowers: [
      [[-57.54, 1.42, 14.35], [-55.52, 1.42, 13.84], monarch],
      [[56.87, 1.92, 27.69], [56.36, 1.92, 27.36], morpho],
      [[-56.87, 1.92, -27.69], [-56.36, 1.92, -27.36], morpho],
      [[27.86, .42, 49.22], [28.59, .42, 49.19], copper],
    ],
    // A mandarin with a pair of fresh leaves
    hat: r => {
      r.up(.42, .047, .42, '#197457').up(.37, .1, .37, '#ff7420', 0, .047).up(.26, .06, .26, '#ff9423', 0, .147);
      for (const s of sides) r.push().move(0, .21, 0).rz(.34 * s).box(.17, .046, .1, s > 0 ? '#6dc42c' : '#399643', .08 * s).pop();
    },
    rounds: ({ drive }) => {
      drive('van', -28, 3, 0, '#17b6ad');
    },
  },
  'Fort Paintball': {
    // A crystal cavern miner’s headlamp
    hat: r => {
      r.up(.47, .046, .52, '#255889', 0, 0, .04).up(.39, .103, .4, '#278cb1', 0, .046).up(.3, .06, .31, '#42b4d0', 0, .149);
      r.box(.14, .14, .056, ink, 0, .112, .21).box(.1, .1, .04, '#68fff6', 0, .112, .255).box(.044, .044, .02, cream, -.018, .13, .278);
    },
    rounds: ({ drive }) => {
      drive('camper', -72, -59, 1, '#e65938');
    },
  },
  'Mill Creek': {
    hat: (r, turn) => {
      r.up(.418, .052, .414, red).up(.28, .15, .28, cream, 0, .052).up(.19, .055, .19, red, 0, .202);
      r.move(0, .167, .18).rz(.69 + turn * 3).box(.079, .079, .087, gold);
      for (let i = 0; i < 4; i++) r.rz(TAU / 4).box(.026, .128, .029, brass, 0, .092).box(.068, .084, .025, '#ffe096', .036, .119);
    },
    rounds: ({ drive, walk, loop }) => {
      drive('van', -3, 34, 1, '#2aacbc');
      loop('tractor', '#ef4932', 0, [[-71.5, -107], [-71.5, -85]], 2.9, 2.2);
      walk([-37, 108], [-26, 108], 2, '#167d92');
    },
  },
  'Castle Creek': {
    flowers: [
      // Daisies under the maypole ribbons and the two neighbouring water lilies.
      [[-120.5, 2.7, 0], [-120.53, 2.7, -.85], copper],
      [[120.5, 2.7, 0], [120.53, 2.7, .85], monarch],
      [[-73.7, -.03, -61.45], [-74, -.03, -60.9], morpho],
      [[73.7, -.03, 61.45], [74, -.03, 60.9], morpho],
    ],
    hat: r => {
      r.up(.42, .05, .42, gold).up(.35, .089, .35, '#ab2044', 0, .05).up(.395, .038, .39, glint, 0, .139);
      for (let i = 0; i < 4; i++) r.ry(TAU / 4).up(.068, .063, .068, gold, .16, .177, .16).box(.068, .068, .038, '#12bcac', 0, .096, .181);
      r.up(.077, .067, .077, glint, 0, .177);
    },
    rounds: ({ walk, loop }) => {
      loop('cart', '#b7382f', 0, [[178, 6], [178, 55]], 2.9, 2.6);
      walk([-178, -50], [-178, -24], 0, '#087874');
    },
  },
  'Lakeside Camp': {
    fish: {
      body: '#71dac0', stripe: '#ffd36c', fins: '#1d5666',
      places: [[26, -8], [-26, 8], [21, 40, true], [-21, -40, true], [27, 21, true], [-27, -21, true]],
    },
    // A scout’s broad brim, pine badge and hat cord
    hat: r => {
      r.up(.57, .044, .51, '#a2662c').up(.35, .129, .35, '#db9a46', 0, .044).up(.24, .044, .24, '#e8b45d', 0, .173);
      r.up(.37, .055, .37, '#17634a', 0, .05).box(.092, .041, .025, '#9add54', 0, .107, .19).box(.052, .043, .025, '#9add54', 0, .149, .19);
    },
    rounds: ({ drive, sail }) => {
      drive('camper', 48, 69, 0, '#ffb523');
      sail(30, 82, 198, '#dc4a37');
    },
  },
  'Alpine Pass': {
    aurora: true,
    flowers: [
      [[-77.43, .42, 21.21], [-76.75, .42, 21.84], monarch],
      [[77.43, .42, -21.21], [76.75, .42, -21.84], monarch],
      [[-91.29, .92, -38.69], [-90.51, .92, -39.72], copper],
      [[91.29, .92, 38.69], [90.51, .92, 39.72], copper],
    ],
    hat: r => {
      r.up(.478, .053, .44, '#0b644f').up(.37, .11, .35, '#1a916b', 0, .053).up(.268, .06, .266, '#40ae71', 0, .163);
      r.up(.39, .042, .37, red, 0, .062).move(-.166, .077, .105).rz(.46);
      r.up(.039, .209, .032, cream).up(.086, .115, .046, cream, 0, .123).up(.062, .056, .045, red, 0, .238);
    },
    rounds: ({ drive }) => {
      drive('camper', 170, 179.75, 0, '#fb4631');
    },
  },
  'Harbour Town': {
    fish: {
      body: '#b7e5f1', stripe: '#3d7393', fins: '#ffb737',
      places: [[-18, -15], [22, 10], [-45, 14], [48, -15], [-73, -2, true], [73, 2, true]],
    },
    // The ferry captain
    hat: r => {
      r.up(.41, .043, .465, ink, 0, 0, .046).up(.391, .078, .393, '#224e81', 0, .043).up(.466, .077, .462, cream, 0, .121);
      r.up(.355, .033, .35, cream, 0, .198).box(.033, .11, .03, gold, 0, .111, .238);
      for (const s of sides) r.push().move(0, .064, .238).rz(.39 * s).box(.083, .025, .029, gold, s * .039).pop();
    },
    rounds: ({ drive, sail }) => {
      drive('van', -166, -119, 0, '#fc682e');
      sail(71, 86, 171, '#177e98');
    },
  },
  'Pirate Cove': {
    fish: {
      body: '#ff8333', stripe: '#fff2cb', fins: '#ffb72f',
      places: [[-11, -9, true], [69, 51], [9.5, 10, true], [-67, -51], [11, -9, true], [-67, 51], [-9.5, 10, true], [67, -51]],
    },
    flowers: [
      [[-25.58, .7, -4.66], [-24.36, .6, -4.74], morpho],
      [[26.64, .6, 4.26], [25.42, .7, 4.34], morpho],
      [[4.24, .6, 26.26], [3.02, .7, 26.34], morpho],
      [[7.64, .6, -24.74], [6.42, .7, -24.66], morpho],
    ],
    hat: r => {
      r.up(.51, .041, .41, '#c6272c').up(.41, .208, .39, ink, 0, .041).up(.27, .041, .3, ink, 0, .249);
      for (const s of sides) r.push().move(s * .19, .14, 0).rz(s * .49).box(.216, .133, .427, ink, s * .037).box(.217, .032, .424, gold, s * .037, .08).pop();
      r.box(.135, .096, .025, cream, 0, .173, .199).box(.082, .041, .025, cream, 0, .105, .199);
      for (const s of sides) r.box(.033, .039, .019, ink, s * .032, .167, .216);
    },
    rounds: ({ sail }) => {
      sail(-50, 52, -80, '#e2532e');
      sail(-32, 64, 82, '#219b92');
    },
  },
  'Adventure Island': {
    hat: (r, turn) => {
      r.up(.425, .041, .46, '#2478cc', 0, 0, .028);
      for (const s of sides) r.up(.19, .102, .37, s < 0 ? red : '#5bca93', s * .095, .041);
      r.up(.25, .057, .25, gold, 0, .143).up(.039, .086, .039, ink, 0, .2);
      r.move(0, .269, 0).ry(turn * 4).box(.085, .068, .085, red);
      for (const s of sides) r.box(.218, .036, .086, s < 0 ? '#2378eb' : '#ff6926', s * .134);
    },
    rounds: ({ sail }) => {
      sail(-65, 62, 124, '#ed4874');
    },
  },
  'Lantern Express': {
    rain: true,
    fish: {
      body: '#fff2cd', stripe: '#ec6436', fins: '#ff9334',
      places: [[-22, 70], [22, 70], [-57, 64], [57, 64], [-103, 66], [103, 66]],
    },
    // A lotus that opens on the bell’s loop
    hat: (r, turn) => {
      r.up(.142, .042, .142, '#3cac82').up(.104, .1, .104, '#ffb629', 0, .042);
      for (let i = 0; i < 6; i++) r.ry(TAU / 6).push().move(0, .037, .044).rx(.37 + .8 * Math.sin(turn * .5) ** 2).up(.1, .143, .055, i % 2 ? '#ff7890' : '#ffb6ba').pop();
    },
    rounds: ({ walk }) => {
      walk([-25, -135.25], [-16, -135.25], 1, '#c0482e');
      walk([19, -135.25], [25, -135.25], 9, '#317885');
    },
  },
  'Gold Rush Gulch': {
    // A curled cowboy brim in Gold Rush Gulch
    hat: r => {
      r.up(.47, .049, .51, '#914620').up(.343, .122, .32, '#d58c3a', 0, .049).up(.29, .051, .258, '#e0a14b', 0, .171);
      r.up(.36, .066, .34, red, 0, .052);
      for (const s of sides) r.push().move(.224 * s, .021, 0).rz(s * .48).box(.136, .049, .494, '#ad5e2e', s * .061).pop();
      r.move(0, .09, .174).rz(Math.PI / 4).box(.069, .069, .038, glint);
    },
    rounds: ({ drive, walk }) => {
      drive('cart', 165, 182, 2, '#e19332');
      walk([-178, 74], [-153, 74], 2, '#4063a1');
    },
  },
};
