import test from 'node:test';
import assert from 'node:assert/strict';
import { Ambience, type Heard } from '../../engine/ambience.ts';
import { Kit } from '../../engine/kit.ts';
import { freight } from '../../engine/land.ts';
import { buildLevel } from './level.ts';
import { MAPS } from './maps/index.ts';
import { shot, stepBall } from './physics.ts';
import { EYE, RIFLE } from './rules.ts';
import { worldNamed } from './testing.ts';
import { random } from '../../shared/music.ts';

const valley = MAPS.find(m => m.level.surroundings?.base === 'valley')!.level.surroundings!;
const ear = { x: 0, y: 1.65, z: 0, yaw: 0 };
/** Everything heard over some minutes of frames, with the second each began. */
function listen(a: Ambience, minutes: number, night = false, at = ear, clock = (t: number) => t) {
  const out: (Heard & { t: number })[] = [];
  for (let i = 0; i < minutes * 3600; i++) a.tick(1 / 60, at, night, clock(i / 60), h => out.push({ ...h, t: i / 60 }));
  return out;
}
/** Nothing sounds again sooner than `least` seconds after the last, nor later than `most`. */
function spaced(l: { t: number }[], least: number, most = Infinity) {
  for (let i = 1; i < l.length; i++) {
    const gap = l[i].t - l[i - 1].t;
    assert.ok(gap >= least - 1e-6 && gap <= most + 1e-6, `${gap} s apart`);
  }
}
function yard(build: (k: Kit) => void) {
  const k = new Kit({ name: 't', w: 120, d: 120 });
  k.zone(50, 0, 50, 3, 3);
  build(k);
  return k.done();
}

test('paint on a bell rings it from its middle, and not again at once', () => {
  const w = yard(k => {
    k.box(0.9, 0.8, 0.9, '#d9a441', 10, 9.25, -4, { voice: 'bell' });
    k.box(2, 2, 2, '#888', -10, 0, 0);
  });
  const a = new Ambience(w);
  assert.equal(a.ring([-9, 1, 0], 100), undefined);
  assert.equal(a.ring([10, 8.9, -4], 100), undefined);
  // As the server sends it: on a face, to the millimetre.
  assert.deepEqual(a.ring([9.55, 9.613, -4.2], 100), { voice: 'bell', x: 10, y: 9.65, z: -4, loud: 1.5 });
  assert.equal(a.ring([10.45, 9.3, -3.8], 100.5), undefined);
  assert.equal(a.ring([10, 10.05, -4], 100.7)?.voice, 'bell');
  assert.deepEqual(listen(a, 2), []);
});

test('a bell rings by its own clock, with no frames drawn, and each bell for itself', () => {
  const w = yard(k => {
    k.box(0.9, 0.8, 0.9, '#d9a441', 10, 9.25, -4, { voice: 'bell' });
    k.box(0.9, 0.8, 0.9, '#d9a441', -10, 9.25, 4, { voice: 'bell' });
  });
  const a = new Ambience(w);
  const one = [10, 9.6, -4.46];
  const other = [-10, 9.6, 3.54];
  // A hidden tab, or a field that is not drawn: nothing ticks, and every hit far enough apart still rings.
  for (const now of [0, 1, 2, 3]) assert.equal(a.ring(one, now)?.x, 10, `at ${now}`);
  // The other is not held back by the first having just rung.
  assert.equal(a.ring(other, 3.1)?.x, -10);
  assert.equal(a.ring(one, 3.1), undefined);
  assert.equal(a.ring(other, 3.2), undefined);
});

test('paint on a duck quacks it, and again a moment later, and one only drawn answers for whatever paint lands inside it', () => {
  const w = yard(k => {
    k.off(0.2, 0.2, 0.24, '#ffd84a', 10, 0, -4, { voice: 'quack' });
    k.deco(6, 0.5, 4, '#fff', -10, 0, 0, { hide: true, voice: 'quack' });
    k.box(0.9, 0.8, 0.9, '#d9a441', 10, 9.25, -4, { voice: 'bell' });
  });
  const a = new Ambience(w);
  assert.deepEqual(a.ring([10.1, 0.12, -4.1], 50), { voice: 'quack', x: 10, y: 0.1, z: -4, loud: 0.2 });
  assert.equal(a.ring([10.1, 0.2, -4], 50.2), undefined);
  assert.equal(a.ring([10.1, 0.2, -4], 50.4)?.voice, 'quack');
  // The bell above it is not held back by the duck, nor the duck by the bell.
  assert.equal(a.ring([10, 9.6, -4.46], 50.45)?.voice, 'bell');
  assert.equal(a.ring([9.9, 0.05, -4], 50.8)?.voice, 'quack');
  // Paint on the ground among the parade sets it off; paint beside it does not.
  assert.deepEqual(a.ring([-12.5, 0, 1.5], 51), { voice: 'quack', x: -10, y: 0.25, z: 0, loud: 0.2 });
  assert.equal(a.ring([-13.5, 0, 0], 52), undefined);
  // Ducks only answer paint.
  assert.deepEqual(listen(a, 2), []);
});

