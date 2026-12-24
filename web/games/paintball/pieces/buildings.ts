import { BASE_DOOR, BASE_L, BASE_W, C, FLOOR, cut, door, win, type Kit, type Opening, type Rect, type Side } from '../kit.ts';
import { GOLD, GREEN, JADE, JADE_LIGHT, banner, duck } from './court.ts';
import { IRON, barrel, both, hatch, outsideStairs } from './parts.ts';
import { choice, colour, gaps, num, openings, piece, upstairs, yes } from './piece.ts';
import { LIME, alpineGate, alpineTurret, alpineWall } from './summit.ts';
import { FLOUR_WHEEL, flourTrim, regattaLodge } from './waterside.ts';

const SAND = '#f2d9a8', SKY = '#a9d2e8', PEACH = '#f0b8a0', MINT = '#cfe3b4';
type Of = { w?: number; d?: number; storeys?: number; roof?: 'gable' | 'flat' | 'none'; walls: string; top?: string; n?: Opening[]; e?: Opening[]; s?: Opening[]; west?: Opening[] };
/** Everything about a house. Those with other names are the same with other things to start from. */
const house = ({ w = 7, d = 6, storeys = 1, roof = 'gable', walls, top = C.red, n = [win()], e = [win()], s = [door()], west = [win()] }: Of) => ({
  w: num(w, 4, 16, 0.5), d: num(d, 4, 16, 0.5), storeys: num(storeys, 1, 4, 1), roof: choice<'gable' | 'flat' | 'none'>(roof, 'gable', 'flat', 'none'), walls: colour(walls), top: colour(top),
  n: openings(...n), e: openings(...e), s: openings(...s), west: openings(...west), upN: upstairs(), upE: upstairs(), upS: upstairs(), upWest: upstairs(),
  finish: choice('plain', 'plain', 'shutters', 'logs', 'barn'),
  stair: choice<Side | 'any'>('any', 'any', 'n', 'e', 's', 'w'), hatch: yes(), gaps: gaps(), deck: colour(C.wood), parapet: num(0.8, 0.5, 1.5), ceiling: yes(), lamp: yes(), crate: yes(false),
});
type House = { [K in keyof ReturnType<typeof house>]: ReturnType<typeof house>[K]['is'] };
function build(k: Kit, v: House) {
  const up: Partial<Record<Side, Opening[]>> = {};
  for (const [s, o] of [['n', v.upN], ['e', v.upE], ['s', v.upS], ['w', v.upWest]] as const) if (o) up[s] = o;
  const h = k.house(0, 0, v.w, v.d, { fl: v.storeys, r: v.roof, c: v.walls, rc: v.top, n: v.n, e: v.e, s: v.s, w: v.west, up, stair: v.stair === 'any' ? undefined : v.stair, noHatch: !v.hatch, gaps: v.gaps, deck: v.deck, parapet: v.parapet, inner: v.crate });
  facade(k, v, up);
  if (v.ceiling && v.roof === 'gable') k.deco(v.w - 0.8, 0.05, v.d - 0.8, C.cream, 0, h - 0.04, 0);
  if (v.lamp && v.roof !== 'none') for (let f = 0; f < v.storeys; f++) {
    const slab = f < v.storeys - 1 ? 0.2 : v.roof === 'flat' ? 0.3 : v.ceiling ? 0.04 : 0;
    k.lamp(0, (f + 1) * FLOOR - slab - 0.2, 0, 5);
  }
  return h;
}
/** Thin facade details, cut around the actual doors and windows on each floor. */
function facade(k: Kit, v: House, up: Partial<Record<Side, Opening[]>>) {
  for (const side of ['n', 's', 'e', 'w'] as const) {
    const along = side === 'n' || side === 's', sign = side === 'n' || side === 'w' ? -1 : 1;
    const edge = (along ? v.w : v.d) / 2 - 0.2, face = sign * (along ? v.d : v.w) / 2;
    const trim = (at: number, y: number, w: number, h: number, c: string, depth = 0.08, inside = false) => {
      const out = face + sign * (inside ? -0.4 - depth / 2 : depth / 2);
      if (along) k.deco(w, h, depth, c, at, y, out);
      else k.deco(depth, h, w, c, out, y, at);
    };
    const base = v[side === 'w' ? 'west' : side];
    for (let f = 0; f < v.storeys; f++) {
      const openings = f ? up[side] ?? base.map(o => win(o[0])) : base;
      const y = f * FLOOR;
      const holes: Rect[] = openings.map(([at, w, lo, hi]) => [at - w / 2, lo, at + w / 2, hi]);
      // A low stone footing outside and a skirting board inside, interrupted at doors.
      for (const [a, lo, b, hi] of cut([-edge + 0.2, 0, edge - 0.2, 0.24], holes)) {
        if (!f) trim((a + b) / 2, lo, b - a, hi - lo, v.finish === 'logs' ? C.trunk : '#bea78d', 0.065);
        trim((a + b) / 2, y + lo, b - a, hi - lo, C.trunk, 0.045, true);
      }
      if (v.finish === 'plain') continue;
      if (v.finish === 'shutters') {
        for (const [at, w, lo, hi] of openings) if (lo > 0) for (const s of [-1, 1]) {
          const x = at + s * (w / 2 + 0.24);
          if (Math.abs(x) + 0.2 > edge || openings.some(o => Math.abs(x - o[0]) < o[1] / 2 + 0.2)) continue;
          trim(x, y + lo, 0.4, hi - lo, '#226b75');
          for (const dy of [lo + 0.12, hi - 0.19]) trim(x, y + dy, 0.36, 0.07, '#77bda8', 0.1);
        }
      } else if (v.finish === 'logs') {
        for (let j = 0; j < 8; j++) {
          const bottom = 0.12 + j * 0.36;
          for (const [a, lo, b, hi] of cut([-edge, bottom, edge, bottom + 0.05], holes)) {
            trim((a + b) / 2, y + lo, b - a, hi - lo, '#774528', 0.04);
          }
        }
      } else {
        trim(0, y + 2.69, edge * 2, 0.18, C.cream);
        for (const [at, w, lo, hi] of openings) for (const s of [-1, 1]) trim(at + s * (w / 2 + 0.08), y + lo, 0.16, hi - lo, C.cream);
      }
    }
  }
}
piece('Buildings', 'ground', 'Cottage', house({ walls: MINT, top: C.dark, n: [], e: [door()] }), build);
piece('Buildings', 'ground', 'Tall house', house({ w: 9, d: 8, storeys: 2, walls: SAND, n: [win(-2), win(2)], e: [door()], s: [door(-2), win(2)], west: [] }), build);
piece('Buildings', 'ground', 'Flat roof house', house({ w: 9, d: 8, roof: 'flat', walls: PEACH, n: [win(-2), win(2)], s: [door(1), win(-2)], west: [] }), build);
piece('Buildings', 'ground', 'Roofless house', house({ w: 8, d: 7, roof: 'none', walls: SAND }), build);
piece('Buildings', 'ground', 'Open attic house', { walls: colour(PEACH), roof: colour(C.blue) }, (k, v) => {
  const top = k.house(0, 0, 8, 8, { fl: 2, r: 'flat', c: v.walls, n: [win()], s: [door(1.2)], e: [door(-1.5)], w: [], up: { e: [win(-1.8), win(1.8)] }, stair: 'w', inner: false });
  for (const i of [-1, 1]) for (const j of [-1, 1]) k.off(0.4, 2.6, 0.4, C.dark, i * 3.6, top, j * 3.6);
  for (let i = 0; i < 5; i++) k.off(9.2 * (1 - i * 0.2), 0.5, 8.8, v.roof, 0, top + 2.6 + i * 0.5, 0);
});
piece('Buildings', 'ground', 'Workmen hut', { roof: colour(C.blue) }, (k, v) => {
  k.house(0, 0, 7, 7, { c: C.wood, rc: v.roof, s: [door()], e: [door()], n: [], w: [win()], inner: false });
  k.off(0.5, 3, 0.5, IRON, 2, 3.2, -0.6); k.deco(0.8, 0.2, 0.8, C.ink, 2, 6.1, -0.6);
});
piece('Buildings', 'ground', 'Spawn base', { team: choice<'red' | 'blue'>('red', 'red', 'blue'), harbour: yes(false) }, (k, v) => {
  const side = v.team === 'red' ? 0 : 1;
  k.base(side, 0, 0, 's');
  if (v.harbour) boatShed(k, side);
});

