// Cinder Peak, southwest of Splashdown Island: an island that is one volcano, its crater broken open and a lake in it.
// `make()` works out all of it, the same every time, and gives the level and the places on its map. Nothing is written.
// The land is drawn in cinder/land.mjs, the sea bed in cinder/bed.mjs and what stands on them is in cinder/sites.mjs.
import { Kit, spin } from '../../engine/kit.ts';
import { pack } from '../../games/splashdown/pieces/country.ts';
import { pieceOf } from '../../games/splashdown/pieces/index.ts';
import '../../games/splashdown/pieces/cinder.ts';
import { bedIn, bridgeBanks, decks } from './props.mjs';
import { bedCover, seaBed } from './cinder/bed.mjs';
import { grow, settleFinds } from './cinder/growth.mjs';
import { BECK, CRATER, D, FLOWS, N, SEA, W, cellOf, cells, draw, lakeOff } from './cinder/land.mjs';
import { PLACES, SITES, TUBE } from './cinder/sites.mjs';
import { layWays } from './cinder/ways.mjs';
import { horizon } from './horizon.mjs';
import { clamp, fbm, hash, near, noise, smooth } from './sums.mjs';

const HW = W / 2;
const HD = D / 2;
const r2 = n => Math.round(n * 100) / 100;

const COLOURS = {
  ash: '#5b565c',
  ash2: '#68626a',
  basalt: '#3d3b45',
  basalt2: '#4a4752',
  clinker: '#584a4c',
  rust: '#96452c',
  rust2: '#b65a34',
  ochre: '#d08b3e',
  sulphur: '#e6c944',
  sand: '#4a4851',
  sand2: '#57545e',
  wet: '#393843',
  dune: '#8a9a4c',
  lush: '#55a844',
  lush2: '#469a45',
  wood: '#3f8a42',
  moss: '#86ae3e',
  meadow: '#86c750',
  straw: '#c2b45e',
  heath: '#8b944c',
  paddy: '#9fd256',
  paddy2: '#7fc24c',
  sinter: '#f0e6d4',
  sinter2: '#e2cfae',
  ring1: '#d4602c',
  ring2: '#f0a03a',
  ring3: '#f4d553',
  ring4: '#6cc9a0',
  dirt: '#8d6a50',
  dirt2: '#7d5d47',
  pave: '#77727c',
  pave2: '#6a6570',
  plaza: '#d8c3a0',
  plaza2: '#c9b18c',
  lava: '#2c2426',
  bed: '#5f6d74',
  sand3: '#5b6570',
  deepsand: '#4d5864',
  ooze: '#55685f',
  abyss: '#3c4652',
  abyss2: '#475160',
  searock: '#474b58',
  searock2: '#3b3f4b',
  coralsand: '#e6d9b4',
  weed: '#4f7a5c',
};
/** What comes up on each, as in engine/undergrowth.ts. */
const GROWS = {
  lush: ['lush', 'lush2', 'paddy'],
  woods: ['wood', 'moss'],
  meadow: ['meadow', 'paddy2'],
  heath: ['heath'],
  dune: ['dune'],
  dry: ['straw'],
  stones: ['ash', 'ash2', 'clinker', 'sand2'],
  path: ['dirt', 'dirt2'],
};
const NAMES = Object.keys(COLOURS);
const id = Object.fromEntries(NAMES.map((n, i) => [n, i + 1]));

