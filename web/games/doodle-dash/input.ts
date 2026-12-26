// Server only: pulls in Zod. Everything else uses `import type`.
import { z } from 'zod';
import * as V from '../../kit/validate.ts';
import { CANVAS_H, CANVAS_W, PALETTE, WIDTHS } from './rules.ts';

const coordX = z.number().finite().transform(n => Math.max(0, Math.min(CANVAS_W - 1, Math.round(n))));
const coordY = z.number().finite().transform(n => Math.max(0, Math.min(CANVAS_H - 1, Math.round(n))));

/** Even-length list of [x, y, ...] integer canvas coordinates, capped per message. */
const points = z.array(z.number().finite()).min(2).max(120).transform(arr => {
  const len = arr.length - (arr.length % 2);
  const out: number[] = new Array(len);
  for (let i = 0; i < len; i += 2) {
    out[i] = Math.max(0, Math.min(CANVAS_W - 1, Math.round(arr[i])));
    out[i + 1] = Math.max(0, Math.min(CANVAS_H - 1, Math.round(arr[i + 1])));
  }
  return out;
});

/** Every kind of message a browser can send to Doodle Dash. */
export const read = V.messages({
  pick: { i: V.index(3) },
  draw: { id: V.id, c: V.index(PALETTE.length), w: V.index(WIDTHS.length), p: points },
  fill: { c: V.index(PALETTE.length), x: coordX, y: coordY },
  undo: {},
  clear: {},
  guess: { text: V.text(80) },
  react: { up: V.flag },
});

export type Input = V.Parsed<typeof read>;
