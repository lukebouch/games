// The same felt, wooden reels and four-hole buttons are used on the table and in the lessons.
import { HALF, RADIUS, RINGS, SPOOL, type Spot } from './physics.ts';
import { COLORS } from '../../shared/protocol.ts';
import { pen } from '../../shared/client/draw.ts';
import { BODY, labelAt } from '../../kit/canvas/text.ts';

type Brush = CanvasRenderingContext2D;
const NIGHT = '#163631',
  CREAM = '#fff1ca',
  HONEY = '#ffd067';
const TAU = Math.PI * 2;

function stitches(g: Brush, r: number, color: string, size = 0.35) {
  const length = (Math.PI * r) / Math.max(8, Math.round((Math.PI * r) / 1.5));
  g.setLineDash([length * 1.1, length * 0.9]);
  pen(g).ring(0, 0, r, color, size);
  g.setLineDash([]);
}

function pip(g: Brush, x: number, y: number, r: number, color: string) {
  g.beginPath();
  g.moveTo(x, y - r);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    g.quadraticCurveTo(x, y, x + r * Math.cos(a), y + r * Math.sin(a));
  }
  g.fillStyle = color;
  g.fill();
}

export function felt(g: Brush) {
  const { disc, ring, line } = pen(g);
  const base = g.createRadialGradient(-4, -6, 2, 0, 0, 68);
  base.addColorStop(0, '#248d77');
  base.addColorStop(1, '#0e524e');
  g.fillStyle = base;
  g.fillRect(-HALF, -HALF, HALF * 2, HALF * 2);
  g.lineCap = 'round';

  // Each patch of fabric has a turned edge and a line of contrasting thread.
  for (let i = RINGS.length - 1; i >= 0; i--) {
    const { radius: r } = RINGS[i];
    disc(0, 0.38, r + 0.18, '#0d313848');
    disc(0, 0, r, ['#e35841', '#ffdfa1', '#74c5a5'][i]);
    ring(0, 0, r - 0.13, '#fff9d87a', 0.27, Math.PI, TAU);
    stitches(g, r - 0.85, ['#ffbe9c', '#ce784b', '#286e5a'][i]);
  }

  // Fine diagonal ribs give the pieces the same nap.
  g.save();
  g.beginPath();
  g.rect(-HALF, -HALF, HALF * 2, HALF * 2);
  g.clip();
  for (let n = -100; n < 100; n += 0.75) {
    line(n - HALF, -HALF, n + HALF, HALF, '#fff6dd0b', 0.2);
    line(n - HALF, HALF, n + HALF, -HALF, '#06201e0b', 0.17);
  }
  g.restore();

  labelAt(g, '5', 0, -0.42, 8.9, { color: CREAM, edge: null, min: 0 });
  for (const sign of [-1, 1]) {
    labelAt(g, '3', 12.1 * sign, -0.16, 5.2, { color: '#895339', edge: null, min: 0 });
    labelAt(g, '1', 21.5 * sign, -0.2, 5.8, { color: '#195247', edge: null, min: 0 });
    pip(g, 0, sign * 12.2, 2, '#cb8751');
    pip(g, 0, sign * 21.7, 2.5, '#2b7b6b');
  }
}

