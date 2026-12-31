export type G = CanvasRenderingContext2D;
export const INK = '#17353c';
export const PAPER = '#fff5d7';
export const GOLD = '#ffd85a';
export const PAINT = ['#e6533e', '#f09127', '#238d65', '#0d909e', '#2975ce', '#7552bf', '#cd4784', '#994e34'];
export function round(g: G, x: number, y: number, w: number, h: number, r: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}
export function oval(g: G, x: number, y: number, rx: number, ry: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}
export function polygon(g: G, fill: string, ...points: number[]) {
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.closePath();
  g.fill();
}
export function line(g: G, color: string, width: number, x: number, y: number, u: number, v: number) {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(u, v);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}
export function letters(g: G, s: string, x: number, y: number, px: number, color: string) {
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${px}px "Bricolage Grotesque",system-ui,sans-serif`;
  g.fillText(s, x, y + px * 0.045);
}
/** Furniture, buildings and signs stand upright whichever way round the table is. */
export function upright(g: G, x: number, y: number, turned: boolean, draw: () => void) {
  g.save();
  g.translate(x, y);
  if (turned) g.rotate(-Math.PI / 2);
  draw();
  g.restore();
}
