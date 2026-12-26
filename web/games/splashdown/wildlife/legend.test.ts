import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../../../shared/protocol.ts';
import { cast } from '../../../engine/world.ts';
import { isGold } from '../gear.ts';
import type { Stage } from '../parts.ts';
import { unask, wanted } from '../sound/moments.ts';
import { REACT } from './herds.ts';
import { legendShow } from './legend-show.ts';
import { Fable } from './legend.ts';
import { LEGENDS, RING, WIND } from './legends.ts';
import { can, cellAt, floorAt } from './land.ts';
import { L, W, setup } from './trial.ts';
import { CHARGE, HIDE, HURL, SPOUT, STAMP, WARN, YIELD, newAt, where } from './way.ts';

const ALL = LEGENDS.map((k, i) => ({ k, i }));
const FIGHTS = ALL.filter(q => !q.k.shy);
const FOOT = FIGHTS.filter(q => q.k.leaves !== 'flies');
const ATTACKS = [STAMP, HURL, SPOUT, CHARGE, WARN];
/** One legend, and somebody who is not anywhere near it yet. */
function meet(kind: number, seed = 1) {
  const s = setup([], seed);
  const f = new Fable(Object.assign(s.host, { disarm: () => ({ kind: 'rifle', n: 9 }) }), s.w, kind);
  const go = (seconds: number, each?: () => void) => {
    for (let i = 0; i < Math.round(seconds / TICK) && !f.gone; i++) {
      s.state.ticks++;
      s.w.tick();
      f.tick();
      each?.();
    }
  };
  /** Stands somebody about `d` metres from it, on the ground. */
  const stand = (d: number, turn = 0) => {
    for (let i = 0; i < 16; i++) {
      const a = turn + i * 0.4;
      const x = f.at.x + Math.sin(a) * d;
      const z = f.at.z + Math.cos(a) * d;
      if (
        can(L, { wide: 0, tall: 20, step: 1, wade: 2 }, cellAt(L, x, z)) &&
        (f.k.leaves === 'flies' || Math.abs(floorAt(L, x, z) - f.at.y) < 2)
      ) {
        s.put(x, z);
        return true;
      }
    }
    return false;
  };
  const splat = (n: number) => {
    for (let i = 0; i < n; i++) f.hit(s.p, [f.at.x, f.at.y + 1, f.at.z]);
  };
  return { ...s, f, go, stand, splat };
}

