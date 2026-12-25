// Words that stay beside things in the world: the hoop, the others, and whoever is after your line. None covers
// another, or the panels.
import { Vector3, type PerspectiveCamera } from 'three';
import { clamp } from '../../../kit/math.ts';
import { el, text } from '../../../kit/ui/dom.ts';

type Rect = { l: number; r: number; t: number; b: number };
/** How big the picture is, how far in from its sides to keep, and where the panels over it are. */
export type Room = { w: number; ht: number; notch: number; panels: Rect[] };
type Tag = {
  root: HTMLElement;
  ring: HTMLElement;
  words: HTMLElement;
  count: HTMLElement;
  key: string;
  w: number;
  h: number;
  /** How far it has been moved out of the way, eased. */
  dx: number;
  dy: number;
  /** Which way to turn for it, once it is behind. */
  turn: number;
  used: boolean;
  on: boolean;
};
export type Look = {
  cls: string;
  words: string;
  count?: string;
  /** Marks the count as a lot. */
  rich?: boolean;
  /** How much of a ring to draw, and what is in it. */
  ring?: number;
  inside?: string;
  /** Keeps it on screen, with an arrow, or has it only then. */
  edge?: boolean;
  away?: boolean;
  /** Whose it is. */
  color?: string;
  /** Lets it go where there is no room. */
  gives?: boolean;
};
/** How far below the top and above the foot of the screen a tag is pointed at, and how far from its sides. */
const TOP = 40;
const FOOT = 20;
const SIDE = 40;
/** How much room there is between two of them, and how far each step aside is, when looking for some. */
const GAP = 5;
const STEP = 40;
const STEPS = 24;
/** To a whole pixel of the screen, or the words blur. */
const whole = (n: number) => {
  const ratio = devicePixelRatio || 1;
  return Math.round(n * ratio) / ratio;
};

