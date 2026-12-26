// Lantern Express's outer districts: a mountain shrine pagoda, an inn, a freight shed, a torii and tea terraces.
import { type Kit, type Rect, cut, door, win } from '../../../engine/kit.ts';
import { GOLD } from '../../../engine/pieces/parts.ts';
import { colour } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const TILE = '#29344f';
const TILE2 = '#34405f';
const EAVE = '#1c2337';
const VERM = '#d9432b';
const VERM2 = '#a8321f';
const PLASTER = '#f1dfbd';
const WOOD = '#a06b3c';
const DARK = '#5a3826';
const BEAM = '#3f281d';
const STONE = '#a9a397';
const STONE2 = '#c7c0af';
const PAPER = '#fff1d2';
const RED = '#ee5631';
const CREAM = '#ffd98e';
const TASSEL = '#b81f2c';
const WHITE = '#f6f2e6';
const INK = '#1d1a22';
const JADE = '#2f6a5d';
const TATAMI = '#cfc98e';
const TATAMI2 = '#6f703f';
const ROPE = '#d8bf73';
const TEA = '#2c6236';
const TEA2 = '#3b7d40';
const TEA3 = '#86c45a';
const INDIGO = '#2b3f74';
const IRON = '#585c66';
const GLOW = { glow: true };
const both = [-1, 1] as const;

/**
 * A ribbed paper lantern with its middle at x, y, z: ink caps, a tassel that sways and, if `top` is above it, a cord up
 * to there. Lit at night unless `lit` is false.
 */
function chochin(k: Kit, x: number, y: number, z: number, { s = 1, c = RED, lit = true, top = 0 } = {}) {
  const w = 0.5 * s;
  const h = 0.66 * s;
  const cap = 0.08 * s;
  k.deco(w, h * 0.56, w, c, x, y - h * 0.28, z, GLOW);
  k.deco(w * 0.82, h * 0.22, w * 0.82, c, x, y + h * 0.28, z, GLOW);
  k.deco(w * 0.82, h * 0.22, w * 0.82, c, x, y - h / 2, z, GLOW);
  for (const j of [-0.17, 0, 0.17]) k.deco(w + 0.02, 0.025 * s, w + 0.02, '#8a3a22', x, y + j * h, z);
  k.deco(w * 0.6, cap, w * 0.6, INK, x, y + h / 2, z);
  k.deco(w * 0.6, cap, w * 0.6, INK, x, y - h / 2 - cap, z);
  k.deco(0.08 * s, 0.34 * s, 0.08 * s, TASSEL, x, y - h / 2 - cap - 0.34 * s, z, { breeze: 0.5 });
  if (top > y + h / 2 + cap) k.deco(0.04, top - y - h / 2 - cap, 0.04, INK, x, y + h / 2 + cap, z);
  if (lit) k.lamps.push({ x, y, z, i: 5, night: true });
}

/**
 * Eaves that sweep up at the four corners of a w by d roof whose eave is at y, tipped in gold, with a bell under each.
 */
function sweeps(k: Kit, w: number, d: number, y: number, l = 1.5, bells = true) {
  for (const sx of both) {
    for (const sz of both) {
      const cx = (sx * w) / 2;
      const cz = (sz * d) / 2;
      k.deco(l, 0.16, 0.4, EAVE, cx - sx * (l / 2 + 0.04), y + 0.1, cz - sz * 0.2, { rz: sx * 0.3 });
      k.deco(0.4, 0.16, l, EAVE, cx - sx * 0.2, y + 0.1, cz - sz * (l / 2 + 0.04), { rx: -sz * 0.3 });
      k.deco(0.2, 0.24, 0.2, GOLD, cx - sx * 0.12, y + 0.16 + 0.14 * l, cz - sz * 0.12);
      if (!bells) continue;
      k.deco(0.03, 0.2, 0.03, INK, cx - sx * 0.45, y - 0.3, cz - sz * 0.45);
      k.deco(0.16, 0.2, 0.16, GOLD, cx - sx * 0.45, y - 0.5, cz - sz * 0.45);
    }
  }
}

type RoofOf = {
  w: number;
  d: number;
  y: number;
  n?: number;
  rise?: number;
  top?: number;
  hole?: Rect;
  gable?: boolean;
  ridge?: boolean;
  bells?: boolean;
};
/**
 * A roof of ink-blue tiles round 0, 0 whose eave is at y: a thin eave, then n courses that step in fastest at the
 * bottom, so it steepens towards the top. A hipped roof closes to `top` across its short side; a gable runs along x,
 * with plaster ends. `hole` leaves a well through it. Nobody is meant on it. Returns the height of its top.
 */
function roof(
  k: Kit,
  { w, d, y, n = 4, rise = 0.3, top = 0.8, hole, gable = false, ridge = true, bells = true }: RoofOf,
) {
  const put = (a: number, b: number, y0: number, h: number, c: string, deco = false) => {
    const r: Rect = [-a / 2, -b / 2, a / 2, b / 2];
    for (const [x0, z0, x1, z1] of hole ? cut(r, [hole]) : [r])
      k.span(x0, y0, z0, x1, y0 + h, z1, c, deco ? { deco: true } : { off: true });
  };
  put(w, d, y, 0.18, EAVE);
  put(w - 0.6, d - 0.6, y - 0.12, 0.12, WOOD, true);
  const inset = (Math.min(w, d) - top) / 2;
  let at = y + 0.18;
  let a = w;
  let b = d;
  for (let i = 1; i <= n; i++) {
    const s = inset * (1 - ((n - i) / n) ** 2);
    a = gable ? w : w - 2 * s;
    b = d - 2 * s;
    put(a, b, at, rise, i % 2 ? TILE : TILE2);
    if (gable && b > 1.2) {
      for (const e of both) k.deco(0.05, rise, b - 1, PLASTER, e * (w / 2 + 0.025), at, 0);
    }
    at += rise;
  }
  if (gable) {
    for (const e of both) {
      k.deco(0.07, 0.18, d - 2.4, DARK, e * (w / 2 + 0.035), y + 0.18, 0);
      k.deco(0.07, at - y - 0.6, 0.2, DARK, e * (w / 2 + 0.035), y + 0.18, 0);
    }
  }
  sweeps(k, w, d, y, Math.min(1.5, d / 6), bells);
  if (ridge) {
    const along = a >= b;
    const l = Math.max(a, b) + 0.1;
    k.deco(along ? l : 0.36, 0.2, along ? 0.36 : l, EAVE, 0, at, 0);
    for (const e of both) {
      const u = e * (l / 2 - 0.2);
      const x = along ? u : 0;
      const z = along ? 0 : u;
      k.deco(0.42, 0.46, 0.42, EAVE, x, at, z);
      k.deco(0.2, 0.22, 0.2, GOLD, x, at + 0.46, z);
    }
  }
  return at;
}

