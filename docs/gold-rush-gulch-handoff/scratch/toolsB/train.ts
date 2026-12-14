// Replays scenery.ts's train pose for the fall's four streak cars, frame by frame.
import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
const w = buildLevel(JSON.parse(readFileSync('/tmp/gold-rush-gulch/yardB.json', 'utf8')));
const cars = [...new Set(w.boxes.map((b: any) => b.axle).filter((a: any) => a?.kind === 'train' && a.track.points.length === 12))] as any[];
console.log('cars', cars.length);
for (const m of cars) {
  const { times, points, step } = m.track, n = points.length;
  let prevY = NaN, jumps = 0, flat = 0, up = 0, frames = 0, maxStep = 0, inWrap = 0;
  for (let t = 0; t < 60; t += 1 / 60) {
    const time = t % times[n];
    let i = 0, hi = n;
    while (hi - i > 1) { const mid = (hi + i) >> 1; if (times[mid] > time) hi = mid; else i = mid; }
    const u = i + (time - times[i]) / (times[i + 1] - times[i]) - m.offset / step + n, j = Math.floor(u), f = u - j;
    const prev = points[(j - 1) % n], a = points[j % n], b = points[(j + 1) % n], next = points[(j + 2) % n];
    const dy = (b[1] - prev[1]) * (1 - f) + (next[1] - a[1]) * f, y = a[1] + (b[1] - a[1]) * f;
    frames++;
    if (Math.abs(b[1] - a[1]) > 2) inWrap++;
    if (dy === 0) flat++;
    if (!Number.isNaN(prevY)) { if (y > prevY + 0.01) { jumps++; if (Math.abs(b[1] - a[1]) < 2 && y - prevY < 5) up++; } else maxStep = Math.max(maxStep, prevY - y); }
    prevY = y;
  }
  console.log(`cycle ${times[n].toFixed(3)} s, frames ${frames}, in the wrap ${inWrap}, level tilt ${flat}, returns to the top ${jumps}, other upward moves ${up}, biggest fall in a frame ${maxStep.toFixed(3)} m`);
}