/** Where each piece touches the ground, found by building it on its own, and the ground to level round it. */
function footprints() {
  return SITES.map(site => {
    const s = { turn: 0, ...site };
    const k = new Kit({ name: s.piece, w: 200, d: 200 });
    if (s.deck !== undefined) k.surface = () => -6;
    pieceOf(s.piece).build(k, s.set);
    s.parts = k.boxes
      .filter(b => !b.deco && b.y0 < 2.2 && b.y1 > 0.3)
      .map(b => {
        const [a, c] = spin(b.x0, b.z0, s.turn);
        const [p, q] = spin(b.x1, b.z1, s.turn);
        return [s.x + Math.min(a, p), s.z + Math.min(c, q), s.x + Math.max(a, p), s.z + Math.max(c, q), b.y1];
      });
    const own = s.pad;
    let foot;
    if (Array.isArray(own)) {
      const [hw, hd] = s.turn % 2 ? [own[1] / 2, own[0] / 2] : [own[0] / 2, own[1] / 2];
      const [ox, oz] = spin(own[2] ?? 0, own[3] ?? 0, s.turn);
      foot = [s.x + ox - hw, s.z + oz - hd, s.x + ox + hw, s.z + oz + hd];
    } else if (s.parts.length) foot = [0, 1, 2, 3].map(i => Math[i < 2 ? 'min' : 'max'](...s.parts.map(p => p[i])));
    else foot = [s.x - 1, s.z - 1, s.x + 1, s.z + 1];
    s.foot = [Math.floor(foot[0] - 0.4), Math.floor(foot[1] - 0.4), Math.ceil(foot[2] + 0.4), Math.ceil(foot[3] + 0.4)];
    s.flat = own !== false;
    return s;
  });
}

/** Whether a column is bare rock, and may be as steep as it likes. */
const cliffy = ({ crag, steep, inland, rocky }, c) => crag[c] || steep[c] || (inland[c] < 6 && rocky[c] > 0.45);

/** Into half metres, with no step in open ground too high to walk up. */
function inSteps(g) {
  const { inland, rocky, H, crag, wet, trail, lava } = g;
  const Y = new Int16Array(N);
  for (let c = 0; c < N; c++) Y[c] = inland[c] > 0 ? Math.round(H[c] * 2) : 0;
  const soft = c => !cliffy(g, c) && inland[c] > 0 && Number.isNaN(wet[c]);
  for (let t = 0; t < 60; t++) {
    let moved = false;
    const pull = (c, n) => {
      if (Y[c] > Y[n] + 1 && soft(c) && !trail[c] && !cliffy(g, n) && inland[n] > 0) {
        Y[c] = Y[n] + 1;
        moved = true;
      }
    };
    for (let c = W; c < N; c++) {
      if (c % W) pull(c, c - 1);
      pull(c, c - W);
    }
    for (let c = N - W - 1; c >= 0; c--) {
      if (c % W < W - 1) pull(c, c + 1);
      pull(c, c + W);
    }
    if (!moved) break;
  }
  // Sea cliffs in steps of their own.
  for (const [c, x, z] of cells()) {
    if (inland[c] > 0 && inland[c] < 6 && rocky[c] > 0.5 && !crag[c] && !trail[c] && !lava[c])
      Y[c] = Math.max(1, Y[c] - Math.round(3 * hash(Math.floor(x / 2), Math.floor(z / 2), 1301) * (1 - inland[c] / 6)));
  }
  return Y;
}

/** Level under whatever is built. Says which columns are built on. */
function levelled(g, Y, sites) {
  const { inland, crag, wet, trail, lava, steep } = g;
  const set = new Uint8Array(N);
  for (const s of [...sites].filter(s => s.flat)) {
    const lie = [];
    for (const [c] of cells(s.foot)) {
      if (Number.isNaN(wet[c])) lie.push(Y[c]);
    }
    if (!lie.length) continue;
    lie.sort((p, q) => p - q);
    const y = s.at === undefined ? lie[lie.length >> 1] : Math.round(s.at * 2);
    for (const [c] of cells(s.foot)) {
      if (!Number.isNaN(wet[c]) || lava[c] || inland[c] < 1) continue;
      Y[c] = y;
      set[c] = 1;
      steep[c] = crag[c] = 0;
    }
    // Eased for a few metres round it, so that it can be walked to from all sides.
    let ring = [...cells(s.foot)].map(q => q[0]);
    const seen = new Set(ring);
    for (let e = 1; e < (s.cut ? 2 : 9); e++) {
      const next = [];
      for (const c0 of ring) {
        for (const c of [c0 - 1, c0 + 1, c0 - W, c0 + W]) {
          if (seen.has(c) || set[c] || trail[c] || cliffy(g, c) || inland[c] < 1 || !Number.isNaN(wet[c]) || lava[c])
            continue;
          seen.add(c);
          Y[c] = clamp(Y[c], y - e, y + e);
          next.push(c);
        }
      }
      ring = next;
    }
  }
  return set;
}

