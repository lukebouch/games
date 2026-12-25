// The island and planes drawn flat, in the game's own shapes and colors, for the tutorial.
import * as land from '../land.ts';
import * as physics from '../physics.ts';
import {
  ACROSS,
  DOTS,
  DOWN,
  FLOWERS,
  GHOST,
  GINGHAM,
  HEARTS,
  KNIT,
  LAUNDRY,
  PLAIN,
  STARS,
  WIDE,
  edge,
  rows,
  wayOf,
} from '../line/cloth.ts';
import { BRIDGE, HOUSES, INK, LAND, LIGHT, ROOF, ROPE, SUN, TREES, WATER, WOOD, paintOf } from '../scene/look.ts';
import { clamp } from '../../../kit/math.ts';

/**
 * What is painted across the wings, as in livery.ts, only simpler: from where to where along each, from how far back to
 * how far, and how much it leans.
 */
const BANDS: readonly (readonly (readonly number[])[])[] = [
  [[0.66, 0.78]],
  [
    [0.72, 0.97, 0.06, 0.9],
    [0, 0.14],
  ],
  [
    [0.52, 0.59],
    [0.66, 0.73],
    [0.8, 0.87],
  ],
  [
    [0.3, 0.37, 0.03, 0.96, 0.1],
    [0.5, 0.57, 0.03, 0.96, 0.1],
    [0.7, 0.77, 0.03, 0.96, 0.1],
  ],
  [0, 0.18, 0.36, 0.54, 0.72].map(x => [x, x + 0.08, 0.03, 0.96, 0.16]),
  [
    [0, 0.96, 0.27, 0.45],
    [0, 0.94, 0.58, 0.66],
  ],
  [[0.54, 0.68, 0.15, 0.85]],
  [[0, 0.95]],
];
type V = readonly [x: number, y: number, z: number];
export type Eye = { x: number; y: number; z: number; yaw: number; pitch: number };
/** How big the picture is, and how many pieces across the island is drawn in. */
const W = 160;
const H = 90;
const FINE = 190;
/** What the sea fades to. The land's haze would turn it gray. */
const FAR = '#a58fb4';
const LONG = 118;
const sun = (() => {
  const l = Math.hypot(...SUN);
  return SUN.map(n => n / l) as unknown as V;
})();

