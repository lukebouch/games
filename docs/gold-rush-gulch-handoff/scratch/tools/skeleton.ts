// Writes /tmp/gold-rush-gulch/skeleton.json: the structure of Gold Rush Gulch from pieces the repo already has.
//   node /tmp/gold-rush-gulch/tools/skeleton.ts            then    node /tmp/gold-rush-gulch/tools/judge.ts
// Everything structural is put down twice: once on the west (red) bank, and again turned half way round about the middle
// of the map (x, z -> -x, -z, two more quarter turns). `both` does that, so the two sides cannot drift apart.
// Heights that hang over dug ground are given as absolute heights here and turned into the level's `y` (which is measured
// from the ground under the piece's middle) by building the land first and asking it.
import { writeFileSync } from 'node:fs';
const REPO = process.env.REPO ?? '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64';
const P = `${REPO}/games/paintball`;
const { buildLevel } = await import(`${P}/level.ts`);
const { pieceOf } = await import(`${P}/pieces/index.ts`);

type Placed = { piece: string; x: number; z: number; y?: number; turn?: number; set?: Record<string, unknown> };
type Opt = { y?: number; abs?: number; turn?: number; set?: Record<string, unknown> };
/** `abs` is a height above the map's zero, worked out into `y` at the end. */
const list: (Placed & { abs?: number })[] = [];
/** Everyone-for-themselves spawns on the west bank (each has its twin): found by tools/ffa.ts so that no two see each other. */
const FFA: [number, number][] = JSON.parse(process.env.FFA ?? '[[-62,-30],[-90,66],[-18,36],[-24,-66],[-82,24],[-28,-6],[-86,-62],[-52,42],[-12,-36],[-84,-14],[-46,4],[-20,-50]]');
const put = (piece: string, x: number, z: number, o: Opt = {}) => { list.push({ piece, x, z, ...(o.y !== undefined ? { y: o.y } : {}), ...(o.abs !== undefined ? { abs: o.abs } : {}), ...(o.turn ? { turn: o.turn % 4 } : {}), ...(o.set ? { set: o.set } : {}) }); };
const other = (set?: Record<string, unknown>) => set && 'team' in set ? { ...set, team: set.team === 'red' ? 'blue' : 'red' } : set;
/** On the west bank, and its twin on the east. `east` changes the twin's fields (colours, mostly) or its piece. */
const both = (piece: string, x: number, z: number, o: Opt = {}, east: { piece?: string; set?: Record<string, unknown>; turn?: number } = {}) => {
  put(piece, x, z, o);
  const set = { ...other(o.set), ...east.set };
  put(east.piece ?? piece, -x || 0, -z || 0, { ...o, turn: east.turn ?? ((o.turn ?? 0) + 2) % 4, set: Object.keys(set).length ? set : undefined });
};

// ---- Colours (section 6 of DESIGN.md)
const ROCK = '#c9683c', FLOOR = '#d99a62', SAND = '#e6b877', DUST = '#e2a86a', STREET = '#dcae78', BOARD = '#b98352';
const MINT = '#a8e0c4', BUTTER = '#f6dc8a', SALMON = '#f4a58c', SKYBLUE = '#a4d4ee', WHITE = '#f7f1e3', BARN = '#c8402f', CANVAS = '#efe3c2', LILAC = '#cbb6e6', PEACH = '#f7c59f';

// ---- Landforms: two knolls, Boot Hill (south-west) and the Motherlode's (north-east)
both('hill', -40, 40, { set: { w: 22, d: 18, h: 2, top: 0.45 } });