test('the lute and a sheep are heard only from near by, every so often', () => {
  const w = yard(k => {
    k.off(4, 0.5, 3, '#7a5232', 0, 0, -8, { voice: 'lute' });
    k.off(0.3, 0.3, 0.6, '#fff', 12, 0.5, 0, { voice: 'baa' });
  });
  const near = listen(new Ambience(w, random(4)), 10);
  const lute = near.filter(h => h.voice === 'lute');
  const baa = near.filter(h => h.voice === 'baa');
  assert.equal(lute.length + baa.length, near.length);
  assert.ok(lute.length > 50 && lute.length < 100, `${lute.length} tunes`);
  assert.ok(baa.length > 30 && baa.length < 67, `${baa.length} bleats`);
  spaced(lute, 6, 12);
  spaced(baa, 9, 20);
  for (const h of near) assert.ok(h.side === undefined && h.loud === 0.2);
  assert.deepEqual(listen(new Ambience(w, random(4)), 5, false, { ...ear, x: -40, z: 40 }), []);
});

test('the piano and a creaking sign are heard only from near by, every few seconds', () => {
  const w = yard(k => {
    k.off(1.5, 1.3, 0.7, '#5b3a22', 0, 0, -8, { voice: 'piano' });
    k.deco(1, 0.5, 0.1, '#fff', 20, 3, 0, { voice: 'creak' });
  });
  const near = listen(new Ambience(w, random(3)), 5);
  const piano = near.filter(h => h.voice === 'piano');
  const creak = near.filter(h => h.voice === 'creak');
  assert.equal(piano.length + creak.length, near.length);
  assert.ok(piano.length > 25 && piano.length < 60, `${piano.length} riffs`);
  assert.ok(creak.length > 15 && creak.length < 50, `${creak.length} creaks`);
  spaced(piano, 5);
  spaced(creak, 5);
  for (const h of near) assert.ok(h.side === undefined && h.loud <= 0.2);
  assert.deepEqual({ ...piano[0], t: 0 }, { voice: 'piano', x: 0, y: 0.65, z: -8, loud: 0.2, t: 0 });
  // From across the map there is neither, and walking up there soon is.
  const a = new Ambience(w, random(3));
  const far = { ...ear, x: -40, z: 30 };
  assert.deepEqual(listen(a, 5, false, far), []);
  assert.ok(listen(a, 1 / 20, false, ear).length);
});

test('wind now and then from either side, a coyote only at night, and neither at a place', () => {
  const level = {
    name: 't',
    w: 80,
    d: 80,
    pieces: [
      { piece: 'hill-zone', x: 0, z: 0 },
      { piece: 'ambience', x: 30, z: 0 },
    ],
  };
  const w = buildLevel(level);
  const day = listen(new Ambience(w, random(5)), 20);
  const night = listen(new Ambience(w, random(5)), 20, true);
  assert.ok(day.every(h => h.voice !== 'coyote'));
  for (const [all, voice, least, low, high] of [
    [day, 'wind', 24, 20, 50],
    [night, 'wind', 24, 20, 50],
    [night, 'coyote', 45, 12, 27],
    [night, 'whistle', 70, 9, 17],
  ] as const) {
    const l = all.filter(h => h.voice === voice);
    assert.ok(l.length >= low && l.length <= high, `${voice} ${l.length} times in 20 minutes`);
    spaced(l, least);
    for (const h of l) assert.ok(h.side !== undefined && Math.abs(h.side) <= 0.8 && h.loud >= 0.6 && h.loud <= 1);
  }
  // The coyote is where the piece is: to the right of someone who looks north, and to the left when they turn round.
  assert.ok(night.filter(h => h.voice === 'coyote').every(h => h.side! > 0.7));
  assert.ok(
    listen(new Ambience(w, random(5)), 5, true, { ...ear, yaw: Math.PI })
      .filter(h => h.voice === 'coyote')
      .every(h => h.side! < -0.7),
  );
  assert.ok(new Set(day.map(h => Math.sign(h.side!))).size > 1);
  assert.deepEqual(listen(new Ambience(buildLevel({ ...level, pieces: level.pieces.slice(0, 1) })), 5, true), []);
});

