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
  /** How far it has been moved out of the way, eased. */ dx: number;
  dy: number;
  /** Which way to turn for it, once it is behind. */ turn: number;
  used: boolean;
  on: boolean;
};
/**
 * `ring` is how much of a ring to draw, with `inside` in it. `rich` marks the count as a lot. `edge` keeps it on
 * screen, with an arrow, `away` has it only then, and `gives` lets it go where there is no room. `color` is whose it
 * is.
 */
export type Look = {
  cls: string;
  words: string;
  count?: string;
  rich?: boolean;
  ring?: number;
  inside?: string;
  edge?: boolean;
  away?: boolean;
  color?: string;
  gives?: boolean;
};

export function tagging(into: HTMLElement, cam: PerspectiveCamera) {
  const all = new Map<string, Tag>();
  const spot = new Vector3();
  let taken: Rect[] = [];
  let w = 0;
  let ht = 0;
  let notch = 0;
  let ease = 1;
  /** To a whole pixel of the screen, or the words blur. */
  const whole = (n: number) => {
    const k = devicePixelRatio || 1;
    return Math.round(n * k) / k;
  };
  function make(): Tag {
    const ring = el('i', 'hd-ring');
    const words = el('span');
    const count = el('b');
    const root = el('div', '', ring, words, count);
    into.append(root);
    return { root, ring, words, count, key: '', w: 0, h: 0, dx: 0, dy: 0, turn: 0, used: false, on: false };
  }
  function dress(t: Tag, o: Look, way: string) {
    const ring = o.ring === undefined ? '' : String(Math.round(o.ring * 40) / 40);
    const key = `${o.cls}|${o.words}|${o.count ?? ''}|${o.rich ? 1 : 0}|${ring}|${o.inside ?? ''}|${way}`;
    if (key === t.key) return;
    t.key = key;
    t.root.className = `hd-tag ${o.cls}${way}${t.on ? ' on' : ''}`;
    if (o.color) t.root.style.setProperty('--c', o.color);
    t.ring.hidden = !ring;
    t.ring.style.setProperty('--f', ring);
    text(t.ring, o.inside ?? '');
    t.words.hidden = !o.words;
    text(t.words, o.words);
    t.count.hidden = !o.count;
    t.count.className = o.rich ? 'rich' : '';
    text(t.count, o.count ?? '');
    t.w = t.root.offsetWidth;
    t.h = t.root.offsetHeight;
  }
  /** Whether there is nothing there, and it is on the screen. */
  const clear = (l: number, r: number, t: number, b: number) =>
    t >= 4 && b <= ht - 4 && !taken.some(o => l < o.r + 5 && r > o.l - 5 && t < o.b + 5 && b > o.t - 5);
  return {
    /** Before the others each frame. Tags put first have first pick of the room. */
    begin(room: Room, dt: number) {
      ({ w, ht, notch } = room);
      ease = 1 - Math.exp(-dt * 14);
      taken = [...room.panels];
      for (const t of all.values()) t.used = false;
    },
    /** Nothing goes over what is there, so far to each side and up and down, unless it fills the screen. */
    keep(x: number, y: number, z: number, wide: number, tall: number) {
      spot.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
      if (spot.z > -1) return;
      const k = ((ht / 2) * cam.projectionMatrix.elements[5]) / -spot.z;
      if (tall * k > ht * 0.36) return;
      spot.applyMatrix4(cam.projectionMatrix);
      const sx = ((spot.x + 1) * w) / 2;
      const sy = ((1 - spot.y) * ht) / 2;
      taken.push({ l: sx - wide * k, r: sx + wide * k, t: sy - tall * k, b: sy + tall * k });
    },
    /** Beside a place in the world. Says whether it is shown. */
    put(key: string, o: Look, x: number, y: number, z: number) {
      spot.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
      const behind = spot.z > -0.5;
      const cX = spot.x;
      const cY = spot.y;
      const back = spot.z;
      const long = spot.length();
      spot.applyMatrix4(cam.projectionMatrix);
      let sx = ((spot.x * (behind ? -1 : 1) + 1) * w) / 2;
      let sy = ((1 - spot.y * (behind ? -1 : 1)) * ht) / 2;
      const side = 40 + notch;
      const off = behind || sx < side || sx > w - side || sy < 40 || sy > ht - 20;
      if (off ? !o.edge : o.away) return false;
      let way = '';
      let t = all.get(key);
      let turn = 0;
      if (off) {
        const cx = w / 2;
        const cy = ht / 2;
        let dx = sx - cx;
        let dy = behind ? Math.abs(sy - cy) + 1 : sy - cy;
        // Somewhere to go to that is behind is to one side, the shorter way round, as an arrow down has people dive
        // into the ground. Right behind, it stays on the side it was.
        if (behind && !o.away) {
          turn = (Math.abs(cX) < long * 0.15 && t?.turn) || Math.sign(cX) || 1;
          dx = turn * Math.max(Math.abs(cX), back);
          dy = -cY * Math.max(0, 1 - (2 * back) / long);
        }
        const k = Math.min((cx - 30 - notch) / Math.max(1, Math.abs(dx)), (cy - 40) / Math.max(1, Math.abs(dy)));
        sx = cx + dx * k;
        sy = cy + dy * k;
        way = Math.abs(dx) / cx > Math.abs(dy) / cy ? (dx < 0 ? ' to-l' : ' to-r') : dy < 0 ? ' to-u' : ' to-d';
      }
      const fresh = !t || !t.on;
      if (!t) all.set(key, (t = make()));
      t.turn = turn;
      dress(t, o, way);
      // Held by the middle of its foot, and whole.
      const half = t.w / 2 + (way ? 14 : 4);
      const left = Math.min(w / 2, half + 8 + notch);
      const right = Math.max(w / 2, w - half - 8 - notch);
      const px = clamp(sx, left, right);
      const py = clamp(sy, t.h + 16, ht - 16);
      // One that gives stays put rather than climb over the rest, but isn't dropped as soon as it is in the way.
      const far = o.gives ? t.h * (fresh ? 0.6 : 1.5) : Infinity;
      // To the nearest room there is, sooner up or down than aside, but along the top and foot of the screen for what
      // is beyond them. What it costs to leave where it is keeps it from going back and forth.
      const along = way === ' to-u' || way === ' to-d';
      const aside = along ? 1 : 2;
      const rise = along ? 3 : 1;
      let nx = px;
      let ny = py;
      let best = Infinity;
      for (let i = 0; i < (o.gives ? 1 : 24) && ((i + 1) >> 1) * 40 * aside < best; i++) {
        const x = clamp(px + ((i + 1) >> 1) * (i % 2 ? -40 : 40), left, right);
        for (let j = -1; j < taken.length * 2; j++) {
          const y = j < 0 ? py : j % 2 ? taken[j >> 1].b + t.h + 6 : taken[j >> 1].t - 6;
          const by = Math.abs(y - py);
          const cost =
            Math.abs(x - px) * aside +
            by * rise +
            (fresh ? 0 : 0.3 * (Math.abs(x - sx - t.dx) + Math.abs(y - sy - t.dy)));
          if (by <= far && cost < best && clear(x - half, x + half, y - t.h, y)) {
            best = cost;
            nx = x;
            ny = y;
          }
        }
      }
      if (best === Infinity && o.gives) return false;
      t.used = true;
      // Steps aside smoothly, and starts where it belongs.
      const k = fresh ? 1 : ease;
      t.dx += (nx - sx - t.dx) * k;
      t.dy += (ny - sy - t.dy) * k;
      taken.push({ l: nx - half, r: nx + half, t: ny - t.h, b: ny });
      t.root.style.transform = `translate(${whole(clamp(sx + t.dx, left, right) - t.w / 2)}px,${whole(sy + t.dy - t.h)}px)`;
      if (!t.on) {
        t.on = true;
        t.root.classList.add('on');
      }
      return true;
    },
    /** After the last. `here` is whether what a tag was about still is. */
    end(here: (key: string) => boolean) {
      for (const [key, t] of all) {
        if (!t.used) {
          if (t.on) {
            t.on = false;
            t.root.classList.remove('on');
          }
          if (!here(key)) {
            t.root.remove();
            all.delete(key);
          }
        }
      }
    },
  };
}
