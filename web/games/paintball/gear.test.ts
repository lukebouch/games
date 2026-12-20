import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import * as Gear from './gear.ts';
import { PaintballMatch, paintball } from './match.ts';
import { Kit } from './kit.ts';
import { testMatch } from '../../kit/testing/match.ts';
import type { World } from './world.ts';

const E = -Math.PI / 2;
const yard = (f: (k: Kit) => void = () => {}): World => {
  const k = new Kit({ name: 't', w: 64, d: 56 });
  k.zone(0, 0, 20, 6, 6);
  for (let i = 0; i < 8; i++) { k.spawn(0, -28, -14 + i * 4); k.spawn(1, 28, -14 + i * 4); }
  f(k);
  return k.done();
};
function setup(change: Partial<G.Settings> = {}, w = yard(), n = 2) {
  const t = testMatch({ ...paintball, start: ctx => new PaintballMatch({ ...ctx, settings: ctx.settings as G.Settings }, w, () => 0.4) }, n, { map: 0, mode: 1, fill: 0, ...change }), { m } = t;
  while (m.phase.is('ready')) t.tick();
  let seq = 0;
  const go = (ks: Record<number, Partial<K.Control>> = {}, ticks = 1) => { for (let i = 0; i < ticks; i++) { seq++; for (const p of m.players) m.input(p.id, { a: 'run', k: [K.pack(seq, K.tidy({ ...K.IDLE, yaw: p.yaw, ...ks[p.id] }))] }); t.tick(); } };
  const put = (id: number, x: number, z: number) => { const p = m.find(id)!; p.body = P.newBody(x, 0, z); p.body.ground = true; p.trail = []; p.shield = 0; p.alive = true; p.back = 0; return p; };
  return { m, go, put, t };
}
const use = (item: G.Item) => K.USE | K.holding(item);

test('the sniper is faster, flatter and slower to fire, and a gun is for life', () => {
  const w = yard(), drop = (gun: G.Gun) => { const b = P.shot(0, 1.65, 0, E, 0, 1, 1, gun); let n = 0; while (b.x < 20) { P.stepBall(w, b); n++; } return { n, y: b.y }; };
  const a = drop(G.RIFLE), b = drop(G.SNIPER);
  assert.ok(b.n < a.n / 2 && 1.65 - b.y < (1.65 - a.y) / 4);
  const m = P.newMarker(G.SNIPER), at: number[] = [];
  for (let i = 0; i < 400 && at.length < 2; i++) if (P.trigger(m, { ...K.IDLE, b: K.FIRE }, { ...P.newBody(0, 0, 0), ground: true })) at.push(i);
  assert.deepEqual([m.gun, at[1] - at[0], m.ammo], [G.SNIPER, G.GUNS[G.SNIPER].fire, 3]);
});

test('three in a row earn a grenade, ten a sentry, and being splatted costs only the streak', () => {
  const { m, go, put } = setup();
  // Kept at the first rank, which brings no grenades of its own (ranks.test.ts).
  const splat = (a: number, b: number) => { const p = put(a, 10, 0); p.marker = P.newMarker(); p.points = 0; put(b, 13, 0); go({ [a]: { b: K.FIRE, yaw: E } }); go({}, 12); };
  for (let i = 0; i < 2; i++) splat(1, 2);
  assert.deepEqual(m.viewFor(1).kit, { streak: 2, grenades: 0, sentries: 0 });
  for (let i = 0; i < 7; i++) splat(1, 2);
  assert.deepEqual(m.viewFor(1).kit, { streak: 9, grenades: 3, sentries: 0 });
  for (let i = 0; i < 11; i++) splat(1, 2);
  assert.deepEqual(m.viewFor(1).kit, { streak: 20, grenades: 6, sentries: 2 });
  splat(2, 1);
  assert.deepEqual(m.viewFor(1).kit, { streak: 0, grenades: 6, sentries: 2 });
});

test('a grenade splats everyone near it who is in the open, and not its thrower', () => {
  const { m, go, put } = setup({}, yard(k => k.box(0.4, 3, 6, '#fff', 14, 0, 0)), 3);
  const p = put(1, 4, 0); put(2, 12, 2); put(3, 15.5, 0); p.grenades = 1;
  go({ 1: { b: use(G.GRENADE), yaw: E } });
  assert.deepEqual([m.nades.length, p.grenades], [1, 0]);
  go({ 1: { b: use(G.GRENADE), yaw: E } }, 1); assert.equal(m.nades.length, 1);
  go({}, G.FUSE);
  assert.deepEqual([m.nades.length, m.find(1)!.alive, m.find(2)!.alive, m.find(3)!.alive], [0, true, false, true]);
  assert.equal(p.splats, 1);
  const { events } = m.view();
  assert.ok(events.some(e => e.e === 'boom') && events.some(e => e.e === 'paint') && events.some(e => e.e === 'out'));
});

