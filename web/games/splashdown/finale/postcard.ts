// The postcard someone takes home from a match, drawn on a canvas: the island with the way they went on it, and what they have to say.
import type { World } from '../../paintball/world.ts';
import { CHART } from '../chart.ts';
import { dayOf, sheetsOf } from '../poster/today.ts';
import type { Trip } from './trip.ts';

/** In its own pixels. It is shown smaller. */
export const WIDE = 1240, HIGH = 760;
const CARD = '#fff3d8', RED = '#cc3825', SUN = '#ffcb3d', PEN = '#2b4a86', BODY = '"Bricolage Grotesque", sans-serif';
/** Six stamps, 108 by 99, each in flat shapes over its own paper: a duck, a bear, the lighthouse, a turtle, a geyser and a great tree. */
const STAMPS: readonly { back: string; ink: readonly (readonly [color: string, path: string])[] }[] = [
  { back: '#b4d9c9', ink: [['#2f97a2', 'M0 78q27-8 54 0t54 0v21H0z'], ['#f8c445', 'M16 56q12 8 26 2 10-4 11-14a18 18 0 1 1 33 6q10 26-20 30H40Q16 78 16 56z'], ['#c98235', 'M22 68q26 10 62-6-4 18-24 18H40q-13-1-18-12z'], ['#df4a32', 'M85 36l15 5-15 7z'], ['#172a40', 'M73 33a3.500 3.500 0 1 0 7 0 3.500 3.500 0 1 0-7 0'], ['#1f7691', 'M0 88q27-7 54 0t54 0v11H0z']] },
  { back: '#f7e7bd', ink: [['#e98552', 'M0 74L30 28l22 30 16-18 40 40v19H0z'], ['#6f9a5b', 'M0 78q54-14 108 0v21H0z'], ['#6d3b3e', 'M14 84V58q4-20 28-20 6 0 12 3 8-11 20-7a7 7 0 0 1 9 6q14 5 13 13-2 7-14 8-4 8-4 23H66V70H42v14z'], ['#3f2d40', 'M14 84V66q10 8 28 4v14zM88 50a4 3 0 1 0 8 0 4 3 0 1 0-8 0M75 44a2.500 2.500 0 1 0 5 0 2.500 2.500 0 1 0-5 0']] },
  { back: '#ffd982', ink: [['#fff6db', 'M54 20L108 2v32zM54 20L0 2v32z'], ['#fff3d8', 'M44 32h20l6 54H38z'], ['#df4a32', 'M43 42h22l1.500 13h-25zM40.500 68h27l1.500 12H39zM42 14L54 4l12 10z'], ['#172a40', 'M43 14h22v14H43zM40 28h28v5H40z'], ['#ffcb3d', 'M48 17h12v9H48z'], ['#7f95a0', 'M18 99q6-18 36-18t36 18z'], ['#2f97a2', 'M0 90q27-6 54 0t54 0v9H0z']] },
  { back: '#a5dcc0', ink: [['#5bbab0', 'M0 60q27-10 54 0t54 0v39H0z'], ['#b9bf58', 'M80 44q8-14 20-6 6 8-4 14l-16 4zM24 66l-14 20 24-8zM70 70l12 20 6-20z'], ['#235a55', 'M14 66Q18 28 50 28t34 38z'], ['#5f9a58', 'M36 34l14-4 14 5-4 15H40zM20 60l6-16 11 8-2 14H19zM64 52l10-9 9 23H66z'], ['#fdf3d9', 'M12 64h74q-6 12-36 12T12 64z'], ['#172a40', 'M91 42a2.500 2.500 0 1 0 5 0 2.500 2.500 0 1 0-5 0']] },
  { back: '#4fa6b9', ink: [['#fdf3d9', 'M48 82Q50 50 40 38q-16 4-16-9 2-12 15-9Q43 6 56 10q12-6 18 6 14-2 13 10-2 11-16 9-9 14-8 47z'], ['#a5dcc0', 'M56 82q2-30-4-46 10-4 16 0-7 16-5 46z'], ['#e98552', 'M0 99q12-20 44-22h22q32 4 42 22z'], ['#a94a42', 'M58 77h8q32 4 42 22H70q2-12-12-22z']] },
  { back: '#dfe6c4', ink: [['#3b7f5c', 'M0 80q54-14 108 0v19H0z'], ['#c0713f', 'M46 99l4-50h10l5 50z'], ['#6d3b3e', 'M56 99V49h4l5 50z'], ['#5f9a58', 'M54 4L84 38H72l18 24H18l18-24H24z'], ['#235a55', 'M54 4L84 38H72l18 24H54z']] },
];