/**
 * A stone fox sitting at x, y, z, looking south (f = 1) or north (-1), with a red bib and a gold jewel in its mouth.
 */
function fox(k: Kit, x: number, y: number, z: number, f = 1, s = 1) {
  const p = (w: number, h: number, d: number, c: string, dy: number, dz: number, dx = 0, o = {}) =>
    k.deco(w * s, h * s, d * s, c, x + dx * s, y + dy * s, z + dz * s * f, o);
  p(0.44, 0.48, 0.56, WHITE, 0, -0.04);
  p(0.32, 0.44, 0.3, WHITE, 0.4, 0.1);
  p(0.32, 0.28, 0.3, WHITE, 0.8, 0.14);
  p(0.13, 0.12, 0.22, WHITE, 0.82, 0.36);
  for (const e of both) {
    p(0.09, 0.2, 0.08, WHITE, 1.08, 0.1, e * 0.1);
    p(0.05, 0.05, 0.02, INK, 0.94, 0.3, e * 0.08);
  }
  p(0.36, 0.22, 0.05, VERM, 0.5, 0.26);
  p(0.14, 0.62, 0.16, WHITE, 0.24, -0.38, 0, { rx: -f * 0.35 });
  p(0.1, 0.1, 0.1, GOLD, 0.84, 0.5);
}

/** A stone lantern, its light in a little firebox. */
function toro(k: Kit, x: number, z: number) {
  k.off(0.7, 0.25, 0.7, STONE, x, 0, z);
  k.off(0.3, 1, 0.3, STONE2, x, 0.25, z);
  k.off(0.66, 0.16, 0.66, STONE, x, 1.25, z);
  k.off(0.5, 0.45, 0.5, STONE2, x, 1.41, z);
  k.deco(0.52, 0.24, 0.3, CREAM, x, 1.52, z, GLOW);
  k.deco(0.3, 0.24, 0.52, CREAM, x, 1.52, z, GLOW);
  k.off(1, 0.22, 1, STONE, x, 1.86, z);
  k.off(0.6, 0.14, 0.6, STONE, x, 2.08, z);
  k.deco(0.2, 0.22, 0.2, STONE2, x, 2.22, z);
  k.lamps.push({ x, y: 1.64, z: z + 0.4, i: 4, night: true });
}

/** A gold temple bell with its lip at y. */
function bell(k: Kit, x: number, y: number, z: number, s = 1) {
  k.deco(0.1 * s, 0.2 * s, 0.1 * s, GOLD, x, y + 0.66 * s, z);
  k.deco(0.36 * s, 0.14 * s, 0.36 * s, GOLD, x, y + 0.52 * s, z);
  k.deco(0.52 * s, 0.42 * s, 0.52 * s, GOLD, x, y + 0.1 * s, z);
  k.deco(0.64 * s, 0.1 * s, 0.64 * s, '#d9a531', x, y, z);
  k.deco(0.14 * s, 0.14 * s, 0.14 * s, BEAM, x, y - 0.12 * s, z);
}

/** Four bars round the outside of a w by d box, at y and h high. */
function band(k: Kit, w: number, d: number, y: number, h: number, c: string, t = 0.06) {
  for (const s of both) {
    k.deco(w + 2 * t, h, t, c, 0, y, (s * (d + t)) / 2);
    k.deco(t, h, d, c, (s * (w + t)) / 2, y, 0);
  }
}

/**
 * A storey of the pagoda's tower above the first: plaster between vermilion posts, a lattice door on each face and
 * green brackets under the eaves. Nobody gets in.
 */
function storey(k: Kit, s: number, y: number, h: number) {
  k.off(s, h, s, PLASTER, 0, y, 0);
  for (const i of both) {
    for (const j of both) k.deco(0.34, h, 0.34, VERM, i * (s / 2 - 0.15), y, j * (s / 2 - 0.15));
  }
  band(k, s, s, y + h - 0.5, 0.28, VERM);
  band(k, s, s, y + 0.05, 0.12, VERM);
  k.deco(s + 0.5, 0.24, s + 0.5, JADE, 0, y + h - 0.22, 0);
  for (const i of both) {
    k.deco(s * 0.36, h * 0.56, 0.06, VERM2, 0, y + 0.22, i * (s / 2 + 0.03));
    k.deco(0.06, h * 0.56, s * 0.36, VERM2, i * (s / 2 + 0.03), y + 0.22, 0);
    for (const j of both) {
      k.deco(0.1, 0.1, 0.04, GOLD, j * s * 0.09, y + 0.22 + h * 0.3, i * (s / 2 + 0.07));
      k.deco(0.04, 0.1, 0.1, GOLD, i * (s / 2 + 0.07), y + 0.22 + h * 0.3, j * s * 0.09);
    }
    // A little balcony rail round the base, on the roof below.
    const edge = s / 2 + 0.32;
    for (const j of both) k.deco(0.09, 0.42, 0.09, VERM, i * edge, y, j * edge);
    k.deco(0.09, 0.42, 0.09, VERM, 0, y, i * edge);
    k.deco(0.09, 0.42, 0.09, VERM, i * edge, y, 0);
    k.deco(s + 0.7, 0.07, 0.07, VERM, 0, y + 0.42, i * edge);
    k.deco(0.07, 0.07, s + 0.7, VERM, i * edge, y + 0.42, 0);
  }
}