// ---- The gulch: five straight-sided pits 4 m deep in an S through the middle, then pools at both ends, then the creek along the floor.
// Listed in this order on purpose: each is dug from the ground under its own middle as it is by then.
const pit = (w: number, d: number) => ({ set: { w, d, depth: 4, stepped: false, c: FLOOR } });
both('pit', 14, -48, pit(26, 20));   // G1 north head (plunge pool); twin G5 south foot (mill pond)
both('pit', 6, -24, pit(18, 28));    // G2; twin G4
put('pit', 0, 0, pit(20, 20));       // G3 under the trestle
both('pond', 14, -51, { set: { w: 14, d: 10, bank: SAND } });
// Course in the creek's own frame (it runs west to east; turned once it runs north to south): [z, -x] of each point on the map.
put('creek', 0, 0, { turn: 1, set: { w: 6, bank: SAND, course: [[-56, -14], [-40, -12], [-26, -6], [-12, -2], [0, 0], [12, 2], [26, 6], [40, 12], [56, 14]] } });
// Streets: colour only.
put('road-or-plaza', -37, 0, { set: { w: 54, d: 10, c: STREET } }); put('road-or-plaza', 37, 0, { set: { w: 54, d: 10, c: STREET } });
both('road-or-plaza', -78, 0, { set: { w: 28, d: 30, c: DUST } });

// ---- Underground, all with its floor at -4, level with the gulch floor, so every tunnel that meets the gulch walks straight out onto it.
// Nothing passes under the gulch (nothing can be dug under what is dug): the two banks' networks meet only on the gulch floor.
const dug = (set: Record<string, unknown>) => ({ abs: 0, set: { depth: 4, floor: FLOOR, lining: '#a8603c', ...set } });
// The dig (west) / the store drift (east): 2 m wide, from under the bank, under Main Street, under the jail, to the old workings.
both('tunnel', -36, 8, { turn: 1, ...dug({ l: 44, w: 2, beams: false, lamps: true }) }, { set: { beams: true } });
// The Old Lode gallery under Boot Hill (west) / the Motherlode gallery (east): 4 m wide.
both('tunnel', -36, 48, { turn: 1, ...dug({ l: 36, w: 4 }) });
// The adit: level out onto the gulch floor at the mill pond (west) / the plunge pool (east).
both('tunnel', -31, 44, dug({ l: 8, w: 4 }));
// The drift to the end cavern: boarded up on the east (the boards go in the cavern, never on a tunnel's centre line).
both('tunnel', -28, 64, dug({ l: 12, w: 2 }));
// The wheel pit under the stamp mill (west) / the hoard cavern behind the waterfall (east).
both('room', -14, 64, dug({ w: 16, d: 8 }));
// Its mouth onto the gulch: the mill's tail race arch (west) / the back door behind the falls (east).
both('tunnel', -14, 59, { turn: 1, ...dug({ l: 2, w: 4, beams: false, lamps: false }) });
// Ways down. Vault hole and cell hole (west) / strongroom hatch and root cellar hatch (east).
both('ladder-shaft', -36, -13, { set: { depth: 4 } });
// Turned half round, so that in both buildings' own frames (the jail faces north) the hole is at (0, -1) with its ladder on the west.
both('ladder-shaft', -36, 13, { turn: 2, set: { depth: 4 } });
// The open grave on Boot Hill (west) / the headframe and lift ladder on the mine knoll (east). 2 m of knoll and 4 of dig.
// Not turned: the grave's ladder is on its west and the lift's on its east, which is the same thing turned half round.
both('ladder-shaft', -37, 38, { set: { depth: 6 } }, { piece: 'mine-lift-shaft', turn: 0 });

