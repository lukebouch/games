// What the field is drawn on, and what is put over it to touch.
import * as probe from '../../shared/client/probe.ts';
import { button, drawn, el } from '../../kit/ui/dom.ts';
import type { Zones } from './controls.ts';
import type { Play } from './play.ts';

export function newCanvas() {
  const canvas = document.createElement('canvas');
  canvas.tabIndex = -1;
  canvas.setAttribute('aria-label', 'The field');
  return canvas;
}

/** Holds the canvas, and knows how big it is without asking the page every frame. */
export class Box {
  private readonly root: HTMLElement;
  private w = 0;
  private h = 0;
  constructor(cls: string, canvas: HTMLElement, { stage, signal }: Pick<Play['ctx'], 'stage' | 'signal'>) {
    this.root = el('div', cls, canvas);
    stage.append(this.root);
    const watcher = new ResizeObserver(entries => {
      const size = entries[entries.length - 1]?.contentRect;
      if (!size) return;
      this.w = Math.round(size.width);
      this.h = Math.round(size.height);
    });
    watcher.observe(this.root);
    signal.addEventListener('abort', () => watcher.disconnect());
  }
  get width() {
    return this.w || this.root.clientWidth;
  }
  get height() {
    return this.h || this.root.clientHeight;
  }
}

const icon = (path: string) =>
  drawn(
    '',
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`,
  );
const fireIcon = () =>
  icon('<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1"/>');

/** A part of the screen to touch. It shows what it is for, unless it has another `face`. */
export function touchZone(cls: string, name: string, label: string, face: Node | string = label) {
  const e = el('div', `${cls} ${name}`, face);
  e.ariaLabel = label;
  return e;
}
/** Those that every game has. */
export const touchZones = (cls: string) =>
  ({
    look: touchZone(cls, 'look', 'Look around', ''),
    move: touchZone(cls, 'move', 'Move', ''),
    fire: touchZone(cls, 'fire', 'Fire', fireIcon()),
    shoot: touchZone(cls, 'shoot', 'Fire', fireIcon()),
    jump: touchZone(cls, 'jump', 'Jump'),
    duck: touchZone(cls, 'duck', 'Crouch'),
    zoom: touchZone(cls, 'zoom', 'Zoom'),
    reload: touchZone(cls, 'reload', 'Reload', icon('<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>')),
  }) satisfies Zones;
/** Changes what one is for. */
export function relabel(zone: HTMLElement, words: string, label = words) {
  if (zone.textContent === words) return;
  zone.textContent = words;
  zone.ariaLabel = label;
}

const GEAR =
  '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M3 5h18v3H3zm0 6h18v3H3zm0 6h18v3H3z"/></svg>';
export function gearButton(cls: string, act: () => void) {
  const b = button(cls, act, drawn('', GEAR));
  b.ariaLabel = 'Settings';
  return b;
}
export function cornerButton(cls: string, act: () => void, words: string, label: string) {
  const b = button(cls, act, words);
  b.ariaLabel = label;
  return b;
}

/** Tells the match's journal what this browser draws on and how it copes, and where. */
export function attachProbe({ ctx, field, eyes }: Pick<Play, 'ctx' | 'field' | 'eyes'>, playing: () => boolean) {
  const stop = probe.attach({
    gl: field.context,
    webgl: () => field.webgl,
    lighting: () => field.lighting,
    stats(out) {
      const s = field.stats();
      out[0] = s.calls;
      out[1] = s.triangles;
      out[2] = s.programs;
      out[3] = s.geometries;
      out[4] = s.textures;
    },
    at() {
      const { cam, feet } = eyes;
      const p = playing() ? feet : cam;
      return [p.x, p.y, p.z, cam.yaw, cam.pitch];
    },
  });
  ctx.signal.addEventListener('abort', stop);
}

/** On touch there is no Tab, so the scores at the top open the rest. */
export class Board {
  up = false;
  constructor(scores: HTMLElement, signal: AbortSignal) {
    scores.addEventListener('click', () => this.turn(), { signal });
  }
  turn() {
    this.up = !this.up;
  }
}
