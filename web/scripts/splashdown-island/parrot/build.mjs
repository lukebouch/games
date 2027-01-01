// Puts Parrot Keys together: the ground, level where something stands on it, then everything on it, over it and under
// the sea round it, and what grows between.
import { Kit, spin } from '../../../engine/kit.ts';
import { pack } from '../../../games/splashdown/pieces/country.ts';
import { pieceOf } from '../../../games/splashdown/pieces/index.ts';
import '../../../games/splashdown/pieces/parrot.ts';
import { horizon } from '../horizon.mjs';
import { bedIn, decks } from '../props.mjs';
import { near } from '../sums.mjs';
import { CAVES, SEA_CAVES } from './caves.mjs';
import { DRESSING, torches } from './dressing.mjs';
import { grow } from './growth.mjs';
import { hide } from './hoard.mjs';
import { COLOURS, GROWS, ID, NAMES_OF } from './cover.mjs';
import { cellOf, cells } from './grid.mjs';
import { land } from './land.mjs';
import { waterOf } from './water.mjs';
import { PLACES } from './places.mjs';
import { D, SEA, W } from './plan.mjs';
import { CHANNELS, DEEP, DOCKS, ENDS, RIDES, SITES, WALKS } from './sites.mjs';

const r2 = n => Math.round(n * 100) / 100;
const r3 = n => Math.round(n * 1000) / 1000;
const TURN = { '0,1': 0, '-1,0': 1, '0,-1': 2, '1,0': 3 };

/** Everything that wants level ground: the middle, half its size, how high, how it eases off and how far it goes on. */
const levels = () => [
  ...[...SITES, ...RIDES]
    .filter(s => s.pad)
    .map(({ x, z, turn, pad: p }) => {
      const [ox, oz] = spin(p.ox, p.oz, turn);
      return [x + ox, z + oz, turn % 2 ? p.b : p.a, turn % 2 ? p.a : p.b, p.y, p.skirt, p.land || 3];
    }),
  ...ENDS,
];

/** Each dock out from where the sand ends, whichever way it goes. */
const moor = inland =>
  DOCKS.map(d => {
    let [x, z] = [d.x, d.z];
    for (let i = 0; i < 60 && inland[cellOf(x, z)] > 0; i++) [x, z] = [x + d.dir[0], z + d.dir[1]];
    const out = d.l / 2 - 1;
    return {
      piece: 'boat-dock',
      x: x + d.dir[0] * out,
      z: z + d.dir[1] * out,
      turn: TURN[d.dir.join()],
      y: 0,
      dock: d,
      set: { l: d.l, boats: d.boats },
    };
  });

function bed(l, docks) {
  // Boats need it no shallower than this wherever they go in and out.
  l.dredge(CHANNELS, 7, -4);
  for (const { x, z, dock } of docks) {
    const [a, b] = dock.dir[0] ? [dock.l / 2 + 4, 9] : [9, dock.l / 2 + 4];
    l.lay(x + dock.dir[0] * 3, z + dock.dir[1] * 3, a, b, dock.boats === 'sub' ? -5.5 : -3.5, 5);
  }
  for (const s of DEEP) l.lay(s.x, s.z, s.bed[0], s.bed[1], s.bed[2], 7);
}

/** Floors where there is a roof over them or a court round them: what grows elsewhere does not grow there. */
function lay(cover, { wet, inland }) {
  for (const { x, z, floor, turn } of SITES) {
    if (!floor) continue;
    const [a, b, one, two, ox = 0, oz = 0] = floor;
    const [sx, sz] = spin(ox, oz, turn);
    const [hw, hd] = turn % 2 ? [b, a] : [a, b];
    for (const [c, X, Z] of cells([x + sx - hw, z + sz - hd, x + sx + hw, z + sz + hd])) {
      if (inland[c] > 0 && Number.isNaN(wet[c])) cover[c] = ID[(Math.floor(X / 2) + Math.floor(Z / 2)) & 1 ? one : two];
    }
  }
}

