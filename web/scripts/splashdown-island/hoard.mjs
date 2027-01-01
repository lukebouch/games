// What there is to find on Splashdown's island besides what lies about: chests, and small secrets. land-hoard.mjs puts
// each on a clear spot near where it says here.

/**
 * Chests, by where to look: an x, a z and how far round it, and which floor there: `y` is about how high, `top` the
 * highest, `sea` the bed, and `shut` the best hidden, in a corner or under a roof. Those in the drowned temple, the
 * galleon, the submarine, the rig, the shrine and the castaway's camp come with them.
 */
export const CHESTS = [
  { at: 'the top of Thunder Peaks', x: -221, z: -163, r: 5, top: true },
  { at: 'the cave behind the tall fall', x: -147, z: -150, r: 6, y: 11.5 },
  { at: 'the foot of the half dome', x: -130, z: -100, r: 8, y: 11 },
  { at: 'the fire lookout', x: -244, z: -65, r: 4, top: true },
  { at: 'the treehouse in Giant Grove', x: -216, z: -36, r: 5, top: true },
  { at: 'the islet in Mirror Lake', x: -108, z: -14, r: 6 },
  { at: 'upstairs in the geyser office', x: -123, z: 52, r: 4, top: true },
  { at: 'the cliff houses', x: 4, z: 119, r: 8, top: true },
  { at: 'upstairs at the haunted mansion', x: 124, z: 166, r: 7, top: true },
  { at: 'the light', x: 289, z: 19, r: 5, top: true },
  { at: 'the casemates of the sea fort', x: 28, z: -210, r: 14, shut: true },
  { at: 'the bottom of the gorge', x: 74, z: -160, r: 8, shut: true },
  { at: 'behind the chapel', x: 206, z: -156, r: 6, shut: true },
  { at: 'the lost temple', x: -277, z: -144, r: 9, shut: true },
  { at: 'the smugglers’ cave', x: -112, z: -214, r: 6, y: 1.5 },
  { at: 'the hayloft', x: -12, z: -28, r: 6, top: true },
  { at: 'over the saloon', x: 0, z: 177.5, r: 6, top: true },
  { at: 'the last house in Stilt Town', x: -112, z: 219.5, r: 5, shut: true },
  { at: 'a dead end in the maze', x: -206, z: 234, r: 7, shut: true },
  { at: 'under the X', x: -300, z: -245, r: 1.5 },
  { at: 'the lone palm', x: 207.5, z: 265, r: 4 },
  { at: 'the bottom of the trench', x: 256, z: 55, r: 9, sea: true },
  { at: 'a glade in the kelp', x: -250, z: 112, r: 8, sea: true },
  { at: 'the hall in the sea cave', x: 270, z: -18, r: 6, y: 0.5, gilded: true },
  { at: 'the ice cave', x: -228, z: -157, r: 7, y: 24, gilded: true },
  { at: 'the bottom of the blue hole', x: 282, z: -233, r: 7, sea: true, gilded: true },
];

/** The secrets, by number: what each is called, and where it is. Those with a `y` are on a floor about that high. */
export const SECRETS = [
  { name: 'Crashed Saucer', x: 58, z: 238 },
  { name: 'The Lost Prince', x: -277, z: -142 },
  { name: 'Old Bones', x: 57, z: 134 },
  { name: 'Message in Stones', x: 114, z: -252 },
  { name: 'Sleeping Giant', x: 174, z: 73, sea: true },
  { name: 'Heart of Roses', x: -198, z: 226 },
  { name: 'Ring of Stones', x: 113, z: -158 },
  { name: 'Whale’s Rest', x: 298, z: 91, sea: true },
  { name: 'Street to Nowhere', x: -260.5, z: 209, sea: true },
  { name: 'Snowman’s Holiday', x: 299, z: 156 },
  { name: 'Table for Two', x: 251, z: 14, sea: true },
  { name: 'Wrong Turn', x: 243, z: 5, sea: true },
  { name: 'Nobody Home', x: 254, z: 51, sea: true },
  { name: 'The Last Recital', x: 286, z: -219.7, sea: true },
  { name: 'Best Seat', x: -97, z: -182 },
  { name: 'Hermit’s Nook', x: -149, z: -149, y: 11.5 },
  { name: 'Captain Baa', x: -119, z: 209 },
  { name: 'Miner’s Lunch', x: 6, z: 227, y: 12 },
  { name: 'The Big Horn', x: -109, z: -101 },
  { name: 'Fallen Star', x: -170, z: 66 },
].map((s, i) => ({ n: i + 1, ...s }));

/** Pieces with a roof, a deck or a head to land on, where a glider finds something nobody on foot can. */
export const ROOFS = [
  'water-tower',
  'observatory',
  'great-lodge',
  'windmill',
  'silo',
  'dinosaur',
  'chapel',
  'haunted-mansion',
  'sawmill',
  'flying-saucer',
  'broken-tower',
  'steamer-wreck',
  'ferris-wheel',
  'boardwalk-gate',
  'mine-headframe',
  'gun-battery',
  'lost-temple',
  'pirate-wreck',
  'cave-mesa',
  'red-barn',
  'hoodoo',
];
