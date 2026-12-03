// The whole field from above, over a darkened game: you, your teammates by name, the flags and where they belong, the hill, the center and its forward spawns, and the helicopter.
import { drawWorld, flagGlyph, INK } from './from-above.ts';
import type { World } from './world.ts';

/** Someone to put on the map. `yaw` 0 looks north, up the map. */
export type Dot = { x: number; z: number; yaw: number; c: string; kind: 'me' | 'mate' | 'foe'; name?: string; /** 0 to 1, as a sighting fades. */ a?: number };
/** `stand` is where a side's flag belongs. */
export type Pin = { x: number; z: number; c: string; kind: 'flag' | 'stand' | 'hill' | 'heli' | 'center' | 'forward'; /** The hill's size. */ w?: number; d?: number; /** How far out the center reaches, in metres. */ r?: number };
/** Elimination's ring, as it is now. */
export type Frame = { dots: Dot[]; pins: Pin[]; ring?: { x: number; z: number; r: number } };

/** Pins drawn first lie under the rest. Flags go over everyone, so one being carried shows. */
const UNDER: Pin['kind'][] = ['center', 'hill', 'forward', 'stand', 'heli', 'flag'];

export class Minimap {
  readonly root: HTMLDivElement;
  private canvas = document.createElement('canvas');
  private g = this.canvas.getContext('2d')!;
  private base: HTMLCanvasElement | null = null; private baseOf: World | null = null;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'pb-map';
    this.root.ariaHidden = 'true';
    this.root.append(this.canvas);
    this.root.hidden = true;
    parent.append(this.root);
  }
  hide() { this.root.hidden = true; }

  /** The field drawn once, from above with every roof on. */
  private bake(w: World) {
    if (this.baseOf === w && this.base) return this.base;
    const k = Math.min(8, 2400 / Math.max(w.w, w.d)), c = this.base ?? document.createElement('canvas');
    c.width = Math.ceil(w.w * k); c.height = Math.ceil(w.d * k);
    const g = c.getContext('2d')!;
    g.setTransform(k, 0, 0, k, w.w / 2 * k, w.d / 2 * k);
    drawWorld(g, w, 999, -999, 1 / k);
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.base = c; this.baseOf = w;
    return c;
  }

  draw(w: World, f: Frame) {
    this.root.hidden = false;
    const cv = this.canvas, dpr = Math.min(2, devicePixelRatio || 1), cw = cv.clientWidth, ch = cv.clientHeight;
    if (!cw || !ch) return;
    const W = Math.round(cw * dpr), H = Math.round(ch * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = this.g, base = this.bake(w), pad = 0.04 * Math.min(W, H), s = Math.min((W - pad * 2) / w.w, (H - pad * 2) / w.d);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.imageSmoothingEnabled = true;
    // Metres to pixels, north up.
    const ox = W / 2 - w.w / 2 * s, oz = H / 2 - w.d / 2 * s, px = (x: number) => ox + (x + w.w / 2) * s, pz = (z: number) => oz + (z + w.d / 2) * s;
    g.drawImage(base, ox, oz, w.w * s, w.d * s);
    // Glyphs keep their size whatever the scale.
    const u = dpr * 1.5;
    const pins = [...f.pins].sort((a, b) => UNDER.indexOf(a.kind) - UNDER.indexOf(b.kind)), pin = (p: Pin) => {
      const x = px(p.x), y = pz(p.z);
      g.save();
      if (p.kind === 'hill') {
        // Never so small on a big field that it can't be found.
        const hw = Math.max(16 * u, (p.w ?? 6) * s), hd = Math.max(16 * u, (p.d ?? 6) * s);
        g.fillStyle = p.c; g.globalAlpha = 0.6; g.fillRect(x - hw / 2, y - hd / 2, hw, hd);
        g.globalAlpha = 1; g.lineWidth = 5 * u; g.strokeStyle = INK; g.strokeRect(x - hw / 2, y - hd / 2, hw, hd);
        g.lineWidth = 2.5 * u; g.strokeStyle = p.c; g.strokeRect(x - hw / 2, y - hd / 2, hw, hd);
      } else if (p.kind === 'center') {
        // The ground a side stands on to take it, in its holder's colour.
        g.beginPath(); g.arc(x, y, (p.r ?? 15) * s, 0, Math.PI * 2);
        g.fillStyle = p.c; g.globalAlpha = 0.18; g.fill(); g.globalAlpha = 1;
        g.setLineDash([6 * u, 4 * u]); g.lineWidth = 2 * u; g.strokeStyle = p.c; g.stroke();
      } else if (p.kind === 'forward') {
        g.translate(x, y); g.scale(u, u);
        g.beginPath(); g.moveTo(0, -6); g.lineTo(5.5, 4); g.lineTo(-5.5, 4); g.closePath(); g.fillStyle = p.c; g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke();
      } else if (p.kind === 'stand') {
        g.translate(x, y); g.scale(u, u);
        g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2; g.strokeStyle = p.c; g.stroke();
      } else if (p.kind === 'flag') {
        g.translate(x, y); g.scale(u * 1.3, u * 1.3); flagGlyph(g, 0, 0, p.c);
      } else {
        g.translate(x, y); g.scale(u, u);
        g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.fillStyle = p.c; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
        g.fillStyle = INK; g.font = '700 9px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', 0, 0.5);
      }
      g.restore();
    };
    if (f.ring) {
      // Shade all that is outside it, and draw its edge.
      const r = f.ring, x = px(r.x), y = pz(r.z), rr = Math.max(0, r.r * s);
      g.save();
      g.beginPath(); g.rect(ox, oz, w.w * s, w.d * s); g.clip();
      g.beginPath(); g.rect(ox, oz, w.w * s, w.d * s); g.arc(x, y, rr, 0, Math.PI * 2, true);
      g.fillStyle = 'rgba(255, 61, 127, 0.3)'; g.fill('evenodd');
      g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2);
      g.lineWidth = 4 * u; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2 * u; g.strokeStyle = '#ff3d7f'; g.stroke();
      g.restore();
    }
    for (const p of pins) if (p.kind !== 'flag') pin(p);
    // You on top of everyone else.
    for (const d of [...f.dots].sort((a, b) => +(a.kind === 'me') - +(b.kind === 'me'))) {
      g.save(); g.translate(px(d.x), pz(d.z)); g.scale(u, u); g.globalAlpha = d.a ?? 1;
      if (d.kind === 'me') {
        // An arrow the way you look.
        g.rotate(-d.yaw);
        g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 6); g.lineTo(0, 3); g.lineTo(-6.5, 6); g.closePath();
        g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      } else {
        g.beginPath(); g.moveTo(0, 0); g.lineTo(-Math.sin(d.yaw) * 9, -Math.cos(d.yaw) * 9); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
        g.beginPath(); g.arc(0, 0, 5, 0, Math.PI * 2); g.fillStyle = d.c; g.fill();
        g.lineWidth = d.kind === 'foe' ? 2.5 : 1.5; g.strokeStyle = d.kind === 'foe' ? '#fff' : INK; g.stroke();
        if (d.name) {
          g.font = '700 9px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round';
          g.lineWidth = 3; g.strokeStyle = INK; g.strokeText(d.name, 0, 7); g.fillStyle = '#fff'; g.fillText(d.name, 0, 7);
        }
      }
      g.restore();
    }
    for (const p of pins) if (p.kind === 'flag') pin(p);
  }
}
