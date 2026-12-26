// A small painter for the tutorial's pictures: the game's own boxes on a plain canvas.
import { Rig, type Frame } from './rig.ts';

/** A place as the eye sees it: right, up and ahead. */
type Seen = [right: number, up: number, ahead: number];
/** An outline as it falls on the canvas, before it is scaled: x and y in turn. */
type Outline = number[];
type Face = {
  outline: Outline;
  distance: number;
  color: string;
  layer: number;
  /** Lines of grain over it, and what they are drawn in. */
  grain?: { lines: Outline[]; ink: string };
};

/** Each side of a box: which axis it faces along, and which way. */
const SIDES = [
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [2, 1],
  [2, -1],
] as const;
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;
/** Nothing nearer the eye than this is drawn. */
const NEAR = 0.08;
/** How far apart lines of wood grain are, in metres. */
const GRAIN = 0.028;

const shades = new Map<string, string>();
/** A color, darker or lighter. */
function shade(color: string, by: number) {
  const key = color + by.toFixed(2);
  let shaded = shades.get(key);
  if (!shaded) {
    const n = parseInt(color.slice(1), 16);
    const part = (v: number) => Math.min(255, Math.round(v * by));
    shades.set(key, (shaded = `rgb(${part((n >> 16) & 255)},${part((n >> 8) & 255)},${part(n & 255)})`));
  }
  return shaded;
}
/** How light a side is that faces this way. Sunlit from above and the left, as on the field. */
function lightOn(nx: number, ny: number, nz: number) {
  const l = Math.hypot(nx, ny, nz) || 1;
  return Math.max(0.4, Math.min(1.02, 0.72 + (0.28 * ny) / l - (0.1 * nx) / l + (0.1 * nz) / l));
}

export class Sketch {
  readonly rig: Rig;
  /** Higher layers are painted over lower ones, whatever is nearer. */
  layer = 1;
  /** Each box goes over the ones before it, until the next paint(). */
  stacked = false;
  /** Colours of box that are drawn with a wood grain. */
  woods: readonly string[] = [];
  private readonly g: CanvasRenderingContext2D;
  private readonly w: number;
  private readonly h: number;
  private faces: Face[] = [];
  private camera = { x: 0, y: 1.65, z: 0, sinYaw: 0, cosYaw: 1, sinPitch: 0, cosPitch: 1, zoom: 1 };
  constructor(g: CanvasRenderingContext2D, w: number, h: number) {
    this.g = g;
    this.w = w;
    this.h = h;
    this.rig = new Rig((m, bw, bh, bd, color) => this.addBox(m, [bw / 2, bh / 2, bd / 2], color));
  }
  /** Changes nothing: only cut-out pictures had stickers. */
  sticker(_px: number) {
    return this;
  }
  eye(x: number, y: number, z: number, yaw: number, pitch: number, fov = 60) {
    this.camera = {
      x,
      y,
      z,
      sinYaw: Math.sin(yaw),
      cosYaw: Math.cos(yaw),
      sinPitch: Math.sin(pitch),
      cosPitch: Math.cos(pitch),
      zoom: this.h / 2 / Math.tan((fov * Math.PI) / 360),
    };
    return this;
  }
  /** Looks at a point from another. */
  look(x: number, y: number, z: number, tx: number, ty: number, tz: number, fov = 50) {
    return this.eye(x, y, z, Math.atan2(x - tx, z - tz), Math.atan2(ty - y, Math.hypot(tx - x, tz - z)), fov);
  }
  /** Where a point falls on the canvas, and how many pixels a metre is there. */
  at(x: number, y: number, z: number) {
    const [right, up, ahead] = this.see(x, y, z);
    const k = this.camera.zoom / Math.max(0.05, ahead);
    return { x: this.w / 2 + right * k, y: this.h / 2 - up * k, k };
  }
  /** A flat patch of the ground or any level surface. */
  flat(x0: number, z0: number, x1: number, z1: number, y: number, color: string) {
    this.addFace([this.see(x0, y, z0), this.see(x1, y, z0), this.see(x1, y, z1), this.see(x0, y, z1)], color);
  }

