// A garden of coral.
import { hash, type Kit, spin } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { choice, num } from '../../../../engine/pieces/piece.ts';
import { home } from '../homes.ts';
import { piece } from '../piece.ts';
import {
  anemone,
  fan,
  type Flags,
  type Look,
  LOOKS,
  lump,
  pick,
  type Place,
  shell,
  stag,
  starfish,
  TAU,
  tubes,
  tuft,
  urchin,
} from '../reef.ts';

/** Round and folded like a brain, with paler ridges wandering over it. Solid. */
function brain(k: Kit, { x, z, g, s, c, r }: Place) {
  const y = g - 0.3;
  const h = s * 0.66 + 0.3;
  k.off(s, h * 0.6, s * 0.62, c[0], x, y, z);
  k.off(s * 0.62, h * 0.6 - 0.01, s, c[0], x, y, z);
  k.off(s * 0.8, h * 0.84, s * 0.66, c[0], x, y, z);
  k.off(s * 0.66, h * 0.84 - 0.01, s * 0.8, c[0], x, y, z);
  k.off(s * 0.56, h * 0.16, s * 0.56, c[0], x, y + h * 0.84, z);
  k.deco(s * 0.82, h * 0.6 - 0.02, s * 0.82, c[0], x, y, z, { ry: Math.PI / 4 });
  k.deco(s * 0.62, h * 0.86, s * 0.62, c[0], x, y, z, { ry: Math.PI / 4 });
  for (let i = -1; i <= 1; i++)
    k.deco(
      s * (0.56 - 0.1 * Math.abs(i)),
      0.06,
      s * 0.06,
      c[1],
      x + s * 0.04 * (r(i + 3) - 0.5),
      y + h - 0.03,
      z + i * s * 0.17,
      { ry: 0.7 * (r(i + 8) - 0.5) },
    );
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.3 * (r(i + 14) - 0.5);
    const up = i % 2;
    const d = s * (up ? 0.42 : 0.5);
    k.deco(
      0.07,
      h * (up ? 0.26 : 0.36),
      s * 0.07,
      c[1],
      x + Math.cos(a) * d,
      y + h * (up ? 0.58 : 0.22),
      z + Math.sin(a) * d,
      { ry: -a, rz: 0.3 },
    );
  }
}

/** A plate on a stalk, wide enough to lie under. A big one has another over it. Solid. */
function table(k: Kit, { x, z, g, s, c, r }: Place, tip: Flags) {
  const plate = (X: number, y: number, Z: number, w: number) => {
    k.off(w, 0.24, w * 0.7, c[0], X, y, Z);
    k.off(w * 0.7, 0.23, w, c[0], X, y, Z);
    k.off(w * 0.5, 0.26, w * 0.5, c[0], X, y - 0.26, Z);
    for (const e of both) {
      k.deco(w * 0.7, 0.12, 0.1, c[1], X, y + 0.08, Z + e * w * 0.5, tip);
      k.deco(0.1, 0.12, w * 0.7, c[1], X + e * w * 0.5, y + 0.08, Z, tip);
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const d = w * 0.42 * Math.sqrt((i + 0.5) / 9);
      const t = 0.13 + 0.12 * r(i + 40);
      k.deco(
        t,
        0.16 + 0.22 * r(i + 50),
        t,
        i % 3 ? c[0] : c[1],
        X + Math.cos(a) * d,
        y + 0.22,
        Z + Math.sin(a) * d,
        i % 3 ? {} : tip,
      );
    }
  };
  const h = 1.35 + s * 0.28;
  k.off(0.6 + s * 0.08, h + 0.3, 0.6 + s * 0.08, c[0], x, g - 0.3, z);
  plate(x, g + h, z, s);
  if (s > 2.7) {
    const a = r(3) * TAU;
    const d = s * 0.2;
    k.off(0.45, 1, 0.45, c[0], x + Math.cos(a) * d, g + h + 0.2, z + Math.sin(a) * d);
    plate(x + Math.cos(a) * d, g + h + 1.05, z + Math.sin(a) * d, s * 0.62);
  }
}

