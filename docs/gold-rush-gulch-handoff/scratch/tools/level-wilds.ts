// Outside the town and the homes: the gulch and its walls, Boot Hill and the mill, the Motherlode's yard and the falls, the scrub, and the far country.
import { both, put, frame, twin, block, type Frame, ROCK, BOARD, TIMBER, DARK, INK, WHITE, BARN, CANVAS, IRON, TIN, BRASS, SACK, SAGE, FERN, TEAL, RED, DIRT, GOLD } from './lib.ts';
import { PITS, inPit } from './level-base.ts';
import { rect, path } from './paint.ts';
import * as P from './props.ts';

const W = frame(0, 0), G = frame(0, 0, 0, 0, true), HAY = '#e3b94a';
/** Everyone-for-themselves spawns on the west bank (each has its twin), from tools/ffa.ts: no two see each other. */
const FFA: [number, number][] = JSON.parse(process.env.FFA ?? '[[-60,-30],[-90,66],[-18,40],[-90,14],[-26,-66],[-12,-8],[-84,-62],[-62,40],[-46,2],[-24,-36],[-86,-16],[-48,62]]');
/** The middle of the creek at z. */
const COURSE = [[14, -56], [12, -40], [6, -26], [2, -12], [0, 0], [-2, 12], [-6, 26], [-12, 40], [-14, 56]];
export const creek = (z: number) => { for (let i = 1; i < COURSE.length; i++) if (z <= COURSE[i][1]) { const [ax, az] = COURSE[i - 1], [bx, bz] = COURSE[i]; return ax + (bx - ax) * (z - az) / (bz - az); } return -14; };

