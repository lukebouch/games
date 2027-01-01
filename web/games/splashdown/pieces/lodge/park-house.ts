// The log houses of the parks, and what is inside each of them.
import { C, door, FLOOR, type Kit, type Opening, type Side, win } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { piece } from '../piece.ts';
import { pendant } from '../supports.ts';
import {
  balcony,
  BEAM,
  bunk,
  chimney,
  gable,
  hearth,
  type House,
  LOG,
  logs,
  type Ops,
  PALE,
  PARK_HOUSE,
  PLANK,
  porch,
  ROOF,
  RUGS,
  SIDES,
  sign,
  stones,
  table,
} from './logs.ts';

function rug(k: Kit, y: number, long: number, wide: number, c: string) {
  k.deco(long, 0.05, wide, c, 0, y + 0.04, 0);
  k.deco(long - 0.6, 0.06, wide - 0.6, PALE, 0, y + 0.04, 0);
  k.deco(long - 0.9, 0.07, wide - 0.9, c, 0, y + 0.04, 0);
}

function bunkRoom(k: Kit, w: number, d: number, ops: Ops | undefined, y: number) {
  const cornerX = w / 2 - 1.6;
  const cornerZ = d / 2 - 1;
  const doorBy = (openings: Opening[], from: number, to: number) =>
    openings.some(q => q[2] < 0.6 && q[0] + q[1] / 2 > from - 0.2 && q[0] - q[1] / 2 < to + 0.2);
  if (ops) {
    for (const i of both) {
      for (const j of both) {
        if (
          !doorBy(ops[j > 0 ? 's' : 'n'], i * cornerX - 1.2, i * cornerX + 1.2) &&
          !doorBy(ops[i > 0 ? 'e' : 'w'], j * cornerZ - 0.6, j * cornerZ + 0.6)
        )
          bunk(k, i * cornerX, y, j * cornerZ, RUGS[(i + 1 + (j + 1) / 2 + Math.round(w)) % 4]);
      }
    }
  } else {
    for (const side of both) bunk(k, side * (w > 9 ? 1.4 : 0), y, w > 9 ? 0 : side * 0.55, RUGS[side + 1]);
  }
  if (ops) rug(k, y, 2.4, 1.8, RUGS[Math.round(w + d) % 4]);
}

function messTables(k: Kit, d: number, w: number, y: number) {
  const rows = d > 9 ? both : [0];
  const long = Math.min(6, w - 6.4);
  for (const i of rows) table(k, 0, y, i * 1.5, long);
}

function officeDesk(k: Kit, y: number) {
  rug(k, y, 3.4, 2.4, RUGS[1]);
  k.off(2, 0.9, 1, BEAM, 0, y, 0);
  k.deco(2.1, 0.08, 1.1, PLANK, 0, y + 0.9, 0);
  k.deco(1.4, 0.03, 0.8, '#cfe0b0', 0, y + 0.98, 0);
  k.deco(0.5, 0.04, 0.3, '#7fc4dc', 0.2, y + 0.99, 0.1);
  k.off(0.6, 0.5, 0.6, LOG, 0, y, -0.95);
}

function loungeSeats(k: Kit, y: number) {
  rug(k, y, 3.6, 2.8, RUGS[0]);
  k.off(1.2, 0.5, 0.8, PLANK, 0, y, 0);
  for (const side of both) {
    k.off(0.9, 0.5, 1.3, RUGS[1], side * 1.4, y, 0);
    k.off(0.25, 1.05, 1.3, RUGS[1], side * 1.75, y, 0);
  }
}

function canoeRacks(k: Kit, y: number) {
  for (const v of [0.35, 1.25]) {
    for (const side of both) k.off(0.16, 1.4, 1.2, BEAM, side * 1.1, y, 0);
    k.off(3.6, 0.45, 0.85, v < 1 ? '#c2432f' : '#1f7d78', 0, y + v, 0);
    k.deco(3.3, 0.06, 0.5, C.dark, 0, y + v + 0.45, 0);
  }
}

function workbench(k: Kit, y: number) {
  k.off(3, 0.95, 1, PLANK, 0, y, 0);
  k.deco(0.5, 0.35, 0.4, C.steel, -0.9, y + 0.95, 0);
  k.off(0.8, 1.1, 0.8, '#b07a44', 1.1, y, 1.1);
  k.deco(0.9, 0.12, 0.3, '#e0b45c', 0.5, y + 0.95, 0.1);
}

/**
 * What is in a room `w` by `d`, all of it in the middle and clear of the stairs, except the bunks of a cabin with one
 * floor, which are in the corners no door is by.
 */