test('nothing is thrown or placed by those who have none, or who hold something else', () => {
  const { m, go, put } = setup(), p = put(1, 4, 0);
  for (const i of [0, 1, 2, 3] as const) go({ 1: { b: use(i) } });
  p.grenades = p.sentries = 1;
  go({ 1: { b: use(G.RIFLE) } });
  assert.deepEqual([m.nades.length, m.sentries.length], [0, 0]);
  go({ 1: { b: K.FIRE | K.holding(G.GRENADE) } }); assert.equal(m.balls.length, 0);
});

test('a sentry shoots enemies in its arc and range and no others, and its splats score without adding to the streak', () => {
  const at = (x: number, z: number, team = false) => {
    const { m, go, put } = setup(team ? { mode: 0 } : {}), p = put(1, -2, 0), q = put(2, x, z);
    if (team) q.team = p.team;
    p.sentries = 1;
    go({ 1: { b: use(G.SENTRY), yaw: E } });
    assert.deepEqual([m.sentries.length, p.sentries], [1, 0]);
    put(1, -20, 20);
    let least = 9, most = -9;
    for (let i = 0; i < 100; i++) { go(); for (const s of m.sentries) { least = Math.min(least, s.aim - E); most = Math.max(most, s.aim - E); } }
    assert.ok(least >= -G.SENTRY_ARC - 1e-9 && most <= G.SENTRY_ARC + 1e-9);
    return [q.outs, p.splats, p.streak];
  };
  assert.deepEqual(at(10, 0), [1, 1, 0]);
  assert.deepEqual(at(10, 3), [1, 1, 0]);
  assert.deepEqual(at(10, 6), [0, 0, 0]);
  assert.deepEqual(at(-8, 0), [0, 0, 0]);
  assert.deepEqual(at(24, 0), [0, 0, 0]);
  assert.deepEqual(at(10, 0, true), [0, 0, 0]);
});

test('a sentry needs room, stays until enough paint breaks it, blinking near the end, and goes when its owner does', () => {
  const wall = setup({}, yard(k => k.box(0.4, 3, 6, '#fff', 5, 0, 0))), p = wall.put(1, 4, 0);
  p.sentries = 1; wall.go({ 1: { b: use(G.SENTRY), yaw: E } });
  assert.deepEqual([wall.m.sentries.length, p.sentries], [0, 1]);
  const a = setup({}, yard(), 3); a.put(1, 4, 0).sentries = 1; a.go({ 1: { b: use(G.SENTRY), yaw: E } });
  a.go({}, G.ticks(200)); assert.equal(a.m.sentries.length, 1); assert.ok(a.m.view().sentries![0].end === undefined);
  // From behind it, out of its arc: its owner's paint does it no harm, anyone else's does.
  const s = a.m.sentries[0], pitch = Math.atan2(s.y + 0.6 - G.EYE, 6);
  const fire = (id: number, ticks: number) => {
    const events: K.GameEvent[] = [];
    for (let i = 0; i < ticks && a.m.sentries.includes(s); i++) { const q = a.m.find(id)!; if (q.marker.ammo < 2) q.marker = P.newMarker(); a.go({ [id]: { b: K.FIRE, yaw: E, pitch } }); events.push(...a.m.view().events); }
    return events;
  };
  a.put(2, -20, 20); a.put(1, s.x - 6, s.z);
  assert.equal(fire(1, 60).filter(e => e.e === 'ding').length, 0);
  a.put(1, -20, -20); a.put(2, s.x - 6, s.z);
  let dings = 0, worn = -1;
  for (let i = 0; i < 400 && a.m.sentries.includes(s); i++) { dings += fire(2, 1).filter(e => e.e === 'ding').length; if (worn < 0 && a.m.view().sentries?.[0]?.end) worn = dings; }
  assert.deepEqual([a.m.sentries.length, dings, worn], [0, G.SENTRY_HP, G.SENTRY_HP - G.SENTRY_WORN]);
  a.put(1, 4, 0).sentries = 1; a.go({ 1: { b: use(G.SENTRY), yaw: E } }); assert.equal(a.m.sentries.length, 1);
  a.t.remove(1); a.go(); assert.equal(a.m.sentries.length, 0);
});

test('nobody has more than two sentries down: another takes the place of their oldest', () => {
  const { m, go, put } = setup({}, yard(), 3);
  for (const z of [-20, 0, 20]) { put(1, 0, z).sentries = 1; go({ 1: { b: use(G.SENTRY), yaw: E } }); go({}, G.USE_TICKS + 1); }
  assert.deepEqual(m.sentries.map(s => Math.round(s.z)), [0, 20]);
});