/** Columns side by side, the tallest over twice as high as you. Solid. */
function pillars(k: Kit, { x, z, g, s, c, r }: Place, tip: Flags) {
  for (let i = 0; i < 4; i++) {
    const a = i * 2.1 + r(1) * 3;
    const d = i ? s * 0.27 : 0;
    const w = s * (i ? 0.3 : 0.36);
    const h = s * (i ? 0.7 + 0.55 * r(i + 5) : 1.6);
    const X = x + Math.cos(a) * d;
    const Z = z + Math.sin(a) * d;
    k.off(w, h * 0.55 + 0.3, w, c[0], X, g - 0.3, Z);
    k.off(w * 1.14, h * 0.3, w * 1.14, c[0], X, g + h * 0.5, Z);
    k.off(w * 0.76, h * 0.25, w * 0.76, c[0], X, g + h * 0.78, Z);
    k.deco(w * 0.5, 0.12, w * 0.5, c[1], X, g + h * 1.03 - 0.02, Z, tip);
    for (let j = 0; j < 5; j++) {
      const b = j * 1.9 + i;
      const y = g + h * (0.1 + 0.16 * j);
      const t = 0.12 + 0.05 * s;
      k.deco(t, t, t, c[1], X + Math.cos(b) * w * 0.55, y, Z + Math.sin(b) * w * 0.55, { ry: b, ...tip });
    }
  }
}

/** A barrel you could hide a chest in, ribbed, and dark inside. Solid round its rim. */
function barrel(k: Kit, { x, z, g, s, c }: Place, tip: Flags) {
  const h = s * 1.05;
  const t = s * 0.16;
  const w = s * 0.5;
  const out = s / 2 - t / 2;
  const d = s * 0.335;
  for (const e of both) {
    k.off(w, h + 0.3, t, c[0], x, g - 0.3, z + e * out);
    k.off(t, h + 0.3, w, c[0], x + e * out, g - 0.3, z);
    k.deco(w * 0.9, 0.12, t + 0.05, c[1], x, g + h - 0.05, z + e * out, tip);
    k.deco(t + 0.05, 0.12, w * 0.9, c[1], x + e * out, g + h - 0.05, z, tip);
  }
  for (const e of both) {
    for (const q of both) {
      k.off(t * 1.3, h + 0.2, t * 1.3, c[0], x + e * d, g - 0.3, z + q * d);
      k.deco(s * 0.36, h + 0.28, t, c[0], x + e * d * 1.05, g - 0.3, z + q * d * 1.05, { ry: (e * q * Math.PI) / 4 });
      k.deco(s * 0.34, 0.12, t + 0.05, c[1], x + e * d * 1.05, g + h - 0.04, z + q * d * 1.05, {
        ry: (e * q * Math.PI) / 4,
        ...tip,
      });
    }
  }
  k.off(s * 0.6, h * 0.45 + 0.3, s * 0.6, '#33213f', x, g - 0.3, z);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * TAU;
    k.deco(0.09, h - 0.12, 0.1, c[1], x + Math.cos(a) * s * 0.49, g - 0.05, z + Math.sin(a) * s * 0.49, {
      ry: -a,
      rz: 0.06,
    });
  }
}

/**
 * A knoll of rock grown over with coral, with a way through it to swim or a shelf to lie under. `turn` is in quarters.
 */
