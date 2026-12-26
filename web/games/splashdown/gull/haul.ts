// What gulls have gathered between them, and the way to the nearest fries, on the screen of whoever is one.
import type { Spot, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { BASKET, nearestFries } from './feast.ts';

/** How far above or below the beak fries have to be to be worth a word, in metres. */
const LEVEL = 3;

export class Haul {
  private readonly say: Stage['say'];
  private readonly bar = document.createElement('div');
  private readonly score = document.createElement('span');
  private readonly arrow = document.createElement('i');
  private readonly range = document.createElement('span');
  private total = 0;

  constructor({ hud, say }: Stage) {
    this.say = say;
    this.bar.className = 'sd-feast';
    this.bar.hidden = true;
    this.bar.append(this.score, this.arrow, this.range);
    hud.append(this.bar);
  }
  view({ phase, fries }: View, amGull: boolean) {
    this.bar.hidden = !amGull || phase !== 'play' || !fries?.length;
  }
  /** `ate` and `before` are your own helpings, now and when last told of, and `flock` is everyone's. */
  scores(ate: number, before: number | undefined, flock = ate) {
    const baskets = Math.floor(flock / BASKET);
    if (!this.bar.hidden && before !== undefined && flock > this.total) {
      if (baskets > Math.floor(this.total / BASKET)) this.say(`Basket ${baskets} full! Keep flying`, true);
      else if (ate === before) this.say('Another gull found fries!', false);
    }
    this.total = flock;
    writes(this.score, `Flock fries ${flock}/${(baskets + 1) * BASKET} · You ${ate}`);
  }
  /** Points from your own gull to the nearest helping. */
  frame(gull: Spot, yaw: number, fries: number[]) {
    if (this.bar.hidden) return;
    const { bearing, distance, height } = nearestFries(gull, yaw, fries);
    this.arrow.style.transform = `rotate(${bearing}rad)`;
    writes(this.range, `${distance} m${wayUp(height)}`);
  }
}

function wayUp(height: number): string {
  if (height > LEVEL) return ' · climb';
  return height < -LEVEL ? ' · dive' : '';
}
function writes(element: HTMLElement, words: string) {
  if (element.textContent !== words) element.textContent = words;
}
