// The names of places on the map, each beside its place and none over another.
import { INK } from '../../../engine/from-above.ts';
import { spread, type Box, type Put } from '../../../engine/labels.ts';
import { inkedText, type Plan } from '../../../engine/screen/field-map.ts';

/** A place by name, with a `note` that goes under it if there is room. */
export type PlaceName = { x: number; z: number; name: string; note?: string };
/** What else is written on the map, which they keep clear of. */
type Spot = { x: number; z: number; name?: string };

/** How big a name and a note are written, in glyph sizes. */
const NAME = 12;
const NOTE = 9;
const font = (px: number) => `800 ${px}px sans-serif`;

export class PlaceNames {
  private occupied: Box[] = [];
  private laid: readonly Put[] = [];
  private laidFor = '';

  /** `k` is how big they are written. */
  draw(plan: Plan, names: readonly PlaceName[], spots: readonly Spot[], k: number) {
    const { g } = plan;
    const big = Math.round(NAME * k);
    const small = Math.round(NOTE * k);
    const put = this.lay(plan, names, spots, k, big, small);
    g.save();
    g.font = font(big);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 4 * k;
    g.strokeStyle = INK;
    g.fillStyle = '#fff6e0';
    names.forEach((n, i) => inkedText(g, n.name, put[i].x, put[i].y));
    g.font = font(small);
    g.lineWidth = 3 * k;
    g.fillStyle = '#ffcf3f';
    names.forEach((n, i) => {
      if (n.note && put[i].note) inkedText(g, n.note, put[i].x, put[i].y + NAME * k);
    });
    g.restore();
    return this.occupied;
  }

  /** Where each goes, worked out again only when the map's size or what else is written on it has changed. */
  private lay(
    { g, all: [ox, oy, w, h], x, y }: Plan,
    names: readonly PlaceName[],
    spots: readonly Spot[],
    k: number,
    big: number,
    small: number,
  ): readonly Put[] {
    const written = spots.map(p => `${p.name} ${Math.round(x(p.x) / 4)} ${Math.round(y(p.z) / 4)}`);
    const key = [big, small, w, h, ox, oy, names.length, ...written].join();
    if (key === this.laidFor) return this.laid;
    const wide = (text: string | undefined, px: number) => {
      if (!text) return 0;
      g.font = font(px);
      return g.measureText(text).width + px * 0.4;
    };
    const taken = spots.flatMap(p => {
      const at = { x: x(p.x) - ox, y: y(p.z) - oy };
      const width = wide(p.name, 9 * k);
      const mark = { ...at, w: 14 * k, h: 16 * k };
      return width ? [mark, { x: at.x, y: at.y + 13.5 * k, w: width, h: 10 * k }] : [mark];
    });
    const labels = names.map(n => ({
      x: x(n.x) - ox,
      y: y(n.z) - oy,
      w: wide(n.name, big),
      h: big * 1.15,
      nw: wide(n.note, small),
      nh: n.note ? small * 1.15 : 0,
    }));
    this.laidFor = key;
    this.laid = spread(labels, taken, w, h).map(p => ({ ...p, x: p.x + ox, y: p.y + oy }));
    // Keep the places still. Teammates moving through them fit their names around what's written.
    this.occupied = taken.map(b => ({ ...b, x: b.x + ox, y: b.y + oy }));
    this.laid.forEach(({ x, y, note }, i) => {
      const l = labels[i];
      this.occupied.push({ x, y, w: l.w, h: l.h });
      if (note) this.occupied.push({ x, y: y + NAME * k, w: l.nw, h: l.nh });
    });
    return this.laid;
  }
}
