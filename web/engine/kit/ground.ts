// The ground: shaped, dug, coloured and roofed over, in columns a metre across.
import { CAP } from '../world.ts';
import { Boxes } from './boxes.ts';
import { type Form, lieOf, type Shape } from './lie.ts';
import type { KitOptions } from './options.ts';
import { type Flags, GRASS, type Rect, spin } from './shapes.ts';
import { type Place, turnX, turnZ } from './turn.ts';

/** What a dug roof is lined with, and the ground's sides are, if nobody says. */
export const EARTH = '#9c7647';
/** How thick the ground on top of a roof is. */
const ROOF_TOP = 0.12;
/** How high the land has to be for each paler grass. */
const PALER = 4.5;
const PALEST = 9;
/** How far across the squares of the checkered ground are. */
const CHECK = 4;
/** The room there has to be under a roof beside a lower one for it to hang as low. */
const HEADROOM = 1.8;

export class Ground extends Boxes {
  protected h: Float64Array;
  protected dug: (string | undefined)[];
  protected roofed: ({ top: number; lining: string; /** The ground it was dug from. */ from: number } | undefined)[];
  /** The ground before anything was dug under it, and its colour. */
  protected top: Float64Array;
  protected skin: (string | undefined)[];
  /** Landforms put down so far, and the lie of the land once they have been made into ground. */
  private forms: Form[] = [];
  protected lie: Float64Array | undefined;
  /** The piece being put down, if any. */
  protected frame: Place | null = null;

  constructor(o: KitOptions) {
    super(o);
    const n = o.w * o.d;
    this.h = new Float64Array(n);
    this.dug = new Array(n);
    this.roofed = new Array(n);
    this.top = new Float64Array(n);
    this.skin = new Array(n);
  }

  /**
   * Shapes the land, from how high it is so far at each place. Those of a lower order go first. Only before anything
   * else is put down. `bounds`, in local coordinates, limits which columns are touched when cells outside are
   * unchanged.
   */
  form(order: number, at: Shape, bounds?: Rect) {
    if (this.lie) throw new Error('The land is shaped before anything stands on it');
    const { x, z, turn } = this.frame ?? { x: 0, z: 0, turn: 0 };
    this.forms.push({ order, x, z, inv: (4 - turn) & 3, bounds: bounds && this.turned(bounds), at });
  }
  /** Where a rectangle of the piece being put down is on the map. */
  private turned([x0, z0, x1, z1]: Rect): Rect {
    const { x, z, turn } = this.frame ?? { x: 0, z: 0, turn: 0 };
    const [ax, az] = spin(x0, z0, turn);
    const [bx, bz] = spin(x1, z1, turn);
    return [x + Math.min(ax, bx), z + Math.min(az, bz), x + Math.max(ax, bx), z + Math.max(az, bz)];
  }
  /** Makes the landforms into ground, if there are any to make. */
  protected settle() {
    if (!this.forms.length) return;
    const { forms } = this;
    this.forms = [];
    const lie = lieOf(forms, this.w, this.d);
    this.h.set(lie);
    this.top.set(lie);
    this.lie = lie;
  }

