// The same models as in hand, drawn once per item and paint colour.
import { sentry } from '../../engine/screen/figure/sentry.ts';
import { Sketch } from '../../kit/three/sketch.ts';
import { brush } from './brush-model.ts';
import { binoculars, bucket, grenade, torch } from './gear-models.ts';
import { drawGun } from './guns-menu.ts';
import { isGun } from './physics.ts';
import { GRENADE, SENTRY, type Item } from './rules.ts';

type Picture = Item | 'brush' | 'bucket' | 'light';

export function paintIcon(e: HTMLCanvasElement | null, item: Picture, c: string) {
  const key = item + c;
  if (!e || e.dataset.drawn === key) return;
  const g = e.getContext('2d');
  if (!g) return;
  e.dataset.drawn = key;
  const { width: w, height: h } = e;
  g.clearRect(0, 0, w, h);
  if (typeof item === 'number' && isGun(item)) return drawGun(g, w, h, item, c);

  const s = new Sketch(g, w, h);
  const r = s.rig.reset();
  // Centre each model in a unit square, viewed from above and to the left.
  s.look(-6, 3.6, -4, 0, 0, 0, 7);
  switch (item) {
    case GRENADE:
      grenade(r.move(0, -0.13, 0).scale(2.1), c);
      break;
    case SENTRY:
      sentry(r.move(0, -0.3, 0).scale(0.62), c, 0, 0, 0);
      break;
    case 'brush':
      brush(r.move(0, 0, 0.32).rx(0.35), c);
      break;
    case 'bucket':
      bucket(r.move(0, -0.26, 0).scale(1.6), c, false);
      break;
    case 'light':
      torch(r.rx(0.4).scale(2.8)).box(0.08, 0.08, 0.01, '#fff3ac', 0, 0, -0.155);
      break;
    default:
      binoculars(r.scale(1.55), c);
  }
  s.paint();
}