test('with a train beyond the fence the whistle is its own, as it comes out of hiding', () => {
  const level = {
    name: 't',
    w: 80,
    d: 80,
    surroundings: { ...valley, features: [{ kind: 'train' as const, x: 8, z: -205, l: 190, h: 18 }] },
    pieces: [
      { piece: 'hill-zone', x: 0, z: 0 },
      { piece: 'ambience', x: 0, z: 0 },
    ],
  };
  const w = buildLevel(level);
  const blows = listen(new Ambience(w, random(7)), 10).filter(h => h.voice === 'whistle');
  // It is half way over when a match begins, so the first is on its way back.
  assert.equal(blows.length, 10);
  for (const [i, h] of blows.entries()) {
    const f = freight(h.t, 190);
    const before = freight(h.t - 3, 190);
    assert.ok(!f.hid && before.hid && Math.abs(Math.abs(f.at) - 145) < 0.5, `${h.t}: ${f.at}`);
    assert.equal(f.dir, i % 2 ? 1 : -1);
    // From the end it comes in at.
    assert.equal(Math.sign(h.side!), -f.dir);
    if (i) assert.ok(Math.abs(h.t - blows[i - 1].t - 60) < 0.05);
  }
  // For anyone whose scenery stands still it never comes, and never blows.
  assert.ok(listen(new Ambience(w, random(7)), 5, false, ear, () => 0).every(h => h.voice !== 'whistle'));
  const silenced = buildLevel({
    ...level,
    pieces: [level.pieces[0], { piece: 'ambience', x: 0, z: 0, set: { whistle: false } }],
  });
  assert.ok(listen(new Ambience(silenced, random(7)), 5).every(h => h.voice !== 'whistle'));
});

test('a turned train whistles from the end it comes in at', () => {
  // Turned a quarter it runs north to south, turned half round east to west. Looking west, the right ear is to the
  // north.
  for (const [x, z, turn, yaw, sign] of [
    [-205, 8, 1, Math.PI / 2, 1],
    [8, -205, 2, 0, 1],
    [205, -8, 3, Math.PI / 2, -1],
  ] as const) {
    const level = {
      name: 't',
      w: 80,
      d: 80,
      surroundings: { ...valley, features: [{ kind: 'train' as const, x, z, l: 190, h: 18, turn }] },
      pieces: [
        { piece: 'hill-zone', x: 0, z: 0 },
        { piece: 'ambience', x: 0, z: 0 },
      ],
    };
    const blows = listen(new Ambience(buildLevel(level), random(7)), 5, false, { ...ear, yaw }).filter(
      h => h.voice === 'whistle',
    );
    assert.equal(blows.length, 5, `turn ${turn}`);
    for (const h of blows) assert.equal(Math.sign(h.side!), sign * freight(h.t, 190).dir, `turn ${turn} at ${h.t}`);
  }
});

test('paint on a cowbell or an alphorn sounds it, the horn on its own note, each held back only by its own length', () => {
  const w = yard(k => {
    k.deco(0.3, 0.4, 0.3, '#c9a24a', 4, 1, 0, { voice: 'cowbell' });
    k.off(0.6, 0.6, 3, '#8c5a35', -4, 0, 0, { voice: 'alphorn', note: 4 });
  });
  const a = new Ambience(w);
  const bell = [4, 1.2, 0.15];
  const horn = [-4, 0.3, 1.5];
  assert.deepEqual(a.ring(bell, 10), { voice: 'cowbell', x: 4, y: 1.2, z: 0, loud: 0.7 });
  assert.equal(a.ring(bell, 10.1), undefined);
  assert.equal(a.ring(bell, 10.3)?.voice, 'cowbell');
  assert.deepEqual(a.ring(horn, 10.3), { voice: 'alphorn', x: -4, y: 0.3, z: 0, loud: 1.3, note: 4 });
  // Not again while its note still sounds.
  assert.equal(a.ring(horn, 11), undefined);
  assert.equal(a.ring(horn, 11.5)?.note, 4);
  assert.deepEqual(listen(a, 2), []);
});