/** The sea and its bed, and banks that hold in what water stands higher. */
function flooded(g, Y, set) {
  const { inland, rocky, crag, wet, lava } = g;
  const bed = seaBed(inland, rocky, cellOf);
  for (const [c, x, z] of cells()) {
    if (inland[c] <= 0) {
      Y[c] = Math.round(2 * bed.at(x, z));
      wet[c] = SEA;
    }
  }
  for (let c = W; c < N - W; c++) {
    if (Number.isNaN(wet[c]) && inland[c] > 0) {
      for (const n of [c - 1, c + 1, c - W, c + W]) {
        if (wet[n] > SEA && Y[c] / 2 < wet[n] && !lava[c]) Y[c] = Math.ceil(wet[n] * 2);
      }
    }
  }
  const lie = c => (inland[c] <= 0 ? -2 : Y[c]);
  const raised = fillHollows(Y, lie, wet, set, crag, lava);
  return { bed, raised };
}

/** What lies on open ground, by how high it is, how far from the sea and how much rain it gets. */
function openGround({ rocky, steep }, c, x, z, { y, d, ragged, rain, bare }) {
  const sandy = (1 - smooth(0.3, 0.6, rocky[c])) * 23 - d + 9 * ragged;
  const high = y + 9 * ragged - 9 * rain;
  if (d < 3 + 3 * ragged && rocky[c] > 0.5)
    return hash(Math.floor(x / 2), Math.floor(z / 2), 1325) < 0.5 ? id.basalt : id.basalt2;
  if (sandy > 5) return d < 2.5 ? id.wet : ragged > 0.24 ? id.sand2 : id.sand;
  if (sandy > -5 && rocky[c] < 0.5) return id.dune;
  if (steep[c] === 2) return ragged > 0.05 ? id.paddy : id.paddy2;
  if (bare < 4 + 6 * ragged - 2 * rain) return noise(x / 3, z / 3, 1327) > 0.62 ? id.rust : id.clinker;
  if (high > 40) return noise(x / 5, z / 5, 1329) > 0.7 ? id.clinker : ragged > 0 ? id.ash2 : id.ash;
  if (high > 31) return rain > 0.45 ? id.heath : ragged > 0.1 ? id.ash2 : id.straw;
  if (rain > 0.72) return ragged > 0.22 ? id.wood : ragged > -0.1 ? id.lush : id.lush2;
  if (rain > 0.42) return ragged > 0.2 ? id.lush : ragged > -0.25 ? id.meadow : id.moss;
  if (rain > 0.22) return ragged > 0.1 ? id.heath : ragged > -0.2 ? id.meadow : id.straw;
  return ragged > 0.18 ? id.ash2 : ragged > -0.1 ? id.straw : id.heath;
}

