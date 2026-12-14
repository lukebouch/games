// The two homes: the ranch in the west and the prospectors' camp in the east. The same to play; nothing alike to look at.
import { both, put, frame, twin, block, type Frame, BOARD, TIMBER, DARK, INK, WHITE, BARN, CANVAS, IRON, TIN, BRASS, SACK, SAGE, FERN, TEAL, RED, DIRT, PEACH } from './lib.ts';
import { rect, path } from './paint.ts';
import * as P from './props.ts';

const W = frame(0, 0), HAY = '#e3b94a', STRAW = '#d9b45a', TROD = '#cf9a62', SOIL = '#a8704a', ASH = '#bfa58c', CRATE = '#b07a44', COW = '#8a5a36', MULE = '#8f7f72';

/** What is solid, and so the same at both homes. */
function solids() {
  // A veranda on the front of each home.
  both('porch', -83.4, 0, { turn: 3, set: { w: 9, d: 2, c: WHITE } }, { set: { c: CANVAS } });
  // The corral by the flag (east: the mule pen), and two beasts in it.
  both('corral-fence', -68, 12, { set: { l: 12, gate: true } }); both('corral-fence', -68, 24, { set: { l: 12 } });
  both('corral-fence', -74, 18, { turn: 1, set: { l: 12 } }); both('corral-fence', -62, 18, { turn: 1, set: { l: 12 } });
  W.solid(-70.5, 0.65, 16.5, 1.7, 0.85, 0.7, COW, MULE); W.solid(-65.2, 0.65, 20.6, 0.7, 0.85, 1.7, '#f2e8d0', '#6b5a4c');
  both('horse-trough', -66, 23.2);
  both('hay-bale', -72.6, 22.8, {}, block(1.5, 0.9, 1.1, CRATE)); both('hay-bale', -72.8, 21.5, { turn: 1 }, block(1.5, 0.9, 1.1, CRATE));
  // By the wind pump (east: under the claim's lookout): a tank to fill from.
  both('horse-trough', -80.6, 29.4);
  both('barrel', -86.6, 30.2); both('barrel', -87.4, 29.3);
  // Straw ricks by the barn (east: the tents round the fire).
  both('prospector-tent', -70, -13, { turn: 1, set: { c: STRAW } }, { set: { c: CANVAS } });
  both('prospector-tent', -66, -21, { set: { c: '#e3c468' } }, { set: { c: '#e6d2a8' } });
  // The wagon being loaded at the barn door (east: the ore wagon at the mess tent), and what was to go on it.
  both('wagon', -71, -25.4, { set: { load: 'open' } }, { set: { load: 'ore' } });
  both('hay-bale', -71.6, -22.6, {}, block(1.5, 0.9, 1.1, '#c97a4b')); both('hay-bale', -69.9, -22.9, {}, block(1.5, 0.9, 1.1, '#b5693f'));
  both('wagon', -62, -15, { turn: 1, set: { load: 'hay' } }, { set: { load: 'canvas' } });
  // The woodpile behind the barn (east: pit props for the mine), and the well (east: the camp's stores).
  both('log-pile', -80, -35);
  W.solid(-79, 0, 12.6, 1.8, 0.9, 1.8, '#b9a48e', CRATE);
  // In the barn and the mess tent: a bench to work at or eat at, bales or crates, and barrels.
  both('table', -78.6, -30.4, { set: { w: 3, d: 1, laid: false } });
  both('hay-bale', -76.4, -22, {}, block(1.5, 0.9, 1.1, CRATE)); both('hay-bale', -76.5, -23.3, {}, block(1.5, 0.9, 1.1, '#8a5f3c')); both('hay-bale', -78.2, -21.7, { turn: 1 }, block(1.5, 0.9, 1.1, SACK));
  both('barrel', -84, -21.2); both('barrel', -84, -30.8);
  // Lanterns on posts where the paths meet.
  for (const [x, z] of [[-80, 9.6], [-73, -14.4], [-60.5, -29], [-77, 26], [-90.5, -9.6]] as const) both('lantern-post', x, z);
}