/** Whoever paddles off a beach still has the bottom under them for a few metres. */
function shelve({ Y, inland }, cover) {
  for (const [c, x, z] of cells()) {
    if (inland[c] <= 0 || Y[c] > 1 || (cover[c] !== ID.sand && cover[c] !== ID.sand2)) continue;
    for (const [n, X, Z] of cells([x - 5.5, z - 5.5, x + 5.5, z + 5.5])) {
      if (inland[n] <= 0 && Math.hypot(X - x, Z - z) < 5.2) Y[n] = Math.max(Y[n], -7);
    }
  }
}

/** The boxes of each piece where they come on the ground, to keep everything else out of them. */
function standing(pieces, busy) {
  for (const p of pieces) {
    if (['drawn-land', 'cave', 'sea-cave', 'mark'].includes(p.piece)) continue;
    const k = new Kit({ name: p.piece, w: 200, d: 200 });
    if (p.y > 2 || p.piece === 'boat-dock' || p.piece === 'island-walk') k.surface = () => -6;
    pieceOf(p.piece).build(k, p.set);
    for (const b of k.boxes) {
      if (b.y0 > 2.6 || b.y1 < 0.3) continue;
      const [a, c] = spin(b.x0, b.z0, p.turn ?? 0);
      const [q, s] = spin(b.x1, b.z1, p.turn ?? 0);
      const box = [
        p.x + Math.min(a, q) - 1.8,
        p.z + Math.min(c, s) - 1.8,
        p.x + Math.max(a, q) + 1.8,
        p.z + Math.max(c, s) + 1.8,
      ];
      for (const [i] of cells(box)) busy[i] = 1;
    }
  }
}

/** Nothing tall under a line, round where people are set down or before a ramp. */
function keepClear(busy) {
  for (const s of RIDES) {
    const line = s.to
      ? [[s.x, s.z], s.to.slice(0, 2)]
      : [
          [s.x, s.z],
          [s.x, s.z + 0.1],
        ];
    const zip = s.piece === 'zip-tower';
    for (const [c, x, z] of cells()) {
      const end = Math.min(...line.map(p => Math.hypot(x - p[0], z - p[1])));
      if (end < 8 || (zip && near(line, x, z).off < 4.5)) busy[c] = 1;
    }
  }
}

const DRAWN = {
  strata: ['#b4552f', '#cf7443', '#e09a58', '#b85732', '#ecc07e', '#d98c4a', '#a84a2c', '#e6ab6a'],
  stone: ['#d5c9ab', '#c3b592', '#e2d8bd', '#b8aa88', '#cfc3a4', '#ddd1b2'],
};
const PALETTE = {
  sky: '#3f94e8',
  fog: '#cdeafb',
  sun: '#fff0cb',
  hemiSky: '#b9deff',
  hemiGround: '#c9b0a0',
  azimuth: 145,
  elevation: 46,
  deep: '#0f7fb8',
  shallow: '#45dfd4',
  disc: 1,
};

