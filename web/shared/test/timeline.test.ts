import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Timeline } from '../client/timeline.ts';
import { dice } from '../../kit/testing/match.ts';

/** Views a thirtieth of a second apart, each arriving just as it was made. */
function line(n: number) {
  const t = new Timeline<{ time: number }>();
  for (let i = 0; i < n; i++) t.push({ time: i / 30 }, i / 30);
  return t;
}

test('between two views it blends them, and past the newest it stops there unless asked to go on', () => {
  const t = line(4);
  const at = (now: number, ahead = 0) => {
    const { a, b, f } = t.at(now, 0.1, ahead);
    return [a.time * 30, b.time * 30, Math.round(f * 100) / 100];
  };
  assert.deepEqual(at(0.1 + 1.5 / 30), [1, 2, 0.5]);
  assert.deepEqual(at(0.2), [3, 3, 0]);
  // Late views: what the last two show goes on, but only so far.
  assert.deepEqual(at(0.1 + 3.5 / 30, 0.1), [2, 3, 1.5]);
  assert.deepEqual(at(1, 0.1), [2, 3, 4]);
  assert.deepEqual(at(0.1 + 1.5 / 30, 0.1), [1, 2, 0.5], 'and never before it is past the newest');
  assert.deepEqual(line(1).at(1, 0.1, 0.1).f, 0, 'one view is nothing to go on');
});

// ---- the clock ----
type Way = {
  /** How long the view made at `t` is on its way, in seconds. They still come in order. */
  way: (t: number, luck: () => number) => number;
  /** What the server leaves out at 20 s. */
  lost?: number;
  secs?: number;
  /** What each view takes to be read, once it is here. */
  reads?: number;
  /** Frames a second. */
  hz?: number;
  behind?: number;
  ahead?: number;
};
/** Views over a connection, and the moment drawn in each frame, as far as it goes on from the newest view. */
function watched({ way, lost = 0, secs = 60, reads = 0, hz = 60, behind = 0.1, ahead = 0.1 }: Way) {
  const t = new Timeline<{ time: number }>();
  const luck = dice(5);
  const frames: { now: number; time: number; shown: number; newest: number; before: number }[] = [];
  let quickest = Infinity;
  let came = 0;
  let frame = 1 / hz / 3;
  let newest = -1;
  const draw = (until: number) => {
    for (; frame < until; frame += 1 / hz) {
      if (newest < 0) continue;
      const { a, b, f } = t.at(frame, behind, ahead);
      const shown = a.time + (b.time - a.time) * f;
      frames.push({ now: frame, time: t.time(frame), shown, newest, before: frame - quickest });
    }
  };
  for (let i = 0; i < secs * 30; i++) {
    const time = i / 30;
    const made = time > 20 ? time + lost : time;
    came = Math.max(came + reads, made + way(made, luck));
    draw(came);
    t.push({ time }, came);
    quickest = Math.min(quickest + 0.0002, came - time);
    newest = time;
  }
  return frames;
}
/** The most that what is drawn goes back from one frame to the next, but for the clock's own creeping. */
const backward = (frames: ReturnType<typeof watched>) =>
  frames.reduce((most, f, i) => Math.max(most, i ? frames[i - 1].shown - f.shown : 0), 0);
/** Frames in which others stand still, between two times. */
const still = (frames: ReturnType<typeof watched>, from: number, to: number) =>
  frames.filter((f, i) => i && f.now > from && f.now < to && f.shown - frames[i - 1].shown < 1e-4).length;
const uneven = (by: number) => (_: number, luck: () => number) => 0.03 + luck() * by;
/** So much longer for the first `on` of every `every` seconds. */
const swollen = (by: number, on: number, every: number) => (t: number, luck: () => number) =>
  0.03 + luck() * 0.004 + (t > 5 && t % every < on ? by : 0);
/** Nothing gets through for the first `on` of every `every` seconds, and then it comes all at once. */
const held = (on: number, every: number) => (t: number) => 0.03 + (t > 5 && t % every < on ? on - (t % every) : 0);

