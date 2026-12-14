// Underground: the dig from the vault to the cell, the Old Lode it broke into, and across the gulch the Motherlode and the hoard.
// Nothing stands between knee and head height in the middle of a tunnel (tunnels.test.ts): walls, floors and overhead only.
import { both, put, frame, block, type East, type Opt, BOARD, TIMBER, DARK, INK, WHITE, IRON, TIN, BRASS, SACK, SAGE, FERN, TEAL, RED, DIRT, GOLD } from './lib.ts';
import * as P from './props.ts';

/** A frame whose zero is the floor of everything down here. */
const U = frame(0, 0, 0, -4), EARTH = ['#b56a42', '#9c5636', '#c0633a', '#a8603c'], WEB = '#e8e4d8';
const rnd = (a: number, b: number) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const coins = (x: number, z: number) => U.p('gold-pile', x, z, { abs: 0, set: { n: 0.5 } });
const lamp = (x: number, y: number, z: number, bright = 4) => put('ceiling-lamp', x, z, { abs: y - 4, set: { bright } });
/** A lantern on a ledge cut in a wall at x, its light a little out from it. */
function candle(x: number, z: number, out: number, bright = 3.5) { U.d(x, 1.1, z, 0.34, 0.1, 0.4, EARTH[1]); put('lantern', x, z, { abs: -4 + 1.44 }); lamp(x + out * 0.1, 2.44, z, bright); }
/** On the east bank with its twin on the west a plain block of the same size, dressed some other way. */
const eastFirst = (piece: string, x: number, z: number, o: Opt, w: number, h: number, d: number, c: string) => both('block', -x, -z, { ...o, turn: (o.turn ?? 0) + 2, set: { w, h, d, c, standable: false } }, { piece, fresh: true, set: o.set, turn: o.turn ?? 0 });

function dig() {
  // Hand-dug: no two metres of wall alike, roots through the roof, and props of whatever came to hand.
  for (let z = -13.4, i = 0; z < 29.6; i++) {
    const l = 0.7 + rnd(i, 1) * 1.3;
    for (const s of [-1, 1]) {
      const t = 0.14 + rnd(i, 2 + s) * 0.24, y = rnd(i, 5 + s) * 1.6, h = 0.5 + rnd(i, 8 + s) * 0.9;
      // Clear of the ladders at both ends.
      if (!(s < 0 && z < -11.6) && !(s > 0 && z > 11.4 && z < 14.6)) U.d(-36 + s * (1 - t / 2), y, z + l / 2, t, h, l, EARTH[(i + s + 4) % 4]);
      if (i % 3 === 0) U.d(-36 + s * 0.6, 2.4, z + l / 2, 0.8, 0.26, l, EARTH[(i + 1) % 4]);
    }
    if (i % 4 === 2) for (let j = 0; j < 3; j++) U.d(-36.5 + rnd(i, j) * 1, 2.1 + j * 0.1, z + j * 0.2, 0.1, 0.56 - j * 0.1, 0.1, j % 2 ? '#8a5a36' : '#6b4a2f');
    z += l + 0.1;
  }
  for (const [z, lean] of [[-8, 0], [1.6, 0.1], [9.4, 0], [19.2, -0.1], [26.4, 0.1]]) {
    for (const s of [-1, 1]) U.d(-36 + s * (0.84 + s * lean), 0, z, 0.14, 2.3, 0.14, s < 0 ? '#8c5a35' : BOARD);
    U.d(-36, 2.26, z, 1.96, 0.14, 0.2, '#8c5a35');
  }
  // Candle ends on ledges all the way along, so there is always the next one to walk to.
  for (const [z, s] of [[-10.6, 1], [-3.4, -1], [4.6, 1], [10.4, -1], [16.6, -1], [22.6, 1], [28.4, -1]]) candle(-36 + s * 0.84, z, -s);
  // What he dropped on the way: from under the vault, south under the street.
  coins(-35.5, -12.4); coins(-36.2, -5.6); coins(-35.8, 2.4); coins(-36.3, 10.6); coins(-35.7, 20.4); coins(-36.2, 28.6);
  // Under the bank: the sack that split. Under the cell: the tools of the trade.
  P.sack(U, -35.3, 0, -13.6, SACK, 0.5); U.d(-35.32, 0.2, -13.3, 0.2, 0.2, 0.1, BRASS);
  U.d(-36.7, 0, 14.4, 0.4, 0.2, 0.5, DIRT); U.d(-36.72, 0.02, 15.2, 0.1, 0.1, 0.34, TIN); P.plate(U, -36.7, 0, 16, DIRT); P.bucket(U, -36.66, 0, 11.6, TIMBER, DIRT);
  for (const [x, z] of [[-35.4, 6.4], [-36.6, -1.2], [-35.4, 23.6], [-36.6, 25.2]]) { U.d(x, 0, z, 0.5, 0.26, 0.7, EARTH[0]); U.d(x, 0.2, z + 0.1, 0.3, 0.16, 0.4, EARTH[1]); }
  // Where he broke through into the old workings: the last of his wall, pushed out into the gallery.
  for (const [x, z, s] of [[-37.4, 30.6, 0.6], [-34.7, 30.5, 0.5], [-36.9, 31.3, 0.4], [-35.2, 31.4, 0.3]]) U.d(x, 0, z, s, s * 0.7, s, EARTH[Math.round(s * 10) % 4]);
}

