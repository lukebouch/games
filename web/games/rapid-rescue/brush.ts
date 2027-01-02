// All the illustrations use metres. The river runs up the page before the camera turns.
export type Pen = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;

export function paint(g: Pen, fill: string, edge?: string, weight = 0.05) {
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (edge) {
    g.lineWidth = weight;
    g.strokeStyle = edge;
    g.stroke();
  }
}
export function oval(
  g: Pen,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  edge?: string,
  weight?: number,
  angle = 0,
) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, angle, 0, TAU);
  paint(g, color, edge, weight);
}
export function shape(g: Pen, points: readonly number[], color: string, edge?: string, weight?: number) {
  g.beginPath();
  g.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  if (color) g.closePath();
  paint(g, color, edge, weight);
}
export function box(
  g: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  edge?: string,
  weight?: number,
) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  paint(g, fill, edge, weight);
}
export function arc(g: Pen, x: number, y: number, r: number, from: number, to: number, color: string, weight: number) {
  g.beginPath();
  g.arc(x, y, r, from, to);
  paint(g, '', color, weight);
}
