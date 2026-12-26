import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { doodleDash, type DoodleDashMatch } from './match.ts';
import * as G from './rules.ts';
import { SPECTATOR } from '../../shared/protocol.ts';
import { testMatch } from '../../kit/testing/match.ts';

const start = (people = 2, settings: Partial<G.Settings> = {}, seed = 7) =>
  testMatch<DoodleDashMatch>(doodleDash, people, { robots: 0, ...settings }, { seed });

describe('Doodle Dash rules helpers', () => {
  test('masks words preserving spaces and hyphens', () => {
    assert.equal(G.buildMask('ice cream', new Set()), '___ _____');
    assert.equal(G.buildMask('ice cream', new Set([0, 4])), 'i__ c____');
    assert.equal(G.buildMask('yo-yo', new Set([0])), 'y_-__');
    assert.deepEqual(G.wordLengths('hot air balloon'), [3, 3, 7]);
  });

  test('detects close guesses without matching exact or distant words', () => {
    assert.equal(G.isCloseGuess('aple', 'apple'), true);
    assert.equal(G.isCloseGuess('apples', 'apple'), true);
    assert.equal(G.isCloseGuess('apple', 'apple'), false);
    assert.equal(G.isCloseGuess('banana', 'apple'), false);
    assert.equal(G.isCloseGuess('elphant', 'elephant'), true);
    assert.equal(G.isCloseGuess('elefant', 'elephant'), true);
  });
});

