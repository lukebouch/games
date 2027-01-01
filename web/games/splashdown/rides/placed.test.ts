// Every ride where it stands on the island, ridden by the way the server and browsers ride it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import { CLIMB, HALF, TALL, ticks } from '../../../engine/numbers.ts';
import { cast, groundAt, overlaps, waterAt } from '../../../engine/world.ts';
import { spin } from '../../../engine/kit.ts';
import { chartOf } from '../chart.ts';
import { step, type Jumper } from '../drop.ts';
import { island } from '../island.ts';
import { MAPS } from '../maps.ts';
import { seaAt } from '../sea/surface.ts';
import { balloonAt, routeOver } from '../twists/sky.ts';
import { LASTS } from '../wave/wave.ts';
import { CAR, MAST, carAt, newCar } from './cable.ts';
import { BANG, ENDS, HANG, cableAt, gushAt, hangAt, ridesOf, type Zip } from './lines.ts';

const w = island();
const all = ridesOf(w);
const IDLE = K.tidy({ ...K.IDLE, b: K.holding(P.newWeapon().gun) });
const at = (b: { x: number; y: number; z: number }) => `${b.x.toFixed(1)}, ${b.y.toFixed(1)}, ${b.z.toFixed(1)}`;
function person(x: number, y: number, z: number, t = 0, world = w) {
  const b: Jumper = { ...P.newBody(x, y, z), ground: true };
  const m = P.newWeapon();
  const it = {
    b,
    t,
    tick(k: Partial<K.Control> = {}) {
      it.t++;
      step(world, b, m, { ...IDLE, ...k, b: IDLE.b | (k.b ?? 0) }, false, it.t);
    },
    until(done: () => boolean, most: number, k?: Partial<K.Control>) {
      for (let i = 0; i < most; i++) {
        it.tick(k);
        if (done()) return true;
      }
      return false;
    },
  };
  return it;
}
const clear = (b: { x: number; y: number; z: number }) =>
  !overlaps(w, b.x - 0.29, b.y + 0.05, b.z - 0.29, b.x + 0.29, b.y + 1.75, b.z + 0.29);
/** They have stopped, on their feet, in nothing, and can walk off from there. */
function settled(r: ReturnType<typeof person>, what: string) {
  for (let i = 0; i < 90; i++) r.tick();
  const { x, y, z, ground, swim } = r.b;
  assert.ok(ground && !swim && P.fits(w, x, y, z), `${what}: not on their feet at ${at(r.b)}`);
  let ways = 0;
  for (let a = 0; a < 8; a++) {
    const q = person(x, y, z, r.t);
    for (let i = 0; i < 60; i++) q.tick({ fwd: 1, yaw: (a * Math.PI) / 4 });
    if (Math.hypot(q.b.x - x, q.b.z - z) > 2.5) ways++;
  }
  assert.ok(ways >= 3, `${what}: shut in at ${at(r.b)}`);
}
/** Onto a line from its deck, walking into the handle. */
function take(q: Zip) {
  const yaw = Math.atan2(-q.dx, -q.dz);
  const r = person(q.x0 - q.dx * 0.8, q.y0 - ENDS + 0.02, q.z0 - q.dz * 0.8);
  assert.ok(
    r.until(() => r.b.rail?.on === 'zip', 120, { fwd: 1, yaw }),
    `the line at ${q.x0}, ${q.z0} takes nobody`,
  );
  return r;
}

