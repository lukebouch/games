import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../../paintball/match.ts';
import * as K from '../../paintball/protocol.ts';
import * as G from '../../paintball/rules.ts';
import { groundAt, indexWorld, type World } from '../../paintball/world.ts';
import { bare } from '../bare.ts';
import type { Jumper } from '../drop.ts';
import { island } from '../island.ts';
import { Splashdown } from '../match.ts';
import * as R from '../rules.ts';
import type { Host, Part } from '../parts.ts';
import { NONE } from '../twists/days.ts';
import { cellAt, landOf } from '../wildlife/land.ts';
import { SHOULDER, follows, go, lies, newLead, newPal, put, tread, type Pal } from './go.ts';
import { CRAB, DOG, DUCK, FOX, KID, KINDS, PARROT, PIGLET, RACCOON, isOdd, lookOf } from './kinds.ts';
import { deal } from './place.ts';
import { pals } from './server.ts';
import { AWAY, BUTT, EACH, GLAD, HEEL, POINT, ROOT, SHOT, STAY, WAIT, WAY } from './told.ts';

const FARM = [8, -21] as const;
type Box = World['boxes'][number];
/** The island with a flat green on it, and whatever a test puts up there. */
const green = (boxes: readonly Partial<Box>[] = [], up: (x: number, z: number) => number = () => 4) => {
  const w = island(), h = w.terrain.h.slice(), cap = [...w.terrain.cap], on = (x: number, z: number, r: number) => Math.abs(x - FARM[0]) < r && Math.abs(z - FARM[1]) < r;
  for (let i = 0; i < h.length; i++) { const x = i % w.w - w.w / 2 + 0.5, z = Math.floor(i / w.w) - w.d / 2 + 0.5; if (on(x, z, 50)) { h[i] = up(x - FARM[0], z - FARM[1]); cap[i] = '#8fcb57'; } }
  return indexWorld({ ...w, terrain: { ...w.terrain, h, cap }, marks: [], water: w.water.filter(q => q.deep), boxes: [...w.boxes.filter(b => !on((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 54)), ...boxes.map(b => ({ c: '#a5845c', y0: b.y0!, y1: b.y1!, x0: b.x0! + FARM[0], x1: b.x1! + FARM[0], z0: b.z0! + FARM[1], z1: b.z1! + FARM[1] }))] });
};
const flat = green();

// ---- How one goes along with somebody, by itself
/** One of a kind, a metre behind somebody who then goes wherever `at` says, second by second. `each` is told everything after every step. */
function along(w: World, kind: number, seconds: number, at: (t: number) => { x: number; z: number; y?: number }, each: (p: Pal, me: { x: number; y: number; z: number }, t: number) => void) {
  const p = newPal(KINDS[kind], 1), l = newLead(), on = (t: number) => { const { x, z, y } = at(t), wx = x + FARM[0], wz = z + FARM[1]; return { x: wx, y: y ?? groundAt(w, wx, wz), z: wz }; }, first = on(0);
  put(p, first.x, first.y, first.z + 1, 0); const act = [HEEL, 0];
  for (let i = 0; i * TICK * 2 < seconds; i++) { const t = i * TICK * 2, me = on(t); follows(l, w, p.kind, me.x, me.y, me.z, 0, false, TICK * 2); go(w, p, act, 0, l, TICK * 2, i * 2, [p], null, null, null); each(p, me, t); }
  return p;
}
const off = (p: Pal, me: { x: number; z: number }) => Math.hypot(p.x - me.x, p.z - me.z);

test('each kind keeps up with somebody who runs, close by but never on top of them, and with its feet on the ground', () => {
  for (const [i, k] of KINDS.entries()) {
    let far = 0, on = 0, n = 0;
    along(flat, i, 14, t => ({ x: Math.sin(t * 0.5) * 12, z: -t * 2.6 + 18 }), (p, me, t) => {
      if (p.kind.shoulder) return;
      if (t > 3) { far = Math.max(far, off(p, me)); n++; if (off(p, me) < 0.45) on++; }
      if (!p.leap) assert.ok(Math.abs(p.y - 4) < 1e-6, `${k.name} at ${p.y}`);
    });
    assert.ok(far < 7, `${k.name} fell ${far} m behind`); assert.ok(on <= n * 0.03, `${k.name} is underfoot`);
  }
});
test('it turns as an animal does: its chest first and its hips after, neither of them ever swept round or shoved sideways', () => {
  for (const i of [DOG, FOX, PIGLET, KID, RACCOON]) {
    let was = NaN, hx = 0, hz = 0;
    // There and back again, with a sharp turn at each end.
    along(flat, i, 16, t => ({ x: 0, z: -Math.abs(t % 8 - 4) * 5 }), (p, _, t) => {
      const lie = lies(p);
      if (t > 1 && !p.leap) {
        const turned = Math.abs(Math.atan2(Math.sin(lie - was), Math.cos(lie - was))), moved = Math.hypot(p.hx - hx, p.hz - hz), side = Math.abs((p.hx - hx) * Math.cos(lie) - (p.hz - hz) * Math.sin(lie));
        assert.ok(turned < 0.36, `${KINDS[i].name} turned ${turned} at once`); assert.ok(side < Math.max(0.05, moved * 0.95), `${KINDS[i].name} hips slid ${side}`);
        assert.ok(Math.abs(Math.atan2(Math.sin(p.yaw - lie), Math.cos(p.yaw - lie))) < 1.02, 'bent double');
      }
      was = lie; hx = p.hx; hz = p.hz;
    });
  }
});
test('it goes up steps and slopes after them without ever being in the air or in the ground', () => {
  // A hill in half metre terraces, as the island has them.
  const hill = green([], (x, z) => 4 + Math.max(0, Math.min(8, Math.floor((10 - z) / 2)) * 0.5) + 0 * x);
  for (const i of [DOG, DUCK, FOX, PIGLET, KID]) {
    let top = 0;
    along(hill, i, 16, t => ({ x: 0, z: 14 - t * 2 }), (p, me, t) => { if (!p.leap) { const y = tread(hill, p.kind, p.x, p.z, p.y); assert.ok(Math.abs(y - p.y) < 1e-6); } if (t > 14) { top = p.y; assert.ok(off(p, me) < 6); } });
    assert.ok(top > 7.4, `${KINDS[i].name} got to ${top}`);
  }
});
test('it finds its way round a wall by their tracks, and jumps up and down where they did', () => {
  // A long wall with one way through, and a stage a metre and a half high beyond it.
  const wall = green([{ x0: -20, x1: 4, y0: 4, y1: 8, z0: -1, z1: 0 }, { x0: 6, x1: 20, y0: 4, y1: 8, z0: -1, z1: 0 }, { x0: -4, x1: 4, y0: 4, y1: 5.5, z0: -14, z1: -8 }]);
  const path = [[0, 6], [0, 2], [5, 2], [5, -4], [0, -4], [0, -11], [0, -11], [0, -18]] as const, high = (z: number) => z < -8 && z > -14 ? 5.5 : 4;
  for (const i of [DOG, FOX, KID, PIGLET]) {
    let up = 0;
    const end = along(wall, i, 20, t => { const u = Math.min(path.length - 1.001, t / 2), n = Math.floor(u), [ax, az] = path[n], [bx, bz] = path[n + 1], x = ax + (bx - ax) * (u - n), z = az + (bz - az) * (u - n); return { x, z, y: high(z) }; }, p => {
      up = Math.max(up, p.y);
      const x = p.x - FARM[0], z = p.z - FARM[1]; assert.ok(!(z < -0.05 && z > -0.95 && (x < 3.9 || x > 6.1)), `${KINDS[i].name} went through the wall`);
    });
    assert.ok(up > 5.4, `${KINDS[i].name} never got up`); assert.ok(!end.lost && end.z - FARM[1] < -14, `${KINDS[i].name} was left at ${end.z - FARM[1]}`);
  }
});
test('while they stand still it goes about its own affairs near by, and does several different things', () => {
  for (const [i, k] of KINDS.entries()) {
    const did = new Set<number>();
    along(flat, i, 90, () => ({ x: 0, z: 0 }), (p, me, t) => { if (t > 2) assert.ok(off(p, me) < 7, `${k.name} wandered off`); if (p.since > 0.5) did.add(p.doing); });
    assert.ok(did.size >= 3, `${k.name} only did ${[...did]}`);
  }
});
test('one on a shoulder is there for as long as they are going anywhere', () => {
  for (const i of [PARROT, CRAB]) {
    let on = 0, n = 0;
    along(flat, i, 12, t => ({ x: 0, z: 20 - t * 4 }), (p, me, t) => { if (t < 3) return; n++; if (p.place === SHOULDER) { on++; assert.ok(p.y - me.y > 1.2 && off(p, me) < 0.5); } });
    assert.ok(on > n * 0.9, `${KINDS[i].name} ${on} of ${n}`);
  }
});

// ---- Where they wait
test('a few kinds are dealt to a match, well apart, differently each time, on ground that somebody can walk to', () => {
  const w = island(), seen = new Set<string>(), kinds = new Set<number>(); let few = 9;
  for (let s = 1; s < 7; s++) {
    let r = s * 7919; const all = deal(w, () => (r = r * 16807 % 2147483647) / 2147483647, []);
    few = Math.min(few, all.length); assert.ok(all.length <= 6); assert.equal(new Set(all.map(o => o.kind)).size, all.length);
    for (const o of all) { kinds.add(o.kind); seen.add(`${o.x},${o.z}`); assert.ok(!w.water.some(q => o.x > q.x0 && o.x < q.x1 && o.z > q.z0 && o.z < q.z1 && q.y > o.y + 0.05), 'in the water'); assert.ok(cellAt(landOf(w), o.x, o.z) >= 0); for (const q of all) assert.ok(q === o || Math.hypot(q.x - o.x, q.z - o.z) >= 60); }
  }
  assert.ok(few >= 4, `only ${few}`); assert.equal(kinds.size, KINDS.length); assert.ok(seen.size > 24);
});
test('the look hardly anybody sees is the last coat of each kind', () => { for (const [i, k] of KINDS.entries()) for (let c = 0; c < k.coats; c++) assert.equal(isOdd(lookOf(i, c, 0, 0)), c === k.coats - 1); });

// ---- In a match
type Pals = ReturnType<typeof pals>;
/** A match on the green, with `people` in it, and one of each of `kinds` put down there, waiting. */
function setup(kinds: readonly number[], people = 1, world: World = flat, dealt = false) {
  const all = Array.from({ length: people }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, connected: true }));
  let r = 77;
  const m = bare(new Splashdown({ settings: { ...R.defaults(), fill: 0, twist: NONE, party: people > 1 ? R.SOLO : R.defaults().party }, players: () => all, music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 } } as never, () => (r = (r * 16807) % 2147483647) / 2147483647, world), 'take'), seq = new Map<number, number>();
  const press = (id: number, k: Partial<K.Control> = {}) => { const n = (seq.get(id) ?? 0) + 1; seq.set(id, n); m.input(id, { a: 'run', k: [K.pack(n, K.tidy({ ...K.IDLE, ...k }))] } as never); };
  const go = (seconds: number, ks: Record<number, Partial<K.Control>> = {}, each?: () => void) => { for (let i = 0; i < seconds / TICK; i++) { if (m.phase.is('play')) m.phase.left = Math.max(m.phase.left, 9000); for (const p of all) press(p.id, ks[p.id]); m.tick(); each?.(); } };
  const body = (id = 1) => m.find(id)!.body as Jumper, host = (m as unknown as { host(): Host }).host(), parts = m.parts as Part[];
  // There is little room on the green, so it may take a few goes to find some for them all.
  let part = pals(host, [], undefined, kinds); for (let i = 0; i < 40 && part.all.length < kinds.length && !dealt; i++) part = pals(host, [], undefined, kinds);
  parts.splice(parts.findIndex(p => 'take' in p), 1, part);
  const place = (id: number, x: number, z: number, y = groundAt(world, x + FARM[0], z + FARM[1])) => { const b = body(id); delete b.aboard; delete b.air; Object.assign(b, { x: x + FARM[0], y, z: z + FARM[1], vx: 0, vy: 0, vz: 0, ground: true }); m.find(id)!.shield = 0; };
  go(G.COUNTDOWN + 0.2);
  const ones = kinds.map((k, i) => { const o = part.all.find(q => q.s.kind === k)!; if (dealt) return o; assert.ok(o, `${KINDS[k].name} is in the match`); Object.assign(o.home, { x: FARM[0] + i * 14, y: 4, z: FARM[1], yaw: 0 }); put(o.pal, o.home.x, 4, o.home.z, 0); o.pal.act = o.act; return o; });
  const tap = (id = 1, k: Partial<K.Control> = {}) => { go(TICK, { [id]: { ...k, b: K.DROP } }); go(4 * TICK, { [id]: k }); };
  for (let i = 0; i < people; i++) place(i + 1, i ? 30 + i * 3 : 0, i ? 30 : 6);
  const yawTo = (id: number, x: number, z: number) => Math.atan2(-(x - body(id).x), -(z - body(id).z));
  const own = (id = 1) => part.own!(id).pal ?? 0, view = () => part.view!().pals!;
  /** With them already. */
  const with_ = (n = 0, id = 1) => { const b = body(id); put(ones[n].pal, b.x, b.y, b.z + 1, 0); part.take(m.find(id) as Player, ones[n]); go(2); };
  return { m, host, parts, go, body, place, tap, ones, part, yawTo, own, view, with_ };
}