describe('Doodle Dash match', () => {
  test('drawer gets 3 choices; guessers and spectators see no secrets', () => {
    const t = start(3, { robots: 0 });
    const v = t.view() as G.View;
    assert.equal(v.phase, 'choose');
    const drawerId = v.drawer;
    const guesserId = t.people.find(p => p.id !== drawerId)!.id;

    const drawerOwn = t.own(drawerId) as G.Own;
    const guesserOwn = t.own(guesserId) as G.Own;
    const specOwn = t.own(SPECTATOR) as G.Own;

    assert.equal(drawerOwn.choices?.length, 3);
    assert.equal(drawerOwn.word, null);
    assert.equal(guesserOwn.choices, null);
    assert.equal(guesserOwn.word, null);
    assert.deepEqual(specOwn, { ack: 0, word: null, choices: null, close: 0, closeWord: '' });

    // Drawer picks choice 1
    const chosen = drawerOwn.choices![1];
    t.input(drawerId, { a: 'pick', i: 1 });
    const pv = t.view() as G.View;
    assert.equal(pv.phase, 'play');
    assert.equal((t.own(drawerId) as G.Own).word, chosen);
    assert.equal((t.own(guesserId) as G.Own).word, null);
    assert.equal((t.own(SPECTATOR) as G.Own).word, null);
    assert.ok(!pv.mask.includes(chosen), 'mask must not expose full word at start');
  });

  test('only the drawer can draw, fill, undo, and clear', () => {
    const t = start(2, { robots: 0 });
    const drawerId = (t.view() as G.View).drawer;
    const otherId = t.people.find(p => p.id !== drawerId)!.id;
    t.input(drawerId, { a: 'pick', i: 0 });

    // Non-drawer draw is ignored
    t.input(otherId, { a: 'draw', id: 1, c: 2, w: 1, p: [10, 10, 50, 50] });
    assert.equal((t.view() as G.View).draw.length, 0);

    // Drawer draws a stroke and appends to it
    t.input(drawerId, { a: 'draw', id: 1, c: 2, w: 1, p: [10, 10, 50, 50] });
    t.input(drawerId, { a: 'draw', id: 1, c: 2, w: 1, p: [80, 90] });
    let v = t.view() as G.View;
    assert.equal(v.draw.length, 1);
    assert.equal(v.draw[0].t, 's');
    assert.deepEqual(v.draw[0].p, [10, 10, 50, 50, 80, 90]);

    // Drawer fills
    t.input(drawerId, { a: 'fill', c: 4, x: 200, y: 200 });
    v = t.view() as G.View;
    assert.equal(v.draw.length, 2);
    assert.equal(v.draw[1].t, 'f');

    // Undo removes fill and bumps drawRev
    const revBefore = v.drawRev;
    t.input(drawerId, { a: 'undo' });
    v = t.view() as G.View;
    assert.equal(v.draw.length, 1);
    assert.equal(v.drawRev, revBefore + 1);

    // Clear empties canvas and bumps drawRev
    t.input(drawerId, { a: 'clear' });
    v = t.view() as G.View;
    assert.equal(v.draw.length, 0);
    assert.equal(v.drawRev, revBefore + 2);
  });

  test('guessing scores points, close guesses stay private, and all-guessed ends turn early', () => {
    const t = start(3, { robots: 0, time: 60 });
    const drawerId = (t.view() as G.View).drawer;
    const guessers = t.people.filter(p => p.id !== drawerId).map(p => p.id);
    t.input(drawerId, { a: 'pick', i: 0 });
    const word = (t.own(drawerId) as G.Own).word!;

    // Close guess stays private
    const closeAttempt = word.slice(0, -1) + (word.endsWith('z') ? 'a' : 'z');
    t.input(guessers[0], { a: 'guess', text: closeAttempt });
    const own0 = t.own(guessers[0]) as G.Own;
    assert.equal(own0.close, 1);
    assert.equal(own0.closeWord, closeAttempt);
    assert.ok(!(t.view() as G.View).chat.some(m => m.text === closeAttempt), 'close guess must not leak to chat');

    // Drawer cannot spoil the word in chat
    t.input(drawerId, { a: 'guess', text: `it is ${word}` });
    assert.ok(!(t.view() as G.View).chat.some(m => m.text.includes(word)), 'drawer cannot leak word');

    // First guesser guesses right
    t.run(0.5);
    t.input(guessers[0], { a: 'guess', text: word.toUpperCase() });
    let v = t.view() as G.View;
    assert.equal(v.phase, 'play');
    const p0 = v.players.find(p => p.id === guessers[0])!;
    const pd = v.players.find(p => p.id === drawerId)!;
    assert.equal(p0.guessed, true);
    assert.ok(p0.score > 400);
    assert.ok(pd.score > 50);

    // Second guesser guesses right -> everyone guessed -> reveal!
    t.input(guessers[1], { a: 'guess', text: word });
    v = t.view() as G.View;
    assert.equal(v.phase, 'reveal');
    assert.equal(v.mask, word);
  });

  test('progressive hints reveal letters during play', () => {
    const t = start(2, { robots: 0, time: 60, hints: 2 });
    const drawerId = (t.view() as G.View).drawer;
    t.input(drawerId, { a: 'pick', i: 0 });
    const before = (t.view() as G.View).mask;
    const blanksBefore = [...before].filter(c => c === '_').length;

    t.run(45);
    const after = (t.view() as G.View).mask;
    const blanksAfter = [...after].filter(c => c === '_').length;
    if (blanksBefore >= 3) {
      assert.ok(blanksAfter < blanksBefore, `expected hints to reduce blanks (${blanksBefore} -> ${blanksAfter})`);
    }
  });

  test('robots pick a sketchable word, draw it, and guess', () => {
    const t = start(1, { robots: 2, time: 45, rounds: 2 });
    // First turn is human; let them pick and wait for robot guessers
    const v0 = t.view() as G.View;
    if (v0.drawer === t.people[0].id) {
      t.input(v0.drawer, { a: 'pick', i: 0 });
      t.input(v0.drawer, { a: 'draw', id: 1, c: 11, w: 1, p: [100, 100, 300, 300] });
    }
    // Advance until a robot becomes drawer
    assert.ok(
      t.until(() => (t.view() as G.View).drawer < 0 && (t.view() as G.View).phase === 'play', 80),
      'robot takes a turn drawing',
    );
    t.run(4);
    assert.ok((t.view() as G.View).draw.length > 0, 'robot draws strokes on canvas');
  });

  test('completes all rounds and produces a result', () => {
    const t = start(2, { robots: 0, rounds: 2, time: 45 });
    assert.ok(
      t.until(() => t.over, 300),
      'match finishes cleanly',
    );
    assert.ok(t.m.result && t.m.result.length > 0);
  });
});
