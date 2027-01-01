import { cut, type Axis, type Kit, type Opening } from '../../../engine/kit.ts';

/** Horizontal trim on a wall. Measure the openings and the bands from the same centre and floor as Kit.wall. */
export function bands(k: Kit, axis: Axis, x: number, y: number, z: number, length: number, openings: Opening[]) {
  return (up: number, h: number, t: number, colour: string) => {
    const strips = cut(
      [-length / 2, up, length / 2, up + h],
      openings.map(([u, w, low, high]) => [u - w / 2, low, u + w / 2, high]),
    );
    for (const [a, bottom, b, top] of strips) {
      const centre = (a + b) / 2;
      if (axis === 'x') k.deco(b - a, top - bottom, t, colour, x + centre, y + bottom, z);
      else k.deco(t, top - bottom, b - a, colour, x, y + bottom, z + centre);
    }
  };
}

/** Keep the light at its intended height, with a flex up to the underside of the ceiling. */
export function pendant(k: Kit, x: number, y: number, z: number, i: number, ceiling: number) {
  k.deco(0.045, ceiling - y - 0.2, 0.045, '#554537', x, y + 0.2, z);
  k.lamp(x, y, z, i);
}

/** A post or foundation whose top is fixed by the structure, even on a bank or over water.
 * Start on the surface under this foot, then take in the lower squares at its edges too. */
export function support(k: Kit, w: number, top: number, d: number, c: string, x: number, z: number, walkable = false) {
  const y = Math.min(0, k.surface(x, z, 'point'));
  return k.footing(w, top - y, d, c, x, y, z, { off: !walkable });
}