const NAVY = '#203a5c';
/**
 * The spawn base as a cream and navy boat shed, with its two wide front doors, and everything added is paint that nobody can bump into.
 * Every spawn stands behind a front doorway, so holding forward runs straight out.
 */
function boatShed(k: Kit, side: 0 | 1) {
  const team = side ? C.blue : C.red, [DOOR, WIDE] = BASE_DOOR, FRONT = BASE_W / 2 - 0.2, BACK = -FRONT, SIDE = BASE_L / 2 - 0.4;
  // Just outside the trim's return round the reveal.
  const POST = WIDE / 2 + 0.21;
  for (const i of [-1, 1]) {
    const x = i * DOOR;
    // A navy surround outside the cream trim, a team-coloured header over it, inside and out.
    for (const j of [-1, 1]) k.deco(0.2, 2.45, 0.5, NAVY, x + j * POST, 0, FRONT);
    k.deco(2 * POST + 0.2, 0.18, 0.5, NAVY, x, 2.45, FRONT);
    for (const f of [-1, 1]) k.deco(WIDE - 0.3, 0.24, 0.05, team, x, 2.66, FRONT + f * 0.27);
    // Painted lanes on the deck, from the back wall out through the door.
    for (const j of [-1, 1]) k.deco(0.08, 0.012, 4.3, NAVY, x + j * (WIDE / 2 - 0.15), 0.04, 0);
    k.deco(WIDE - 0.3, 0.012, 0.08, C.cream, x, 0.04, BACK + 0.7);
  }
  // A navy rail round the inside below the sills, over cream boarding, broken for the doors.
  const rail = (ax: 'x' | 'z', a: number, b: number, at: number) => {
    const l = b - a, m = (a + b) / 2, [w, d, x, z] = ax === 'x' ? [l, 0.04, m, at] : [0.04, l, at, m];
    k.deco(w, 0.62, d, C.cream, x, 0.04, z);
    k.deco(w, 0.1, d + 0.02, NAVY, x, 0.66, z);
  };
  rail('x', -SIDE, SIDE, BACK + 0.22);
  const mid = DOOR - POST - 0.1;
  rail('x', -mid, mid, FRONT - 0.22);
  for (const i of [-1, 1]) for (const [a, b] of [[-2.15, -1.02], [1.02, 2.15]]) rail('z', a, b, i * (SIDE - 0.02));
  // A life ring on the back wall between the windows, red and white, on a navy cleat.
  const y = 1.75, R = 0.3, z = BACK + 0.24;
  for (let n = 0; n < 8; n++) {
    const a = n * Math.PI / 4;
    k.deco(0.27, 0.11, n % 2 ? 0.1 : 0.08, n % 2 ? C.cream : C.red, R * Math.cos(a), y + R * Math.sin(a) - 0.055, z, { rz: a + Math.PI / 2 });
  }
  k.deco(0.22, 0.08, 0.1, NAVY, 0, y + R + 0.1, z - 0.02);
}
piece('Buildings', 'ground', 'Lookout tower', { h: num(4, 2.5, 8, 0.5), roof: colour(C.red) }, (k, v) => k.tower(0, 0, v.h, v.roof));
piece('Buildings', 'ground', 'Treehouse', { gaps: gaps() }, (k, v) => k.treehouse(0, 0, 's', v.gaps));
piece('Buildings', 'ground', 'Market stall', { awning: colour(C.red), goods: yes() }, (k, v) => {
  k.stall(0, 0, v.awning);
  if (!v.goods) return;
  k.deco(2.8, 0.1, 0.88, C.dark, 0, 1.1, 0.04);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.68, fruit = [C.red, C.yellow, C.leaf3, '#e8863c'][i];
    for (const s of [-1, 1]) k.deco(0.25, 0.16, 0.53, fruit, x + s * 0.14, 1.16, 0.04);
    k.deco(0.22, 0.13, 0.22, fruit, x, 1.29, i % 2 ? 0.15 : -0.06);
    k.deco(0.38, 0.13, 0.04, C.cream, x, 1.07, 0.49);
  }
});