  /** The column at a place, or -1 off the map. */
  protected cell(x: number, z: number, sample: 'cell' | 'point' = 'cell') {
    this.settle();
    const f = this.frame;
    if (f) {
      // By the middle of the column, which stays inside it however it is turned.
      const mx = sample === 'point' ? x : Math.floor(x) + 0.5;
      const mz = sample === 'point' ? z : Math.floor(z) + 0.5;
      x = turnX(mx, mz, f.turn) + f.x;
      z = turnZ(mx, mz, f.turn) + f.z;
    }
    const i = Math.floor(x + this.w / 2);
    const k = Math.floor(z + this.d / 2);
    return i < 0 || k < 0 || i >= this.w || k >= this.d ? -1 : k * this.w + i;
  }
  /** Height of the ground dug so far. */
  height(x: number, z: number) {
    const c = this.cell(x, z);
    return (c < 0 ? 0 : this.h[c]) - (this.frame?.y ?? 0);
  }
  /** What something stands on if nobody says. While placing, that is what the piece was put on. */
  protected floor(x: number, z: number) {
    return this.frame ? 0 : this.height(x, z);
  }
  /** Height above any tunnel. Digging uses local cells. Loose details need the exact point after placement. */
  surface(x: number, z: number, sample: 'cell' | 'point' = 'cell') {
    const c = this.cell(x, z, sample);
    return (c < 0 ? 0 : this.top[c]) - this.ground0;
  }
  /** Reach the lowest surface under a ground prop, keeping its top where it was.
   * Sample in world space so a turned or off-centre footprint catches partial cells too. */
  footing(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0, f: Flags = {}) {
    const b = this.off(w, h, d, c, x, y, z, f);
    this.settle();
    const frame = this.frame;
    const turn = frame?.turn ?? 0;
    const [dx, dz] = spin(x, z, turn);
    const cx = dx + (frame?.x ?? 0) + this.w / 2;
    const cz = dz + (frame?.z ?? 0) + this.d / 2;
    const hw = (turn % 2 ? d : w) / 2;
    const hd = (turn % 2 ? w : d) / 2;
    // Leave props on decks alone. A tunnel roof is ground here, not the floor below it.
    if (
      cx < 0 ||
      cx >= this.w ||
      cz < 0 ||
      cz >= this.d ||
      y + this.ground0 > this.top[Math.floor(cz) * this.w + Math.floor(cx)] + 1e-6
    )
      return b;
    const x0 = Math.max(0, Math.floor(cx - hw + 1e-6));
    const x1 = Math.min(this.w, cx + hw - 1e-6);
    const z0 = Math.max(0, Math.floor(cz - hd + 1e-6));
    const z1 = Math.min(this.d, cz + hd - 1e-6);
    let low = b.y0;
    let ceiling = -Infinity;
    for (let j = z0; j < z1; j++) {
      for (let i = x0; i < x1; i++) {
        const cell = j * this.w + i;
        const roof = this.roofed[cell];
        low = Math.min(low, this.top[cell] - this.ground0);
        if (roof) ceiling = Math.max(ceiling, roof.top - CAP - this.ground0);
      }
    }
    b.y0 = Math.min(b.y0, Math.max(low, ceiling));
    return b;
  }
  /** Colours the surface from x0, z0 up to but not including x1, z1. */
  tint(x0: number, z0: number, x1: number, z1: number, c: string) {
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const i = this.cell(x, z);
        if (i >= 0) this.skin[i] = c;
      }
    }
  }
  /** Digs a floor under the ground, unless it is deeper already. */
  sink(x0: number, z0: number, x1: number, z1: number, h: number, c: string) {
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) this.lower(x, z, h, c);
    }
  }
  /**
   * Sets the height of every column from x0, z0 up to but not including x1, z1. The function gets each one's northwest
   * corner.
   */
  dig(x0: number, z0: number, x1: number, z1: number, h: number | ((x: number, z: number) => number), c?: string) {
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const i = this.cell(x, z);
        if (i < 0) continue;
        this.h[i] = this.top[i] = (typeof h === 'number' ? h : h(x, z)) + this.ground0;
        if (c) this.skin[i] = c;
      }
    }
  }
  /** What depths are measured from. */
  private get ground0() {
    return this.frame?.y ?? 0;
  }
  protected lower(x: number, z: number, h: number, c: string) {
    h += this.ground0;
    const i = this.cell(x, z);
    if (i >= 0 && this.h[i] > h) {
      this.h[i] = h;
      this.dug[i] = c;
    }
  }
  /**
   * Covers columns with ground you can walk on, over something dug. The ground that was there, unless a height is
   * given. It hangs no higher than `under`, solid from there up: a cave's roof under a hill.
   */
  roof(x0: number, z0: number, x1: number, z1: number, top?: number, lining = this.o.lining ?? EARTH, under = -CAP) {
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const i = this.cell(x, z);
        if (i >= 0)
          this.roofed[i] = {
            top: top === undefined ? this.top[i] : top + this.ground0,
            lining,
            from: this.ground0 + under + CAP,
          };
      }
    }
  }
  /** Opens a roof back up. */
  unroof(x0: number, z0: number, x1: number, z1: number) {
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const i = this.cell(x, z);
        if (i >= 0) this.roofed[i] = undefined;
      }
    }
  }

  /** The roof over a column, if there is room under it. */
  protected covered(c: number) {
    const roof = this.roofed[c];
    return roof && this.h[c] < roof.top - CAP ? roof : undefined;
  }
  /**
   * How low a column's roof hangs: below any ground beside it that is lower, or its edge would show there, while there
   * is headroom. And under a hill, no higher than it would be without one.
   */
  protected under(c: number) {
    const { top, from } = this.roofed[c]!;
    const lower = this.beside(c)
      .filter(i => this.top[i] - CAP >= this.h[c] + HEADROOM)
      .map(i => this.top[i]);
    return Math.min(Math.min(top, ...lower) - CAP, this.lie ? from - CAP : Infinity);
  }
  private beside(c: number) {
    return [c - 1, c + 1, c - this.w, c + this.w].filter(i => i >= 0 && i < this.h.length);
  }
  protected colour(c: number) {
    const { w, d } = this;
    const lift = this.lie?.[c] ?? 0;
    const colours = this.o.ground ?? GRASS[lift >= PALEST ? 2 : lift >= PALER ? 1 : 0];
    const column = Math.floor(((c % w) - w / 2) / CHECK);
    const row = Math.floor((Math.floor(c / w) - d / 2) / CHECK);
    return this.skin[c] ?? colours[(column + row) & 1];
  }
  /**
   * The colour of the top of each column's sides. Only under the field's own grass: not under rock, snow or a road
   * painted on it, anything dug, or a roof, nor beside a roof, where it would be a tunnel's wall.
   */
  protected turfs(turf: string) {
    const { w, d, h, lie } = this;
    return Array.from({ length: w * d }, (_, c) => {
      const dug = this.dug[c] || h[c] < (lie ? lie[c] : 0) - 1e-6;
      if (this.skin[c] || dug || this.covered(c)) return '';
      const x = c % w;
      const roofBeside =
        (x > 0 && this.covered(c - 1)) ||
        (x + 1 < w && this.covered(c + 1)) ||
        (c >= w && this.covered(c - w)) ||
        (c + w < w * d && this.covered(c + w));
      return roofBeside ? '' : turf;
    });
  }
  /** Roofs are one layer of ground over one of lining, merged into as few boxes as the colours allow. */
  protected closeRoofs() {
    const ground = (c: number) => {
      const roof = this.covered(c);
      return roof && `${roof.top}|${this.colour(c)}`;
    };
    this.merge(ground, ([x0, z0, x1, z1], key) => {
      const [top, colour] = key.split('|');
      this.span(x0, +top - ROOF_TOP, z0, x1, +top, z1, colour);
    });
    const lining = (c: number) => {
      const roof = this.covered(c);
      return roof && `${roof.top}|${roof.lining}|${this.under(c)}`;
    };
    this.merge(lining, ([x0, z0, x1, z1], key) => {
      const [top, colour, low] = key.split('|');
      this.span(x0, +low, z0, x1, +top - ROOF_TOP, z1, colour);
    });
  }
  /** Rectangles of columns that share a key. */
  private merge(key: (c: number) => string | undefined, put: (r: Rect, k: string) => void) {
    const { w, d } = this;
    const done = new Uint8Array(w * d);
    for (let c = 0; c < w * d; c++) {
      const k = done[c] ? undefined : key(c);
      if (!k) continue;
      const x = c % w;
      const z = Math.floor(c / w);
      const same = (i: number) => !done[i] && key(i) === k;
      let x1 = x + 1;
      let z1 = z + 1;
      while (x1 < w && same(z * w + x1)) x1++;
      grow: while (z1 < d) {
        for (let i = x; i < x1; i++) {
          if (!same(z1 * w + i)) break grow;
        }
        z1++;
      }
      for (let j = z; j < z1; j++) {
        for (let i = x; i < x1; i++) done[j * w + i] = 1;
      }
      put([x - w / 2, z - d / 2, x1 - w / 2, z1 - d / 2], k);
    }
  }
}
