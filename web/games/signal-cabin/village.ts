import { INK, PAPER, GOLD, line, oval, polygon, round, type G } from './paint.ts';

/** A painted pine and its shadow on the grass. */
export function fir(g: G, h: number, tone: number) {
  g.save();
  g.scale(h / 42, h / 42);
  oval(g, 4, 0, 14, 5, '#20544944');
  round(g, -2, -11, 5, 12, 1, '#744e36');
  const dark = ['#21564e', '#21624d', '#38754b'][tone],
    light = ['#439360', '#51a45f', '#86b343'][tone];
  for (const [y, r] of [
    [-5, 16],
    [-14, 13],
    [-22, 10],
  ]) {
    polygon(g, dark, -r, y, 0, y - r * 2, r, y);
    polygon(g, light, -r, y, 0, y - r * 2, 2, y - 3);
  }
  g.restore();
}

export function cottage(g: G, color: string, k = 1) {
  g.save();
  g.scale(k, k);
  oval(g, 1, 3, 29, 9, '#2548344a');
  round(g, -20, -22, 40, 26, 2, '#d19961');
  round(g, -20, -23, 26, 27, 2, '#ffe4a3');
  round(g, 8, -32, 6, 14, 1, '#b86941');
  round(g, 7, -34, 8, 4, 1, '#673d32');
  polygon(g, '#844830', -24, -18, -12, -37, 12, -37, 25, -18, 25, -15, -24, -15);
  polygon(g, color, -24, -19, -12, -38, 12, -38, 25, -19);
  polygon(g, '#ffffff40', -24, -19, -12, -38, 12, -38, 14, -35, -11, -35, -20, -19);
  round(g, -12, -10, 8, 14, 1, '#764835');
  for (const x of [-1, 10]) {
    round(g, x, -12, 7, 8, 1, '#374e55');
    round(g, x, -11, 4, 3, 1, '#b1efdc');
  }
  g.restore();
}

export function windmill(g: G, angle: number) {
  oval(g, 6, 0, 29, 9, '#213c3b43');
  polygon(g, PAPER, -20, 0, -12, -48, 12, -48, 20, 0);
  polygon(g, '#d8bb84', 7, 0, 4, -48, 12, -48, 20, 0);
  polygon(g, '#c65131', -17, -42, 0, -64, 17, -42);
  round(g, -6, -16, 12, 16, 5, '#764835');
  g.save();
  g.translate(0, -38);
  g.rotate(angle);
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    line(g, '#835937', 3, 0, 0, 0, -46);
    round(g, 0, -47, 9, 32, 1, '#fff4d7');
    line(g, '#d6b27a', 1.5, 0, -24, 8, -24);
    line(g, '#d6b27a', 1.5, 0, -37, 8, -37);
  }
  oval(g, 0, 0, 6, 6, INK);
  oval(g, -1, -1, 3.5, 3.5, GOLD);
  g.restore();
}

export function boat(g: G) {
  oval(g, 2, 4, 29, 6, '#20667262');
  polygon(g, '#ac5333', -26, -6, 25, -6, 17, 5, -18, 5);
  round(g, -25, -7, 50, 4, 2, '#f2a84f');
  line(g, INK, 2, 2, -5, 2, -46);
  polygon(g, PAPER, 0, -46, -22, -10, 0, -10);
  polygon(g, '#f4d687', 5, -39, 21, -10, 5, -10);
  polygon(g, '#c8423e', 3, -46, 15, -43, 3, -40);
}
