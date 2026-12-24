// The whole field from above, over a darkened game: you, your teammates by name, the flags and where they belong, and the hill.
import { drawWorld, flagGlyph, INK as DARK } from './from-above.ts';
import { spread, type Put } from './labels.ts';
import type { World } from './world.ts';

/** Someone to put on the map. `yaw` 0 looks north, up the map. */
export type Dot = { x: number; z: number; yaw: number; c: string; kind: 'me' | 'mate' | 'foe'; name?: string; /** 0 to 1, as a sighting fades. */ a?: number };
/** `stand` is where a side's flag belongs. */
export type Pin = { x: number; z: number; c: string; kind: 'flag' | 'stand' | 'hill' | 'spot' | 'crate' | 'cross' | 'line'; /** The hill's size. */ w?: number; d?: number; /** What a spot is called, if it says. */ name?: string; /** A line across the field, such as a railway, in metres, how wide it is drawn and, if it is broken, how. It lies under everything else. */ path?: Path2D; wide?: number; dash?: readonly number[] };
/** Where an RPG's rocket would come down, `from` where they stand, `reach` metres at most: `ok` if it reaches, and `ready` if it can fire now. `say` is how to work it. */
export type Aim = { x: number; z: number; from: { x: number; z: number }; reach: number; blast: number; ok: boolean; ready: boolean; say: string };
/** Elimination's ring, as it is now, and `next` the circle it closes to, if that is known. A name's `note` goes under it. */
export type Frame = { dots: Dot[]; pins: Pin[]; ring?: { x: number; z: number; r: number }; next?: { x: number; z: number; r: number } | null; aim?: Aim; /** Laid over the whole field, under all else. */ flood?: CanvasImageSource | null; /** Places by name. */ names?: readonly { x: number; z: number; name: string; note?: string }[] };

/** A map printed on paper, for a game on this engine with a look of its own: the field, once, filling a canvas of its shape, and the ink and paper that all on it is drawn in. */
export type Chart = { print(w: World): HTMLCanvasElement; ink: string; paper: string; sun: string; note: string; font: string };

/** Pins drawn first lie under the rest. Flags go over everyone, so one being carried shows. */
const UNDER: Pin['kind'][] = ['line', 'hill', 'stand', 'spot', 'crate', 'cross', 'flag'];