function oldLode() {
  // Abandoned years ago: cobwebs in every corner, rails with half their sleepers gone, bats, and one lamp somebody has been keeping filled.
  put('rails', -36, 34, { abs: -4, turn: 1, set: { l: 6.4 } }); put('rails', -36, 46.2, { abs: -4, turn: 1, set: { l: 9.4 } }); put('rails', -36, 59.6, { abs: -4, turn: 1, set: { l: 7 } });
  U.d(-36.5, 0, 39, 0.12, 0.12, 2.2, IRON); U.d(-35.2, 0, 53.6, 0.14, 0.1, 1.8, IRON); U.d(-36.9, 0, 53, 1.6, 0.1, 0.3, '#8c5a35');
  for (const [z, s] of [[32.4, -1], [36, 1], [41.4, -1], [47.6, -1], [50.4, 1], [56.6, -1], [61.4, 1], [65.6, -1], [65.6, 1]]) {
    U.d(-36 + s * 1.84, 2.4, z, 0.3, 0.1, 0.4, WEB); U.d(-36 + s * 1.94, 2.14, z, 0.1, 0.26, 0.24, WEB); U.d(-36 + s * 1.62, 2.5, z + 0.16, 0.3, 0.1, 0.12, WEB); U.d(-36 + s * 1.95, 1.9, z - 0.08, 0.1, 0.24, 0.1, WEB);
  }
  for (const [x, z] of [[-36.6, 52.2], [-36.2, 52.5], [-35.7, 52.1], [-35.3, 52.6], [-36.9, 52.8]]) { U.d(x, 2.3, z, 0.16, 0.3, 0.12, '#3a3340'); for (const i of [-1, 1]) U.d(x + i * 0.05, 2.2, z, 0.1, 0.1, 0.1, '#3a3340'); }
  lamp(-36, 2.4, 44, 5); lamp(-36, 2.4, 57, 3.5); lamp(-36, 2.4, 64.4, 4);
  put('lantern', -34.3, 33.4, { abs: -2.6 }); put('lantern', -37.7, 50, { abs: -2.6 }); put('lantern', -29.6, 42.3, { abs: -2.6 });
  // The cart that was left, a barrel gone to hoops, fallen timber, a heap where the roof came in.
  both('mine-cart', -20.9, 67.1, { abs: -4 });
  both('timber-prop', -37.7, 41.2, { abs: -4 }); both('timber-prop', -37.7, 47.4, { abs: -4 });
  both('barrel', -34.5, 33.2, { abs: -4 }); both('rubble-heap', -37.4, 61.2, { abs: -4 });
  U.d(-20.9, 1.4, 67.1, 0.7, 0.1, 0.5, WEB);
  U.d(-34.6, 0, 49.4, 0.3, 0.3, 2.6, '#8c5a35'); U.d(-34.9, 0.3, 50, 0.3, 0.26, 1.6, '#7a5232'); P.box(U, -37.6, 0, 35.6, 0.6, '#8a7a5c'); P.box(U, -37.5, 0, 36.4, 0.5, '#9a8a68');
  // Under the grave: daylight, the lid of the box stood against the wall, his rope, and flowers that fell in after him.
  U.d(-34.12, 0, 38.4, 0.12, 1.8, 0.9, BOARD); U.d(-34.2, 0.9, 38.4, 0.1, 0.1, 0.5, DARK);
  U.d(-35.2, 0, 37.2, 0.5, 0.2, 0.5, '#c9a66b'); U.d(-35.2, 0.2, 37.2, 0.3, 0.1, 0.3, '#b08f5a');
  for (const [x, z, c] of [[-36.4, 38.6, '#f08ab0'], [-36.7, 37.5, '#fff06b'], [-36.1, 37.8, WHITE]] as const) U.d(x, 0, z, 0.14, 0.1, 0.14, c);
  coins(-36.4, 39.6); coins(-33.2, 44.4); coins(-29, 43.6);
  // Boot prints in the dust, from the foot of the ladder to the adit. Somebody walks this way often.
  for (const [x, z, a] of [[-36.6, 40.4, 0], [-36.1, 41.2, 0], [-35.7, 42], [-35.1, 42.9, 1], [-34.3, 43.5, 1], [-33.4, 44, 1], [-32.4, 43.7, 1], [-31.4, 44.2, 1], [-30.4, 43.8, 1], [-29.4, 44.3, 1], [-28.4, 43.9, 1]] as [number, number, number?][])
    U.d(x, 0, z, a ? 0.34 : 0.16, 0.1, a ? 0.16 : 0.34, '#a8743f');
  // The tail race drift to the wheel pit, and in the pit the miller's secret: his still.
  lamp(-28, 2.3, 64, 3.5);
  const S = frame(-10.4, 62.6, 0, -4);
  S.d(0, 0.6, 0, 0.8, 0.7, 0.7, '#c97a4b'); S.d(0, 1.3, 0, 0.5, 0.3, 0.44, '#d98c5a'); S.d(0.5, 1.5, 0, 0.9, 0.1, 0.1, '#d98c5a'); S.d(0.9, 0.9, 0, 0.1, 0.7, 0.1, '#d98c5a');
  S.d(1.3, 0, 0, 0.6, 0.8, 0.6, '#8a5f3c'); for (const y of [0.16, 0.6]) S.d(1.3, y, 0, 0.64, 0.1, 0.64, INK); S.d(1, 0.86, 0, 0.5, 0.1, 0.1, '#d98c5a');
  for (const [x, z] of [[2.2, 0.4], [2.6, -0.1], [2.3, -0.6], [-1.2, 0.8]]) { S.d(x, 0, z, 0.3, 0.36, 0.3, '#e2d3ae'); S.d(x, 0.36, z, 0.14, 0.14, 0.14, '#8a5f3c'); S.d(x + 0.14, 0.2, z, 0.1, 0.14, 0.1, '#e2d3ae'); }
  P.stool(S, -1.3, -0.4); P.mug(S, -1.3, 0.55, -0.4);
  S.p('campfire', 0, 0, { abs: 0 });
  // The pit wheel's gearing on its beds, a chest of tools, and the tail race running out under the arch.
  const Wp = frame(0, 0, 0, -4);
  Wp.d(-14, 0.96, 65, 2.4, 0.3, 0.3, IRON); Wp.d(-14, 0.5, 65, 0.3, 1.9, 0.3, IRON); Wp.d(-14, 1.2, 65, 0.5, 0.5, 1.9, DARK); Wp.d(-14, 1.9, 65, 1.4, 0.2, 0.2, IRON);
  Wp.d(-17.5, 0.54, 66, 0.8, 0.8, 0.2, IRON); Wp.d(-17.5, 0.84, 66, 0.2, 0.2, 0.9, IRON); Wp.d(-15.8, 1.2, 65.6, 3.4, 0.14, 0.14, '#4a4f5c');
  Wp.d(-11.5, 0.85, 66.6, 1.74, 0.1, 1.04, DARK); Wp.d(-11.3, 0.95, 66.5, 0.5, 0.1, 0.1, BOARD); Wp.d(-11.9, 0.95, 66.7, 0.3, 0.14, 0.14, IRON);
  Wp.d(-14, 0, 60.6, 1.4, 0.1, 5.2, '#52dfe0'); Wp.d(-14, 0, 61.8, 1.7, 0.12, 0.3, '#f2ffff');
  lamp(-14, 2.3, 62, 5);
}

