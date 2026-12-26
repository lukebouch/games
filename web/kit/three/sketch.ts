// A small painter for the tutorial's pictures: the game's own boxes on a plain canvas.
import { Rig } from './rig.ts';

type Face = {
  p: number[];
  d: number;
  c: string;
  layer: number;
  /** Lines of grain over it. */ lines?: number[][];
  ink?: string;
  /** What of a paper shape the light falls on, and on that what shines, each as pieces of outline. */ lit?: number[][];
  tone?: string;
  shine?: number[][];
  gleam?: string;
  /** Which sticker it is a piece of. */ of?: number;
};
/**
 * Everything cut out of paper instead: one flat ink where the light falls and another where it doesn't, with round
 * things round. `tones` gives a painted colour's inks, and `edge` is what stickers are cut out of.
 */
export type Paper = { tones(c: string): readonly [lit: string, shade: string, shine: string]; edge: string };
/** Set by a game while its own pictures are drawn. A Sketch keeps what it was as it was made. */
export const paper: { now: Paper | null } = { now: null };
/**
 * The light on paper, from over the left shoulder of whoever looks: to the right, up and toward them. What it takes to
 * be lit, and to shine.
 */
const LX = -0.46;
const LY = 0.77;
const LZ = 0.45;
const LIT = 0.16;
const SHINES = 0.955;
/**
 * How round a box is that says nothing of it, the most that comes to in metres, and how big one is that keeps its
 * corners.
 */
const SOFT = 0.42;
const CORNER = 0.09;
const SCENERY = 2.2;
/**
 * A ball cut in eight along the axes and moved apart, as in shapes.ts, by how many steps there are to a quarter turn.
 */
