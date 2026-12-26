// What years on the sea bed do to things, for the wrecks and ruins there: weed, barnacles, coral and drifted sand. Also
// shapes for what lies as it fell.
import { type Axis, type Kit, type Rect, type Side, hash } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';

export const TAU = Math.PI * 2;
/** Pale stone, which still reads through blue water, and what grows on it. */
export const STONE = ['#e6dfc8', '#d9d0b5', '#cbc1a4', '#efe9d6'];
export const WORN = '#a99f84';
export const SAND = ['#ecd59d', '#e2c88c', '#f3dfae'];
export const WEED = ['#3f9a6c', '#2f7f5e', '#6bb26a', '#93b44c'];
export const CORAL = ['#ff7f87', '#ffb45c', '#b07cf0', '#ff9ec4', '#f2604f', '#5fd6c8'];
export const RUST = ['#b0603a', '#8f4a30', '#c97b48'];
export const PATINA = ['#5fae97', '#4a9482', '#79c4ab'];
export const BARNACLE = ['#f1ead9', '#d5cbb4', '#c2b79d'];
type Flags = NonNullable<Parameters<Kit['deco']>[7]>;
export type At = readonly [x: number, y: number, z: number];
const upTo = (n: number) => Math.max(1, Math.ceil(n));

/**
 * Unseen blocks along a line, `t` thick and `h` high: only upright boxes can be touched, so whatever lies aslant is
 * solid by these. They keep within what is drawn, as they would blot out any surface they reached into.
 */
export function solidAlong(k: Kit, a: At, b: At, t: number, h = t) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(d[0], d[1], d[2]);
  const m = d.reduce((q, v, i) => (Math.abs(v) > Math.abs(d[q]) ? i : q), 0);
  const main = Math.abs(d[m]) / l;
  const lean = Math.sqrt(1 - main * main) / main;
  const s = Math.min(t, h);
  const n = upTo(l / Math.max(0.5 * s, Math.min(l, (0.35 * s) / Math.max(lean, 0.01))));
  const size = [t * 0.7, h * 0.7, t * 0.7].map((v, i) => (i === m ? Math.abs(d[i]) / n + 0.06 : v));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    k.off(size[0], size[1], size[2], '#8a8a80', a[0] + d[0] * u, a[1] + d[1] * u - size[1] / 2, a[2] + d[2] * u, {
      hide: true,
    });
  }
}
/** A plank, spar or wing from one point to another, `w` wide and `h` thick, its width level. */
export function beam(k: Kit, a: At, b: At, w: number, h: number, c: string, solid = false, f: Flags = {}) {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(dx, dy, dz);
  k.deco(l, h, w, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - h / 2, (a[2] + b[2]) / 2, {
    ry: Math.atan2(-dz, dx),
    rz: Math.atan2(dy, Math.hypot(dx, dz)),
    ...f,
  });
  if (solid) solidAlong(k, a, b, w, h);
}
/**
 * Boxes put together upright and then laid over: `lean` turns the whole of it anticlockwise as seen from the south, and
 * `yaw` then turns it about. Give each box as ever, its middle and its underside.
 */
export function posed(k: Kit, o: At, lean: number, yaw = 0) {
  const c = Math.cos(lean);
  const s = Math.sin(lean);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const at = (x: number, y: number, z: number): At => {
    const u = x * c - y * s;
    return [o[0] + u * cy + z * sy, o[1] + x * s + y * c, o[2] + z * cy - u * sy];
  };
  const put = (w: number, h: number, d: number, colour: string, x: number, y: number, z: number, f: Flags = {}) => {
    const [X, Y, Z] = at(x, y + h / 2, z);
    return k.deco(w, h, d, colour, X, Y - h / 2, Z, { ...f, rz: lean + (f.rz ?? 0), ry: yaw });
  };
  /**
   * What of it can be touched: unseen squares `q` across that go right through it. Only for what isn't turned about.
   */
  const solid = (w: number, h: number, d: number, x: number, y: number, z: number, q: number) => {
    const n = upTo(w / q);
    const m = upTo(h / q);
    const e = 0.92 * Math.min(w / n, h / m);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < m; j++) {
        const [X, Y, Z] = at(x + ((i + 0.5) * w) / n - w / 2, y + ((j + 0.5) * h) / m, z);
        k.off(e, e, d, '#8a8a80', X, Y - e / 2, Z, { hide: true });
      }
    }
  };
  return { at, put, solid };
}
export type Posed = ReturnType<typeof posed>;
/** Something round lying from one point to another: two boxes, one rolled an eighth of a turn. */
export function log(k: Kit, a: At, b: At, d: number, c: string, solid = true, c2 = c) {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(dx, dy, dz);
  // Rolled about its own length before it is turned, or it would tumble instead.
  for (const i of [0, 1])
    k.deco(
      l - i * 0.02,
      d * 0.9,
      d * 0.9,
      i ? c2 : c,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2 - d * 0.45,
      (a[2] + b[2]) / 2,
      { rx: (i * TAU) / 8, ry: Math.asin(-dz / l), rz: Math.atan2(dy, dx) },
    ).xFirst = true;
  if (solid) solidAlong(k, a, b, d);
}
/**
 * Something round and wide lying from one point to another, such as a wheel: eight true sides, where a log has the
 * edges of two squares.
 */