export class Minimap {
  readonly root: HTMLDivElement;
  /** Set by a game with one. */
  chart: Chart | null = null;
  private canvas = document.createElement('canvas');
  private g = this.canvas.getContext('2d')!;
  private base: HTMLCanvasElement | null = null; private baseOf: World | null = null;
  private lastDraw = 0;
  private laid: readonly Put[] = []; private laidFor = '';

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'pb-map';
    this.root.ariaHidden = 'true';
    this.root.append(this.canvas);
    this.root.hidden = true;
    parent.append(this.root);
  }
  hide() { this.root.hidden = true; this.lastDraw = 0; this.root.classList.remove('aiming'); }

  /** The field drawn once, from above with every roof on. */
  private bake(w: World) {
    if (this.baseOf === w && this.base) return this.base;
    if (this.chart) { this.baseOf = w; return this.base = this.chart.print(w); }
    const k = Math.min(8, 2400 / Math.max(w.w, w.d)), c = this.base ?? document.createElement('canvas');
    c.width = Math.ceil(w.w * k); c.height = Math.ceil(w.d * k);
    const g = c.getContext('2d')!;
    g.setTransform(k, 0, 0, k, w.w / 2 * k, w.d / 2 * k);
    drawWorld(g, w, 999, -999, 1 / k);
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.base = c; this.baseOf = w;
    return c;
  }

  /** Where each name goes, worked out again only when the map's size or what else is written on it has changed. */
  private lay(names: NonNullable<Frame['names']>, pins: readonly Pin[], big: number, small: number, k: number, ox: number, oz: number, w: number, h: number, px: (x: number) => number, pz: (z: number) => number): readonly Put[] {
    const spots = pins.filter(p => p.kind === 'spot'), key = [big, w, h, ox, oz, names.length, ...spots.map(p => `${p.name} ${Math.round(px(p.x) / 4)} ${Math.round(pz(p.z) / 4)}`)].join();
    if (key === this.laidFor) return this.laid;
    const g = this.g, wide = (text: string | undefined, font: number) => { if (!text) return 0; g.font = `800 ${font}px ${this.chart?.font ?? 'sans-serif'}`; return g.measureText(text).width + font * 0.4; };
    const fixed = spots.flatMap(p => { const x = px(p.x) - ox, y = pz(p.z) - oz, n = wide(p.name, 9 * k); return [{ x, y, w: 14 * k, h: 16 * k }, ...(n ? [{ x, y: y + 13.5 * k, w: n, h: 10 * k }] : [])]; });
    this.laidFor = key;
    this.laid = spread(names.map(n => ({ x: px(n.x) - ox, y: pz(n.z) - oz, w: wide(n.name, big), h: big * 1.15, nw: wide(n.note, small), nh: n.note ? small * 1.15 : 0 })), fixed, w, h).map(p => ({ ...p, x: p.x + ox, y: p.y + oz }));
    return this.laid;
  }

  draw(w: World, f: Frame) {
    const wasHidden = this.root.hidden;
    this.root.hidden = false;
    this.root.classList.toggle('aiming', !!f.aim);
    const now = performance.now();
    if (!wasHidden && now - this.lastDraw < (f.aim ? 16 : 45)) return;
    this.lastDraw = now;
    const cv = this.canvas, dpr = Math.min(1.5, devicePixelRatio || 1), cw = cv.clientWidth, ch = cv.clientHeight;
    if (!cw || !ch) return;
    const W = Math.round(cw * dpr), H = Math.round(ch * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    // Aiming the RPG, only what it can reach, around them; otherwise the whole field.
    // A square, slid back over the field near its edge, so that it is always full where the field allows.
    const r = f.aim ? f.aim.reach * 1.12 : 0, keep = (v: number, half: number) => (half > r ? Math.max(-half + r, Math.min(half - r, v)) : 0);
    const look = f.aim ? { x: keep(f.aim.from.x, w.w / 2), z: keep(f.aim.from.z, w.d / 2), r } : null;
    const { chart } = this, INK = chart?.ink ?? DARK, PALE = chart?.paper ?? '#fff', face = chart?.font ?? 'sans-serif', words = chart ? chart.ink : '#fff', round = chart ? chart.paper : INK;
    const g = this.g, base = this.bake(w), pad = 0.04 * Math.min(W, H), s = look ? Math.min(W - pad * 2, H - pad * 2) / (2 * look.r) : Math.min((W - pad * 2) / w.w, (H - pad * 2) / w.d);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.imageSmoothingEnabled = true;
    // Metres to pixels, north up.
    const ox = W / 2 - ((look?.x ?? 0) + w.w / 2) * s, oz = H / 2 - ((look?.z ?? 0) + w.d / 2) * s, px = (x: number) => ox + (x + w.w / 2) * s, pz = (z: number) => oz + (z + w.d / 2) * s;
    // What is shown: the field, cut down to a square round them while aiming.
    const field: [number, number, number, number] = look ? [W / 2 - look.r * s, H / 2 - look.r * s, 2 * look.r * s, 2 * look.r * s] : [ox, oz, w.w * s, w.d * s];
    g.save();
    if (chart) this.sheet(chart, field, pad, dpr);
    if (look) { g.beginPath(); g.rect(...field); g.clip(); g.fillStyle = '#0a1f1b'; g.fill(); }
    g.drawImage(base, ox, oz, w.w * s, w.d * s);
    if (f.flood) { g.globalAlpha = 0.72 + 0.28 * Math.sin(now / 260); g.drawImage(f.flood, ox, oz, w.w * s, w.d * s); g.globalAlpha = 1; }
    // Glyphs keep their size whatever the scale.
    const u = dpr * 1.5;
    // Names and what they are of are smaller on a small map that has many, though never too small to read.
    const k = f.names ? Math.max(0.55, Math.min(1, w.w * s / dpr / 660)) * u : u;
    const pins = [...f.pins].sort((a, b) => UNDER.indexOf(a.kind) - UNDER.indexOf(b.kind)), pin = (p: Pin) => {
      const x = px(p.x), y = pz(p.z);
      g.save();
      if (p.kind === 'hill') {
        // Never so small on a big field that it can't be found.
        const hw = Math.max(16 * u, (p.w ?? 6) * s), hd = Math.max(16 * u, (p.d ?? 6) * s);
        g.fillStyle = p.c; g.globalAlpha = 0.6; g.fillRect(x - hw / 2, y - hd / 2, hw, hd);
        g.globalAlpha = 1; g.lineWidth = 5 * u; g.strokeStyle = INK; g.strokeRect(x - hw / 2, y - hd / 2, hw, hd);
        g.lineWidth = 2.5 * u; g.strokeStyle = p.c; g.strokeRect(x - hw / 2, y - hd / 2, hw, hd);
      } else if (p.kind === 'stand') {
        g.translate(x, y); g.scale(u, u);
        g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2; g.strokeStyle = p.c; g.stroke();
      } else if (p.kind === 'spot') {
        g.translate(x, y); g.scale(k, k);
        g.beginPath(); g.moveTo(0, -7); g.lineTo(6, 0); g.lineTo(0, 7); g.lineTo(-6, 0); g.closePath(); g.fillStyle = p.c; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
        if (p.name) { g.font = '800 9px ' + face; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = round; g.strokeText(p.name, 0, 9); g.fillStyle = words; g.fillText(p.name, 0, 9); }
      } else if (p.kind === 'cross') {
        g.translate(x, y); g.scale(u, u); g.lineCap = 'round';
        g.beginPath(); g.moveTo(-7, -7); g.lineTo(7, 7); g.moveTo(7, -7); g.lineTo(-7, 7); g.lineWidth = 8; g.strokeStyle = '#fff6e0'; g.stroke(); g.lineWidth = 4.5; g.strokeStyle = p.c; g.stroke();
      } else if (p.kind === 'crate') {
        // A box under a little parachute.
        g.translate(x, y); g.scale(u * 1.2, u * 1.2); g.lineJoin = 'round';
        g.beginPath(); g.moveTo(-8, -5); g.lineTo(-4, 3); g.moveTo(8, -5); g.lineTo(4, 3); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
        g.beginPath(); g.arc(0, -5, 9, Math.PI, 0); g.closePath(); g.lineWidth = 4; g.stroke(); g.fillStyle = '#fff6e0'; g.fill();
        g.beginPath(); g.rect(-5, 2, 10, 9); g.stroke(); g.fillStyle = p.c; g.fill();
      } else {
        g.translate(x, y); g.scale(u * 1.3, u * 1.3); flagGlyph(g, 0, 0, p.c);
      }
      g.restore();
    };
    for (const p of pins) if (p.path) {
      const wide = (p.wide ?? 3) * k / s, dash = p.dash?.map(n => n * k / s) ?? [];
      g.save(); g.setTransform(s, 0, 0, s, px(0), pz(0)); g.lineWidth = wide + 2.4 * k / s; g.strokeStyle = INK; g.stroke(p.path); g.setLineDash(dash); g.lineWidth = wide; g.strokeStyle = p.c; g.stroke(p.path); g.restore();
    }
    if (f.ring) {
      // Shade all that is outside it, and draw its edge.
      const r = f.ring, x = px(r.x), y = pz(r.z), rr = Math.max(0, r.r * s);
      g.save();
      g.beginPath(); g.rect(ox, oz, w.w * s, w.d * s); g.clip();
      g.beginPath(); g.rect(ox, oz, w.w * s, w.d * s); g.arc(x, y, rr, 0, Math.PI * 2, true);
      g.fillStyle = chart ? 'rgba(255, 190, 205, 0.34)' : 'rgba(255, 61, 127, 0.3)'; g.fill('evenodd');
      if (chart) { g.fillStyle = this.hatch(dpr); g.fill('evenodd'); }
      g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2);
      g.lineWidth = 4 * u; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2 * u; g.strokeStyle = '#ff3d7f'; g.stroke();
      g.restore();
    }
    if (f.next) {
      // Never so small that it can't be found.
      const x = px(f.next.x), y = pz(f.next.z), rr = Math.max(5 * u, f.next.r * s);
      g.save();
      g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2);
      g.lineWidth = 5 * u; g.strokeStyle = INK; g.stroke(); g.setLineDash([9 * u, 6 * u]); g.lineWidth = 2.5 * u; g.strokeStyle = PALE; g.stroke();
      g.restore();
    }
    if (f.names) {
      const big = Math.round(12 * k), small = Math.round(9 * k), put = this.lay(f.names, pins, big, small, k, ox, oz, w.w * s, w.d * s, px, pz);
      g.save(); g.font = `800 ${big}px ${face}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 4 * k; g.strokeStyle = round; g.fillStyle = chart ? words : '#fff6e0';
      f.names.forEach((n, i) => { g.strokeText(n.name, put[i].x, put[i].y); g.fillText(n.name, put[i].x, put[i].y); });
      g.font = `800 ${small}px ${face}`; g.lineWidth = 3 * k; g.fillStyle = chart ? chart.note : '#ffcf3f';
      f.names.forEach((n, i) => { if (n.note && put[i].note) { g.strokeText(n.note, put[i].x, put[i].y + 12 * k); g.fillText(n.note, put[i].x, put[i].y + 12 * k); } });
      g.restore();
    }
    for (const p of pins) if (p.kind !== 'flag' && p.kind !== 'line') pin(p);
    // You on top of everyone else.
    for (const d of [...f.dots].sort((a, b) => +(a.kind === 'me') - +(b.kind === 'me'))) {
      g.save(); g.translate(px(d.x), pz(d.z)); g.scale(u, u); g.globalAlpha = d.a ?? 1;
      if (d.kind === 'me') {
        // An arrow the way you look.
        g.rotate(-d.yaw);
        g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 6); g.lineTo(0, 3); g.lineTo(-6.5, 6); g.closePath();
        if (chart) { g.scale(1.25, 1.25); g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = PALE; g.stroke(); }
        g.fillStyle = chart?.sun ?? '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      } else {
        g.beginPath(); g.moveTo(0, 0); g.lineTo(-Math.sin(d.yaw) * 9, -Math.cos(d.yaw) * 9); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
        if (chart && d.kind === 'foe') { g.beginPath(); g.arc(0, 0, 7.6, 0, Math.PI * 2); g.fillStyle = INK; g.fill(); }
        g.beginPath(); g.arc(0, 0, 5, 0, Math.PI * 2); g.fillStyle = d.c; g.fill();
        g.lineWidth = d.kind === 'foe' ? 2.5 : 1.5; g.strokeStyle = d.kind === 'foe' ? PALE : INK; g.stroke();
        if (d.name) {
          g.font = '700 9px ' + face; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round';
          g.lineWidth = 3; g.strokeStyle = round; g.strokeText(d.name, 0, 7); g.fillStyle = words; g.fillText(d.name, 0, 7);
        }
      }
      g.restore();
    }
    for (const p of pins) if (p.kind === 'flag') pin(p);
    g.restore();
    if (f.aim) this.aim(f.aim, px, pz, s, u, W, H, field);
  }
  /** The paper the map is printed on, a little larger than it, with the sheet under it showing as a hard shadow. */
  private sheet({ paper, ink }: Chart, [x, y, w, h]: readonly number[], pad: number, dpr: number) {
    const g = this.g, m = Math.min(pad * 0.7, 18 * dpr), r = 14 * dpr;
    g.beginPath(); g.roundRect(x - m, y - m + 4 * dpr, w + 2 * m, h + 2 * m, r); g.fillStyle = ink; g.fill();
    g.beginPath(); g.roundRect(x - m, y - m, w + 2 * m, h + 2 * m, r); g.fillStyle = paper; g.fill();
    g.beginPath(); g.roundRect(x, y, w, h, Math.max(2, r - m)); g.clip();
  }
  private lines: CanvasPattern | null = null;
  /** Slanting lines, over what is outside the ring. */
  private hatch(dpr: number): CanvasPattern {
    if (this.lines) return this.lines;
    const c = document.createElement('canvas'), n = c.width = c.height = Math.round(12 * dpr), g = c.getContext('2d')!;
    g.strokeStyle = 'rgba(214, 31, 98, 0.42)'; g.lineWidth = n * 0.11;
    g.beginPath(); for (const o of [-n, 0, n]) { g.moveTo(o - 1, n + 1); g.lineTo(o + n + 1, -1); } g.stroke();
    return this.lines = this.g.createPattern(c, 'repeat')!;
  }
  /** How far the RPG reaches, and the spot it would come down on with its blast, red where it can't reach, kept to the field. Then how to work it, under the field. */
  private aim(a: Aim, px: (x: number) => number, pz: (z: number) => number, s: number, u: number, W: number, H: number, field: [number, number, number, number]) {
    const INK = this.chart?.ink ?? DARK, face = this.chart?.font ?? 'sans-serif', g = this.g, x = px(a.x), y = pz(a.z), c = !a.ok ? '#ff4a34' : a.ready ? '#ffcf3f' : '#f4ecd6';
    g.save();
    g.beginPath(); g.rect(...field); g.clip();
    g.beginPath(); g.arc(px(a.from.x), pz(a.from.z), a.reach * s, 0, Math.PI * 2);
    g.setLineDash([8 * u, 6 * u]); g.lineWidth = 2 * u; g.strokeStyle = '#f4ecd6aa'; g.stroke(); g.setLineDash([]);
    g.beginPath(); g.moveTo(px(a.from.x), pz(a.from.z)); g.lineTo(x, y); g.lineWidth = 1.5 * u; g.strokeStyle = c + '88'; g.stroke();
    g.beginPath(); g.arc(x, y, Math.max(6 * u, a.blast * s), 0, Math.PI * 2);
    g.fillStyle = c + '33'; g.fill(); g.lineWidth = 4 * u; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2 * u; g.strokeStyle = c; g.stroke();
    g.translate(x, y); g.scale(u, u);
    for (const r of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { g.save(); g.rotate(r); g.fillStyle = INK; g.fillRect(-2, 3, 4, 10); g.fillStyle = c; g.fillRect(-1, 4, 2, 8); g.restore(); }
    g.restore();
    g.save();
    g.font = `700 ${Math.round(13 * u)}px ${face}`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.lineJoin = 'round';
    const text = !a.ok ? `Out of range: ${a.reach} m at most` : a.ready ? a.say : 'Reloading…';
    if (this.chart) { g.textBaseline = 'middle'; const y = field[1] + field[3], w = g.measureText(text).width / 2 + 12 * u; g.beginPath(); g.roundRect(W / 2 - w, y - 30 * u, 2 * w, 24 * u, 7 * u); g.fillStyle = INK; g.fill(); g.fillStyle = this.chart.paper; g.fillText(text, W / 2, y - 17.5 * u); }
    else { g.lineWidth = 4 * u; g.strokeStyle = INK; g.strokeText(text, W / 2, H - 4 * u); g.fillStyle = '#fff'; g.fillText(text, W / 2, H - 4 * u); }
    g.restore();
  }

}