piece('Building parts', 'ground', 'Balcony', { w: num(4, 2, 8), h: num(3, 2.5, 9), c: colour(C.wood) }, (k, v) => {
  k.box(v.w, 0.2, 1.8, v.c, 0, v.h - 0.2, 0);
  k.rail('x', 0, v.h, 0.82, v.w);
  k.deco(v.w + 0.12, 0.1, 0.26, C.trunk, 0, v.h + 0.62, 0.82);
  const panels = Math.round(v.w / 0.85);
  for (let i = 0; i <= panels; i++) k.deco(0.1, 0.7, 0.08, v.c, (v.w - 0.18) * (i / panels - 0.5), v.h - 0.07, 0.91);
  for (const i of [-1, 1]) { k.rail('z', i * (v.w / 2 - 0.08), v.h, -0.08, 1.64); k.off(0.2, v.h - 0.2, 0.2, C.dark, i * (v.w / 2 - 0.15), 0, 0.7); }
});
piece('Building parts', 'ground', 'Brick chimney', { h: num(3.6, 1, 6) }, (k, v) => {
  k.off(0.9, v.h, 0.9, '#a9644c', 0, 0, 0);
  k.deco(1, 0.12, 1, '#834538', 0, v.h - 0.36, 0);
  k.deco(1.1, 0.25, 1.1, C.stone, 0, v.h - 0.1, 0);
  k.deco(0.64, 0.04, 0.64, C.ink, 0, v.h + 0.14, 0, { emit: 'smoke' });
});
piece('Building parts', 'ground', 'Stovepipe', { h: num(3, 1, 6) }, (k, v) => { k.off(0.5, v.h, 0.5, IRON, 0, 0, 0); k.deco(0.8, 0.2, 0.8, C.ink, 0, v.h - 0.1, 0); });
piece('Building parts', 'ground', 'Roof vent', {}, (k, v) => { k.off(1.2, 1, 1.2, C.steel, 0, 0, 0); k.deco(1.3, 0.12, 1.3, C.ink, 0, 1, 0); });
piece('Building parts', 'ground', 'Awning', { w: num(2.4, 1, 6), c: colour(C.red) }, (k, v) => {
  k.deco(v.w, 0.14, 1, v.c, 0, 0, 0);
  for (const s of [-1, 1]) k.deco(v.w / 5, 0.16, 1.02, C.cream, s * v.w / 4, -0.01, 0);
}, 2.5);
piece('Building parts', 'ground', 'Flower box', {}, k => {
  k.deco(1.7, 0.26, 0.3, C.dark, 0, 0, 0);
  k.deco(1.78, 0.08, 0.36, C.trunk, 0, 0.2, 0);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.32;
    k.deco(0.32, 0.14, 0.32, i % 2 ? C.leaf : C.leaf2, x, 0.25, 0.03);
    k.deco(0.18, 0.12, 0.18, [C.red, C.yellow, '#f08ab0', C.cream, C.red][i], x, 0.36, i % 2 ? 0.12 : -0.04);
  }
}, 0.6);
piece('Building parts', 'ground', 'Banner', { c: colour(C.blue), stripe: yes() }, (k, v) => { k.deco(1, 1.9, 0.06, v.c, 0, 0, 0); if (v.stripe) k.deco(0.4, 0.5, 0.07, C.cream, 0, 0.7, 0.01); }, 1.7);
piece('Building parts', 'ground', 'Outside stairs', { h: num(6, 1, 12, 0.5), w: num(1.8, 1.2, 3), c: colour(C.wood) }, (k, v) => outsideStairs(k, 0, 0, v.h, v.w, 'n', v.c));