export function table(g: Brush, reels: Spot[]) {
  const { line, pill, disc, ring } = pen(g);
  g.save();
  // Raised beech rail with two narrow strips of inlay.
  pill(-54, -53, 108, 108, 7, '#211927');
  pill(-54, -54, 108, 108, 7, '#884433');
  pill(-54, -54, 108, 106.9, 7, '#f1af67');
  pill(-53.6, -53.7, 107.2, 106.1, 6.6, '#db874b', '#ffda8d', 0.46);
  pill(-52.5, -52.5, 105, 104.1, 5.8, '#ffca74', '#b16a41', 0.33);
  pill(-51, -51, 102, 102, 4.3, '#5e342e', '#fff0bc', 0.4);
  g.beginPath();
  g.roundRect(-HALF, -HALF, 100, 100, 3.5);
  g.clip();
  felt(g);
  g.lineWidth = 1.25;
  g.strokeStyle = '#092e3159';
  g.beginPath();
  g.roundRect(-HALF, -HALF, 100, 100, 3.5);
  g.stroke();
  g.setLineDash([1.4, 1.2]);
  g.lineWidth = 0.31;
  g.strokeStyle = '#ecdeb783';
  g.beginPath();
  g.roundRect(-48.2, -48.2, 96.4, 96.4, 2.5);
  g.stroke();
  g.setLineDash([]);
  // Hand-stitched diamonds in the corners and little marks at the eight starts.
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    for (let j = 0; j < 3; j++) {
      const d = j * 1.75;
      line(44.5 - d, 39.5 - d, 39.5 - d, 44.5 - d, '#ffe2ac60', 0.45);
    }
    pip(g, 44, 44, 1.75, '#f6d9a0');
  }
  for (let i = 0; i < 8; i++) {
    g.rotate(Math.PI / 4);
    stitchesAtStart(g);
  }
  g.restore();
  for (const [i, s] of reels.entries()) {
    g.save();
    g.translate(s.x, s.y);
    const r = SPOOL;
    disc(0, 1.1, r + 0.45, '#38232a73');
    disc(0, 0.65, r, '#764331');
    disc(0, 0, r, '#ffdd97');
    ring(0, 0, r - 0.32, '#fff2c2', 0.37);
    disc(0, 0, 3.84, i % 2 ? '#774974' : '#bd4939');
    for (let k = 1.8; k < 3.9; k += 0.52) ring(0, 0, k, '#fff0da78', 0.19);
    ring(0, 0, 1.42, '#f0bb7f', 0.85);
    disc(0, 0, 1.09, '#402f38');
    g.restore();
  }
}

function stitchesAtStart(g: Brush) {
  g.save();
  g.translate(0, 40);
  stitches(g, RADIUS + 0.9, '#dbf3cc55');
  g.restore();
}

/** The light stays overhead as the four holes turn. */
export function sew(g: Brush, p: Spot & { turn: number; color: number }, mine = false) {
  const { disc, ring } = pen(g);
  const r = RADIUS;
  g.save();
  g.translate(p.x, p.y);
  g.lineCap = 'round';
  disc(0.24, 0.95, r + 0.12, '#19213469');
  if (mine) {
    ring(0, 0, r + 0.64, NIGHT, 1.55);
    ring(0, 0, r + 0.64, '#fffde4', 0.98);
  }
  const color = COLORS[p.color];
  disc(0, 0.45, r + 0.07, '#352430');
  disc(0, 0, r, color);
  ring(0, 0, r - 0.3, '#36112752', 0.58, 0.28, 2.8);
  ring(0, 0, r - 0.38, '#fffbe8b8', 0.4, 3.42, 5.25);
  ring(0, 0, 2.97, '#36112765', 0.43);
  ring(0, 0.15, 2.98, '#ffffe49c', 0.27, 0.18, 2.83);
  disc(0, 0, 2.75, '#fff4cb26');
  g.rotate(p.turn + 0.14);
  for (const x of [-1.02, 1.02])
    for (const y of [-1.02, 1.02]) {
      disc(x, y, 0.84, '#fff6d295');
      disc(x, y - 0.1, 0.67, '#342536');
    }
  g.restore();
}

/** A dashed line of thread, with a hollow button at the end as a landing guide. */
export function guide(g: Brush, path: Spot[], locked: boolean) {
  const { ring, disc } = pen(g);
  const end = path.at(-1)!;
  const color = locked ? '#cbffce' : '#ffe67c';
  g.save();
  g.beginPath();
  for (const p of path) g.lineTo(p.x, p.y);
  g.lineCap = 'round';
  g.setLineDash([1.55, 1.8]);
  g.strokeStyle = '#18353498';
  g.lineWidth = 1.65;
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = 0.85;
  g.stroke();
  g.setLineDash([]);
  disc(end.x, end.y, RADIUS, '#1835344d');
  ring(end.x, end.y, RADIUS, NIGHT, 1.15);
  ring(end.x, end.y, RADIUS, color, 0.65);
  disc(end.x, end.y, 0.86, color);
  g.restore();
}

export function tag(g: Brush, text: string, x: number, y: number, active: boolean) {
  const scale = g.getTransform().a;
  const size = Math.max(10, scale * 2.74);
  g.save();
  g.translate(x, y);
  g.scale(1 / scale, 1 / scale);
  g.font = '700 ' + size + 'px "' + BODY + '", sans-serif';
  const w = Math.min(g.measureText(text).width, scale * 16);
  pen(g).pill(-w / 2 - size * 0.5, -size * 0.76, w + size, size * 1.52, size * 0.64, active ? HONEY : '#123c39ee');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = active ? NIGHT : '#fff9e0';
  g.fillText(text, 0, 0, scale * 16);
  g.restore();
}
