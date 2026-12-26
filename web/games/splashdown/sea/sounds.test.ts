import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as life from './life-sounds.ts';
import * as sea from './sounds.ts';
import * as gadgets from '../gadgets/sounds.ts';
import type { Sound } from '../../../engine/sounds.ts';

/** How long a sound goes on and how loud its loudest part is, checking that a browser would take every number in it. */
function measure(s: Sound) {
  let ends = 0;
  let loudest = 0;
  const t = 10;
  const fine = (...n: number[]) =>
    assert.ok(
      n.every(v => Number.isFinite(v)),
      n.join(),
    );
  const param = { setValueAtTime: fine, linearRampToValueAtTime: fine };
  const node = { gain: param, connect: () => node };
  const part = (at: number, len: number, vol: number) => {
    fine(at, len, vol);
    assert.ok(at >= t && len > 0 && vol > 0, `${at}, ${len}, ${vol}`);
    ends = Math.max(ends, at + Math.min(len, 4) - t);
    loudest = Math.max(loudest, vol);
  };
  s({
    t,
    out: { context: { createGain: () => node } },
    noise: 0,
    crunch: 0,
    n: () => 0,
    duck() {},
    sample() {},
    tone: (o: { from: number; to?: number; t: number; len: number; vol: number }) => {
      assert.ok(o.from > 20 && (o.to ?? 30) > 20 && o.from < 16000);
      part(o.t, o.len, o.vol);
    },
    hiss: (_: unknown, at: number, len: number, vol: number, _out: unknown, [, a, b]: [string, number, number?]) => {
      assert.ok(a > 20 && (b ?? 30) > 20);
      part(at, len, vol);
    },
  } as never);
  return { ends, loudest };
}
test('every sound of the sea and of the gadgets can be played, and none goes on for long or drowns the rest out', () => {
  for (const [name, s] of Object.entries({
    step: sea.plunge(0.15),
    dive: sea.plunge(1),
    surface: sea.surface,
    gasp: sea.gasp,
    top: sea.stroke(false),
    under: sea.stroke(true),
    bubbles: sea.bubbles,
    regulator: sea.regulator,
    heart: sea.heart(0),
    last: sea.heart(1),
    deep: sea.deep,
    ignite: gadgets.ignite,
    full: gadgets.roar(1),
    empty: gadgets.roar(0),
    splutter: gadgets.splutter,
    boil: gadgets.boil,
    thrown: gadgets.thrown,
    caught: gadgets.caught,
    wind: gadgets.wind,
    loosed: gadgets.loosed,
  })) {
    const { ends, loudest } = measure(s);
    assert.ok(ends < 4.1 && ends > 0.1, `${name} ${ends}`);
    assert.ok(loudest <= 0.9 && loudest > 0.05, `${name} ${loudest}`);
  }
});
test('everything that lives in the sea can be heard down there, where little above 620 Hz is', () => {
  for (const [name, s] of Object.entries({
    vents: life.bubbling,
    shrimps: life.snaps,
    dolphins: life.clicks,
    whale: life.song,
    octopus: life.ink,
  })) {
    let loudest = 0;
    const node = { gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect: () => node };
    const part = (hz: number, vol: number) => {
      loudest = Math.max(loudest, vol * Math.min(1, (620 / hz) ** 2));
    };
    s({
      t: 0,
      out: { context: { createGain: () => node } },
      noise: 0,
      crunch: 0,
      n: () => 0,
      duck() {},
      sample() {},
      tone: (o: { from: number; vol: number }) => part(o.from, o.vol),
      hiss: (_: unknown, _at: number, _len: number, vol: number, _out: unknown, [, hz]: [string, number]) =>
        part(hz, vol),
    } as never);
    assert.ok(loudest > 0.05, `${name} ${loudest}`);
  }
});