function motherlode() {
  // A working mine: rails the length of it and out along the adit, seams in the walls, carts, props, and the shift's things.
  put('rails', 36, -48, { abs: -4, turn: 1, set: { l: 34 } }); put('rails', 31, -44, { abs: -4, set: { l: 7.6 } });
  put('ore-seam', 37.95, -35.6, { abs: -4, turn: 1, set: { l: 5 } }); put('ore-seam', 34.05, -52, { abs: -4, turn: 3, set: { l: 8 } }); put('ore-seam', 37.95, -57.6, { abs: -4, turn: 1, set: { l: 7 } }); put('ore-seam', 30, -45.95, { abs: -4, turn: 2, set: { l: 4 } });
  put('gold-pile', 37.2, -55.4, { abs: -2.4, set: { n: 0.5 } });
  U.d(37.2, 1.5, -55.4, 1, 0.14, 0.7, '#c97a4b');
  // Picks against the wall, the powder box, dinner pails on a plank, and the canary, who is fine.
  P.pick(U, 34.3, 0, -34.4); P.pick(U, 34.3, 0, -35.2); P.shovel(U, 37.7, 0, -44.6);
  U.d(37.5, 0, -50, 0.7, 0.5, 0.5, RED); U.d(37.5, 0.5, -50, 0.74, 0.1, 0.54, INK); U.d(37.4, 0.6, -50.6, 0.3, 0.1, 0.3, SACK);
  U.d(34.4, 0.5, -59.6, 0.5, 0.1, 1.8, BOARD); for (const z of [-60.2, -59.6, -59]) { U.d(34.4, 0.6, z, 0.26, 0.26, 0.2, z < -60 ? '#3d6ea8' : TIN); U.d(34.4, 0.86, z, 0.1, 0.1, 0.24, INK); }
  for (const z of [-60.3, -58.9]) U.d(34.4, 0, z, 0.3, 0.5, 0.3, '#8c5a35');
  const C = frame(37.3, -47.4, 0, -4);
  C.d(0, 2.36, 0, 0.1, 0.3, 0.1, INK); C.d(0, 1.9, 0, 0.36, 0.1, 0.36, BRASS); C.d(0, 2.3, 0, 0.36, 0.1, 0.36, BRASS); for (const i of [-1, 1]) for (const j of [-1, 1]) C.d(i * 0.14, 1.96, j * 0.14, 0.1, 0.36, 0.1, BRASS); C.d(0, 2, 0, 0.14, 0.14, 0.2, '#ffe14a');
  lamp(31, 2.3, -44, 5);
  // A cap and a lamp at the mouth of the drift, where one of them went to see where the draught came from.
  P.hat(U, 34.6, 0, -62.6, '#4a3628', BRASS); put('lantern', 34.4, -65.3, { abs: -3.8 }); lamp(28, 2.3, -64, 3.5);
  coins(32.6, -64.2); coins(26.4, -63.8); coins(36.4, -62);
}