test('every zip line on the island takes whoever walks into its handle through nothing solid to somewhere to stand', () => {
  assert.ok(all.zips.length > 5);
  for (const q of all.zips) {
    const r = take(q);
    const name = `the line at ${q.x0}, ${q.z0}`;
    // Their heels go over the edge of the deck, tucked up.
    while (r.b.rail && r.t < 3000) {
      r.tick();
      if (r.b.rail?.on === 'zip' && r.b.rail.u * q.l > 2.6)
        assert.ok(clear(r.b), `${name} goes through something at ${at(r.b)}`);
    }
    assert.ok(Math.hypot(r.b.x - q.x1, r.b.z - q.z1) < 0.6, `${name} ends at ${at(r.b)}`);
    settled(r, name);
  }
});
test('whoever lets go of a zip line anywhere comes down to stand or to swim, with a parachute open or not', () => {
  for (const q of all.zips) {
    for (const u of [0.15, 0.4, 0.65, 0.9]) {
      for (const chute of [false, true]) {
        const r = take(q);
        const name = `off the line at ${q.x0}, ${q.z0}, ${u} of the way`;
        r.until(() => r.b.rail?.on === 'zip' && r.b.rail.u > u, 2000);
        r.tick({ b: K.JUMP });
        assert.equal(r.b.rail?.on, 'flung', name);
        if (chute) {
          for (let i = 0; i < 12; i++) r.tick(i === 11 ? { b: K.JUMP } : {});
        }
        assert.ok(
          r.until(() => !r.b.rail && !r.b.air && (r.b.ground || !!r.b.swim), 3000),
          `${name}: never down, at ${at(r.b)}`,
        );
        for (let i = 0; i < 60; i++) r.tick();
        assert.ok(
          P.fits(w, r.b.x, r.b.y, r.b.z) && (r.b.ground || r.b.swim || seaAt(w, r.b.x, r.b.z)),
          `${name}: ${at(r.b)}`,
        );
      }
    }
  }
});
test('the great wave takes whoever it reaches on a zip line, instead of going through them', () => {
  let took = 0;
  let id = 900;
  // From whichever side it first reaches one, which is work enough.
  for (const from of [1, 3, 0, 2]) {
    if (took) break;
    const scan = ++id;
    const near = all.zips.map(q => ({ q, h: hangAt(q, 1 - 1.5 / q.l, { x: 0, y: 0, z: 0 }), t: 0 }));
    for (let t = 0; t < LASTS * 60; t += 10) {
      for (const n of near) {
        const s = n.t ? null : seaAt(w, n.h.x, n.h.z, { id: scan, from, size: 1, t });
        if (s && s.y > n.h.y + 1.2) n.t = t;
      }
    }
    for (const { q, t } of near) {
      if (t) {
        const dry = take(q);
        const n0 = dry.t;
        dry.until(() => dry.b.rail?.on !== 'zip' || dry.b.rail.u * q.l > q.l - 1.5, 3000);
        const r = take(q);
        const tide = { id: ++id, from, size: 1, t: t - (dry.t - n0) };
        r.b.tide = tide;
        // As it would have gone in the match until then.
        for (let k = 0; k < tide.t; k += 8) seaAt(w, 0, 0, { ...tide, t: k });
        let u = 0;
        while (r.b.rail) {
          if (r.b.rail.on === 'zip') u = r.b.rail.u;
          r.tick();
        }
        assert.ok(u * q.l < q.l - 0.5, `through the wave on the line at ${q.x0}, ${q.z0}`);
        took++;
        for (let i = 0; i < 60; i++) r.tick();
        assert.ok(!r.b.rail && P.fits(w, r.b.x, r.b.y, r.b.z), 'and is left to it');
      }
    }
  }
  assert.ok(took > 0, 'it reached one of them');
});
type Tall = { what: string; x: number; y0: number; y1: number; z: number; r: number };
/** All the way along every line, with somebody hanging from it. */
function alongLines(): Tall[] {
  const spots: Tall[] = [];
  const hang = { x: 0, y: 0, z: 0 };
  for (const q of all.zips) {
    for (let d = 1; d < q.l; d += 0.8) {
      hangAt(q, d / q.l, hang);
      spots.push({
        what: `the line at ${q.x0}, ${q.z0}`,
        x: hang.x,
        z: hang.z,
        y0: hang.y,
        y1: hang.y + HANG + 0.7,
        r: 0.5,
      });
    }
  }
  return spots;
}
/** The way of every cannon's shot, which is to be clear. */
function alongFlights(): Tall[] {
  const spots: Tall[] = [];
  for (const c of all.cannons) {
    const v = { ...c.v };
    const p = { ...c.from };
    for (let i = 0; i < c.ticks; i++) {
      v.y -= 14 / 60;
      p.x += v.x / 60;
      p.y += v.y / 60;
      p.z += v.z / 60;
      if (i > 12 && i % 3 === 0)
        spots.push({ what: `the cannon at ${c.at.x}, ${c.at.z}`, x: p.x, z: p.z, y0: p.y, y1: p.y + 1.8, r: 0.5 });
      if (i > 12 && i < c.ticks - 14)
        assert.ok(clear(p), `the cannon at ${c.at.x}, ${c.at.z} shoots through something at ${at(p)}`);
    }
  }
  return spots;
}
const aboveGeysers = (): Tall[] =>
  all.geysers.map(g => ({ what: `the geyser at ${g.x}, ${g.z}`, x: g.x, z: g.z, y0: g.y, y1: g.y + g.up, r: 1.9 }));