function gulch() {
  // Strata on every wall of the pits but the two end walls (the falls heads dress those) and the adits' mouths.
  const skip = (ax: string, v: number, u: number) => (ax === 'x' && Math.abs(v) === 58) || (ax === 'z' && Math.abs(v) === 27 && Math.abs(Math.abs(u + 0.5) - 44) < 2);
  let walls = 0;
  const run = (ax: 'x' | 'z', v: number, a: number, b: number, turn: number) => {
    for (let n = Math.ceil((b - a) / 14), i = 0; i < n; i++) {
      const p = Math.round(a + (b - a) * i / n), q = Math.round(a + (b - a) * (i + 1) / n), m = (p + q) / 2;
      put('gulch-wall', ax === 'x' ? m : v, ax === 'x' ? v : m, { abs: -4, turn, set: { l: q - p, h: 4, seed: ++walls * 7 % 100 } });
    }
  };
  for (let v = -60; v <= 60; v++) for (const [ax, turnA, turnB] of [['x', 0, 2], ['z', 3, 1]] as const) for (const side of [0, 1]) {
    let start: number | null = null;
    for (let u = -30; u <= 62; u++) {
      const here = ax === 'x' ? [inPit(u, v), inPit(u, v - 1)] : [inPit(v, u), inPit(v - 1, u)];
      const wall = (side ? here[1] && !here[0] : here[0] && !here[1]) && !skip(ax, v, u);
      if (wall && start === null) start = u;
      if (!wall && start !== null) { run(ax, v, start, u, side ? turnB : turnA); start = null; }
    }
  }
  // The flume, from the falls' trough down the west walls to the mill's launder.
  for (const [ax, v, a, b] of [['z', 1, -58, -37.15], ['x', -38, -3, 1.85], ['z', -3, -38, -9.15], ['x', -10, -10, -2.15], ['z', -10, -10, 10.85], ['x', 10, -15, -9.15], ['z', -15, 10, 38.85], ['x', 38, -27, -14.15], ['z', -27, 38, 58]] as const)
    put('flume', ax === 'x' ? (a + b) / 2 : v, ax === 'x' ? v : (a + b) / 2, { abs: -1.5, turn: ax === 'x' ? 0 : 3, set: { l: Math.round((b - a) * 100) / 100 } });

  // Cottonwoods: three on each rim and two down by the water on each bank. Leaves by day, fireflies by night.
  for (const [x, z, k] of [[-6.5, -41, 1.3], [-14, -23.4, 1.2], [-18.6, 25.4, 1.4]]) both('cottonwood', x, z, { set: { k } });
  for (const [x, z, k] of [[-11.6, 24.4, 1.4], [-22, 40.4, 1.5]]) both('cottonwood', x, z, { abs: -4, set: { k } });
  // Sluices at the water's edge on both banks, and a rock or two in the stream.
  both('sluice-box', -8.4, 22, { abs: -4, turn: 1 }); both('sluice-box', -8.6, 43, { abs: -4, turn: 1 });
  both('boulder', -11.5, 15.5, { abs: -4, set: { n: 0.7 } }); both('boulder', 0.5, 34.5, { abs: -4, set: { n: 0.8 } }); both('boulder', -22.5, 49, { abs: -4, set: { n: 0.9 } });

  // Reeds where the creek bends, standing in the shallows.
  for (const [z, side, n] of [[-36, 1, 4], [-30, -1, 3], [-20, 1, 5], [-15, -1, 3], [-7.5, 1, 2], [7, -1, 3], [15, 1, 4], [21, -1, 4], [31, 1, 5], [36, -1, 3], [-44, -1, 3], [44, 1, 3]] as const) for (let i = 0; i < n; i++) {
    const x = creek(z + i * 0.7) + side * (2.5 + i % 2 * 0.3), h = 0.9 + (i * 7 % 3) * 0.25;
    G.d(x, 0.2, z + i * 0.7, 0.12, h, 0.12, i % 2 ? '#7fb069' : '#5fa06a'); if (i % 2 === 0) G.d(x, 0.2 + h, z + i * 0.7, 0.16, 0.3, 0.16, '#8a5a36');
  }
  // The trail up the creek: what fell out of the sacks. On the stepping stones under the trestle, and at each bend.
  for (const [x, z, y] of [[0.2, 3.4, -4.2], [-10.2, 33.2, -4], [-4.6, 17.6, -4], [5.6, -15.5, -4], [9.6, -32, -4], [13.4, -57.2, -4], [-24.6, 44.6, -4]]) put('gold-pile', x, z, { abs: y, set: { n: 0.5 } });
  // Wet boot prints out of the Old Lode's adit to the water's edge, and then none.
  for (let i = 0; i < 7; i++) W.d(-26.4 + i * 0.75, -4, 44.2 + (i % 2 ? 0.2 : -0.2) + i * 0.12, 0.34, 0.1, 0.16, '#a8743f');

  // East bank, at the sluice: a prospector's morning. His pan with colour in it, his pick, his boots on a rock and his dinner.
  const E = frame(9.8, -20.6, 0, -4);
  P.pan(E, 0, 0, 0); E.p('gold-pile', 0, 0, { abs: 0.14, set: { n: 0.5 } }); P.stool(E, -0.9, 0.4); P.pick(E, 1.4, 0, -1.3); P.boots(E, 0.9, 0, 1.1); P.bucket(E, -0.4, 0, 1.2, TIMBER, '#bd7447');
  E.d(2.2, 0, 0.6, 0.12, 0.9, 0.12, BOARD); E.d(2.2, 0.6, 0.6, 0.5, 0.3, 0.1, WHITE); P.plate(E, -1.7, 0, -0.5); P.mug(E, -1.4, 0, -0.7);
  // West bank, at the sluice: somebody was fishing. The rod propped on a forked stick, the float still out, two fish in the creel.
  const F = frame(-8.6, 25.2, 0, -4);
  F.d(0.4, 0, 0, 0.1, 0.6, 0.1, TIMBER); F.d(1.4, 0.6, 0, 2.6, 0.1, 0.1, '#c9a66b'); F.d(2.7, -0.4, 0, 0.1, 1, 0.1, WHITE); F.d(2.7, -0.52, 0, 0.16, 0.16, 0.16, RED);
  F.d(-0.6, 0, 0.6, 0.5, 0.36, 0.36, '#c9a66b'); F.d(-0.6, 0.36, 0.6, 0.4, 0.1, 0.14, '#8fb7c9'); P.stool(F, -0.5, -0.5); P.hat(F, -0.5, 0.55, -0.5, '#c9a66b', TEAL);
  // A canoe on the mill pond's bank, and a plank landing below the falls.
  both('canoe', -24.4, 51.4, { abs: -4, turn: 1, set: { c: TEAL } }, { set: { c: RED } });
}