function ranch() {
  // The veranda: a rocking chair, lemonade, and the dog, who is not going anywhere.
  put('rocking-chair', -82.5, 0, { turn: 3 });
  P.stand(W, -82.6, -1.1, 0.6, 0.6, 0.6); W.d(-82.6, 0.7, -1.1, 0.2, 0.3, 0.2, '#f6dc8a'); P.mug(W, -82.4, 0.7, -0.9, '#bfe6ee');
  const D = frame(-82.2, 1.2);
  D.d(0, 0, 0, 0.36, 0.26, 0.8, '#c98d4d'); D.d(0, 0.1, 0.5, 0.3, 0.26, 0.3, '#c98d4d'); D.d(0, 0.1, 0.7, 0.16, 0.14, 0.14, WHITE); for (const i of [-1, 1]) D.d(i * 0.16, 0.26, 0.42, 0.1, 0.14, 0.14, '#6b4a2f'); D.d(0.2, 0, -0.44, 0.34, 0.1, 0.1, '#c98d4d'); D.d(0, 0.26, -0.1, 0.38, 0.1, 0.3, WHITE);
  W.d(-82.2, 0, 2.2, 0.36, 0.1, 0.36, TIN);
  // Washing left on the line north of the house, and the basket under it.
  put('bunting', -86, -8.4, { y: 2.1, set: { l: 7, look: 'washing' } });
  for (const x of [-89.5, -82.5]) { W.d(x, 0, -8.4, 0.14, 2.2, 0.14, TIMBER); W.d(x, 2.1, -8.4, 0.5, 0.1, 0.1, TIMBER); }
  W.d(-85, 0, -7.4, 0.7, 0.3, 0.5, HAY); W.d(-85, 0.3, -7.4, 0.5, 0.14, 0.36, WHITE);
  // The kitchen garden: rows, pumpkins, a scarecrow, and the hoe where it was dropped.
  rect(-93, 11, -86, 21, SOIL, false);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) {
    const x = -92.2 + r * 1.6, z = 12 + i * 1.5 + (r % 2) * 0.4;
    if (r === 0) { W.d(x, 0, z, 0.36, 0.3, 0.36, '#7fb069'); W.d(x, 0.24, z, 0.22, 0.16, 0.22, '#a6d977'); }
    else if (r === 1) { W.d(x, 0, z, 0.12, 1.1 + i % 2 * 0.2, 0.12, '#9fbf5a'); W.d(x, 0.6, z, 0.4, 0.12, 0.12, '#7fb069'); W.d(x, 0.8, z + 0.1, 0.14, 0.26, 0.14, '#f0cf6a'); }
    else if (r === 2) { if (i % 2) { W.d(x, 0, z, 0.5, 0.36, 0.46, '#e8863c'); W.d(x, 0.36, z, 0.1, 0.12, 0.1, FERN); } else W.d(x, 0, z, 0.5, 0.14, 0.4, '#5fa06a'); }
    else { W.d(x, 0, z, 0.3, 0.2, 0.3, '#5fa06a'); if (i % 3 === 1) W.d(x, 0.14, z, 0.16, 0.14, 0.16, RED); }
  }
  P.scarecrow(W, -89.4, 16.2, 3); W.d(-90.8, 0, 19.6, 1.5, 0.1, 0.1, BOARD); W.d(-91.5, 0, 19.6, 0.1, 0.1, 0.34, IRON);
  W.d(-87, 0, 13.4, 0.6, 0.34, 0.5, HAY); for (const [x, z, c] of [[-87.1, 13.4, '#e8863c'], [-86.9, 13.5, RED], [-87, 13.2, '#7fb069']] as const) W.d(x, 0.3, z, 0.2, 0.16, 0.2, c);
  // The well: a roof on two posts, the bucket on the wall, and the rope still swinging.
  const L = frame(-79, 12.6);
  L.d(0, 0.9, 0, 1.3, 0.1, 1.3, '#2c6f86'); for (const i of [-1, 1]) L.d(i * 1, 0, 0, 0.16, 2.6, 0.16, TIMBER);
  L.d(0, 2.1, 0, 2.3, 0.14, 0.14, DARK); L.d(0, 2.6, 0, 2.6, 0.14, 1.9, BARN); L.d(0, 2.74, 0, 2.6, 0.14, 1.1, '#8a3a2c'); L.d(0, 1.3, 0, 0.1, 0.8, 0.1, SACK); P.bucket(L, 0.6, 0.9, 0.62, TIMBER, '#7fd0e0');
  // The corral: trampled ground, two cows, and hay forked half out of the bale.
  rect(-74, 12, -62, 24, TROD, false);
  P.beast(W, -70.5, 16.5, 0, 'cow', COW); P.beast(W, -65.2, 20.6, 1, 'cow', '#f2e8d0', COW);
  W.d(-71.6, 0, 22.2, 0.9, 0.2, 0.7, HAY); W.d(-71.2, 0, 21.6, 0.1, 1.4, 0.1, BOARD); W.d(-71.2, 1.3, 21.6, 0.1, 0.3, 0.36, IRON);
  // The ricks: hens scratching round one, which has the nest in it; firewood and an axe at the other.
  put('chickens', -68.2, -15.6); put('chickens', -80.4, -17.6, { turn: 1 });
  for (const [x, z] of [[-70.3, -12.6], [-70, -13.1], [-69.8, -12.7]]) W.d(x, 0.16, z, 0.16, 0.14, 0.16, WHITE);
  W.d(-70.1, 0, -12.9, 1, 0.16, 0.8, HAY);
  W.d(-66, 0, -21, 1.6, 0.5, 1.4, HAY); W.d(-66.1, 0.5, -21.2, 1, 0.3, 1, '#f0cf6a');
  W.d(-67.6, 0, -17.2, 0.9, 0.14, 0.3, '#8a5a36'); for (const x of [-67.9, -67.5, -67.3]) W.d(x, 0.1, -17.2, 0.12, 0.1, 0.12, '#f0cf6a');
  W.d(-76.4, 0, -35.2, 0.6, 0.5, 0.6, '#8c5a35'); W.d(-76.3, 0.5, -35.2, 0.1, 0.6, 0.1, BOARD); W.d(-76.3, 0.9, -35.1, 0.1, 0.2, 0.34, IRON);
  for (const [x, z] of [[-75.6, -34.6], [-76.9, -34.3], [-75.9, -35.9]]) W.d(x, 0, z, 0.24, 0.2, 0.5, '#a97048');
  // The wagon at the barn: one bale up, the fork stuck in the next.
  W.d(-71.4, 1.56, -25.4, 1.5, 0.8, 1.1, HAY); W.d(-70.9, 2.36, -25.3, 1.2, 0.3, 0.9, '#f0cf6a');
  W.d(-69.8, 0.9, -22.9, 0.1, 1.3, 0.1, BOARD); W.d(-69.8, 2.1, -22.9, 0.1, 0.3, 0.4, IRON);
  // In the barn: the workbench, a saddle on its rail, milk churns, and up in the loft a cat asleep on the hay.
  const B = frame(-80, -26);
  B.d(1.4, 0.9, -4.4, 0.5, 0.2, 0.3, IRON); B.d(0.6, 0.9, -4.3, 0.36, 0.1, 0.12, BOARD); B.d(2.3, 0.9, -4.5, 0.3, 0.3, 0.3, RED);
  B.d(-1.4, 0.8, 4.6, 1.6, 0.1, 0.1, DARK); B.d(-1.4, 0.86, 4.6, 0.6, 0.3, 0.5, '#6b4a2f'); B.d(-1.4, 1.1, 4.6, 0.3, 0.14, 0.2, '#8a5f3c');
  for (const z of [1.2, 1.9]) { B.d(4, 0.04, z, 0.4, 0.6, 0.4, TIN); B.d(4, 0.6, z, 0.26, 0.2, 0.26, TIN); }
  B.d(4.4, 0.04, 3.6, 0.1, 1.5, 0.1, BOARD); B.d(4.4, 1.4, 3.6, 0.1, 0.36, 0.4, IRON);
  B.d(1.6, 3, -4, 3, 0.4, 2, HAY); B.d(2.2, 3.4, -4.3, 1.6, 0.3, 1.2, '#f0cf6a'); B.d(-2.6, 3, 4, 2, 0.5, 1.6, HAY);
  const C = B.sub(2.2, -4.3, 0, 3.7);
  C.d(0, 0, 0, 0.5, 0.2, 0.26, '#e8863c'); C.d(0.3, 0.04, 0.06, 0.22, 0.2, 0.22, '#e8863c'); for (const j of [-1, 1]) C.d(0.34, 0.22, 0.06 + j * 0.07, 0.1, 0.1, 0.1, '#e8863c'); C.d(-0.3, 0, 0.16, 0.3, 0.1, 0.1, '#e8863c'); C.d(-0.1, 0.02, 0, 0.14, 0.2, 0.28, WHITE);
  put('weather-vane', -80, -26, { abs: 8.72 });
  // The hay wagon by the lane: the team's harness dropped across the shafts.
  W.d(-62, 0.3, -12.2, 0.9, 0.14, 0.3, '#6b4a2f');
}