test('each legend is at home on ground it can stand on, whichever of its homes that is', () => {
  for (const { k, i } of ALL) {
    for (let seed = 1; seed < 7; seed++) {
      const { f } = meet(i, seed);
      if (k.leaves !== 'flies')
        assert.ok(can(L, k.needs, cellAt(L, f.at.x, f.at.z)), `${k.name} at ${f.at.x}, ${f.at.z}`);
    }
  }
});
test('there is only ever one whose home the first circle the ring closes to takes in', () => {
  const s = setup([]);
  for (const [x, z] of [
    [-210, 0],
    [-180, -150],
    [200, 170],
    [-90, -20],
    [20, 160],
  ]) {
    for (let i = 0; i < 6; i++) {
      const host = { ...s.host, ring: { stages: [{}, { x, z, r: 90 }] } } as unknown as typeof s.host;
      const { k } = new Fable(host, s.w);
      assert.ok(
        k.homes.some(h => Math.hypot(h[0] - x, h[1] - z) < 90),
        `${k.name} for ${x}, ${z}`,
      );
    }
  }
});
test('it leaves alone whoever leaves it alone', () => {
  for (const { k, i } of FIGHTS) {
    const { f, go, stand, p } = meet(i, 2);
    go(1, () => {});
    stand(k.near + 9);
    let off = Infinity;
    go(30, () => {
      off = Math.min(off, Math.hypot(f.at.x - p.body.x, f.at.z - p.body.z));
      if (off > k.near + 1) assert.ok(!ATTACKS.includes(f.act[0]), `${k.name} does ${f.act[0]}`);
    });
  }
});
test('whatever it does to anybody can be seen coming for about a second, and it puts nobody out', () => {
  for (const { k, i } of FIGHTS) {
    let thrown = 0;
    for (let seed = 1; seed < 9 && thrown < 3; seed++) {
      const { f, go, stand, splat, p, state, laid } = meet(i, seed);
      go(2);
      if (!stand(9, seed)) continue;
      splat(1);
      let since = 0;
      let was = f.act;
      let first = 0;
      go(16, () => {
        if (f.act !== was) {
          was = f.act;
          if (f.act[0] !== CHARGE) since = f.act[1];
        }
        if (f.marks.length && !first) first = state.ticks;
        if (p.body.vy < 3) return;
        const seen = k.moves[0] === 'bolts' ? state.ticks - first : state.ticks - since;
        thrown++;
        assert.ok(seen * TICK > 0.9, `${k.name} gave ${(seen * TICK).toFixed(2)} s`);
        assert.ok(p.alive);
        // Their gun is lying where they were.
        assert.ok(laid.some(q => Math.hypot(q.p[0] - p.body.x, q.p[2] - p.body.z) < 3));
        laid.length = 0;
        p.body.vx = p.body.vy = p.body.vz = 0;
        p.body.ground = true;
      });
    }
    assert.ok(thrown, `${k.name} never got anybody`);
  }
});
test('a jump gets you over the ring that comes out along the ground, and standing there does not', () => {
  const run = (jumps: boolean) => {
    const { f, go, p, put, state } = meet(1, 3);
    go(2);
    // Put at stamping by hand, with somebody eight metres off.
    const d = 8;
    f.act = [STAMP, state.ticks, Math.round(f.at.x * 10), Math.round(f.at.z * 10), 0];
    f.foe = null;
    f['until'] = state.ticks + 400;
    put(f.at.x + d, f.at.z);
    p.body.y = f.at.y;
    let thrown = false;
    go(WIND.stamp + d / RING + 0.6, () => {
      const t = (state.ticks - f.act[1]) * TICK - WIND.stamp - d / RING;
      p.body.ground = !(jumps && Math.abs(t) < 0.25);
      if (p.body.vy > 2) thrown = true;
    });
    return thrown;
  };
  assert.equal(run(false), true);
  assert.equal(run(true), false);
});
test('robots jump the ring, get out from under what is coming down and keep clear of one that is running', () => {
  const { f, state, go, put, p } = meet(1, 3);
  go(2);
  put(f.at.x + 8, f.at.z);
  f.act = [
    STAMP,
    state.ticks - Math.round((WIND.stamp + 8 / RING - 0.1) / TICK),
    Math.round(f.at.x * 10),
    Math.round(f.at.z * 10),
    0,
  ];
  assert.ok(f.dodge(p)?.jump);
  f.act = [HURL, state.ticks, Math.round(f.at.x * 10), Math.round(f.at.z * 10), 0];
  f.marks = [Math.round(p.body.x * 10) + 5, Math.round(p.body.z * 10), 0, state.ticks + 60];
  assert.ok(f.dodge(p)!.x < 0);
  f.marks = [];
  assert.equal(f.dodge(p), null);
});
test('enough paint from anybody and it gives up, leaves a golden gun and more where there is room for a fight, and goes home', () => {
  for (const { k, i } of ALL) {
    const { f, go, splat, laid, p } = meet(i, 4);
    const here = { ...p.body };
    go(3);
    splat(k.tough - 1);
    assert.ok(!f.over, k.name);
    assert.ok(f.coat.length > 0 && f.told().hurt > 70);
    splat(1);
    assert.ok(f.over);
    if (k.leaves !== 'flies') assert.equal(f.act[0], YIELD);
    assert.equal(f.told().hurt, 100);
    const { x, z } = f.at;
    go(6);
    assert.equal(laid.length, 4, k.name);
    assert.ok(isGold(laid[0].kind));
    for (const q of laid)
      assert.ok(
        Math.hypot(q.p[0] - x, q.p[2] - z) < 75 && Math.abs(floorAt(L, q.p[0], q.p[2]) - q.p[1]) < 0.7,
        `${k.name}: ${q.p}`,
      );
    go(40);
    assert.ok(f.gone, `${k.name} has gone`);
    assert.equal(f.blocks(x - 5, f.at.y + 0.5, z, 10, 0, 0), null);
    assert.deepEqual({ ...p.body }, here);
    splat(0);
  }
});
test('the thunderbird circles clear of every roof and treetop', () => {
  for (let seed = 1; seed < 9; seed++) {
    const { f, go, stand, splat } = meet(4, seed);
    stand(20 + seed * 4, seed);
    splat(1);
    go(25, () => {
      const top = cast(W, f.at.x, 150, f.at.z, 0, -1, 0, 150)!.y;
      assert.ok(f.at.y > top + 3, `${f.at.y} over ${top} at ${f.at.x}, ${f.at.z}`);
    });
  }
});
test('a grenade counts for a good many splats', () => {
  const { f, go, p } = meet(2, 1);
  go(1);
  f.boom(p, [f.at.x + 1, f.at.y + 0.5, f.at.z], 5);
  assert.equal(f.hurt, LEGENDS[2].blast);
  f.boom(p, [f.at.x + 30, f.at.y, f.at.z], 5);
  assert.equal(f.hurt, LEGENDS[2].blast);
});
test('the golden jackalope is off as soon as anybody comes near, and nobody on foot catches up with it', () => {
  let near = 0;
  let looked = 0;
  for (let seed = 1; seed < 5; seed++) {
    const { f, go, p } = meet(5, seed);
    go(1);
    Object.assign(p.body, { x: f.at.x + 12, z: f.at.z, y: f.at.y });
    // Somebody running straight at it the whole time, through whatever is in the way.
    go(20, () => {
      const b = p.body;
      const dx = f.at.x - b.x;
      const dz = f.at.z - b.z;
      const d = Math.hypot(dx, dz) || 1;
      b.x += (dx / d) * 7 * TICK;
      b.z += (dz / d) * 7 * TICK;
      b.y = f.at.y;
      looked++;
      if (d < 2) near++;
    });
  }
  assert.ok(near / looked < 0.08, `within reach ${((near / looked) * 100).toFixed(1)}% of the time`);
});
test('nothing it is told to do starts before word of it can be everywhere, and it goes on from where it was', () => {
  for (const { k, i } of FOOT) {
    const { f, go, stand, splat, state } = meet(i, 5);
    const at = newAt();
    const was = newAt();
    let act = f.act;
    let n = 0;
    go(2);
    act = f.act;
    stand(10);
    go(30, () => {
      if (n++ % 200 === 0 && state.ticks < 1500) {
        stand(10, n);
        splat(1);
      }
      if (f.act === act || !f.act.length) return;
      assert.ok(f.act[1] >= state.ticks + REACT, k.name);
      where(L, k.needs, k.pace, act, 0, f.act[1], was);
      where(L, k.needs, k.pace, f.act, 0, f.act[1], at);
      assert.ok(
        Math.hypot(at.x - was.x, at.z - was.z) < 0.25,
        `${k.name} jumps ${Math.hypot(at.x - was.x, at.z - was.z)} from ${act[0]} to ${f.act[0]}`,
      );
      act = f.act;
    });
  }
  assert.equal(HIDE, 11);
});
/**
 * One legend as a browser has it, whose eyes are wherever `eyes` puts them, that many metres off to one side: what
 * music it asks for.
 */