/** What all of it is covered with, and which rock shows in its sides. */
function covered(g, Y, sites) {
  const { inland, rocky, crag, wet, lava, steep } = g;
  const cover = new Uint8Array(N);
  const strata = new Uint8Array(N);
  const bare = new Float32Array(N).fill(99);
  spread(bare, c => crag[c] === 1 || crag[c] === 2 || lava[c], 26);
  const wetness = new Float32Array(N);
  for (const [c, x, z] of cells()) {
    const y = Y[c] / 2;
    const d = inland[c];
    const ragged = fbm(x, z, 24, 1311) * 0.6 + fbm(x, z, 7, 1313) * 0.55;
    // The wind brings its rain from the west and southwest, and drops it before it is over the top.
    const rain = smooth(-60, 110, -(x - CRATER.x) * 0.8 + (z - CRATER.z) * 0.62 + 40 * ragged + 12);
    wetness[c] = rain;
    let k = 0;
    if (d <= 0) {
      const stepUp = Math.max(
        ...[c - 1, c + 1, c - W, c + W].map(n => (n < 0 || n >= N || inland[n] > 0 ? 0 : (Y[n] - Y[c]) / -2)),
      );
      k = id[bedCover(x, z, y, stepUp, rocky[c])];
    } else if (lava[c]) k = id.lava;
    else if (!Number.isNaN(wet[c])) k = wet[c] === SEA ? id.coralsand : id.ring4;
    else if (crag[c] === 2) {
      strata[c] = 1;
      k = [id.rust, id.clinker, id.basalt2, id.rust2][Math.floor(hash(Math.round(y / 1.5), 7, 1321) * 4)];
    } else if (crag[c]) {
      strata[c] = 3;
      const s = hash(Y[c], Math.floor(x / 5) + Math.floor(z / 5) * 91, 1323);
      k = s < 0.45 ? id.basalt : s < 0.85 ? id.basalt2 : crag[c] === 3 && rain > 0.35 ? id.moss : id.clinker;
    } else {
      k = openGround(g, c, x, z, { y, d, ragged, rain, bare: bare[c] });
      if (steep[c] === 1) {
        k = hash(Math.floor(x / 2), Math.floor(z / 2), 1331) < 0.4 ? id.basalt2 : id.clinker;
        strata[c] = 3;
      }
      if (steep[c] === 2) strata[c] = 3;
      if (d < 7 && rocky[c] > 0.45) strata[c] = 3;
    }
    // What came down on Ashen Row, and never went away.
    const fall = Math.hypot((x - 84) / 34, (z - 84) / 30) + 0.45 * ragged;
    if (fall < 0.95 && !crag[c] && !lava[c] && d > 8)
      k = fall > 0.8 ? id.straw : noise(x / 4, z / 4, 1335) > 0.6 ? id.clinker : ragged > 0 ? id.ash2 : id.ash;
    cover[c] = k;
  }
  springsGround(cover, wet, inland, lava);
  paved(g, cover, sites);
  return { cover, strata, bare, rain: wetness };
}

/** The roads and tracks, and the paving round what is built. */
function paved({ inland, crag, wet, trail, lava }, cover, sites) {
  for (const [c, x, z] of cells()) {
    if (!trail[c] || !Number.isNaN(wet[c]) || lava[c] || crag[c]) continue;
    cover[c] =
      trail[c] === 1
        ? (Math.floor(x / 2) + Math.floor(z / 2)) & 1
          ? id.pave
          : id.pave2
        : noise(x / 2, z / 2, 1341) > 0.66
          ? id.dirt2
          : id.dirt;
  }
  for (const s of sites) {
    if (!s.floor) continue;
    const m = s.floor === true ? 1.5 : s.floor;
    const [a, b, c0, d0] = s.foot;
    for (const [c, x, z] of cells([a - m, b - m, c0 + m, d0 + m])) {
      if (Number.isNaN(wet[c]) && trail[c] !== 1 && inland[c] > 1 && !lava[c] && !crag[c])
        cover[c] = (Math.floor(x / 2) + Math.floor(z / 2)) & 1 ? id.plaza : id.plaza2;
    }
  }
}