function bootHill() {
  put('open-grave', -37, 38);
  // The tree's trunk stops paint, so the mine knoll has its like where the tree would be: a timber post with the sheave for the ore bucket, and two lanterns as the tree has.
  both('twisted-tree', -43.2, 41, { set: { h: 7, look: 'bleached' } }, block(1.35, 3.3, 1.35, TIMBER));
  const T = frame(43.2, -41, 0, 0, true);
  T.d(0, 3.3, 0, 3.6, 0.3, 0.3, DARK); T.d(0, 3.6, 0, 0.5, 0.5, 0.2, IRON);
  for (const i of [-1, 1]) { T.d(i * 1.7, 2.6, 0, 0.06, 0.7, 0.06, INK); T.p('lantern', i * 1.7, 0, { abs: 2.4 }); }
  T.d(0.9, 1.6, 0.2, 0.04, 1.7, 0.04, INK); P.bucket(T, 0.9, 1.25, 0.2, IRON, '#b5693f');
  put('vulture', -38.4, 39.5, { y: 2.72 }); put('vulture', -40, 40, { y: 13, set: { mode: 'circling', r: 9 } });
  // Wooden markers, each with what somebody left on it.
  P.marker(G, -42.8, 35.6, 'cross', 'hat'); P.marker(G, -40.9, 35.4, 'board', 'boots'); P.marker(G, -41.6, 42.3, 'post', 'flowers'); P.marker(G, -39.6, 42.1, 'cross');
  P.marker(G, -49.4, 33.6, 'board', 'bottle'); P.marker(G, -47.4, 46.4, 'cross', 'flowers');
  // The gate at the foot of the path (east: the mine yard's), and an old cart off the rails (east: carts at the headframe).
  both('corral-fence', -40.5, 30.2, { set: { l: 9, gate: true } });
  both('mine-cart', -45.6, 31.6, { turn: 1 });
  both('crate-stack', -31.4, 28.6);
  G.d(-46.6, 0, 31.2, 0.7, 0.34, 0.5, SAGE); G.d(-45, 1.4, 31.8, 0.5, 0.26, 0.5, SAGE);
  // The sexton's corner: spare boards, a barrow and a watering can.
  const S = frame(-33.6, 34.6, 0, 0, true);
  for (let i = 0; i < 3; i++) S.d(i * 0.2, 0, 0, 0.12, 1 + i * 0.1, 0.6, i % 2 ? WHITE : BOARD);
  S.d(1.3, 0.2, 0.2, 0.9, 0.34, 0.6, BOARD); S.d(1.9, 0.3, 0.2, 0.6, 0.1, 0.1, DARK); S.d(0.9, 0, 0.2, 0.2, 0.3, 0.16, DARK); S.d(1.3, 0.5, 0.2, 0.5, 0.14, 0.4, DIRT);
}

function mill() {
  // Ore for the stamps heaped at the foot of the rock (east: scree under the falls), and sacks of what came out.
  both('rubble-heap', -30.4, 57.6); both('rubble-heap', -31.6, 59); both('boulder', -22.4, 61.2, { set: { n: 0.6 } });
  const M = frame(-29, 61.4);
  P.sack(M, 0, 0, 0, SACK, 0.6); P.sack(M, 0.7, 0, 0.2, '#d9c79a', 0.6); P.sack(M, 0.3, 0.54, 0.1, SACK, 0.5); P.shovel(M, -0.8, 0, 0.2);
  // The battery's dinner pails on the rock, in a row, where the shift left them.
  for (let i = 0; i < 3; i++) { W.d(-19 + i * 0.5, 5, 60.2, 0.26, 0.26, 0.2, [TIN, '#3d6ea8', TIN][i]); W.d(-19 + i * 0.5, 5.26, 60.2, 0.1, 0.1, 0.24, INK); }
}

function mine() {
  put('winding-wheel', 37, -38);
  put('ore-tram', 49, -44, { set: { l: 18, h: 2.8 } });
  // Where the tram tips: a hopper on legs over a heap, and a barrow.
  const H = frame(58.6, -44, 0, 0, true);
  for (const i of [-1, 1]) for (const j of [-1, 1]) H.d(i * 0.8, 0, j * 0.8, 0.2, 2, 0.2, TIMBER);
  H.d(0, 2, 0, 2, 0.9, 2, BOARD); H.d(0, 1.5, 0, 1.2, 0.5, 1.2, DARK); H.d(0, 0, 0, 1.6, 0.5, 1.4, '#c97a4b'); H.d(0.2, 0.5, 0, 0.9, 0.3, 0.8, '#b5693f'); H.p('gold-pile', 0.9, 0.9, { abs: 0, set: { n: 0.5 } });
  // Pit props stacked for going down, the powder box well away from everything, dinner on a crate, lamps on a rail.
  const Y = frame(44.6, -27.6, 0, 0, true);
  for (let i = 0; i < 5; i++) Y.d(0, i > 2 ? 0.3 : 0, (i > 2 ? i - 3.5 : i - 1) * 0.34 + (i > 2 ? 0.34 : 0), 3.6, 0.3, 0.3, i % 2 ? '#a97048' : '#8c5a35');
  P.box(Y, 3, 0, 0.2, 0.7); P.plate(Y, 3, 0.7, 0.2, '#f0cf6a'); P.mug(Y, 3.2, 0.7, 0.4); P.hat(Y, 2.9, 0, 1, '#4a3628', BRASS);
  Y.d(-3.4, 0, -1.4, 0.7, 0.5, 0.5, RED); Y.d(-3.4, 0.5, -1.4, 0.74, 0.1, 0.54, INK);
  const R = frame(33.2, -40.6, 0, 0, true);
  for (const i of [-1, 1]) R.d(0, 0, i * 0.9, 0.12, 1.3, 0.12, TIMBER); R.d(0, 1.2, 0, 0.1, 0.1, 2, DARK);
  for (let i = 0; i < 3; i++) { R.d(0, 0.86, -0.5 + i * 0.5, 0.2, 0.3, 0.2, i === 1 ? '#ffd98a' : TIN); R.d(0, 1.14, -0.5 + i * 0.5, 0.1, 0.1, 0.1, INK); }
  P.pick(R, 0.3, 0, 0.7); P.shovel(R, 0.3, 0, -0.6);
}