// ---- Crossings
// The trestle that carries Main Street: 20 x 10 m deck flush with the banks. Stand-in for Package B's "Trestle bridge".
put('block', 0, 0, { abs: -0.4, set: { w: 20, h: 0.4, d: 10, c: BOARD } });
for (const s of [-1, 1]) put('block', 0, s * 4.9, { abs: 0, set: { w: 20, h: 1, d: 0.2, c: '#7a5232', standable: false } });
// The town clock in the middle of it: the hill is the deck round it.
put('block', 0, 0, { abs: 0, set: { w: 1, h: 5, d: 1, c: WHITE, standable: false } });
put('hill-zone', 0, 0, { abs: 0, set: { w: 8, d: 8 } });
// Rope bridge north (and its twin south), bank to bank at street height.
both('rope-bridge', 6, -28, { abs: 0, set: { l: 18, w: 1.6, sag: 0.5 } });
// Timber stairs from each rim down to the gulch floor, standing on it (-4) with their top step against the rim; they climb west on this bank.
// Their height is given outright: a point on the rim line belongs to the pit on one bank and to the rim on the other.
const down = { abs: -4, turn: 3, set: { h: 4, w: 2, c: BOARD } };
both('stairs', -10, 8, down); both('stairs', -10, -8, down);
both('stairs', -3, -32, down); both('stairs', -15, 20, down); both('stairs', 1, -48, down);
// Stepping stones over the creek on the low lane, by each rope bridge and under the trestle.
for (const [x, z] of [[-2.2, 3], [0.2, 3.4], [2.4, 3]] as const) put('stepping-block', x, z, { abs: -5.3, set: { w: 1.6, h: 1.1, c: '#b98a6a' } }), put('stepping-block', -x, -z, { abs: -5.3, set: { w: 1.6, h: 1.1, c: '#b98a6a' } });

// ---- The high lane: a mesa walk 5 m up along the north fence from red's side, over the top of the falls, down into blue's mine yard.
// Its twin runs along the south fence from blue's side, over the stamp mill, down by Boot Hill. All stand-ins for Package B rock.
const mesa = (w: number, d: number, h = 5) => ({ set: { w, d, h, straight: 'nesw' } });
both('butte', -50, -58, mesa(24, 12));                       // M1
both('butte', -22, -58, mesa(24, 12));                       // M2
both('butte', 14, -64, mesa(24, 10));                        // the falls rock (east twin: the mill rock)
both('bridge', -36, -58, { abs: 5, set: { l: 4.4, w: 2.4 } });
both('bridge', -4, -62, { abs: 5, set: { l: 12.4, w: 2.4 } });
both('stairs', -62, -58, { turn: 1, set: { h: 5, w: 2.4, c: ROCK } });   // up from red's ranch (climbs east)
both('stairs', 26, -64, { turn: 3, set: { h: 5, w: 2.4, c: ROCK } });    // down into blue's mine yard (climbs west)
both('ladder', -22, -52, { set: { h: 5 } });                              // half way along, from the scrub
// Lookout rocks by the rope bridges.
both('climbable-butte', -12, -44, { turn: 1, set: { w: 7, d: 6, h: 4, way: 'stairs' } });

// Rock outcrops that break the outer lanes into pockets (and hide the everyone-for-themselves spawns from each other).
// Stand-ins for Package B's "Rock outcrop": solid, not for standing on (a plain `butte` has a top to stand on and no way up, which the judge refuses).
const crop = (w: number, d: number, h: number) => ({ set: { w, d, h, c: ROCK, standable: false } });
both('block', -70, -42, crop(9, 7, 4)); both('block', -48, -34, crop(10, 6, 3)); both('block', -30, -28, crop(6, 8, 3));
both('block', -64, 30, crop(8, 6, 3)); both('block', -56, 60, crop(10, 7, 4)); both('block', -76, 52, crop(7, 9, 3)); both('block', -22, 30, crop(5, 6, 3));

// ---- Homes
both('spawn-base', -86, 0, { turn: 3, set: { team: 'red' } });
both('flag-stand', -76, 17, { set: { team: 'red' } });
// Red barn with a hayloft (west) / the prospectors' mess tent (east). Stand-in for Package A's "Barn".
both('tall-house', -80, -26, { set: { w: 10, d: 12, storeys: 2, roof: 'gable', finish: 'barn', walls: BARN, top: '#8a3a2c' } }, { set: { finish: 'plain', walls: CANVAS, top: '#d9c79a' } });
// Windmill pump (west) / claim lookout (east).
both('lookout-tower', -84, 28, { set: { h: 5, roof: BARN } }, { set: { roof: '#d9c79a' } });

