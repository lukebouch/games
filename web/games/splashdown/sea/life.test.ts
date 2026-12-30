import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Euler, Matrix4, Quaternion, Scene, Vector3 } from 'three';
import { Kit } from '../../../engine/kit.ts';
import { pieceOf } from '../pieces/index.ts';
import type { Surroundings } from '../../../engine/surroundings.ts';
import { groundAt, indexWorld, overlaps, waterAt, type World } from '../../../engine/world.ts';
import { ebb, FALL, tidalWater } from '../events/keys.ts';
import { island } from '../island.ts';
import { PARROT } from '../maps.ts';
import type { Dweller, Now } from './life-dwellers.ts';
import { LENGTH, partsOf, type FishKind } from './life-fish.ts';
import { STEPS, WIDE, along, depthAt, free, roofed, round } from './life-paths.ts';
import { glider } from './life-roamers.ts';
import { showLife } from './life.ts';
import { about, homesIn, patch } from './life-homes.ts';
import { seaAt } from './surface.ts';

const SEA = -0.6;
const COAST: Omit<Surroundings, 'water'> = {
  base: 'coast',
  floor: '#83a85e',
  grass: ['#7dc05a', '#6fb257'],
  shore: '#f0dca6',
  rock: '#b3a68f',
  rock2: '#9c907c',
  wild: 'leafy',
  thick: 0.09,
  seed: 8,
  features: [],
  fence: { post: 1.2, thick: 0.1, rails: [0.5, 0.95], c: '#f4ecd6', wood: '#a5794c' },
};
/** A bay 12 m deep with one of everything on its bed. */
function bay(): World {
  const k = new Kit({
    name: 'Bay',
    w: 160,
    d: 160,
    deep: true,
    ground: ['#eeeeee', '#dddddd'],
    land: { ...COAST, water: SEA },
  });
  k.form(0, () => 6);
  k.placed(0, 0, 0, 0, () => k.dig(-70, -70, 70, 70, () => -12, '#f0d9a0'));
  k.zone(75, 6, 75, 4, 4);
  k.water(-70, -70, 70, 70, SEA);
  const at: [string, number, number][] = [
    ['coral-garden', 0, 0],
    ['kelp-forest', -40, 0],
    ['sea-arch', 32, 0],
    ['whale-fall', 0, 34],
    ['sea-vents', 0, -34],
    ['giant-clam', 30, 30],
  ];
  for (const [p, x, z] of at) k.placed(x, -12, z, 0, () => pieceOf(p).build(k, {}));
  return indexWorld(k.done());
}
/** Everyone who would live there, each given as many goes as they get in the game. */
function settled(w: World, tries: ReturnType<typeof patch>): Dweller[] {
  return tries.flatMap(t => {
    for (let go = 0; go < 9; go++) {
      const d = t(w, go);
      if (d) return [d];
    }
    return [];
  });
}
const everyone = (w: World) => [
  ...homesIn(w).flatMap((q, i) => settled(w, about(w, q, i))),
  ...Array.from({ length: 36 }, (_, i) => settled(w, patch(w, (i % 6) - 3, Math.floor(i / 6) - 3))).flat(),
];
/**
 * Draws them and tells `seen` where every fish is. Whatever else is drawn is only checked for being near where it says
 * it is.
 */
function watch(
  all: Dweller[],
  t: number,
  who: number[],
  seen: (kind: string, x: number, y: number, z: number, d: Dweller) => void,
) {
  let of: Dweller;
  const chain: object = new Proxy({}, { get: (_, name) => (name === 'then' ? undefined : () => chain) });
  const boxes = { light: null, rig: chain };
  const n = {
    t,
    dt: 1 / 30,
    x: who[0],
    y: who[1],
    z: who[2],
    who: new Float32Array(who),
    many: who.length / 3,
    solid: boxes,
    soft: boxes,
    motes: { add() {} },
    light() {},
    inView: () => true,
    clear: () => true,
    inked() {},
    fish: {
      add(kind: string, x: number, y: number, z: number) {
        seen(kind, x, y, z, of);
      },
    },
  } as unknown as Now;
  for (const d of all) {
    of = d;
    d.draw(n, 1);
  }
}