/** The gold spire on top: base, bowl, nine rings, a flame and a jewel. About 8 m. */
function sorin(k: Kit, y: number) {
  k.off(1.3, 0.4, 1.3, GOLD, 0, y, 0);
  k.off(1, 0.35, 1, '#d9a531', 0, y + 0.4, 0);
  k.off(0.3, 6.6, 0.3, '#c99a33', 0, y + 0.75, 0);
  for (let i = 0; i < 9; i++) k.deco(0.95 - i * 0.04, 0.14, 0.95 - i * 0.04, GOLD, 0, y + 1.1 + i * 0.5, 0);
  const f = y + 5.75;
  k.deco(1.1, 0.8, 0.06, GOLD, 0, f, 0);
  k.deco(0.06, 0.8, 1.1, GOLD, 0, f, 0);
  for (const s of both) {
    k.deco(0.26, 0.6, 0.06, GOLD, s * 0.38, f + 0.62, 0, { rz: -s * 0.45 });
    k.deco(0.06, 0.6, 0.26, GOLD, 0, f + 0.62, s * 0.38, { rx: s * 0.45 });
  }
  k.deco(0.44, 0.5, 0.44, '#ffe27a', 0, y + 7, 0, GLOW);
  k.deco(0.12, 0.6, 0.12, GOLD, 0, y + 7.5, 0);
}

/** A festival banner on a pole, its cloth to the side `out` (1 east, -1 west). */
function nobori(k: Kit, x: number, z: number, out: number, c: string) {
  k.off(0.14, 5.2, 0.14, BEAM, x, 0, z);
  k.deco(1, 0.07, 0.07, BEAM, x + out * 0.48, 4.9, z);
  k.deco(0.8, 3.4, 0.04, c, x + out * 0.5, 1.5, z, { breeze: 0.35 });
  k.deco(0.36, 0.36, 0.05, WHITE, x + out * 0.5, 3.9, z, { breeze: 0.35, rz: Math.PI / 4 });
  for (const e of both) k.deco(0.08, 0.18, 0.05, WHITE, x + out * 0.5 + e * 0.12, 4.18, z, { breeze: 0.35 });
}

/**
 * A five-tier shrine pagoda, 16 m square at the eaves and about 26 m to the jewel. The ground floor is an open hall on
 * a stone plinth half a metre high, with an altar round the heart pillar and screens to crouch behind. Stairs inside,
 * by the west wall, climb to a railed balcony at 4 m round a shrine room where the festival bell belongs.
 */