// ---- Main Street. Lots are 10 m deep behind a 2 m boardwalk: fronts at z = -7 (north side) and z = 7 (south side).
// The church closes the west end (east twin: the stage depot), with its bell tower (water tower) standing in the street's line.
both('cottage', -67, 0, { turn: 3, set: { w: 10, d: 12, walls: WHITE, top: '#6f8fb0' } }, { set: { walls: PEACH, top: '#8a5a36' } });
both('lookout-tower', -58.5, 0, { turn: 3, set: { h: 7, roof: '#6f8fb0' } }, { set: { roof: '#8a5a36' } });
// North side, west to east: barber, BANK, SALOON. (East twins, south side, east to west: gazette, ASSAY OFFICE, HOTEL.)
both('flat-roof-house', -50, -11, { set: { w: 10, d: 8, walls: SKYBLUE, gaps: [['e', 0, 2]] } }, { set: { walls: LILAC } });
both('flat-roof-house', -36, -12, { set: { w: 12, d: 10, walls: BUTTER, stair: 'e', gaps: [['w', 0, 2]], s: [[0, 1.7, 0, 2.3], [-3.5, 1.5, 1.1, 2.2], [3.5, 1.5, 1.1, 2.2]], n: [], e: [], west: [[2, 1.5, 1.1, 2.2]] } }, { set: { walls: MINT } });
both('plank', -43.5, -12, { abs: 3, set: { l: 3.4, w: 1.6 } });
both('tall-house', -20.5, -12.5, { set: { w: 13, d: 11, storeys: 2, roof: 'flat', walls: SALMON, s: [[0, 2.4, 0, 2.3], [-4, 1.5, 1.1, 2.2], [4, 1.5, 1.1, 2.2]], upS: [[0, 1.7, 0, 2.3], [-4, 1.5, 1.1, 2.2], [4, 1.5, 1.1, 2.2]], e: [[0, 1.7, 0, 2.3]], n: [[-3, 1.5, 1.1, 2.2], [3, 1.5, 1.1, 2.2]], west: [] } }, { set: { walls: SKYBLUE } });
both('balcony', -20.5, -6.1, { set: { w: 8, h: 3 } });
// South side, west to east: livery, SHERIFF AND JAIL, doc. (East twins, north side: smithy, GENERAL STORE, telegraph.)
both('cottage', -50, 11, { turn: 2, set: { w: 10, d: 8, walls: PEACH } }, { set: { walls: BUTTER } });
both('flat-roof-house', -36, 12, { turn: 2, set: { w: 12, d: 10, walls: MINT, stair: 'e', s: [[0, 1.7, 0, 2.3], [3.5, 1.5, 1.1, 2.2]], n: [], e: [], west: [[-2, 1.5, 1.1, 2.2]] } }, { set: { walls: SALMON } });
both('flat-roof-house', -20.5, 11.5, { turn: 2, set: { w: 11, d: 9, walls: LILAC } }, { set: { walls: WHITE } });

// ---- Lanterns (night games need 30 hanging in the open) and everyone-for-themselves spawns (16 at least, all outdoors)
for (const x of [-57, -44, -28.5, -13]) for (const z of [-5.6, 5.6]) both('lantern-post', x, z);
for (const [x, z] of [[-80, 9], [-72, -14], [-60, -30], [-30, -40], [-6, -36], [-48, 30], [-27, 23], [-60, 50], [-70, 34]] as const) both('lantern-post', x, z);
for (const [x, z] of FFA) both('free-for-all-spawn', x, z);

