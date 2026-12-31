// The whole field from above, over a darkened game: you, your teammates by name, the flags and where they belong, and
// the hill.
import type { Ping } from '../../engine/match/events.ts';
import { drawPing } from '../../engine/screen/ping.ts';
import { flagGlyph, INK } from '../../engine/from-above.ts';
import {
  FieldMap,
  drawDots,
  drawRing,
  outline,
  type Circle,
  type Dot,
  type Plan,
} from '../../engine/screen/field-map.ts';

export type Pin = {
  x: number;
  z: number;
  c: string;
  /** `stand` is where a side's flag belongs. */
  kind: 'flag' | 'stand' | 'hill';
  /** The hill's size. */ w?: number;
  d?: number;
};
export type Frame = {
  dots: Dot[];
  pins: Pin[];
  ping?: Ping;
  /** Elimination's ring, as it is now. */
  ring?: Circle;
};

export class Minimap extends FieldMap<Frame> {
  constructor(parent: HTMLElement) {
    super(parent, 'pb-map');
  }
  protected mark(plan: Plan, f: Frame) {
    const { g } = plan;
    const draw = (kind: Pin['kind'], how: (plan: Plan, p: Pin) => void) => {
      for (const p of f.pins) {
        if (p.kind !== kind) continue;
        g.save();
        how(plan, p);
        g.restore();
      }
    };
    if (f.ring) drawRing(plan, f.ring);
    draw('hill', drawHill);
    draw('stand', drawStand);
    drawDots(plan, f.dots);
    // Over everyone, so one being carried shows.
    draw('flag', drawFlag);
    if (f.ping) drawPing(plan, f.ping);
  }
}

function drawHill({ g, s, u, x, y }: Plan, p: Pin) {
  // Never so small on a big field that it can't be found.
  const w = Math.max(16 * u, (p.w ?? 6) * s);
  const d = Math.max(16 * u, (p.d ?? 6) * s);
  const box = [x(p.x) - w / 2, y(p.z) - d / 2, w, d] as const;
  g.fillStyle = p.c;
  g.globalAlpha = 0.6;
  g.fillRect(...box);
  g.globalAlpha = 1;
  g.lineWidth = 5 * u;
  g.strokeStyle = INK;
  g.strokeRect(...box);
  g.lineWidth = 2.5 * u;
  g.strokeStyle = p.c;
  g.strokeRect(...box);
}
function drawStand({ g, u, x, y }: Plan, p: Pin) {
  g.translate(x(p.x), y(p.z));
  g.scale(u, u);
  g.beginPath();
  g.arc(0, 0, 9, 0, Math.PI * 2);
  outline(g, p.c, 4, 2);
}
function drawFlag({ g, u, x, y }: Plan, p: Pin) {
  g.translate(x(p.x), y(p.z));
  g.scale(u * 1.3, u * 1.3);
  flagGlyph(g, 0, 0, p.c);
}