test('on an ordinary connection the quickest view of all is what it goes by', () => {
  const ways: Record<string, Way> = {
    steady: { way: () => 0.03 },
    'uneven by 20 ms': { way: uneven(0.02) },
    'uneven by 50 ms': { way: uneven(0.05) },
    'uneven by 100 ms': { way: uneven(0.1) },
    'one in 20 lost and sent again': { way: (_, luck) => 0.03 + luck() * 0.02 + (luck() < 0.05 ? 0.25 : 0) },
    'slower by 100 ms, on and off': { way: swollen(0.1, 3, 8) },
    'slower by 120 ms for good': { way: t => (t > 20 ? 0.15 : 0.03) },
    'slower and quicker within a second': { way: swollen(0.5, 0.9, 1.8) },
    '10 views at once': { way: held(0.33, 1) },
    '30 views at once': { way: held(1, 4) },
    '150 views at once': { way: held(5, 12) },
    // One late, and then nothing until all the rest.
    'late, and then held up': { way: t => 0.03 + (t % 7 < 3 ? 0 : t % 7 < 3.034 ? 0.2 : Math.max(0, 4.2 - (t % 7))) },
    'asleep for 40 s, and slow to read what came': { way: t => 0.03 + (t > 10 && t < 50 ? 50 - t : 0), reads: 0.005 },
  };
  for (const [name, way] of Object.entries(ways)) {
    for (const f of watched(way)) assert.equal(f.time, f.before, `${name}, at ${f.now}`);
  }
});
test('others move again within two seconds of what the server leaves out, or of a longer way here', () => {
  const ways: Way[] = [
    ...[0.2, 0.5, 1.07, 5].flatMap(lost => [
      { way: uneven(0.02), lost },
      { way: uneven(0.08), lost, behind: 0.07, hz: 120 },
    ]),
    { way: (t, luck) => uneven(0.02)(t, luck) + (t > 20 ? 0.225 : 0) },
  ];
  for (const way of ways) {
    const frames = watched(way);
    const since = 20 + (way.lost ?? 0) + 2;
    assert.equal(still(frames, since, Infinity), 0, JSON.stringify(way));
    // And as far behind the newest as ever.
    for (const f of frames) if (f.now > since) assert.ok(f.time - f.newest < 0.17, `${f.time - f.newest}`);
  }
});
test('what is drawn never goes backward, so nothing that goes by it happens twice', () => {
  const ways: Way[] = [0.13, 0.15, 0.2, 0.25, 0.3, 0.6, 1.07, 5].map(lost => ({ way: uneven(0.04), lost }));
  ways.push(
    { way: swollen(0.15, 3, 8) },
    { way: swollen(0.3, 3, 8) },
    { way: swollen(0.6, 1.2, 3) },
    // Longer and longer, and quicker again.
    { way: t => 0.03 + Math.max(0, 0.6 - Math.abs((t % 10) - 5) * 0.2) },
    { way: uneven(0.4) },
    // Slow to come in after it was held up.
    { way: t => 0.03 + (t > 10 && t < 12 ? 12 - t : t < 30 ? Math.max(0, 1.5 - (t - 12) * 0.1) * +(t >= 12) : 0) },
  );
  for (const way of ways) {
    for (const hz of [30, 60, 144]) {
      for (const [behind, ahead] of [
        [0.1, 0.1],
        [0.07, 0.1],
        [0.1, 0],
      ])
        assert.ok(backward(watched({ ...way, hz, behind, ahead })) < 0.0003, JSON.stringify({ way, hz, behind }));
    }
  }
});
test('when the way here is quicker again, others hurry a little rather than leap', () => {
  const frames = watched({ way: swollen(0.17, 3, 8) });
  for (let i = 1; i < frames.length; i++) {
    const by = frames[i].shown - frames[i - 1].shown;
    if (frames[i].now > 1) assert.ok(by < 2.6 / 60, `${by} at ${frames[i].now}`);
  }
  assert.ok(Math.abs(frames.at(-1)!.time - frames.at(-1)!.before) < 0.01, 'and it is right in the end');
});
