// The postcard someone takes home from a match, drawn on a canvas: the island with the way they went on it, and what
// they have to say.
import type { World } from '../../../engine/world.ts';
import { drawWorld } from '../../../engine/from-above.ts';
import type { Trip } from './trip.ts';

/** In its own pixels. It is shown smaller. */
const WIDE = 1240;
const HIGH = 760;
const CARD = '#fbf3dd';
const INK = '#2d3142';
const RED = '#e8463a';
const SEA = '#4aa3d8';
const PEN = '#2b4a86';
/** Six stamps, a row of squares to a line: `.` is the paper. */
const STAMPS: readonly { back: string; ink: Record<string, string>; rows: readonly string[] }[] = [
  {
    back: '#bfe6f5',
    ink: { y: '#ffd23a', o: '#ff8a2b', k: INK, w: '#fff' },
    rows: [
      '............',
      '......yyy...',
      '.....yyyyy..',
      '.....ykyyyoo',
      '.....yyyyyoo',
      'y....yyyyy..',
      'yy.yyyyyy...',
      'yyyyyyyyyy..',
      '.yyyyyyyyy..',
      '..yyyyyyy...',
      'wwwwwwwwwwww',
    ],
  },
  {
    back: '#f7d9b0',
    ink: { b: '#7a4a2b', d: '#4f2e1c', c: '#f4ecd6', g: '#6aa84f', k: INK },
    rows: [
      '............',
      '...ddd......',
      '..ddddd.....',
      'c.dddddbbb..',
      'cdddddbbbbb.',
      'dkdddbbbbbb.',
      'ddddbbbbbbbb',
      '.ddd.bbbbbb.',
      '.d.d.b...b..',
      '.d.d.b...b..',
      'gggggggggggg',
    ],
  },
  {
    back: '#ffe3a8',
    ink: { r: '#e8463a', w: '#fff', y: '#ffcf3f', g: '#7d8794', s: '#4aa3d8' },
    rows: [
      '.....yy.....',
      '....yyyy....',
      '....gggg....',
      '.....ww.....',
      '.....rr.....',
      '.....ww.....',
      '....rrrr....',
      '....wwww....',
      '....rrrr....',
      '...gggggg...',
      'ssssssssssss',
    ],
  },
  {
    back: '#d5efe2',
    ink: { t: '#4f8a62', p: '#f07c86', c: '#f3ead0', o: '#e8923e', k: INK },
    rows: [
      '............',
      '.....oo.....',
      '..tttttt..o.',
      '.ttttttttoo.',
      'tktttttttoo.',
      'ttppppppttoo',
      'ccccccccc.oo',
      '.cccccccc..o',
      '..ooccco....',
      '............',
      '............',
    ],
  },
  {
    back: '#e6dcf5',
    ink: { w: '#fff', b: '#a9d8f0', g: '#8e97aa', o: '#f0a63c', r: '#d1573c' },
    rows: [
      '....b.w.b...',
      '...bwwbwb...',
      '....wbww....',
      '.....ww.....',
      '.....wb.....',
      '.....bw.....',
      '.....ww.....',
      '....bwwb....',
      '..ggggggg...',
      '.goobbboog..',
      'grrooooorrgg',
    ],
  },
  {
    back: '#cfe3ff',
    ink: { r: '#a4553a', g: '#3f7d4a', d: '#2f5f3a', s: '#6aa84f' },
    rows: [
      '.....g......',
      '....ggg.....',
      '...ggdgg....',
      '....ggg.....',
      '...gdggg....',
      '..ggggdgg...',
      '.gggdggggg..',
      '.....rr.....',
      '.....rr.....',
      '.....rr.....',
      'ssssssssssss',
    ],
  },
];