export function drum(k: Kit, a: At, b: At, d: number, c: string, solid = false) {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(dx, dy, dz);
  for (let i = 0; i < 4; i++)
    k.deco(l - i * 0.006, d, d * 0.414, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - d / 2, (a[2] + b[2]) / 2, {
      rx: (i * TAU) / 8,
      ry: Math.asin(-dz / l),
      rz: Math.atan2(dy, dx),
    }).xFirst = true;
  if (solid) solidAlong(k, a, b, d);
}
/** Something round standing: solid as a square, and drawn with another turned an eighth inside it. */
export function round(k: Kit, x: number, y: number, z: number, h: number, d: number, c: string, c2 = c) {
  k.off(d * 0.92, h, d * 0.92, c, x, y, z);
  k.deco(d * 0.9, h - 0.02, d * 0.9, c2, x, y, z, { ry: TAU / 8 });
}

/**
 * Where the bed is under what stands at a piece's foot: it is seldom quite level, so 0 is only about there. Anything
 * put higher stays where it was put.
 */
export const bed = (k: Kit, x: number, z: number, y = 0) => (y ? y : k.surface(x, z, 'point'));

/** Ribbons of weed. They sway from the foot. */
export function weed(k: Kit, x: number, y: number, z: number, h: number, seed: number, n = 4) {
  y = bed(k, x, z, y);
  for (let i = 0; i < n; i++) {
    const a = hash(i, seed, 211) * TAU;
    const r = 0.12 + 0.3 * hash(i, seed, 212);
    k.deco(
      0.26 - 0.03 * (i % 3),
      h * (0.5 + 0.5 * hash(i, seed, 213)),
      0.09,
      WEED[(i + seed) % 4],
      x + r * Math.cos(a),
      y - 0.05,
      z + r * Math.sin(a),
      { breeze: [0, 1] },
    );
  }
}
/**
 * Weed hanging from `top` down a face that looks to a side, `v` out from the middle, for `w` along it from its middle
 * `u`.
 */
