import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { Rig, type Frame } from '../../kit/three/rig.ts';
import { sunny } from '../../engine/bake.ts';
import { butterflies } from '../../engine/butterflies.ts';
import { DECOR } from './maps/decor.ts';
import { Kit } from '../../engine/kit.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { pieceOf } from './pieces/index.ts';
import { Roost } from '../../engine/roost.ts';
import { Outdoors, WILDLIFE, type SceneryCue } from '../../engine/scenery.ts';
import { Windup } from '../../engine/windup.ts';
import { overlaps, segment, type World } from '../../engine/world.ts';

/** Butterflies' flowers, by map. */
const beds = Object.fromEntries(Object.entries(DECOR).flatMap(([name, d]) => (d.flowers ? [[name, d.flowers]] : [])));
const map = (name: string) => worldOf(MAPS.findIndex(m => m.name === name));
const smoke = new Rig(() => {});

/** A conservative world-space bound around the posed model, including the
 * wing tips and the wind-up key. A foot resting on a ledge just touches it. */
function clear(w: World, m: Frame, width: number, height: number, depth: number) {
  const span = (i: number) => (Math.abs(m[i]) * width + Math.abs(m[i + 3]) * height + Math.abs(m[i + 6]) * depth) / 2;
  const x = m[9];
  const y = m[10];
  const z = m[11];
  const a = span(0);
  const b = span(1);
  const c = span(2);
  if (overlaps(w, x - a, y - b, z - c, x + a, y + b, z + c)) assert.fail(`${w.name} at ${x}, ${y}, ${z}`);
}

test('the birds lift off in order, ignore a volley and land on the same sill, clear of the roofs', () => {
  for (const [name, kind, from, to, count] of [
    ['Old Town', 'pigeons', [0, 1.7, 26], [0, 14.9, 0.54], 6],
    ['Pirate Cove', 'macaws', [-16, 4, 0], [2.7, 6.8, -29.6], 4],
    ['Harbour Town', 'gulls', [-50, 1.7, -26], [-48.4, 2.3, -36.1], 4],
  ] as const) {
    const w = map(name);
    const hit = segment(w, from[0], from[1], from[2], to[0], to[1], to[2])!;
    const at = [hit.x, hit.y, hit.z];
    const eye = new Vector3(...from);
    const struck = w.boxes[hit.box];
    const b = w.boxes.find(b => b.emit === kind && struck.roost === b.roost)!;
    const roost = new Roost(b, kind);
    let feet: number[] = [];
    const rig = new Rig((m, a, h, d) => {
      clear(w, m, a, h, d);
      if (a === 0.06 && h === 0.082) feet.push(m[10] - (m[4] * h) / 2);
    });
    const draw = (t: number) => {
      feet = [];
      roost.draw(rig, eye, t);
      return feet;
    };
    const perched = draw(0);
    assert.equal(perched.length, count * 2);
    assert.ok(perched.every(y => Math.abs(y - b.y1) < 1e-5));
    roost.startle(
      w.boxes.find(q => q.roost === undefined && !q.deco)!,
      0,
    );
    assert.deepEqual(draw(1), perched);
    roost.startle(struck, 2);
    assert.equal(draw(2.2).filter(y => y > b.y1 + 0.02).length, 2);
    assert.ok(draw(3.8).every(y => y > b.y1 + 2));
    roost.startle(struck, 4);
    for (let i = 0; i < 150; i++) draw(2 + i * 0.048);
    assert.ok(draw(9).every(y => Math.abs(y - b.y1) < 1e-5));
    roost.startle(struck, 12);
    assert.ok(draw(14).every(y => y > b.y1 + 2));
    if (kind === 'gulls') {
      const out = new Outdoors(w, []);
      const heard: string[] = [];
      const strike = (point: number[], t: number) => {
        out.startle(point, [hit.nx, hit.ny, hit.nz], t);
        out.draw(w, { rig: smoke, light: [0, 0, 0, 1] }, smoke, eye, t + 0.02, false, cue => {
          heard.push(cue);
          return true;
        });
      };
      strike([hit.x, hit.y - 0.13, hit.z], 1);
      assert.deepEqual(heard, []);
      strike(at, 2);
      strike(at, 2.1);
      assert.deepEqual(heard, ['cowbell']);
    }
  }
});

