import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FAVOURS } from './favours.ts';
import { ASK, CHAT, SLIDE, THANKS, linesOf } from './lines.ts';
import { FOLK } from './people.ts';
import { saying, type Ware } from './words.ts';

const ware = (f: number, on = 0): Ware => ({ favour: f, kind: 0, x: 180, y: 0, z: 170, on, has: 0 });
const HERE = { x: 0, z: 0 };
const toy = () => 'gnome';

test('whatever anyone says has every name and place in it filled in, and is short enough to be read on the run', () => {
  const heard: string[] = [];
  FAVOURS.forEach((v, i) => {
    heard.push(
      saying(v.who, ASK * 64 + i, ware(i), HERE, [0, 1, 2], toy),
      saying(v.who, THANKS * 64 + i, ware(i), HERE, [0, 1, 2], toy),
    );
  });
  FOLK.forEach((_, p) => {
    for (let cue = CHAT; cue <= SLIDE; cue++) {
      if (cue !== ASK && cue !== THANKS)
        linesOf(p, cue).forEach((_, n) => heard.push(saying(p, cue * 64 + n, ware(-1), HERE, [p], toy)));
    }
  });
  assert.ok(heard.length > 200);
  for (const s of heard) {
    assert.ok(s.length > 4, 'nobody is lost for words');
    assert.ok(!/[{}]|undefined/.test(s), s);
    assert.ok(s.length <= 112, `${s.length}: ${s}`);
    assert.match(s, /^[^a-z]/);
  }
});

test('somebody says by what place it is, or that it is only over there', () => {
  const i = FAVOURS.findIndex(v => v.ask.includes('{at}'));
  const ask = (from: { x: number; z: number }) => saying(FAVOURS[i].who, ASK * 64 + i, ware(i), from, [0], toy);
  assert.match(ask(HERE), / by /);
  assert.match(ask({ x: 180, z: 170 }), /just over there/);
});

test('whoever something is for is called by their name', () => {
  const i = FAVOURS.findIndex(v => v.ask.includes('{to}'));
  assert.ok(saying(FAVOURS[i].who, ASK * 64 + i, ware(i, 1), HERE, [2, 5], toy).includes(FOLK[5].short));
});