test('a round is clear water all the way, and the same round every time', () => {
  // In open water off the island, whatever may stand on the bed there.
  const all = island();
  const off = (x: number, z: number) => Math.max(Math.abs(x - 175), Math.abs(z - 10)) > 72;
  const w = indexWorld({
    ...all,
    terrain: {
      ...all.terrain,
      h: all.terrain.h.map((h, i) =>
        off((i % all.w) - all.w / 2, Math.floor(i / all.w) - all.d / 2) || h > -2 ? h : -13,
      ),
    },
    boxes: all.boxes.filter(b => off((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)),
  });
  let made = 0;
  for (let i = 0; i < 60; i++) {
    const a = i * 2.4;
    const d = 7 * Math.sqrt(i);
    const want = {
      x: 175 + Math.cos(a) * d,
      z: 10 + Math.sin(a) * d,
      r: 10,
      low: 1,
      high: 7,
      wide: 0.6,
      tall: 0.4,
      seed: i,
    };
    const q = round(w, want) ?? round(w, want, 1);
    if (!q) continue;
    made++;
    assert.deepEqual(q.at, (round(w, want) ?? round(w, want, 1))!.at);
    const out = new Float32Array(8);
    for (let s = 0; s < q.long; s += 0.4) {
      along(q, s, out);
      assert.ok(out[1] < SEA && out[1] > groundAt(w, out[0], out[2]), `out of the water at ${s}`);
      assert.ok(
        !overlaps(w, out[0] - 0.2, out[1] - 0.2, out[2] - 0.2, out[0] + 0.2, out[1] + 0.2, out[2] + 0.2),
        `in a rock at ${s}`,
      );
    }
    for (let k = 0; k < STEPS; k++) assert.ok(q.at[k * WIDE + 3] > 0);
  }
  assert.ok(made > 45, `${made} of 60`);
});

test('every piece on the sea bed has its fish, and none is ever in a rock, in the sand or out of the water, even when hurried', () => {
  const w = bay();
  const all = everyone(w);
  const kinds = new Set<string>();
  assert.deepEqual(
    new Set(homesIn(w).map(q => q.kind)),
    new Set(['reef', 'anemone', 'kelp', 'arch', 'bones', 'smoke', 'clam']),
  );
  assert.ok(all.length > 60, `${all.length}`);
  let fish = 0;
  let bad = 0;
  for (let t = 3; t < 90; t += 4.7) {
    // Somebody in among them each time.
    const q = all[Math.floor(t * 7) % all.length];
    watch(all, t, [q.x, q.y, q.z], (kind, x, y, z, d) => {
      fish++;
      kinds.add(kind);
      assert.ok(y < SEA && depthAt(w, x, z) > 0, `${kind} out of the water at ${x}, ${y}, ${z}`);
      assert.ok(Math.hypot(x - d.x, y - d.y, z - d.z) < d.r + 1, `${kind} has left`);
      if (y < groundAt(w, x, z) || overlaps(w, x - 0.05, y - 0.05, z - 0.05, x + 0.05, y + 0.05, z + 0.05)) bad++;
    });
  }
  assert.ok(kinds.size >= 9, [...kinds].join());
  assert.ok(bad / fish < 0.004, `${bad} of ${fish} in something`);
});

test('every fish is all in one piece', () => {
  const one = new Vector3(1, 1, 1);
  for (const kind of Object.keys(LENGTH) as FishKind[]) {
    const all = partsOf(kind).map(([w, h, d, , x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0]) => {
      const m = new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), one);
      return { half: [w / 2, h / 2, d / 2], m, back: m.clone().invert() };
    });
    // Whether any point of one box, on a fine grid, is within half a centimetre of the other.
    const p = new Vector3();
    const into = (a: (typeof all)[0], b: (typeof all)[0]) => {
      for (let i = -6; i <= 6; i++) {
        for (let j = -6; j <= 6; j++) {
          for (let k = -12; k <= 12; k++) {
            p.set((a.half[0] * i) / 6, (a.half[1] * j) / 6, (a.half[2] * k) / 12)
              .applyMatrix4(a.m)
              .applyMatrix4(b.back);
            if (
              Math.abs(p.x) < b.half[0] + 0.005 &&
              Math.abs(p.y) < b.half[1] + 0.005 &&
              Math.abs(p.z) < b.half[2] + 0.005
            )
              return true;
          }
        }
      }
      return false;
    };
    const joined = new Set([0]);
    for (const i of joined)
      all.forEach((b, j) => {
        if (!joined.has(j) && (into(b, all[i]) || into(all[i], b))) joined.add(j);
      });
    assert.deepEqual(
      all.flatMap((_, i) => (joined.has(i) ? [] : [i])),
      [],
      `${kind} has loose parts`,
    );
  }
});
test('small fish part round whoever swims into them, or go in among the coral', () => {
  const w = bay();
  const all = everyone(w);
  let tried = 0;
  let hid = 0;
  for (const d of all) {
    const at: number[][] = [];
    watch([d], 5, [d.x, d.y, d.z], (_, x, y, z) => at.push([x, y, z]));
    if (at.length < 20) continue;
    // Those that keep to one bit of coral go down into it.
    if (d.r < 4) {
      const high = (from: number[]) => {
        let y = 0;
        for (let i = 0; i < 90; i++) {
          y = 0;
          watch([d], 5, from, (_, __, b) => {
            y += b / at.length;
          });
        }
        return y;
      };
      const away = high([d.x, d.y + 12, d.z]);
      assert.ok(high([d.x + 1, d.y, d.z]) < away - 0.4);
      hid++;
      continue;
    }
    const [x, y, z] = at[10];
    if (!free(w, x, y, z, 1.4, 0.9)) continue;
    tried++;
    const near = (from: number[]) => {
      let n = 0;
      watch([d], 5, from, (_, a, b, c) => {
        if (Math.hypot(a - x, b - y, c - z) < 0.75) n++;
      });
      return n;
    };
    assert.ok(
      near([x, y, z]) <= Math.max(1, near([x, y + 9, z]) / 2),
      `${near([x, y, z])} of ${near([x, y + 9, z])} stayed`,
    );
  }
  assert.ok(tried > 3 && hid > 2);
});