function stamp(g: CanvasRenderingContext2D, x: number, y: number, n: number) {
  const s = STAMPS[n % STAMPS.length];
  const k = 9;
  const w = 12 * k + 22;
  const h = 11 * k + 40;
  g.save();
  g.translate(x, y);
  g.rotate(0.035);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  // Bites round its edge.
  g.fillStyle = CARD;
  for (let i = 0; i <= w; i += 13) {
    for (const v of [0, h]) {
      g.beginPath();
      g.arc(i, v, 4, 0, 7);
      g.fill();
    }
  }
  for (let i = 0; i <= h; i += 13) {
    for (const v of [0, w]) {
      g.beginPath();
      g.arc(v, i, 4, 0, 7);
      g.fill();
    }
  }
  g.fillStyle = s.back;
  g.fillRect(11, 11, 12 * k, 11 * k);
  s.rows.forEach((row, j) =>
    [...row].forEach((c, i) => {
      if (s.ink[c]) {
        g.fillStyle = s.ink[c];
        g.fillRect(11 + i * k, 11 + j * k, k + 0.5, k + 0.5);
      }
    }),
  );
  g.fillStyle = INK;
  g.font = '800 15px Manrope, sans-serif';
  g.textAlign = 'center';
  g.fillText('ISLAND POST', w / 2, h - 11);
  g.restore();
}
/** Struck over the stamp: where it was sent from, on what day, and wavy lines. */
function postmark(g: CanvasRenderingContext2D, x: number, y: number, about: string, date: string, name: string) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.12);
  g.strokeStyle = g.fillStyle = '#2d3142b0';
  g.lineWidth = 3.5;
  for (const r of [66, 44]) {
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.stroke();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '800 14px Manrope, sans-serif';
  const round = name.toUpperCase();
  [...round].forEach((c, i) => {
    g.save();
    g.rotate((i - (round.length - 1) / 2) * 0.2);
    g.fillText(c, 0, -55);
    g.restore();
  });
  g.fillText(date, 0, about ? -8 : 0, 80);
  if (about) {
    g.font = '700 12px Manrope, sans-serif';
    g.fillText(about, 0, 11, 82);
  }
  for (let j = 0; j < 5; j++) {
    g.beginPath();
    for (let i = 0; i <= 150; i += 5) g.lineTo(-74 - i, -30 + j * 15 + Math.sin(i / 11) * 5);
    g.stroke();
  }
  g.restore();
}
/** Breaks a line of words to fit. */
function wrap(g: CanvasRenderingContext2D, line: string, wide: number): string[] {
  const out: string[] = [];
  let now = '';
  for (const w of line.split(' ')) {
    const next = now ? `${now} ${w}` : w;
    if (now && g.measureText(next).width > wide) {
      out.push(now);
      now = w;
    } else {
      now = next;
    }
  }
  return [...out, now];
}

/** The picture's frame, and the back of the card, for what they have to say. */
const X = 34;
const Y = 34;
const W = 640;
const H = HIGH - 68;
const L = X + W + 34;
const R = WIDE - 34;
/** The middle of the island on the card. */
const MID = { x: X + W / 2, y: Y + H / 2 + 38 };
const LINE = 1.28;

