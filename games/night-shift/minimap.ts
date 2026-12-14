// The museum from above, in the corner: the walls, the treasure still in its cases, the exits, the guard's beam, and whoever you can see.
// It shows only what the 3D view does. Plinths are all drawn alike, so the map never gives away who is posing.
import type { Museum, Vec } from './map.ts';
import { COLORS } from '../../shared/protocol.ts';

const INK = '#05060f', WALL = '#3a3550', FLOOR = '#15162b';
/** Someone to put on the map. */
export type Dot = Vec & { color: number; carry?: boolean };
export type Frame = {
  /** You, and which way you look: 0 north, a quarter turn west. Null when watching. */
  me: (Vec & { yaw: number; carry: boolean }) | null;
  guard: Vec & { aim: number; color: number; on: boolean; beam: number; range: number };
  others: Dot[];
  full: number[];
  /** Seconds each exit is jammed for, when known. */
  jams?: number[];
  alarm: number; lit: number;
  /** Carrying treasure, so the open exits pulse. */
  out: boolean;
};

export class Minimap {
  readonly root = document.createElement('div');
  private canvas = document.createElement('canvas');
  private g = this.canvas.getContext('2d')!;
  private base: HTMLCanvasElement | null = null; private baseOf: Museum | null = null; private baseK = 0;

  constructor(parent: HTMLElement) {
    this.root.className = 'ns-map';
    this.root.ariaHidden = 'true';
    this.root.hidden = true;
    this.root.append(this.canvas);
    parent.append(this.root);
  }
  hide() { this.root.hidden = true; }

  /** The walls and what never moves, drawn once at `k` pixels a square. */
  private bake(m: Museum, k: number) {
    if (this.baseOf === m && this.baseK === k && this.base) return this.base;
    const c = this.base ?? document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = m.W * k; c.height = m.H * k;
    g.fillStyle = FLOOR; g.fillRect(0, 0, c.width, c.height);
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      const t = m.at(x, y);
      if (t === '#') { g.fillStyle = WALL; g.fillRect(x * k, y * k, k, k); }
      else if (t === 'J') { g.fillStyle = '#2a2236'; g.fillRect(x * k, y * k, k, k); }
    }
    // The cell's bars.
    if (m.jail.length) {
      const xs = m.jail.map(p => p.x), ys = m.jail.map(p => p.y), x0 = (Math.min(...xs) - 0.5) * k, y0 = (Math.min(...ys) - 0.5) * k, x1 = (Math.max(...xs) + 0.5) * k, y1 = (Math.max(...ys) + 0.5) * k;
      g.strokeStyle = '#8a84a0'; g.lineWidth = Math.max(1, k * 0.12); g.setLineDash([k * 0.18, k * 0.14]); g.strokeRect(x0, y0, x1 - x0, y1 - y0); g.setLineDash([]);
    }
    g.strokeStyle = '#6d6788'; g.lineWidth = Math.max(1, k * 0.1);
    for (const p of m.plinths) g.strokeRect((p.x - 0.3) * k, (p.y - 0.3) * k, 0.6 * k, 0.6 * k);
    g.fillStyle = '#2c2a40';
    for (const p of m.cases) g.fillRect((p.x - 0.38) * k, (p.y - 0.38) * k, 0.76 * k, 0.76 * k);
    this.base = c; this.baseOf = m; this.baseK = k;
    return c;
  }

  draw(m: Museum, f: Frame, now: number) {
    this.root.hidden = false;
    this.root.style.aspectRatio = `${m.W} / ${m.H}`;
    const cv = this.canvas, dpr = Math.min(2, devicePixelRatio || 1), cw = cv.clientWidth, ch = cv.clientHeight;
    if (!cw || !ch) return;
    const W = Math.round(cw * dpr), H = Math.round(ch * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const s = Math.min(W / m.W, H / m.H), g = this.g, u = dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.drawImage(this.bake(m, Math.max(4, Math.ceil(s))), 0, 0, m.W * s, m.H * s);
    g.setTransform(s, 0, 0, s, 0, 0);
    const room = (i: number, c: string) => { const r = m.galleries[i]; if (r) { g.fillStyle = c; g.fillRect(r[1], r[2], r[3], r[4]); } };
    room(f.lit, '#ffe9a833');
    room(f.alarm, `rgba(255, 90, 80, ${0.2 + 0.15 * Math.sin(now * 9)})`);
    // The beam, under everyone.
    const gd = f.guard;
    if (gd.on) {
      const half = (gd.beam * Math.PI) / 180, grad = g.createRadialGradient(gd.x, gd.y, 0, gd.x, gd.y, gd.range);
      grad.addColorStop(0, '#ffe9a888'); grad.addColorStop(1, '#ffe9a800');
      g.beginPath(); g.moveTo(gd.x, gd.y);
      // Stopped by walls, as the light is.
      for (let i = 0; i <= 24; i++) { const a = gd.aim - half + (2 * half * i) / 24, d = m.ray(gd, a, gd.range); g.lineTo(gd.x + Math.cos(a) * d, gd.y + Math.sin(a) * d); }
      g.closePath(); g.fillStyle = grad; g.fill();
    }
    // Treasure still in its cases.
    for (const i of f.full) { const p = m.cases[i]; g.fillStyle = '#f5c65a'; g.beginPath(); g.arc(p.x, p.y, 0.28, 0, Math.PI * 2); g.fill(); }
    // Exits: green when open, red while jammed.
    m.exits.forEach((p, i) => {
      const jam = f.jams?.[i] ?? 0;
      g.fillStyle = jam ? '#d0485a' : '#5ad08f'; g.fillRect(p.x - 0.45, p.y - 0.45, 0.9, 0.9);
      if (!jam && f.out) ring(p, '#5ad08f');
    });
    function ring(p: Vec, c: string) {
      const r = 0.6 + 0.12 * Math.sin(now * 5);
      g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.lineWidth = 0.12; g.strokeStyle = c; g.stroke();
    }
    // Glyphs keep their size whatever the scale.
    const px = (n: number) => (n * u) / s;
    const dot = (p: Vec, c: string, r: number) => { g.beginPath(); g.arc(p.x, p.y, px(r), 0, Math.PI * 2); g.fillStyle = c; g.fill(); g.lineWidth = px(1.5); g.strokeStyle = INK; g.stroke(); };
    for (const o of f.others) { dot(o, COLORS[o.color] ?? COLORS[0], 4); if (o.carry) dot({ x: o.x + px(4), y: o.y - px(4) }, '#f5c65a', 2.2); }
    if (!f.me || f.me.x !== gd.x || f.me.y !== gd.y) dot(gd, COLORS[gd.color] ?? COLORS[6], 5);
    if (f.me) {
      // An arrow the way you look.
      g.save(); g.translate(f.me.x, f.me.y); g.scale(px(1), px(1)); g.rotate(-f.me.yaw);
      g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(0, 3); g.lineTo(-6, 6); g.closePath();
      g.fillStyle = f.me.carry ? '#f5c65a' : '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      g.restore();
    }
  }
}