piece('Landmarks', 'ground', 'Hill pagoda', {}, k => {
  const G = 0.5;
  const DECK = 4;
  const ROOM = DECK + 2.8;
  const slab: Rect = [-5.6, -5.6, 5.6, 5.6];
  const well: Rect = [-4.2, -2.1, -3, 2.1];
  k.box(13, 0.25, 13, STONE, 0, 0, 0);
  k.box(11.8, 0.25, 11.8, STONE2, 0, 0.25, 0);
  // Twelve vermilion pillars round the open hall, beams between them and gold where they meet.
  const P = [-4.5, -1.5, 1.5, 4.5];
  for (const a of P) {
    for (const b of P) {
      if (Math.abs(a) === 4.5 || Math.abs(b) === 4.5) {
        k.off(0.5, DECK - 0.2 - G, 0.5, VERM, a, G, b);
        k.deco(0.7, 0.2, 0.7, BEAM, a, G, b);
        k.deco(0.62, 0.14, 0.62, GOLD, a, DECK - 0.6, b);
      }
    }
  }
  band(k, 8.5, 8.5, DECK - 0.5, 0.3, VERM2, 0.5);
  // Lattice screens in the corner bays of the back and sides. The front is open.
  for (const a of [-3, 3]) {
    k.off(2.5, 1, 0.16, WOOD, a, G, -4.5);
    k.deco(2.6, 0.08, 0.26, GOLD, a, G + 1, -4.5);
    for (const s of both) {
      k.off(0.16, 1, 2.5, WOOD, s * 4.5, G, a);
      k.deco(0.26, 0.08, 2.6, GOLD, s * 4.5, G + 1, a);
    }
  }
  // The heart pillar rises through an altar with four little foxes keeping it.
  k.off(0.9, DECK - 0.2 - G, 0.9, VERM2, 0, G, 0);
  for (const y of [1.8, 2.8]) k.deco(0.98, 0.1, 0.98, GOLD, 0, y, 0);
  k.off(2.6, 0.9, 2.6, DARK, 0, G, 0);
  k.deco(2.76, 0.1, 2.76, GOLD, 0, G + 0.86, 0);
  for (const i of both) {
    for (const j of both) fox(k, i * 0.95, G + 0.96, j * 0.95, j, 0.45);
  }
  for (const i of both) {
    k.deco(0.3, 0.3, 0.5, ROPE, i * 0.85, G + 0.96, 0);
    k.deco(0.12, 0.3, 0.12, WHITE, 0, G + 0.96, i * 0.85);
  }
  // A straw rope with paper streamers across the front bay.
  k.deco(3, 0.22, 0.22, ROPE, 0, 3.15, 4.5);
  k.deco(1.2, 0.34, 0.3, ROPE, 0, 3.05, 4.5);
  for (const x of [-1, -0.35, 0.35, 1]) {
    k.deco(0.14, 0.32, 0.03, WHITE, x, 2.85, 4.6, { breeze: 0.6 });
    k.deco(0.14, 0.22, 0.03, WHITE, x + 0.07, 2.65, 4.62, { breeze: 0.8 });
  }
  // Up to the balcony.
  k.stairs(-3.6, G, 1.8, 1.2, 7, 'n', WOOD, 0.5, 0.6);
  k.slab(slab, DECK, WOOD, [well], 0.2);
  k.railing(slab, DECK, [], 0.85, VERM);
  band(k, 10.84, 10.84, DECK + 0.85, 0.05, GOLD, 0.2);
  for (const [x, z] of [
    [-2.7, 2.7],
    [2.7, 2.7],
    [2.7, -2.7],
    [-2.7, -2.7],
  ])
    chochin(k, x, DECK - 0.85, z, { top: DECK - 0.2 });
  // Silk screens on the platform side keep the balcony from overlooking the flags.
  for (const s of both) {
    k.off(5.5, 1.35, 0.12, INDIGO, s * 2.75, DECK + 0.85, 5.52);
    k.off(0.12, 1.35, 9, INDIGO, s * 5.52, DECK + 0.85, 1);
    for (const x of [0.1, 2.75, 5.45]) k.deco(0.12, 1.58, 0.2, VERM, s * x, DECK + 0.8, 5.52);
    k.deco(0.55, 0.55, 0.04, GOLD, s * 2.75, DECK + 1.25, 5.65, { rz: Math.PI / 4 });
  }
  // The first roof skirts the balcony.
  roof(k, { w: 15.8, d: 15.8, y: 3, n: 3, rise: 0.25, top: 11.6, hole: slab, ridge: false });
  for (const i of both) {
    for (const j of both) chochin(k, i * 7, 2.35, j * 7, { c: CREAM, lit: false, top: 2.88 });
  }
  // The shrine room: doors north, south and east, a window over the stairs.
  k.wall('x', 0, -2.6, 5.6, 2.8, [door(0, 1.6, 2.3)], PLASTER, DECK, 0.4, VERM);
  k.wall('x', 0, 2.6, 5.6, 2.8, [door(0, 1.6, 2.3)], PLASTER, DECK, 0.4, VERM);
  k.wall('z', 2.6, 0, 4.8, 2.8, [door(0, 1.6, 2.3)], PLASTER, DECK, 0.4, VERM);
  k.wall('z', -2.6, 0, 4.8, 2.8, [win(0, 1.2)], PLASTER, DECK, 0.4, VERM);
  for (const i of both) {
    for (const j of both) k.deco(0.5, 2.8, 0.5, VERM, i * 2.6, DECK, j * 2.6);
  }
  k.deco(5.66, 0.3, 5.66, VERM, 0, ROOM - 0.3, 0);
  // Two foxes watch the empty bell frame. A torn end of red cord still hangs from its beam.
  for (const s of both) {
    k.off(0.2, 2.1, 0.2, VERM, s * 0.8, DECK, 0);
    k.deco(0.3, 0.12, 0.3, GOLD, s * 0.8, DECK + 2.1, 0);
  }
  k.deco(1.9, 0.18, 0.22, BEAM, 0, DECK + 1.95, 0);
  k.deco(0.04, 0.35, 0.04, INK, 0, DECK + 1.6, 0);
  for (const s of both) k.deco(0.05, 0.22, 0.05, TASSEL, s * 0.04, DECK + 1.41, 0, { rz: s * 0.32, breeze: 0.5 });
  k.deco(1.2, 0.06, 0.85, VERM, 0, DECK, 0);
  k.deco(0.9, 0.07, 0.56, GOLD, 0, DECK, 0);
  k.off(0.5, 0.7, 1.8, VERM2, -1.9, DECK, 0);
  k.deco(0.6, 0.06, 1.9, GOLD, -1.9, DECK + 0.7, 0);
  for (const s of both) fox(k, -1.9, DECK + 0.76, s * 0.6, s, 0.4);
  k.lamp(1.4, ROOM - 0.5, 1.4, 4);
  for (const i of both) {
    for (const j of both)
      chochin(k, i * 4.55, ROOM - 0.75, j * 4.55, { top: ROOM - 0.12, c: i * j > 0 ? RED : CREAM, lit: i * j > 0 });
  }
  // Four more tiers, each narrower, up to the spire.
  let y = roof(k, { w: 13.6, d: 13.6, y: ROOM, n: 4, top: 5.8, ridge: false });
  for (const [s, h, eave, next] of [
    [5, 1.9, 12.4, 4.4],
    [4.4, 1.8, 11.2, 3.8],
    [3.8, 1.7, 10, 0],
  ]) {
    storey(k, s, y, h);
    y = roof(k, { w: eave, d: eave, y: y + h, n: next ? 4 : 6, top: next ? next + 0.8 : 1.4, ridge: false });
  }
  sorin(k, y);
  // At the foot: stone lanterns, guardian foxes, banners and sake casks.
  for (const s of both) {
    toro(k, s * 4.8, 7.3);
    k.off(0.9, 1, 0.9, STONE, s * 2.2, 0, 7.3);
    k.deco(1, 0.12, 1, STONE2, s * 2.2, 0.88, 7.3);
    fox(k, s * 2.2, 1, 7.3);
    nobori(k, s * 6.9, 7.3, -s, s < 0 ? VERM : '#28407a');
  }
  for (const [n, y0] of [
    [3, 0],
    [2, 0.75],
  ]) {
    k.off(n * 0.8, 0.75, 0.8, '#efe3c4', 0, y0, -7);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.8;
      k.deco(0.5, 0.4, 0.03, i % 2 ? VERM : INDIGO, x, y0 + 0.17, -7.41);
      k.deco(0.2, 0.2, 0.03, GOLD, x, y0 + 0.27, -7.43);
      k.deco(0.76, 0.06, 0.82, ROPE, x, y0 + 0.62, -7);
    }
  }
});

