// A small picture of each gun and thing, for the slots: the game's own models, cut out of paper like a sticker, on a plain canvas.
import { gunModel } from './screen/guns.ts';
import { HELD } from './arms/held.ts';
import { isGun } from './fight/guns.ts';
import { specOf, THING, type Item } from './fight/numbers.ts';
import { Sketch } from '../../kit/three/sketch.ts';
import { gunWith, kindOf } from './gear.ts';
import { TINTS, afloat } from './models.ts';
import { inPaper } from './paper.ts';
import { kindIn } from './slots.ts';

/** What of its slot a gun is as long as, leaning up to the right to make the most of it, and how far it leans. */
const LONG = 0.97, LEAN = 0.52;
/** How wide the pale edge round one is, of its slot. */
const EDGE = 0.024;
/** Draws one so that it fills `w` by `h` from the canvas's origin, in the colour that marks its kind where it lies about, which tells one gun from another sooner than its shape. */
export function picture(g: CanvasRenderingContext2D, w: number, h: number, i: Item, gold: boolean) {
  const s = inPaper(() => new Sketch(g, w, h)).sticker(w * EDGE);
  s.gloss = true;
  if (isGun(i)) {
    const { barrel, stock, top } = HELD[i], long = barrel + stock, mid = (stock - barrel) / 2, y = (top - 0.36) / 2, fov = 6, d = Math.max(long, 1.05) * 0.5 / LONG / Math.tan(fov * Math.PI / 360);
    g.translate(w / 2, h / 2); g.rotate(-LEAN); g.translate(-w / 2, -h / 2);
    s.look(-d * 0.9, y + d * 0.43, mid + d * 0.055, 0, y, mid, fov);
    gunModel(s.rig.reset(), i, TINTS[kindOf(gunWith(i, gold))], specOf(i).hopper);
  } else {
    const kind = kindIn(i);
    if (!kind) return;
    // The bounce pad is wider than the rest.
    s.look(-3.4, 1.75, -5, 0, 0.02, 0, i === THING + 2 ? 18 : 12.5);
    afloat(s.rig.reset(), kind, 0);
  }
  s.paint();
}