// ---- Work the absolute heights out into `y`, each from the ground under its own middle once the land and all that digs into it is there.
const head = {
  name: 'Gold Rush Gulch', w: 192, d: 144,
  ground: [DUST, '#dcb072'], soil: '#c0633a', lining: '#a8603c',
  robots: { few: 4, normal: 8, lots: 16 },
  palette: { sky: '#58b7d8', fog: '#ffd9b0', sun: '#ffd49a', hemiSky: '#bfe3f2', hemiGround: '#e8a070', azimuth: 232, elevation: 25, deep: '#0c9fb0', shallow: '#52e3d2' },
  surroundings: {
    base: 'canyon', seed: 31, water: -6, grass: ['#e0b070', '#d9a866', '#e6b877', '#cf9a5a'], shore: '#e6c58a', rock: ROCK, rock2: '#b5693f', wild: 'cactus', thick: 0.3,
    fence: { post: 1.6, thick: 0.14, rails: [0.5, 1.1], c: '#8a5a36', wood: '#7a5232' },
    models: {
      // A Monument Valley spire, 46 m tall at scale 1.
      spire: { pad: 14, blocks: [[0, -4, 0, 22, 10, 18, '#c8744a'], [0, 6, 0, 18, 8, 15, '#d98c5a'], [0, 14, 0, 14, 10, 12, '#b4623f'], [0, 24, 0, 11, 9, 9, '#e6a36e'], [1, 33, 0, 8, 8, 7, '#cf8050'], [1, 41, 0, 6, 5, 5, '#a8583a']] },
      // A mitten butte: a slab with a thumb.
      mitten: { pad: 18, blocks: [[0, -4, 0, 30, 9, 20, '#c8744a'], [0, 5, 0, 26, 7, 17, '#d98c5a'], [-2, 12, 0, 20, 12, 14, '#b4623f'], [-2, 24, 0, 17, 10, 12, '#e6a36e'], [-3, 34, 0, 13, 6, 10, '#cf8050'], [13, 12, 1, 5, 20, 6, '#cf8050'], [13, 32, 1, 4, 5, 5, '#a8583a']] },
      // A prairie wind pump (it does not turn: the one on the ranch does).
      pump: { pad: 4, blocks: [[-1.4, -2, -1.4, 0.4, 14, 0.4, '#7a5436'], [1.4, -2, -1.4, 0.4, 14, 0.4, '#7a5436'], [-1.4, -2, 1.4, 0.4, 14, 0.4, '#7a5436'], [1.4, -2, 1.4, 0.4, 14, 0.4, '#7a5436'], [0, 6, 0, 3.4, 0.3, 3.4, '#8a5f3c'], [0, 12, 0, 3.2, 0.4, 3.2, '#8a5f3c'], [0, 12.4, 0, 0.4, 3, 0.4, '#6b4a2f'], [0, 13, 1.2, 5, 5, 0.3, '#d9dde4'], [0, 14.6, -2.4, 0.3, 1.6, 3.4, '#c8402f'], [4, -1, 0, 3.6, 1.6, 2.4, '#8a5f3c']] },
      // A covered wagon on the trail.
      wagon: { blocks: [[0, 0.8, 0, 4.2, 1.2, 2, '#8a5f3c'], [0, 2, 0, 3.8, 1.9, 2.2, '#f2e8d0'], [-1.3, 0, 1.1, 1.2, 1.2, 0.3, '#6b4a2f'], [1.3, 0, 1.1, 1.2, 1.2, 0.3, '#6b4a2f'], [-1.3, 0, -1.1, 1.2, 1.2, 0.3, '#6b4a2f'], [1.3, 0, -1.1, 1.2, 1.2, 0.3, '#6b4a2f'], [3.4, 0.9, 0, 3, 0.2, 0.2, '#6b4a2f']] },
    },
    features: [
      // North, front-lit by the low sun: the long railway trestle between two mesas, with the railway's water stop.
      { kind: 'mesa', x: -150, z: -215, w: 130, d: 80, h: 34 }, { kind: 'mesa', x: 165, z: -215, w: 130, d: 80, h: 38 },
      { kind: 'viaduct', x: 8, z: -205, l: 190, h: 18 },
      { kind: 'water-tower', x: -98, z: -168 },
      { kind: 'landmark', model: 'spire', x: 40, z: -300, scale: 1.3 }, { kind: 'landmark', model: 'mitten', x: -40, z: -330, scale: 1.5 },
      // North-east, over the Motherlode: the rock arch, and another mine up the hill.
      { kind: 'arch', x: 175, z: -110, k: 1.5, turn: 1 }, { kind: 'headframe', x: 150, z: -165 },
      // East, behind the camp: spires and the wagon trail out.
      { kind: 'road', w: 5, c: '#dcb98a', course: [[97, 0], [150, -10], [215, 14], [300, 0], [420, 30]] },
      { kind: 'landmark', model: 'wagon', x: 150, z: -4 },
      { kind: 'landmark', model: 'spire', x: 250, z: 60 }, { kind: 'landmark', model: 'mitten', x: 290, z: -90, scale: 1.2, turn: 1 }, { kind: 'mesa', x: 330, z: 130, w: 150, d: 110, h: 44 },
      // South: the next town over, low mesas.
      { kind: 'village', x: -30, z: 185, r: 24, houses: 7, style: 'frontier', church: false },
      { kind: 'mesa', x: 110, z: 250, w: 160, d: 90, h: 30 }, { kind: 'landmark', model: 'spire', x: -130, z: 230, scale: 1.1 },
      // West, behind the ranch, where the sun goes down: silhouettes, the trail in, a wind pump.
      { kind: 'road', w: 5, c: '#dcb98a', course: [[-97, 0], [-150, 12], [-220, -16], [-310, -6], [-430, -40]] },
      { kind: 'landmark', model: 'pump', x: -140, z: 60 }, { kind: 'crops', x: -165, z: 75, w: 40, d: 30, crop: 'wheat' },
      { kind: 'landmark', model: 'mitten', x: -260, z: 70, scale: 1.4 }, { kind: 'landmark', model: 'spire', x: -240, z: -110, scale: 1.5 }, { kind: 'mesa', x: -340, z: -40, w: 120, d: 160, h: 48 },
      { kind: 'rocks', x: -125, z: -95, n: 7, k: 1.6, c: '#c8744a' }, { kind: 'rocks', x: 130, z: 95, n: 7, k: 1.6, c: '#c8744a' }, { kind: 'rocks', x: 60, z: -140, n: 5, k: 2, c: '#b4623f' },
    ] as unknown[],
  },
};
const terrain = buildLevel({ ...head, surroundings: undefined, pieces: [...list.filter(p => pieceOf(p.piece).phase < 2).map(({ abs: _, ...p }) => p), { piece: 'hill-zone', x: 0, z: 0 }] } as never);
const surface = (x: number, z: number) => { const i = Math.floor(x + head.w / 2), k = Math.floor(z + head.d / 2); return terrain.terrain.h[k * head.w + i]; };
const pieces: Placed[] = list.map(({ abs, ...p }) => {
  if (abs === undefined) return p;
  const y = Math.round((abs - surface(p.x, p.z)) * 1e6) / 1e6, { piece, x, z, ...rest } = p;
  return { piece, x, z, y, ...rest };
});
const lines = pieces.map(p => '    ' + JSON.stringify(p));
const { surroundings, ...top } = head;
const json = `{\n${Object.entries(top).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n')}\n  "surroundings": ${JSON.stringify(surroundings)},\n  "pieces": [\n${lines.join(',\n')}\n  ]\n}\n`;
JSON.parse(json);
writeFileSync(process.argv[2] ?? '/tmp/gold-rush-gulch/skeleton.json', json);
console.log(`${pieces.length} pieces written`);