test('sentries of one side keep apart, whoever put them down, and the other side’s don’t count', () => {
  const place = (mode: number, who: 'me' | 'mate' | 'foe', far: number) => {
    const { m, go, put } = setup({ mode }, yard(), 4), a = put(1, -8, 0), b = who === 'me' ? a : m.players.find(p => p !== a && (p.team === a.team) === (who === 'mate'))!;
    a.sentries = 1; go({ 1: { b: use(G.SENTRY), yaw: E } }); assert.equal(m.sentries.length, 1);
    a.sentries = b.sentries = 1; go({}, G.USE_TICKS + 1); for (const p of m.players) put(p.id, -25, 20 + p.id);
    const q = put(b.id, -8 + far, 0); q.shield = 999; go({ [b.id]: { b: use(G.SENTRY), yaw: E } });
    return [m.sentries.length, q.sentries];
  };
  for (const who of ['me', 'mate'] as const) { assert.deepEqual(place(0, who, 14.5), [1, 1]); assert.deepEqual(place(0, who, 15.5), [2, 0]); }
  assert.deepEqual(place(0, 'foe', 5), [2, 0]);
  assert.deepEqual(place(1, 'mate', 5), [2, 0]);
  assert.deepEqual(place(1, 'me', 5), [1, 1]);
});

test('no sentry near the other side’s base, at any height, nor without teams near either', () => {
  const w = yard(k => k.base(1, 20, 0, 'w')), q = w.bases[0];
  for (const [side, off, want] of [[0, 9.9, 'base'], [0, 10.1, null], [1, 1, null], [-1, 9.9, 'base'], [-1, 10.1, null]] as const) assert.equal(Gear.crowded(w, side, q.x0 - off, 0, []), want);
  assert.equal(Gear.crowded(w, 0, q.x0 - 7.5, q.z1 + 7.5, []), null);
});

test('a rocket lobbed by the map comes down where it was aimed, and goes no further than its reach', () => {
  const w = yard();
  for (const [x, z, y] of [[10, 0, 0], [0, -35, 0], [-30, 30, 0], [42, 0, 0], [20, 5, 3], [8, -3, -1]]) {
    const at = P.lob(x, y - 1.65, z)!, b = P.shot(0, 1.65, 0, at.yaw, at.pitch, 1, 1, G.RPG);
    assert.ok(at.pitch >= G.ROCKET_PITCH);
    // Down to the height aimed at, as if a floor were there.
    let n = 0;
    while (!(b.vy < 0 && b.y <= y) && n++ < G.GUNS[G.RPG].life) P.stepBall(w, b);
    assert.ok(Math.hypot(b.x - x, b.z - z) < 0.5, `aimed at ${x} ${z}, came down at ${b.x.toFixed(2)} ${b.z.toFixed(2)}`);
  }
  assert.equal(P.lob(G.ROCKET_REACH + 1, 0, 0), null);
  assert.ok(P.lob(G.ROCKET_REACH - 1, 0, 0));
  // Fired level it still leaves on a lob.
  const flat = P.shot(0, 1.65, 0, E, 0, 1, 1, G.RPG);
  close(Math.atan2(flat.vy, Math.hypot(flat.vx, flat.vz)), G.ROCKET_PITCH);
});
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('a rocket comes down over a wall on whoever it was aimed at, splats those near it, and spares its owner and those further off', () => {
  const { m, go, put } = setup({ mode: G.FREE_FOR_ALL }, yard(k => k.box(0.4, 3, 6, '#fff', 14, 0, 0)), 4);
  const p = put(1, 0, 0); p.marker = P.newMarker(G.RPG);
  put(2, 20, 0); put(3, 24, 8); put(4, 20, 24);
  go({}, 5);
  const at = P.lob(20, -1.65, 0)!;
  go({ 1: { b: K.FIRE | K.holding(G.RPG), yaw: at.yaw, pitch: at.pitch } });
  assert.deepEqual([m.balls.length, p.marker.ammo], [1, G.GUNS[G.RPG].hopper - 1]);
  for (let i = 0; i < G.GUNS[G.RPG].life && m.balls.length; i++) go();
  assert.deepEqual([m.balls.length, m.find(1)!.alive, m.find(2)!.alive, m.find(3)!.alive, m.find(4)!.alive], [0, true, false, false, true]);
  // About half the paint goes up into the sky; the rest lands.
  const marks = m.view().events.filter(e => e.e === 'paint' && e.quiet).length;
  assert.ok(marks >= G.ROCKET_MARKS / 3 && marks <= G.ROCKET_MARKS, `${marks} marks`);
});

test('a rocket at its owner\'s feet does them no harm', () => {
  const { m, go, put } = setup({ mode: G.FREE_FOR_ALL }, yard(), 2);
  const p = put(1, 0, 0); p.marker = P.newMarker(G.RPG); put(2, 0, 20);
  go({}, 5);
  go({ 1: { b: K.FIRE | K.holding(G.RPG), pitch: K.MAX_PITCH } });
  for (let i = 0; i < G.GUNS[G.RPG].life && m.balls.length; i++) go();
  assert.deepEqual([m.balls.length, m.find(1)!.alive, m.find(2)!.alive], [0, true, true]);
});
