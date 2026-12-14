// The dressing of Gold Rush Gulch: what makes it a place. Solid things go down in twinned pairs (`both`, `F.both`, `F.solid`);
// decoration goes wherever it belongs, and is where the two banks get to differ.
import { both, put, deco, frame, twin, type Frame, ROCK, FLOOR, SAND, DUST, BOARD, TIMBER, DARK, INK, MINT, BUTTER, SALMON, SKYBLUE, WHITE, BARN, CANVAS, LILAC, PEACH, IRON, TIN, BRASS, SACK, SAGE, FERN, TEAL, RED, GOLD, DIRT } from './lib.ts';
import { cell, rect, path, lay } from './paint.ts';
import * as P from './props.ts';
import underground from './level-under.ts';
import homes from './level-homes.ts';
import wilds from './level-wilds.ts';

const WORN = '#ecc48e', RUT = '#cd9a64', TROD = '#d09c66';
const W = frame(0, 0);

function ground() {
  // Main Street, beaten pale, with the ruts of every wagon that ever came through.
  rect(-61, -5, -10, 5, WORN);
  for (const z of [-2, 1]) rect(-96, z, -10, z + 1, RUT);
  // The trail in from the gate parts round the home and the church, and comes together again at the head of the street.
  path([[-96, 0], [-92, 0]], 4, WORN);
  path([[-91, -8], [-58, -8]], 2, WORN); path([[-91, 8], [-58, 8]], 2, WORN); path([[-91, -8], [-91, 8]], 2, WORN); path([[-59, -8], [-59, 8]], 2, WORN);
  for (const z of [-2, 1]) { rect(-92, z, -89, z + 1, WORN); rect(-83, z, -73, z + 1, WORN); }
  // Lanes off the street: behind the saloon to the rope bridge and the falls, behind the doc to the other, and each alley.
  path([[-12, -6], [-12, -27], [-4, -28]], 2, WORN, true, 0.3); path([[-5, -28], [-5, -33]], 2, WORN, true, 0.3);
  path([[-11, -28], [-9, -38], [-7, -46], [-6, -51]], 2, WORN, true, 0.4);
  path([[-28, 6], [-28, 19], [-17, 20], [-17, 28]], 2, WORN, true, 0.3);
  path([[-44, 6], [-44, 24], [-40, 31]], 2, WORN, true, 0.3);
  path([[-44, -6], [-44, -19]], 2, WORN, true, 0.3);
  // Out of town: to the mesa stairs past the barn, to Boot Hill and on to the mill, and the ranch's own paths.
  path([[-58, -9], [-58, -22], [-62, -34], [-62, -50], [-67, -57]], 2, WORN, true, 0.4);
  path([[-82, -9], [-82, -19]], 2, WORN); path([[-74, -26], [-62, -30]], 2, WORN, true, 0.4);
  path([[-17, 28], [-22, 37], [-30, 40]], 2, WORN, true, 0.4);
  path([[-40, 47], [-36, 56], [-33, 63]], 2, WORN, true, 0.4);
  path([[-76, 9], [-76, 12]], 2, WORN); path([[-80, 22], [-84, 25]], 2, WORN, true, 0.3);
  path([[-83, 31], [-70, 38], [-52, 38]], 2, WORN, true, 0.5);
}

/** A string of bunting over the street from one front to the one across, and its like on the other bank. */
const bunting = (x: number, l = 13.6, y = 4.5) => { put('bunting', x, 0, { turn: 1, y, set: { l } }); put('bunting', -x, 0, { turn: 1, y, set: { l } }); };

