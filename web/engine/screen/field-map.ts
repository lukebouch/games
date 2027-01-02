// The whole field from above, over a darkened game: whoever is known to be where, and whatever a game marks on it.
import { drawWorld, INK } from '../from-above.ts';
import type { World } from '../world.ts';
import type { Box as Label } from '../labels.ts';
import { dotNames } from './dot-names.ts';

/** Someone to put on the map. `yaw` 0 looks north, up the map. */
export type Dot = {
  x: number;
  z: number;
  yaw: number;
  c: string;
  kind: 'me' | 'mate' | 'foe';
  name?: string;
  /** 0 to 1, as a sighting fades. */ a?: number;
};
/**
 * Where a shot fired from the map would come down, `from` where they stand, `reach` metres at most: `ok` if it reaches,
 * and `ready` if it can fire now. `say` is how to work it.
 */
export type Aim = {
  x: number;
  z: number;
  from: { x: number; z: number };
  reach: number;
  blast: number;
  ok: boolean;
  ready: boolean;
  say: string;
};
export type Circle = { x: number; z: number; r: number };
/** As much of the field as is shown in a small map that fills its corner: `r` metres each way from a place. */
export type Near = Circle;

type Box = [x: number, y: number, w: number, h: number];
/** How the field lies on the canvas, north up. */
export type Plan = {
  g: CanvasRenderingContext2D;
  /** Pixels to a metre, and to one of the sizes that glyphs are given in, which stay as big whatever the scale. */
  s: number;
  u: number;
  /** Pixels of the canvas to one of the page. */
  dpr: number;
  /** All of the field, and as much of it as is shown. */
  all: Box;
  shown: Box;
  /** Where earlier layers have written, in canvas pixels, so player names can go around them. */
  labels?: readonly Label[];
  x(metres: number): number;
  y(metres: number): number;
};

/** Pixels to a metre of the field drawn once, at most, and across all of it. */
const BASE_SCALE = 8;
const BASE_SIZE = 2400;
/** Milliseconds between drawings, and while aiming. */
const EVERY = 45;
const EVERY_AIMING = 16;
/** Clear space round the field, as a share of the canvas. */
const MARGIN = 0.04;
/** How far is shown round them while aiming, as a share of how far they reach. */
const AIM_ROOM = 1.12;
const RING = '#ff3d7f';
const PALE = '#f4ecd6';

/** Each field as it was last drawn from above, for every map of it. */
const BASES = new WeakMap<World, HTMLCanvasElement>();

export abstract class FieldMap<Frame extends { dots: Dot[]; aim?: Aim; near?: Near }> {
  readonly root: HTMLDivElement;
  private canvas = document.createElement('canvas');
  protected g = this.canvas.getContext('2d')!;
  private lastDraw = 0;

  constructor(parent: HTMLElement, cls: string) {
    this.root = document.createElement('div');
    this.root.className = cls;
    this.root.ariaHidden = 'true';
    this.root.append(this.canvas);
    this.root.hidden = true;
    parent.append(this.root);
  }
  hide() {
    this.root.hidden = true;
    this.lastDraw = 0;
    this.root.classList.remove('aiming');
  }
  /** Marks everything on the field, which is drawn already. */
  protected abstract mark(plan: Plan, f: Frame, now: number): void;

  draw(w: World, f: Frame) {
    const wasHidden = this.root.hidden;
    this.root.hidden = false;
    this.root.classList.toggle('aiming', !!f.aim);
    const now = performance.now();
    if (!wasHidden && now - this.lastDraw < (f.aim ? EVERY_AIMING : EVERY)) return;
    this.lastDraw = now;
    const { canvas, g } = this;
    const dpr = Math.min(1.5, devicePixelRatio || 1);
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    const width = Math.round(canvas.clientWidth * dpr);
    const height = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const base = bake(w);
    const plan = planOf(g, w, width, height, dpr, f);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, width, height);
    g.imageSmoothingEnabled = true;
    g.save();
    if (f.aim || f.near) {
      g.beginPath();
      g.rect(...plan.shown);
      g.clip();
      g.fillStyle = '#0a1f1b';
      g.fill();
    }
    g.drawImage(base, ...plan.all);
    this.mark(plan, f, now);
    g.restore();
    if (f.aim) {
      drawAim(plan, f.aim);
      drawHelp(plan, f.aim, width, height);
    }
  }
}

