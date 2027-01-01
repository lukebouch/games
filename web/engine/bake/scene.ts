// Turns a map into one mesh, with how much sky and lamplight reaches each corner worked out once.
import { C, POLE } from '../look.ts';
import { vistaOf, type Vista } from '../land/vista.ts';
import { during } from '../../kit/steps.ts';
import { rgb } from '../../kit/three/color.ts';
import { indexWorld, type World } from '../world.ts';
import { Boxes } from './boxes.ts';
import { drawCliffs } from './cliffs.ts';
import { showing } from './faces.ts';
import { startJob, type Job } from './job.ts';
import type { Scene } from './model.ts';
import { DAY } from './packed.ts';
import { QuickGround } from './quick-ground.ts';
import { UP } from './sides.ts';

/** How many rows of ground, or boxes, to do between two reports of how far along it is. */
const ROWS = 32;
const BOXES = 128;
/** How far the plain field of a map without a country goes. */
const FIELD = 420;

/** The far country, whose progress goes from `from` to the end. */
function* drawVista(w: World, reach: number, from: number): Generator<number, Vista> {
  const vista = vistaOf(w, reach);
  for (;;) {
    const step = vista.next();
    if (step.done) return step.value;
    yield from + step.value * (1 - from);
  }
}
const quickReach = (w: World) => Math.max(w.w, w.d) * 0.5 + 32;

/**
 * Only what moves and the country beyond, for a look that draws and lights all the rest by itself (style.ts). They come
 * out just as they otherwise would.
 */
function* bareBake(w: World): Generator<number, Scene> {
  const job = yield* during(0, startJob(indexWorld({ ...w, boxes: w.boxes.filter(b => b.axle) }), true));
  const n = job.w.boxes.length;
  const boxes = new Boxes(job);
  yield 0.2;
  for (let i = 0; i < n; i += BOXES) {
    boxes.draw(i, Math.min(n, i + BOXES));
    yield 0.2 + ((i + BOXES) / n) * 0.3;
  }
  const vista = yield* drawVista(w, quickReach(w), 0.5);
  return { ...job.faces.out.done(), wheels: boxes.movings(), vista };
}

/** The ground with its tops merged into a mesh of their own, coloured and lit from textures. */
function* drawQuickGround(job: Job): Generator<number, QuickGround> {
  const { d } = job.w;
  const ground = new QuickGround(job);
  for (let k = 0; k < d; k += ROWS) {
    ground.colourRows(k, Math.min(d, k + ROWS));
    yield 0.01 + Math.min(0.04, ((k + ROWS) / d) * 0.04);
  }
  yield* during(0.05, drawCliffs(job));
  yield 0.15;
  ground.findLevel();
  for (let k = 1; k < d; k += ROWS) {
    ground.shadeRows(k, Math.min(d, k + ROWS));
    yield 0.15 + Math.min(1, (k + ROWS) / d) * 0.1;
  }
  ground.averageLevel();
  for (let k = 0; k < d; k += ROWS) {
    ground.shadeCells(k, Math.min(d, k + ROWS));
    yield 0.25 + Math.min(1, (k + ROWS) / d) * 0.04;
  }
  yield* during(0.29, ground.draw());
  yield 0.3;
  return ground;
}
/** The ground a cell at a time. */
function* drawFineGround({ w, faces, shader, covered }: Job): Generator<number> {
  const { h, cap } = w.terrain;
  for (let k = 0; k < w.d; k++) {
    for (let i = 0; i < w.w; i++) {
      const cell = k * w.w + i;
      const x = i - w.w / 2;
      const z = k - w.d / 2;
      shader.tops[cell] = faces.colour(cap[cell]);
      if (h[cell] < covered[cell] - 0.01) continue;
      const paint = showing(shader.tops[cell], null, 1);
      paint.hide = true;
      faces.face(UP, h[cell], x, z, x + 1, z + 1, paint);
    }
    if (k % 8 === 7) yield (k / w.d) * 0.2;
  }
}

/** A box that is on no map, as wide and deep as given round its middle, and open to the sky. */
function drawPost({ faces }: Job, [w, h, d]: readonly number[], c: string, x: number, y: number, z: number) {
  const bounds = { x0: x - w / 2, y0: y, z0: z - d / 2, x1: x + w / 2, y1: y + h, z1: z + d / 2 };
  faces.box(bounds, -1, showing(faces.colour(c), DAY, Infinity));
}
/** Round a map that lays out no country of its own: a plain field, with trees where its backdrop has them. */
function drawField(job: Job) {
  const { w, faces } = job;
  const hw = w.w / 2;
  const hd = w.d / 2;
  const grass = showing(rgb(w.palette.ground), DAY, Infinity);
  for (const [x0, z0, x1, z1] of [
    [-FIELD, -FIELD, FIELD, -hd],
    [-FIELD, hd, FIELD, FIELD],
    [-FIELD, -hd, -hw, hd],
    [hw, -hd, FIELD, hd],
  ])
    faces.face(UP, 0, x0, z0, x1, z1, grass);
  for (const { x, z, k } of w.backdrop.trees) {
    drawPost(job, [0.7 * k, 2.4 * k, 0.7 * k], '#8c5a35', x, 0, z);
    drawPost(job, [3 * k, 1.6 * k, 3 * k], '#3f9148', x, 2 * k, z);
    drawPost(job, [2.1 * k, 1.3 * k, 2.1 * k], '#4faa52', x, 3.5 * k, z);
    drawPost(job, [k, 0.8 * k, k], '#66bd5c', x, 4.8 * k, z);
  }
}

/**
 * `bare` leaves out all that stands still and its light. Yields how far along it is, 0 to 1, as often as it can. With
 * `texturedGround`, flat ground tops are merged into `ground` and coloured from a 1 m texture, and light is worked out
 * more roughly, for playing on right away.
 */
export function* bake(w: World, texturedGround = false, bare = false): Generator<number, Scene> {
  if (bare) return yield* bareBake(w);
  const job = yield* during(0, startJob(w, texturedGround));
  const { faces } = job;
  yield 0.01;
  let ground: QuickGround | null = null;
  if (texturedGround) ground = yield* drawQuickGround(job);
  else {
    yield* drawFineGround(job);
    yield* during(0.2, drawCliffs(job));
    yield 0.3;
  }
  const boxes = new Boxes(job);
  const n = w.boxes.length;
  for (let i = 0; i < n; i += BOXES) {
    boxes.draw(i, Math.min(n, i + BOXES));
    yield 0.3 + Math.min(1, (i + BOXES) / n) * 0.45;
  }
  for (const flag of w.flags) drawPost(job, [0.16, POLE, 0.16], C.cream, flag.x, flag.y, flag.z);
  const vista = yield* drawVista(w, texturedGround ? quickReach(w) : Infinity, 0.75);
  if (!job.country) drawField(job);
  yield 1;
  const land = faces.out.done();
  yield 1;
  const near = boxes.near?.n ? boxes.near.done() : null;
  yield 1;
  return {
    ...land,
    wheels: boxes.movings(),
    vista,
    ...(ground ? { ground: ground.done() } : {}),
    ...(near ? { detailNear: near } : {}),
    ...(boxes.mid?.n ? { detailMid: boxes.mid.done() } : {}),
  };
}