function street() {
  // The town's lanterns, at the mouth of each alley.
  for (const x of [-57, -44, -28.5, -13]) for (const z of [-5.6, 5.6]) both('lantern-post', x, z);
  for (const x of [-52, -40, -31, -24, -16]) bunting(x);
  // In front of the saloon and the hotel: rails, a trough, and whoever was tied up there when it happened.
  both('hitching-rail', -24.4, -4.3, { set: { l: 4 } }); both('hitching-rail', -16.6, -4.3, { set: { l: 4 } });
  both('horse-trough', -28.6, -4.2);
  W.solid(-24.4, 0.65, -3.4, 1.7, 0.85, 0.7, '#b5693f', '#e8dcc8');
  P.beast(W, -24.4, -3.4, 0, 'horse', '#b5693f', RED); P.beast(W, 24.4, 3.4, 2, 'horse', '#e8dcc8', TEAL);
  // Outside the bank and the sheriff's (and the assay office and the store): barrels and crates, the same on both banks.
  both('barrel', -41.3, -6.2); both('crate', -30.9, -6.1, { set: { s: 1 } });
  both('barrel', -30.8, 6.2); both('barrel', -31.7, 6.3); both('crate', -41.2, 6.1, { set: { s: 1.1 } });
  // A wagon each side of the gulch, drawn up at the livery and at the smithy, and a bench outside the barber's and the Gazette.
  both('wagon', -50, 3.4, { set: { load: 'hay' } }, { set: { load: 'canvas' } });
  both('horse-trough', -45.6, 4.4);
  both('bench', -47.2, -6.3, { turn: 0 });
  both('barrel', -54.2, -6.2);
  // Wagons stopped in the street, so it is no longer one long firing lane: one across it by the bank, one pulled up at the saloon.
  both('wagon', -34, 0, { turn: 1, set: { load: 'hay' } }, { set: { load: 'canvas' } });
  both('wagon', -20, -2.6, { set: { load: 'canvas' } }, { set: { load: 'hay' } });
  // Tumbleweeds bowl down the top of each half of the street, short of the wagon across it.
  put('tumbleweed', -45.5, -0.2, { set: { l: 18 } }); put('tumbleweed', 45.5, 0.2, { set: { l: 18 } });
}