export function build() {
  const l = land({ pads: levels() });
  const docks = moor(l.inland);
  l.pour();
  bed(l, docks);
  l.drown();
  l.fillHollows();
  decks([...docks, ...SITES], l.Y, cellOf, cells);
  for (const s of [...SITES, ...DRESSING]) {
    if (['beach-huts', 'beach-umbrella', 'canoe'].includes(s.piece)) bedIn(s, l.Y, cellOf, cells);
  }
  const { cover, rock } = l.paint();
  lay(cover, l);
  shelve(l, cover);
  const floorAt = (x, z) => l.Y[cellOf(x + 0.01, z + 0.01)] / 2;

  const pieces = [];
  /** Puts a piece down on the ground there, or with its foot at a height of its own. */
  const P = (piece, x, z, { set, turn, y } = {}) => {
    const over = y === undefined ? 0 : r3(y - floorAt(x, z));
    pieces.push({ piece, x, z, ...(over ? { y: over } : {}), ...(turn ? { turn } : {}), ...(set ? { set } : {}) });
  };
  for (const s of [...SITES, ...RIDES, ...DEEP, ...docks]) {
    let { set } = s;
    if (s.to) {
      const [X, Z, floor = floorAt(X, Z)] = s.to;
      const [dx, dz] = spin(X - s.x, Z - s.z, (4 - s.turn) % 4);
      set = { ...set, x: r2(dx), y: r2(floor + (s.piece === 'zip-tower' ? 0.3 : 0) - floorAt(s.x, s.z)), z: r2(dz) };
      if (s.piece === 'zip-tower' && !s.bare)
        P('zip-landing', X, Z, { turn: Math.abs(X - s.x) > Math.abs(Z - s.z) ? 1 : 0 });
    }
    P(s.piece, s.x, s.z, { ...s, set });
  }
  for (const { look, keys, w = 2.4, dip = 0.8 } of WALKS) {
    const [x, y, z] = keys[0];
    P('island-walk', x, z, {
      y,
      set: { look, w, dip, keys: keys.map(q => [r2(q[0] - x), r2(q[1] - y), r2(q[2] - z)]) },
    });
  }
  const busy = new Uint8Array(l.N);
  const dig = (piece, all) => {
    for (const { keys, ...set } of all) {
      for (const q of keys) q[1] ??= floorAt(q[0], q[2]);
      const line = keys.map(q => [q[0], q[2], q[1]]);
      for (const [c, x, z] of cells()) if (near(line, x, z).off < 7) busy[c] = 1;
      P(piece, 0, 0, { y: 0, set: { ...set, keys } });
    }
  };
  dig('cave', structuredClone(CAVES));
  dig('sea-cave', structuredClone(SEA_CAVES));
  for (const s of DRESSING) P(s.piece, s.x, s.z, s);
  const secrets = hide({ P, floorAt });
  standing(pieces, busy);
  torches(l.trails, (x, z) => {
    const c = cellOf(x, z);
    if (busy[c] || l.trail[c] || l.crag[c] || l.inland[c] < 2 || !Number.isNaN(l.wet[c])) return false;
    // None in the way of what drives off.
    if (RIDES.some(r => /cart|buggy/.test(r.piece) && Math.hypot(r.x - x, r.z - z) < 16)) return false;
    P('tiki-torch', x, z);
    for (const [n] of cells([x - 1.5, z - 1.5, x + 1.5, z + 1.5])) busy[n] = 1;
    return true;
  });
  keepClear(busy);
  const grown = grow({ ...l, cover, busy, P, floorAt });
  const rows = a => Array.from({ length: D }, (_, k) => a.subarray(k * W, k * W + W));
  const { water, falls } = waterOf(l.Y, l.wet);
  const drawn = {
    w: W,
    heights: pack(rows(l.Y)),
    cover: pack(rows(cover)),
    colours: NAMES_OF.map(n => COLOURS[n]),
    water,
    falls,
    rock: pack(rows(rock)),
    ...DRAWN,
  };
  return {
    level: {
      name: 'Parrot Keys',
      w: W,
      d: D,
      ground: ['#84c050', '#8dc958'],
      soil: '#a99c82',
      turf: '#6fa04c',
      palette: PALETTE,
      robots: { few: 8, normal: 16, lots: 24 },
      sheer: true,
      deep: true,
      undergrowth: Object.fromEntries([
        ['', 'meadow'],
        ...Object.entries(GROWS).flatMap(([h, a]) => a.map(n => [COLOURS[n], h])),
      ]),
      surroundings: horizon(SEA),
      pieces: [{ piece: 'drawn-land', x: 0, z: 0, set: drawn }, ...pieces],
    },
    places: PLACES.map(({ name, x, z, r, sea, like, n }) => ({ name, x, z, r, ...(sea ? { sea } : {}), like, n })),
    known: Object.fromEntries(PLACES.map(p => [p.name, p.known])),
    secrets,
    grown,
  };
}