test('a ray goes round whoever is in its way, and never into the sand to do it', () => {
  const w = bay();
  const d = [0, 1, 2, 3]
    .map(go =>
      glider({
        x: 45,
        z: -45,
        r: 12,
        low: 0.4,
        high: 0.9,
        wide: 0.8,
        tall: 0.25,
        seed: 5,
        is: 'sting',
        size: 1,
        speed: 1,
      })(w, go),
    )
    .find(q => q)!;
  let at = [0, 0, 0];
  let first = false;
  const rig: Record<string, unknown> = new Proxy(
    {},
    {
      get:
        (_, name) =>
        (...a: number[]) => {
          if (name === 'reset') first = true;
          if (name === 'move' && first) {
            at = a;
            first = false;
          }
          return rig;
        },
    },
  );
  const swim = (who: number[]) => {
    let near = Infinity;
    for (let t = 0; t < 40; t += 1 / 30) {
      d.draw(
        {
          t,
          dt: 1 / 30,
          x: 0,
          y: 0,
          z: 0,
          who: new Float32Array(who),
          many: who.length / 3,
          solid: { rig, light: null },
          clear: (x: number, y: number, z: number, r: number, h: number) => free(w, x, y, z, r, h),
        } as unknown as Now,
        1,
      );
      assert.ok(at[1] > groundAt(w, at[0], at[2]) && at[1] < SEA, `${at}`);
      if (t > 2) near = Math.min(near, Math.hypot(at[0] - who[0], at[1] - who[1], at[2] - who[2]));
    }
    return near;
  };
  // Somebody hangs right on its way round.
  swim([0, 50, 0]);
  const spot = [...at];
  assert.ok(swim([spot[0], spot[1], spot[2]]) > 1.1);
});

test('there is nobody where the sea is shallow or there is none', () => {
  const w = island();
  assert.equal(patch(w, 0, -1).length, 0);
});

test('swimmers clear Pearl Grotto at low tide and come back when the water returns', () => {
  const sea = island(PARROT);
  const w = { ...sea, under: sea, ...tidalWater(sea) };
  const field = {
    cam: { position: new Vector3(159, -2, -75) },
    stage: new Scene(),
    under: false,
    light() {},
    inView: (x: number, _: number, z: number) => Math.hypot(x - 161, z + 79) < 5.5,
  };
  let t = 0;
  const shown = showLife({
    field,
    world: () => w,
    view: () => null,
    me: () => null,
    now: () => t,
  } as never) as ReturnType<typeof showLife> & { count(): { solid: number; soft: number; fish: number } };
  const inside = (offset: number) => {
    ebb(w, offset);
    for (let i = 0; i < 240; i++) {
      t += 1 / 60;
      shown.frame!(1 / 60, 0, 0);
    }
    shown.draw!(t, null as never, () => undefined);
    const { solid, soft, fish } = shown.count();
    return solid + soft + fish;
  };
  assert.ok(inside(0) > 0);
  assert.equal(inside(-FALL), 0);
  assert.ok(inside(0) > 0);
});

