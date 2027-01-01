// Doodle Dash's drawing as someone's browser keeps it, against all of it drawn again from the start.
import { CanvasSync, clearCanvas, drawStrokeSegment } from '../games/doodle-dash/canvas.ts';
import { Drawing } from '../games/doodle-dash/drawing.ts';
import { floodFill } from '../games/doodle-dash/fill.ts';
import { CANVAS_H, CANVAS_W, PALETTE, WIDTHS, type DrawOp } from '../games/doodle-dash/rules.ts';
import { seeded } from '../kit/math.ts';

type Act =
  | { a: 'draw'; id: number; c: number; w: number; p: number[] }
  | { a: 'fill'; c: number; x: number; y: number }
  | { a: 'undo' | 'clear' | 'begin' };
type Pen = { c: number; w: number; at: number[] };

function blank() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: CANVAS_W, height: CANVAS_H });
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  clearCanvas(g);
  return g;
}
const dots = (g: CanvasRenderingContext2D) => new Uint32Array(g.getImageData(0, 0, CANVAS_W, CANVAS_H).data.buffer);
const again = blank();
/** How many dots differ from what drawing these from the start gives. */
function off(g: CanvasRenderingContext2D, ops: readonly DrawOp[]) {
  clearCanvas(again);
  for (const op of ops) {
    if (op.t === 'f') floodFill(again, op.x, op.y, op.c);
    else drawStrokeSegment(again, op.c, op.w, op.p);
  }
  const is = dots(g);
  return dots(again).reduce((n, dot, i) => n + +(dot !== is[i]), 0);
}

/** A canvas and what the server last said of it. */
class Sheet {
  readonly g = blank();
  private readonly sync = new CanvasSync();
  private ids: number[] = [];
  private rev = -1;
  /** Drawn on by hand since it was last drawn afresh. */
  private local = false;
  /** Compared so far, and what was wrong. */
  checks = 0;
  wrong: string[] = [];

  hand(draw: (g: CanvasRenderingContext2D) => void) {
    draw(this.g);
    this.sync.markLocal();
    this.local = true;
  }
  /** Shows a view, and checks it whenever it has to be right to the dot: not while a stroke is still growing. */
  view({ ops, rev }: { ops: readonly DrawOp[]; rev: number }, active: boolean, when: string) {
    const fills = ops.some(op => op.t === 'f' && !this.ids.includes(op.id));
    const exact = rev !== this.rev || (this.local ? !active : fills);
    this.sync.sync(this.g, ops, rev, active);
    this.ids = ops.map(op => op.id);
    this.rev = rev;
    if (!exact) return;
    this.local = false;
    this.checks++;
    const n = off(this.g, ops);
    if (n) this.wrong.push(`${when}: ${n} dots off`);
  }
}

/** One drawer whose acts take a while to arrive, someone who watches it all, and someone who drops out and comes back. */
function play(seed: number, late: number, steps: number) {
  const random = seeded(seed);
  const upTo = (n: number) => Math.floor(random() * n);
  const server = new Drawing();
  server.begin();
  const [drawer, watcher, dropper] = [new Sheet(), new Sheet(), new Sheet()];
  const sent: { at: number; act: Act }[] = [];
  let stroke = 0;
  let pen: Pen | null = null;
  let undos = 0;
  let away = 0;
  for (let step = 0; step < steps; step++) {
    const send = (act: Act) => sent.push({ at: step + late, act });
    const what = random();
    if (pen) {
      const { c, w, at }: Pen = pen;
      const to = [upTo(CANVAS_W), upTo(CANVAS_H)];
      drawer.hand(g => drawStrokeSegment(g, c, w, [...at, ...to]));
      send({ a: 'draw', id: stroke, c, w, p: to });
      pen = what < 0.35 ? null : { c, w, at: to };
    } else if (undos || what < 0.12) {
      // Several in a row, now and then of more than there is.
      undos = undos ? undos - 1 : upTo(2) * upTo(14);
      send({ a: 'undo' });
    } else if (what < 0.5) {
      const [c, x, y] = [upTo(PALETTE.length), upTo(CANVAS_W), upTo(CANVAS_H)];
      drawer.hand(g => floodFill(g, x, y, c));
      send({ a: 'fill', c, x, y });
    } else if (what < 0.52) send({ a: 'clear' });
    else if (what < 0.53) send({ a: 'begin' });
    else if (what < 0.95) {
      pen = { c: upTo(PALETTE.length), w: upTo(WIDTHS.length), at: [upTo(CANVAS_W), upTo(CANVAS_H)] };
      const { c, w, at } = pen;
      stroke++;
      drawer.hand(g => drawStrokeSegment(g, c, w, at));
      send({ a: 'draw', id: stroke, c, w, p: at });
    }
    while (sent[0]?.at <= step) {
      const { act } = sent.shift()!;
      if (act.a === 'draw') server.draw(act.id, act);
      else if (act.a === 'fill') server.fill(act.c, act.x, act.y);
      else server[act.a]();
    }
    const when = `seed ${seed}, late ${late}, step ${step}`;
    drawer.view(server, !!pen, `drawer, ${when}`);
    // Something can be undone and another thing done between two views.
    if (step % 3 === 0) watcher.view(server, false, `watcher, ${when}`);
    away = away ? away - 1 : +(random() < 0.1) * upTo(40);
    if (!away) dropper.view(server, false, `dropper, ${when}`);
  }
  const latecomer = new Sheet();
  latecomer.view(server, false, `latecomer, seed ${seed}`);
  const all = [drawer, watcher, dropper, latecomer];
  return { checks: all.reduce((n, s) => n + s.checks, 0), wrong: all.flatMap(s => s.wrong) };
}

/** How many fills are done when a stroke is let go of on a drawing of so many, and by each undo until it is empty. */
function redone(fills: number) {
  const server = new Drawing();
  const sync = new CanvasSync();
  const g = blank();
  let n = 0;
  const real = g.getImageData.bind(g);
  g.getImageData = (x: number, y: number, w: number, h: number) => {
    n++;
    return real(x, y, w, h);
  };
  const show = () => {
    n = 0;
    sync.sync(g, server.ops, server.rev, false);
    return n;
  };
  for (let i = 0; i < fills; i++) {
    server.fill(1 + (i % 20), 5, 5);
    show();
  }
  const line = { c: 2, w: 1, p: [10, 10, 200, 200] };
  server.draw(1, line);
  drawStrokeSegment(g, line.c, line.w, line.p);
  sync.markLocal();
  const lift = show();
  const undos = Array.from({ length: fills + 1 }, () => {
    server.undo();
    return show();
  });
  return { lift, undos };
}

Object.assign(window, { doodle: { play, redone } });
export type Doodle = { play: typeof play; redone: typeof redone };