export function hanging(k: Kit, side: Side, v: number, u: number, w: number, top: number, drop: number, seed: number) {
  const along = side === 'n' || side === 's';
  const s = side === 's' || side === 'e' ? 1 : -1;
  for (let i = 0; i < w / 0.5; i++) {
    const l = drop * (0.35 + 0.65 * hash(i, seed, 214));
    const x = u - w / 2 + 0.25 + i * 0.5;
    k.deco(
      along ? 0.42 : 0.1,
      l,
      along ? 0.1 : 0.42,
      WEED[(i * 3 + seed) % 4],
      along ? x : s * (v + 0.05),
      top - l,
      along ? s * (v + 0.05) : x,
      { breeze: [0.5, 0] },
    );
  }
}
/** Barnacles in a patch on a face that looks to a side. */
export function barnacles(k: Kit, side: Side, v: number, u: number, y: number, r: number, n: number, seed: number) {
  const along = side === 'n' || side === 's';
  const s = side === 's' || side === 'e' ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const q = 0.12 + 0.16 * hash(i, seed, 215);
    const p = u + r * (hash(i, seed, 216) - 0.5) * 2;
    const h = y + r * (hash(i, seed, 217) - 0.5) * 1.6;
    k.deco(
      along ? q : 0.14,
      q,
      along ? 0.14 : q,
      BARNACLE[i % 3],
      along ? p : s * (v + 0.04),
      h,
      along ? s * (v + 0.04) : p,
    );
  }
}
/** One head of coral, `s` across: a brain, tubes, a fan, a table or fingers. */
export function coral(k: Kit, x: number, y: number, z: number, s: number, seed: number) {
  y = bed(k, x, z, y);
  const c = CORAL[seed % 6];
  const pale = CORAL[(seed + 3) % 6];
  const of = Math.floor(hash(seed, 3, 218) * 5);
  if (of === 0) {
    k.deco(s, s * 0.6, s * 0.9, c, x, y - 0.08, z);
    k.deco(s * 0.7, s * 0.25, s * 0.62, c, x, y + s * 0.5, z, { ry: 0.5 });
    for (let i = 0; i < 3; i++) k.deco(s * 1.02, 0.05, s * 0.5, pale, x, y + s * (0.12 + i * 0.15), z, { ry: i * 0.5 });
  } else if (of === 1) {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + seed;
      const r = i ? s * 0.32 : 0;
      const h = s * (0.6 + 0.8 * hash(i, seed, 219));
      k.deco(s * 0.26, h, s * 0.26, c, x + r * Math.cos(a), y - 0.05, z + r * Math.sin(a), { ry: a });
      k.deco(s * 0.32, s * 0.1, s * 0.32, pale, x + r * Math.cos(a), y + h - 0.08, z + r * Math.sin(a), { ry: a });
    }
  } else if (of === 2) {
    k.deco(s * 0.16, s * 0.5, s * 0.14, c, x, y - 0.05, z, { ry: seed });
    for (let i = -2; i <= 2; i++)
      k.deco(
        s * 0.12,
        s * (1.2 - Math.abs(i) * 0.14),
        s * 0.08,
        c,
        x + s * 0.16 * i * Math.cos(seed),
        y + s * 0.2,
        z - s * 0.16 * i * Math.sin(seed),
        { ry: seed, rz: -i * 0.24 },
      );
    k.deco(s * 0.9, s * 0.08, s * 0.06, pale, x, y + s * 0.8, z, { ry: seed });
  } else if (of === 3) {
    k.deco(s * 0.3, s * 0.5, s * 0.3, pale, x, y - 0.05, z);
    k.deco(s * 1.3, s * 0.14, s, c, x, y + s * 0.42, z, { ry: seed });
    k.deco(s * 0.8, s * 0.12, s * 0.7, c, x + s * 0.2, y + s * 0.68, z, { ry: seed + 1 });
  } else {
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + seed;
      k.deco(
        s * 0.15,
        s * (0.8 + 0.4 * hash(i, seed, 220)),
        s * 0.15,
        i % 3 ? c : pale,
        x + s * 0.2 * Math.cos(a),
        y - 0.05,
        z + s * 0.2 * Math.sin(a),
        { rx: 0.4 * Math.sin(a), rz: -0.4 * Math.cos(a) },
      );
    }
  }
}
/**
 * Sand drifted against something: a mound as round as it can be, drawn out along whichever way it is longer, with a
 * flat top. Under it are steps with nothing to trip on.
 */