function knoll(k: Kit, { x, z, g, s, r }: Place, L: Look, turn: number, tip: Flags) {
  const at = (u: number, v: number) => {
    const [a, b] = spin(u, v, turn);
    return [x + a, z + b] as const;
  };
  const crust = (n: number) => pick(L.crust, r(n + 90));
  const rock = (w: number, h: number, d: number, u: number, y: number, v: number, c: string, top?: string) => {
    const [X, Z] = at(u * s, v);
    lump(k, turn % 2 ? d : w * s, h, turn % 2 ? w * s : d, X, g + y, Z, c, top);
  };
  const spot = (u: number, v: number, y: number, size: number, n: number): Place => {
    const [X, Z] = at(u * s, v);
    return { x: X, z: Z, g: g + y, s: size, c: pick(L.coral, r(n)), r: m => r(n * 31 + m) };
  };
  const [a, b, c] = L.rock;
  const weed = (u: number, v: number, top: number, n: number) => {
    const [X, Z] = at(u * s, v);
    const l = 0.35 + 0.7 * r(n);
    k.deco(0.15, l, 0.05, L.weed[n % 2], X, g + top - l, Z, { ry: n, breeze: [0.9, 0] });
  };
  if (r(1) < 0.6) {
    // Two legs and what lies across them, with room between to swim through side by side.
    for (const e of both) {
      rock(1.7, 1.2, 2.3, e * 2.35, -0.4, 0.15 * e, a);
      rock(1.4, 1.1, 1.8, e * 2.25, 0.8, -0.1, c);
      rock(1.6, 0.9, 2, e * 2.15, 1.8, 0.05 * e, b);
      rock(0.95, 0.8, 1.3, e * 3.3, -0.3, -0.45 * e, c, crust(e + 1));
    }
    rock(2.3, 0.85, 2.2, -2, 2.6, 0.1, c, crust(3));
    rock(2.2, 0.75, 1.9, 0.1, 2.55, -0.1, a);
    rock(2.2, 1, 2.3, 2, 2.6, 0, b, crust(4));
    rock(2, 0.55, 1.6, 0.1, 3.25, 0, c, crust(5));
    fan(k, spot(-0.3, 0.3, 3.75, 1.35, 3), tip);
    stag(k, spot(2.3, -0.3, 3.55, 1, 4), tip, 5);
    brain(k, spot(-2.2, -0.2, 3.4, 1.15, 5));
    tubes(k, spot(1.4, 0.6, 3.55, 0.8, 6), tip, 5);
    anemone(k, spot(-1.3, 0.7, 3.4, 0.7, 7), tip);
    fan(k, spot(-2.9, 0.4, 3.4, 0.9, 8), tip);
    tubes(k, spot(3.3, -0.45, 0.45, 0.7, 9), tip, 4);
    stag(k, spot(-3.3, 0.45, 0.45, 0.7, 10), tip, 4);
    for (let i = 0; i < 7; i++) weed((i - 3) * 0.45, 0.9 * (r(i + 60) - 0.5), 2.58, i + 65);
  } else {
    rock(3.2, 1.2, 1.7, 0, -0.4, -1, a);
    rock(2.7, 1.2, 1.5, 0.25, 0.8, -1.1, c);
    rock(2, 0.7, 3.2, -1.1, 1.8, -0.3, b, crust(3));
    rock(2.1, 0.8, 2.8, 0.9, 1.75, -0.5, a, crust(4));
    rock(1.9, 0.6, 1.7, 0.2, 2.45, -1, c, crust(5));
    rock(0.9, 0.7, 1, -1.9, -0.3, 0.7, b, crust(6));
    table(k, { ...spot(0.4, -1, 2, 1.8, 3) }, tip);
    fan(k, spot(-1.4, -0.2, 2.5, 1.35, 4), tip);
    anemone(k, spot(1.4, 0.4, 2.55, 0.85, 5), tip);
    tubes(k, spot(-1.6, 0.8, 2.5, 0.75, 6), tip, 5);
    stag(k, spot(1.6, -1, 2.55, 0.9, 7), tip, 5);
    brain(k, spot(-1.9, 0.7, 0.35, 0.7, 8));
    for (let i = 0; i < 6; i++) weed((i - 2.5) * 0.7, 0.75 + 0.3 * r(i + 60), 1.82, i + 65);
  }
}

type Head = { x: number; z: number; r: number };
/** The biggest heads are knolls, this far across from the middle. */
const KNOLL = 3;
/** How many of its anemones have fish in them, and how many of its heads give light where they glow. */
const HOMES = 3;
const LAMPS = 9;

class Garden {
  readonly k: Kit;
  readonly look: Look;
  readonly seed: number;
  /** How the tips of its coral are drawn. */
  readonly tip: Flags;
  private homes = 0;
  private lamps = 0;

  constructor(k: Kit, look: Look, seed: number) {
    this.k = k;
    this.look = look;
    this.seed = seed;
    this.tip = look.glow ? { glow: true } : {};
  }

