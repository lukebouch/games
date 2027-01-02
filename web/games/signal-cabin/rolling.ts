import { still } from '../../kit/canvas/motion.ts';
import { clamp } from '../../kit/math.ts';
import { rail } from './island.ts';
import { GOLD, INK, PAINT, PAPER, letters, line, oval, polygon, round, upright, type G } from './paint.ts';
import { DEPOT, nextNode, travel, type Train } from './rail.ts';
import { along, approaching, where } from './tracks.ts';

export const LETTERS = 'ABCDEFGH';

/** A gabled platform sign. A number as well as paint matches it to a locomotive. */
export function station(g: G, n: number, turned: boolean) {
  const at = where(n + 8);
  upright(g, at.x, at.y, turned, () => {
    const color = PAINT[n];
    oval(g, 0, 38, 53, 14, '#5d51344a');
    round(g, -48, 24, 96, 18, 4, INK);
    round(g, -44, 27, 88, 7, 2, '#d8935f');
    round(g, -40, -32, 80, 65, 3, INK);
    round(g, -35, -31, 70, 59, 2, PAPER);
    for (const x of [-33, 23]) {
      round(g, x, -18, 10, 44, 1, color);
      for (const y of [-14, -1, 12]) round(g, x + 2, y, 6, 7, 1, '#fff8c9');
    }
    polygon(g, INK, -49, -22, -49, -30, -32, -48, 32, -48, 49, -30, 49, -22);
    polygon(g, color, -43, -29, -30, -44, 30, -44, 43, -29);
    line(g, '#ffffff62', 3, -28, -41, 28, -41);
    letters(g, String(n + 1), 0, 2, 52, INK);
  });
}

export function highlight(g: G, i: number, thrown: boolean) {
  const l = approaching(nextNode(i, thrown));
  const color = i % 2 ? PAPER : thrown ? GOLD : '#d6f9ec';
  rail(g, l, INK, 15, 83);
  rail(g, l, color, 9, 83);
  const p = along(l, 69);
  g.save();
  g.translate(p.x, p.y);
  g.rotate(p.angle);
  polygon(g, INK, -10, -18, 23, 0, -10, 18);
  polygon(g, color, -6, -11, 15, 0, -6, 11);
  g.restore();
}

export function lever(g: G, i: number, turned: boolean, mine: boolean, selected: boolean, player: string) {
  const { x, y } = where(i);
  upright(g, x, y, turned, () => {
    const r = mine ? 35 : 29;
    oval(g, 2, 6, r + 3, r + 3, '#3d3635a8');
    if (selected) {
      oval(g, 0, 0, r + 10, r + 10, INK);
      oval(g, 0, 0, r + 7, r + 7, '#fff');
    }
    oval(g, 0, 0, r + 2, r + 2, INK);
    oval(g, 0, 0, r - 3, r - 3, mine ? '#db7c26' : '#334745');
    oval(g, 0, -3, r - 5, r - 6, mine ? GOLD : '#436364');
    if (mine) line(g, '#ffeba6', 3, -12, -23, 11, -23);
    letters(g, LETTERS[i], 0, -2, mine ? 39 : 31, mine ? INK : PAPER);
    if (player) {
      oval(g, 0, r - 1, 11, 11, INK);
      oval(g, 0, r - 1, 7, 7, player);
    }
  });
}

/** The cab and boiler follow the tangent of the curve at each end of the engine. */
export function engine(g: G, n: number) {
  const color = PAINT[n];
  round(g, -29, -16, 57, 34, 7, INK);
  round(g, 0, -19, 15, 38, 3, INK);
  round(g, -11, -12, 38, 24, 7, color);
  round(g, 21, -9, 5, 18, 2, GOLD);
  round(g, 1, -12, 12, 5, 2, '#ffffffa8');
  round(g, -28, -15, 24, 30, 3, PAPER);
  round(g, -25, -12, 18, 24, 1, color);
  oval(g, 13, 0, 9, 9, INK);
  oval(g, 13, 0, 6, 6, '#608186');
  oval(g, 13, 0, 4, 4, INK);
  round(g, 27, -5, 5, 10, 3, PAPER);
}

export function badge(g: G, n: number, size: number) {
  oval(g, 0, 3, size + 2, size + 2, '#332c32ad');
  oval(g, 0, 0, size + 2, size + 2, INK);
  oval(g, 0, 0, size - 1, size - 1, PAINT[n]);
  oval(g, 0, 0, size - 6, size - 6, PAPER);
  letters(g, String(n + 1), 0, 0, size * 1.36, INK);
}

export function locomotive(g: G, t: Train, now: number, turned: boolean) {
  const l = approaching(t.to);
  const d = l.length * clamp(1 - (t.due - now) / travel(t.to), 0, 1);
  const nose = along(l, d),
    cab = along(l, d - 38);
  if (!still()) {
    for (let i = 0; i < 4; i++) {
      const f = ((now / 24 + i) % 4) / 4;
      const p = along(l, d - 6 - f * 61);
      const lift = f * 41;
      oval(
        g,
        p.x - (turned ? lift : 0),
        p.y - (turned ? 0 : lift),
        6 + f * 8,
        6 + f * 8,
        `rgba(255,254,232,${0.67 * (1 - f)})`,
      );
    }
  }
  g.save();
  g.translate(nose.x, nose.y);
  g.rotate(d > 0 || l.from !== DEPOT ? Math.atan2(nose.y - cab.y, nose.x - cab.x) : nose.angle);
  engine(g, t.destination);
  g.restore();
  upright(g, cab.x, cab.y, turned, () => badge(g, t.destination, 29));
}