export class Tags {
  private into: HTMLElement;
  private cam: PerspectiveCamera;
  private all = new Map<string, Tag>();
  private taken: Rect[] = [];
  private w = 0;
  private ht = 0;
  private notch = 0;
  /** How much of the way a tag goes in this frame to where it should be. */
  private ease = 1;
  private spot = new Vector3();
  /** The place now being put, as the camera has it, and on the screen, with the arrow it gets if it is off that. */
  private seen = new Vector3();
  private at = { x: 0, y: 0, way: '', turn: 0 };
  /** Where there is room for it. */
  private free = { x: 0, y: 0 };
  constructor(into: HTMLElement, cam: PerspectiveCamera) {
    this.into = into;
    this.cam = cam;
  }
  /** Before the others each frame. Tags put first have first pick of the room. */
  begin(room: Room, dt: number) {
    this.w = room.w;
    this.ht = room.ht;
    this.notch = room.notch;
    this.ease = 1 - Math.exp(-dt * 14);
    this.taken = [...room.panels];
    for (const tag of this.all.values()) tag.used = false;
  }
  /** Nothing goes over what is there, so far to each side and up and down, unless it fills the screen. */
  keep(x: number, y: number, z: number, wide: number, tall: number) {
    const { spot, cam, w, ht } = this;
    spot.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
    if (spot.z > -1) return;
    const scale = ((ht / 2) * cam.projectionMatrix.elements[5]) / -spot.z;
    if (tall * scale > ht * 0.36) return;
    spot.applyMatrix4(cam.projectionMatrix);
    const sx = ((spot.x + 1) * w) / 2;
    const sy = ((1 - spot.y) * ht) / 2;
    this.taken.push({ l: sx - wide * scale, r: sx + wide * scale, t: sy - tall * scale, b: sy + tall * scale });
  }
  /** Beside a place in the world. Says whether it is shown. */
  put(key: string, look: Look, x: number, y: number, z: number) {
    const { at, free, taken, w } = this;
    let tag = this.all.get(key);
    if (!this.project(look, x, y, z, tag?.turn ?? 0)) return false;
    const fresh = !tag?.on;
    if (!tag) this.all.set(key, (tag = this.make()));
    tag.turn = at.turn;
    dress(tag, look, at.way);
    // Held by the middle of its foot, and whole.
    const half = tag.w / 2 + (at.way ? 14 : 4);
    const left = Math.min(w / 2, half + 8 + this.notch);
    const right = Math.max(w / 2, w - half - 8 - this.notch);
    if (!this.findRoom(tag, look.gives ? (fresh ? 0.6 : 1.5) : Infinity, half, left, right) && look.gives) return false;
    tag.used = true;
    // Steps aside smoothly, and starts where it belongs.
    const ease = fresh ? 1 : this.ease;
    tag.dx += (free.x - at.x - tag.dx) * ease;
    tag.dy += (free.y - at.y - tag.dy) * ease;
    taken.push({ l: free.x - half, r: free.x + half, t: free.y - tag.h, b: free.y });
    const px = whole(clamp(at.x + tag.dx, left, right) - tag.w / 2);
    tag.root.style.transform = `translate(${px}px,${whole(at.y + tag.dy - tag.h)}px)`;
    if (!tag.on) {
      tag.on = true;
      tag.root.classList.add('on');
    }
    return true;
  }
  /** After the last. `here` is whether what a tag was about still is. */
  end(here: (key: string) => boolean) {
    for (const [key, tag] of this.all) {
      if (tag.used) continue;
      if (tag.on) {
        tag.on = false;
        tag.root.classList.remove('on');
      }
      if (!here(key)) {
        tag.root.remove();
        this.all.delete(key);
      }
    }
  }
  private make(): Tag {
    const ring = el('i', 'hd-ring');
    const words = el('span');
    const count = el('b');
    const root = el('div', '', ring, words, count);
    this.into.append(root);
    return { root, ring, words, count, key: '', w: 0, h: 0, dx: 0, dy: 0, turn: 0, used: false, on: false };
  }
  /**
   * Where on the screen a place is, into `at`, or if it is off that, where on its edge. False if it isn't to be shown
   * there. `turned` is which way it had people turn before.
   */
  private project(look: Look, x: number, y: number, z: number, turned: number) {
    const { spot, seen, cam, at, w, ht, notch } = this;
    seen.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
    spot.copy(seen).applyMatrix4(cam.projectionMatrix);
    const behind = seen.z > -0.5;
    const flip = behind ? -1 : 1;
    at.x = ((spot.x * flip + 1) * w) / 2;
    at.y = ((1 - spot.y * flip) * ht) / 2;
    at.way = '';
    at.turn = 0;
    const side = SIDE + notch;
    const off = behind || at.x < side || at.x > w - side || at.y < TOP || at.y > ht - FOOT;
    if (!off) return !look.away;
    if (!look.edge) return false;
    this.toEdge(behind, !look.away, turned);
    return true;
  }
  /** Moves `at` in to the edge of the screen, with an arrow on to where it was. */
  private toEdge(behind: boolean, goTo: boolean, turned: number) {
    const { seen, at, w, ht, notch } = this;
    const cx = w / 2;
    const cy = ht / 2;
    let dx = at.x - cx;
    let dy = behind ? Math.abs(at.y - cy) + 1 : at.y - cy;
    // Somewhere to go to that is behind is to one side, the shorter way round, as an arrow down has people dive into the
    // ground. Right behind, it stays on the side it was.
    if (behind && goTo) {
      const far = seen.length();
      at.turn = (Math.abs(seen.x) < far * 0.15 && turned) || Math.sign(seen.x) || 1;
      dx = at.turn * Math.max(Math.abs(seen.x), seen.z);
      dy = -seen.y * Math.max(0, 1 - (2 * seen.z) / far);
    }
    const scale = Math.min((cx - 30 - notch) / Math.max(1, Math.abs(dx)), (cy - TOP) / Math.max(1, Math.abs(dy)));
    at.x = cx + dx * scale;
    at.y = cy + dy * scale;
    if (Math.abs(dx) / cx > Math.abs(dy) / cy) at.way = dx < 0 ? ' to-l' : ' to-r';
    else at.way = dy < 0 ? ' to-u' : ' to-d';
  }
  /**
   * The nearest room there is for a tag, into `free`: sooner up or down than aside, but along the top and foot of the
   * screen for what is beyond them. One that gives stays put rather than climb over the rest, no further than so many
   * times its height, `climbs`, but isn't dropped as soon as it is in the way. False if there is none.
   */
  private findRoom(tag: Tag, climbs: number, half: number, left: number, right: number) {
    const { at, free, taken, ht } = this;
    const x0 = clamp(at.x, left, right);
    const y0 = clamp(at.y, tag.h + 16, ht - 16);
    const gives = climbs < Infinity;
    const most = tag.h * climbs;
    const along = at.way === ' to-u' || at.way === ' to-d';
    const aside = along ? 1 : 2;
    const rise = along ? 3 : 1;
    let best = Infinity;
    free.x = x0;
    free.y = y0;
    // Out to either side by turns, and at each over and under everything there is.
    for (let i = 0; i < (gives ? 1 : STEPS); i++) {
      const out = ((i + 1) >> 1) * STEP;
      if (out * aside >= best) break;
      const x = clamp(x0 + (i % 2 ? -out : out), left, right);
      for (let j = -1; j < taken.length * 2; j++) {
        const y = j < 0 ? y0 : j % 2 ? taken[j >> 1].b + tag.h + 6 : taken[j >> 1].t - 6;
        const up = Math.abs(y - y0);
        // What it costs to leave where it is keeps it from going back and forth.
        const leaves = tag.on ? 0.3 * (Math.abs(x - at.x - tag.dx) + Math.abs(y - at.y - tag.dy)) : 0;
        const cost = Math.abs(x - x0) * aside + up * rise + leaves;
        if (up > most || cost >= best || !this.clear(x - half, x + half, y - tag.h, y)) continue;
        best = cost;
        free.x = x;
        free.y = y;
      }
    }
    return best < Infinity;
  }
  /** Whether there is nothing there, and it is on the screen. */
  private clear(l: number, r: number, t: number, b: number) {
    if (t < 4 || b > this.ht - 4) return false;
    return !this.taken.some(o => l < o.r + GAP && r > o.l - GAP && t < o.b + GAP && b > o.t - GAP);
  }
}
/** Has it say what it should. Nothing is touched, or measured, unless that has changed. */
function dress(tag: Tag, look: Look, way: string) {
  const ring = look.ring === undefined ? '' : String(Math.round(look.ring * 40) / 40);
  const { cls, words, count = '', rich, inside = '', color } = look;
  const key = `${cls}|${words}|${count}|${rich ? 1 : 0}|${ring}|${inside}|${way}`;
  if (key === tag.key) return;
  tag.key = key;
  tag.root.className = `hd-tag ${cls}${way}${tag.on ? ' on' : ''}`;
  if (color) tag.root.style.setProperty('--c', color);
  tag.ring.hidden = !ring;
  tag.ring.style.setProperty('--f', ring);
  text(tag.ring, inside);
  tag.words.hidden = !words;
  text(tag.words, words);
  tag.count.hidden = !count;
  tag.count.className = rich ? 'rich' : '';
  text(tag.count, count);
  tag.w = tag.root.offsetWidth;
  tag.h = tag.root.offsetHeight;
}