  /** Chance `n` of the `i`th of something. */
  roll(i: number, n: number) {
    return hash(i + 100 * n, this.seed, 201);
  }

  /** The `n`th place for something to grow, `s` big and `up` off the bed. */
  place(x: number, z: number, s: number, n: number, up = 0): Place {
    return {
      x,
      z,
      g: this.k.surface(x, z, 'point') + up,
      s,
      c: pick(this.look.coral, this.roll(n, 3)),
      r: m => hash(n * 64 + m, this.seed, 203),
    };
  }

  /** One of the middling corals, by `kind` from 0 to 5. */
  small(p: Place, kind: number) {
    const { k, tip } = this;
    if (kind === 0) fan(k, { ...p, s: p.s * 1.3 }, tip);
    else if (kind === 1) tubes(k, p, tip, 5);
    else if (kind === 2) {
      anemone(k, p, tip);
      if (this.homes++ < HOMES) home(k, 'anemone', p.s, 0.8, p.s, p.x, p.g + p.s * 0.45, p.z);
    } else if (kind === 3) stag(k, p, tip, 5);
    else if (kind === 4) brain(k, { ...p, s: p.s * 0.8 });
    else fan(k, p, tip);
  }

  /** Something small that lies on the sand, by `kind` from 0 to 7. */
  lying(p: Place, kind: number) {
    const { k, look } = this;
    if (kind < 3) tuft(k, p, look.weed);
    else if (kind === 3) starfish(k, p.x, p.g, p.z, 0.7 + 0.3 * p.r(9), p.c, p.r(8) * 3);
    else if (kind === 4) urchin(k, p, look.glow ? '#5a4bb0' : '#3a2a4e');
    else if (kind === 5) shell(k, p, p.c);
    else if (kind === 6) {
      k.deco(0.7 * p.s, 0.35, 0.55 * p.s, look.rock[0], p.x, p.g - 0.1, p.z, { ry: p.r(3) });
      k.deco(0.3, 0.12, 0.26, pick(look.crust, p.r(4)), p.x, p.g + 0.22, p.z, { ry: p.r(5) });
    } else {
      k.deco(1.1 * p.s, 0.05, 0.9 * p.s, '#fbeec6', p.x, p.g - 0.01, p.z, { ry: p.r(3) * 2 });
    }
  }

  /** Where its heads of rock are, the first and biggest in the middle, never so close that nobody gets between them. */
  heads(reach: number) {
    const heads: Head[] = [];
    const most = Math.max(1, Math.min(24, Math.round((reach * reach) / 9)));
    const knolls = reach < 6 ? 0 : Math.max(1, Math.round(reach / 5));
    for (let i = 0; heads.length < most && i < most * 24; i++) {
      const r = heads.length < knolls ? KNOLL : Math.min(reach * 0.5, 1.45 + 0.75 * this.roll(i, 10));
      const angle = this.roll(i, 11) * TAU;
      const far = heads.length ? Math.max(0, reach - r - 0.5) * this.roll(i, 12) ** 0.62 : reach * 0.12;
      const x = Math.cos(angle) * far;
      const z = Math.sin(angle) * far;
      if (heads.every(q => Math.hypot(x - q.x, z - q.z) > r + q.r + 0.35)) heads.push({ x, z, r });
    }
    return heads;
  }

  /** The `n`th head, with coral on it and all round it. */
  head(head: Head, n: number) {
    const { k, look, tip } = this;
    const { x, z, r } = head;
    const p = this.place(x, z, 1, n);
    const turn = Math.floor(p.r(0) * 4);
    if (r === KNOLL) knoll(k, { ...p, s: 0.92 + 0.16 * p.r(2) }, look, turn, tip);
    else this.lowHead(p, r, n);
    if (look.glow && this.lamps++ < LAMPS) k.lamps.push({ x, y: p.g + 1.9, z, i: 6, halo: p.c[1] });
    this.crowd(head, n);
  }

