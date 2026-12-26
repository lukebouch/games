// What has been drawn this turn, as the server keeps it and everyone is sent it.
import { MAX_OPS, MAX_POINTS_PER_OP, type DrawOp } from './rules.ts';

type Stroke = Extract<DrawOp, { t: 's' }>;

export class Drawing {
  ops: DrawOp[] = [];
  /** Goes up whenever something is taken away, so that browsers draw everything afresh. */
  rev = 0;
  /** The last id given out. They go on from turn to turn. */
  private last = 0;
  /** The stroke still being drawn: what the browser calls it, and its id here. */
  private open: { theirs: number; id: number } | null = null;

  begin() {
    this.ops = [];
    this.rev++;
    this.open = null;
  }
  get full() {
    return this.ops.length >= MAX_OPS;
  }
  /** Starts a stroke, or carries on with the one that the browser calls `theirs`. */
  draw(theirs: number, { c, w, p }: Pick<Stroke, 'c' | 'w' | 'p'>) {
    const on = this.ops.at(-1);
    const { open } = this;
    if (on?.t === 's' && open?.id === on.id && open.theirs === theirs && on.c === c && on.w === w) {
      on.p = [...on.p, ...p.slice(0, Math.max(0, MAX_POINTS_PER_OP - on.p.length))];
    } else if (!this.full) {
      this.open = { theirs, id: this.stroke({ c, w, p: p.slice(0, MAX_POINTS_PER_OP) }) };
    }
  }
  fill(c: number, x: number, y: number) {
    if (this.full) return;
    this.open = null;
    this.ops.push({ id: ++this.last, t: 'f', c, x, y });
  }
  undo() {
    if (!this.ops.length) return;
    this.ops.pop();
    this.rev++;
    this.open = null;
  }
  clear() {
    if (this.ops.length) this.begin();
  }

  /** A stroke to go on with by its id, as robots do. */
  stroke(s: Pick<Stroke, 'c' | 'w' | 'p'>) {
    const id = ++this.last;
    this.ops.push({ id, t: 's', ...s });
    return id;
  }
  extend(id: number, p: number[]) {
    const on = this.ops.at(-1);
    if (on?.t === 's' && on.id === id) on.p = [...on.p, ...p];
  }
}
