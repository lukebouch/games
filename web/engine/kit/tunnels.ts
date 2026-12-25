// Tunnels and rooms underground, and the timbers that hold them up.
import { CAP } from '../world.ts';
import { Fittings } from './fittings.ts';
import type { RoomOptions, TunnelOptions } from './options.ts';
import { type Axis, C, lay, OUT, type Side } from './shapes.ts';

/** A frame of timber across a tunnel, at `u` along it and `v` across, and whether it has a lamp by it. */
type Timber = { ax: Axis; u: number; v: number; w: number; floor: number; lamp: boolean; beam: boolean };

export class Tunnels extends Fittings {
  protected timbers: Timber[] = [];

  /**
   * A straight tunnel along an axis from a to b, with stepped ramps at its ends (2 m of run for each metre of depth).
   * Overlap tunnels and rooms freely: the deepest wins. Ramps count as open trench, so leave them room to walk in, and
   * keep anything crossing at least that far from them.
   */
  tunnel(
    ax: Axis,
    at: number,
    a: number,
    b: number,
    {
      w = 4,
      ends = [1, 1],
      gaps = [],
      c = C.dirt,
      depth = 3,
      beams = true,
      lamps = true,
      top,
      lining,
    }: TunnelOptions = {},
  ) {
    /** How deep it is at `u`. */
    const deep = (u: number) => Math.min(depth, ends[0] ? (u - a + 1) * 0.5 : depth, ends[1] ? (b - u) * 0.5 : depth);
    for (let u = a; u < b; u++) {
      const roofed = deep(u) >= depth && !gaps.some(g => u >= g[0] && u < g[1]);
      for (let v = at - w / 2; v < at + w / 2; v++) {
        const [x, z] = lay(ax, u, v);
        // Where a ramp runs into something already roofed, the roof goes, or there would be no headroom.
        if (roofed && !(this.lie && this.surface(x, z) + depth < 2.3)) this.roof(x, z, x + 1, z + 1, top, lining);
        else if (deep(u) < depth || gaps.length) this.unroof(x, z, x + 1, z + 1);
        this.lower(x, z, -deep(u), c);
      }
    }
    const ramp = Math.ceil(depth * 2);
    if (ends[0]) this.mouth(ax, a + ramp, at, w, ax === 'x' ? 'w' : 'n');
    if (ends[1]) this.mouth(ax, b - ramp, at, w, ax === 'x' ? 'e' : 's');
    const from = a + (ends[0] ? ramp : 0);
    const to = b - (ends[1] ? ramp : 0);
    for (let u = from + 1.5; u <= to - 1; u += 4)
      this.timbers.push({ ax, u, v: at, w, floor: -depth, lamp: lamps, beam: beams });
  }
  /** The frame round the way in where a ramp `w` wide gets to the bottom, at `u` along the tunnel and `v` across. */
  private mouth(ax: Axis, u: number, v: number, w: number, out: Side) {
    for (const s of [-1, 1]) {
      const [x, z] = lay(ax, u, v + s * (w / 2 + 0.2));
      this.bar(ax, 0.5, 0.6, 0.4, C.wood, x, 0, z, { off: true });
    }
    const [x, z] = lay(ax, u, v);
    this.bar(ax, 0.5, 0.5, w + 1.2, C.dark, x, 0.6, z, { off: true });
    // Beside the way down, out of everybody's headroom.
    const [i, j] = OUT[out];
    const [lx, lz] = lay(ax, u + (i + j) * 0.25, v + w / 2 - 0.2);
    this.bracket(lx, 0.75, lz, out);
  }
  /** A tunnel along a line of points, turning corners. Ends as for tunnel. Points are on whole metres. */
  path(pts: [number, number][], o: TunnelOptions = {}) {
    const h = (o.w ?? 4) / 2;
    const ends = o.ends ?? [1, 1];
    for (let i = 1; i < pts.length; i++) {
      const [x0, z0] = pts[i - 1];
      const [x1, z1] = pts[i];
      const ax: Axis = z0 === z1 ? 'x' : 'z';
      const p = ax === 'x' ? x0 : z0;
      const q = ax === 'x' ? x1 : z1;
      const first = i === 1;
      const last = i === pts.length - 1;
      const up = q > p;
      const a = first ? p : p - (up ? h : -h);
      const b = last ? q : q + (up ? h : -h);
      const e0 = first ? ends[0] : 0;
      const e1 = last ? ends[1] : 0;
      this.tunnel(ax, ax === 'x' ? z0 : x0, Math.min(a, b), Math.max(a, b), { ...o, ends: up ? [e0, e1] : [e1, e0] });
    }
  }
  /** A roofed room dug underground. */
  room(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    { depth = 3, c = C.dirt, top, lining, lamp = true }: RoomOptions = {},
  ) {
    this.sink(x0, z0, x1, z1, -depth, c);
    this.roof(x0, z0, x1, z1, top, lining);
    if (!lamp) return;
    const x = (x0 + x1) / 2;
    const z = (z0 + z1) / 2;
    this.lamp(x, (top ?? Math.min(0, this.surface(x, z))) - CAP - 0.2, z);
  }

  /** Puts up the timbers, now that everything is dug and it is known how high the roofs are. */
  protected propRoofs() {
    for (const t of this.timbers) {
      const middle = this.across(t, t.v);
      if (middle < 0 || !this.covered(middle)) continue;
      const over: number[] = [];
      for (let v = t.v - t.w / 2 + 0.5; v < t.v + t.w / 2; v++) {
        const c = this.across(t, v);
        if (c >= 0 && this.covered(c)) over.push(this.under(c));
      }
      const top = Math.min(...over);
      if (t.beam) this.prop(t, top);
      if (t.lamp) this.light(t, top);
    }
  }
  /** The column at `v` across the tunnel a timber is in. */
  private across({ ax, u }: Timber, v: number) {
    const [x, z] = lay(ax, u, v);
    return this.cell(x, z);
  }
  /** Two posts and a beam, except where a side tunnel opens. */
  private prop(t: Timber, top: number) {
    const { ax, u, v, w, floor } = t;
    const walled = [v - w / 2 - 0.5, v + w / 2 + 0.5].every(side => {
      const c = this.across(t, side);
      return c >= 0 && this.h[c] > floor + 1.5;
    });
    if (!walled) return;
    for (const s of [-1, 1]) {
      const [x, z] = lay(ax, u, v + s * (w / 2 - 0.15));
      this.bar(ax, 0.3, top - floor, 0.3, C.dark, x, floor, z, { deco: true });
    }
    const [x, z] = lay(ax, u, v);
    this.bar(ax, 0.35, 0.25, w, C.wood, x, top - 0.25, z, { deco: true });
  }
  /** A lamp two metres past a timber, unless there is one near. */
  private light({ ax, u, v }: Timber, top: number) {
    const [x, z] = lay(ax, u + 2, v);
    const c = this.cell(x, z);
    if (c < 0 || !this.covered(c)) return;
    if (this.lamps.some(l => !l.night && Math.hypot(l.x - x, l.z - z) < 3.5 && Math.abs(l.y - top) < 2)) return;
    // The ceiling at the light can be a different height from the beam two metres back.
    const beside = ax === 'x' ? c - this.w : c - 1;
    const ceiling = this.covered(beside) ? Math.min(this.under(c), this.under(beside)) : this.under(c);
    this.lamp(x, ceiling - 0.2, z);
  }
}