piece('Furniture', 'ground', 'Table', { w: num(1.6, 1, 3), d: num(1, 0.6, 2), laid: yes() }, (k, v) => {
  k.off(v.w, 0.14, v.d, C.wood, 0, 0.76, 0);
  for (const i of [-1, 1]) for (const j of [-1, 1]) k.deco(0.14, 0.76, 0.14, C.dark, i * (v.w / 2 - 0.14), 0, j * (v.d / 2 - 0.12));
  // Filled underneath, so nobody wedges in.
  k.barrier(v.w - 0.1, 0.74, v.d - 0.1, 0, 0, 0);
  if (v.laid) { k.deco(0.5, 0.06, 0.4, C.cream, -0.3, 0.9, 0); k.deco(0.2, 0.26, 0.2, C.red, 0.4, 0.9, 0); }
});
piece('Furniture', 'ground', 'Bed', { c: colour(C.blue) }, (k, v) => { k.off(1.3, 0.5, 2.1, C.wood, 0, 0, 0); k.deco(1.2, 0.12, 1.45, v.c, 0, 0.5, 0.25); k.deco(0.9, 0.16, 0.45, C.cream, 0, 0.5, -0.75); });
piece('Furniture', 'ground', 'Bookshelf', {}, k => {
  k.off(1.8, 2, 0.5, C.dark, 0, 0, 0);
  for (const h of [0.35, 0.95, 1.55]) { k.deco(1.6, 0.42, 0.06, C.trunk, 0, h, 0.24); for (let j = 0; j < 5; j++) k.deco(0.2, 0.24 + (j * 7 % 3) * 0.05, 0.1, [C.red, C.blue, C.yellow, C.leaf2, C.cream][(j * 3 + Math.round(h * 5)) % 5], -0.6 + j * 0.3, h + 0.01, 0.26); }
});
piece('Furniture', 'ground', 'Lockers', { n: num(3, 1, 8, 1) }, (k, v) => {
  k.off(v.n * 0.64 + 0.08, 1.9, 0.5, IRON, 0, 0, 0);
  for (let i = 0; i < v.n; i++) { const x = (i - (v.n - 1) / 2) * 0.64; k.deco(0.54, 1.6, 0.06, i % 3 === 1 ? C.blue : C.steel, x, 0.15, 0.24); k.deco(0.08, 0.12, 0.05, C.ink, x + 0.16, 0.9, 0.27); }
});
piece('Furniture', 'ground', 'Rug', { w: num(2.6, 1, 8), d: num(2, 1, 8), c: colour(C.red) }, (k, v) => {
  k.deco(v.w, 0.04, v.d, v.c, 0, 0.04, 0);
  for (const s of [-1, 1]) {
    k.deco(v.w - 0.2, 0.02, 0.07, C.cream, 0, 0.07, s * (v.d / 2 - 0.14));
    k.deco(0.07, 0.02, v.d - 0.35, C.cream, s * (v.w / 2 - 0.135), 0.07, 0);
  }
  for (const i of [-1, 0, 1]) k.deco(0.19, 0.02, 0.19, C.cream, i * v.w / 4, 0.07, 0, { ry: Math.PI / 4 });
});
piece('Furniture', 'ground', 'Counter', { w: num(1.6, 1, 6) }, (k, v) => {
  k.off(v.w, 0.9, 1, C.wood, 0, 0, 0);
  k.deco(v.w + 0.1, 0.1, 1.1, C.cream, 0, 0.88, 0);
  for (const s of [-1, 1]) {
    const x = s * v.w / 4;
    k.deco(v.w / 2 - 0.08, 0.72, 0.05, C.dark, x, 0.09, 0.52);
    k.deco(0.16, 0.06, 0.1, C.ink, x, 0.67, 0.55);
  }
  const x = v.w / 2 - 0.3;
  k.deco(0.23, 0.2, 0.23, '#bd5839', x, 0.98, -0.24);
  k.deco(0.3, 0.13, 0.3, C.leaf, x, 1.18, -0.24);
  k.deco(0.15, 0.12, 0.14, C.leaf3, x, 1.31, -0.24);
});
piece('Furniture', 'ground', 'Bench', {}, k => { k.off(2, 0.5, 0.6, C.wood, 0, 0, 0); k.off(2, 0.6, 0.14, C.dark, 0, 0.5, -0.23); });
piece('Furniture', 'ground', 'Storage rack', {}, k => { k.off(3, 1.9, 0.5, C.dark, 0, 0, 0); for (const y of [0.5, 1.1, 1.7]) k.deco(2.8, 0.08, 0.56, C.wood, 0, y, 0); });
piece('Furniture', 'ground', 'Sack', {}, k => { k.off(0.8, 0.8, 0.7, '#e2d3ae', 0, 0, 0); k.deco(0.4, 0.14, 0.3, '#cbb98e', 0, 0.8, 0); });