  /** A low head, stepped, with the biggest coral on its top. */
  private lowHead(p: Place, r: number, n: number) {
    const { k, look, tip } = this;
    const { x, z } = p;
    const up = 0.35 + 0.45 * p.r(2);
    const wide = r * 0.72;
    k.off(wide * 2, up * 0.6 + 0.6, wide * 1.4, look.rock[1], x, p.g - 0.6, z);
    k.off(wide * 1.4, up * 0.6 + 0.59, wide * 2, look.rock[0], x, p.g - 0.6, z);
    lump(k, wide * 1.36, up + 0.6, wide * 1.24, x + 0.1, p.g - 0.6, z - 0.1, look.rock[2], pick(look.crust, p.r(5)));
    const big = { ...p, g: p.g + up - 0.05, s: r * (0.72 + 0.3 * p.r(3)) };
    const kind = (n + this.seed) % 5;
    if (kind === 0) table(k, { ...big, s: r * 1.35 }, tip);
    else if (kind === 1) brain(k, big);
    else if (kind === 2) pillars(k, { ...big, s: r * 0.95 }, tip);
    else if (kind === 3) stag(k, { ...big, s: r * 0.95 }, tip, 8);
    else barrel(k, { ...big, s: 1.1 + r * 0.2 }, tip);
  }

  /** Crowded round a head, the middling ones and then what is small. */
  private crowd({ x, z, r }: Head, n: number) {
    const rocky = r === KNOLL;
    const ring = Math.round(r * 2.8);
    for (let i = 0; i < ring; i++) {
      const id = n * 16 + i + 40;
      const angle = ((i + 0.6 * this.roll(id, 13)) / ring) * TAU;
      const far = r * (rocky ? 0.96 + 0.2 * this.roll(id, 14) : 0.76 + 0.2 * this.roll(id, 14));
      const up = rocky ? 0 : Math.max(0, (0.9 * r - far) * 0.5);
      const size = 0.7 + 0.55 * this.roll(id, 15);
      this.small(this.place(x + Math.cos(angle) * far, z + Math.sin(angle) * far, size, id, up), (id * 5 + n) % 6);
    }
    for (let i = 0; i < ring; i++) {
      const id = n * 16 + i + 600;
      const angle = ((i + 0.5) / ring) * TAU + 0.5 * this.roll(id, 16);
      const far = r * (1.12 + 0.3 * this.roll(id, 17));
      const size = 0.6 + 0.5 * this.roll(id, 18);
      const place = this.place(x + Math.cos(angle) * far, z + Math.sin(angle) * far, size, id);
      this.lying(place, Math.floor(this.roll(id, 19) * 8));
    }
  }

  /** A little on the sand between the heads, out to the edge. */
  onTheSand(reach: number, heads: readonly Head[]) {
    for (let i = 0; i < Math.min(110, 8 + (reach * reach) / 2.6); i++) {
      const angle = this.roll(i, 20) * TAU;
      const far = reach * Math.sqrt(this.roll(i, 21));
      const x = Math.cos(angle) * far;
      const z = Math.sin(angle) * far;
      if (heads.some(q => !(Math.hypot(x - q.x, z - q.z) > q.r * 0.9))) continue;
      const p = this.place(x, z, 0.6 + 0.6 * this.roll(i, 22), i + 1200);
      if (i % 4) this.lying(p, i % 8);
      else this.small(p, (i / 4) % 6);
    }
  }
}

/**
 * Coral of every shape inside `r` metres, thickest in the middle: it grows crowded on heads of rock with sand between
 * them to swim along, and in all but the smallest some of the rocks have a way through or a shelf to lie under.
 * The highest of it is about 6 m over the bed.
 */
piece(
  'Nature and rock',
  'ground',
  'Coral garden',
  { r: num(10, 3, 26, 1), look: choice('bright', 'bright', 'pale', 'deep'), seed: num(1, 0, 99, 1) },
  (k, { r: reach, look, seed }) => {
    const garden = new Garden(k, LOOKS[look], seed);
    const heads = garden.heads(reach);
    heads.forEach((head, n) => garden.head(head, n));
    garden.onTheSand(reach, heads);
    home(k, 'reef', reach * 2, 3, reach * 2);
  },
);