function hoard() {
  // Behind the waterfall: the bank's gold, and the man who took it, who has made himself comfortable. And the duck.
  eastFirst('gold-pile', 14, -65, { abs: -4, set: { n: 1.6 } }, 1.92, 0.96, 1.44, IRON);
  eastFirst('gold-pile', 10, -62.5, { abs: -4, set: { n: 1 } }, 1.2, 0.6, 0.9, TIMBER);
  eastFirst('gold-pile', 17.5, -66, { abs: -4, set: { n: 0.9 } }, 1.08, 0.54, 0.81, IRON);
  eastFirst('treasure-chest', 11.5, -66.6, { abs: -4 }, 1.7, 0.85, 1, '#8a5f3c');
  eastFirst('canoe', 12.4, -61.4, { abs: -4, turn: 1 }, 3.4, 0.5, 0.9, '#8c5a35');
  both('dig-heap', -8, 66.5, { abs: -4 });
  put('golden-duck', 14, -65, { abs: -4 + 1.05 * 1.6 + 0.02 });
  put('boarded-drift', 21.4, -64, { abs: -4, turn: 1, set: { w: 2 } });
  for (const [x, z] of [[15.9, -63.6], [12.3, -64.3], [16.4, -67.2], [9.2, -65]]) coins(x, z);
  // The bank's sacks, some not yet opened.
  for (const [x, z, s] of [[15, -67.2, 0.6], [15.8, -67, 0.5], [15.4, -67.3, 0.5]] as const) { P.sack(U, x, x === 15.4 ? 0.5 : 0, z, SACK, s); U.d(x, (x === 15.4 ? 0.5 : 0) + s * 0.3, z + s * 0.4, 0.2, 0.2, 0.1, BRASS); }
  // Home comforts: the fire, the coffee, a chair that rocks, socks on a line, a shelf of dime novels, and his own poster on the wall.
  put('campfire', 18.2, -62.2, { abs: -4 }); put('bedroll', 20.2, -61.6, { abs: -4, turn: 1 }); put('rocking-chair', 16.6, -61.4, { abs: -4, turn: 3 });
  put('wanted-poster', 16.2, -67.95, { abs: -2.6 }); put('wanted-poster', 17, -67.95, { abs: -2.7 });
  put('bunting', 6.7, -63.2, { abs: -1.7, turn: 1, set: { l: 3.4, look: 'washing' } });
  U.d(7.2, 1.3, -67.6, 1.6, 0.1, 0.4, BOARD); for (let i = 0; i < 5; i++) U.d(6.7 + i * 0.22, 1.4, -67.6, 0.16, 0.34, 0.26, [RED, TEAL, '#f2c14a', '#7fb069', '#a4d4ee'][i]);
  // Days, kept on the wall by the bed in fives.
  for (let g = 0; g < 3; g++) for (let i = 0; i < (g < 2 ? 4 : 2); i++) U.d(21.9, 1.3, -61 + g * 0.8 + i * 0.14, 0.1, 0.36, 0.1, WHITE);
  for (let g = 0; g < 2; g++) U.d(21.9, 1.44, -60.8 + g * 0.8, 0.1, 0.1, 0.6, WHITE);
  P.mug(U, 17.4, 0, -61.5); P.plate(U, 17.3, 0, -62.6, '#b5693f'); P.boots(U, 20.9, 0, -63);
  lamp(11, 2.3, -64, 6); lamp(18, 2.3, -63.6, 5);
  // The glow you see through the water, and the paddle by the canoe.
  lamp(14, 2.2, -59.2, 7);
  U.d(13.2, 0, -61.2, 0.1, 0.1, 1.7, BOARD); U.d(13.2, 0, -62.2, 0.24, 0.1, 0.5, BOARD);
}

export default function underground() { dig(); oldLode(); motherlode(); hoard(); }