  private see(x: number, y: number, z: number): Seen {
    const c = this.camera;
    const dx = x - c.x;
    const dy = y - c.y;
    const dz = z - c.z;
    const right = dx * c.cosYaw - dz * c.sinYaw;
    const ahead = -dx * c.sinYaw - dz * c.cosYaw;
    return [right, dy * c.cosPitch - ahead * c.sinPitch, ahead * c.cosPitch + dy * c.sinPitch];
  }
  private addBox(m: Frame, half: readonly number[], color: string) {
    if (this.stacked) this.layer++;
    const { camera } = this;
    for (const [axis, way] of SIDES) {
      const nx = m[axis * 3] * way;
      const ny = m[axis * 3 + 1] * way;
      const nz = m[axis * 3 + 2] * way;
      const mx = m[9] + nx * half[axis];
      const my = m[10] + ny * half[axis];
      const mz = m[11] + nz * half[axis];
      const facesAway = (camera.x - mx) * nx + (camera.y - my) * ny + (camera.z - mz) * nz <= 0;
      if (facesAway) continue;
      const u = (axis + 1) % 3;
      const v = (axis + 2) % 3;
      const corners = CORNERS.map(([a, b]) => {
        const p = half[u] * a;
        const q = half[v] * b;
        return this.see(
          mx + m[u * 3] * p + m[v * 3] * q,
          my + m[u * 3 + 1] * p + m[v * 3 + 1] * q,
          mz + m[u * 3 + 2] * p + m[v * 3 + 2] * q,
        );
      });
      const light = lightOn(nx, ny, nz);
      const grain = this.woods.includes(color)
        ? { lines: this.grain(m, half, axis, [mx, my, mz]), ink: shade(color, light * 0.72) }
        : undefined;
      this.addFace(corners, shade(color, light), grain);
    }
  }
  /** Lines over the side of a box that faces along `axis`, whose middle is `middle`. */
  private grain(m: Frame, half: readonly number[], axis: number, middle: readonly number[]): Outline[] {
    const longest = half.indexOf(Math.max(...half));
    const isEnd = longest === axis;
    const u = isEnd ? (axis + 1) % 3 : longest;
    const v = 3 - axis - u;
    const lines: Outline[] = [];
    const add = (steps: number, at: (t: number) => [number, number]) => {
      const line: Outline = [];
      for (let i = 0; i <= steps; i++) {
        const [p, q] = at(i / steps);
        const [right, up, ahead] = this.see(
          middle[0] + m[u * 3] * p + m[v * 3] * q,
          middle[1] + m[u * 3 + 1] * p + m[v * 3 + 1] * q,
          middle[2] + m[u * 3 + 2] * p + m[v * 3 + 2] * q,
        );
        if (ahead < NEAR) return;
        line.push(right / ahead, up / ahead);
      }
      lines.push(line);
    };
    if (isEnd) rings(half[u], half[v], add);
    else alongGrain(half[u], half[v], add);
    return lines;
  }
  /** Cuts off what is too near the eye, or behind it. */
  private addFace(corners: readonly Seen[], color: string, grain?: Face['grain']) {
    const outline: Outline = [];
    let distance = 0;
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % corners.length];
      if (a[2] > NEAR) outline.push(a[0] / a[2], a[1] / a[2]);
      if (a[2] > NEAR !== b[2] > NEAR) {
        const t = (NEAR - a[2]) / (b[2] - a[2]);
        outline.push((a[0] + (b[0] - a[0]) * t) / NEAR, (a[1] + (b[1] - a[1]) * t) / NEAR);
      }
      distance += Math.hypot(a[0], a[1], a[2]);
    }
    if (outline.length > 5)
      this.faces.push({ outline, distance: distance / corners.length, color, layer: this.layer, grain });
  }

  /** Paints all that was added, and starts afresh. */
  paint() {
    const { g } = this;
    this.faces.sort((a, b) => a.layer - b.layer || b.distance - a.distance);
    g.lineJoin = 'round';
    g.lineWidth = 0.8;
    for (const { outline, color, layer, grain } of this.faces) {
      g.beginPath();
      this.trace(outline);
      g.closePath();
      g.fillStyle = color;
      g.fill();
      // The ground is one sheet, so no join shows between its pieces.
      if (!layer) {
        g.strokeStyle = color;
        g.stroke();
      }
      if (grain) {
        g.strokeStyle = grain.ink;
        for (const line of grain.lines) {
          g.beginPath();
          this.trace(line);
          g.stroke();
        }
      }
    }
    this.faces = [];
    this.layer = 1;
    this.stacked = false;
  }
  private trace(outline: Outline) {
    const { g, w, h } = this;
    const { zoom } = this.camera;
    for (let i = 0; i < outline.length; i += 2) g.lineTo(w / 2 + outline[i] * zoom, h / 2 - outline[i + 1] * zoom);
  }
}

type AddLine = (steps: number, at: (t: number) => [number, number]) => void;
/** Rings on the end of a beam, `a` by `b` from its middle to its sides. */
function rings(a: number, b: number, add: AddLine) {
  for (const k of [0.3, 0.65]) add(12, t => [Math.cos(t * Math.PI * 2) * a * k, Math.sin(t * Math.PI * 2) * b * k]);
}
/** Lines along the longest side of a beam, bending round a knot. */
function alongGrain(a: number, b: number, add: AddLine) {
  const count = Math.max(2, Math.round((b * 2) / GRAIN));
  const seed = a * 91 + b * 57;
  const knot = a * 0.5 * Math.sin(seed * 3.1);
  for (let i = 0; i < count; i++) {
    const y = (((i + 0.5) / count) * 2 - 1) * b;
    add(20, t => {
      const p = (t * 2 - 1) * a;
      const bulge = Math.exp(-(((p - knot) / 0.045) ** 2)) * Math.exp(-((y / 0.04) ** 2)) * 0.01 * (y < 0 ? -1 : 1);
      return [p, Math.max(-b, Math.min(b, y + bulge + 0.003 * Math.sin(p * 17 + seed + i)))];
    });
  }
}