test('dolphins leap beside the boat, wherever it is looked at from', () => {
  const w = island();
  const leaps: [number, number][] = [];
  const me = { x: 0, y: 0, z: 0 };
  const eye = new Vector3();
  const top = { y: 0 };
  const speed = 15;
  let t = 0;
  // Somewhere with 90 m of deep water ahead and room on either side.
  const start = (() => {
    for (let z = -240; z < 240; z += 10) {
      for (let x = -290; x < 190; x += 10) {
        let d = 0;
        while (d < 90 && [-9, 0, 9].every(o => depthAt(w, x + d, z + o) > 4.5)) d += 3;
        if (d >= 90) return { x, z };
      }
    }
    throw new Error('no open water');
  })();
  const field = { cam: { position: eye }, stage: new Scene(), under: false, light: () => {}, inView: () => true };
  const shown = showLife({
    field,
    world: () => w,
    view: () => null,
    me: () => me,
    myId: 1,
    now: () => t,
    sound() {},
    tell() {},
    splash: (x: number, _: number, z: number) => leaps.push([x - me.x, z - me.z]),
  } as never)!;
  for (let i = 0; i < 60 * 6; i++) {
    t = i / 60;
    me.x = start.x + speed * t;
    me.z = start.z;
    depthAt(w, me.x, me.z, top);
    me.y = top.y + 0.3;
    // Seen from nine metres off, and from all round.
    eye.set(me.x + 9 * Math.cos(t), me.y + 4, me.z + 9 * Math.sin(t));
    shown.frame!(1 / 60, 0, 0);
    shown.draw!(t, null as never, () => me);
  }
  assert.ok(leaps.length > 3, `${leaps.length} splashes`);
  for (const [x, z] of leaps)
    assert.ok(
      Math.abs(z) > 4 && Math.abs(z) < 9,
      `one splashed ${x.toFixed(1)} m ahead and ${z.toFixed(1)} m to the side`,
    );
  assert.ok(leaps.some(q => q[1] > 0) && leaps.some(q => q[1] < 0));
});
test('in a sea cave the swimmers and the paint are told of the same water, and its fish keep to it', () => {
  const k = new Kit({
    name: 'Cave',
    w: 120,
    d: 120,
    deep: true,
    ground: ['#eeeeee', '#dddddd'],
    land: { ...COAST, water: SEA },
  });
  const keys = [
    [-15, 0.5, -10, 6, 4.5],
    [-12, 1, -24, 6, 4.5],
    [-4, 2, -34, 11, 5, 1],
    [4, 2, -34, 11, 5, 1],
    [12, 1, -24, 6, 4.5],
    [15, 0.5, -10, 6, 4.5],
  ];
  k.form(0, () => 6);
  k.placed(0, 0, 0, 0, () => k.dig(-60, -10, 60, 60, () => -12, '#f0d9a0'));
  k.zone(50, -12, 50, 4, 4);
  k.water(-60, -10, 60, 60, SEA);
  k.placed(0, -12, 0, 0, () => pieceOf('sea-cave').build(k, { keys, sea: 11.4 }));
  const w = indexWorld(k.done());
  let wet = 0;
  for (let x = -20.5; x < 21; x++) {
    for (let z = -42.5; z < 5; z++) {
      const y = seaAt(w, x, z)?.y;
      const under = waterAt(w, x, SEA - 0.05, z);
      assert.equal(y, under, `${x}, ${z}`);
      if (y !== undefined && z < -10) {
        wet++;
        assert.ok(z > -12 || roofed(w, x, z), `open at ${x}, ${z}`);
      }
    }
  }
  // Nobody from the open sea moves in there.
  assert.ok(!roofed(w, 40, 40));
  assert.ok(wet > 250, `${wet}`);
  const all = homesIn(w)
    .filter(q => q.kind === 'cave')
    .flatMap((q, i) => settled(w, about(w, q, i)));
  assert.ok(all.length > 1);
  let fish = 0;
  for (let t = 0; t < 60; t += 3)
    watch(all, t, [0, 0, 0], (_, x, y, z) => {
      fish++;
      assert.ok(
        waterAt(w, x, y, z) !== undefined && !overlaps(w, x - 0.05, y - 0.05, z - 0.05, x + 0.05, y + 0.05, z + 0.05),
        `${x}, ${y}, ${z}`,
      );
    });
  assert.ok(fish > 100);
});