function stamp(g: CanvasRenderingContext2D, x: number, y: number, n: number, INK: string) {
  const s = STAMPS[n % STAMPS.length], w = 130, h = 139;
  g.save(); g.translate(x, y); g.rotate(0.035);
  g.fillStyle = '#fffdf6'; g.shadowColor = INK + '55'; g.shadowOffsetY = 4; g.fillRect(0, 0, w, h); g.shadowColor = '#0000';
  // Bites round its edge.
  g.fillStyle = CARD; for (let i = 0; i <= w; i += 13) for (const v of [0, h]) { g.beginPath(); g.arc(i, v, 4, 0, 7); g.fill(); } for (let i = 0; i <= h; i += 13) for (const v of [0, w]) { g.beginPath(); g.arc(v, i, 4, 0, 7); g.fill(); }
  g.save(); g.translate(11, 11); g.beginPath(); g.roundRect(0, 0, 108, 99, 5); g.clip(); g.fillStyle = s.back; g.fillRect(0, 0, 108, 99);
  for (const [c, path] of s.ink) { g.fillStyle = c; g.fill(new Path2D(path)); }
  g.restore();
  g.fillStyle = INK; g.font = '700 15px ' + BODY; g.textAlign = 'center'; g.fillText('ISLAND POST', w / 2, h - 11);
  g.restore();
}
/** Struck over the stamp: where it was sent from, on what day, and wavy lines. */
function postmark(g: CanvasRenderingContext2D, x: number, y: number, about: string, date: string, INK: string) {
  g.save(); g.translate(x, y); g.rotate(-0.12); g.strokeStyle = g.fillStyle = INK + 'b0'; g.lineWidth = 3.5;
  for (const r of [66, 44]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 14px ' + BODY;
  const round = 'SPLASHDOWN ISLAND';
  [...round].forEach((c, i) => { g.save(); g.rotate((i - (round.length - 1) / 2) * 0.2); g.fillText(c, 0, -55); g.restore(); });
  g.fillText(date, 0, about ? -8 : 0, 80); if (about) { g.font = '700 12px ' + BODY; g.fillText(about, 0, 11, 82); }
  for (let j = 0; j < 5; j++) { g.beginPath(); for (let i = 0; i <= 150; i += 5) g.lineTo(-74 - i, -30 + j * 15 + Math.sin(i / 11) * 5); g.stroke(); }
  g.restore();
}
/** Breaks a line of words to fit. */
function wrap(g: CanvasRenderingContext2D, line: string, wide: number): string[] {
  const out: string[] = []; let now = '';
  for (const w of line.split(' ')) { const next = now ? `${now} ${w}` : w; if (now && g.measureText(next).width > wide) { out.push(now); now = w; } else now = next; }
  return [...out, now];
}

/** `won` puts a rosette where they ended up, in place of a cross. `n` settles the stamp. */
export function postcard(w: World, t: Trip, lines: readonly string[], from: string, o: { day: string | null; won: boolean; n: number; date: string }): HTMLCanvasElement {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, display = '"Bagel Fat One", sans-serif', day = sheetsOf(dayOf(w)).from, INK = day.hud;
  c.width = WIDE; c.height = HIGH;
  g.fillStyle = CARD; g.fillRect(0, 0, WIDE, HIGH);
  // ---- The picture: the island from above in a frame, with its way round it.
  const X = 34, Y = 34, W = 640, H = HIGH - 68, k = Math.min(W / w.w, H / w.d) * 1.02, ox = X + W / 2, oz = Y + H / 2 + 38;
  g.save(); g.beginPath(); g.roundRect(X, Y, W, H, 16); g.clip();
  g.fillStyle = day.sea[3]; g.fillRect(X, Y, W, H);
  g.imageSmoothingQuality = 'high'; g.drawImage(CHART.print(w), ox - w.w * k / 2, oz - w.d * k / 2, w.w * k, w.d * k);
  const px = (x: number) => ox + x * k, pz = (z: number) => oz + z * k, r = t.route;
  if (r.length > 2) for (const [ink, wide] of [[CARD, 11], [RED, 6]] as const) {
    g.strokeStyle = ink; g.lineWidth = wide; g.lineJoin = g.lineCap = 'round'; g.setLineDash(ink === RED ? [11, 9] : []);
    g.beginPath(); for (let i = 0; i < r.length; i += 2) g.lineTo(px(r[i]), pz(r[i + 1])); g.stroke();
  }
  g.setLineDash([]); g.strokeStyle = INK; g.lineJoin = 'round';
  if (t.landed) {
    // A little canopy where they came down.
    g.save(); g.translate(px(t.landed.x), pz(t.landed.z)); g.lineWidth = 3;
    g.beginPath(); for (const i of [-1, 0, 1]) { g.moveTo(0, 0); g.lineTo(i * 15, -24); } g.stroke();
    g.beginPath(); g.arc(0, -24, 18, Math.PI, 0); g.closePath(); g.fillStyle = SUN; g.fill(); g.stroke(); g.restore();
    const x = px(r[r.length - 2]), z = pz(r[r.length - 1]);
    g.save(); g.translate(x, z);
    if (o.won) { g.fillStyle = SUN; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, d = i & 1 ? 8 : 19; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.closePath(); g.lineWidth = 3; g.fill(); g.stroke(); }
    else for (const [ink, wide] of [[CARD, 14], [RED, 7]] as const) { g.strokeStyle = ink; g.lineWidth = wide; g.lineCap = 'round'; g.beginPath(); g.moveTo(-10, -10); g.lineTo(10, 10); g.moveTo(10, -10); g.lineTo(-10, 10); g.stroke(); }
    g.restore();
  }
  // ---- Its name across the top, as such cards have.
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  const say = (s: string, size: number, y: number, fill: string, wide: number) => { g.font = `${size}px ${display}`; g.lineWidth = wide; g.strokeStyle = INK; g.strokeText(s, ox, y, W - 40); g.fillStyle = fill; g.fillText(s, ox, y, W - 40); };
  say('Greetings from', 34, Y + 46, CARD, 9); say('Splashdown Island', 66, Y + 108, SUN, 14);
  g.restore();
  g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.roundRect(X, Y, W, H, 16); g.stroke();
  // ---- The back of it, for what they have to say.
  const L = X + W + 34, R = WIDE - 34; let y = 242;
  stamp(g, R - 134, 36, o.n, INK); postmark(g, R - 170, 118, o.day ?? '', o.date, INK);
  g.textAlign = 'left'; g.fillStyle = PEN;
  const hand = '"Bradley Hand", "Segoe Print", "Chalkboard SE", "Comic Sans MS", cursive';
  let size = 31, set: string[][] = [];
  // As large as lets it all fit.
  for (; size > 19; size--) { g.font = `600 ${size}px ${hand}`; set = lines.map(l => wrap(g, l, R - L)); if (set.reduce((a, l) => a + l.length, 0) * size * 1.28 + lines.length * 5 < HIGH - y - 90) break; }
  for (const l of set) { for (const s of l) { g.fillText(s, L, y); y += size * 1.28; } y += 5; }
  g.font = `700 ${size + 7}px ${hand}`; g.textAlign = 'right'; g.fillText(from, R - 8, Math.min(HIGH - 44, y + size * 0.9), R - L);
  return c;
}