test('the first visible launch sounds once, with no calls from the other side of the level or from a missed shot', () => {
  const w = map('Pirate Cove');
  const out = new Outdoors(w, []);
  const eye = new Vector3(-6, 3, -10);
  const at = [2.7, 6.8, -29.5];
  const n = [0, 0, 1];
  const tries: string[] = [];
  const hear: SceneryCue = (cue, x, y, z) => {
    assert.ok(y > 11.7 && z < -29);
    tries.push(cue);
    return x > -2; // The first bird is hidden by a wall.
  };
  const draw = (t: number) => out.draw(w, { rig: smoke, light: [0, 0, 0, 1] }, smoke, eye, t, false, hear);
  out.startle([2.7, 6.8, -30], n, 0);
  draw(0.36);
  assert.deepEqual(tries, []);
  out.startle(at, n, 1);
  out.startle(at, n, 1.05);
  draw(1.26);
  assert.deepEqual(tries, []);
  for (let i = 0; i < 40; i++) draw(1.3 + i * 0.02);
  assert.deepEqual(tries, ['flutter', 'flutter']);
  eye.set(0, 3, 30);
  out.startle(at, n, 12);
  for (let i = 0; i < 10; i++) draw(12.3 + i * 0.08);
  assert.equal(tries.length, 2);
});

test('every map hides a different clockwork toy on a hittable solid, with room for its moving parts', () => {
  const styles = new Set<string>();
  for (const [i, { name }] of MAPS.entries()) {
    const w = worldOf(i);
    const top = w.boxes.find(b => b.emit === 'windup' || b.emit === 'bell')!;
    const toy = Windup.at(w, top);
    assert.ok(toy, name);
    const x = (top.x0 + top.x1) / 2;
    const z = (top.z0 + top.z1) / 2;
    const eye = new Vector3(x + 1, top.y1, z + 2);
    const out = new Outdoors(w, []);
    const sounds: string[] = [];
    const pose = (t: number) => {
      const model: (string | number)[] = [];
      const rig = new Rig((m, a, h, d, c) => {
        if (Math.hypot(m[9] - x, m[10] - top.y1, m[11] - z) < 1) model.push(c, ...m);
      });
      out.draw(w, { rig, light: [0, 0, 0, 1] }, smoke, eye, t, false, cue => {
        sounds.push(cue);
        return true;
      });
      return model;
    };
    const still = pose(1);
    const strike = [x, toy.body.y1, z];
    out.startle([x + 0.6, toy.body.y1, z], [0, 1, 0], 1);
    out.startle([x, toy.body.y1 - 0.006, z], [0, 1, 0], 1);
    out.startle(strike, [0, -1, 0], 1);
    assert.deepEqual(pose(1.2), still, name);
    out.startle(strike, [0, 1, 0], 2);
    assert.notDeepEqual(pose(2.2), still, name);
    pose(2.23);
    out.startle(strike, [0, 1, 0], 3);
    pose(3.2);
    assert.deepEqual(pose(4.8), still, name);
    assert.deepEqual(sounds, ['ratchet']);
    out.startle(strike, [0, 1, 0], 6);
    pose(6.6);
    assert.deepEqual(sounds, ['ratchet'], 'no delayed sound on lowering the scope');
    const colours = new Set<string>();
    const rig = new Rig((m, a, h, d, c) => {
      colours.add(c);
      clear(w, m, a, h, d);
    });
    toy.wind(0);
    for (let j = 0; j < 60; j++) toy.draw(rig, eye, j * 0.045);
    styles.add([...colours].join());
  }
  assert.equal(styles.size, MAPS.length);
});