function falls() {
  // A picnic on the west rim, under the cottonwood that looks at the falls: the blanket, the basket, the pie with one slice gone.
  put('rug', -3.6, -43.6, { turn: 1, set: { w: 2.4, d: 1.8, c: RED } });
  const C = frame(-3.6, -43.6);
  C.d(-0.6, 0.06, 0.5, 0.5, 0.3, 0.36, '#c9a66b'); C.d(-0.6, 0.36, 0.5, 0.1, 0.2, 0.36, '#c9a66b'); C.d(-0.5, 0.34, 0.5, 0.3, 0.1, 0.24, WHITE);
  C.d(0.3, 0.06, -0.2, 0.4, 0.12, 0.4, TIN); C.d(0.3, 0.1, -0.2, 0.3, 0.12, 0.3, '#e8a04c'); C.d(0.4, 0.14, -0.1, 0.14, 0.1, 0.14, TIN);
  P.bottle(C, -0.2, 0.06, -0.6, '#7fb069'); P.mug(C, 0.1, 0.06, 0.6, WHITE); P.mug(C, 0.5, 0.06, 0.5, WHITE); P.hat(C, 0.2, 0.06, -1, '#f2e8d0', '#f08ab0');
  // Ferns and wet rock along the head of the gulch.
  for (const [x, z] of [[0.2, -52.4], [-0.6, -47.6], [27.8, -50.6], [28.4, -44.2], [0, -56.6]]) { G.d(x, 0, z, 0.5, 0.5, 0.4, FERN); G.d(x + 0.2, 0.1, z + 0.1, 0.3, 0.6, 0.3, '#a6d977'); }
  put('vulture', 50, 58, { abs: 6.4 });
}

/** The gulch by night: lanterns hung under the trestle, posts along the floor, and a glow at the foot of the falls and the mill race. */
function gulchLights() {
  for (const [x, z] of [[-4.4, -3], [4.4, 3], [-4.4, 3], [4.4, -3]]) put('hanging-lantern', x, z, { abs: -0.8, set: { drop: 1 } });
  for (const [x, z] of [[-13.6, 13.4], [1.6, 35], [-24.6, 50.4], [-3.4, 46.6], [-8.6, -6.4]] as const) both('lantern-post', x, z, { abs: -4 });
  put('camp-light', 14, -56.4, { abs: -2.8 }); put('camp-light', -14, 56.4, { abs: -2.8 }); put('camp-light', 8.4, -50, { abs: -3 }); put('camp-light', -8.4, 50, { abs: -3 });
}

