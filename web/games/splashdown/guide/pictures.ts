// The guide's pictures, painted when somebody first turns to them and kept: a few milliseconds of painting at a time, so that nothing waits for one.
import { sceneOf } from './look.ts';
import { paint, type Picture } from './painter.ts';
import type { Page } from './page.ts';

export const SMALL = { w: 208, h: 162 } as const, LARGE = { w: 640, h: 498 } as const;
/** The most there are kept of each. */
const KEEP = { small: 170, large: 10 };
type Job = { key: string; page: Page; seen: boolean; more?: string; large: boolean; for: HTMLCanvasElement[] };
const done = { small: new Map<string, ImageData>(), large: new Map<string, ImageData>() };
let queue: Job[] = [], on: { job: Job; brush: Generator<void, Picture> } | null = null;

const show = (to: HTMLCanvasElement, q: ImageData) => { to.width = q.width; to.height = q.height; to.getContext('2d')!.putImageData(q, 0, 0); to.classList.add('ready'); };
/** Has a picture in a canvas, now if it is there and as soon as it is painted if not. The last one asked for is the one it gets. */
export function hang(to: HTMLCanvasElement, page: Page, seen: boolean, more?: string, large = false) {
  const key = `${page.id}/${more ?? ''}${seen ? '' : '?'}`, all = large ? done.large : done.small, had = all.get(key), was = to.dataset.of;
  if (was === key + large) return;
  to.dataset.of = key + large;
  if (had) { all.delete(key); all.set(key, had); show(to, had); return; }
  // Until then a large one makes do with the small one of the same.
  const small = large && done.small.get(key); if (small) show(to, small); else to.classList.remove('ready');
  const waits = [...queue, ...(on ? [on.job] : [])].find(j => j.key === key && j.large === large);
  if (waits) waits.for.push(to); else { const job = { key, page, seen, more, large, for: [to] }; if (large) queue.unshift(job); else queue.push(job); }
}
/** Something is still to be painted. */
export const busy = () => !!on || queue.length > 0;
/** Paints for about `ms` milliseconds. Whoever has pictures up calls it every frame. */
export function work(ms: number) {
  if (!busy()) return;
  const until = performance.now() + ms;
  do {
    if (!on) { const job = queue.shift(); if (!job) return; if (!wanted(job)) continue; on = { job, brush: paint(sceneOf(job.page, job.seen, job.more), job.large ? LARGE.w : SMALL.w, job.large ? LARGE.h : SMALL.h) }; }
    const got = on.brush.next();
    if (!got.done) continue;
    const { job } = on, { w, h, data } = got.value, q = new ImageData(w, h); q.data.set(data); on = null;
    const all = job.large ? done.large : done.small; all.set(job.key, q); if (all.size > (job.large ? KEEP.large : KEEP.small)) all.delete(all.keys().next().value!);
    for (const to of job.for) if (to.dataset.of === job.key + job.large) show(to, q);
  } while (performance.now() < until);
}
/** Whether anywhere it was for still is, and still wants it. */
const wanted = (j: Job) => j.for.some(to => to.dataset.of === j.key + j.large);