/** Vertical slats across an opening in a wall along x at z, from y0 to y1. */
function slats(k: Kit, at: number, w: number, z: number, y0: number, y1: number, c = DARK) {
  const n = Math.round(w / 0.24);
  for (let i = 1; i < n; i++) k.deco(0.05, y1 - y0, 0.05, c, at - w / 2 + (i * w) / n, y0, z);
}
/** A short split curtain hanging from `top` in a doorway along x, swaying. */
function noren(k: Kit, x: number, z: number, w: number, top: number, c: string) {
  k.deco(w + 0.2, 0.06, 0.06, DARK, x, top - 0.06, z);
  for (let i = 0; i < 4; i++)
    k.deco(w / 4 - 0.04, 0.8, 0.03, c, x - w / 2 + (w / 4) * (i + 0.5), top - 0.86, z, { breeze: 0.4 });
  k.deco(0.3, 0.3, 0.04, WHITE, x, top - 0.62, z, { breeze: 0.4, rz: Math.PI / 4 });
}
/** A low table with a tea set and a cushion each side. */
function tea(k: Kit, x: number, y: number, z: number, cushion: string) {
  k.off(1.4, 0.34, 0.9, DARK, x, y, z);
  k.deco(0.5, 0.03, 0.34, '#2b2b2b', x, y + 0.34, z);
  k.deco(0.2, 0.15, 0.2, '#3b3e44', x, y + 0.37, z);
  k.deco(0.08, 0.04, 0.14, '#3b3e44', x + 0.14, y + 0.45, z);
  for (const s of both) {
    k.deco(0.08, 0.08, 0.08, WHITE, x + s * 0.45, y + 0.34, z + 0.15);
    k.deco(0.6, 0.08, 0.6, cushion, x, y, z + s * 0.85);
  }
}
/** A paper floor lamp that lights a room. */
function andon(k: Kit, x: number, y: number, z: number) {
  for (const i of both) {
    for (const j of both) k.deco(0.04, 0.85, 0.04, DARK, x + i * 0.18, y, z + j * 0.18);
  }
  k.deco(0.34, 0.5, 0.34, PAPER, x, y + 0.3, z, GLOW);
  k.lamps.push({ x, y: y + 0.6, z, i: 4 });
}

/**
 * A two-storey inn, exactly 12 by 10 to its eaves. Dark timber below and plaster above, with slatted windows. Front
 * door south, back door north, both hung with `c` curtains. Stairs up by the west wall; tatami, tea and an alcove
 * inside.
 */