test("a cow's bell, only drawn, rings when paint lands on her just behind it", () => {
  for (const pose of ['standing', 'grazing', 'lying']) {
    const w = buildLevel({
      name: 't',
      w: 80,
      d: 80,
      pieces: [
        { piece: 'hill-zone', x: 30, z: 30 },
        { piece: 'cow', x: 0, z: 0, set: { pose } },
      ],
    });
    const bell = w.boxes.find(b => b.voice === 'cowbell')!;
    const block = w.boxes.find(b => !b.deco && b.x0 < 0 && b.x1 > 0 && b.z1 < bell.z1)!;
    assert.ok(bell.deco && block, pose);
    const a = new Ambience(w);
    const mid = (bell.y0 + bell.y1) / 2;
    // Shot from in front of her: through the bell and on to her chest.
    assert.equal(a.ring([0, Math.min(mid, block.y1 - 0.01), block.z1], 10)?.voice, 'cowbell', pose);
    // Not paint on her flank, or on the grass a stride ahead.
    assert.equal(a.ring([block.x1, 0.7, -0.4], 12), undefined, pose);
    assert.equal(a.ring([0, 0, bell.z1 + 1], 13), undefined, pose);
  }
});

test('a marmot whistles now and then by day to someone near by, and never at night', () => {
  const w = yard(k => {
    k.deco(0.4, 0.4, 0.4, '#a0784a', 12, 0, 0, { hide: true, voice: 'marmot' });
  });
  const day = listen(new Ambience(w, random(4)), 20);
  assert.ok(day.length >= 20 && day.length <= 55, `${day.length} whistles in 20 minutes`);
  spaced(day, 22);
  for (const h of day) assert.ok(h.voice === 'marmot' && h.side === undefined && h.x === 12);
  assert.deepEqual(listen(new Ambience(w, random(4)), 10, true), []);
  assert.deepEqual(listen(new Ambience(w, random(4)), 10, false, { ...ear, x: -30, z: 20 }), []);
});

test('the herd and the eagle are heard by day, the owl by night, and none on a map that has not asked for them', () => {
  const level = {
    name: 't',
    w: 80,
    d: 80,
    pieces: [
      { piece: 'hill-zone', x: 0, z: 0 },
      {
        piece: 'ambience',
        x: -30,
        z: 0,
        set: { wind: false, coyote: false, whistle: false, herd: true, eagle: true, owl: true },
      },
    ],
  };
  const w = buildLevel(level);
  const day = listen(new Ambience(w, random(6)), 30);
  const night = listen(new Ambience(w, random(6)), 30, true);
  assert.ok(night.every(h => h.voice === 'owl') && day.every(h => h.voice !== 'owl'));
  for (const [all, voice, least, low, high] of [
    [day, 'herd', 34, 25, 55],
    [day, 'eagle', 85, 9, 22],
    [night, 'owl', 38, 22, 50],
  ] as const) {
    const l = all.filter(h => h.voice === voice);
    assert.ok(l.length >= low && l.length <= high, `${voice} ${l.length} times in 30 minutes`);
    spaced(l, least);
    for (const h of l) assert.ok(h.side !== undefined && Math.abs(h.side) <= 0.8 && h.loud <= 1);
  }
  // The herd and the owl are on the side of the map the piece is, to the left of someone looking north; the eagle
  // wheels about.
  assert.ok([...day, ...night].filter(h => h.voice !== 'eagle').every(h => h.side! < -0.7));
  assert.ok(new Set(day.filter(h => h.voice === 'eagle').map(h => Math.sign(h.side!))).size > 1);
  const unasked = buildLevel({
    ...level,
    pieces: [level.pieces[0], { piece: 'ambience', x: -30, z: 0, set: { wind: false, coyote: false, whistle: false } }],
  });
  assert.deepEqual(listen(new Ambience(unasked), 5), []);
});

test('falling water hushes on without a break to anyone within earshot, and stops for someone who walks away', () => {
  const w = yard(k => {
    k.deco(2, 1, 1, '#fff', 0, 0, -10, { hide: true, voice: 'falls' });
  });
  const near = listen(new Ambience(w, random(2)), 1);
  // Each lasts 3.4 s, so there is always one sounding.
  assert.ok(near[0].t < 2.7 && near.length >= 22);
  for (let i = 1; i < near.length; i++) assert.ok(near[i].t - near[i - 1].t < 3);
  assert.ok(near.every(h => h.side === undefined && h.z === -10));
  assert.deepEqual(listen(new Ambience(w, random(2)), 1, true, { ...ear, z: 30 }), []);
});

test('a rifle shot from either end of the promenade rings the bee in Skyline Gardens', () => {
  const w = worldNamed('Skyline Gardens');
  for (const z of [-24, 24]) {
    const b = shot(0, EYE, z, z < 0 ? Math.PI : 0, Math.atan2(16 - EYE, 24), 1, 1, RIFLE);
    let hit;
    do hit = stepBall(w, b);
    while (!hit);
    assert.ok(hit !== 'gone');
    const heard = new Ambience(w, random(7)).ring([hit.x, hit.y, hit.z], 1);
    assert.equal(heard?.voice, 'bell');
  }
});