function furnish(k: Kit, kind: string, w: number, d: number, y: number, ops?: Ops) {
  if (kind === 'bunks') {
    bunkRoom(k, w, d, ops, y);
  } else if (kind === 'mess') {
    messTables(k, d, w, y);
  } else if (kind === 'office') {
    officeDesk(k, y);
  } else if (kind === 'lounge') {
    loungeSeats(k, y);
  } else if (kind === 'canoes') {
    canoeRacks(k, y);
  } else if (kind === 'workshop') {
    workbench(k, y);
  }
}

/** What a floor of a house is furnished as: upstairs people sleep or sit about. */
function insideOf(kind: string, floor: number) {
  if (kind === 'bunks' || !floor) return kind;
  return kind === 'mess' || kind === 'canoes' ? 'bunks' : 'lounge';
}

function porches(k: Kit, v: House, walk: boolean) {
  const { w, d } = v;
  if (v.porch === 's' || v.porch === 'both') {
    if (!walk) porch(k, 's', w, d, v.s);
  }
  if (v.porch === 'n' || v.porch === 'both') porch(k, 'n', w, d, v.n);
}

function chimneys(k: Kit, v: House, top: number, flat: boolean) {
  const { w, d } = v;
  const high = top + (flat ? 1.8 : 3.9);
  const along = v.at;
  if (v.chimney === 'e' || v.chimney === 'w') {
    const side = v.chimney === 'e' ? 1 : -1;
    chimney(k, side * (w / 2 + 0.55), along, high, 1.1, 1.7);
    if (v.fire) hearth(k, side * (w / 2 - 0.4), along, 0.04, side > 0 ? 'w' : 'e');
  }
  if (v.chimney === 'n') {
    chimney(k, along, -d / 2 - 0.55, high, 1.7, 1.1);
    if (v.fire) hearth(k, along, -d / 2 + 0.4, 0.04, 's');
  }
}

/**
 * Any log building of the parks. `balcony` is a walk along the front upstairs with its own way up from outside, reached
 * through a front door of the first floor.
 */
piece('Buildings', 'ground', 'Park house', PARK_HOUSE, (k, v) => {
  const { w, d, storeys } = v;
  const ways: Ops = { n: v.n, s: v.s, e: v.e, w: v.west };
  const walk = v.balcony && storeys > 1;
  const up: Partial<Ops> = {};
  for (const [face, openings] of [
    ['n', v.upN],
    ['e', v.upE],
    ['s', v.upS],
    ['w', v.upWest],
  ] as const) {
    if (openings) up[face] = openings;
  }
  if (walk && !v.upS) up.s = [door(-w / 2 + 2), win(w / 2 - 2.2)];
  const flat = v.roof === 'flat';
  const top = k.house(0, 0, w, d, {
    fl: storeys,
    r: flat ? 'flat' : 'none',
    c: LOG,
    rc: ROOF,
    n: v.n,
    s: v.s,
    e: v.e,
    w: v.west,
    up,
    stair: v.stair === 'any' ? undefined : v.stair,
    inner: false,
    floor: PLANK,
    deck: '#8c6a45',
    gaps: v.gaps,
    parapet: 0.9,
  });
  const at = (face: Side, floor: number) => (floor ? (up[face] ?? ways[face].map(q => win(q[0]))) : ways[face]);
  SIDES.forEach((face, i) => {
    stones(k, face, w, d, ways[face], 0.9, i * 11 + Math.round(w * 2));
    for (let floor = 0; floor < storeys; floor++)
      logs(k, face, w, d, at(face, floor), floor * FLOOR, floor ? 0.4 : 1.1);
  });
  if (!flat) {
    gable(k, w, d, top);
    k.deco(w - 0.8, 0.05, d - 0.8, PLANK, 0, top - 0.05, 0);
    for (let x = -w / 2 + 2; x < w / 2 - 1; x += 2.4) k.deco(0.22, 0.2, d - 0.8, BEAM, x, top - 0.25, 0);
  }
  for (let floor = 0; floor < storeys; floor++) {
    const last = floor === storeys - 1;
    if (last && !flat) pendant(k, 0, floor * FLOOR + 2.55, 0, 9, top - 0.05);
    else k.lamp(0, floor * FLOOR + (last ? 2.5 : 2.6), 0, 9);
  }
  if (v.inside !== 'none') {
    for (let floor = 0; floor < storeys; floor++)
      furnish(k, insideOf(v.inside, floor), w, d, floor * FLOOR, storeys > 1 || flat ? undefined : ways);
  }
  porches(k, v, walk);
  if (walk) {
    balcony(k, v);
  }
  chimneys(k, v, top, flat);
  if (v.sign !== 'none') sign(k, v, walk);
});