piece('Buildings', 'ground', 'Ryokan', { c: colour('#2d4c8c') }, (k, { c }) => {
  const UP = 3;
  const TOP = 6;
  const well: Rect = [-5, -1.2, -3.2, 2.4];
  for (const f of [0, 1]) {
    const y = f * UP;
    const wall = f ? PLASTER : DARK;
    k.wall(
      'x',
      0,
      4.2,
      10.8,
      3,
      f ? [win(-3.4, 1.8), win(0, 1.8), win(3.4, 1.8)] : [door(0, 1.8, 2.3), win(-3.4, 1.6), win(3.4, 1.6)],
      wall,
      y,
      0.4,
      WOOD,
    );
    k.wall('x', 0, -4.2, 10.8, 3, f ? [win(-3.2), win(3.4)] : [door(2.6, 1.6, 2.3), win(-2.6)], wall, y, 0.4, WOOD);
    k.wall('z', 5.2, 0, 8, 3, [win(-2, 1.4), win(2, 1.4)], wall, y, 0.4, WOOD);
    k.wall('z', -5.2, 0, 8, 3, [win(-2.4, 1.4)], wall, y, 0.4, WOOD);
  }
  for (const i of both) {
    for (const j of both) k.deco(0.5, TOP, 0.5, BEAM, i * 5.2, 0, j * 4.2);
  }
  band(k, 10.8, 8.8, 0, 0.25, STONE);
  band(k, 10.8, 8.8, 2.82, 0.2, BEAM);
  band(k, 10.8, 8.8, TOP - 0.3, 0.3, BEAM);
  // Slatted lattice in the ground windows, a little rail across those above.
  for (const x of [-3.4, 3.4]) slats(k, x, 1.6, 4.2, 1.1, 2.2);
  slats(k, -2.6, 1.5, -4.2, 1.1, 2.2);
  for (const x of [-3.4, 0, 3.4]) {
    k.deco(1.8, 0.06, 0.08, DARK, x, UP + 1.45, 4.42);
    for (const u of [-0.6, -0.2, 0.2, 0.6]) k.deco(0.05, 0.35, 0.05, DARK, x + u, UP + 1.1, 4.42);
  }
  // A pent roof between the storeys and the main hipped roof, both to 12 by 10.
  const walls: Rect = [-5.4, -4.4, 5.4, 4.4];
  for (const [w, d, y, h, col] of [
    [12, 10, 2.95, 0.14, EAVE],
    [11.4, 9.4, 3.09, 0.2, TILE],
  ] as const) {
    for (const [x0, z0, x1, z1] of cut([-w / 2, -d / 2, w / 2, d / 2], [walls]))
      k.span(x0, y, z0, x1, y + h, z1, col, { off: true });
  }
  sweeps(k, 12, 10, 2.95, 0.8, false);
  roof(k, { w: 12, d: 10, y: TOP, n: 6, rise: 0.34, top: 0.8 });
  // Its front: a signboard, curtains, lanterns.
  k.deco(2.6, 0.48, 0.08, DARK, 0, 2.46, 4.45);
  for (const y of [2.44, 2.92]) k.deco(2.7, 0.05, 0.1, GOLD, 0, y, 4.45);
  for (const x of [-0.7, 0, 0.7]) k.deco(0.26, 0.28, 0.03, GOLD, x, 2.56, 4.5);
  noren(k, 0, 4.5, 1.8, 2.28, c);
  noren(k, 2.6, -4.5, 1.6, 2.28, c);
  for (const s of both) chochin(k, s * 1.45, 2.15, 4.7, { s: 1.1, top: 2.95 });
  chochin(k, 1.35, 2.2, -4.7, { lit: false, top: 2.95 });
  for (const x of [-1.7, 1.7, -5.2, 5.2]) chochin(k, x, 5.45, 4.72, { s: 0.85, c: CREAM, lit: false, top: TOP - 0.12 });
  // Downstairs: a stone entry, a shoe cupboard, the front desk with its bell, and a tatami room for tea.
  k.deco(2.4, 0.04, 1, STONE2, 0, 0, 3.5);
  k.off(1.2, 0.9, 0.4, DARK, 1.9, 0, 3.75);
  k.deco(1.26, 0.05, 0.46, WOOD, 1.9, 0.9, 3.75);
  k.off(2.4, 1, 0.6, DARK, -1.6, 0, -2.4);
  k.deco(2.5, 0.06, 0.7, WOOD, -1.6, 1, -2.4);
  bell(k, -2.4, 1.08, -2.4, 0.3);
  k.deco(0.5, 0.06, 0.36, PAPER, -1.5, 1.06, -2.4);
  k.deco(0.5, 0.1, 0.24, BEAM, -0.7, 1.06, -2.45);
  fox(k, -0.9, 1.06, -2.55, 1, 0.25);
  k.deco(4.4, 0.03, 4.8, TATAMI2, 2.8, 0, -0.2);
  for (const [x, z, w, d] of [
    [1.55, -1.3, 1.8, 2.5],
    [1.55, 1.25, 1.8, 2.5],
    [3.8, -1.75, 2.1, 1.6],
    [3.8, 0, 2.1, 1.75],
    [3.8, 1.8, 2.1, 1.6],
  ])
    k.deco(w - 0.08, 0.04, d - 0.08, TATAMI, x, 0, z);
  tea(k, 2.8, 0.04, 0, VERM);
  andon(k, 4.5, 0, 3.4);
  k.lamp(1, 2.6, 0, 6);
  // Leave 1.6 m inside the front wall for the turn from the door and light the first tread.
  chochin(k, -3.1, 2.4, 2.9, { s: 0.65, c: CREAM, top: UP - 0.2 });
  k.stairs(-4.1, 0, 2.1, 1.8, 6, 'n', WOOD, 0.5, 0.6);
  k.slab([-5, -4, 5, 4], UP, WOOD, [well], 0.2);
  k.rail('z', -3.12, UP, 0.75, 3.3, [], 0.8, DARK);
  k.rail('x', -4.1, UP, 2.48, 1.8, [], 0.8, DARK);
  // Upstairs: futons, a gold screen and an alcove with a scroll, flowers and a fox mask.
  k.deco(6.6, 0.03, 7.8, TATAMI, 1.6, UP, 0);
  for (const x of [-1, 1.6, 4.2]) k.deco(0.05, 0.035, 7.8, TATAMI2, x, UP, 0);
  for (const x of [2.8, 4.1]) {
    k.deco(1, 0.14, 2.1, WHITE, x, UP, 1.6);
    k.deco(0.96, 0.1, 1.4, c, x, UP + 0.12, 1.9);
    k.deco(0.5, 0.12, 0.3, PAPER, x, UP + 0.14, 0.75);
  }
  for (let i = 0; i < 4; i++) {
    k.off(0.08, 1.5, 0.58, GOLD, 1.9 + (i % 2) * 0.16, UP, -1.3 + i * 0.56);
    k.deco(0.04, 0.5, 0.3, TEA2, 1.84 + (i % 2) * 0.16, UP + 0.5 + (i % 3) * 0.2, -1.3 + i * 0.56);
  }
  k.deco(0.04, 0.4, 0.4, VERM, 1.84, UP + 1, -0.46);
  tea(k, -0.6, UP, 0.6, INDIGO);
  k.deco(2.4, 0.15, 0.7, DARK, 0, UP, -3.65);
  k.deco(0.7, 1.4, 0.03, PAPER, -0.4, UP + 0.9, -3.98);
  k.deco(0.78, 0.08, 0.05, BEAM, -0.4, UP + 2.3, -3.98);
  for (const y of [1.5, 1.85]) k.deco(0.12, 0.26, 0.04, INK, -0.4, UP + y, -3.96);
  k.deco(0.18, 0.32, 0.18, JADE, 0.5, UP + 0.15, -3.65);
  for (const [dx, dy] of [
    [-0.12, 0.6],
    [0.1, 0.72],
    [0.02, 0.86],
  ])
    k.deco(0.12, 0.12, 0.12, '#f07a9a', 0.5 + dx, UP + dy, -3.65);
  k.deco(0.03, 0.5, 0.03, BEAM, 0.5, UP + 0.45, -3.65);
  k.deco(0.025, 0.2, 0.025, BEAM, 0.44, UP + 0.47, -3.65, { rz: 0.6 });
  k.deco(0.025, 0.2, 0.025, BEAM, 0.55, UP + 0.57, -3.65, { rz: -0.5 });
  k.deco(0.32, 0.38, 0.04, WHITE, 1.1, UP + 1.3, -3.97);
  for (const s of both) {
    k.deco(0.08, 0.14, 0.04, WHITE, 1.1 + s * 0.12, UP + 1.66, -3.97);
    k.deco(0.06, 0.12, 0.03, VERM, 1.1 + s * 0.08, UP + 1.45, -3.95);
  }
  andon(k, -2.6, UP, -3.4);
  k.lamp(0.5, TOP - 0.32, 0, 5);
});