const hex = (s: string): V => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)) as unknown as V;
const mix = (a: V, b: V, f: number): V => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * f) as unknown as V;
const css = (c: V, k = 1) =>
  '#' +
  c
    .map(v =>
      clamp(Math.round(v * k), 0, 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
/** Warm where the sun is, and plum where it isn't. */
const lit = (c: V, light: number): V => {
  const f = clamp(light, 0, 1);
  return [c[0] * (0.46 + 0.62 * f), c[1] * (0.34 + 0.62 * f), c[2] * (0.56 + 0.24 * f)];
};

export class Sketch {
  private g: CanvasRenderingContext2D;
  private eye: Eye;
  constructor(g: CanvasRenderingContext2D, eye: Eye) {
    this.g = g;
    this.eye = eye;
  }
  /** Where something is in the picture, and how far off. */
  at(x: number, y: number, z: number): V {
    const { eye: e } = this;
    const s = Math.sin(e.yaw);
    const c = Math.cos(e.yaw);
    const sp = Math.sin(e.pitch);
    const cp = Math.cos(e.pitch);
    const dx = x - e.x;
    const dy = y - e.y;
    const dz = z - e.z;
    const r = dx * c - dz * s;
    const f = -dx * s - dz * c;
    const d = Math.max(0.5, f * cp + dy * sp);
    const u = dy * cp - f * sp;
    return [W / 2 + (r / d) * LONG, H / 2 - (u / d) * LONG, d];
  }
  poly(pts: readonly (readonly number[])[], fill: string, line = 0, ink = INK) {
    const { g } = this;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (line) {
      g.lineWidth = line;
      g.strokeStyle = ink;
      g.lineJoin = 'round';
      g.stroke();
    }
  }
  path(pts: readonly (readonly number[])[], color: string, w: number) {
    const { g } = this;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.lineWidth = w;
    g.strokeStyle = color;
    g.lineJoin = g.lineCap = 'round';
    g.stroke();
  }
  /** Sky, sea, the island and all that stands on it. */
  scenery() {
    const { eye: e } = this;
    const bands = [LIGHT.top, '#8577b0', '#c98aa0', LIGHT.rose, '#f0b28e', LIGHT.haze, '#ffd9a0'].map(hex);
    const mid = H / 2 + Math.tan(e.pitch) * LONG;
    for (let i = 0; i < 42; i++) {
      const y = mid - 92 + (i * 92) / 42;
      const f = (i / 42) * (bands.length - 1);
      const k = Math.floor(f);
      this.poly(
        [
          [-2, y - 0.1],
          [W + 2, y - 0.1],
          [W + 2, y + 2.5],
          [-2, y + 2.5],
        ],
        css(mix(bands[k], bands[Math.min(k + 1, bands.length - 1)], f - k)),
      );
    }
    const r = land.rng(3);
    for (let i = 0; i < 9; i++) {
      const x = r() * 170 - 5;
      const y = mid - 12 - r() * 46;
      const w = 10 + r() * 26;
      this.poly(
        Array.from({ length: 18 }, (_, k) => {
          const a = (k / 18) * Math.PI * 2;
          return [x + Math.cos(a) * w, y + Math.sin(a) * w * 0.09 * (1 + 0.5 * Math.sin(k * 2.3 + i))];
        }),
        i % 3 ? '#f3dcae' : '#d7a0a8',
      );
    }
    this.poly(
      [
        [-2, mid - 0.2],
        [W + 2, mid - 0.2],
        [W + 2, H + 2],
        [-2, H + 2],
      ],
      css(mix(hex(WATER.deep), hex(FAR), 0.58)),
    );
    // Back to front, in rows across the view.
    const rows = Math.round(FINE * 0.9);
    const far = 1050;
    const near = 24;
    const row = (k: number) => far * (near / far) ** (k / rows);
    const c = Math.cos(e.yaw);
    const s = Math.sin(e.yaw);
    const spot = (i: number, d: number): V => {
      const r = (((i / FINE - 0.5) * W * 1.1) / LONG) * d;
      const x = e.x - s * d + c * r;
      const z = e.z - c * d - s * r;
      return [x, land.surface(x, z), z];
    };
    const things: { d: number; draw: () => void }[] = [];
    const depth = (x: number, z: number) => -(x - e.x) * s - (z - e.z) * c;
    this.stand(things, depth);
    things.sort((a, b) => b.d - a.d);
    const high: number[] = Array(FINE + 1).fill(mid);
    for (let k = 0, t = 0; k < rows; k++) {
      const d0 = row(k);
      const d1 = row(k + 1);
      const a = Array.from({ length: FINE + 1 }, (_, i) => spot(i, d0));
      const b = Array.from({ length: FINE + 1 }, (_, i) => spot(i, d1));
      const pa = a.map(p => this.at(...p));
      const pb = b.map(p => this.at(...p));
      const haze = clamp((d0 - 180) / 1500, 0, 0.62);
      for (let i = 0; i < FINE; i++) {
        const [x, y, z] = [0, 1, 2].map(n => (a[i][n] + b[i + 1][n]) / 2);
        const g = land.ground(x, z);
        let col: V;
        if (g < 0.3) {
          col = mix(hex(WATER.deep), hex(WATER.shallow), land.smooth(-18, -1, g) * 0.9);
        } else {
          const nx = (land.ground(x - 5, z) - land.ground(x + 5, z)) / 10;
          const nz = (land.ground(x, z - 5) - land.ground(x, z + 5)) / 10;
          const l = Math.hypot(nx, 1, nz);
          const ny = 1 / l;
          const q = land.lumps(x * 0.05, (z - 560) * 0.05) - 0.5;
          col =
            y < 2
              ? hex(LAND[0])
              : mix(
                  mix(
                    mix(hex(LAND[1]), hex(LAND[2]), land.smooth(-0.2, 0.2, q)),
                    hex(LAND[3]),
                    land.smooth(0.85, 0.62, ny),
                  ),
                  hex(LAND[4]),
                  land.smooth(105, 135, y + q * 60) * land.smooth(0.42, 0.62, ny),
                );
          col = lit(
            col,
            0.12 + 1.5 * Math.max(0, (nx * sun[0] + sun[1] + nz * sun[2]) / l) * +!land.shaded(x, y, z, sun),
          );
        }
        const seen = css(mix(col, hex(g < 0.3 ? FAR : LIGHT.haze), haze));
        this.poly(
          [pa[i], pa[i + 1], pb[i + 1], pb[i]].map(p => [p[0], p[1]]),
          seen,
          0.25,
          seen,
        );
      }
      // Ink along the top of whatever stands in front of something further off.
      for (let i = 0; i < FINE; i++) {
        if (pb[i][1] < high[i] - 1.3 && pb[i + 1][1] < high[i + 1] + 1 && b[i][1] > 1)
          this.path(
            [pb[i], pb[i + 1]].map(p => [p[0], p[1]]),
            INK,
            0.28,
          );
      }
      for (let i = 0; i <= FINE; i++) high[i] = Math.min(high[i], pb[i][1]);
      for (; t < things.length && things[t].d > d1; t++) things[t].draw();
    }
  }
  private stand(out: { d: number; draw: () => void }[], depth: (x: number, z: number) => number) {
    const r = land.rng(31);
    const seen = (p: V) => p[0] > -12 && p[0] < W + 12;
    for (let i = 0, n = 0; i < 26000 && n < 2400; i++) {
      const x = (r() - 0.5) * 1100;
      const z = 450 - r() * 950;
      const d = depth(x, z);
      const y = d > 12 && d < 520 ? land.ground(x, z) : 0;
      if (
        y < 4 ||
        y > 95 ||
        Math.abs(land.ground(x + 2, z) - y) + Math.abs(land.ground(x, z + 2) - y) > 4.5 ||
        land.lumps(x * 0.02, (z - 560) * 0.02) < 0.44
      )
        continue;
      const p = this.at(x, y, z);
      if (!seen(p)) continue;
      n++;
      const u = (LONG / p[2]) * (0.75 + (n % 5) * 0.11);
      const col = css(lit(hex(TREES[n % 3]), 0.35));
      out.push({
        d,
        draw: () => {
          for (const [w, lo, hi] of [
            [1.5, 0.2, 4.4],
            [1.1, 2.6, 7],
          ])
            this.poly(
              [
                [p[0] - w * u, p[1] - lo * u],
                [p[0] + w * u, p[1] - lo * u],
                [p[0], p[1] - hi * u],
              ],
              col,
              u > 0.4 ? 0.22 : 0,
            );
        },
      });
    }
    for (const h of land.houses()) {
      const d = depth(h.x, h.z);
      const p = this.at(h.x, h.y, h.z);
      const u = LONG / p[2];
      if (d > 14 && seen(p))
        out.push({
          d,
          draw: () => {
            this.poly(
              [
                [p[0] - 3.4 * u, p[1]],
                [p[0] + 3.4 * u, p[1]],
                [p[0] + 3.4 * u, p[1] - 6 * u],
                [p[0] - 3.4 * u, p[1] - 6 * u],
              ],
              css(lit(hex(HOUSES[h.kind % 4]), 0.75)),
              0.25,
            );
            this.poly(
              [
                [p[0] - 4.3 * u, p[1] - 5.6 * u],
                [p[0] + 4.3 * u, p[1] - 5.6 * u],
                [p[0] + 2.8 * u, p[1] - 9.4 * u],
                [p[0] - 2.8 * u, p[1] - 9.4 * u],
              ],
              css(lit(hex(ROOF), 0.4)),
              0.25,
            );
          },
        });
    }
    const B = land.BRIDGE;
    const d = depth(B.x, B.z);
    const red = css(lit(hex(BRIDGE), 0.8));
    const u = LONG / Math.max(1, d);
    const line = (pts: V[], w: number) => {
      const q = pts.map(p => this.at(...p)).map(p => [p[0], p[1]]);
      this.path(q, INK, w * u + 0.5);
      this.path(q, red, w * u);
    };
    if (d > 40)
      out.push({
        d,
        draw: () => {
          line(
            [
              [B.x - B.reach, B.deck, B.z],
              [B.x + B.reach, B.deck, B.z],
            ],
            1.8,
          );
          for (const s of [-1, 1]) {
            line(
              [
                [B.x + s * B.tower, 2, B.z],
                [B.x + s * B.tower, 73, B.z],
              ],
              2.6,
            );
            line(
              [
                [B.x + s * B.tower, B.top, B.z],
                [B.x + s * 112, B.deck, B.z],
              ],
              0.7,
            );
          }
          line(
            Array.from({ length: 15 }, (_, i): V => {
              const t = (i / 7 - 1) * B.tower;
              return [B.x + t, ((t * t) / (B.tower * B.tower)) * 28 + 43, B.z];
            }),
            0.7,
          );
        },
      });
  }
  /** A washing line and what is still on it. */
  strung(s: land.Strung, left: (i: number) => boolean) {
    for (const [e, y] of [
      [s.a, s.foot[0]],
      [s.b, s.foot[1]],
    ] as const) {
      const a = this.at(e[0], y, e[2]);
      const b = this.at(e[0], e[1] + 1, e[2]);
      this.path([a, b], INK, (LONG / b[2]) * 0.8 + 0.5);
      this.path([a, b], css(lit(hex('#8a5a3c'), 0.6)), (LONG / b[2]) * 0.8);
    }
    const pts = Array.from({ length: 13 }, (_, i) => {
      const k = i / 6 - 1;
      const m = (n: 0 | 1 | 2) => (s.a[n] + s.b[n]) / 2 + ((s.b[n] - s.a[n]) / 2) * k;
      return this.at(m(0), s.a[1] - 1.4 * (1 - k * k), m(2));
    });
    this.path(pts, ROPE, 0.45);
    for (const [i, p] of s.pegs.entries()) {
      if (left(i)) this.wash(p.kind, p.x, p.y, p.z, p.id, 2.7);
    }
  }
  /** A piece of laundry, facing whoever looks, the `way`th of its kind. */
  wash(kind: number, x: number, y: number, z: number, way: number, size: number, lean = 0) {
    const p = this.at(x, y, z);
    const u = (LONG / p[2]) * size;
    const { sheets, marks, pins } = LAUNDRY[kind];
    const [print, base, other] = wayOf(kind, way);
    const a = css(lit(hex(base), 0.9));
    const b = css(lit(hex(other), 0.9));
    const shade = css(lit(hex(base), 0.35));
    const c = Math.cos(lean);
    const s = Math.sin(lean);
    const put = (q: readonly number[]) => [p[0] + (q[0] * c - q[1] * s) * u, p[1] + (q[1] * c + q[0] * s) * u];
    for (const l of sheets) this.poly([...l.left, ...[...l.right].reverse()].map(put), a, 0.7);
    for (const l of sheets) {
      this.poly([...l.left, ...[...l.right].reverse()].map(put), a);
      if (print === PLAIN) continue;
      // Stripes and checks as bands from edge to edge, and everything else as spots.
      const top = l.left[0][1];
      const end = l.left.at(-1)![1];
      const band = (y0: number, y1: number, fill: string) => {
        const cut = rows(l, 9).filter(y => y > y0 && y < y1);
        const ys = [y0, ...cut, y1];
        this.poly(
          [...ys.map(y => [edge(l.left, y), y]), ...ys.reverse().map(y => [edge(l.right, y), y])].map(put),
          fill,
        );
      };
      const n = print === WIDE ? 2.1 : print === GINGHAM ? 4.6 : 5.2;
      if (print === ACROSS || print === WIDE || print === GINGHAM) {
        for (let i = 0; i < end * n; i++) {
          if (i / n >= top && (i + 0.5) / n <= end) band(i / n, (i + 0.5) / n, print === GINGHAM ? b + '88' : b);
        }
      }
      if (print === DOWN || print === GINGHAM) {
        for (let x = -5; x <= 5; x++) {
          const at = x * 0.17;
          const in_ = l.left.map(q => q[1]).filter(y => edge(l.left, y) <= at && edge(l.right, y) >= at + 0.07);
          if (in_.length > 1)
            this.poly(
              [
                [at, in_[0]],
                [at + 0.07, in_[0]],
                [at + 0.07, in_.at(-1)!],
                [at, in_.at(-1)!],
              ].map(put),
              print === GINGHAM ? b + '88' : b,
            );
        }
      }
      if (print === GHOST) {
        for (const [x, y, r] of [
          [-0.18, 0.46, 0.1],
          [0.18, 0.46, 0.1],
          [0, 0.82, 0.08],
        ])
          this.poly(
            Array.from({ length: 12 }, (_, i) =>
              put([x + Math.cos((i / 6) * Math.PI) * r, y + Math.sin((i / 6) * Math.PI) * r * 1.3]),
            ),
            b,
          );
      }
      if (print === KNIT) {
        band(0.26, 0.31, b);
        band(0.4, 0.5, b);
        band(0.6, 0.65, b);
      }
      if (print === DOTS || print === HEARTS || print === STARS || print === FLOWERS) {
        for (let j = 0; j * 0.28 + 0.2 < end; j++) {
          for (let i = -4; i <= 4; i++) {
            const x = i * 0.28 + (j % 2) * 0.14;
            const y = j * 0.28 + 0.2;
            if (y > top + 0.05 && x - 0.08 > edge(l.left, y) && x + 0.08 < edge(l.right, y))
              this.poly(
                (print === HEARTS
                  ? [
                      [0, 0.09],
                      [-0.09, -0.02],
                      [-0.05, -0.08],
                      [0, -0.04],
                      [0.05, -0.08],
                      [0.09, -0.02],
                    ]
                  : [
                      [0, -0.07],
                      [0.06, -0.03],
                      [0.06, 0.04],
                      [0, 0.07],
                      [-0.06, 0.04],
                      [-0.06, -0.03],
                    ]
                ).map(([dx, dy]) => put([x + dx, y + dy])),
                b,
              );
          }
        }
      }
    }
    for (const m of marks) {
      if (m.how === 'hole') {
        if (m.pts.every(q => q[1] < 0.3))
          this.poly(
            m.pts.map(q => put([q[0], Math.max(0, q[1])])),
            shade,
          );
      } else if (m.how === 'trim') {
        if (!m.wide) this.poly(m.pts.map(put), b);
        // Squared off, so that it ends where the cloth does.
        else if (m.pts.length === 2) {
          const [[x0, y0], [x1, y1]] = m.pts;
          const d = m.wide / 2 / Math.hypot(x1 - x0, y1 - y0);
          const nx = (y0 - y1) * d;
          const ny = (x1 - x0) * d;
          this.poly(
            [
              [x0 + nx, y0 + ny],
              [x1 + nx, y1 + ny],
              [x1 - nx, y1 - ny],
              [x0 - nx, y0 - ny],
            ].map(put),
            b,
          );
        } else {
          this.path(m.pts.map(put), b, m.wide * u);
        }
      } else if (m.how === 'seam' && u * m.wide! > 0.08) this.path(m.pts.map(put), shade, m.wide! * u);
    }
    for (const x of [-pins, pins])
      this.path(
        [
          [x, -0.12],
          [x, 0.12],
        ].map(put),
        '#d9a45c',
        0.07 * u,
      );
  }
  /** What someone trails, as `Trail.hang` gives it. */
  line(
    b: { x: number; y: number; z: number; yaw: number; pitch: number },
    hang: readonly number[],
    kinds: readonly number[],
    t: number,
  ) {
    if (!kinds.length) return;
    const tail = this.at(b.x + Math.sin(b.yaw) * 3.5, b.y - Math.sin(b.pitch) * 3.5, b.z + Math.cos(b.yaw) * 3.5);
    const pts = [tail, ...kinds.map((_, i) => this.at(hang[3 + i * 3], hang[4 + i * 3], hang[5 + i * 3]))];
    this.path(pts, INK, 0.8);
    this.path(pts, ROPE, 0.4);
    kinds.forEach((k, i) =>
      this.wash(
        k,
        hang[3 + i * 3],
        hang[4 + i * 3],
        hang[5 + i * 3],
        kinds.indexOf(k) === i ? 0 : 1,
        1.5,
        Math.sin(t * 5 - i) * 0.12,
      ),
    );
  }
  plane(
    b: Pick<physics.Body, 'x' | 'y' | 'z' | 'yaw' | 'pitch' | 'w' | 'roll' | 'side'>,
    color: number,
    body = paintOf(color)[0],
  ) {
    const [, wings, mark] = paintOf(color);
    const a = physics.lean(b);
    const [cy, sy, cp, sp, cr, sr] = [
      Math.cos(b.yaw),
      Math.sin(b.yaw),
      Math.cos(b.pitch),
      Math.sin(b.pitch),
      Math.cos(a),
      Math.sin(a),
    ];
    const turn = (x: number, y: number, z: number): V => {
      const X = x * cr - y * sr;
      const Y = x * sr + y * cr;
      const yy = Y * cp - z * sp;
      const zz = z * cp + Y * sp;
      return [X * cy + zz * sy, yy, -X * sy + zz * cy];
    };
    const put = (p: V): V => {
      const [x, y, z] = turn(...p);
      return this.at(b.x + x, b.y + y, b.z + z);
    };
    const faces: { pts: V[]; d: number; fill: string; line?: number }[] = [];
    const face = (pts: V[], color: string, light = 0.8, d?: number) => {
      const q = pts.map(put);
      const far = d ?? q.reduce((n, p) => n + p[2], 0) / q.length;
      faces.push({ pts: q, d: far, fill: css(lit(hex(color), light)) });
      return far;
    };
    const prof = [
      [0.06, -2.4],
      [0.42, -2.3],
      [0.57, -1.7],
      [0.57, -0.6],
      [0.5, 0.8],
      [0.32, 2.3],
      [0.1, 3.7],
    ];
    const N = 8;
    for (let i = 0; i + 1 < prof.length; i++) {
      for (let k = 0; k < N; k++) {
        const p = (j: number, n: number): V => {
          const an = (n / N) * Math.PI * 2;
          const [r, z] = prof[j];
          return [Math.cos(an) * r, Math.sin(an) * r, z];
        };
        const n = turn(Math.cos(((k + 0.5) / N) * Math.PI * 2), Math.sin(((k + 0.5) / N) * Math.PI * 2), 0);
        face(
          [p(i, k), p(i, k + 1), p(i + 1, k + 1), p(i + 1, k)],
          i ? body : '#4a3a38',
          0.45 + 0.6 * Math.max(0, n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2]),
        );
      }
    }
    const wing = (span: number, y: number, z: number, chord: number, fill: string, band: boolean, dihedral: number) => {
      for (const d of [-1, 1]) {
        const at = (x: number, w: number): V => [d * x * span, y + x * span * dihedral, z + w * chord];
        const tip = [
          [0.82, 0.02],
          [0.93, 0.08],
          [1, 0.45],
          [0.93, 0.85],
          [0.82, 0.95],
        ] as const;
        const far = face(
          [at(0, 0), ...tip.map(([x, w]) => at(x, w)), at(0, 1)],
          fill,
          turn(0, 1, 0)[1] > 0 ? 0.95 : 0.55,
        );
        if (band) {
          for (const [x0, x1, w0 = 0.03, w1 = 0.96, skew = 0] of BANDS[color] ?? BANDS[0]) {
            if (color !== 7 || d < 0 === y > 0)
              face([at(x0, w0), at(x1, w0), at(x1 + skew, w1), at(x0 + skew, w1)], mark, 0.9, far - 0.01);
          }
        }
      }
    };
    wing(4, -0.42, -1.1, 1.25, wings, true, 0.05);
    wing(4.5, 0.95, -1.45, 1.35, wings, true, 0.03);
    wing(1.6, 0.12, 2.75, 0.85, wings, false, 0.02);
    face(
      [
        [0, 0.12, 2.7],
        [0, 1.2, 3.1],
        [0, 1.3, 3.6],
        [0, 0.12, 3.8],
      ],
      paintOf(color)[0],
      0.85,
    );
    const u = LONG / put([0, 0, 0])[2];
    faces.sort((p, q) => q.d - p.d);
    for (const f of faces) this.poly(f.pts, '', u * 0.16 + 0.5);
    const strut = (p: V, q: V) => this.path([put(p), put(q)], css(lit(hex(WOOD), 0.5)), Math.max(0.25, u * 0.09));
    const ball = (p: V, r: number, c: string) => {
      const o = put(p);
      this.poly(
        Array.from({ length: 12 }, (_, i) => [
          o[0] + Math.cos((i / 12) * 6.283) * r * u,
          o[1] + Math.sin((i / 12) * 6.283) * r * u,
        ]),
        css(lit(hex(c), 0.8)),
        Math.max(0.15, u * 0.05),
      );
    };
    for (const d of [-1, 1]) {
      ball([d * 0.75, -1.25, -1.05], 0.36, '#2c2a29');
      strut([d * 0.3, -0.4, -1.1], [d * 0.72, -1.2, -1.05]);
    }
    const mid = put([0, 0.9, 0])[2];
    let seated = false;
    const pilot = () => {
      seated = true;
      for (const d of [-1, 1]) {
        strut([d * 3, -0.35, -0.7], [d * 3, 1, -0.9]);
        strut([d * 0.45, 0.4, -0.9], [d * 0.55, 1, -0.9]);
      }
      ball([0, 0.58, 0.45], 0.3, '#6e4a30');
      const s1 = put([0, 0.75, 0.55]);
      const s2 = put([0.1, 0.85, 1.9]);
      this.path([s1, s2], '#f0e6d0', Math.max(0.3, u * 0.13));
      ball([0, 0.95, 0.42], 0.23, '#5b3a26');
    };
    for (const f of faces) {
      if (!seated && f.d < mid && turn(0, 1, 0)[1] < 0.2) pilot();
      this.poly(f.pts, f.fill, 0.12, f.fill);
    }
    if (!seated) pilot();
    this.poly(
      Array.from({ length: 20 }, (_, i) =>
        put([Math.cos((i / 20) * 6.283) * 1.25, Math.sin((i / 20) * 6.283) * 1.25, -2.5]),
      ),
      '#fff3dc55',
    );
  }
  hoop(s: land.Spot) {
    const R = land.HOOP - 1.5;
    const N = 40;
    const put = (i: number): V => {
      const a = (i / N) * Math.PI * 2;
      const x = Math.cos(a) * R;
      return this.at(s.x + x * Math.cos(s.yaw), s.y + Math.sin(a) * R, s.z - x * Math.sin(s.yaw));
    };
    const u = LONG / this.at(s.x, s.y, s.z)[2];
    const pts = Array.from({ length: N + 1 }, (_, i) => put(i));
    this.path(pts, INK, 2.3 * u + 0.7);
    this.path(pts, css(lit(hex('#d9a04e'), 0.95)), 2.3 * u);
    for (let i = 0; i < N; i += 2) this.path([pts[i], pts[i + 1]], i % 10 ? '#b97a34' : '#e2533f', 2.3 * u * 0.75);
  }
  pin(x: number, y: number, z: number) {
    const p = this.at(x, y, z);
    const u = LONG / p[2];
    this.poly(
      [
        [p[0] - 1.1 * u, p[1] - 0.4 * u],
        [p[0] + 1.1 * u, p[1] - 0.4 * u],
        [p[0] + 1.1 * u, p[1] + 0.4 * u],
        [p[0] - 1.1 * u, p[1] + 0.4 * u],
      ],
      '#d9a45c',
      0.4,
    );
  }
}