test('paint spills three pieces of citrus from the near end of a turned counter, which fall and roll away', () => {
  for (const kind of ['citrus-cart', 'packing-bench']) {
    const k = new Kit({ name: kind, w: 20, d: 20 });
    k.zone(7, 0, 7, 3, 3);
    k.placed(0, 0, 0, 1, () => pieceOf(kind).build(k));
    const w = k.done();
    const b = w.boxes.find(b => b.emit === 'citrus')!;
    const out = new Outdoors(w, []);
    const taps: number[] = [];
    const fruit = (t: number) => {
      const p: Vector3[] = [];
      const rig = new Rig((m, _a, _h, _d, c) => {
        if (c === '#ffdc35' || c === '#ff8518') p.push(new Vector3(m[9], m[10], m[11]));
      });
      out.draw(w, { rig, light: [0, 0, 0, 1] }, smoke, new Vector3(7, 2, 2), t, false, (cue, _x, y) => {
        assert.equal(cue, 'fruitTap');
        taps.push(y);
        return true;
      });
      return p;
    };
    out.startle([b.x1, b.y1 - 0.2, 1.3], [1, 0, 0], 0);
    out.startle([b.x1, b.y1 - 0.2, 1.3], [1, 0, 0], 0.08);
    const start = fruit(0.1);
    const up = fruit(0.25);
    assert.deepEqual(taps, []);
    for (let i = 6; i < 36; i++) fruit(i / 20);
    const down = fruit(1.8);
    assert.equal(taps.length, 1);
    assert.ok(taps[0] > 0 && taps[0] < 0.35);
    assert.equal(start.length, 3);
    assert.ok(start.every((p, j) => p.z > 0.5 && p.y > b.y1 && up[j].y > p.y));
    assert.ok(down.every(p => p.y > 0 && p.y < 0.35 && (p.z > b.z1 || p.x > b.x1)));
    assert.deepEqual(fruit(2.3), []);
  }
});

test('a burst of leaves or blossom comes from the painted face, with a limit of four simultaneous bursts', () => {
  const k = new Kit({ name: 'grove', w: 20, d: 20 });
  k.zone(7, 0, 7, 3, 3);
  for (let i = 0; i < 5; i++)
    k.off(1, 1, 1, i % 2 ? '#4c9a48' : '#f6b3c6', -4 + i * 2, 4, 0, {
      breeze: 0.2,
      emit: i % 2 ? undefined : 'blossom',
    });
  k.off(1, 1, 1, '#777777', 6, 4, 0);
  const w = k.done();
  const out = new Outdoors(w, []);
  const petals = (t: number) => {
    const visible: number[] = [];
    const rig = new Rig((m, _a, _h, _d, c) => {
      if (['#4c9a48', '#a5ce51', '#f6b3c6', '#ffecf1'].includes(c)) visible.push(m[11]);
    });
    out.draw(w, { rig, light: [0, 0, 0, 1] }, smoke, new Vector3(0, 2, 9), t, false);
    return visible;
  };
  for (const x of [6, -4, -4]) out.startle([x, 4.4, 0.5], [0, 0, 1], 0);
  assert.equal(petals(0.2).length, 8);
  for (const x of [-2, 0, 2, 4]) out.startle([x, 4.4, 0.5], [0, 0, 1], 0.2);
  const spread = petals(0.6);
  assert.equal(spread.length, 32);
  assert.ok(spread.every(z => z > 0.5));
  // Nothing drew for longer than the lifetime of all four bursts.
  out.startle([4, 4.4, 0.5], [0, 0, 1], 3);
  assert.equal(petals(3.2).length, 8);
  assert.deepEqual(petals(5.6), []);
});