function hears(kind: number) {
  const it = meet(kind, 2);
  const { f, state } = it;
  const quiet = () => {};
  const position = { x: 0, y: 0, z: 0 };
  const now = { phase: 'play' };
  const s = {
    field: { cam: { position }, light: quiet, inView: () => false },
    view: () => now,
    sound: quiet,
    burst: quiet,
    splash: quiet,
    news: quiet,
    now: () => 0,
  } as unknown as Stage;
  const boxes = { rig: null, light: null } as never;
  const show = legendShow(s, boxes, boxes);
  /** How much of it there is at each tick of the next so many seconds. */
  const eyes = (d: number, seconds = 1) => {
    const all: number[] = [];
    it.go(seconds, () => {
      Object.assign(position, { x: f.at.x + d, y: f.at.y, z: f.at.z });
      show.view({ legend: f.told(), mode: 0, tick: state.ticks, aloft: 0 } as never);
      unask();
      show.frame(TICK, L);
      const w = wanted();
      assert.ok(!w || w.moment === 'beast');
      all.push(w ? w.level : -1);
    });
    unask();
    return all;
  };
  eyes(200);
  return { ...it, now, eyes };
}
const none = (l: number[]) => l.every(v => v < 0);
const all = (l: number[]) => l.length > 0 && l.every(v => v >= 0);
test('a legend has the music for whoever is close by, a little of it, and nobody further off', () => {
  for (const { k, i } of FIGHTS) {
    const { eyes } = hears(i);
    assert.ok(none(eyes(60)), k.name);
    const near = eyes(12);
    assert.ok(all(near) && Math.max(...near) < 0.5, k.name);
    assert.ok(none(eyes(60)), k.name);
  }
});
test('one that is cross has more of it, the nearer the more, as far off as it can get at anybody and not from across the island', () => {
  for (const { k, i } of FIGHTS) {
    const { eyes, stand, splat } = hears(i);
    stand(10);
    splat(1);
    eyes(200, 0.2);
    const far = eyes(k.reach - 4, 0.3);
    const near = eyes(8, 0.3);
    assert.ok(all(far) && all(near), k.name);
    assert.ok(Math.min(...far) > 0.5 && Math.min(...near) > Math.max(...far) && Math.max(...near) <= 1, k.name);
    assert.ok(none(eyes(150)), k.name);
  }
});
test('walking about at the edge of where it is heard does not turn the music back and forth', () => {
  const { eyes } = hears(1);
  assert.ok(none(eyes(28, 0.2)));
  assert.ok(all(eyes(25, 0.2)));
  assert.ok(all(eyes(30, 0.2)));
  assert.ok(none(eyes(40, 0.2)));
});
test('its music stops once it has had enough, and once the match is over, and the one that only runs away has none', () => {
  const fight = hears(2);
  assert.ok(all(fight.eyes(8)));
  fight.splat(LEGENDS[2].tough);
  assert.ok(none(fight.eyes(8)));
  const done = hears(1);
  assert.ok(all(done.eyes(8)));
  done.now.phase = 'over';
  assert.ok(none(done.eyes(8)));
  const hare = hears(5);
  hare.splat(1);
  assert.ok(none(hare.eyes(5)));
});