/** The level itself, with all that stands on the land. */
function levelOf({ wet, flow }, Y, { cover, strata }, pieces) {
  const rows = a => Array.from({ length: D }, (_, k) => a.subarray(k * W, k * W + W));
  const { water, falls } = waters(Y, wet, flow);
  return {
    name: 'Cinder Peak',
    w: W,
    d: D,
    ground: ['#62ad46', '#6cb84d'],
    soil: '#3f3d47',
    turf: '#4b4550',
    lining: '#34323b',
    palette: {
      sky: '#3a93e6',
      fog: '#d3e6f2',
      sun: '#ffeecb',
      hemiSky: '#bcdcff',
      hemiGround: '#c2a79c',
      azimuth: 145,
      elevation: 46,
      deep: '#0d84b4',
      shallow: '#3fe3d0',
      disc: 1,
    },
    robots: { few: 8, normal: 16, lots: 24 },
    sheer: true,
    deep: true,
    undergrowth: Object.fromEntries([
      ['', 'meadow'],
      ...Object.entries(GROWS).flatMap(([h, l]) => l.map(n => [COLOURS[n], h])),
    ]),
    surroundings: horizon(SEA),
    pieces: [
      {
        piece: 'drawn-land',
        x: 0,
        z: 0,
        set: {
          w: W,
          heights: pack(rows(Y)),
          cover: pack(rows(cover)),
          colours: NAMES.map(n => COLOURS[n]),
          water,
          falls,
          rock: pack(rows(strata)),
          strata: [
            '#5a3a36',
            '#8a4630',
            '#443f49',
            '#a5583a',
            '#38353f',
            '#73403a',
            '#c07a45',
            '#4a4450',
            '#94502f',
            '#3d3a44',
          ],
          stone: ['#3f3d47', '#474551', '#3a3842', '#504d59', '#43404b', '#3c3a45', '#4b4855'],
        },
      },
      ...pieces,
    ],
  };
}

let made = null;
/** @returns {{ level: import('../../engine/level.ts').Level, places: object[], stops: object[], ways: object[] }} */
export function make() {
  made ??= build();
  return structuredClone(made);
}

function build() {
  const sites = footprints();
  const pads = sites
    .filter(s => s.flat)
    .map(({ foot: [a, b, c, d], at, skirt, late, cut }) => ({
      x: (a + c) / 2,
      z: (b + d) / 2,
      a: (c - a) / 2,
      b: (d - b) / 2,
      y: at,
      skirt,
      late,
      cut,
    }));
  const g = draw(pads, layWays);
  const Y = inSteps(g);
  const set = levelled(g, Y, sites);
  const crossings = bridges(g.ways);
  bridgeBanks([...sites, ...crossings], Y, cells);
  const { bed, raised } = flooded(g, Y, set);
  decks(sites, Y, cellOf, cells);
  for (const s of sites) if (s.piece === 'outrigger') bedIn(s, Y, cellOf, cells);
  const ground = covered(g, Y, sites);

  // ---- What stands on it
  const pieces = [];
  const floorAt = (x, z) => Y[cellOf(x + 0.01, z + 0.01)] / 2;
  const P = (piece, x, z, over, turn, y) =>
    pieces.push({
      piece,
      x,
      z,
      ...(y === undefined ? {} : { y: r2(y) }),
      ...(turn ? { turn } : {}),
      ...(over ? { set: over } : {}),
    });
  for (const s of sites) {
    let own = s.set;
    if (s.to) {
      // Measured from its own foot, the way it faces.
      const [X, Z, floor = floorAt(X, Z) + (s.mat ?? 0)] = s.to;
      const [dx, dz] = spin(X - s.x, Z - s.z, (4 - s.turn) % 4);
      own = { ...own, x: dx, y: r2(floor - (s.deck ?? floorAt(s.x, s.z))), z: dz };
    }
    P(
      s.piece,
      s.x,
      s.z,
      own,
      s.turn,
      s.on !== undefined ? s.on - floorAt(s.x, s.z) : s.deck === undefined ? s.y : s.deck - floorAt(s.x, s.z),
    );
  }
  P('lava-tube', 0, 0, { keys: TUBE, seed: 3 }, 0, -floorAt(0, 0));
  for (const s of bed.flats) P(s.piece, s.x, s.z, s.set, s.turn, s.y - floorAt(s.x, s.z) || undefined);
  // Keep the actual banks, including their irregular edges. Drawing a second channel from the centreline put
  // patches of lava on top of the roads, with walls of lava running down from them.
  for (const [i, flow] of FLOWS.entries()) {
    const bed = [];
    for (let c = 0; c < N; c++) {
      if (g.lava[c] !== i + 1) continue;
      const x = (c % W) - W / 2;
      const z = Math.floor(c / W) - D / 2;
      const last = bed.at(-1);
      if (last && last[1] === z && last[2] === x) last[2]++;
      else bed.push([x, z, x + 1]);
    }
    P('lava-flow', 0, 0, { keys: flow.keys.map(q => q.map(r2)), bed }, 0, -floorAt(0, 0));
  }
  for (const s of crossings) P(s.piece, s.x, s.z, s.set, s.turn, r2(s.deck - floorAt(s.x, s.z)));
  const stood = new Uint8Array(N);
  const extra = grow({ ...g, ...ground, Y, id, set, sites, stood, pieces, floorAt });
  pieces.push(...extra.pieces);
  const level = levelOf(g, Y, ground, pieces);
  settleFinds(level);

  const pick = ({ name, x, z, r, sea, like, n }) => ({ name, x, z, r, ...(sea ? { sea } : {}), like, n });
  return {
    level,
    places: PLACES.map(pick),
    ways: g.ways.map(w => ({ kind: w.kind, line: w.line.map(p => p.map(r2)), spans: w.spans })),
    notes: { raised, counts: extra.counts, sites: sites.map(({ piece, x, z, foot }) => ({ piece, x, z, foot })) },
  };
}