/** The field drawn once, from above with every roof on. */
function bake(w: World) {
  const had = BASES.get(w);
  if (had) return had;
  const k = Math.min(BASE_SCALE, BASE_SIZE / Math.max(w.w, w.d));
  const c = document.createElement('canvas');
  c.width = Math.ceil(w.w * k);
  c.height = Math.ceil(w.d * k);
  const g = c.getContext('2d')!;
  g.setTransform(k, 0, 0, k, (w.w / 2) * k, (w.d / 2) * k);
  drawWorld(g, w, 999, -999, 1 / k);
  BASES.set(w, c);
  return c;
}

/** The whole field, or only what is near somebody, or while aiming what can be reached, around them. */
function planOf(
  g: CanvasRenderingContext2D,
  w: World,
  width: number,
  height: number,
  dpr: number,
  { aim, near }: { aim?: Aim; near?: Near },
): Plan {
  const pad = near ? 0 : MARGIN * Math.min(width, height);
  const mid = near ?? (aim && { ...aim.from, r: aim.reach * AIM_ROOM });
  const r = mid?.r ?? 0;
  // A square, slid back over the field near its edge, so that it is always full where the field allows.
  const keep = (v: number, half: number) => (half > r ? Math.max(-half + r, Math.min(half - r, v)) : 0);
  const midX = mid ? keep(mid.x, w.w / 2) : 0;
  const midZ = mid ? keep(mid.z, w.d / 2) : 0;
  const s = mid
    ? Math.min(width - pad * 2, height - pad * 2) / (2 * r)
    : Math.min((width - pad * 2) / w.w, (height - pad * 2) / w.d);
  const ox = width / 2 - (midX + w.w / 2) * s;
  const oy = height / 2 - (midZ + w.d / 2) * s;
  const all: Box = [ox, oy, w.w * s, w.d * s];
  return {
    g,
    s,
    u: dpr * (near ? 1.05 : 1.5),
    dpr,
    all,
    shown: mid ? [width / 2 - r * s, height / 2 - r * s, 2 * r * s, 2 * r * s] : all,
    x: metres => ox + (metres + w.w / 2) * s,
    y: metres => oy + (metres + w.d / 2) * s,
  };
}

/** Strokes the path in ink, then narrower in its own colour. */
export function outline(g: CanvasRenderingContext2D, c: string, inked: number, width: number) {
  g.lineWidth = inked;
  g.strokeStyle = INK;
  g.stroke();
  g.lineWidth = width;
  g.strokeStyle = c;
  g.stroke();
}
/** Words that can be read over anything. The font and how they are aligned are set already. */
export function inkedText(g: CanvasRenderingContext2D, text: string, x: number, y: number) {
  g.strokeText(text, x, y);
  g.fillText(text, x, y);
}

/** Shades all that is outside the ring, and draws its edge. */
export function drawRing({ g, s, u, all, x, y }: Plan, ring: Circle) {
  const cx = x(ring.x);
  const cy = y(ring.z);
  const r = Math.max(0, ring.r * s);
  g.save();
  g.beginPath();
  g.rect(...all);
  g.clip();
  g.beginPath();
  g.rect(...all);
  g.arc(cx, cy, r, 0, Math.PI * 2, true);
  g.fillStyle = 'rgba(255, 61, 127, 0.3)';
  g.fill('evenodd');
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  outline(g, RING, 4 * u, 2 * u);
  g.restore();
}