piece('Connectors', 'both', 'House with cellar', { roof: colour(C.red), walls: colour(SKY), depth: num(3, 3, 4, 0.5), floor: colour(C.dirt) }, (k, v) => {
  k.house(0, 0, 8, 7, { c: v.walls, rc: v.roof, s: [door(1)], e: [win()], w: [win()], n: [], inner: false });
  k.deco(7.2, 0.05, 6.2, C.cream, 0, 2.96, 0); k.lamp(1, 2.76, 0, 5);
  const hole: Rect = [-3, -1, -2, 1];
  k.tint(-4, -3, 4, 3, C.floor);
  k.room(-3, -3, 3, 3, { depth: v.depth, c: v.floor }); k.unroof(...hole); k.ladder(-2, 0, -v.depth, 0, 'w'); hatch(k, hole);
  for (const z of [-1.05, 1.05]) k.off(1, 0.8, 0.1, C.dark, -2.5, 0, z);
  barrel(k, 2.3, -2.3, -v.depth); k.crate(2.2, 2.2, 1.1, -v.depth);
});

const STONE = C.stone2;
/** A corner tower, as it stands on a southeast corner: a door from the yard, one to each wall walk, and ladders up to its roof. */
piece('Walls and forts', 'ground', 'Castle turret', { c: colour(C.blue), roof: choice('open', 'open', 'cone'), winter: yes(false) }, (k, v) => {
  const wall = v.winter ? LIME : STONE;
  const T = 2.3, WALK = 4.3, TOP = 7.2, r = T - 0.2;
  for (const s of [-1, 1]) {
    k.wall('z', s * r, 0, 2 * T, 4, s < 0 ? [[-1.3, 1.2, 0, 2.3]] : [[0, 0.6, 1.2, 2.2]], wall, 0, 0.4, C.stone);
    k.wall('x', 0, s * r, 2 * T - 0.8, 4, s < 0 ? [] : [[0, 0.6, 1.2, 2.2]], wall, 0, 0.4, C.stone);
    k.wall('z', s * r, 0, 2 * T, 2.6, s < 0 ? [[-0.7, 1.3, 0, 2.25]] : [[0, 1, 0.9, 1.9]], wall, WALK, 0.4, C.stone);
    k.wall('x', 0, s * r, 2 * T - 0.8, 2.6, s < 0 ? [[-0.7, 1.3, 0, 2.25]] : [[0, 1, 0.9, 1.9]], wall, WALK, 0.4, C.stone);
    for (const a of [-1.7, 0, 1.7]) k.off(0.9, 0.9, 0.4, C.stone, a, TOP, s * r);
    for (const a of [-1.57, 0, 1.57]) k.off(0.4, 0.9, a ? 0.65 : 0.9, C.stone, s * r, TOP, a);
  }
  k.slab([-T, -T, T, T], WALK, STONE, [[0.8, -0.6, 1.9, 0.9]], 0.3); k.ladder(0.8, 0.15, 0, WALK, 'e');
  k.slab([-T, -T, T, T], TOP, STONE, [[-1.3, 0.8, 0.1, 1.9]], 0.3); k.ladder(-0.6, 0.8, WALK, TOP, 's');
  k.hang(-1.4, WALK - 0.3, 1.2, 0.5); k.hang(1.2, TOP - 0.3, -1.2, 0.5); k.deco(0.06, 1.8, 0.9, v.c, T + 0.02, 4.2, -1.4);
  if (v.winter) alpineTurret(k, v.c);
  if (v.roof === 'open') { k.flag(1.3, TOP, -1.3, v.c); return; }
  // A glazed cone on posts at the corners, clear of anyone standing on the top or its teeth. Only drawn, so a turret is as solid either way.
  for (const i of both) for (const j of both) k.deco(0.25, 1.9, 0.25, C.dark, i * 2.02, TOP + 0.9, j * 2.08);
  k.deco(5.6, 0.3, 5.6, JADE, 0, TOP + 2.8, 0); k.deco(5.7, 0.15, 5.7, GOLD, 0, TOP + 2.76, 0);
  for (let n = 0; n < 8; n++) k.deco(4.8 - n * 0.6, 0.6, 4.8 - n * 0.6, n % 2 ? JADE_LIGHT : JADE, 0, TOP + 3.1 + n * 0.6, 0);
  k.deco(0.36, 0.36, 0.36, GOLD, 0, TOP + 7.9, 0); k.flag(0, TOP + 8.2, 0, v.c);
});
/** Its outside faces south, with the walk along the north. */
piece('Walls and forts', 'ground', 'Castle wall', { l: num(12, 4, 40, 0.1), holes: openings([-3, 0.8, 1.1, 2.2], [3, 0.8, 1.1, 2.2]), lanterns: yes(), trim: choice('plain', 'plain', 'ivy', 'royal', 'fair', 'alpine') }, (k, v) => {
  k.wall('x', 0, 0, v.l, 4, v.holes, v.trim === 'alpine' ? LIME : C.stone, 0, 1, C.cream);
  k.span(-v.l / 2, 4, -1.9, v.l / 2, 4.3, 0.5, STONE); k.merlons('x', 0, 0.3, v.l - 0.4, 4.3);
  if (v.trim === 'alpine') alpineWall(k, v.l, v.holes);
  else if (v.trim === 'ivy') {
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * v.l / 6;
      k.deco(v.l / 6, 0.32, 0.14, '#657c41', x, 3.89, 0.54);
      for (let j = 0; j < 3; j++) {
        const h = 0.32 + (i * 3 + j * 5) % 8 * 0.15;
        k.deco(0.38, h, 0.12, j === 1 ? '#809945' : '#527346', x + (j - 1) * 0.38, 3.9 - h, 0.55);
      }
    }
  } else if (v.trim === 'royal') {
    k.deco(v.l, 0.22, 0.14, '#f3d69c', 0, 3.92, 0.55);
    for (const s of [-1, 1]) {
      const x = s * v.l / 4;
      if (v.holes.some(o => Math.abs(x - o[0]) < o[1] / 2 + 0.86)) continue;
      k.deco(1.6, 2.6, 0.08, '#354780', x, 1.24, 0.54);
      k.deco(1.9, 0.13, 0.15, '#eab047', x, 3.78, 0.58);
      k.deco(1.6, 0.13, 0.1, '#eab047', x, 1.4, 0.55);
      k.deco(0.66, 0.66, 0.08, '#ffcd63', x, 2.26, 0.61, { rz: Math.PI / 4 });
    }
  } else if (v.trim === 'fair') {
    // The Duck Fair's livery under the teeth outside and along the walk's edge in the yard, and a banner either side of the middle.
    k.deco(v.l, 0.3, 0.12, GREEN, 0, 3.62, 0.55); k.deco(v.l, 0.08, 0.14, GOLD, 0, 3.56, 0.56);
    k.deco(v.l, 0.3, 0.06, GREEN, 0, 4, -1.93); k.deco(v.l, 0.06, 0.08, GOLD, 0, 3.96, -1.93);
    for (const s of both) {
      const x = s * v.l / 4;
      if (!v.holes.some(o => Math.abs(x - o[0]) < o[1] / 2 + 0.86)) banner(k, x, 3.5, 0.5, 2.6, 's');
    }
  }
  for (const a of [-1, 1]) { k.off(0.4, 0.8, 1.2, STONE, a * v.l / 3, 3.2, -1.1); if (v.lanterns) k.bracket(a * v.l * 0.4, 2.4, -0.5, 'n'); }
});
piece('Walls and forts', 'ground', 'Castle gate', { w: num(4, 2, 6), c: colour(C.blue), portcullis: yes(false), royal: yes(false), winter: yes(false) }, (k, v) => {
  const l = v.w + 6;
  k.wall('x', 0, 0, l, 4, [[0, v.w, 0, 3.2]], v.winter ? LIME : C.stone, 0, 1, C.cream); k.span(-l / 2, 4, -1.9, l / 2, 4.3, 0.5, STONE); k.merlons('x', 0, 0.3, l - 0.4, 4.3);
  for (const s of [-1, 1]) { k.deco(1, 1.9, 0.06, v.c, s * (v.w / 2 + 1.5), 1.7, 0.53); k.bracket(s * (v.w / 2 + 0.6), 2.4, 0.5, 's'); k.bracket(s * (v.w / 2 + 0.6), 2.4, -0.5, 'n'); }
  if (v.winter) alpineGate(k, v.w, v.c);
  if (v.royal || v.portcullis) {
    const colour = v.portcullis ? GREEN : '#29458a';
    k.deco(l, 0.26, 0.14, colour, 0, 3.9, 0.55);
    k.deco(l, 0.1, 0.16, GOLD, 0, 4.16, 0.56);
    for (const s of both) {
      const x = s * (v.w / 2 + 1.5);
      k.deco(1.25, 0.12, 0.14, GOLD, x, 3.55, 0.58);
      k.deco(0.53, 0.53, 0.08, colour, x, 2.35, 0.59, { rz: Math.PI / 4 });
      k.deco(0.22, 0.22, 0.08, C.cream, x, 2.505, 0.65, { rz: Math.PI / 4 });
      k.deco(1, 0.11, 0.11, colour, x, 1.83, 0.55);
    }
    k.deco(1.4, 0.87, 0.14, GOLD, 0, 3.36, 0.62);
    k.deco(1.24, 0.71, 0.16, colour, 0, 3.44, 0.64);
    if (v.portcullis) duck(k, -0.03, 3.48, 0.72, 0.85, 's');
    else {
      k.deco(0.84, 0.2, 0.08, GOLD, 0, 3.56, 0.75);
      for (const i of [-1, 0, 1]) k.deco(0.16, i ? 0.18 : 0.3, 0.08, GOLD, i * 0.34, 3.76, 0.75);
    }
  }
  if (!v.portcullis) return;
  // Raised, so only its points show under the arch, above everybody's head. Over the arch outside, the castle's duck.
  const n = Math.round(v.w / 0.45);
  for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * (v.w - 0.2); k.deco(0.08, 0.45, 0.08, IRON, x, 2.75, 0); k.deco(0.04, 0.1, 0.04, IRON, x, 2.65, 0); }
  k.deco(v.w, 0.08, 0.1, IRON, 0, 3, 0);
});
piece('Walls and forts', 'ground', 'Wall', { l: num(6, 1, 30), h: num(3, 0.5, 8), t: num(0.4, 0.2, 2), c: colour(C.cream), holes: openings(door(-1.4), win(1.4)) }, (k, v) => k.wall('x', 0, 0, v.l, v.h, v.holes, v.c, 0, v.t));
piece('Walls and forts', 'ground', 'Ruined wall', { l: num(6, 2, 16), h: num(2, 1, 3) }, (k, v) => { k.footing(v.l, v.h * 0.4, 0.4, STONE); k.off(v.l * 0.6, v.h * 0.35, 0.4, STONE, -v.l * 0.2, v.h * 0.4, 0); k.off(v.l * 0.3, v.h * 0.25, 0.4, C.stone, -v.l * 0.35, v.h * 0.75, 0); });
piece('Walls and forts', 'ground', 'Battlements', { l: num(6, 2, 30), c: colour(C.stone) }, (k, v) => k.merlons('x', 0, 0, v.l, 0, v.c));
piece('Walls and forts', 'ground', 'Railing', { l: num(5, 1, 30), c: colour(C.dark) }, (k, v) => k.rail('x', 0, 0, 0, v.l, [], 0.7, v.c));
piece('Walls and forts', 'ground', 'Railing round', { w: num(5, 2, 20), d: num(4, 2, 20), gaps: gaps(['s', 0, 1.6]), c: colour(C.dark) }, (k, v) => k.railing([-v.w / 2, -v.d / 2, v.w / 2, v.d / 2], 0, v.gaps, 0.7, v.c));
piece('Walls and forts', 'ground', 'Wall stairs', { h: num(4.3, 1, 8), w: num(1.6, 1, 4), landing: num(1.4, 1, 4), c: colour(STONE) }, (k, v) => {
  const n = Math.ceil(v.h / 0.5), run = 0.5;
  k.stairs(-(n * run + v.landing) / 2 + run / 2, 0, 0, v.w, n, 'e', v.c, v.h / n, run);
  k.box(v.landing, v.h, v.w, v.c, (n * run) / 2, 0, 0);
});
piece('Walls and forts', 'ground', 'Pillar', { w: num(1, 0.3, 3), h: num(5, 1, 10), c: colour(C.stone) }, (k, v) => { k.off(v.w, v.h, v.w, v.c, 0, 0, 0); k.deco(v.w + 0.3, 0.4, v.w + 0.3, STONE, 0, 0, 0); k.deco(v.w + 0.3, 0.3, v.w + 0.3, STONE, 0, v.h - 0.3, 0); });

