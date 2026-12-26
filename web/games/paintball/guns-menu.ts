// The guns as they are pictured, and as cards to choose one from.
import { Sketch } from '../../kit/three/sketch.ts';
import { h } from '../../kit/ui/parts.ts';
import { WOODS } from '../../engine/look.ts';
import { HELD, gunModel } from './guns.ts';
import { GUNS, RPG, specOf, type Gun } from './rules.ts';

export const ROLE = [
  'All-rounder',
  'Long scope, sees in dark',
  'Run faster',
  'Fastest, but slows you',
  'Rockets, aimed on the map',
] as const;

/** A gun from above its left side, filling `w` by `h` from the canvas's origin, whatever its length. */
export function drawGun(g: CanvasRenderingContext2D, w: number, h: number, gun: Gun, c: string) {
  const { barrel, stock: back, top } = HELD[gun];
  const front = -barrel;
  const bottom = -0.36;
  const midZ = (front + back) / 2;
  const midY = (bottom + top) / 2;
  const fov = 6;
  const t = Math.tan((fov * Math.PI) / 360);
  const far = Math.max(((back - front) * 0.56) / ((t * w) / h), ((top - bottom) * 0.61) / t);
  const s = new Sketch(g, w, h);
  s.woods = WOODS;
  s.look(-far * 0.9, midY + far * 0.43, midZ + far * 0.055, 0, midY, midZ, fov);
  gunModel(s.rig.reset(), gun, c, specOf(gun).hopper);
  s.paint();
}
/** Draws it on a canvas of its own, only again when it changes. */
function gunPicture(e: HTMLCanvasElement | null, gun: Gun, c: string) {
  const key = `${gun}${c}`;
  const g = e?.getContext('2d');
  if (!e || !g || e.dataset.drawn === key) return;
  e.dataset.drawn = key;
  g.clearRect(0, 0, e.width, e.height);
  drawGun(g, e.width, e.height, gun, c);
}

/** `c` is their colour, which the guns are painted in, and `keys` shows which number takes each. */
type Choice = { on: Gun; c: string; choose: (g: Gun) => void; keys?: boolean };
/** The guns, to choose one of for this life. */
export const Guns = ({ on, c, choose, keys = false }: Choice) =>
  h(
    'div',
    { class: 'pb-guns', role: 'group', 'aria-label': 'Your gun for this life' },
    GUNS.map((g, i) =>
      h(
        'button',
        {
          type: 'button',
          class: i === on ? 'on' : '',
          'aria-pressed': i === on,
          'aria-label': `${g.name}${i === RPG ? ', advanced' : ''}: ${ROLE[i]}, holds ${g.hopper}`,
          onClick: () => choose(i as Gun),
        },
        keys && h('kbd', null, i + 1),
        h('b', null, g.name, i === RPG && h('em', null, 'Advanced')),
        h('canvas', {
          width: 480,
          height: 200,
          'aria-hidden': 'true',
          ref: (e: HTMLCanvasElement | null) => gunPicture(e, i as Gun, c),
        }),
        h('small', null, ROLE[i], h('span', null, `Holds ${g.hopper}`)),
      ),
    ),
  );