/** A wooden case of festival lanterns, the tops of six showing. */
function lanterns(k: Kit, x: number, y: number, z: number) {
  k.off(1.4, 1, 1.2, WOOD, x, y, z);
  for (const s of both) k.deco(1.46, 0.12, 1.26, DARK, x, y + (s > 0 ? 0.78 : 0.1), z);
  for (let i = 0; i < 6; i++)
    k.deco(0.38, 0.22, 0.38, i % 2 ? CREAM : RED, x + ((i % 3) - 1) * 0.44, y + 1, z + (i < 3 ? -0.26 : 0.26));
}
/** A cloth-wrapped parcel with its knot on top. */
function parcel(k: Kit, x: number, y: number, z: number, c: string, w = 0.7) {
  k.off(w, w * 0.7, w * 0.85, c, x, y, z);
  k.deco(0.22, 0.16, 0.18, c, x, y + w * 0.7, z);
  k.deco(w + 0.02, 0.06, 0.1, WHITE, x, y + w * 0.3, z);
}

/**
 * A timber freight shed, 16 long by 10 deep to its eaves, its tiled gable roof running east to west. The ends open 5.6
 * m wide and 3.8 m high, so the crossing between them stays clear; cargo lines the long walls. A door in the middle of
 * the south wall. A gold bell on each gable.
 */
piece('Buildings', 'ground', 'Rail depot', {}, k => {
  const H = 4.5;
  for (const s of both) {
    k.wall(
      'x',
      0,
      s * 4.3,
      15.2,
      H,
      s > 0 ? [door(0, 2.4, 2.8), win(-4.6, 1.8), win(4.6, 1.8)] : [win(-4.6, 1.8), win(0, 2), win(4.6, 1.8)],
      DARK,
      0,
      0.4,
      WOOD,
    );
    k.wall('z', s * 7.4, 0, 8.2, H, [[0, 5.6, 0, 3.8]], DARK, 0, 0.4, WOOD);
    for (const j of both) k.deco(0.5, H, 0.5, BEAM, s * 7.4, 0, j * 4.3);
    // Plaster under the eaves of the long walls, boards below.
    k.deco(15.2, 1.3, 0.04, PLASTER, 0, 3.05, s * 4.52);
    for (const y of [0.9, 1.9]) k.deco(15.2, 0.06, 0.04, BEAM, 0, y, s * 4.53);
    k.deco(15.3, 0.25, 0.05, STONE, 0, 0, s * 4.53);
    for (const x of [-4.6, 4.6, ...(s < 0 ? [0] : [])]) slats(k, x, s < 0 && !x ? 2 : 1.8, s * 4.3, 1.1, 2.2);
    // Over each end: a signboard with the bell, and a bell hanging inside.
    k.deco(0.06, 0.55, 3.2, DARK, s * 7.63, 3.88, 0);
    for (const z of [-1, -0.5, 0.5, 1]) k.deco(0.03, 0.26, 0.2, GOLD, s * 7.67, 4.02, z);
    k.deco(0.03, 0.34, 0.3, GOLD, s * 7.67, 3.98, 0);
    k.deco(0.05, 0.75, 0.05, INK, s * 6.9, H - 0.75, 0);
    bell(k, s * 6.9, 3.3, 0, 0.55);
    for (const j of both)
      chochin(k, s * 5.6, H - 0.85, j * 4.72, { s: 0.8, c: j > 0 ? RED : CREAM, lit: j > 0, top: H - 0.12 });
  }
  roof(k, { w: 15.8, d: 10, y: H, n: 6, rise: 0.42, gable: true });
  // A gold bell on each gable.
  for (const s of both) {
    const x = s * 7.97;
    k.deco(0.04, 0.16, 0.16, GOLD, x, 5.7, 0);
    k.deco(0.04, 0.12, 0.4, GOLD, x, 5.58, 0);
    k.deco(0.04, 0.5, 0.62, GOLD, x, 5.08, 0);
    k.deco(0.04, 0.12, 0.84, GOLD, x, 4.96, 0);
    k.deco(0.05, 0.14, 0.14, BEAM, x, 4.84, 0);
  }
  // Tie beams with lanterns down the middle.
  for (const [i, x] of [-4.5, 0, 4.5].entries()) {
    k.deco(0.3, 0.3, 8.2, BEAM, x, H - 0.6, 0);
    k.deco(0.2, 0.3, 0.2, BEAM, x, H - 0.3, 0);
    chochin(k, x, 3.4, 0, { c: i % 2 ? RED : CREAM, top: H - 0.6 });
  }
  // Cargo along the north wall: cases of lanterns, columns of folded ones, parcels.
  lanterns(k, -5.6, 0, -3.3);
  lanterns(k, -5.6, 1, -3.3);
  lanterns(k, 5.6, 0, -3.3);
  for (const [i, x] of [-3.3, -2.7, -2.1].entries()) {
    const h = [1.3, 1.6, 1.1][i];
    k.off(0.5, h, 0.5, i % 2 ? CREAM : RED, x, 0, -3.6);
    for (let y = 0.2; y < h; y += 0.3) k.deco(0.54, 0.03, 0.54, '#8a3a22', x, y, -3.6);
  }
  k.off(2.2, 0.14, 1.2, WOOD, 1.8, 0, -3.3);
  for (const [x, y, z, c, w] of [
    [1.2, 0.14, -3.5, INDIGO, 0.7],
    [2.1, 0.14, -3.1, VERM, 0.6],
    [2.4, 0.14, -3.6, JADE, 0.55],
    [1.2, 0.63, -3.5, '#c98a3a', 0.45],
  ] as const)
    parcel(k, x, y, z, c, w);
  // Along the south wall: a freight scale, a hand cart, crates with the bell crest.
  k.off(1, 0.18, 0.8, IRON, -3.4, 0, 3.4);
  k.off(0.12, 1.5, 0.12, IRON, -3.4, 0.18, 3.75);
  k.deco(1.1, 0.06, 0.06, BEAM, -3.4, 1.62, 3.7);
  k.deco(0.03, 0.12, 0.03, IRON, -2.95, 1.5, 3.7);
  k.deco(0.14, 0.2, 0.14, GOLD, -2.95, 1.3, 3.7);
  parcel(k, -3.4, 0.18, 3.35, VERM, 0.5);
  k.off(2, 0.12, 1.1, WOOD, -5.6, 0.55, 3.2);
  for (const s of both) {
    k.deco(1, 1, 0.08, BEAM, -5.6, 0.1, 3.2 + s * 0.62);
    k.deco(0.06, 0.06, 1.2, DARK, -4.2, 0.7, 3.2 + s * 0.45);
  }
  k.off(0.4, 0.55, 1.1, DARK, -6.45, 0, 3.2);
  lanterns(k, -5.6, 0.67, 3.2);
  for (const [x, y] of [
    [3.4, 0],
    [4.8, 0],
    [4.1, 1.2],
  ]) {
    k.off(1.3, 1.2, 1.2, '#b98a55', x, y, 3.4);
    k.deco(0.5, 0.5, 0.03, GOLD, x, y + 0.35, 2.79, { rz: Math.PI / 4 });
  }
  parcel(k, 6, 0, 3.2, INDIGO, 0.8);
});