// Landmarks: whole places, to hold or fight over.
piece('Landmarks', 'ground', 'Castle keep', { walls: colour('#c7c0b0') }, (k, v) => {
  const W = 12, D = 10, ROOF = 3.5, hx = W / 2 + 0.2, hz = D / 2 + 0.2;
  for (const s of [1, -1]) { k.wall('x', 0, s * (D / 2 - 0.2), W, 3, [door(s * 1.6), win(s * -4.2, 1.2), win(s * 4.4, 1.2)], v.walls, 0, 0.4, C.cream); k.wall('z', s * (W / 2 - 0.2), 0, D - 0.8, 3, [door(s * -2.4), win(s * 1.4)], v.walls, 0, 0.4, C.cream); }
  for (const i of [-1, 1]) for (const j of [-1, 1]) k.deco(0.6, 3, 0.6, STONE, i * (W / 2 - 0.2), 0, j * (D / 2 - 0.2));
  k.slab([-hx, -hz, hx, hz], ROOF, STONE, [[-4.9, 3.2, -1.2, 4.6], [1.2, -4.6, 4.9, -3.2]], 0.5);
  for (const s of [1, -1]) {
    k.stairs(s * -4.6, 0, s * 3.9, 1.4, 6, s > 0 ? 'e' : 'w', STONE);
    const z0 = 8 - 6.5 * 0.65;
    k.stairs(s * 7.2, 0, s * 8, 2, 7, s > 0 ? 'n' : 's', STONE, 0.5, 0.65); k.box(2, ROOF, 1.4, STONE, s * 7.2, 0, s * (z0 - 0.7));
    k.merlons('x', 0, s * (hz - 0.2), W, ROOF, C.stone, [], 0.4, 1, 1.84, 0.8); k.merlons('z', s * (hx - 0.2), 0, D - 0.4, ROOF, C.stone, [[s * (z0 - 0.2), 3.2]], 0.4, 1, 1.7, 0.8);
    k.lantern(s * 5.6, ROOF + 1, s * -4.6, 4); k.lamp(s * 3.9, 2.9, 0, 6);
  }
});
piece('Landmarks', 'ground', 'Plaza tower', { c: colour(C.stone), banner: colour(C.red) }, (k, v) => {
  for (const i of both) for (const j of both) {
    const x = i * 3, z = j * 3;
    k.off(1, 5, 1, v.c, x, 0, z);
    k.deco(1.3, 0.4, 1.3, STONE, x, 0, z);
    k.deco(1.3, 0.3, 1.3, STONE, x, 4.7, z);
    k.lantern(i * 3.8, 6.5, j * 3.8, 4);
    // The market mosaic repeated at eye level on the two outward faces of each pier.
    k.deco(1.1, 0.32, 1.1, v.banner, x, 0.4, z);
    for (const [size, out, c] of [[0.56, 0.52, v.banner], [0.25, 0.57, GOLD]] as const) {
      k.deco(size, size, 0.06, c, x, 1.6 - size / 2, z + j * out, { rz: Math.PI / 4 });
      k.deco(0.06, size, size, c, x + i * out, 1.6 - size / 2, z, { rx: Math.PI / 4 });
    }
  }
  for (const s of both) {
    k.deco(8.12, 0.32, 0.16, v.banner, 0, 5.14, s * 4);
    k.deco(8.18, 0.1, 0.19, GOLD, 0, 5.46, s * 4);
  }
  k.box(8, 0.5, 8, v.c, 0, 5, 0); k.railing([-4, -4, 4, 4], 5.5, [['e', -2.4, 1.6], ['w', 2.4, 1.6]], 0.8, v.c, 0.3);
  for (const s of [-1, 1]) { k.stairs(s * 9.5, 0, s * -2.4, 1.6, 10, s > 0 ? 'w' : 'e', v.c, 5.5 / 11, 0.58); k.deco(0.06, 0.8, 1.6, v.banner, s * 4.02, 4.9, s * 1.2); k.hang(s * 2.4, 5, 0, 0.6); }
});
piece('Landmarks', 'ground', 'Regatta lodge', {}, regattaLodge);
piece('Landmarks', 'ground', 'Mill', { walls: colour(C.cream), gaps: gaps(), flour: yes(false) }, (k, v) => {
  k.house(0, 0, 10, 9, { fl: 2, r: 'flat', c: v.walls, w: [door(1.6), win(-2)], s: [door(-1), win(2.6)], e: [win(-2.4, 1.2)], n: [win(-3), win(3)], up: { w: [win(2.4)], s: [win(-2.6), win(2.6)], n: [win(-3)], e: [win(3, 1)] }, stair: 'e', inner: false, gaps: [['n', -3.9, 1.8], ...v.gaps] }); k.lamp(0, 2.6, 0, 6); k.lamp(0, 5.5, 0, 5);
  if (v.flour) flourTrim(k);
  k.wheel(5.8, 1.6, 1, 2.1, 10, v.flour ? FLOUR_WHEEL : undefined);
  k.deco(1.7, 0.4, 0.4, C.trunk, 5.5, 1.4, 1);
  k.stairs(3.9, 0, -5.5, 1.8, 12, 'w', C.wood); k.box(1.8, 0.3, 1.8, C.wood, -3.9, 5.7, -5.5); k.rail('x', -3.9, 6, -6.3, 1.8); k.rail('z', -4.72, 6, -5.5, 1.5);
});
piece('Landmarks', 'ground', 'Crane', {}, k => {
  k.off(1.6, 0.5, 1.6, C.ink, 5, 0, 0); k.off(0.8, 9, 0.8, C.yellow, 5, 0.5, 0); k.off(13, 0.6, 0.6, C.yellow, 0, 9.5, 0); k.deco(1.2, 1, 1.2, IRON, 5.6, 9.3, 0);
  k.deco(0.1, 3, 0.1, C.ink, -5, 6.5, 0); k.off(1.6, 1.2, 1.6, '#c97a4b', -5, 5.7, 0); k.deco(1.7, 0.16, 1.7, C.ink, -5, 6.4, 0);
  for (const y of [2.5, 5, 7.5]) k.deco(0.86, 0.3, 0.86, C.ink, 5, y, 0);
});
piece('Landmarks', 'ground', 'Millstones', {}, k => { for (const y of [0, 0.45]) k.off(1.9, 0.4, 1.9, y ? C.stone : STONE, 0, y, 0); k.off(0.35, 1.95, 0.35, C.dark, 0, 0.85, 0); });
piece('Landmarks', 'ground', 'Water wheel', { r: num(2.1, 1, 4) }, (k, v) => {
  k.wheel(0, v.r + 0.4, 0, v.r, 10);
  k.deco(1.4, 0.4, 0.4, C.trunk, 0, v.r + 0.2, 0);
});
