// What it is like from the inside to have something at work in you: the edges of your sight, and the dark made light.
// It lies over the picture and under everything that is written on it.
import { still } from '../../../kit/canvas/motion.ts';
import { ease } from '../../../kit/canvas/smooth.ts';
import type { World } from '../../../engine/world.ts';
import type { View } from '../protocol.ts';
import type { Eater } from './eater.ts';
import { GLOW } from './plants.ts';
import type { Scene } from './scene.ts';

export class Sight {
  private readonly scene: Scene;
  private readonly air = document.createElement('div');
  private readonly eyes = document.createElement('div');
  /** How much of the edges shows, and how many times as bright the picture is. */
  private shown = 0;
  private bright = 1;
  private readonly glare = new Float32Array(4);
  constructor(scene: Scene) {
    this.scene = scene;
    const { air, eyes } = this;
    air.className = 'forage-air';
    eyes.className = 'forage-eyes';
    air.ariaHidden = eyes.ariaHidden = 'true';
    eyes.append(document.createElement('i'), document.createElement('i'));
    scene.stage.hud.prepend(air, eyes);
  }
  /** `q` is you, as drawn, if something is at work in you. */
  frame(dt: number, v: View, q: Eater | undefined) {
    const { eyes } = this;
    const { stage } = this.scene;
    const ate = stage.me()?.ate;
    const mine = ate ? q : undefined;
    const first = this.scene.inside();
    const on = mine && v.phase === 'play' ? Math.min(1, mine.on) : 0;
    if (on > 0 && ate) eyes.dataset.k = String(ate.k);
    this.show(on);
    eyes.classList.toggle('out', !first);
    if (mine) eyes.classList.toggle('jolt', mine.jolt > 0.5 && !still());
    this.brighten(on > 0 && ate?.k === GLOW ? this.wanted(on) : 1, dt);
  }
  private show(on: number) {
    const ends = on !== this.shown && (!on || on === 1);
    if (Math.abs(on - this.shown) <= 0.01 && !ends) return;
    this.shown = on;
    this.eyes.style.opacity = String(Math.round(on * 100) / 100);
    this.eyes.style.visibility = on ? 'visible' : 'hidden';
  }
  /** The darker it is where they are, the more there is to be made of it. */
  private wanted(on: number) {
    const { stage } = this.scene;
    const eye = stage.field.cam.position;
    stage.field.light(eye.x, eye.y, eye.z, this.glare);
    const l = this.glare[3] * daylight(stage.world()) + this.glare[1] * 0.6;
    return 1.05 + 2.3 * on * Math.max(0, 1 - l) ** 1.4;
  }
  private brighten(to: number, dt: number) {
    const k = this.bright + (to - this.bright) * ease(4, dt);
    if (Math.abs(k - this.bright) <= 0.004 && (to !== 1 || this.bright === 1)) return;
    this.bright = Math.abs(k - to) < 0.01 ? to : k;
    const lighter = this.bright > 1.01;
    this.air.style.backdropFilter = lighter ? `brightness(${this.bright.toFixed(2)}) saturate(.85)` : '';
    this.air.style.visibility = lighter ? 'visible' : 'hidden';
  }
}

/** How light the sky is, 0 to 1. */
function daylight(w: World | null) {
  const h = w?.heavens;
  if (!h) return 1;
  return h.moon ? 0.35 : Math.min(1, (h.light[0] + h.light[1] / 2) / 3.8);
}
