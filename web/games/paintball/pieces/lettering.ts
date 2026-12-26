// Lettering for a board that is read from both sides, in as few boxes as will do.
import type { Kit } from '../../../engine/kit.ts';
import { letters } from '../../../engine/pieces/parts.ts';

const ROWS = 5;
/** Columns kept clear at either end, so the back's word may sit a few off centre. */
const MARGIN = 4;
const MOST_SHIFT = 3;

type Cell = [r0: number, c0: number, r1: number, c1: number];
/** On the front of the board, on its back, or right through it to show on both. */
type Face = 'front' | 'back' | 'through';
type Box = { cell: Cell; face: Face };
type Dots = boolean[][];

const area = ([r0, c0, r1, c1]: Cell) => (r1 - r0 + 1) * (c1 - c0 + 1);
const widthOf = (text: string) => text.length * 4 - 1;

/** The dots of a word, `at` saying which of its columns each column of the board shows. */
function dotsOf(text: string, at: (column: number) => number): Dots {
  const w = widthOf(text);
  const on = (r: number, c: number) => {
    if (c < 0 || c >= w || c % 4 === 3) return false;
    return !!((+letters[text[c >> 2]][r] >> (2 - (c % 4))) & 1);
  };
  return Array.from({ length: ROWS }, (_, r) => Array.from({ length: w + 2 * MARGIN }, (_, i) => on(r, at(i))));
}

/** Every rectangle of dots that are all on. */
function rectangles(on: Dots): Cell[] {
  const out: Cell[] = [];
  const w = on[0].length;
  for (let r0 = 0; r0 < on.length; r0++) {
    for (let c0 = 0; c0 < w; c0++) {
      for (let c1 = c0; c1 < w && on[r0][c1]; c1++) {
        for (let r1 = r0; r1 < on.length && on[r1].slice(c0, c1 + 1).every(Boolean); r1++) out.push([r0, c0, r1, c1]);
      }
    }
  }
  return out;
}

/** How many dots a box would paint that nothing has yet. */
function gain(bare: Dots[], [r0, c0, r1, c1]: Cell) {
  let n = 0;
  for (const dots of bare) {
    for (let r = r0; r <= r1; r++) {
      const row = dots[r];
      for (let c = c0; c <= c1; c++) if (row[c]) n++;
    }
  }
  return n;
}

/** Boxes that paint both faces: the one that paints the most new dots, and again, until none are left bare. */
function cover(front: Dots, back: Dots): Box[] {
  const shared = front.map((row, r) => row.map((on, c) => on && back[r][c]));
  const [bareFront, bareBack] = [front, back].map(dots => dots.map(row => [...row]));
  const faces: Record<Face, Dots[]> = { front: [bareFront], back: [bareBack], through: [bareFront, bareBack] };
  const choices = (['front', 'back', 'through'] as const).flatMap(face => {
    const dots = { front, back, through: shared }[face];
    return rectangles(dots).map(cell => ({ cell, face, most: faces[face].length * area(cell) }));
  });
  const out: Box[] = [];
  for (;;) {
    let best = choices[0];
    let most = 0;
    for (const choice of choices) {
      if (choice.most <= most) continue;
      const n = gain(faces[choice.face], choice.cell);
      if (n <= most) continue;
      most = n;
      best = choice;
    }
    if (!most) return out;
    const [r0, c0, r1, c1] = best.cell;
    for (const dots of faces[best.face]) {
      for (let r = r0; r <= r1; r++) dots[r].fill(false, c0, c1 + 1);
    }
    out.push(best);
  }
}

const covers = new Map<string, Box[]>();
/** The fewest boxes that letter a board with a word, the back's word sitting wherever that lines up best. */
function fewestBoxes(text: string) {
  const known = covers.get(text);
  if (known) return known;
  const front = dotsOf(text, i => i - MARGIN);
  const shifted = (shift: number) =>
    cover(
      front,
      dotsOf(text, i => widthOf(text) - 1 - (i - MARGIN - shift)),
    );
  let fewest = shifted(0);
  for (let shift = -MOST_SHIFT; shift <= MOST_SHIFT; shift++) {
    const boxes = shifted(shift);
    if (boxes.length < fewest.length) fewest = boxes;
  }
  covers.set(text, fewest);
  return fewest;
}

type Board = { x: number; y: number; t: number; size: number; c: string };
/** Writes a word on both faces of a board `t` thick, in `word`'s letters with dots of `size`, centred on x, y. */
export function letter(k: Kit, text: string, { x, y, t, size, c }: Board) {
  const depth: Record<Face, [number, number]> = {
    front: [t / 2 - 0.005, t / 2 + 0.012],
    back: [-t / 2 - 0.012, -t / 2 + 0.005],
    through: [-t / 2 - 0.012, t / 2 + 0.012],
  };
  const w = widthOf(text);
  for (const { cell, face } of fewestBoxes(text)) {
    const [r0, c0, r1, c1] = cell;
    const x0 = x + (c0 - MARGIN - w / 2) * size;
    const x1 = x + (c1 + 1 - MARGIN - w / 2) * size;
    k.span(x0, y + (1.5 - r1) * size, depth[face][0], x1, y + (2.5 - r0) * size, depth[face][1], c, { deco: true });
  }
}