export function drift(k: Kit, x: number, z: number, w: number, d: number, h: number, seed: number, y = 0) {
  const c = SAND[0];
  const long = w >= d;
  const r = Math.min(w, d) / 2;
  const l = Math.max(w, d) - 2 * r;
  const rim = 0.5;
  const wide = 0.76 * r;
  const at = (u: number, q: number, v: number): At => (long ? [x + u, y + q, z + v] : [x + v, y + q, z + u]);
  const n = upTo(h / 0.4);
  for (let i = 0; i < n; i++) {
    const t = (h * (i + 1)) / n - 0.06;
    const q = 1.72 * r * (1 - (rim * t) / h);
    k.box(long ? l + q : q, t + 0.6, long ? q : l + q, c, x, y - 0.6, z, { off: true, hide: true });
  }
  for (let i = 0; i < 8; i++) {
    // Three slopes round each end, and one along each side.
    const a = (i * TAU) / 8;
    const side = i % 4 === 2;
    const e = side ? 0 : (Math.sign(Math.round(Math.cos(a) * 9)) * l) / 2;
    const u = Math.cos(a);
    const v = Math.sin(a);
    const f = r * (0.95 + 0.12 * hash(i, seed, 221));
    const b = wide + (side ? l : 0);
    beam(k, at(e + u * f, -0.14, v * f), at(e + u * r * rim, h - 0.16, v * r * rim), b, 0.24, c);
    // Where the bed drops away beside it, on down to that.
    if (y) continue;
    const [X, , Z] = at(e + u * f * 1.1, 0, v * f * 1.1);
    const g = bed(k, X, Z);
    if (g < -0.1)
      beam(
        k,
        at(e + u * (f + 0.16), g - 0.2, v * (f + 0.16)),
        at(e + u * f * 0.97, -0.08, v * f * 0.97),
        b + 0.36 * r,
        0.24,
        c,
      );
  }
  const top = 2 * r * rim * 0.9;
  k.deco(long ? l + top : top, 0.3, long ? top : l + top, SAND[2], x, y + h - 0.33, z);
  for (const e of l > 0.3 ? both : [0]) {
    const [X, , Z] = at((e * l) / 2, 0, 0);
    k.deco(top, 0.3, top, SAND[2], X, y + h - 0.32, Z, { ry: TAU / 8 });
  }
}
/** Takes away the sand in a way in, and just outside it, wherever the bed is higher than the foot of the piece. */
export function cleared(k: Kit, [x0, z0, x1, z1]: Rect) {
  for (let z = Math.floor(z0); z < z1; z++) {
    for (let x = Math.floor(x0); x < x1; x++) {
      if (k.surface(x, z) > 0) k.dig(x, z, x + 1, z + 1, 0);
    }
  }
}
/** Crystals that give light, `s` high. */
export function crystals(
  k: Kit,
  x: number,
  y: number,
  z: number,
  s: number,
  seed: number,
  c = '#7ff5e0',
  c2 = '#5fd0ff',
) {
  for (let i = 0; i < 4; i++) {
    const a = i * 2.1 + seed;
    const r = i ? s * 0.26 : 0;
    const h = s * (i ? 0.45 + 0.3 * hash(i, seed, 223) : 1);
    k.deco(
      s * (i ? 0.17 : 0.24),
      h,
      s * (i ? 0.17 : 0.24),
      i % 2 ? c2 : c,
      x + r * Math.cos(a),
      y - 0.06,
      z + r * Math.sin(a),
      { glow: true, ry: a, rx: i ? 0.42 * Math.sin(a) : 0, rz: i ? -0.42 * Math.cos(a) : 0.08 },
    );
  }
}
/** A tall jar, standing, or lying where it rolled. */
export function jar(k: Kit, x: number, y: number, z: number, seed: number, lying = false) {
  const c = ['#c9785a', '#d99a6a', '#b5654a'][seed % 3];
  const s = 0.8 + 0.3 * hash(seed, 5, 224);
  if (lying) {
    const a = hash(seed, 6, 224) * TAU;
    const i = Math.cos(a);
    const j = -Math.sin(a);
    k.deco(0.72 * s, 0.5 * s, 0.5 * s, c, x, y, z, { ry: a });
    k.deco(0.36 * s, 0.24 * s, 0.24 * s, c, x + i * 0.5 * s, y + 0.1, z + j * 0.5 * s, { ry: a });
    k.deco(0.09, 0.34 * s, 0.34 * s, '#f1dcb8', x + i * 0.7 * s, y + 0.05, z + j * 0.7 * s, { ry: a });
    return;
  }
  k.off(0.5 * s, 0.62 * s, 0.5 * s, c, x, y + 0.14 * s, z);
  k.deco(0.32 * s, 0.16 * s, 0.32 * s, c, x, y, z);
  k.deco(0.54 * s, 0.12 * s, 0.54 * s, '#f1dcb8', x, y + 0.42 * s, z);
  k.deco(0.24 * s, 0.32 * s, 0.24 * s, c, x, y + 0.74 * s, z);
  k.deco(0.36 * s, 0.08 * s, 0.36 * s, '#f1dcb8', x, y + 1.02 * s, z);
}
/** A column `h` high from its base to the top of its capital, or without one if it is broken off there. */
export function column(k: Kit, x: number, y: number, z: number, h: number, r: number, seed: number, whole = true) {
  const c = STONE[seed % 3];
  const d = r * 2;
  k.off(d + 0.44, 0.3, d + 0.44, STONE[2], x, y, z);
  round(k, x, y + 0.3, z, h - 0.3 - (whole ? 0.5 : 0), d, c, STONE[(seed + 1) % 3]);
  for (let q = y + 1.5; q < y + h - 0.8; q += 1.3) k.deco(d + 0.05, 0.06, d + 0.05, WORN, x, q, z);
  if (whole) {
    k.off(d + 0.3, 0.22, d + 0.3, STONE[3], x, y + h - 0.52, z);
    k.off(d + 0.62, 0.3, d + 0.62, STONE[3], x, y + h - 0.3, z);
  } else {
    k.deco(d * 0.7, 0.5, d * 0.6, c, x + r * 0.2, y + h - 0.28, z, { rz: 0.35, ry: seed });
  }
}
/** A column down on its side, in as many lengths as it broke into. */
export function fallen(k: Kit, a: At, b: At, r: number, seed: number, n = 3) {
  for (let i = 0; i < n; i++) {
    const u = (i + 0.04) / n;
    const v = (i + 0.93) / n;
    const off = 0.5 * r * (hash(i, seed, 225) - 0.5);
    const at = (t: number): At => [
      a[0] + (b[0] - a[0]) * t + off,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t - off,
    ];
    log(k, at(u), at(v), r * 2, STONE[(i + seed) % 3], true, STONE[(i + seed + 1) % 3]);
  }
}
/** Courses of stone showing on a wall that faces a side, from `a` to `b` along it, with some of them green. */
export function courses(
  k: Kit,
  side: Side,
  v: number,
  a: number,
  b: number,
  y0: number,
  y1: number,
  seed: number,
  cs: readonly string[] = STONE,
  skip: (u: number, y: number) => boolean = () => false,
  each = 2.6,
) {
  const along = side === 'n' || side === 's';
  const s = side === 's' || side === 'e' ? 1 : -1;
  for (let i = 0, n = ((b - a) * (y1 - y0)) / each; i < n; i++) {
    const u = a + 0.5 + (b - a - 1) * hash(i, seed, 226);
    const y = y0 + 0.44 * Math.floor(((y1 - y0 - 0.1) / 0.44) * hash(i, seed, 227));
    const w = 0.6 + 0.7 * hash(i, seed, 228);
    if (!skip(u, y))
      k.deco(
        along ? w : 0.08,
        0.4,
        along ? 0.08 : w,
        hash(i, seed, 229) < 0.16 ? WEED[2 + (i % 2)] : cs[i % cs.length],
        along ? u : s * v,
        y,
        along ? s * v : u,
      );
  }
}
/** Glass: unseen and solid to people, `t` thick, with glints across it so that it is there to be noticed. */
export function pane(
  k: Kit,
  ax: Axis,
  x: number,
  y: number,
  z: number,
  l: number,
  h: number,
  seed: number,
  t = 0.16,
  glint = true,
) {
  k.barrier(ax === 'x' ? l : t, h, ax === 'x' ? t : l, x, y, z);
  if (glint && l > 0.8 && h > 0.8) {
    for (let i = 0; i < 2; i++) {
      const u = (hash(seed, i, 230) - 0.5) * l * 0.5 + i * 0.22;
      const q = y + h * (0.35 + 0.25 * hash(seed, i, 231));
      const g = 0.34 + 0.3 * (1 - i);
      k.deco(
        ax === 'x' ? 0.05 : 0.03,
        g,
        ax === 'x' ? 0.03 : 0.05,
        '#e9fbff',
        ax === 'x' ? x + u : x,
        q,
        ax === 'x' ? z : z + u,
        ax === 'x' ? { rz: -0.7 } : { rx: 0.7 },
      );
    }
  }
}
/**
 * Where water stands in the floor of a dry room: a bright line round its edge and a few flecks on it, since the hole
 * itself can't show it.
 */
export function pool(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, seed: number) {
  const c = '#b9f7f2';
  const w = x1 - x0;
  const d = z1 - z0;
  for (const s of both) {
    k.deco(w, 0.05, 0.07, c, (x0 + x1) / 2, y, (z0 + z1) / 2 + s * (d / 2 - 0.035), { glow: true });
    k.deco(0.07, 0.05, d, c, (x0 + x1) / 2 + s * (w / 2 - 0.035), y, (z0 + z1) / 2, { glow: true });
  }
  for (let i = 0; i < 6; i++)
    k.deco(
      0.3 + 0.4 * hash(i, seed, 232),
      0.02,
      0.05,
      '#dffcff',
      x0 + w * (0.15 + 0.7 * hash(i, seed, 233)),
      y + 0.01,
      z0 + d * (0.12 + 0.76 * hash(i, seed, 234)),
      { glow: true, ry: 0.4 * (hash(i, seed, 235) - 0.5) },
    );
}
