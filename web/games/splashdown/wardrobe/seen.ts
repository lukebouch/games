// What of someone can be seen from a way off, by casting a grid of rays at the boxes they are drawn with, for the
// tests: how much there is of them, and how much of that is in their own colour.
import { Rig } from '../../../kit/three/rig.ts';

/** A colour nothing else is near, and its darker and paler tints. */
export const MARK = '#ff00ff';
const own = (c: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  return r === b && g < r * 0.7;
};
type Box = { m: Float64Array; w: number; h: number; d: number; own: boolean };
/** Yaw and pitch of each way it is looked at: in front, behind, either side, and from high up in front and behind. */
export const WAYS = {
  front: [0, 0],
  behind: [Math.PI, 0],
  left: [Math.PI / 2, 0],
  right: [-Math.PI / 2, 0],
  above: [0.5, 0.9],
  'above behind': [Math.PI - 0.5, 0.9],
} as const;

/** Square metres of it in sight, and how much of that is in MARK, looking along -z after it is turned that way. */
export function seenFrom(draw: (r: Rig) => void, [yaw, pitch]: readonly [number, number], step = 0.05, wide = 5) {
  const boxes: Box[] = [];
  const r = new Rig((m, w, h, d, c) => {
    boxes.push({ m: Float64Array.from(m), w, h, d, own: own(c) });
  });
  draw(r.rx(pitch).ry(yaw));
  let all = 0;
  let marked = 0;
  for (let x = -wide; x < wide; x += step) {
    const near = boxes.filter(
      ({ m, w, h, d }) => Math.abs(x - m[9]) < (Math.abs(m[0]) * w + Math.abs(m[3]) * h + Math.abs(m[6]) * d) / 2,
    );
    for (let y = -wide; y < wide && near.length; y += step) {
      let first = Infinity;
      let mine = false;
      for (const { m, w, h, d, own } of near) {
        const px = x - m[9];
        const py = y - m[10];
        const pz = -20 - m[11];
        let from = -Infinity;
        let to = Infinity;
        for (let a = 0; a < 3; a++) {
          // The scale of a frame is in the length of its axes.
          const i = a * 3;
          const half = (a === 0 ? w : a === 1 ? h : d) / 2;
          const l = m[i] * m[i] + m[i + 1] * m[i + 1] + m[i + 2] * m[i + 2];
          const at = (px * m[i] + py * m[i + 1] + pz * m[i + 2]) / l;
          const go = m[i + 2] / l;
          if (Math.abs(go) < 1e-9) {
            if (Math.abs(at) > half) {
              from = Infinity;
              break;
            }
            continue;
          }
          const p = (-half - at) / go;
          const q = (half - at) / go;
          from = Math.max(from, Math.min(p, q));
          to = Math.min(to, Math.max(p, q));
        }
        if (from <= to && from < first) {
          first = from;
          mine = own;
        }
      }
      if (first < Infinity) {
        all++;
        if (mine) marked++;
      }
    }
  }
  return { area: all * step * step, share: all ? marked / all : 0 };
}