const NETS = [1, 2, 3, 5].map(n => {
  const way: number[] = [];
  const oct: number[] = [];
  const ring = 4 * (n + 1);
  const rows = 2 * (n + 1);
  for (let j = 0; j < rows; j++) {
    const top = j > n;
    const a = (((top ? j - 1 : j) / n - 1) * Math.PI) / 2;
    const y = Math.sin(a);
    const k = Math.cos(a);
    for (let i = 0; i < ring; i++) {
      const q = Math.floor(i / (n + 1));
      const b = ((q + (i % (n + 1)) / n) * Math.PI) / 2;
      way.push(Math.cos(b) * k, y, Math.sin(b) * k);
      oct.push(q === 0 || q === 3 ? 1 : -1, top ? 1 : -1, q < 2 ? 1 : -1);
    }
  }
  return { way, oct, ring, rows };
});
const SIDES = [
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [2, 1],
  [2, -1],
];
const shades = new Map<string, string>();
/** Sunlit from above and the left, as on the field. */
function shade(c: string, k: number) {
  const key = c + k.toFixed(2);
  let s = shades.get(key);
  if (!s) {
    const n = parseInt(c.slice(1), 16);
    const q = (v: number) => Math.min(255, Math.round(v * k));
    shades.set(key, (s = `rgb(${q((n >> 16) & 255)},${q((n >> 8) & 255)},${q(n & 255)})`));
  }
  return s;
}
export class Sketch {
  readonly rig: Rig;
  /** Higher layers are painted over lower ones, whatever is nearer. */
  layer = 1;
  /** Each box goes over the ones before it, until the next paint(). */
  stacked = false;
  /** Colours of box that are drawn with a wood grain. */
  woods: readonly string[] = [];
  /** In paper, whether anything shines. */
  gloss = false;
  private readonly paper = paper.now;
  private sheet = 0;
  private edges: number[] = [0];
  private g: CanvasRenderingContext2D;
  private faces: Face[] = [];
  private w: number;
  private h: number;
  private e = { x: 0, y: 1.65, z: 0, sy: 0, cy: 1, sp: 0, cp: 1, f: 1 };
  constructor(g: CanvasRenderingContext2D, w: number, h: number) {
    this.g = g;
    this.w = w;
    this.h = h;
    this.rig = new Rig((m, bw, bh, bd, c, kind, round, taper) => {
      if (this.paper) this.cut(m, bw / 2, bh / 2, bd / 2, c, kind, round, taper);
      else this.put(m, [bw / 2, bh / 2, bd / 2], c);
    });
    this.rig.smooth = !!this.paper;
  }
  /**
   * In paper, all that is added until the next, or until paint(), is one sticker, with a pale edge `px` wide round it.
   */
  sticker(px: number) {
    if (this.paper) {
      this.edges.push(px);
      this.sheet = px ? this.edges.length - 1 : 0;
    }
    return this;
  }
  eye(x: number, y: number, z: number, yaw: number, pitch: number, fov = 60) {
    this.e = {
      x,
      y,
      z,
      sy: Math.sin(yaw),
      cy: Math.cos(yaw),
      sp: Math.sin(pitch),
      cp: Math.cos(pitch),
      f: this.h / 2 / Math.tan((fov * Math.PI) / 360),
    };
    return this;
  }
  /** Looks at a point from another. */
  look(x: number, y: number, z: number, tx: number, ty: number, tz: number, fov = 50) {
    return this.eye(x, y, z, Math.atan2(x - tx, z - tz), Math.atan2(ty - y, Math.hypot(tx - x, tz - z)), fov);
  }
  private view(x: number, y: number, z: number): [number, number, number] {
    const e = this.e;
    const dx = x - e.x;
    const dy = y - e.y;
    const dz = z - e.z;
    const r = dx * e.cy - dz * e.sy;
    const f = -dx * e.sy - dz * e.cy;
    return [r, dy * e.cp - f * e.sp, f * e.cp + dy * e.sp];
  }
  at(x: number, y: number, z: number) {
    const [r, u, f] = this.view(x, y, z);
    const k = this.e.f / Math.max(0.05, f);
    return { x: this.w / 2 + r * k, y: this.h / 2 - u * k, k };
  }
  private put(m: ArrayLike<number>, half: number[], c: string) {
    if (this.stacked) this.layer++;
    for (const [ax, s] of SIDES) {
      const nx = m[ax * 3] * s;
      const ny = m[ax * 3 + 1] * s;
      const nz = m[ax * 3 + 2] * s;
      const mx = m[9] + nx * half[ax];
      const my = m[10] + ny * half[ax];
      const mz = m[11] + nz * half[ax];
      if ((this.e.x - mx) * nx + (this.e.y - my) * ny + (this.e.z - mz) * nz <= 0) continue;
      const u = (ax + 1) % 3;
      const v = (ax + 2) % 3;
      const pts: [number, number, number][] = [];
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const p = half[u] * a;
        const q = half[v] * b;
        pts.push(
          this.view(
            mx + m[u * 3] * p + m[v * 3] * q,
            my + m[u * 3 + 1] * p + m[v * 3 + 1] * q,
            mz + m[u * 3 + 2] * p + m[v * 3 + 2] * q,
          ),
        );
      }
      const l = Math.hypot(nx, ny, nz) || 1;
      const k = 0.72 + (0.28 * ny) / l - (0.1 * nx) / l + (0.1 * nz) / l;
      const lit = Math.max(0.4, Math.min(1.02, k));
      if (this.paper) {
        const u = this.view(this.e.x + nx, this.e.y + ny, this.e.z + nz);
        this.face(pts, this.paper.tones(c)[(u[0] * LX + u[1] * LY - u[2] * LZ) / l > LIT ? 0 : 1]);
        continue;
      }
      this.face(
        pts,
        shade(c, lit),
        this.woods.includes(c) ? this.grain(m, half, ax, [mx, my, mz]) : undefined,
        shade(c, lit * 0.72),
      );
    }
  }
  /** One piece of paper, in the shape it was asked for. */
  private cut(
    m: ArrayLike<number>,
    hx: number,
    hy: number,
    hz: number,
    c: string,
    kind = 0,
    round?: number,
    taper = 1,
  ) {
    const at3 = (x: number, y: number, z: number) => [
      m[9] + m[0] * x + m[3] * y + m[6] * z,
      m[10] + m[1] * x + m[4] * y + m[7] * z,
      m[11] + m[2] * x + m[5] * y + m[8] * z,
    ];
    // A ring is short pieces end to end, so that what is behind shows through it, and what is in a bottle a shorter
    // bottle.
    if (kind === 4) {
      const n = 12;
      const t = hy;
      const a = hx - t;
      const b = hz - t;
      if (a > 0 && b > 0) {
        for (let i = 0; i < n; i++) {
          const q = (i * 2 * Math.PI) / n;
          const u = Math.cos(q);
          const v = Math.sin(q);
          const long = (Math.hypot(v * a, u * b) * Math.PI) / n + t * 0.6;
          this.cut(
            [
              ...[0, 1, 2].map(j => m[j] * u + m[6 + j] * v),
              m[3],
              m[4],
              m[5],
              ...[0, 1, 2].map(j => m[6 + j] * u - m[j] * v),
              ...at3(u * a, 0, v * b),
            ],
            t,
            t,
            long,
            c,
            0,
            0.9,
          );
        }
        return;
      }
    }
    if (kind === 5) {
      const h = (hy * (taper + 1)) / 2;
      if (h > hy * 0.04) this.cut([...Array.from(m).slice(0, 9), ...at3(0, h - hy, 0)], hx, h, hz, c, 0, 1);
      return;
    }
    const big = Math.hypot(m[0], m[1], m[2]);
    const least = Math.min(hx, hy, hz);
    const [cx, cy, cz] = this.view(m[9], m[10], m[11]);
    if (!kind && round === undefined && Math.max(hx, hy, hz) * 2 * big > SCENERY) {
      this.put(m, [hx, hy, hz], c);
      return;
    }
    // A speck.
    if (Math.max(hx, hy, hz) * big * this.e.f < 1.3 * cz) return;
    if (this.stacked) this.layer++;
    const r = kind ? (round ?? 0.18) * least : round === undefined ? Math.min(least * SOFT, CORNER) : round * least;
    const { e } = this;
    /* A large picture is shown smaller than it is drawn. */ const px =
      ((Math.max(hx, hy, hz) * big * e.f) / Math.max(0.08, cz)) * (this.w > 600 ? 0.5 : 1);
    const { way, oct, ring, rows } =
      NETS[kind === 0 && (r * big * e.f) / Math.max(0.08, cz) < 3 ? 0 : px < 7 ? 0 : px < 26 ? 1 : px < 90 ? 2 : 3];
    const at: number[] = [];
    const glow: number[] = [];
    const n = ring * rows;
    let near = Infinity;
    for (let i = 0; i < n; i++) {
      const wx = way[i * 3];
      const wy = way[i * 3 + 1];
      const wz = way[i * 3 + 2];
      const ox = oct[i * 3];
      const oy = oct[i * 3 + 1];
      const oz = oct[i * 3 + 2];
      let x;
      let y;
      let z;
      let fx = wx;
      let fy = wy;
      let fz = wz;
      if (kind === 6) {
        x = wx * hx;
        y = Math.max(0, wy) * 2 * hy - hy;
        z = wz * hz;
        fx = wx / hx;
        fy = wy < 0 ? -1 / hy : wy / hy / 2;
        fz = wz / hz;
      } else if (kind === 1) {
        x = wx * hx;
        y = wy * hy;
        z = wz * hz;
        fx = wx / hx;
        fy = wy / hy;
        fz = wz / hz;
      } else if (kind === 2) {
        let l = Math.hypot(wx, wz);
        let ax = wx / l;
        let az = wz / l;
        if (l < 1e-3) {
          l = Math.SQRT2;
          ax = ox / l;
          az = oz / l;
        }
        x = ax * (hx - r) + wx * r;
        z = az * (hz - r) + wz * r;
        y = oy * (hy - r) + wy * r;
      } else {
        x = ox * (hx - r) + wx * r;
        y = oy * (hy - r) + wy * r;
        z = oz * (hz - r) + wz * r;
      }
      if (taper !== 1) {
        const k = 1 + (taper - 1) * (y / hy / 2 + 0.5);
        x *= k;
        z *= k;
        fy += ((1 - taper) * (Math.abs(fx) * hx + Math.abs(fz) * hz)) / hy / 2;
      }
      const vx = m[0] * x + m[3] * y + m[6] * z + m[9];
      const vy = m[1] * x + m[4] * y + m[7] * z + m[10];
      const vz = m[2] * x + m[5] * y + m[8] * z + m[11];
      const [a, b, d] = this.view(vx, vy, vz);
      if (d < 0.08) return;
      near = Math.min(near, d);
      at.push(a / d, b / d);
      const [p, q, s] = this.view(
        e.x + m[0] * fx + m[3] * fy + m[6] * fz,
        e.y + m[1] * fx + m[4] * fy + m[7] * fz,
        e.z + m[2] * fx + m[5] * fy + m[8] * fz,
      );
      glow.push((p * LX + q * LY - s * LZ) / (Math.hypot(p, q, s) || 1));
    }
    const lit: number[][] = [];
    const shine: number[][] = [];
    const over = (out: number[][], q: number[], least: number) => {
      const l: number[] = [];
      for (let i = 0; i < 4; i++) {
        const a = q[i];
        const b = q[(i + 1) % 4];
        const u = glow[a] - least;
        const v = glow[b] - least;
        if (u > 0) l.push(at[a * 2], at[a * 2 + 1]);
        if (u > 0 !== v > 0) {
          const t = u / (u - v);
          l.push(at[a * 2] + (at[b * 2] - at[a * 2]) * t, at[a * 2 + 1] + (at[b * 2 + 1] - at[a * 2 + 1]) * t);
        }
      }
      if (l.length > 5) out.push(l);
    };
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < ring; i++) {
        const k = (i + 1) % ring;
        const a = j * ring + i;
        const b = a + ring;
        const q = [a, b, j * ring + k + ring, j * ring + k];
        let area = 0;
        for (let o = 0; o < 4; o++) {
          const s = q[o];
          const t = q[(o + 1) % 4];
          area += at[s * 2] * at[t * 2 + 1] - at[t * 2] * at[s * 2 + 1];
        }
        if (area <= 0) continue;
        over(lit, q, LIT);
        if (this.gloss && px > 16 && (kind || (round ?? 0) > 0.6)) over(shine, q, SHINES);
      }
    }
    // The lids of a can.
    if (kind === 2) {
      for (const top of [0, 1]) {
        const q: number[] = [];
        for (let i = 0; i < ring; i++) {
          const o = (top ? (rows - 1) * ring + ring - 1 - i : i) * 2;
          q.push(at[o], at[o + 1]);
        }
        let area = 0;
        for (let i = 0; i < q.length; i += 2) {
          const o = (i + 2) % q.length;
          area += q[i] * q[o + 1] - q[o] * q[i + 1];
        }
        if (area > 0 && glow[top ? n - 1 : 0] > LIT) lit.push(q);
      }
    }
    const [tone, dark, gleam] = this.paper!.tones(c);
    const far = Math.hypot(cx, cy, cz);
    this.faces.push({
      p: hull(at),
      d: far - (cz - near) * 0.4,
      c: dark,
      layer: this.layer,
      lit,
      tone,
      shine,
      gleam,
      of: this.sheet,
    });
  }
  /**
   * Lines along the longest side of a box, bending round a knot, or rings on its ends, for its face across `ax` with
   * its middle at `o`.
   */
  private grain(m: ArrayLike<number>, half: number[], ax: number, o: number[]) {
    const long = half.indexOf(Math.max(...half));
    const end = long === ax;
    const u = end ? (ax + 1) % 3 : long;
    const v = 3 - ax - u;
    const a = half[u];
    const b = half[v];
    const out: number[][] = [];
    const line = (n: number, at: (t: number) => [number, number]) => {
      const l: number[] = [];
      for (let i = 0; i <= n; i++) {
        const [p, q] = at(i / n);
        const e = this.view(
          o[0] + m[u * 3] * p + m[v * 3] * q,
          o[1] + m[u * 3 + 1] * p + m[v * 3 + 1] * q,
          o[2] + m[u * 3 + 2] * p + m[v * 3 + 2] * q,
        );
        if (e[2] < 0.08) return;
        l.push(e[0] / e[2], e[1] / e[2]);
      }
      out.push(l);
    };
    if (end) {
      for (const k of [0.3, 0.65])
        line(12, t => [Math.cos(t * Math.PI * 2) * a * k, Math.sin(t * Math.PI * 2) * b * k]);
      return out;
    }
    const n = Math.max(2, Math.round((b * 2) / 0.028));
    const seed = a * 91 + b * 57;
    const knot = a * 0.5 * Math.sin(seed * 3.1);
    for (let i = 0; i < n; i++) {
      const y = (((i + 0.5) / n) * 2 - 1) * b;
      line(20, t => {
        const p = (t * 2 - 1) * a;
        const bulge = Math.exp(-(((p - knot) / 0.045) ** 2)) * Math.exp(-((y / 0.04) ** 2)) * 0.01 * (y < 0 ? -1 : 1);
        return [p, Math.max(-b, Math.min(b, y + bulge + 0.003 * Math.sin(p * 17 + seed + i)))];
      });
    }
    return out;
  }
  /** A flat patch of the ground or any level surface. */
  flat(x0: number, z0: number, x1: number, z1: number, y: number, c: string) {
    this.face([this.view(x0, y, z0), this.view(x1, y, z0), this.view(x1, y, z1), this.view(x0, y, z1)], c);
  }
  private face(pts: [number, number, number][], c: string, lines?: number[][], ink?: string) {
    const out: number[] = [];
    const N = 0.08;
    let d = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (a[2] > N) out.push(a[0] / a[2], a[1] / a[2]);
      if (a[2] > N !== b[2] > N) {
        const t = (N - a[2]) / (b[2] - a[2]);
        out.push((a[0] + (b[0] - a[0]) * t) / N, (a[1] + (b[1] - a[1]) * t) / N);
      }
      d += Math.hypot(a[0], a[1], a[2]);
    }
    if (out.length > 5)
      this.faces.push({ p: out, d: d / pts.length, c, layer: this.layer, lines, ink, of: this.sheet });
  }
  paint() {
    if (this.paper) {
      this.paste(this.paper);
      return;
    }
    const { g, w, h, e } = this;
    this.faces.sort((a, b) => a.layer - b.layer || b.d - a.d);
    g.lineJoin = 'round';
    g.lineWidth = 0.8;
    for (const f of this.faces) {
      g.beginPath();
      for (let i = 0; i < f.p.length; i += 2) g.lineTo(w / 2 + f.p[i] * e.f, h / 2 - f.p[i + 1] * e.f);
      g.closePath();
      g.fillStyle = f.c;
      g.fill();
      if (!f.layer) {
        g.strokeStyle = f.c;
        g.stroke();
      }
      if (f.lines) {
        g.strokeStyle = f.ink!;
        for (const l of f.lines) {
          g.beginPath();
          for (let i = 0; i < l.length; i += 2) g.lineTo(w / 2 + l[i] * e.f, h / 2 - l[i + 1] * e.f);
          g.stroke();
        }
      }
    }
    this.faces = [];
    this.layer = 1;
    this.stacked = false;
  }
  /** paint(), in paper: each sticker as a whole, its edge first. */
  private paste({ edge }: Paper) {
    const { g, w, h, e } = this;
    const X = w / 2;
    const Y = h / 2;
    const line = (l: number[]) => {
      g.moveTo(X + l[0] * e.f, Y - l[1] * e.f);
      for (let i = 2; i < l.length; i += 2) g.lineTo(X + l[i] * e.f, Y - l[i + 1] * e.f);
      g.closePath();
    };
    const order = (a: Face, b: Face) => a.layer - b.layer || b.d - a.d;
    const whole = new Map<number, Face[]>();
    for (const f of this.faces) {
      if (f.of) {
        const l = whole.get(f.of);
        if (l) l.push(f);
        else whole.set(f.of, [f]);
      }
    }
    const all: { layer: number; d: number; l: Face[]; of: number }[] = this.faces
      .filter(f => !f.of)
      .map(f => ({ layer: f.layer, d: f.d, l: [f], of: 0 }));
    for (const [of, l] of whole)
      all.push({ layer: l[0].layer, d: l.reduce((a, f) => a + f.d, 0) / l.length, l: l.sort(order), of });
    all.sort((a, b) => a.layer - b.layer || b.d - a.d);
    g.save();
    g.lineJoin = 'round';
    for (const { l, of } of all) {
      if (of) {
        g.beginPath();
        for (const f of l) line(f.p);
        g.strokeStyle = g.fillStyle = edge;
        g.lineWidth = this.edges[of] * 2;
        g.stroke();
        g.fill();
      }
      for (const f of l) {
        g.beginPath();
        line(f.p);
        g.fillStyle = f.c;
        g.fill();
        // The ground is one sheet, so no join shows between its pieces.
        if (!f.layer) {
          g.strokeStyle = f.c;
          g.lineWidth = 0.8;
          g.stroke();
        }
        if (f.lit?.length) {
          g.beginPath();
          for (const q of f.lit) line(q);
          g.fillStyle = f.tone!;
          g.fill();
        }
        if (f.shine?.length) {
          g.beginPath();
          for (const q of f.shine) line(q);
          g.fillStyle = f.gleam!;
          g.fill();
        }
      }
    }
    g.restore();
    this.faces = [];
    this.layer = 1;
    this.stacked = false;
    this.sheet = 0;
    this.edges = [0];
  }
}
/** The outline round some places, given and given back as x and y in turn. */
function hull(at: number[]): number[] {
  const o = Array.from({ length: at.length / 2 }, (_, i) => i).sort(
    (a, b) => at[a * 2] - at[b * 2] || at[a * 2 + 1] - at[b * 2 + 1],
  );
  const out: number[] = [];
  const half = (l: number[]) => {
    const s: number[] = [];
    for (const i of l) {
      while (s.length > 1) {
        const a = s[s.length - 2];
        const b = s[s.length - 1];
        if (
          (at[b * 2] - at[a * 2]) * (at[i * 2 + 1] - at[a * 2 + 1]) -
            (at[b * 2 + 1] - at[a * 2 + 1]) * (at[i * 2] - at[a * 2]) >
          0
        )
          break;
        s.pop();
      }
      s.push(i);
    }
    for (let k = 0; k < s.length - 1; k++) out.push(at[s[k] * 2], at[s[k] * 2 + 1]);
  };
  half(o);
  half(o.reverse());
  return out;
}