/**
 * A vermilion torii across x, 8 m clear between its pillars and 6.9 m to the top, about 12 m across its upswept lintel.
 * Big ribbed lanterns hang under the tie beam and streamers from its ends.
 */
piece('Landmarks', 'ground', 'Festival gate', {}, k => {
  for (const s of both) {
    const x = s * 4.35;
    k.off(0.7, 6.2, 0.7, VERM, x, 0, 0);
    k.deco(0.86, 0.7, 0.86, EAVE, x, 0, 0);
    k.deco(0.8, 0.1, 0.8, GOLD, x, 0.7, 0);
    k.deco(0.8, 0.16, 0.8, BEAM, x, 5.75, 0);
    k.deco(0.4, 0.46, 0.56, DARK, s * 4.95, 4.98, 0);
    for (const [j, c] of [VERM, WHITE, INDIGO, GOLD].entries())
      k.deco(0.08, 1.6 + j * 0.2, 0.04, c, s * (4.8 + j * 0.09), 5 - 1.6 - j * 0.2, 0.24, { breeze: 0.7 });
  }
  k.off(10.2, 0.45, 0.4, VERM, 0, 5, 0);
  k.off(10.6, 0.38, 0.6, VERM, 0, 6.2, 0);
  k.off(10.6, 0.36, 0.76, EAVE, 0, 6.58, 0);
  for (const s of both) {
    k.deco(1, 0.36, 0.76, EAVE, s * 5.55, 6.65, 0, { rz: s * 0.28 });
    k.deco(0.14, 0.4, 0.8, GOLD, s * 5.95, 6.9, 0, { rz: s * 0.28 });
    chochin(k, s * 5.55, 5.5, 0, { s: 0.9, c: CREAM, lit: false, top: 6.75 });
  }
  // The plaque between the beams.
  k.deco(0.36, 0.75, 0.3, VERM, 0, 5.45, 0);
  k.deco(1, 0.74, 0.1, GOLD, 0, 5.45, 0);
  k.deco(0.86, 0.62, 0.16, EAVE, 0, 5.51, 0);
  for (const s of both) {
    for (const y of [5.6, 5.88]) k.deco(0.22, 0.2, 0.02, GOLD, 0, y, s * 0.09);
  }
  for (const [x, s] of [
    [-2.4, 1.4],
    [0, 1.7],
    [2.4, 1.4],
  ])
    chochin(k, x, 5 - 0.12 - 0.33 * s - 0.35, 0, { s, top: 5, c: x ? RED : CREAM });
});

/**
 * Two clipped rows of tea bushes 10 m long down x, chest high to someone crouching, with a 2 m path of stepping stones
 * between. 10 by 6 over all, a paper lamp at each end of each row.
 */
piece('Nature and rock', 'ground', 'Tea rows', {}, k => {
  for (const s of both) {
    const z = s * 2;
    k.off(8.8, 0.5, 1.5, TEA, 0, 0, z);
    k.off(9, 0.38, 1.9, TEA2, 0, 0.5, z, { breeze: 0.05 });
    k.off(8.6, 0.22, 1.5, TEA2, 0, 0.88, z, { breeze: 0.1 });
    for (let i = 0; i < 9; i++)
      k.deco(k.rnd(0.4, 0.7), 0.08, k.rnd(0.4, 0.7), TEA3, i - 4 + k.rnd(-0.3, 0.3), 1.1, z + k.rnd(-0.4, 0.4), {
        breeze: 0.3,
      });
    for (const e of both) {
      const x = e * 4.72;
      k.off(0.22, 1, 0.22, DARK, x, 0, z);
      k.deco(0.36, 0.4, 0.36, PAPER, x, 1, z, GLOW);
      k.deco(0.44, 0.08, 0.44, BEAM, x, 1.4, z);
      if (e === s) k.lamps.push({ x, y: 1.2, z, i: 3, night: true });
    }
  }
  for (let i = 0; i < 9; i++) k.deco(0.7, 0.04, 0.6, STONE2, i - 4, 0, k.rnd(-0.2, 0.2));
  for (const [x, z] of [
    [-2.6, 0.6],
    [1.4, -0.65],
  ]) {
    k.deco(0.5, 0.36, 0.5, '#b88a4e', x, 0, z);
    k.deco(0.44, 0.1, 0.44, TEA3, x, 0.3, z);
  }
});