/** How far each column is from the nearest that is `of` what is asked. */
export function spread(far, of, most) {
  const q = [];
  for (let c = 0; c < N; c++) {
    if (of(c)) {
      far[c] = 0;
      q.push(c);
    }
  }
  for (let i = 0; i < q.length; i++) {
    const c = q[i];
    if (far[c] >= most) continue;
    for (const n of [c - 1, c + 1, c - W, c + W]) {
      if (n >= 0 && n < N && far[n] > far[c] + 1) {
        far[n] = far[c] + 1;
        q.push(n);
      }
    }
  }
}

/** White stone round everything hot, in rings of colour where the water cools. */
function springsGround(cover, wet, inland, lava) {
  const off = new Float32Array(N).fill(99);
  spread(off, c => inland[c] > 0 && wet[c] > SEA && !lava[c], 9);
  for (const [c, x, z] of cells([-60, -170, 116, 14])) {
    if (!Number.isNaN(wet[c]) || inland[c] < 1) continue;
    const q = off[c] + 1.6 * fbm(x, z, 5, 1351);
    const low = z < -122;
    if (q > (low ? 1.6 : lakeOff(x, z) < 8 ? 6 : 8)) continue;
    const y = id;
    cover[c] = low
      ? y.sand2
      : q < 1.3
        ? y.ring3
        : q < 2.2
          ? y.ring2
          : q < 3
            ? y.ring1
            : noise(x / 3, z / 3, 1353) > 0.6
              ? y.sinter2
              : y.sinter;
  }
}

/** Nowhere to be stuck: from any hollow there is a way out no higher than a jump. */
function fillHollows(Y, lie, wet, set, crag, lava) {
  const seen = new Uint8Array(N);
  const bins = [];
  let b = 0;
  const push = c => {
    const at = lie(c) + 40;
    (bins[at] ??= []).push(c);
    if (at < b) b = at;
  };
  for (let i = 0; i < W; i++) {
    for (const c of [i, N - 1 - i]) {
      if (!seen[c]) {
        seen[c] = 1;
        push(c);
      }
    }
  }
  let raised = 0;
  for (; b < bins.length;) {
    const c = bins[b]?.pop();
    if (c === undefined) {
      b++;
      continue;
    }
    for (const n of [c - 1, c + 1, c - W, c + W]) {
      if (n < 0 || n >= N || seen[n]) continue;
      seen[n] = 1;
      const least = lie(c) - (crag[n] || lava[n] ? 1 : 2);
      if (Y[n] < least && Number.isNaN(wet[n]) && !set[n]) {
        Y[n] = least;
        raised++;
      }
      push(n);
    }
  }
  return raised;
}

