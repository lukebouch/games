// Words that stay beside things in the world: the hoop, the others, and whoever is after your line. None covers another, or the panels.
import { Vector3, type PerspectiveCamera } from 'three';
import { clamp } from '../../kit/math.ts';
import { el, text } from '../../kit/ui/dom.ts';

export type Rect = { l: number; r: number; t: number; b: number };
type Tag = { root: HTMLElement; ring: HTMLElement; words: HTMLElement; count: HTMLElement; key: string; w: number; h: number; x: number; y: number; /** How far it has been moved out of the way, eased. */ dx: number; dy: number; used: boolean; on: boolean; at: Rect };
/** `ring` is how much of a ring to draw, with `inside` in it. `rich` marks the count as a lot. `edge` keeps it on screen, with an arrow, `away` has it only then, and `gives` lets it go where there is no room. `color` is whose it is. */
export type Look = { cls: string; words: string; count?: string; rich?: boolean; ring?: number; inside?: string; edge?: boolean; away?: boolean; color?: string; gives?: boolean };
const hits = (l: number, r: number, t: number, b: number, o: Rect, gap: number) => l < o.r + gap && r > o.l - gap && t < o.b + gap && b > o.t - gap;

export function tagging(into: HTMLElement, cam: PerspectiveCamera) {
  const all = new Map<string, Tag>(), taken: Rect[] = [], spot = new Vector3(), kept: Rect = { l: 0, r: 0, t: 0, b: 0 };
  let w = 0, ht = 0, notch = 0, ease = 1;
  function make(): Tag {
    const ring = el('i', 'hd-ring'), words = el('span'), count = el('b'), root = el('div', '', ring, words, count);
    into.append(root);
    return { root, ring, words, count, key: '', w: 0, h: 0, x: 0, y: 0, dx: 0, dy: 0, used: false, on: false, at: { l: 0, r: 0, t: 0, b: 0 } };
  }
  function dress(t: Tag, o: Look, way: string) {
    const ring = o.ring === undefined ? '' : String(Math.round(o.ring * 40) / 40), key = `${o.cls}|${o.words}|${o.count ?? ''}|${o.rich ? 1 : 0}|${ring}|${o.inside ?? ''}|${way}`;
    if (key === t.key) return;
    t.key = key;
    t.root.className = `hd-tag ${o.cls}${way}${t.on ? ' on' : ''}`;
    if (o.color) t.root.style.setProperty('--c', o.color);
    t.ring.hidden = !ring; t.ring.style.setProperty('--f', ring); text(t.ring, o.inside ?? '');
    t.words.hidden = !o.words; text(t.words, o.words);
    t.count.hidden = !o.count; t.count.className = o.rich ? 'rich' : ''; text(t.count, o.count ?? '');
    t.w = t.root.offsetWidth; t.h = t.root.offsetHeight;
  }
  return {
    /** Before the others each frame. Tags put first have first pick of the room. */
    begin(width: number, height: number, inset: number, dt: number, panels: readonly Rect[]) {
      w = width; ht = height; notch = inset; ease = 1 - Math.exp(-dt * 14);
      taken.length = 0; for (const p of panels) taken.push(p);
      for (const t of all.values()) t.used = false;
    },
    /** Nothing goes over what is there, so far to each side and up and down: the plane that is flown. */
    keep(x: number, y: number, z: number, wide: number, tall: number) {
      spot.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
      if (spot.z > -1) return;
      const k = ht / 2 * cam.projectionMatrix.elements[5] / -spot.z;
      spot.applyMatrix4(cam.projectionMatrix);
      const sx = (spot.x + 1) * w / 2, sy = (1 - spot.y) * ht / 2;
      kept.l = sx - wide * k; kept.r = sx + wide * k; kept.t = sy - tall * k; kept.b = sy + tall * k;
      taken.push(kept);
    },
    /** Beside a place in the world. Says whether it is shown. */
    put(key: string, o: Look, x: number, y: number, z: number) {
      spot.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
      const behind = spot.z > -0.5;
      spot.applyMatrix4(cam.projectionMatrix);
      let sx = (spot.x * (behind ? -1 : 1) + 1) * w / 2, sy = (1 - spot.y * (behind ? -1 : 1)) * ht / 2;
      const side = 40 + notch, off = behind || sx < side || sx > w - side || sy < 40 || sy > ht - 20;
      if (off ? !o.edge : o.away) return false;
      let way = '';
      if (off) {
        const cx = w / 2, cy = ht / 2, dx = sx - cx, dy = behind ? Math.abs(sy - cy) + 1 : sy - cy, k = Math.min((cx - 30 - notch) / Math.max(1, Math.abs(dx)), (cy - 40) / Math.max(1, Math.abs(dy)));
        sx = cx + dx * k; sy = cy + dy * k;
        way = Math.abs(dx) / cx > Math.abs(dy) / cy ? (dx < 0 ? ' to-l' : ' to-r') : dy < 0 ? ' to-u' : ' to-d';
      }
      let t = all.get(key);
      const fresh = !t || !t.on;
      if (!t) all.set(key, t = make());
      dress(t, o, way);
      // Held by the middle of its foot, and whole.
      const half = t.w / 2 + (way ? 14 : 4), px = clamp(sx, Math.min(w / 2, half + 8 + notch), Math.max(w / 2, w - half - 8 - notch)), py = clamp(sy, t.h + 16, ht - 16);
      let nx = px, ny = py, room = false;
      // Up or down to the nearest room there is. Where there is none, further in.
      for (let i = 0; i < (o.gives ? 1 : 12) && !room; i++) {
        nx = px + Math.sign(w / 2 - px) * Math.min(i * 40, Math.abs(w / 2 - px));
        let best = Infinity;
        const free = (y: number) => { if (y - t.h < 4 || y > ht - 4 || Math.abs(y - py) >= best) return; for (const p of taken) if (hits(nx - half, nx + half, y - t.h, y, p, 5)) return; best = Math.abs(y - py); ny = y; room = true; };
        free(py);
        if (!room) for (const p of taken) { if (o.gives && Math.abs(p.t - py) > t.h * 2) continue; free(p.t - 6); free(p.b + t.h + 6); }
      }
      if (o.gives && (!room || Math.abs(ny - py) > t.h * 2.2)) return false;
      t.used = true;
      // Steps aside smoothly, and starts where it belongs.
      const k = fresh ? 1 : ease;
      t.dx += (nx - sx - t.dx) * k; t.dy += (ny - sy - t.dy) * k; t.x = sx + t.dx; t.y = sy + t.dy;
      const a = t.at; a.l = nx - half; a.r = nx + half; a.t = ny - t.h; a.b = ny; taken.push(a);
      t.root.style.transform = `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px) translate(-50%,-100%)`;
      if (!t.on) { t.on = true; t.root.classList.add('on'); }
      return true;
    },
    /** After the last. `here` is whether what a tag was about still is. */
    end(here: (key: string) => boolean) {
      for (const [key, t] of all) if (!t.used) { if (t.on) { t.on = false; t.root.classList.remove('on'); } if (!here(key)) { t.root.remove(); all.delete(key); } }
    },
  };
}
