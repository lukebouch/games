// The whole island from above, over a darkened game: you, your teammates by name, and whatever there is to find.
import { INK } from '../../../engine/from-above.ts';
import {
  FieldMap,
  drawDots,
  drawRing,
  inkedText,
  type Aim,
  type Circle,
  type Dot,
  type Near,
  type Plan,
} from '../../../engine/screen/field-map.ts';
import { PlaceNames, type PlaceName } from './place-names.ts';

export type { Dot };
export type Pin = {
  x: number;
  z: number;
  c: string;
  kind: 'spot' | 'crate' | 'cross' | 'line';
  /** What a spot is called, if it says. */
  name?: string;
  /** A dig site in place of a diamond, still small enough to leave room for its name. */
  cross?: boolean;
  /**
   * A line across the field, such as a railway, in metres, how wide it is drawn and, if it is broken, how. It lies under
   * everything else.
   */
  path?: Path2D;
  wide?: number;
  dash?: readonly number[];
};
export type Frame = {
  dots: Dot[];
  pins: Pin[];
  /** The ring as it is now, and `next` the circle it closes to, if that is known. */
  ring: Circle;
  next: Circle | null;
  aim?: Aim;
  /** Only what is round them, without any words, for the small one in the corner. */
  near?: Near;
  /** Laid over the whole field, under all else. */
  flood: CanvasImageSource | null;
  names: readonly PlaceName[];
};

const CREAM = '#fff6e0';

export class Minimap extends FieldMap<Frame> {
  private names = new PlaceNames();

  constructor(parent: HTMLElement, cls = 'sd-map') {
    super(parent, cls);
  }
  protected mark(plan: Plan, f: Frame, now: number) {
    const { g, dpr, u, all } = plan;
    if (f.flood) {
      g.globalAlpha = 0.72 + 0.28 * Math.sin(now / 260);
      g.drawImage(f.flood, ...all);
      g.globalAlpha = 1;
    }
    // Names and what they are of are smaller on a small map that has many, though never too small to read.
    const k = f.near ? u : Math.max(0.55, Math.min(1, all[2] / dpr / 660)) * u;
    const of = (kind: Pin['kind']) => f.pins.filter(p => p.kind === kind);
    const spots = of('spot');
    for (const p of of('line')) drawLine(plan, p, k);
    drawRing(plan, f.ring);
    if (f.next) drawNext(plan, f.next);
    if (!f.near) plan.labels = this.names.draw(plan, f.names, spots, k);
    for (const p of spots) drawSpot(plan, f.near ? { ...p, name: undefined } : p, k);
    for (const p of of('crate')) drawCrate(plan, p);
    for (const p of of('cross')) drawCross(plan, p);
    drawDots(plan, f.dots);
  }
}

function drawLine({ g, s, x, y }: Plan, p: Pin, k: number) {
  if (!p.path) return;
  const wide = ((p.wide ?? 3) * k) / s;
  g.save();
  g.setTransform(s, 0, 0, s, x(0), y(0));
  g.lineWidth = wide + (2.4 * k) / s;
  g.strokeStyle = INK;
  g.stroke(p.path);
  g.setLineDash(p.dash?.map(n => (n * k) / s) ?? []);
  g.lineWidth = wide;
  g.strokeStyle = p.c;
  g.stroke(p.path);
  g.restore();
}
function drawNext({ g, s, u, x, y }: Plan, next: Circle) {
  // Never so small that it can't be found.
  const r = Math.max(5 * u, next.r * s);
  g.save();
  g.beginPath();
  g.arc(x(next.x), y(next.z), r, 0, Math.PI * 2);
  g.lineWidth = 5 * u;
  g.strokeStyle = INK;
  g.stroke();
  g.setLineDash([9 * u, 6 * u]);
  g.lineWidth = 2.5 * u;
  g.strokeStyle = '#fff';
  g.stroke();
  g.restore();
}
function drawSpot({ g, x, y }: Plan, p: Pin, k: number) {
  g.save();
  g.translate(x(p.x), y(p.z));
  g.scale(k, k);
  if (p.cross) {
    g.save();
    g.scale(0.65, 0.65);
    cross(g, p.c, INK);
    g.restore();
  } else {
    g.beginPath();
    g.moveTo(0, -7);
    g.lineTo(6, 0);
    g.lineTo(0, 7);
    g.lineTo(-6, 0);
    g.closePath();
    g.fillStyle = p.c;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = INK;
    g.stroke();
  }
  if (p.name) {
    g.font = '800 9px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.fillStyle = '#fff';
    inkedText(g, p.name, 0, 9);
  }
  g.restore();
}
/** A box under a little parachute. */
function drawCrate({ g, u, x, y }: Plan, p: Pin) {
  g.save();
  g.translate(x(p.x), y(p.z));
  g.scale(u * 1.2, u * 1.2);
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(-8, -5);
  g.lineTo(-4, 3);
  g.moveTo(8, -5);
  g.lineTo(4, 3);
  g.lineWidth = 3;
  g.strokeStyle = INK;
  g.stroke();
  g.beginPath();
  g.arc(0, -5, 9, Math.PI, 0);
  g.closePath();
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = CREAM;
  g.fill();
  g.beginPath();
  g.rect(-5, 2, 10, 9);
  g.stroke();
  g.fillStyle = p.c;
  g.fill();
  g.restore();
}
function drawCross({ g, u, x, y }: Plan, p: Pin) {
  g.save();
  g.translate(x(p.x), y(p.z));
  g.scale(u, u);
  cross(g, p.c, CREAM);
  g.restore();
}
function cross(g: CanvasRenderingContext2D, colour: string, outline: string) {
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-7, -7);
  g.lineTo(7, 7);
  g.moveTo(7, -7);
  g.lineTo(-7, 7);
  g.lineWidth = 8;
  g.strokeStyle = outline;
  g.stroke();
  g.lineWidth = 4.5;
  g.strokeStyle = colour;
  g.stroke();
}
