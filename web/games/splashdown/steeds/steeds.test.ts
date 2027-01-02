import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Splashdown } from '../match.ts';
import * as R from '../rules.ts';
import { step, type Jumper } from '../drop.ts';
import { island } from '../island.ts';
import * as K from '../fight/messages.ts';
import * as G from '../fight/numbers.ts';
import * as P from '../fight/guns.ts';
import type { Player } from '../fight/players.ts';
import { groundAt, indexWorld, overlaps, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { bare } from '../bare.ts';
import { NONE } from '../twists/days.ts';
import { waterAt } from '../fleet/solid.ts';
import { KINDS, SPEC, type Name } from './kinds.ts';
import { TUCKED, UNDER, WILD } from './move.ts';
import { gunWith } from '../gear.ts';
import { pocket } from '../arms/pocket.ts';
import { besideOf } from './step.ts';
import type { Steeds } from './steeds.ts';

const FARM = [8, -21] as const;
const BAY = [175, 10] as const;
const flat = (() => {
  const w = island();
  const h = w.terrain.h.slice();
  const cap = [...w.terrain.cap];
  const on = (x: number, z: number, [cx, cz]: readonly [number, number], r: number) =>
    Math.abs(x - cx) < r && Math.abs(z - cz) < r;
  for (let i = 0; i < h.length; i++) {
    const x = (i % w.w) - w.w / 2 + 0.5;
    const z = Math.floor(i / w.w) - w.d / 2 + 0.5;
    if (on(x, z, FARM, 50)) {
      h[i] = 4;
      cap[i] = '#8fcb57';
    } else if (on(x, z, BAY, 40)) h[i] = -13;
  }
  return indexWorld({
    ...w,
    terrain: { ...w.terrain, h, cap },
    marks: [{ kind: 'craft', is: 'cart', x: FARM[0], y: 4, z: FARM[1] - 30, yaw: 0 }],
    water: w.water.filter(q => q.deep),
    boxes: w.boxes.filter(
      b => !on((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, FARM, 54) && !on((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, BAY, 44),
    ),
  });
})();
/**
 * Works out every control again as its rider's browser would, from the same body, and checks that it comes to the same.
 */
class Watched extends Splashdown {
  checked = 0;
  protected override move(p: Player, k: K.Control) {
    const b = structuredClone(p.body) as Jumper;
    const m = structuredClone(p.weapon);
    const ball = super.move(p, k);
    const now = p.body as Jumper;
    if (b.mount && now.mount) {
      step(this.world, b, m, k, false);
      assert.deepEqual({ ...b, pack: 0 }, { ...now, pack: 0 });
      this.checked++;
    }
    return ball;
  }
}
function setup(these: readonly (readonly [Name, number, number])[], people = 1, world: World = flat) {
  const all = Array.from({ length: people }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, connected: true }));
  let r = 77;
  const m = bare(
    new Watched(
      {
        settings: { ...R.defaults(), fill: 0, twist: NONE, party: people > 1 ? R.SOLO : R.defaults().party },
        players: () => all,
        music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
      } as never,
      () => (r = (r * 16807) % 2147483647) / 2147483647,
      world,
    ),
    'only',
  );
  const seq = new Map<number, number>();
  const press = (id: number, k: Partial<K.Control> = {}) => {
    const n = (seq.get(id) ?? 0) + 1;
    seq.set(id, n);
    m.input(id, { a: 'run', k: [K.pack(n, K.tidy({ ...K.IDLE, ...k }))] } as never);
  };
  const go = (seconds: number, ks: Record<number, Partial<K.Control>> = {}, each?: () => void) => {
    for (let i = 0; i < seconds / TICK; i++) {
      for (const p of all) press(p.id, ks[p.id]);
      m.tick();
      each?.();
    }
  };
  const body = (id = 1) => m.find(id)!.body as Jumper;
  const part = m.parts.find((p): p is Steeds => 'only' in p)!;
  const put = (id: number, x: number, z: number, y = groundAt(world, x, z)) => {
    const b = body(id);
    delete b.aboard;
    delete b.air;
    Object.assign(b, { x, y, z, vx: 0, vy: 0, vz: 0, ground: true });
    m.find(id)!.shield = 0;
  };
  go(G.COUNTDOWN + 0.2);
  part.only(these);
  const tap = (id: number, b: number, k: Partial<K.Control> = {}) => {
    go(TICK, { [id]: { ...k, b } });
    go(4 * TICK, { [id]: k });
  };
  /** Beside the first of them, and up. */
  const up = (id = 1, n = 0) => {
    const q = part.all[n].at;
    put(id, q.x + SPEC[q.kind].wide + 0.8, q.z);
    go(3 * TICK);
    tap(id, K.DROP);
  };
  return { m, go, body, put, tap, up, part, at: (n = 0) => part.all[n].at };
}
const fast = (b: { vx: number; vz: number }) => Math.hypot(b.vx, b.vz);
const HERE = [FARM[0], FARM[1] + 10] as const;

test('one press of G gets them on each kind and another off again, beside it and on their feet, and their browser has the same of every tick between', () => {
  for (const kind of KINDS) {
    const sea = kind === 'dolphin';
    const s = setup([[kind, sea ? BAY[0] : HERE[0], sea ? BAY[1] : HERE[1]]]);
    if (sea) {
      s.put(1, s.at().x + 1, s.at().z, -1.4);
      s.go(0.3);
      s.tap(1, K.DROP);
    } else {
      s.up();
    }
    assert.equal(s.body().mount?.kind, kind);
    assert.equal(s.part.all[0].rider, 1);
    s.go(1.5, { 1: { fwd: 1, side: 0.3, yaw: 0.4 } });
    s.go(0.5, { 1: { fwd: 1, b: K.JUMP } });
    s.go(1, { 1: { fwd: -1, yaw: 0.5 } });
    s.go(1);
    assert.ok(s.m.checked > 200);
    assert.ok(s.body().y > s.at().y + (sea ? -1 : 0.7), 'up in the saddle');
    s.tap(1, K.DROP);
    const b = s.body();
    const q = s.at();
    assert.equal(b.mount, undefined);
    assert.equal(s.part.all[0].rider, 0);
    if (!sea) {
      assert.ok(b.ground && Math.abs(b.y - 4) < 0.05 && P.fits(flat, b.x, b.y, b.z), `${kind} ${b.y}`);
      assert.ok(besideOf(KINDS.indexOf(kind), q.x, q.z, q.yaw, b.x, b.z) > 0.2, 'not in it');
    } else {
      assert.ok(b.swim, 'in the water');
    }
  }
});
test('nobody gets on what has a rider or is out of reach, and E is only ever for a hook, which stays on their belt in the saddle', () => {
  const s = setup([['horse', ...HERE]], 2);
  s.body(1).hook = true;
  s.up();
  assert.ok(s.body(1).mount);
  s.go(1, { 1: { b: K.GADGET, fwd: 1 } });
  assert.ok(s.body(1).mount);
  assert.equal(s.body(1).line, undefined);
  s.go(1);
  s.put(2, s.at().x - 1.2, s.at().z);
  s.go(0.1);
  s.tap(2, K.DROP);
  assert.equal(s.body(2).mount, undefined);
  s.tap(1, K.DROP);
  assert.equal(s.body(1).mount, undefined);
  s.go(0.1);
  s.tap(1, K.GADGET);
  assert.equal(s.body(1).mount, undefined);
  assert.ok(s.body(1).line, 'thrown right beside it');
  delete s.body(1).line;
  s.put(1, HERE[0] + 9, HERE[1] + 9);
  s.go(0.1);
  s.tap(1, K.DROP);
  assert.equal(s.body(1).mount, undefined);
});
test('between a horse and a cart, or with a gun at their feet, the button goes to whichever they look at', () => {
  const [x, z] = [FARM[0], FARM[1] - 30];
  const east = -Math.PI / 2;
  const stand = () => {
    const s = setup([['horse', x + 4, z]]);
    s.put(1, x + 2.3, z);
    s.go(0.1);
    return s;
  };
  let s = stand();
  s.tap(1, K.DROP, { yaw: east });
  assert.ok(s.body().mount && !s.body().drive);
  s.tap(1, K.DROP, { yaw: -east });
  assert.ok(!s.body().mount && !s.body().drive, 'off again, whatever is about');
  s = stand();
  s.tap(1, K.DROP, { yaw: -east });
  assert.ok(s.body().drive && !s.body().mount);
  // Right up against the cart, and still looking at the horse.
  s = setup([['horse', x + 3, z]]);
  {
    const c = s.m.view().fleet;
    s.put(1, c[1] + 1, c[3]);
  }
  s.go(0.1);
  s.tap(1, K.DROP, { yaw: east });
  assert.ok(s.body().mount && !s.body().drive, 'against the cart');
  const guns = ([G.PISTOL, G.RIFLE, G.SNIPER] as const).map(gun => gunWith(gun, false));
  for (const [yaw, rides] of [
    [east, true],
    [-east, false],
  ] as const) {
    s = setup([['horse', ...HERE]]);
    s.put(1, HERE[0] + 1.6, HERE[1]);
    const p = s.m.find(1)!;
    p.weapon.bag = guns;
    for (const k of ['duck', 'tent', 'smoke'] as const) pocket(p, k, 1);
    (s.m.finds as unknown as { lay(kind: string, at: number[], n: number): void }).lay(
      'rpg',
      [HERE[0] + 2.2, 4, HERE[1]],
      2,
    );
    s.go(0.1, { 1: { yaw: -yaw } });
    assert.equal(s.m.viewFor(1).steed, rides ? 0 : undefined, 'which is what they are told');
    s.tap(1, rides ? K.DROP : K.TOSS, { yaw: -yaw });
    assert.equal(!!s.body().mount, rides);
    assert.equal(
      P.bagOf(p.weapon).some(h => h.gun === G.RPG),
      !rides,
    );
  }
});
test('they shoot from the saddle and never hit what they ride, and are splatted in it, which lets it go', () => {
  const s = setup([['horse', ...HERE]], 3);
  s.up();
  s.put(2, HERE[0], HERE[1] - 14);
  s.put(3, HERE[0] + 14, HERE[1]);
  // Straight ahead, over its head and past its neck.
  s.go(2.5, { 1: { b: K.FIRE, pitch: -0.08 } });
  assert.equal(s.m.find(2)!.alive, false);
  assert.equal(s.part.all[0].paint.length, 0);
  assert.ok(!(s.at().on & WILD));
  const { x, y, z } = s.body(1);
  const b = s.body(3);
  s.go(3, { 3: { b: K.FIRE, yaw: Math.atan2(b.x - x, b.z - z), pitch: Math.atan2(y + 1.3 - b.y - G.EYE, 14) + 0.01 } });
  assert.equal(s.m.find(1)!.alive, false);
  assert.equal(s.part.all[0].rider, 0);
});
test('paint on it never kills it: a horse bolts with whoever is on it, a moose sits, and whoever did that isn’t let on for a while', () => {
  for (const [kind, sits] of [
    ['horse', false],
    ['moose', true],
    ['bison', false],
  ] as const) {
    const s = setup([[kind, ...HERE]], 2);
    const marks = () => s.part.all[0].paint.length;
    s.up();
    s.go(0.3);
    s.part.hit!(s.m.find(2)!, [s.at().x, s.at().y + 1, s.at().z] as never);
    assert.equal(marks(), 0, 'only what a ball met');
    const q = s.at();
    s.put(2, q.x + 12, q.z);
    assert.ok(s.part.blocks!(q.x + 2, q.y + 1.2, q.z, -4, 0, 0) !== null);
    s.part.hit!(s.m.find(2)!, [q.x + SPEC[kind].wide, q.y + 1.2, q.z] as never);
    s.go(0.8);
    assert.ok(s.at().on & WILD && marks() === 1 && s.body().mount, kind);
    assert.equal(!!(s.at().on & TUCKED), sits);
    assert.equal(fast(s.at()) > 1, !sits);
    s.go(3);
    assert.ok(!(s.at().on & WILD));
  }
  const s = setup([['horse', ...HERE]]);
  const q = s.at();
  s.put(1, q.x + 8, q.z);
  s.part.blocks!(q.x + 2, q.y + 1.2, q.z, -4, 0, 0);
  s.part.hit!(s.m.find(1)!, [q.x, q.y + 1.2, q.z] as never);
  s.go(5);
  s.up();
  assert.equal(s.body().mount, undefined);
  s.go(9);
  s.up();
  assert.ok(s.body().mount, 'and then it is forgotten');
});
test('a tortoise’s shell is a wall to paint, and only its head minds', () => {
  const s = setup([['tortoise', ...HERE]], 2);
  const q = s.at();
  s.put(2, q.x + 9, q.z);
  s.put(1, q.x - 2.2, q.z);
  s.go(3, { 2: { b: K.FIRE, yaw: Math.PI / 2, pitch: -0.12 } });
  assert.equal(s.m.find(1)!.alive, true, 'whoever is behind it is safe');
  assert.ok(s.part.all[0].paint.length > 3 && !(s.at().on & WILD));
  s.part.blocks!(q.x, s.at().y + 1, s.at().z - 4, 0, 0, 5);
  s.part.hit!(s.m.find(2)!, [s.at().x, s.at().y + 1, s.at().z - 1.9] as never);
  s.go(0.2);
  assert.ok(s.at().on & TUCKED);
});
test('a bison sends whoever is in its way flying and never splats them, and shoves horses and carts along', () => {
  const s = setup(
    [
      ['bison', FARM[0], FARM[1] + 30],
      ['horse', FARM[0] + 0.3, FARM[1] - 6],
    ],
    2,
  );
  s.up();
  let high = 0;
  const cart = () => s.m.view().fleet.slice(1, 4);
  const was = cart();
  const horse = s.at(1);
  s.put(2, FARM[0], FARM[1] + 6);
  // Long enough to get to the cart even if the horse holds it up.
  s.go(10, { 1: { fwd: 1, yaw: Math.atan2(s.at().x - FARM[0], 60) } }, () => {
    high = Math.max(high, s.body(2).y - 4);
  });
  assert.ok(high > 0.8, `${high}`);
  assert.equal(s.m.find(2)!.alive, true);
  assert.ok(Math.hypot(s.at(1).x - horse.x, s.at(1).z - horse.z) > 3, 'the horse');
  assert.ok(Math.hypot(cart()[0] - was[0], cart()[2] - was[2]) > 1, `the cart ${cart()} ${was}`);
});
test('on foot nobody walks through one', () => {
  for (const kind of ['horse', 'tortoise'] as const) {
    const s = setup([[kind, ...HERE]]);
    s.put(1, HERE[0] + 4, HERE[1]);
    s.go(1.2, { 1: { fwd: 1, yaw: Math.PI / 2 } }, () => {
      const q = s.at();
      const b = s.body();
      assert.ok(
        besideOf(KINDS.indexOf(kind), q.x, q.z, q.yaw, b.x, b.z) > 0.05 ||
          (besideOf(KINDS.indexOf(kind), q.x, q.z, q.yaw, b.x, b.z) === 0 && fast(b) < 8),
      );
    });
  }
});
test('whatever flings them throws them off, and it runs from that', () => {
  const s = setup([['horse', ...HERE]]);
  s.up();
  s.go(0.5);
  Object.assign(s.body(), { vy: 8, vx: 9 });
  s.go(0.3);
  assert.equal(s.body().mount, undefined);
  assert.ok(!s.body().ground && s.body().y > 5);
  assert.equal(s.part.all[0].rider, 0);
  assert.ok(s.at().on & WILD);
  s.go(4);
  assert.ok(s.body().ground);
});
test('left alone it wanders off to graze near by and stays about there', () => {
  const s = setup([
    ['horse', ...HERE],
    ['tortoise', HERE[0] + 20, HERE[1]],
  ]);
  s.up();
  s.go(2, { 1: { fwd: 1, yaw: 1 } });
  s.go(1.5);
  s.tap(1, K.DROP);
  s.put(1, FARM[0] - 40, FARM[1] - 40);
  const { x, z } = s.at();
  let far = 0;
  let most = 0;
  s.go(90, {}, () => {
    const q = s.at();
    far = Math.max(far, Math.hypot(q.x - x, q.z - z));
    most = Math.max(most, fast(q));
    assert.ok(!overlaps(flat, q.x - 0.2, q.y + 0.7, q.z - 0.2, q.x + 0.2, q.y + 1.5, q.z + 0.2));
  });
  assert.ok(far > 1.5 && far < 60, `${far}`);
  assert.ok(most < 4, `${most}`);
});
test('a dolphin comes over to whoever is in the water, dives with them, and its rider runs short of breath only under there', () => {
  const s = setup([['dolphin', BAY[0], BAY[1]]]);
  s.put(1, BAY[0] + 16, BAY[1], -1.4);
  s.go(6);
  const q = s.at();
  const b = s.body();
  assert.ok(Math.hypot(q.x - b.x, q.z - b.z) < 3.2, `${Math.hypot(q.x - b.x, q.z - b.z)}`);
  s.tap(1, K.DROP);
  assert.ok(s.body().mount);
  s.go(1.5, { 1: { fwd: 1, b: K.CROUCH } });
  assert.ok(s.at().on & UNDER && s.body().breath !== undefined && s.body().y + 1.6 < waterAt(flat, b.x, b.z)!.y);
  s.go(4, { 1: { fwd: 1 } });
  assert.equal(s.body().breath, undefined);
  // Kept down until they have next to no breath left, they are taken up for some.
  s.go(1, { 1: { b: K.CROUCH } });
  s.body().breath = 170;
  let least = 170;
  s.go(5, { 1: { b: K.CROUCH } }, () => {
    least = Math.min(least, s.body().breath ?? least);
  });
  assert.ok(least > 0 && s.m.find(1)!.alive);
});
test('every match has some out, on their feet somewhere with room, and not the same ones each time', () => {
  const w = island();
  const seen = new Set<string>();
  const kinds = new Set<string>();
  for (let seed = 1; seed <= 8; seed++) {
    let r = seed * 7919;
    const m = new Splashdown(
      {
        settings: { ...R.defaults(), fill: 0, twist: NONE },
        players: () => [{ id: 1, name: 'A', color: 0, connected: true }],
        music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
      } as never,
      () => (r = (r * 16807) % 2147483647) / 2147483647,
      w,
    );
    const part = m.parts.find((p): p is Steeds => 'only' in p)!;
    assert.ok(part.all.length >= 4 && part.all.length <= 11, `${part.all.length}`);
    assert.ok(part.all.some(s => s.at.kind === 'horse'));
    seen.add(part.all.map(s => s.at.kind).join());
    for (const s of part.all) {
      kinds.add(s.at.kind);
      const { x, y, z, kind } = s.at;
      assert.ok(
        kind === 'dolphin' ? waterAt(w, x, z) : y >= groundAt(w, x, z) - 0.01 && y < groundAt(w, x, z) + 0.7,
        `${kind} at ${x}, ${y}, ${z}`,
      );
    }
  }
  assert.ok(seen.size > 4);
  assert.equal(kinds.size, KINDS.length);
});