/** `won` puts a rosette where they ended up, in place of a cross. `n` settles the stamp. */
export function postcard(
  w: World,
  t: Trip,
  lines: readonly string[],
  from: string,
  o: { day: string | null; won: boolean; n: number; date: string },
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  c.width = WIDE;
  c.height = HIGH;
  g.fillStyle = CARD;
  g.fillRect(0, 0, WIDE, HIGH);
  g.save();
  g.beginPath();
  g.rect(X, Y, W, H);
  g.clip();
  picture(g, w, t, o.won);
  title(g, w.name);
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 5;
  g.strokeRect(X, Y, W, H);
  stamp(g, R - 134, 36, o.n);
  postmark(g, R - 170, 118, o.day ?? '', o.date, w.name);
  letter(g, lines, from);
  return c;
}
/** The island from above, with their way round it. */
function picture(g: CanvasRenderingContext2D, w: World, t: Trip, won: boolean) {
  const k = Math.min(W / w.w, H / w.d) * 1.02;
  const px = (x: number) => MID.x + x * k;
  const py = (z: number) => MID.y + z * k;
  const r = t.route;
  g.fillStyle = SEA;
  g.fillRect(X, Y, W, H);
  g.save();
  g.translate(MID.x, MID.y);
  g.scale(k, k);
  drawWorld(g, w, 999, -999, 1 / k);
  g.restore();
  if (r.length > 2) {
    for (const [ink, wide] of [
      ['#fff', 9],
      [RED, 5],
    ] as const) {
      g.strokeStyle = ink;
      g.lineWidth = wide;
      g.lineJoin = g.lineCap = 'round';
      g.setLineDash(ink === RED ? [11, 9] : []);
      g.beginPath();
      for (let i = 0; i < r.length; i += 2) g.lineTo(px(r[i]), py(r[i + 1]));
      g.stroke();
    }
  }
  g.setLineDash([]);
  g.strokeStyle = INK;
  g.lineJoin = 'round';
  if (!t.landed) return;
  g.save();
  g.translate(px(t.landed.x), py(t.landed.z));
  canopy(g);
  g.restore();
  g.save();
  g.translate(px(r[r.length - 2]), py(r[r.length - 1]));
  if (won) rosette(g);
  else cross(g);
  g.restore();
}
/** A little one, for where they came down. */
function canopy(g: CanvasRenderingContext2D) {
  g.lineWidth = 3;
  g.beginPath();
  for (const i of [-1, 0, 1]) {
    g.moveTo(0, 0);
    g.lineTo(i * 15, -24);
  }
  g.stroke();
  g.beginPath();
  g.arc(0, -24, 18, Math.PI, 0);
  g.closePath();
  g.fillStyle = '#ffcf3f';
  g.fill();
  g.stroke();
}
function rosette(g: CanvasRenderingContext2D) {
  g.fillStyle = '#ffcf3f';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const d = i & 1 ? 8 : 19;
    g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  g.closePath();
  g.lineWidth = 3;
  g.fill();
  g.stroke();
}
function cross(g: CanvasRenderingContext2D) {
  for (const [ink, wide] of [
    ['#fff', 13],
    [RED, 7],
  ] as const) {
    g.strokeStyle = ink;
    g.lineWidth = wide;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-10, -10);
    g.lineTo(10, 10);
    g.moveTo(10, -10);
    g.lineTo(-10, 10);
    g.stroke();
  }
}
/** Its name across the top, as such cards have. */
function title(g: CanvasRenderingContext2D, name: string) {
  const say = (s: string, size: number, y: number, fill: string, wide: number) => {
    g.font = `${size}px "Bagel Fat One", sans-serif`;
    g.lineWidth = wide;
    g.strokeStyle = INK;
    g.strokeText(s, MID.x, y, W - 40);
    g.fillStyle = fill;
    g.fillText(s, MID.x, y, W - 40);
  };
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  say('Greetings from', 34, Y + 46, '#fff', 8);
  say(name, 66, Y + 108, '#ffcf3f', 14);
}
/** What they have to say, as large as lets it all fit, and who says it. */
function letter(g: CanvasRenderingContext2D, lines: readonly string[], from: string) {
  const hand = '"Bradley Hand", "Segoe Print", "Chalkboard SE", "Comic Sans MS", cursive';
  let y = 242;
  let size = 31;
  let set: string[][] = [];
  g.textAlign = 'left';
  g.fillStyle = PEN;
  for (; size > 19; size--) {
    g.font = `600 ${size}px ${hand}`;
    set = lines.map(l => wrap(g, l, R - L));
    if (set.reduce((a, l) => a + l.length, 0) * size * LINE + lines.length * 5 < HIGH - y - 90) break;
  }
  for (const l of set) {
    for (const s of l) {
      g.fillText(s, L, y);
      y += size * LINE;
    }
    y += 5;
  }
  g.font = `700 ${size + 7}px ${hand}`;
  g.textAlign = 'right';
  g.fillText(from, R - 8, Math.min(HIGH - 44, y + size * 0.9), R - L);
}
