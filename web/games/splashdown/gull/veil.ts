// Poop on your own screen, when somebody has got you on the head.
import { DARK, LUNCH, POOP, SHADE } from './models.ts';

/** Seconds that it is there. */
const SMEARED = 4.5;
/** Each drip: where it is, how wide, and how far down it has got. */
const DRIPS = [
  [4, 5, 9],
  [10, 4, 16],
  [15, 7, 11],
  [23, 4, 7],
  [31, 3, 5],
  [56, 4, 5],
  [64, 6, 9],
  [71, 5, 18],
  [77, 8, 12],
  [86, 4, 8],
];

export class Veil {
  private readonly element: HTMLElement;
  private left = 0;

  /** Lies under everything in `hud` that there is to read. */
  constructor(hud: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'sd-poop';
    this.element.ariaHidden = 'true';
    this.element.hidden = true;
    this.element.innerHTML = smear();
    hud.prepend(this.element);
  }
  smears() {
    const { element } = this;
    this.left = SMEARED;
    // Starts it running down again from the top, if it was on its way already.
    element.hidden = true;
    void element.offsetWidth;
    element.hidden = false;
  }
  washes() {
    this.left = 0;
  }
  frame(dt: number) {
    if (!this.element.hidden && (this.left -= dt) <= 0) this.element.hidden = true;
  }
}

const block = (x: number, y: number, w: number, h: number, colour: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${colour}"/>`;
/** In from the top, in square drips, with the middle left clear to see by. */
function smear(): string {
  const drips = DRIPS.flatMap(([x, w, h]) => [
    block(x, 0, w, h, POOP),
    block(x - 1, h - 2, w + 2, 3, POOP),
    block(x, h, w, 1, SHADE),
  ]);
  const splats = [
    block(2, 0, 34, 4, POOP),
    block(54, 0, 38, 4, POOP),
    block(13, 3, 7, 4, LUNCH),
    block(15, 4, 3, 2, DARK),
    block(74, 4, 8, 4, LUNCH),
    block(77, 5, 3, 2, DARK),
  ];
  const all = [...drips, ...splats].join('');
  return `<svg viewBox="0 0 100 24" preserveAspectRatio="none" shape-rendering="crispEdges">${all}</svg>`;
}