/** A bridge wherever a way goes over water or lava. */
function bridges(ways) {
  const crossings = [];
  for (const { kind, w, line, spans } of ways) {
    for (const { of, a, b, y } of spans) {
      const [p, q] = [line[a], line[b]];
      const alongX = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]);
      const x = Math.round((p[0] + q[0]) / 2);
      const z = Math.round((p[1] + q[1]) / 2);
      const l = Math.ceil(Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])) / 2) * 2 + 4;
      if (kind === 'trail' && of === 'water') continue;
      crossings.push({
        piece: of === 'lava' ? 'basalt-bridge' : 'log-bridge',
        x,
        z,
        set: { l: Math.min(34, l), w: w + 1 },
        turn: alongX ? 0 : 1,
        // The last half-metre of river bank is higher than the water alongside it. Sit the timbers proud of it.
        deck: of === 'water' ? y + 0.08 : y,
      });
    }
  }
  return crossings;
}

/** Still and running water, in as few strips as cover it, and white water where it steps down. */
function waters(Y, wet, flow) {
  const done = new Uint8Array(N);
  const water = [];
  const falls = [];
  const DIR = [null, [0.707, -0.707], [0.707, -0.707], [0.1, -0.995]];
  const keyOf = c => (Number.isNaN(wet[c]) ? null : wet[c] * 100 + flow[c]);
  for (let c = 0; c < N; c++) {
    const key = keyOf(c);
    if (key === null || done[c]) continue;
    const y = wet[c];
    const need = n => !done[n] && keyOf(n) === key;
    const may = n => keyOf(n) === key || (Number.isNaN(wet[n]) && Y[n] / 2 >= y);
    let x0 = c % W;
    let x1 = x0 + 1;
    let z0 = Math.floor(c / W);
    let z1 = z0 + 1;
    const ok = (a, b, p, q) => {
      let n = 0;
      for (let k = b; k < q; k++) {
        for (let i = a; i < p; i++) {
          if (!may(k * W + i)) return false;
          if (need(k * W + i)) n++;
        }
      }
      return n > 0 && n >= (p - a) * (q - b) * 0.12;
    };
    for (let grown = true; grown;) {
      grown = false;
      if (x1 < W && ok(x1, z0, x1 + 1, z1)) grown = !!++x1;
      if (z1 < D && ok(x0, z1, x1, z1 + 1)) grown = !!++z1;
      if (x0 > 0 && ok(x0 - 1, z0, x0, z1)) {
        x0--;
        grown = true;
      }
    }
    for (let k = z0; k < z1; k++) {
      for (let i = x0; i < x1; i++) {
        if (keyOf(k * W + i) === key) done[k * W + i] = 1;
      }
    }
    const q = [x0 - HW, z0 - HD, x1 - HW, z1 - HD, y];
    if (flow[c]) {
      const cx = (q[0] + q[2]) / 2;
      const cz = (q[1] + q[3]) / 2;
      const m = near(BECK, cx, cz);
      const px = m.p[0] + (m.q[0] - m.p[0]) * m.u;
      const pz = m.p[1] + (m.q[1] - m.p[1]) * m.u;
      const [dx, dz] = DIR[flow[c]];
      q.push(dx, dz, r2((pz - cz) * dx - (px - cx) * dz));
    }
    water.push(q);
  }
  for (let c = W; c < N - W; c++) {
    if (!(wet[c] > SEA)) continue;
    for (const [n, dx, dz] of [
      [c + 1, 1, 0],
      [c - 1, -1, 0],
      [c + W, 0, 1],
      [c - W, 0, -1],
    ]) {
      const e = wet[c] - wet[n];
      const x = (c % W) + 0.5 - HW;
      const z = Math.floor(c / W) + 0.5 - HD;
      if (e > 0.1 && e < 1)
        falls.push([x + dx * 0.55, z + dz * 0.55, dx ? 0.34 : 1, dz ? 0.34 : 1, wet[n] - 0.05, e + 0.1].map(r2));
      // Where it goes over a shelf it comes down in sheets, in front of the rock.
      else if (e > 2)
        falls.push([x + dx * 0.7, z + dz * 0.7, dx ? 0.4 : 1.02, dz ? 0.4 : 1.02, wet[n] - 0.1, e + 0.16].map(r2));
    }
  }
  return { water, falls };
}