/** Everyone, with you on top of everyone else. */
export function drawDots({ g, u, x, y, shown, labels = [] }: Plan, dots: readonly Dot[]) {
  if (dots.some(d => d.name)) {
    const [left, top, w, h] = shown;
    const points = dots.map(d => ({ x: (x(d.x) - left) / u, y: (y(d.z) - top) / u, name: d.name }));
    g.save();
    g.translate(left, top);
    g.scale(u, u);
    g.font = '700 9px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.fillStyle = '#fff';
    const occupied = labels.map(p => ({ x: (p.x - left) / u, y: (p.y - top) / u, w: p.w / u, h: p.h / u }));
    const tags = dotNames(points, w / u, h / u, text => g.measureText(text).width, occupied);
    for (const tag of tags) inkedText(g, tag.text, tag.x, tag.y);
    g.restore();
  }
  for (const d of [...dots].sort((a, b) => +(a.kind === 'me') - +(b.kind === 'me'))) {
    g.save();
    g.translate(x(d.x), y(d.z));
    g.scale(u, u);
    g.globalAlpha = d.a ?? 1;
    if (d.kind === 'me') drawYou(g, d);
    else drawOther(g, d);
    g.restore();
  }
}
/** An arrow the way you look. */
function drawYou(g: CanvasRenderingContext2D, d: Dot) {
  g.rotate(-d.yaw);
  g.beginPath();
  g.moveTo(0, -9);
  g.lineTo(6.5, 6);
  g.lineTo(0, 3);
  g.lineTo(-6.5, 6);
  g.closePath();
  g.fillStyle = '#fff';
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = INK;
  g.stroke();
}
function drawOther(g: CanvasRenderingContext2D, d: Dot) {
  const foe = d.kind === 'foe';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(-Math.sin(d.yaw) * 9, -Math.cos(d.yaw) * 9);
  g.lineWidth = 2.5;
  g.strokeStyle = INK;
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 5, 0, Math.PI * 2);
  g.fillStyle = d.c;
  g.fill();
  g.lineWidth = foe ? 2.5 : 1.5;
  g.strokeStyle = foe ? '#fff' : INK;
  g.stroke();
}

/**
 * How far they reach, and the spot it would come down on with its blast, red where it can't reach, kept to the field.
 */
function drawAim({ g, s, u, shown, x, y }: Plan, a: Aim) {
  const cx = x(a.x);
  const cy = y(a.z);
  const c = aimColor(a);
  g.save();
  g.beginPath();
  g.rect(...shown);
  g.clip();
  g.beginPath();
  g.arc(x(a.from.x), y(a.from.z), a.reach * s, 0, Math.PI * 2);
  g.setLineDash([8 * u, 6 * u]);
  g.lineWidth = 2 * u;
  g.strokeStyle = PALE + 'aa';
  g.stroke();
  g.setLineDash([]);
  g.beginPath();
  g.moveTo(x(a.from.x), y(a.from.z));
  g.lineTo(cx, cy);
  g.lineWidth = 1.5 * u;
  g.strokeStyle = c + '88';
  g.stroke();
  g.beginPath();
  g.arc(cx, cy, Math.max(6 * u, a.blast * s), 0, Math.PI * 2);
  g.fillStyle = c + '33';
  g.fill();
  outline(g, c, 4 * u, 2 * u);
  g.translate(cx, cy);
  g.scale(u, u);
  for (const turned of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    g.save();
    g.rotate(turned);
    g.fillStyle = INK;
    g.fillRect(-2, 3, 4, 10);
    g.fillStyle = c;
    g.fillRect(-1, 4, 2, 8);
    g.restore();
  }
  g.restore();
}
function aimColor(a: Aim) {
  if (!a.ok) return '#ff4a34';
  return a.ready ? '#ffcf3f' : PALE;
}
/** How to work it, under the field. */
function drawHelp({ g, u }: Plan, a: Aim, width: number, height: number) {
  g.save();
  g.font = `700 ${Math.round(13 * u)}px sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  g.lineJoin = 'round';
  g.lineWidth = 4 * u;
  g.strokeStyle = INK;
  const text = aimWords(a);
  g.strokeText(text, width / 2, height - 4 * u);
  g.fillStyle = '#fff';
  g.fillText(text, width / 2, height - 4 * u);
  g.restore();
}
function aimWords(a: Aim) {
  if (!a.ok) return `Out of range: ${a.reach} m at most`;
  return a.ready ? a.say : 'Reloading…';
}
