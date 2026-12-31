// What you draw with: the tool, colour and size chosen, and the buttons that choose them.
import { PALETTE, WIDTHS, type Own } from './rules.ts';
import { button, el, show } from '../../kit/ui/dom.ts';

export type Tool = 'brush' | 'eraser' | 'fill';
const TOOLS: Record<Tool, [face: string, title: string]> = {
  brush: ['✏️', 'Brush (B)'],
  eraser: ['🧽', 'Eraser (E)'],
  fill: ['🪣', 'Fill bucket (G)'],
};
const KEYS: Record<string, Tool> = { b: 'brush', e: 'eraser', g: 'fill', f: 'fill' };
const WHITE = 0;
const BLACK = 11;
/** How big a dot stands for a size, against how wide it draws, and the smallest there is, in pixels. */
const DOT = 0.72;
const PREVIEW_DOT = 0.65;
const SMALLEST = 6;

/** What the buttons do to the drawing itself. */
export type Acts = { undo(): void; redo(): void; clear(): void };

export class Brush {
  width = 1;
  private tool: Tool = 'brush';
  private chosen = BLACK;
  private readonly canvas: HTMLElement;
  private readonly mayDraw: () => boolean;
  private readonly dot = el('span', 'dd-preview-dot');
  private readonly preview = el('div', 'dd-preview', this.dot);
  private readonly swatches = PALETTE.map((hex, i) => {
    const b = button('dd-swatch', () => this.choose({ colour: i }));
    b.title = hex;
    b.ariaLabel = `Color ${i + 1}`;
    b.style.background = hex;
    return b;
  });
  private readonly sizes = WIDTHS.map((w, i) => {
    const dot = el('span', 'dd-size-dot');
    resize(dot, w * DOT);
    const b = button('dd-tool-btn dd-size-btn', () => this.choose({ width: i }), dot);
    b.title = `Size ${i + 1} (${i + 1})`;
    b.ariaLabel = `Brush size ${i + 1}`;
    return b;
  });
  private readonly tools = (Object.keys(TOOLS) as Tool[]).map(tool => {
    const [face, title] = TOOLS[tool];
    return { tool, b: toolButton(face, title, () => this.choose({ tool })) };
  });
  private readonly undo: HTMLButtonElement;
  private readonly redo: HTMLButtonElement;
  private readonly clear: HTMLButtonElement;
  readonly root: HTMLElement;

  constructor(canvas: HTMLElement, mayDraw: () => boolean, acts: Acts) {
    this.canvas = canvas;
    this.mayDraw = mayDraw;
    this.preview.title = 'Active color & size';
    this.undo = toolButton('↩️', 'Undo (Z)', acts.undo);
    this.redo = toolButton('↪️', 'Redo (Y)', acts.redo);
    this.clear = toolButton('🗑️', 'Clear canvas (C)', acts.clear, 'dd-tool-btn dd-danger');
    this.root = el(
      'div',
      'dd-tools',
      this.preview,
      el('div', 'dd-palette', ...this.swatches),
      el('div', 'dd-sizes', ...this.sizes),
      el('div', 'dd-actions', ...this.tools.map(t => t.b), this.undo, this.redo, this.clear),
    );
    this.root.hidden = true;
    this.show();
  }
  edits(history: Own['history'], ink: boolean) {
    show(this.redo, !!history);
    enable(this.undo, history?.undo ?? ink);
    enable(this.redo, !!history?.redo);
    enable(this.clear, ink);
  }
  get fills() {
    return this.tool === 'fill';
  }
  /** What it draws in now, in PALETTE. */
  get colour() {
    return this.tool === 'eraser' ? WHITE : this.chosen;
  }
  private choose({ tool, colour, width }: { tool?: Tool; colour?: number; width?: number }) {
    if (colour !== undefined) {
      this.chosen = colour;
      if (this.tool === 'eraser') this.tool = 'brush';
    }
    this.tool = tool ?? this.tool;
    this.width = width ?? this.width;
    this.show();
  }
  key(k: string) {
    if (k in KEYS) this.choose({ tool: KEYS[k] });
    else if (/^[1-4]$/.test(k)) this.choose({ width: +k - 1 });
  }

  /** Shows what is chosen, and with the pointer what it does. */
  show() {
    const { dot, preview, tool } = this;
    const hex = PALETTE[this.colour];
    preview.style.background = hex;
    resize(dot, WIDTHS[this.width] * PREVIEW_DOT);
    dot.style.background = hex === PALETTE[WHITE] ? '#222222' : '#ffffff';
    for (const [i, b] of this.swatches.entries()) b.classList.toggle('active', tool !== 'eraser' && i === this.chosen);
    for (const [i, b] of this.sizes.entries()) b.classList.toggle('active', i === this.width);
    for (const t of this.tools) t.b.classList.toggle('active', t.tool === tool);
    const pointer = this.fills ? 'cell' : 'crosshair';
    this.canvas.style.cursor = this.mayDraw() ? pointer : 'default';
  }
}
function enable(b: HTMLButtonElement, on: boolean) {
  if (b.disabled === on) b.disabled = !on;
}
function toolButton(face: string, title: string, act: () => void, cls = 'dd-tool-btn') {
  const b = button(cls, act, face);
  b.title = title;
  b.ariaLabel = title.split(' (')[0];
  return b;
}
function resize(dot: HTMLElement, across: number) {
  const size = `${Math.max(SMALLEST, Math.round(across))}px`;
  Object.assign(dot.style, { width: size, height: size });
}
