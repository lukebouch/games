// Words and health bars over places in the world.
import type { Spot } from './level.ts';
import type { World } from './scene.ts';
import { clamp } from '../../kit/math.ts';
import { el, show } from '../../kit/ui/dom.ts';

/** Seconds a word drifts up for, and how fast. */
const DRIFT = 1.3;
const RISE = 1.2;

/** Words drifting up from (x, z) on the floor, `y` metres up by now. */
type Float = { el: HTMLElement; x: number; y: number; z: number; t: number };
/** `up` is how high it starts, in metres. */
type Style = { color: string; big?: boolean; up?: number };

export class Labels {
  private layer: HTMLElement;
  private world: World;
  private floats: Float[] = [];
  constructor(layer: HTMLElement, world: World) {
    this.layer = layer;
    this.world = world;
  }

  add(label: HTMLElement) {
    this.layer.append(label);
    return label;
  }
  /** Puts a label over a spot in the world, `up` metres off the floor. Says whether it can be seen. */
  place(label: HTMLElement, at: Spot, up: number, visible: boolean) {
    const p = visible ? this.world.screen(at.x, up, at.y) : null;
    show(label, !!p);
    if (!p) return false;
    label.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
    return true;
  }

  float(words: string, at: Spot, { color, big = false, up = 2.3 }: Style) {
    const f = this.add(el('div', big ? 'ld-float big' : 'ld-float', words));
    f.style.color = color;
    this.floats.push({ el: f, x: at.x, y: up, z: at.y, t: 0 });
  }
  drift(dt: number) {
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.t += dt;
      f.y += dt * RISE;
      const p = this.world.screen(f.x, f.y, f.z);
      if (f.t > DRIFT || !p) {
        f.el.remove();
        this.floats.splice(i, 1);
        continue;
      }
      f.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
      f.el.style.opacity = String(Math.min(1, (DRIFT - f.t) * 3));
    }
  }
}

/** Fills a health bar `hp` of the way, 0 to 1. */
export function fillBar(fill: HTMLElement, hp: number) {
  fill.style.width = `${Math.round(clamp(hp, 0, 1) * 100)}%`;
  fill.classList.toggle('low', hp < 0.35);
}