/** Scrub in drifts: sage and cactus are solid and twinned; dry grass is not, and lies wherever it likes. */
function scrub() {
  const sage: [number, number, number][] = [
    [-55, -44.4, 1.2], [-53.2, -45.8, 0.8], [-72.4, -48.6, 1], [-75.4, -36, 1.3], [-45.4, -49, 1], [-43.6, -50.2, 0.7], [-33.6, -44.4, 1.4], [-36.4, -33.4, 0.9], [-52.6, -29, 1], [-26.6, -34.6, 1.1],
    [-90.4, -40, 1.2], [-88.6, -41.6, 0.8], [-92, -56.4, 1.5], [-78.4, -62, 1], [-17, -40.6, 1], [-34.6, -23.4, 0.8], [-66, -66, 1.1], [-8.4, -66.4, 0.9],
    [-58.4, 24.6, 1], [-70.4, 44.4, 1.2], [-68.6, 46, 0.8], [-90.4, 44, 1.4], [-88, 58.6, 1], [-62.4, 66, 1.2], [-46.4, 56.6, 1], [-48, 64.4, 0.8], [-24.4, 53.6, 1.2], [-52.4, 20.6, 1], [-33.4, 23.4, 0.9], [-80.4, 40.6, 0.9], [-92.6, 26, 1],
  ];
  for (const [x, z, k] of sage) both('sagebrush', x, z, { set: { k } });
  for (const [x, z] of [[-66.4, -50.6], [-40.4, -38.6], [-92.4, -30.4], [-60.6, 44.4], [-90.4, 51], [-50.6, 52.6], [-27.4, 56.4], [-84.6, -50], [-29.6, -60 + 9.4], [-73.4, 62]]) both('cactus', x, z);
  // Rim rocks, to duck behind on the way to a crossing.
  both('boulder', -6.4, -14.4, { set: { n: 0.8 } }); both('boulder', -18.4, 33.6, { set: { n: 1 } }); both('boulder', -7.6, -25.4, { set: { n: 0.6 } }); both('boulder', -2.6, -51.6, { set: { n: 0.9 } });
  const grass: [number, number, number?][] = [
    [-57, -42], [-51, -47, 1], [-69, -37.6], [-76, -44, 1], [-47, -30], [-41, -36, 1], [-29, -33], [-31, -46], [-37, -50.6, 1], [-88, -36], [-92, -47, 1], [-82, -58], [-71, -64], [-60, -66, 1], [-15, -50], [-19, -36, 1], [-25, -41], [-9, -57, 1], [-64, -22],
    [-56, 27], [-66, 35], [-73, 47, 1], [-85, 46], [-91, 60, 1], [-78, 66], [-60, 62], [-52, 57, 1], [-44, 62], [-28, 50, 1], [-23, 36], [-50, 24, 1], [-36, 26], [-58, 40], [-82, 36, 1], [-93, 34],
    [57, 42, 1], [51, 47], [69, 38], [76, 45, 1], [47, 30, 1], [41, 36], [29, 34, 1], [31, 46], [88, 37, 1], [92, 47], [82, 58, 1], [71, 64, 1], [60, 66], [15, 50, 1], [19, 37], [25, 41, 1], [64, 23],
    [56, -27, 1], [66, -35], [73, -47], [85, -46, 1], [91, -60], [78, -66, 1], [60, -62], [52, -57], [44, -62, 1], [23, -36, 1], [50, -24], [58, -40, 1], [82, -36], [93, -34, 1],
  ];
  grass.forEach(([x, z, t], i) => put('bunch-grass', x + 0.4, z + 0.3, { turn: t ? 1 : 0, set: { seed: i * 7 % 100 } }));
  // Tumbleweeds across the scrub at each end.
  put('tumbleweed', -60, -40, { turn: 1, set: { l: 28 } }); put('tumbleweed', 60, 40, { turn: 3, set: { l: 28 } });
  // Lanterns on posts out along the lanes.
  for (const [x, z] of [[-29, -41], [-7.6, -34.6], [-47, 29.4], [-26.4, 21.6], [-59, 49], [-69, 36.4], [-66.6, -55.4], [-34.6, 61.4], [-15, -52.4]] as const) both('lantern-post', x, z);
  // A place to shoot at tins, by the rocks north of town (east: south of it). Somebody was winning.
  both('archery-target', -41.4, -31.4, { turn: 1 });
  both('corral-fence', -41.6, -39.6, { turn: 1, set: { l: 5.2 } });
  for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const z = -41.6 + i * 1, tin = [RED, TEAL, '#f2c14a', '#7fb069', '#a4d4ee'][(i + (s < 0 ? 2 : 0)) % 5]; if (i !== (s > 0 ? 3 : 1)) W.d(s * -41.6, 1.04, s * z, 0.2, 0.26, 0.2, tin); else W.d(s * -42.3, 0, s * (z + 0.3), 0.26, 0.2, 0.2, tin); }
}

export default function wilds(s: { features: Record<string, unknown>[] }) {
  gulch(); gulchLights(); bootHill(); mill(); mine(); falls(); scrub();
  for (const [x, z] of FFA) both('free-for-all-spawn', x, z);
  // The far rocks stood between the trestle and the middle of the railway: move them aside, so the train's crossing is seen.
  const rocks = s.features.find(f => f.kind === 'rocks' && f.x === 60);
  if (rocks) Object.assign(rocks, { x: 128, z: -112 });
}
