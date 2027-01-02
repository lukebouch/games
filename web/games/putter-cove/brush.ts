export type G = CanvasRenderingContext2D;
export const INK = '#123444';
export const CREAM = '#fff9df';
export const CORAL = '#ef5341';
export const SUN = '#ffdb62';
export const TAU = 2 * Math.PI;

export function ellipse(g: G, x: number, y: number, rx: number, ry: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fill();
}
export function disc(g: G, x: number, y: number, r: number, fill: string) {
  ellipse(g, x, y, r, r, fill);
}
export function box(g: G, x: number, y: number, w: number, h: number, r: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}
export function shape(g: G, fill: string, ...points: number[]) {
  g.beginPath();
  g.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}
export function line(g: G, color: string, width: number, ...points: number[]) {
  g.beginPath();
  g.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}
export function upright(g: G, x: number, y: number, turned: boolean, draw: () => void) {
  g.save();
  g.translate(x, y);
  if (turned) g.rotate(-Math.PI / 2);
  draw();
  g.restore();
}
// A stable pattern of little details through resizes.
export function scatter(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
