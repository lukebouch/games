// What there is to find on Cinder Peak: chests, secrets, and what lies about on the sea bed and in high places.
/** Chests besides those that come with a piece. `y` is how high the floor they are on is, if it isn't the ground. */
export const CHESTS = [
  { at: 'the hall in the lava tube', x: -74, z: -67, y: 31.5, gilded: true, turn: 0 },
  { at: 'the ruins in the drowned crater', x: -198, z: -166, gilded: true, sea: true },
  { at: 'the top of the beacon', x: 140.2, z: -144.6, up: 12 },
  { at: 'the attic of the inn', x: -7.4, z: 99, up: 6 },
  { at: 'over the glass hall', x: 111.8, z: -25, up: 3 },
  { at: 'behind the seismograph', x: 108, z: -92, up: 0.05 },
  { at: 'the corner of the bath house', x: 18.8, z: -125.4, up: 1 },
  { at: 'the end of Organ Point', x: -40, z: -137 },
  { at: 'the north cove', x: 30, z: -154 },
  { at: 'the store on stilts', x: 176.6, z: 81.2, floor: 0.4, turn: 1 },
  { at: 'behind the falling lava', x: 12, z: 44 },
  { at: 'the last terrace', x: -178, z: -20 },
  { at: 'the back of the lagoon', x: -124, z: 158 },
  { at: 'under the rope bridges', x: -84, z: 98 },
  { at: 'the south stacks', x: 128, z: 146 },
  { at: 'the east cape', x: 194, z: 40 },
  { at: 'the foot of the great face', x: -122, z: -104 },
  { at: 'the kelp', x: -204.8, z: 170, sea: true },
  { at: 'under the north arch', x: 95, z: -191, sea: true },
  { at: 'under the south arch', x: -124, z: 207, sea: true },
  { at: 'under the east arch', x: 206, z: -116.5, sea: true },
];

/** Small things to come across, by number, with what makes the scene. */
export const SECRETS = [
  { name: 'Spa Day', x: 25, z: -118.4, up: 0.72, with: [['duckling', 0, 0, { look: 'baker' }, 1]] },
  { name: 'Goat of the North Horn', x: -27, z: -80.5, up: 0, with: [['goat', 2, 0, undefined, 1]] },
  { name: 'Lunch with a View', x: -32, z: -135, with: [['picnic-table', 0, -2, undefined, 0]] },
  { name: 'Queen of the Terraces', x: -166, z: -34, with: [['cow', 0, -1.6, { crown: true, pose: 'standing' }, 1]] },
  { name: 'Melting Snowman', x: 122, z: 34, with: [['snowman', 0, -1.4, undefined, 2]] },
  { name: 'The Last Concert', x: 62, z: 96, with: [['piano', 0, -1.6, undefined, 0]] },
  { name: 'Dragon’s Eggs', x: -36, z: -8, with: [['glass-garden', 0, -2.4, { look: 'orbs', seed: 21 }, 0]] },
  { name: 'Wrong Kind of Snow', x: 110, z: 66, with: [['sledge', 0, -2.6, undefined, 1]] },
  { name: 'Captain Quack', x: 158, z: 126, with: [['duckling', 0, -1, { look: 'sailor' }, 0]] },
  { name: 'Moai Holiday', x: -178, z: 129, with: [['beach-umbrella', 0, -2, { c: '#ee5a3a' }, 0]] },
  { name: 'The Drowned Bell', x: -207, z: -181, sea: true, with: [['giant-clam', 0, -3, { seed: 33 }, 0]] },
  { name: 'Table for None', x: 206, z: 171, sea: true, with: [['feast-table', 0, -1.8, { l: 3 }, 0]] },
].map((s, i) => ({ n: i + 1, ...s }));

/** Where things lie on the sea bed: middle, how far round it, and how many. */
export const SUNKEN = [
  [-198, -176, 15, 9],
  [-172, -168, 7, 3],
  [208, 182, 24, 8],
  [96, -198, 8, 3],
  [-124, 200, 8, 3],
  [212, -118, 8, 3],
  [-206, 176, 12, 5],
  [-218, 12, 12, 4],
  [186, 108, 7, 3],
  [64, 178, 7, 3],
  [10, 164, 7, 3],
  [-166, 176, 7, 3],
  [-208, 118, 7, 3],
  [60, -184, 7, 3],
  [212, -72, 7, 3],
  [222, 20, 9, 3],
  [-100, -178, 6, 2],
];
