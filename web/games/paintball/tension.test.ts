import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import {
  CALM,
  CAP,
  FALL,
  NEAR,
  RISE,
  dangerWeight,
  gameWeight,
  intensity,
  nearness,
  streakWeight,
} from '../../engine/screen/tension.ts';
import { Tension } from './tension.ts';
import { layersFor, SONGS } from './music.ts';
import { ATTACK_DEFEND, DEFENSE_ONLY, MAP_NAMES, OVER, SOLO, type Settings } from './rules.ts';
import { paintball } from './match.ts';
import { MAPS } from './maps/index.ts';
import type { Own, View } from './protocol.ts';
import { testMatch } from '../../kit/testing/match.ts';
import { loudness } from '../../shared/client/stems.ts';

const clock = (left: number) => gameWeight(left, 300);

test('the game weighs little until the last two minutes, and the last is intense', () => {
  assert.equal(clock(300), 0);
  assert.ok(clock(130) < 0.13);
  assert.ok(intensity(clock(90), 0, 0) > 0.3 && intensity(clock(90), 0, 0) < 0.5);
  assert.ok(intensity(clock(30), 0, 0) > 0.8);
  assert.ok(intensity(clock(10), 0, 0) > 0.94 && intensity(clock(40), 1, 1) === 1);
  for (const total of [180, 300, 480, 600]) {
    for (let t = 1, was = 0; t <= total; t++) {
      const n = gameWeight(total - t, total);
      assert.ok(n >= was && n - was < 0.03, `${total} at ${t}`);
      was = n;
    }
  }
});
test('short attack rounds build to the same finish', () => {
  for (const total of [45, 55]) {
    assert.equal(gameWeight(total, total), 0);
    assert.equal(gameWeight(0, total), 1);
    for (let t = 1; t <= total; t++) assert.ok(gameWeight(t, total) <= gameWeight(t - 1, total));
  }
});
test('a streak and enemies each raise it, but not to the finale before its time', () => {
  assert.equal(intensity(0, 0, 0), CALM);
  assert.ok(streakWeight(3) > 0.5 && streakWeight(9) > streakWeight(3));
  assert.ok(nearness([5, 8, 10]) > nearness([8]) && nearness([8]) > nearness([20]) && nearness([NEAR + 1]) === 0);
  assert.ok(dangerWeight(0.8, 0.8) > 1.4 * dangerWeight(0.8, 0));
  assert.equal(intensity(clock(150), 1, 1), CAP);
});
const own = { ack: 0, me: { x: 0, y: 0, z: 0 }, kit: { streak: 0, grenades: 0, sentries: 0 } } as unknown as Own;
const view = (...far: number[]) =>
  ({
    phase: 'play',
    left: 290,
    mode: 1,
    players: [
      { id: 1, team: SOLO, score: 0 },
      ...far.map((d, i) => ({ id: i + 2, team: SOLO, score: 0, p: [d, 0, 0, 0, 0] })),
    ],
  }) as unknown as View;
test('each player has their own, by who is near them and for how long', () => {
  const t = new Tension({ minutes: 5, mode: 1 } as unknown as Settings, 1);
  let now = 1;
  let most = 0;
  let level = 0;
  const run = (seconds: number, v: View, o = own, safe = false) => {
    for (let i = 0; i < seconds * 30; i++) {
      const n = t.view(v, o, (now += 1 / 30), safe);
      most = Math.max(most, Math.abs(n - level));
      level = n;
    }
    return level;
  };
  const alone = run(40, view(60));
  const met = run(15, view(8, 10));
  const stayed = run(40, view(8, 10));
  const base = run(60, view(8, 10), own, true);
  assert.ok(met > alone + 0.05 && stayed > met + 0.05, `${alone} ${met} ${stayed}`);
  assert.ok(Math.abs(base - alone) < 0.02, 'nothing is felt in a base');
  run(40, view(60), { ...own, kit: { streak: 8, grenades: 0, sentries: 0 } });
  assert.ok(level > alone + 0.15);
  run(60, view(4, 4, 4), { ack: 0 } as Own);
  assert.ok(Math.abs(level - alone) < 0.02, 'nor while out');
  assert.ok(most < 1 / 30 / Math.min(RISE, FALL), 'never a jump');
});
test('overtime is the peak, however long it has left', () => {
  const s = { ...testMatch(paintball, 1).m.settings, minutes: 5 };
  const t = new Tension(s, 1);
  const base = { tick: 0, clock: 0, map: 0, mode: 0, players: [], events: [] };
  let level = 0;
  for (let now = 1; now < 60; now++)
    level = t.view({ ...base, phase: 'play', left: 60, overtime: 1 } as View, { ack: 0 } as Own, now, false);
  assert.ok(level > 0.9, `${level}`);
  const calm = new Tension(s, 1);
  for (let now = 1; now < 60; now++)
    level = calm.view({ ...base, phase: 'play', left: 240 } as View, { ack: 0 } as Own, now, false);
  assert.ok(level < 0.3, `${level}`);
});

test('a side’s own players are no danger', () => {
  const settings = { minutes: 5, mode: 0 } as unknown as Settings;
  const level = (team: number) => {
    const t = new Tension(settings, 1);
    const v = { ...view(6), teams: [0, 0] } as View;
    v.players[0].team = 0;
    v.players[1].team = team;
    let n = 0;
    for (let i = 1; i < 900; i++) n = t.view(v, own, i / 30, false);
    return n;
  };
  assert.ok(level(1) > level(0) + 0.1);
});
for (const song of ['above-the-clouds', 'last-bell', 'first-boat-in'])
  test(`${song} has a quiet pulse at spawn, melody in a skirmish, full band only late`, () => {
    const mix = (level: number) => layersFor(song).map(([from, to]) => loudness({ from, to }, level));
    const [bed, pulse, melody] = mix(CALM);
    assert.equal(bed, 1);
    assert.ok(pulse > 0 && pulse < 0.25);
    assert.equal(melody, 0);
    const fight = mix(intensity(0, 0, dangerWeight(nearness([5, 8]), 1)));
    assert.ok(fight[1] === 1 && fight[2] > 0 && fight[2] < 1);
    assert.deepEqual(mix(CAP), [1, 1, 1, 0]);
    assert.deepEqual(mix(1), [1, 1, 1, 1]);
  });
test('every map has a song with all its files', () => {
  assert.equal(SONGS.length, MAP_NAMES.length);
  for (const s of SONGS) {
    for (const p of [1, 2, 3, 4, 'end'])
      assert.ok(existsSync(new URL(`songs/${s.name}-${p}.mp3`, import.meta.url)), `${s.name}-${p}`);
  }
});
test('a match plays its map’s song to the end, its ending, then the lobby’s', () => {
  for (let map = 0; map < MAPS.length; map++) {
    const t = testMatch(paintball, 2, { map, mode: DEFENSE_ONLY.has(MAP_NAMES[map]) ? ATTACK_DEFEND : 0, minutes: 3 });
    t.tick();
    assert.deepEqual(t.music.cues.at(-1), { ...t.music.cues.at(-1), mode: 'skirmish', seed: map });
    if (map) continue;
    t.until(() => t.m.phase.is('over'), 400);
    const [end, lobby] = t.music.cues.slice(-2);
    assert.deepEqual([end.mode, end.seed, lobby.mode], ['skirmishEnd', map, 'lobby']);
    assert.ok(Math.abs(lobby.start - end.start - OVER) < 1e-6);
  }
});