test('one press of G beside one and it comes along, one at a time, and the first goes home when a second is met', () => {
  const s = setup([FOX, DUCK]), [a, b] = s.ones;
  assert.equal(s.own(), 0); s.place(1, 0, 1.4); s.go(0.3); assert.equal(s.own(), a.n + 1, 'G is offered'); s.tap();
  assert.equal(a.by, 1); assert.equal(a.act[0] as number, GLAD); assert.equal(s.view().with[a.n], 1); assert.equal(s.view().met[a.n], 1);
  s.go(4); assert.notEqual(a.act[0], GLAD);
  s.place(1, 14, 1.4); s.go(0.3); s.tap(); assert.equal(b.by, 1); assert.equal(a.by, 0); assert.ok(a.act[0] === WAY || a.act[0] === AWAY);
  // Not while they look that way, and then as soon as their backs are turned.
  s.place(1, 0, 40); s.go(30); assert.equal(a.act[0], AWAY); s.place(1, 0, -30); s.go(3); assert.equal(a.act[0], WAIT, 'home again'); assert.ok(Math.hypot(a.pal.x - a.home.x, a.pal.z - a.home.z) < 0.01);
});
test('every one that waits comes down from where it waits and goes along, whatever its scene is made of', () => {
  const w = island(), s = setup(KINDS.map((_, i) => i), 1, w, true);
  for (const o of s.part.all) {
    const a = o.s.yaw, b = s.body(); let done = false;
    for (let i = 0; i < 8 && !done; i++) { const x = o.home.x - Math.sin(a + i) * 1.7, z = o.home.z - Math.cos(a + i) * 1.7, y = groundAt(w, x, z); if (Math.abs(y - o.s.y) > 0.7) continue; Object.assign(b, { x, y, z, vx: 0, vy: 0, vz: 0, ground: true }); delete b.aboard; delete b.air; done = true; }
    s.go(0.3); assert.equal(s.own(), o.n + 1, `${KINDS[o.s.kind].name} can be got at`);
    s.tap(); assert.equal(o.by, 1);
    s.go(1.5); s.go(3, { 1: { fwd: 1, yaw: s.yawTo(1, o.s.x * 2 - o.s.x, o.s.z) + Math.PI } }); s.go(2);
    assert.ok(o.act[0] !== WAIT && (!o.pal.here || Math.hypot(o.pal.x - b.x, o.pal.z - b.z) < 7), `${KINDS[o.s.kind].name} was left behind, ${Math.hypot(o.pal.x - b.x, o.pal.z - b.z)} m`);
  }
});
test('a second press pats it, but never when G has something else to do', () => {
  const s = setup([DOG]), [a] = s.ones; s.with_();
  s.go(6); const b = s.body(); put(a.pal, b.x + 1, 4, b.z, 0); a.pal.still = 5; s.go(0.2); assert.equal(s.own(), -a.n - 1); s.tap(); assert.equal(a.act[0], GLAD);
  s.go(4); s.parts.push({ view: () => ({}), reach: p => ({ x: p.body.x + 1, y: 4, z: p.body.z }) }); put(a.pal, b.x + 1, 4, b.z, 0); s.go(0.3); assert.equal(s.own(), 0);
});
test('when they are out it sits by where that was, goes with whoever is kind to it next, or else goes home', () => {
  const s = setup([RACCOON], 3), [a] = s.ones; s.with_();
  const { x, z } = s.body(); s.part.out!(s.m.find(1) as Player); s.m.find(1)!.alive = false;
  assert.equal(a.by, 0); assert.equal(a.act[0], STAY); s.go(3); assert.ok(Math.hypot(a.pal.x - x, a.pal.z - z) < 1.6);
  s.place(2, a.pal.x - FARM[0] + 1, a.pal.z - FARM[1]); s.go(0.3); s.tap(2); assert.equal(a.by, 2);
  s.part.out!(s.m.find(2) as Player); s.m.find(2)!.alive = false; s.place(3, 36, -30); s.go(110); assert.equal(a.act[0], WAIT);
});
test('one that has lost them turns up again by itself, from somewhere nobody was looking', () => {
  // A row of sheds to come out from behind.
  const w = green(Array.from({ length: 5 }, (_, i) => ({ x0: -30 + i * 12, x1: -24 + i * 12, y0: 4, y1: 8, z0: 8, z1: 11 }))), s = setup([DOG], 1, w), [a] = s.ones; s.with_();
  s.place(1, 0, -30); s.go(0.5); s.place(1, 0, 0); let popped = 0, was = a.pal.here;
  s.go(40, {}, () => { const b = s.body(); if (a.pal.here && !was) { popped++; assert.ok(Math.hypot(a.pal.x - b.x, a.pal.z - b.z) > 8, 'right beside them'); } was = a.pal.here; });
  assert.ok(popped <= 2); assert.ok(a.pal.here && Math.hypot(a.pal.x - s.body().x, a.pal.z - s.body().z) < 7);
});
test('the dog points at somebody lying low behind something, and not at one out in the open', () => {
  const w = green([{ x0: -3, x1: 3, y0: 4, y1: 7, z0: -3, z1: -2 }]), s = setup([DOG], 2, w), [a] = s.ones; s.with_();
  s.place(2, 6, 0); s.go(20); assert.notEqual(a.act[0], POINT, 'seen by anybody');
  s.place(2, 0, -5); let at: readonly number[] | null = null; s.go(25, { 2: { b: K.CROUCH } }, () => { if (a.act[0] === POINT) at ??= a.act; });
  assert.ok(at, 'pointed'); assert.ok(at![3] / 10 < a.pal.z, 'that way');
});
test('the goat sends off whoever comes up close behind its person, once in a while', () => {
  const s = setup([KID], 2), [a] = s.ones; s.with_(); s.go(16);
  let butted = 0; const b = s.body(); s.go(6, {}, () => { if (a.sign[0] === 1 && !butted) butted = Math.hypot(s.body(2).vx, s.body(2).vz); if (!butted) s.place(2, b.x - FARM[0], b.z - FARM[1] + 1.6); });
  assert.ok(butted > 3, `sent off at ${butted}`); assert.equal(s.m.find(2)!.alive, true); const n = a.sign[1]; s.place(2, b.x - FARM[0], b.z - FARM[1] + 1.6); s.go(3); assert.equal(a.sign[1], n, 'not again so soon');
  assert.ok(a.act[0] !== BUTT);
});
test('the piglet roots out whatever is lying near by that nobody has noticed', () => {
  const s = setup([PIGLET]), [a] = s.ones; s.with_(); s.host.lay('paint', [FARM[0] + 7, 4, FARM[1] + 4]);
  let at = Infinity; s.go(45, {}, () => { if (a.act[0] === ROOT) at = Math.min(at, Math.hypot(a.pal.x - FARM[0] - 7, a.pal.z - FARM[1] - 4)); });
  assert.ok(at < 1.4, `no nearer than ${at}`);
});
test('the parrot says what it last heard', () => {
  const s = setup([PARROT]), [a] = s.ones; s.with_(); s.go(2);
  s.go(0.1, { 1: { b: K.FIRE } }); let said = 0; s.go(25, {}, () => { if (a.sign[0] >= SHOT) said = a.sign[0]; }); assert.ok(said >= SHOT);
});
test('the raccoon goes off by itself and comes back with something', () => {
  const s = setup([RACCOON]), [a] = s.ones; s.with_(); const n = [...s.host.finds()].length; let carried = 0;
  s.go(140, {}, () => { carried = Math.max(carried, a.sign[0]); }); assert.ok(carried > 0, 'carries it where anybody can see'); assert.ok([...s.host.finds()].length > n, 'and puts it down');
});
test('water goes through one and only wets it, and it shakes itself', () => {
  const s = setup([DOG]), [a] = s.ones, { x, y, z } = a.pal;
  assert.equal(s.part.blocks!(x - 3, y + 0.2, z, 6, 0, 0), null); s.go(TICK * 2); assert.ok(a.wet > 0); assert.ok(s.view().wets[a.n] > 0);
});
test('what is sent is small, and the same again until something changes', () => {
  const s = setup([KID]), v = s.view(); assert.equal(v.who.length, s.part.all.length * EACH); s.go(1); assert.equal(s.view(), v); assert.ok(JSON.stringify(v).length < 700);
});