function camp() {
  // Under the fly: the claim map pinned to a table, sacks of beans, and a chair that tips.
  const E = frame(0, 0, 2);
  put('rocking-chair', 82.5, 0, { turn: 1 });
  P.stand(E, -82.6, -1.2, 1, 0.7, 0.72); E.d(-82.6, 0.82, -1.2, 0.8, 0.1, 0.5, '#f2e8d0'); E.d(-82.4, 0.86, -1.1, 0.14, 0.1, 0.14, RED); E.d(-82.8, 0.86, -1.3, 0.2, 0.1, 0.1, INK);
  P.sack(E, -82.3, 0.03, 1.6, SACK, 0.6); P.sack(E, -82.4, 0.03, 2.3, '#d9c79a', 0.55); P.pick(E, -83.2, 0.03, 3.9);
  // Long johns on the line.
  put('bunting', 86, 8.4, { y: 2.1, set: { l: 7, look: 'washing' } });
  for (const x of [89.5, 82.5]) { W.d(x, 0, 8.4, 0.14, 2.2, 0.14, TIMBER); W.d(x, 2.1, 8.4, 0.5, 0.1, 0.1, TIMBER); }
  const J = frame(86.2, 8.5);
  J.d(0, 1.1, 0, 0.5, 0.7, 0.1, RED); for (const i of [-1, 1]) { J.d(i * 0.15, 0.5, 0, 0.2, 0.62, 0.1, RED); J.d(i * 0.42, 1.5, 0, 0.36, 0.2, 0.1, RED); } J.d(0, 1.3, 0.02, 0.1, 0.4, 0.1, WHITE);
  // The claim, pegged out where the ranch has its garden: test pits, spoil, a rocker and the day's pans.
  rect(86, -21, 93, -11, '#d9a468', false);
  for (const [x, z] of [[86.4, -20.6], [92.6, -20.6], [86.4, -11.4], [92.6, -11.4], [89.5, -20.6], [89.5, -11.4]]) { W.d(x, 0, z, 0.12, 0.7, 0.12, BOARD); W.d(x + 0.14, 0.5, z, 0.24, 0.16, 0.1, RED); }
  rect(88, -19, 90, -17, '#b5774c', false); rect(90, -15, 92, -13, '#b5774c', false);
  for (const [x, z, s] of [[90.6, -18.4, 1], [87.4, -17.6, 0.7], [89.4, -13.6, 0.9]]) { W.d(x, 0, z, 1.2 * s, 0.4 * s, 1 * s, DIRT); W.d(x + 0.1, 0.4 * s, z, 0.7 * s, 0.24 * s, 0.6 * s, '#bd7447'); }
  P.shovel(W, 90.9, 0.3, -18.2); P.pick(W, 88.3, 0, -14.6); P.pan(W, 87.6, 0, -12.9); put('gold-pile', 87.6, -12.9, { y: 0.1, set: { n: 0.5 } }); P.bucket(W, 88.6, 0, -12.6, TIMBER, '#bd7447');
  const R = frame(91.4, -16.2, 1);
  R.d(0, 0.3, 0, 1.4, 0.5, 0.6, BOARD); R.d(0, 0, 0.26, 1.5, 0.3, 0.1, DARK); R.d(0, 0, -0.26, 1.5, 0.3, 0.1, DARK); R.d(0.5, 0.8, 0, 0.5, 0.3, 0.6, TIMBER); R.d(-0.9, 0.5, 0, 0.5, 0.1, 0.1, BOARD);
  // The stores (the ranch's well): crates under a tarpaulin, and the cook's cat is a mule's nosebag.
  const L = frame(79, -12.6);
  L.d(0, 0.9, 0, 1.9, 0.14, 1.9, '#d9c79a'); P.box(L, -0.3, 1.04, 0.2, 0.9); P.box(L, 0.5, 1.04, -0.4, 0.6, '#8a5f3c'); L.d(1.1, 0, 0.2, 0.3, 0.5, 0.3, RED); L.d(1.1, 0.5, 0.2, 0.1, 0.2, 0.1, SACK);
  // The mule pen: two mules still packed for the diggings, and a nosebag on the rail.
  rect(62, -24, 74, -12, TROD, false);
  P.beast(W, 70.5, -16.5, 2, 'mule', MULE); P.beast(W, 65.2, -20.6, 3, 'mule', '#6b5a4c');
  P.sack(W, 72.7, 0.9, -22.8, SACK, 0.5); P.pan(W, 72.8, 0.9, -21.5); P.bucket(W, 67.5, 0, -22.4, TIMBER, '#f0cf6a');
  // Round the fire: tents with their bedrolls, the coffee still on, a banjo against a log, boots drying, and beans for four.
  rect(69, 15, 74, 20, ASH, false);
  put('campfire', 71.5, 17.5); put('camp-light', 71.5, 17.5);
  put('bedroll', 70, 13, { turn: 1 }); put('bedroll', 66, 21.2); put('bedroll', 73.6, 19.6, { turn: 3 });
  for (const [x, z, w, d] of [[71.4, 19.6, 2, 0.5], [69.3, 17.4, 0.5, 1.8]]) { W.d(x, 0, z, w, 0.4, d, '#8c5a35'); W.d(x, 0.1, z, w + 0.1, 0.2, d - 0.1, '#a97048'); }
  const N = frame(70.4, 19.9);
  N.d(0, 0.4, 0, 0.44, 0.44, 0.14, '#f2e8d0'); N.d(0, 0.5, 0.02, 0.3, 0.26, 0.14, '#8a5a36'); N.d(0, 0.84, 0, 0.12, 0.8, 0.12, TIMBER); N.d(0, 1.6, 0, 0.2, 0.2, 0.12, DARK);
  P.boots(W, 72.8, 0, 16.4); P.plate(W, 70.2, 0, 16.2); P.plate(W, 71, 0.4, 19.6); P.plate(W, 72.2, 0.4, 19.7, '#8a4a34'); P.mug(W, 71.6, 0.4, 19.5); P.mug(W, 69.3, 0.4, 17);
  W.d(71.5, 0.14, 17.5, 0.1, 1.3, 0.1, IRON); W.d(71.5, 1.3, 17.5, 1.3, 0.1, 0.1, IRON); W.d(72.1, 0, 17.5, 0.1, 1.4, 0.1, IRON); W.d(70.9, 0, 17.5, 0.1, 1.4, 0.1, IRON); W.d(71.5, 0.86, 17.5, 0.36, 0.4, 0.36, '#3d2c22');
  // The ore wagon at the mess tent, and the stacks that were to go up to the mill.
  P.pick(W, 69.2, 0.9, 22.8); P.shovel(W, 73.4, 0, 23.6);
  // In the mess tent: beans for a dozen going cold, the stove, the cook's ladle, and the dinner triangle by the door.
  const B = frame(80, 26, 2);
  for (let i = 0; i < 5; i++) { P.plate(B, 0.3 + i * 0.6, 0.9, -4.5 + i % 2 * 0.2); if (i % 2) P.mug(B, 0.5 + i * 0.6, 0.9, -4.2); }
  B.d(1.4, 0, -3.5, 2.8, 0.4, 0.3, TIMBER); B.d(1.4, 0.4, -3.5, 2.9, 0.1, 0.4, BOARD);
  B.d(-3.6, 0.04, -4.2, 0.9, 0.9, 0.7, '#4a4f5c'); B.d(-3.6, 0.94, -4.2, 1, 0.1, 0.8, '#2d3142'); B.d(-3.6, 1, -4.4, 0.2, 1.9, 0.2, '#4a4f5c'); B.d(-3.4, 1.04, -4, 0.4, 0.3, 0.4, '#3d2c22'); B.d(-2.9, 1.04, -4.1, 0.1, 0.1, 0.5, TIN);
  for (const z of [1.2, 1.9]) P.sack(B, 4, 0.04, z, SACK, 0.6);
  B.d(-2.6, 3, 4, 2, 0.3, 1.6, CANVAS); P.trunk(B, 1.6, 3, -4, 0, '#8a5f3c', 0.9); P.box(B, 3, 3, -4.2, 0.7);
  B.d(-3.2, 2.5, 6.3, 0.1, 0.5, 0.1, INK); B.d(-3.2, 2.1, 6.3, 0.5, 0.1, 0.1, IRON); for (const i of [-1, 1]) B.d(-3.2 + i * 0.2, 2.1, 6.3, 0.1, 0.44, 0.1, IRON);
  B.d(-3.2, 2.96, 6.1, 0.14, 0.14, 0.6, DARK);
  // The covered wagon by the lane, its tailgate down and a trunk half out.
  P.trunk(W, 62, 0, 12.6, 0, '#8a5f3c', 0.9); P.box(W, 62.9, 0, 12.2, 0.5);
  put('chickens', 68, 24.6);
}

export default function homes() { solids(); ranch(); camp(); }