function saloon(F: Frame) {
  // The card game: three chairs pushed back and one gone over, a hat on the boards.
  P.chair(F, -1.5, 0.4, 0); P.chair(F, -2.65, 1.6, 3); P.chair(F, -1.4, 2.65, 2); P.chair(F, -0.2, 1.5, 1, TIMBER, true);
  P.hat(F, 0.5, 0.04, 3.3, '#8a5a36');
  P.chair(F, 2.5, 0.9, 0); P.chair(F, 3.6, 2.1, 1);
  for (const x of [-1.2, 0.2, 1.6]) P.stool(F, x, -2.8, RED, 0.6); P.stool(F, 3.2, -2.6, RED, 0.6, true);
  // A broom left against the bar, a mop and bucket by the back door.
  F.d(-2.3, 0, -3.3, 0.1, 1.3, 0.1, BOARD); F.d(-2.3, 0, -3.25, 0.34, 0.2, 0.14, '#e3b94a');
  P.bucket(F, 5.4, 0.04, -4.6, TIN, '#7fd0e0');
  // Upstairs: a carpet bag half packed on one bed, boots under the other.
  P.trunk(F, 3.5, 3.45, -4.65, 0, '#3fa7a0', 0.6); F.d(3.6, 3.85, -4.6, 0.3, 0.1, 0.3, WHITE);
  P.boots(F, -4.2, 3.04, -3.6);
}
function hotel(F: Frame) {
  // The lobby: an armchair by each table, a paper dropped beside one, the bell on the desk. Upstairs somebody ran a bath.
  P.chair(F, -1.5, 0.4, 0, '#b8433a'); P.chair(F, 2.5, 0.9, 0, '#b8433a'); P.chair(F, 3.6, 2.1, 1, '#b8433a');
  F.d(-0.6, 0.04, 2.5, 0.5, 0.1, 0.36, WHITE);
  for (const x of [-4.2, 4.6]) { F.d(x, 0.04, 4.6, 0.5, 0.5, 0.5, '#b5693f'); F.d(x, 0.5, 4.6, 0.3, 0.7, 0.3, FERN); F.d(x, 1, 4.6, 0.6, 0.3, 0.6, '#5fa06a'); }
  // The tin bath, still full, with a towel over the screen and a brush on the stool.
  const B = F.sub(-3.6, -2.2, 0, 3.04);
  B.d(0, 0, 0, 1.5, 0.5, 0.8, TIN); B.d(0, 0.4, 0, 1.34, 0.12, 0.64, '#bfeef2'); for (const [x, z] of [[-0.4, 0.1], [0.1, -0.15], [0.45, 0.12]]) B.d(x, 0.48, z, 0.26, 0.12, 0.22, WHITE);
  P.stool(B, 1.2, 0.2, TIMBER, 0.4); B.d(1.2, 0.5, 0.2, 0.26, 0.1, 0.12, '#e3b94a');
  B.d(-0.3, 0, 1, 1.5, 1.5, 0.1, '#3fa7a0'); B.d(0, 1.1, 1.04, 0.6, 0.42, 0.1, WHITE);
  P.trunk(F, 3.5, 3.45, -4.65, 0, '#8a5f3c', 0.7); P.hat(F, 3.5, 3.9, -4.65, INK, BRASS);
}
function bank(F: Frame) {
  // The teller's stool went over. Ledgers on the floor, a plant by the door, and somebody's coin where they dropped it.
  P.stool(F, -3.8, 0.3, '#3f8f5f', 0.6, true);
  P.book(F, -2.6, 0.04, 2.9, RED); P.book(F, -3.3, 0.04, 3.4, '#3fa7a0', 0.22, 0.3); P.book(F, -4.4, 1.15, 1.2, '#3f8f5f');
  for (const x of [-4.9, 4.9]) { F.d(x, 0.04, 4.3, 0.5, 0.5, 0.5, BRASS); F.d(x, 0.5, 4.3, 0.24, 0.8, 0.24, FERN); F.d(x, 1.1, 4.3, 0.7, 0.34, 0.7, '#5fa06a'); }
  P.chair(F, 4.4, 2.6, 1, '#3f8f5f'); P.chair(F, 4.4, 3.4, 1, '#3f8f5f');
  F.p('gold-pile', 0.9, 2.4, { abs: 0.04, set: { n: 0.5 } });
  F.p('wanted-poster', 3.2, 5.02, { y: 1.4 });
}
function assay(F: Frame) {
  // Samples waiting to be weighed, each with its ticket, and the pick they came in with.
  for (let i = 0; i < 4; i++) { F.d(3.6 + i % 2 * 0.7, 0.04, 2.4 + (i >> 1) * 0.8, 0.4, 0.3, 0.4, ['#c97a4b', '#d98c5a', IRON, '#b5693f'][i]); F.d(3.6 + i % 2 * 0.7, 0.34, 2.4 + (i >> 1) * 0.8, 0.16, 0.1, 0.12, WHITE); }
  P.pick(F, 4.9, 0.04, 4.5); P.stool(F, -3.8, 0.3, TIMBER, 0.6);
  P.book(F, -2.5, 1.15, 1.3, '#3f8f5f', 0.4, 0.3);
  F.p('gold-pile', 0.9, 2.4, { abs: 0.04, set: { n: 0.5 } });
}
function sheriff(F: Frame) {
  // His chair went over backwards, the keys are on the floor by the cell, and supper is still in there on its plate.
  P.chair(F, -3.9, 0.2, 0, TIMBER, true); P.mug(F, -4.2, 1.15, 1.6);
  F.d(1.4, 0.04, 1.3, 0.2, 0.1, 0.1, BRASS); F.d(1.55, 0.04, 1.36, 0.1, 0.1, 0.24, BRASS);
  P.plate(F, -0.6, 0.04, -2.6); P.mug(F, -0.3, 0.04, -2.9);
  // On the porch: a rocking chair still going, and a game of checkers on a barrel that nobody finished.
  F.p('rocking-chair', -3.9, 6);
  const C = F.sub(3.9, 6);
  P.box(C, 0, 0, 0, 0.7); C.d(0, 0.7, 0, 0.6, 0.1, 0.6, WHITE);
  for (const [x, z, c] of [[-0.2, -0.2, RED], [0, 0, RED], [0.2, -0.2, INK], [-0.2, 0.2, INK], [0.2, 0.2, RED], [0, -0.1, INK]] as const) C.d(x, 0.76, z, 0.1, 0.1, 0.1, c);
  P.stool(C, -0.85, 0); P.stool(C, 0.85, 0.1, TIMBER, 0.45, true);
}
function store(F: Frame) {
  // A hen got in, and found the sack that split. Brooms, a pickle barrel, and bolts of cloth on the counter.
  F.p('chickens', 3.4, 2.6);
  P.sack(F, 4.6, 0.04, 3.2, SACK, 0.6); for (const [x, z] of [[3.9, 3.1], [3.6, 3.5], [4.2, 2.6], [3.2, 2.9], [4.4, 3.9]]) F.d(x, 0.04, z, 0.14, 0.1, 0.14, '#f0cf6a');
  for (let i = 0; i < 3; i++) F.d(-4.9 + i * 0.5, 1.15, 0.9, 0.4, 0.2, 0.2, [RED, TEAL, '#f2c14a'][i]);
  P.box(F, 4.8, 0.04, -4.2, 0.8); P.box(F, 4.9, 0.84, -4.3, 0.5, '#8a5f3c'); P.bucket(F, 3.6, 0.04, -4.3, TIMBER, '#7fb069');
  // On the porch: a display of tools, and seed sacks.
  const C = F.sub(3.9, 6);
  P.sack(C, 0, 0, 0, SACK, 0.6); P.sack(C, 0.7, 0, 0.1, '#d9c79a', 0.6); P.sack(C, 0.3, 0.54, 0, SACK, 0.5); P.shovel(C, -0.7, 0, -0.6); P.pick(C, -1.1, 0, -0.6);
  F.p('rocking-chair', -3.9, 6);
}
function barber(F: Frame) {
  // The chair, with the cloth still over its arm and half a shave's lather in the bowl. A hat left on the stand.
  const C = F.sub(1.6, -0.6, 2);
  C.d(0, 0, 0, 0.5, 0.3, 0.5, IRON); C.d(0, 0.3, 0, 0.7, 0.2, 0.7, RED); C.d(0, 0.5, -0.3, 0.7, 0.9, 0.14, RED); C.d(0, 1.36, -0.3, 0.4, 0.2, 0.16, WHITE);
  for (const i of [-1, 1]) C.d(i * 0.38, 0.5, 0.02, 0.1, 0.26, 0.6, BRASS);
  C.d(0, 0.14, 0.5, 0.5, 0.1, 0.3, IRON); C.d(0.38, 0.72, 0.1, 0.14, 0.4, 0.5, WHITE);
  // A shelf and a mirror on the back wall, with bottles of tonic.
  F.d(1.6, 1, -3.5, 2.4, 0.1, 0.3, TIMBER); F.d(1.6, 1.3, -3.56, 1.6, 1, 0.1, '#bfe6ee'); F.d(1.6, 1.24, -3.58, 1.76, 1.12, 0.1, BRASS);
  for (let i = 0; i < 5; i++) P.bottle(F, 0.6 + i * 0.5, 1.1, -3.45, [TEAL, RED, '#f2c14a', '#7fb069', SKYBLUE][i]);
  F.d(2.7, 1.1, -3.4, 0.26, 0.14, 0.26, WHITE); F.d(2.7, 1.2, -3.4, 0.2, 0.12, 0.2, '#fffaf0');
  F.d(4.2, 0, -3.2, 0.1, 1.7, 0.1, DARK); F.d(4.2, 1.6, -3.2, 0.5, 0.1, 0.1, DARK); P.hat(F, 4.4, 1.68, -3.2, INK, BRASS);
  P.chair(F, 3.9, 1.4, 1, TIMBER); P.chair(F, 3.9, 2.4, 1, TIMBER); P.book(F, 3.9, 0.52, 2.4, WHITE, 0.3, 0.36);
  // Hair on the floor, and the pole outside.
  for (const [x, z] of [[1.1, 0.3], [2.2, -0.1], [1.9, 0.6], [0.9, -0.9]]) F.d(x, 0.04, z, 0.16, 0.1, 0.12, '#6b4a2f');
  P.pole(F, 0.2, 4.5);
}
function gazette(F: Frame) {
  // The press, with tomorrow's front page still in it; the edition that never went out, in bundles and all over the floor.
  const C = F.sub(1.8, -1.4);
  C.d(0, 0, 0, 1.6, 0.8, 1, IRON); C.d(0, 0.8, 0, 1.4, 0.1, 0.8, WHITE); for (const i of [-1, 1]) C.d(i * 0.7, 0.8, 0, 0.16, 1.2, 0.2, IRON);
  C.d(0, 1.9, 0, 1.6, 0.2, 0.3, IRON); C.d(0, 1.3, 0, 0.9, 0.24, 0.7, '#4a4f5c'); C.d(0, 1.5, 0, 0.14, 0.4, 0.14, BRASS); C.d(0.5, 1.6, 0.5, 0.9, 0.1, 0.1, BOARD);
  for (const [x, z, n] of [[3.9, 2.8, 3], [3.9, 1.9, 2], [3.2, 2.9, 1], [-1.6, 3.2, 2]]) for (let i = 0; i < n; i++) { F.d(x, 0.04 + i * 0.22, z, 0.5, 0.2, 0.7, i % 2 ? '#efe6d0' : WHITE); F.d(x, 0.1 + i * 0.22, z, 0.54, 0.1, 0.1, INK); }
  for (const [x, z] of [[0.2, 1.4], [1.3, 2.2], [-0.8, 0.4], [2.6, 0.6], [0.6, 3.3], [-1.2, 2.3]]) F.d(x, 0.04, z, 0.4, 0.1, 0.5, WHITE);
  for (const [x, z] of [[-1.6, 4.6], [-2.6, 5.6], [-0.9, 6.3], [-3.4, 7.4], [-1.8, 8.6]]) F.d(x, 0, z, 0.4, 0.1, 0.5, WHITE);
  // Cases of type along the back wall, and the editor's desk with the lamp still on it.
  F.d(1.4, 0, -3.5, 3.4, 1, 0.5, TIMBER); for (let i = 0; i < 5; i++) F.d(0 + i * 0.7, 1, -3.5, 0.6, 0.1, 0.44, i % 2 ? '#8a8f9c' : DARK);
  P.stand(F, 3.9, -3, 1.2, 0.7, 0.75); P.book(F, 3.7, 0.85, -3, WHITE, 0.4, 0.3); F.d(4.3, 0.85, -3.1, 0.14, 0.3, 0.14, BRASS); P.chair(F, 3.9, -2.2, 2, TIMBER, true);
}
function livery(F: Frame) {
  // Stalls with their gates open, tack on the rail, hay and a water barrel.
  for (const x of [-2.6, -0.4]) { F.d(x, 0, -2.2, 0.12, 1.3, 3.2, TIMBER); F.d(x, 1.3, -2.2, 0.16, 0.1, 3.3, DARK); }
  F.d(-3.4, 0.7, -3.6, 1.4, 0.3, 0.3, '#6b4a2f'); F.d(-3.4, 0.9, -3.6, 0.5, 0.16, 0.5, '#8a5f3c'); F.d(-1.5, 0.04, -3, 1.6, 0.2, 1.4, '#e3b94a'); F.d(-1.6, 0.2, -3.2, 0.9, 0.2, 0.8, '#f0cf6a');
  F.d(0.8, 1.6, -3.55, 2.4, 0.1, 0.1, DARK); for (let i = 0; i < 3; i++) { F.d(0 + i * 0.8, 1.2, -3.5, 0.4, 0.4, 0.1, '#6b4a2f'); F.d(0 + i * 0.8, 1.1, -3.48, 0.3, 0.1, 0.1, BRASS); }
  P.bucket(F, 3.6, 0.04, -3.2, TIMBER, '#7fd0e0'); P.shovel(F, 4.3, 0.04, -3.5); F.d(3.4, 0.04, 2.9, 0.1, 1.6, 0.1, BOARD); F.d(3.4, 1.5, 2.9, 0.4, 0.3, 0.1, IRON);
}
function smithy(F: Frame) {
  // The forge, its fire still in, the anvil with a shoe half made, and the bellows.
  const C = F.sub(-1.2, -2.6);
  C.d(0, 0, 0, 1.8, 0.8, 1.4, '#a8583a'); C.d(0, 0.8, 0, 2, 0.14, 1.6, '#8a4a34'); C.d(0, 0.9, -0.7, 2, 1.2, 0.3, '#a8583a'); C.d(0, 2.1, -0.4, 1.6, 0.16, 1, '#8a4a34'); C.d(0, 2.2, -0.6, 0.6, 0.6, 0.6, '#8a4a34');
  C.p('campfire', 0, 0.1, { abs: 0.82 }); C.p('camp-light', 0, 0.1, { abs: 1.6 });
  C.d(1.5, 0.3, 0.2, 0.9, 0.5, 0.6, '#8a5f3c'); C.d(1.2, 0.5, 0.2, 0.4, 0.1, 0.1, IRON);
  const A = F.sub(1.6, -0.4);
  A.d(0, 0, 0, 0.5, 0.5, 0.5, '#8a5f3c'); A.d(0, 0.5, 0, 0.36, 0.2, 0.3, '#4a4f5c'); A.d(0, 0.7, 0, 0.8, 0.2, 0.34, '#4a4f5c'); A.d(0.1, 0.9, 0, 0.3, 0.1, 0.24, '#ff9a4a');
  A.d(-0.3, 0.9, 0.2, 0.1, 0.1, 0.5, BOARD); A.d(-0.3, 0.88, -0.02, 0.2, 0.14, 0.14, IRON);
  P.bucket(F, 2.6, 0.04, -0.8, TIMBER, '#7fd0e0');
  F.d(0.8, 1.6, -3.55, 2.4, 0.1, 0.1, DARK); for (let i = 0; i < 4; i++) F.d(-0.1 + i * 0.6, 1.2 - i % 2 * 0.1, -3.5, 0.12, 0.5 + i % 2 * 0.1, 0.1, IRON);
  for (let i = 0; i < 3; i++) F.d(3.9, 0.04 + i * 0.2, -3.2, 0.5, 0.2, 0.5, i % 2 ? IRON : '#4a4f5c');
}
function doc(F: Frame) {
  // The cot, a cabinet of remedies, the black bag open on the floor, and a crutch somebody stopped needing.
  F.d(-3.4, 0, -2.4, 1, 0.5, 2, TIMBER); F.d(-3.4, 0.5, -2.4, 0.96, 0.12, 1.96, WHITE); F.d(-3.4, 0.6, -3.1, 0.7, 0.12, 0.44, '#fffaf0'); F.d(-3.4, 0.6, -1.9, 0.96, 0.1, 0.9, '#a4d4ee');
  F.d(0.6, 0, -4.1, 2.2, 1.9, 0.4, WHITE); for (const y of [0.5, 1, 1.5]) { F.d(0.6, y, -4.05, 2, 0.1, 0.44, '#cbb98e'); for (let i = 0; i < 6; i++) P.bottle(F, -0.25 + i * 0.34, y + 0.08, -3.98, [TEAL, RED, '#f2c14a', '#7fb069', SKYBLUE, LILAC][(i + y * 2) % 6]); }
  F.d(-1.6, 0.04, -0.6, 0.5, 0.3, 0.3, INK); F.d(-1.6, 0.32, -0.6, 0.44, 0.1, 0.4, '#3d2c22'); F.d(-1.5, 0.34, -0.6, 0.14, 0.12, 0.14, WHITE);
  F.d(-4.9, 0, -0.2, 0.1, 1.3, 0.1, BOARD); F.d(-4.9, 1.25, -0.2, 0.1, 0.1, 0.36, BOARD);
  P.stool(F, -2.3, -2.6, WHITE); P.stand(F, 3.4, 2.9, 1, 0.6, 0.72); P.bottle(F, 3.2, 0.82, 2.9, '#7fb069'); P.mug(F, 3.6, 0.82, 3);
}
function telegraph(F: Frame) {
  // The key, and the tape of the last message run off the desk and across the floor. The chair went one way and the operator the other.
  P.stand(F, -3.2, -2.8, 1.6, 0.8, 0.75); F.d(-3.2, 0.85, -2.8, 0.36, 0.14, 0.24, BRASS); F.d(-3.6, 0.85, -3, 0.3, 0.3, 0.2, DARK); F.d(-2.7, 0.85, -2.9, 0.2, 0.2, 0.2, WHITE);
  for (const [x, z, w, d] of [[-2.7, -2.2, 0.1, 0.9], [-2.3, -1.7, 0.9, 0.1], [-1.8, -1.2, 0.1, 0.9], [-1.3, -0.8, 1, 0.1], [-0.8, -0.2, 0.1, 1.1]]) F.d(x, 0.04, z, w, 0.1, d, WHITE);
  P.chair(F, -3.2, -1.6, 3, TIMBER, true);
  // Pigeonholes of forms on the back wall, and a wire out through it to the first pole.
  F.d(0.8, 0.9, -4.1, 2.6, 1.2, 0.36, TIMBER); for (let i = 0; i < 12; i++) F.d(-0.2 + i % 4 * 0.66, 1 + Math.floor(i / 4) * 0.38, -4.02, 0.5, 0.26, 0.3, i % 3 ? WHITE : '#f6dc8a');
  P.stool(F, 3.2, 2.6); P.box(F, 4.2, 0.04, -3.4, 0.7);
}
function church(F: Frame) {
  // Hymn books left open on the pews, a hat forgotten, and the bunch of flowers that was never carried up the aisle.
  for (const [x, z, c] of [[1.8, 3.4, RED], [-3.2, 1.6, '#3f8f5f'], [2.9, -0.2, RED], [-1.9, -2, '#4a7fc4']] as const) P.book(F, x, 0.5, z, c);
  P.hat(F, 3.4, 0.5, 1.6, INK, WHITE);
  for (const [i, c] of [[-0.14, '#f08ab0'], [0, WHITE], [0.14, '#fff06b']] as const) { F.d(i, 0.04, 0.6, 0.1, 0.1, 0.4, FERN); F.d(i, 0.04, 0.3, 0.16, 0.14, 0.16, c); }
  F.d(0, 0.04, 0.85, 0.2, 0.1, 0.1, WHITE);
}
function depot(F: Frame) {
  // Tickets on the desk, a carpet bag on a bench, and a hat box. The stage itself is outside.
  P.trunk(F, 2.6, 0.5, 3.4, 0, '#3fa7a0', 0.6); P.hat(F, -2.6, 0.5, 1.6, '#8a5a36');
  F.d(-3.3, 0.5, -0.2, 0.4, 0.3, 0.4, '#f08ab0'); F.d(-3.3, 0.78, -0.2, 0.44, 0.1, 0.44, WHITE);
  for (let i = 0; i < 3; i++) F.d(-2.7 + i * 0.2, 1.15, -4.4, 0.14, 0.1, 0.24, WHITE);
}

export default function dress(s: { features: Record<string, unknown>[] }) {
  ground();
  street();
  const SALOON = frame(-20.5, -12.5, 0), BANK = frame(-36, -12, 0), SHERIFF = frame(-36, 12, 2), BARBER = frame(-50, -11, 0), LIVERY = frame(-50, 11, 2), DOC = frame(-20.5, 11.5, 2), CHURCH = frame(-67, 0, 3);
  saloon(SALOON); hotel(twin(SALOON)); bank(BANK); assay(twin(BANK)); sheriff(SHERIFF); store(twin(SHERIFF));
  barber(BARBER); gazette(twin(BARBER)); livery(LIVERY); smithy(twin(LIVERY)); doc(DOC); telegraph(twin(DOC)); church(CHURCH); depot(twin(CHURCH));
  homes(); wilds(s); underground();
  lay();
}