function missesCableCar(c: (typeof all.cables)[number], s: Tall) {
  if (s.x < c.x0 || s.x > c.x1 || s.z < c.z0 || s.z > c.z1) return;
  for (const t of c.tracks) {
    for (let i = 0; i < t.x.length; i++)
      assert.ok(
        Math.abs(t.x[i] - s.x) > s.r + 1.2 ||
          Math.abs(t.z[i] - s.z) > s.r + 1.2 ||
          t.y[i] - 0.3 > s.y1 ||
          t.y[i] + CAR.rope + 0.3 < s.y0,
        `${s.what} goes through the cable car's way at ${s.x}, ${s.z}`,
      );
  }
  for (const p of c.pylons)
    assert.ok(
      Math.hypot(p.x - s.x, p.z - s.z) > 3 + s.r || p.y + CAR.rope + 0.5 < s.y0,
      `${s.what} meets a pylon at ${p.x}, ${p.z}`,
    );
}
/** The lines are clear of each other. */
function linesMissEachOther() {
  const u = (q: Zip, d: number) => ({ x: q.x0 + q.dx * d, y: cableAt(q, d / q.l), z: q.z0 + q.dz * d });
  for (const [i, a] of all.zips.entries()) {
    for (const b of all.zips.slice(i + 1)) {
      for (let d = 1; d < a.l; d += 1.5) {
        for (let e = 1; e < b.l; e += 1.5) {
          const p = u(a, d);
          const q = u(b, e);
          assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 1.8 || Math.abs(p.y - q.y) > 3, `two lines meet at ${at(p)}`);
        }
      }
    }
  }
}
test('no line crosses the cable car, nor any flight or geyser', () => {
  const spots = [...alongLines(), ...alongFlights(), ...aboveGeysers()];
  for (const c of all.cables) {
    for (const s of spots) missesCableCar(c, s);
  }
  // On a slope the ground comes some way up one side of a pylon.
  for (const c of all.cables) {
    for (const p of c.pylons)
      assert.ok(
        !overlaps(w, p.x - MAST, p.foot + 3, p.z - MAST, p.x + MAST, p.y + CAR.rope, p.z + MAST),
        `a pylon stands in something at ${p.x}, ${p.z}`,
      );
  }
  linesMissEachOther();
});
test('the cable car takes people from every station on the island to the next, both ways, through nothing solid', () => {
  assert.ok(all.cables.length);
  for (const c of all.cables) {
    for (const side of [0, 1] as const) {
      for (const [i, s] of c.stops.entries()) {
        const a = newCar();
        let t = 1;
        while (!(carAt(c, side, t, a).at === i && a.open)) t++;
        const r = person(s.x, s.y, s.z, t);
        const name = `from station ${i}`;
        if (!clear(r.b)) P.unstick(w, r.b);
        assert.ok(
          r.until(() => r.b.rail?.on === 'car', 300, { fwd: 1, yaw: Math.atan2(r.b.x - a.x, r.b.z - a.z) }),
          `${name}: never got in`,
        );
        do {
          r.tick();
          carAt(c, side, r.t, a);
          if (a.at < 0)
            assert.ok(
              !overlaps(w, a.x - 0.9, a.y, a.z - 0.9, a.x + 0.9, a.y + CAR.roof, a.z + 0.9),
              `${name}: something in its way at ${at(a)}`,
            );
        } while (a.at === i || a.at < 0 || !a.open);
        const d = c.stops[a.at];
        assert.ok(
          r.until(() => !r.b.rail, 300, { fwd: 1, yaw: Math.atan2(r.b.x - d.x, r.b.z - d.z) }),
          `${name}: never got out`,
        );
        settled(r, `${name} to ${a.at}`);
      }
    }
  }
});
test('every cannon and geyser on the island throws people to somewhere to stand', () => {
  assert.ok(all.cannons.length && all.geysers.length);
  for (const c of all.cannons) {
    const r = person(c.at.x, c.at.y, c.at.z);
    r.b.rail = { on: 'barrel', n: c.n, t: 0, x: r.b.x, y: r.b.y, z: r.b.z };
    assert.ok(r.until(() => !r.b.rail, BANG + c.ticks + 200));
    assert.ok(Math.hypot(r.b.x - c.to.x, r.b.z - c.to.z) < 2, `the cannon at ${c.at.x}, ${c.at.z} lands at ${at(r.b)}`);
    settled(r, `the cannon at ${c.at.x}, ${c.at.z}`);
  }
  for (const g of all.geysers) {
    const s = { warn: 0, up: 0, since: 0 };
    let t = 0;
    let top = 0;
    while (gushAt(g, t, s).since !== -1) t++;
    const r = person(g.x + 0.4, g.y + 0.02, g.z, t);
    r.until(() => {
      top = Math.max(top, r.b.y);
      return r.t > t + 60 && r.b.ground;
    }, 900);
    assert.ok(top - g.y > g.up * 0.85, `${top - g.y} m up`);
    settled(r, `the geyser at ${g.x}, ${g.z}`);
  }
});
for (const [map, { name }] of MAPS.entries()) {
  test(name + ' lets a player walk both ways across every bridge, pier and run of planks', () => {
    const world = island(map);
    type Point = [number, number];
    for (const p of chartOf(world).pieces) {
      const dock = p.piece === 'boat-dock';
      const planks = p.piece === 'plank-walk';
      if (!dock && !planks && !['rim-bridge', 'basalt-bridge', 'log-bridge', 'park-covered-bridge'].includes(p.piece))
        continue;
      const deck = groundAt(world, p.x, p.z) + (p.y ?? 0);
      const walk = ([a, b]: Point, [c, d]: Point) => {
        const yaw = Math.atan2(a - c, b - d);
        // On a winding path stop just inside each turn. On a bridge start on the bank.
        const inset = planks ? HALF + 0.1 : 0;
        const x = p.x + a - inset * Math.sin(yaw);
        const z = p.z + b - inset * Math.cos(yaw);
        const u = p.x + c + inset * Math.sin(yaw);
        const v = p.z + d + inset * Math.cos(yaw);
        const floor = cast(world, x, deck + 1.8, z, 0, -1, 0, 4.5);
        assert.ok(floor, `missing approach at ${x}, ${z}`);
        const r = person(x, floor.y + 0.05, z, 0, world);
        r.b.ground = false;
        assert.ok(
          r.until(
            () => Math.hypot(u - r.b.x, v - r.b.z) < 0.2 && !r.b.swim && Math.abs(r.b.y - deck) < 1.6,
            ticks(2 + Math.hypot(x - u, z - v) / 3),
            { fwd: 1, yaw },
          ),
          `${p.piece} from ${x}, ${z} to ${u}, ${v} stopped at ${at(r.b)}`,
        );
      };
      const half = Number(p.set?.l) / 2;
      const path = planks
        ? (p.set!.keys as Point[])
        : [-half - 2.6, dock ? half - 2 : half + 2.6].map(d => (dock ? [0, d] : [d, 0]) as Point);
      const points = path.map(([x, z]) => spin(x, z, p.turn ?? 0));
      for (let n = 1; n < points.length; n++) {
        walk(points[n - 1], points[n]);
        walk(points[n], points[n - 1]);
      }
    }
  });

  test(name + ' has room to climb each ladder and step onto its landing', () => {
    const world = island(map);
    for (const l of world.ladders) {
      // Start facing the middle rung, close enough to take hold. A bank can cover the first rung.
      const x = (l.x0 + l.x1) / 2 + l.nx * 0.22;
      const z = (l.z0 + l.z1) / 2 + l.nz * 0.22;
      if (waterAt(world, x, l.y1 + TALL, z) !== undefined) continue; // Swim over submerged wrecks.
      let y = l.y0;
      for (const dx of [-HALF, HALF]) for (const dz of [-HALF, HALF]) y = Math.max(y, groundAt(world, x + dx, z + dz));
      const r = person(x, y + 0.06, z, 0, world);
      r.b.ground = false;
      const start = at(r.b);
      assert.ok(P.fits(world, x, r.b.y, z), `blocked ladder at ${start}`);
      assert.ok(
        r.until(() => r.b.ground && r.b.y >= l.y1 - 0.01, ticks((l.y1 - l.y0) / CLIMB + 1), {
          fwd: 1,
          yaw: Math.atan2(l.nx, l.nz),
        }),
        `climbing from ${start} to ${l.y1}, stuck at ${at(r.b)}`,
      );
    }
  });
}
test('whoever swims into a ladder of the oil rig climbs out of the sea onto it', () => {
  const low = w.ladders.filter(
    l => l.y0 < -1 && l.x0 > 250 && l.z0 > 200 && seaAt(w, (l.x0 + l.x1) / 2 + l.nx * 2, (l.z0 + l.z1) / 2 + l.nz * 2),
  );
  assert.ok(low.length >= 2);
  for (const l of low) {
    for (const deep of [1.3, 4]) {
      const x = (l.x0 + l.x1) / 2;
      const z = (l.z0 + l.z1) / 2;
      const r = person(x + l.nx * 3, -0.6 - deep, z + l.nz * 3);
      r.b.ground = false;
      assert.ok(
        r.until(() => r.b.ground && r.b.y > l.y1 - 0.1, 600, { fwd: 1, yaw: Math.atan2(l.nx, l.nz) }),
        `still at ${at(r.b)}`,
      );
      assert.ok(!r.b.swim);
    }
  }
});
test('the balloons that drift round the island on some days keep over every line and the cable car', () => {
  const way = routeOver(w);
  for (let t = 0; t < 60 * 420; t += 30) {
    const b = balloonAt(way, 0, t);
    const under = b.y - 7;
    for (const q of all.zips) {
      for (let d = 0; d < q.l; d += 2) {
        if (Math.hypot(q.x0 + q.dx * d - b.x, q.z0 + q.dz * d - b.z) < 6)
          assert.ok(cableAt(q, d / q.l) + 1 < under, `into the line at ${q.x0}, ${q.z0}, at ${at(b)}`);
      }
    }
    for (const c of all.cables) {
      for (const l of c.tracks) {
        for (let i = 0; i < l.x.length; i += 4) {
          if (Math.hypot(l.x[i] - b.x, l.z[i] - b.z) < 6)
            assert.ok(l.y[i] + CAR.rope + 1 < under, `into the cable car at ${at(b)}`);
        }
      }
    }
  }
});
