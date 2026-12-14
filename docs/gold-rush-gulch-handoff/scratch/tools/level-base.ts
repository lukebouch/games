// The structure of Gold Rush Gulch: land, gulch, underground, crossings, the high lane, homes and Main Street. See DESIGN.md section 3.
import { both, put, ROCK, FLOOR, SAND, DUST, STREET, BOARD, MINT, BUTTER, SALMON, SKYBLUE, WHITE, BARN, CANVAS, LILAC, PEACH } from './lib.ts';

/** The five pits of the gulch, as x0, z0, x1, z1. */
export const PITS = [[1, -58, 27, -38], [-3, -38, 15, -10], [-10, -10, 10, 10], [-15, 10, 3, 38], [-27, 38, -1, 58]];
export const inPit = (x: number, z: number) => PITS.some(([a, b, c, d]) => x >= a && x < c && z >= b && z < d);

export default function base() {
  // ---- Landforms: two knolls, Boot Hill (south-west) and the Motherlode's (north-east)
  both('hill', -40, 40, { set: { w: 22, d: 18, h: 2, top: 0.45 } });

  // ---- The gulch: five straight-sided pits 4 m deep in an S through the middle, then pools at both ends, then the creek along the floor.
  const pit = (w: number, d: number) => ({ set: { w, d, depth: 4, stepped: false, c: FLOOR } });
  both('pit', 14, -48, pit(26, 20));
  both('pit', 6, -24, pit(18, 28));
  put('pit', 0, 0, pit(20, 20));
  both('pond', 14, -51, { set: { w: 14, d: 10, bank: SAND } });
  put('creek', 0, 0, { turn: 1, set: { w: 6, bank: SAND, course: [[-56, -14], [-40, -12], [-26, -6], [-12, -2], [0, 0], [12, 2], [26, 6], [40, 12], [56, 14]] } });

  // ---- Underground, all with its floor at -4, level with the gulch floor.
  const dug = (set: Record<string, unknown>) => ({ abs: 0, set: { depth: 4, floor: FLOOR, lining: '#a8603c', ...set } });
  // The dig is bare, the store's drift timbered; both are lit, and so are the Old Lode and the Motherlode, so no side's tunnels are darker by night.
  both('tunnel', -36, 8, { turn: 1, ...dug({ l: 44, w: 2, beams: false, lamps: true }) }, { set: { beams: true } });
  both('tunnel', -36, 48, { turn: 1, ...dug({ l: 36, w: 4, lamps: true }) });
  both('tunnel', -31, 44, dug({ l: 8, w: 4 }));
  both('tunnel', -28, 64, dug({ l: 12, w: 2 }));
  both('room', -14, 64, dug({ w: 16, d: 8 }));
  both('tunnel', -14, 59, { turn: 1, ...dug({ l: 2, w: 4, beams: false, lamps: false }) });
  both('ladder-shaft', -36, -13, { set: { depth: 4 } });
  both('ladder-shaft', -36, 13, { turn: 2, set: { depth: 4 } });
  both('ladder-shaft', -37, 38, { set: { depth: 6 } }, { piece: 'mine-lift-shaft', turn: 0 });

  // ---- Crossings
  put('trestle-bridge', 0, 0, { abs: 0, set: { clock: true } });
  put('hill-zone', 0, 0, { abs: 0, set: { w: 8, d: 8 } });
  both('rope-bridge', 6, -28, { abs: 0, set: { l: 18, w: 1.6, sag: 0.5 } });
  const down = { abs: -4, turn: 3, set: { h: 4, w: 2, c: BOARD } };
  both('stairs', -10, 8, down); both('stairs', -10, -8, down);
  both('stairs', -3, -32, down); both('stairs', -15, 20, down); both('stairs', 1, -48, down);
  for (const [x, z] of [[-2.2, 3], [0.2, 3.4], [2.4, 3]] as const) both('stepping-block', x, z, { abs: -5.3, set: { w: 1.6, h: 1.1, c: '#b98a6a' } });

  // ---- The high lane: mesas along the north fence from red's side, over the falls, down into blue's mine yard; and its twin in the south.
  const mesa = (seed: number, gaps: unknown[] = []) => ({ set: { w: 24, d: 12, h: 5, seed, ...(gaps.length ? { gaps } : {}) } });
  both('mesa', -50, -58, mesa(3));
  both('mesa', -22, -58, mesa(7, [['s', 0, 1.6]]));
  both('falls-head', 14, -64, { set: { look: 'falls' } }, { set: { look: 'mill' } });
  both('bridge', -36, -58, { abs: 5, set: { l: 4.4, w: 2.4 } });
  both('bridge', -4, -62, { abs: 5, set: { l: 12.4, w: 2.4 } });
  both('stairs', -62, -58, { turn: 1, set: { h: 5, w: 2.4, c: ROCK } });
  both('stairs', 26, -64, { turn: 3, set: { h: 5, w: 2.4, c: ROCK } });
  both('ladder', -22, -52, { set: { h: 5 } });
  both('climbable-butte', -12, -44, { turn: 1, set: { w: 7, d: 6, h: 4, way: 'stairs' } });
  const crop = (x: number, z: number, w: number, d: number, h: number) => both('rock-outcrop', x, z, { set: { w, d, h, seed: (Math.abs(x) * 3 + Math.abs(z)) % 10 } });
  crop(-70, -42, 9, 7, 4); crop(-48, -34, 10, 6, 3); crop(-30, -28, 6, 8, 3);
  crop(-64, 30, 8, 6, 3); crop(-56, 60, 10, 7, 4); crop(-76, 52, 7, 9, 3); crop(-22, 30, 5, 6, 3);

  // ---- Homes
  both('spawn-base', -86, 0, { turn: 3, set: { team: 'red' } });
  // The flags stand out in the open between home and Boot Hill (east: between camp and the mine yard), not back at the homes.
  both('flag-stand', -46, 23, { set: { team: 'red' } });
  both('tall-house', -80, -26, { set: { w: 10, d: 12, storeys: 2, roof: 'gable', finish: 'barn', walls: BARN, top: '#8a3a2c' } }, { set: { finish: 'plain', walls: CANVAS, top: '#d9c79a' } });
  both('windmill-pump', -84, 28, { set: { h: 5, look: 'windmill' } }, { set: { look: 'claim' } });

  // ---- Main Street. Lots are behind a 2 m boardwalk: fronts at z = -7 (north side) and z = 7 (south side).
  both('chapel', -67, 0, { turn: 3, set: { look: 'church', walls: WHITE, roof: '#6f8fb0' } }, { set: { look: 'depot', walls: PEACH, roof: '#8a5f3c' } });
  // North side, west to east: barber, BANK, SALOON. (East twins, south side, east to west: gazette, ASSAY OFFICE, HOTEL.)
  both('frontier-shop', -50, -11, { set: { w: 10, d: 8, walls: SKYBLUE, sign: 'BARBER', gaps: [['e', 0, 2]] } }, { set: { walls: WHITE, sign: 'GAZETTE' } });
  both('frontier-office', -36, -12, { set: { look: 'bank', walls: BUTTER, gaps: [['w', 0, 2]] } }, { set: { look: 'assay', walls: MINT } });
  both('plank', -43.5, -12, { abs: 3, set: { l: 3.4, w: 1.6 } });
  both('saloon', -20.5, -12.5, { set: { look: 'saloon', walls: SALMON } }, { set: { look: 'hotel', walls: SKYBLUE } });
  // South side, west to east: livery, SHERIFF AND JAIL, doc. (East twins, north side: smithy, GENERAL STORE, telegraph.)
  both('frontier-shop', -50, 11, { turn: 2, set: { w: 10, d: 8, walls: PEACH, sign: 'LIVERY', s: [[0, 3, 0, 2.5]], e: [[0, 1.7, 0, 2.3]] } }, { set: { walls: LILAC, sign: 'SMITHY' } });
  both('frontier-office', -36, 12, { turn: 2, set: { look: 'sheriff', walls: MINT } }, { set: { look: 'store', walls: SALMON } });
  both('frontier-shop', -20.5, 11.5, { turn: 2, set: { w: 11, d: 9, walls: LILAC, sign: 'DOC' } }, { set: { walls: BUTTER, sign: 'TELEGRAPH' } });

  // ---- The air
  put('ambience', 0, -60); put('meteor-shower', 0, -60);
}
