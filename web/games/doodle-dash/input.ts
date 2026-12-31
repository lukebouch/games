// Server only: pulls in Zod. Everything else uses `import type`.
import { z } from 'zod';
import { clamp } from '../../kit/math.ts';
import * as V from '../../kit/validate.ts';
import { CANVAS_H, CANVAS_W, PALETTE, WIDTHS } from './rules.ts';

/** The most numbers there can be in one message. */
const MOST = 120;

const toX = (n: number) => clamp(Math.round(n), 0, CANVAS_W - 1);
const toY = (n: number) => clamp(Math.round(n), 0, CANVAS_H - 1);
const number = z.number().finite();

/** Whole canvas coordinates [x, y, ...], leaving off an x without its y. */
const points = z
  .array(number)
  .min(2)
  .max(MOST)
  .transform(list => list.slice(0, list.length - (list.length % 2)).map((n, i) => (i % 2 ? toY(n) : toX(n))));

/** Every kind of message a browser can send to Doodle Dash. */
export const read = V.messages({
  pick: { i: V.index(3) },
  draw: { id: V.id, c: V.index(PALETTE.length), w: V.index(WIDTHS.length), p: points },
  fill: { c: V.index(PALETTE.length), x: number.transform(toX), y: number.transform(toY) },
  undo: {},
  redo: {},
  clear: {},
  guess: { text: V.text(80) },
  react: { up: V.flag },
});

export type Input = V.Parsed<typeof read>;
