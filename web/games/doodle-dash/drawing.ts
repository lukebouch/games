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

  /** Each clear puts a whole canvas aside. A null in the redo stack means "clear again". */
  private cleared: DrawOp[][] = [];
  private undone: (DrawOp[] | null)[] = [];
  /** A continuation starts at the previous line's endpoint. Only the server needs to know they undo together. */
  private readonly continuations = new WeakSet<DrawOp>();

  get history() {
    return { undo: !!(this.ops.length || this.cleared.length), redo: this.undone.length > 0 };
  }
  begin() {
    this.cleared = [];
    this.undone = [];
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
    const continuing = on?.t === 's' && open?.id === on.id && open.theirs === theirs && on.c === c && on.w === w;
    if (continuing) {
      const room = MAX_POINTS_PER_OP - on.p.length;
      if (room) on.p = [...on.p, ...p.slice(0, room)];
      if (p.length <= room) return;
      // One input is much smaller than a stroke. Carry its leftover points into the next one, with no gap.
      p = [...on.p.slice(-2), ...p.slice(room)];
    }
    if (this.full) return;
    this.open = { theirs, id: this.stroke({ c, w, p: p.slice(0, MAX_POINTS_PER_OP) }) };
    if (continuing) this.continuations.add(this.ops.at(-1)!);
  }
  fill(c: number, x: number, y: number) {
    if (this.full) return;
    this.open = null;
    this.undone.length = 0;
    this.ops.push({ id: ++this.last, t: 'f', c, x, y });
  }
  undo() {
    if (this.ops.length) {
      let first = this.ops.length - 1;
      while (first > 0 && this.continuations.has(this.ops[first])) first--;
      this.undone.push(this.ops.splice(first));
    } else {
      const canvas = this.cleared.pop();
      if (!canvas) return;
      this.ops = canvas;
      this.undone.push(null);
    }
    this.rev++;
    this.open = null;
  }
  redo() {
    const mark = this.undone.pop();
    if (mark === undefined) return;
    if (mark === null) this.wipe();
    else {
      this.ops.push(...mark);
      this.rev++;
    }
  }
  clear() {
    if (!this.ops.length) return;
    this.undone.length = 0;
    this.wipe();
  }
  private wipe() {
    this.cleared.push(this.ops);
    // Keep at most one full canvas behind the current one. Never restore a partial picture.
    let kept = this.cleared.reduce((n, canvas) => n + canvas.length, 0);
    while (kept > MAX_OPS) kept -= this.cleared.shift()!.length;
    this.ops = [];
    this.open = null;
    this.rev++;
  }

  /** A stroke to go on with by its id, as robots do. */
  stroke(s: Pick<Stroke, 'c' | 'w' | 'p'>) {
    this.undone.length = 0;
    const id = ++this.last;
    this.ops.push({ id, t: 's', ...s });
    return id;
  }
  extend(id: number, p: number[]) {
    const on = this.ops.at(-1);
    if (on?.t === 's' && on.id === id) on.p = [...on.p, ...p];
  }
}