test('a butterfly visits both flower heads in sunshine, stays low and clears the scenery even on a downstroke', () => {
  for (const [name, pairs] of Object.entries(beds)) {
    const w = map(name);
    for (const [from, to] of pairs) {
      const spot = `${name} at ${from}`;
      const eye = new Vector3(from[0] + 3, from[1] + 1, from[2]);
      for (const [x, y, z] of [from, to]) {
        assert.ok(
          w.boxes.some(
            b =>
              b.deco &&
              Math.abs((b.x0 + b.x1) / 2 - x) < 0.01 &&
              Math.abs(b.y1 - y) < 0.001 &&
              Math.abs((b.z0 + b.z1) / 2 - z) < 0.01,
          ),
          spot,
        );
      }
      let boxes = 0;
      let first = 0;
      let second = 0;
      let high = 0;
      const rig = new Rig((m, width, h, d) => {
        clear(w, m, width, h, d);
        if (boxes++) return; // The body is the first box.
        assert.ok(sunny(w, m[9], m[10], m[11]), spot);
        if (Math.hypot(m[9] - from[0], m[11] - from[2]) < 0.01) first++;
        if (Math.hypot(m[9] - to[0], m[11] - to[2]) < 0.01) second++;
        high = Math.max(high, m[10] - Math.max(from[1], to[1]));
      });
      for (let i = 0; i < 240; i++) {
        boxes = 0;
        butterflies(pairs, rig, eye, i * 0.05);
        assert.ok(boxes > 0 && boxes <= 24, spot);
      }
      assert.ok(first > 20 && second > 20 && high > 0.3 && high < 0.6, spot);
    }
  }
});

test('the butterfly fades at both ends of viewing distance and rests at night', () => {
  const w = map('Old Town');
  const out = new Outdoors(w, []);
  const [from, , [fore]] = beds[w.name][0];
  const body = new Vector3();
  const eye = new Vector3(...from);
  eye.x += 4;
  butterflies(
    beds[w.name],
    new Rig(m => {
      if (!body.lengthSq()) body.set(m[9], m[10], m[11]);
    }),
    eye,
    1,
  );
  const width = (dx: number, night = false) => {
    let size = 0;
    const rig = new Rig((m, a, _h, _d, c) => {
      if (c === fore) size += a * Math.hypot(m[0], m[1], m[2]);
    });
    out.draw(w, { rig, light: [0, 0, 0, 1] }, smoke, eye.set(body.x + dx, body.y, body.z), 1, night);
    return size;
  };
  const full = width(3);
  assert.ok(full > 0 && width(1.5) < full && width(11) < full);
  assert.equal(width(0) + width(13) + width(3, true), 0);
});

test('nearby scenery, a sprung toy, fish, a bell discovery and four paint bursts fit the wildlife batch', () => {
  for (const [i, { name }] of MAPS.entries()) {
    const w = worldOf(i);
    const wheels = [...new Set(w.boxes.map(b => b.axle).filter(a => a?.kind === 'wheel'))];
    const out = new Outdoors(
      w,
      wheels.map(motion => ({ motion: motion! })),
    );
    const top = w.boxes.find(b => b.emit === 'windup' || b.emit === 'bell')!;
    const x = (top.x0 + top.x1) / 2;
    const z = (top.z0 + top.z1) / 2;
    const toy = Windup.at(w, top)!;
    if (top.emit === 'bell') out.sparkle(top, 0);
    let n = 0;
    const rig = new Rig(() => n++);
    const eye = new Vector3();
    for (const t of [0.22, 1.1, 2.15, 3.1, 7.6, 14.6]) {
      out.startle([x, toy.body.y1, z], [0, 1, 0], t - 0.2);
      const sample = (x: number, z: number) => {
        n = 0;
        out.draw(w, { rig, light: [0, 0, 0, 1] }, smoke, eye.set(x, 2, z), t, false);
        assert.ok(n + 32 <= WILDLIFE, `${name} at ${x}, ${z} needs ${n + 32} boxes`);
      };
      sample(x + 1, z);
      for (const [[x, , z]] of beds[name] ?? []) sample(x + 2, z);
      for (let x = -w.w / 2; x < w.w / 2; x += 20) {
        for (let z = -w.d / 2; z < w.d / 2; z += 20) sample(x, z);
      }
    }
  }
});
