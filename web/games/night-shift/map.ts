// A museum's floor plan, and everything that depends only on it: walking, light, and paths.
export type Vec = { x: number; y: number };
export type Gallery = [name: string, x: number, y: number, w: number, h: number];
export type Plan = { name: string; tiles: string; galleries: Gallery[]; theme?: 'aquarium' };

/** How wide a badger or a raccoon is, from its middle. */
export const RADIUS = 0.3;

const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const SOLID = '#PCJ'; // walls, plinths, cases and the cell

const average = (all: number[]) => all.reduce((sum, v) => sum + v, 0) / all.length;

export class Museum {
  readonly name: string;
  readonly galleries: Gallery[];
  readonly theme: Plan['theme'];
  readonly W: number;
  readonly H: number;
  /** One character a square, row by row. See maps/README.md. */
  readonly plan: string;
  readonly plinths: Vec[];
  readonly cases: Vec[];
  readonly exits: Vec[];
  readonly jail: Vec[];
  /** Where raccoons are freed from. */
  readonly door: Vec;
  /** Where the guard starts. */
  readonly post: Vec;
  /** The middle of the jail. */
  readonly cell: Vec;
  private readonly paths = new Map<number, readonly number[]>();

  constructor({ name, tiles, galleries, theme }: Plan) {
    this.theme = theme;
    const rows = tiles.trim().split('\n');
    this.name = name;
    this.galleries = galleries;
    this.H = rows.length;
    this.W = rows[0].length;
    this.plan = rows.join('');
    this.plinths = this.spots('P');
    this.cases = this.spots('C');
    this.exits = this.spots('X');
    this.jail = this.spots('J');
    this.door = this.spots('D')[0];
    this.post = this.spots('G')[0];
    this.cell = { x: average(this.jail.map(p => p.x)), y: average(this.jail.map(p => p.y)) };
  }

  private spots(ch: string) {
    return [...this.plan].flatMap((tile, c) => (tile === ch ? [this.center(c)] : []));
  }

  center(c: number): Vec {
    return { x: (c % this.W) + 0.5, y: Math.floor(c / this.W) + 0.5 };
  }

  cellOf(p: Vec) {
    return Math.floor(p.y) * this.W + Math.floor(p.x);
  }

  at(x: number, y: number) {
    return x < 0 || y < 0 || x >= this.W || y >= this.H ? '#' : this.plan[y * this.W + x];
  }

  /** Walls stop light. Everything solid stops feet. */
  wall(x: number, y: number) {
    return this.at(x, y) === '#';
  }

  solid(x: number, y: number) {
    return SOLID.includes(this.at(x, y));
  }

  /** The spots on the four sides of something that one can stand on. */
  beside(p: Vec): Vec[] {
    return SIDES.map(([x, y]) => ({ x: p.x + x, y: p.y + y })).filter(
      q => !this.solid(Math.floor(q.x), Math.floor(q.y)),
    );
  }

  /** The gallery a spot is in, or -1. */
  galleryAt(p: Vec) {
    return this.galleries.findIndex(([, x, y, w, h]) => p.x >= x && p.y >= y && p.x < x + w && p.y < y + h);
  }

  /** Walks one step of `dist`, sliding along anything solid. */
  walk(b: Vec, dx: number, dy: number, dist: number) {
    if (!dx && !dy) return;
    const n = Math.hypot(dx, dy);
    b.x += (dx / n) * dist;
    b.y += (dy / n) * dist;
    // Twice, as being pushed out of one square can push into another.
    for (let pass = 0; pass < 2; pass++) {
      for (let y = Math.floor(b.y) - 1; y <= Math.floor(b.y) + 1; y++) {
        for (let x = Math.floor(b.x) - 1; x <= Math.floor(b.x) + 1; x++) {
          if (this.solid(x, y)) pushOut(b, x, y);
        }
      }
    }
  }

  /** How far light from `from` gets in this direction before a wall stops it, up to `max`. */
  ray(from: Vec, angle: number, max: number): number {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    let x = Math.floor(from.x);
    let y = Math.floor(from.y);
    // How far along the ray it is from one column to the next, and to the first; then the same for rows.
    const ex = dx ? Math.abs(1 / dx) : Infinity;
    const ey = dy ? Math.abs(1 / dy) : Infinity;
    let tx = dx ? (dx > 0 ? x + 1 - from.x : from.x - x) * ex : Infinity;
    let ty = dy ? (dy > 0 ? y + 1 - from.y : from.y - y) * ey : Infinity;
    for (;;) {
      const t = Math.min(tx, ty);
      if (t >= max) return max;
      if (tx <= ty) {
        x += sx;
        tx += ex;
      } else {
        y += sy;
        ty += ey;
      }
      if (this.wall(x, y)) return t;
    }
  }

  /** Whether light gets from one spot to the other. */
  clear(a: Vec, b: Vec) {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    return d < 1e-9 || this.ray(a, Math.atan2(b.y - a.y, b.x - a.x), d) >= d;
  }

  /** Walking distance from everywhere to a spot, by cell. */
  distances(to: Vec): readonly number[] {
    const { W, H, paths } = this;
    const start = this.cellOf(to);
    const known = paths.get(start);
    if (known) return known;
    const out: number[] = Array(W * H).fill(Infinity);
    const queue = [start];
    out[start] = 0;
    paths.set(start, out);
    for (const c of queue) {
      const x = c % W;
      const y = Math.floor(c / W);
      for (const [sx, sy] of SIDES) {
        const n = (y + sy) * W + x + sx;
        if (this.solid(x + sx, y + sy) || out[n] !== Infinity) continue;
        out[n] = out[c] + 1;
        queue.push(n);
      }
    }
    return out;
  }
}

export const defineMap = (plan: Plan) => new Museum(plan);

/** Moves something round out of the solid square at `x`, `y`, straight away from the nearest part of it. */
function pushOut(b: Vec, x: number, y: number) {
  const px = Math.max(x, Math.min(x + 1, b.x));
  const py = Math.max(y, Math.min(y + 1, b.y));
  const d = Math.hypot(b.x - px, b.y - py);
  if (d >= RADIUS || d === 0) return;
  b.x = px + ((b.x - px) / d) * RADIUS;
  b.y = py + ((b.y - py) / d) * RADIUS;
}
