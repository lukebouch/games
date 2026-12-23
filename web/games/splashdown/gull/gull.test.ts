import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TICK } from '../../../shared/protocol.ts';
import * as K from '../../paintball/protocol.ts';
import { lieAt } from '../../paintball/world.ts';
import type { Jumper } from '../jumper.ts';
import { Splashdown } from '../match.ts';
import * as R from '../rules.ts';
import { NONE } from '../twists/days.ts';
import { CEILING, OUT, fly, hatch } from './fly.ts';
import { DIZZIED, DOWN, GULL } from './server.ts';

const seeded = (seed: number) => { let r = seed * 7919 + 1; return () => { r = (r + 0x6d2b79f5) | 0; let n = r; n = Math.imul(n ^ n >>> 15, n | 1); n ^= n + Math.imul(n ^ n >>> 7, n | 61); return ((n ^ n >>> 14) >>> 0) / 4294967296; }; };
/** Two people and some robots down on the island, the first of them out. */
function setup() {
  const all = [1, 2].map(id => ({ id, name: `P${id}`, color: id, connected: true }));
  const ctx = { settings: { ...R.defaults(), fill: 1, party: R.SOLO, twist: NONE }, players: () => all, music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 } } as never;
  const m = new Splashdown(ctx, seeded(5)); let seq = 0;
  /** Ticks with the first one's controls held so. */
  const go = (seconds: number, k: Partial<K.Control> = {}) => { for (let i = 0; i < seconds / TICK; i++) { m.input(1, { a: 'run', k: [K.pack(++seq, K.tidy({ ...K.IDLE, ...k }))] }); m.tick(); } };
  go(4);
  for (const [i, p] of m.players.entries()) { const b = p.body as Jumper, x = 8 + (i ? 120 + i * 3 : 0), z = -21; delete b.aboard; delete b.air; Object.assign(b, { x, y: lieAt(m.world, x, z), z, vx: 0, vy: 0, vz: 0, ground: true }); p.shield = 1e9; }
  const out = () => { const p = m.find(1)!; p.alive = false; m['eliminate'](p, 'splat'); };
  const gull = () => { const g = m.view().gulls; if (!g?.length) return null; assert.equal(g.length, GULL); const [id, x, y, z, yaw, pitch, f] = g; return { id, x, y, z, yaw, pitch, f }; };
  return { m, go, out, gull };
}

test('someone who is out can be a gull with Jump, and stop, but nobody who is still in', () => {
  const { go, out, gull } = setup();
  go(0.2, { b: K.JUMP }); assert.equal(gull(), null);
  // Still holding it from when they were hit, or too soon to have seen who did it.
  out(); go(0.5, { b: K.JUMP }); go(0.2); go(0.1, { b: K.JUMP }); assert.equal(gull(), null);
  go(1.5); assert.equal(gull(), null);
  go(0.1, { b: K.JUMP }); assert.equal(gull()?.id, 1);
  go(1); go(0.1, { b: K.GADGET }); assert.equal(gull(), null);
  go(0.5); go(0.1, { b: K.JUMP }); assert.ok(gull());
});

test('it flies where they look, lands on what is under it and takes off again', () => {
  const { go, out, gull } = setup(); out(); go(2); go(0.1, { b: K.JUMP });
  const a = gull()!; go(2, { fwd: 1, pitch: 0.4 }); const b = gull()!;
  assert.ok(b.y > a.y + 8, `up to ${b.y} from ${a.y}`); assert.ok(b.z < a.z - 15, 'north');
  go(12, { fwd: -1, pitch: -0.6 }); const c = gull()!; assert.ok(c.f & DOWN, 'down');
  go(1); assert.ok(Math.hypot(gull()!.x - c.x, gull()!.z - c.z) < 1, 'and stays there');
  go(0.8, { b: K.JUMP }); assert.ok(!(gull()!.f & DOWN) && gull()!.y > c.y + 1.5, 'and up again');
});

test('it never gets into the ground, over the edge or out of sight above', () => {
  const { m } = setup(), rnd = seeded(3), w = m.world;
  for (let n = 0; n < 12; n++) {
    const g = hatch((rnd() - 0.5) * w.w, 60, (rnd() - 0.5) * w.d); let yaw = rnd() * 6, pitch = 0, b = 0, fwd = 0;
    for (let i = 0; i < 60 * 40; i++) {
      if (i % 50 === 0) { yaw += rnd() * 3 - 1.5; pitch = rnd() * 2.4 - 1.4; b = rnd() < 0.4 ? K.JUMP : 0; fwd = Math.round(rnd() * 2 - 1); }
      fly(w, g, K.tidy({ b, fwd, side: 0, yaw, pitch }));
      assert.ok(Number.isFinite(g.x + g.y + g.z)); assert.ok(g.y < CEILING + 25); assert.ok(Math.abs(g.x) < w.w / 2 + OUT + 30 && Math.abs(g.z) < w.d / 2 + OUT + 30);
      if (Math.abs(g.x) < w.w / 2 - 1 && Math.abs(g.z) < w.d / 2 - 1) assert.ok(g.y > w.terrain.h[Math.floor(g.z + w.d / 2) * w.w + Math.floor(g.x + w.w / 2)] - 0.01);
    }
  }
});

test('the open sea past the edges holds it up, and it can fly home from there', () => {
  const { m } = setup(), w = m.world, sea = w.backdrop.land!.water;
  for (const [x, z, yaw] of [[w.w / 2 + 30, 0, Math.PI / 2], [-w.w / 2 - 30, 0, -Math.PI / 2], [0, w.d / 2 + 30, 0], [0, -w.d / 2 - 30, Math.PI]]) for (const dizzy of [0, 200]) {
    const g = hatch(x, 15, z); g.dizzy = dizzy;
    for (let i = 0; i < 60 * 8; i++) { fly(w, g, K.tidy({ b: 0, fwd: 0, side: 0, yaw: yaw + Math.PI / 2, pitch: -1.4 })); assert.ok(g.y >= sea, `under the sea at ${g.y}`); }
    assert.ok(g.down && g.y === sea, 'afloat');
    for (let i = 0; i < 60 * 8; i++) fly(w, g, K.tidy({ b: i < 120 ? K.JUMP : 0, fwd: 1, side: 0, yaw, pitch: i < 120 ? 0.5 : 0 }));
    assert.ok(Math.abs(g.x) < w.w / 2 && Math.abs(g.z) < w.d / 2 && g.y > sea, 'home');
  }
});

test('ground it is somehow inside puts it back on top', () => {
  const { m } = setup(), w = m.world, x = 8.5, z = -20.5, top = lieAt(w, x, z), g = hatch(x, top - 0.5, z);
  g.vy = -5; g.up = 0; fly(w, g, K.IDLE); assert.ok(g.y >= top);
});

test('paint it drops lands on heads and does them no harm', () => {
  const { m, go, out, gull } = setup(); out(); go(2); go(0.1, { b: K.JUMP }); go(1, { b: K.JUMP });
  const p = m.find(2)!, g = gull()!; p.shield = 0;
  // Right under it, and it goes on as it was, so a little further along.
  const b = p.body; b.x = g.x; b.z = g.z; b.y = lieAt(m.world, g.x, g.z);
  for (let i = 0; i < 8 && !m.viewFor(1).gull?.[1]; i++) { go(0.02, { b: K.FIRE, fwd: -1 }); for (let j = 0; j < 100; j++) { const d = m.view().dabs?.[0]; if (d) { const t = (m.ticks - d.t) * TICK; b.x = d.p[0] + d.v[0] * t; b.z = d.p[2] + d.v[2] * t; } go(TICK, { fwd: -1 }); } }
  assert.ok(m.viewFor(1).gull![1] > 0, 'hit'); assert.ok(p.alive); assert.equal(m.find(1)!.splats, 0);
  assert.equal(m.viewFor(2).gull, undefined);
});

test('it eats fries, there are always more, and paint only makes it dizzy', () => {
  const { m, go, out, gull } = setup(); out(); go(2); go(0.1, { b: K.JUMP });
  const part = m.parts.find(p => p.after)!, f = m.view().fries!; assert.equal(f.length, 9);
  for (let i = 0; i < 9; i += 3) assert.ok(Math.abs(f[i]) < m.world.w / 2 && Math.abs(f[i + 2]) < m.world.d / 2);
  // Up over everything, across to whichever is nearest, and down on top of it.
  const steer = (x: number, y: number, z: number, until: () => boolean) => { for (let i = 0; i < 2400 && !until(); i++) { const g = gull()!, d = Math.hypot(x - g.x, z - g.z); go(TICK, { yaw: Math.atan2(-(x - g.x), -(z - g.z)), pitch: Math.atan2(y - g.y, Math.max(0.2, d)), fwd: d < 12 ? -1 : 0, b: y > g.y + 4 ? K.JUMP : 0 }); } };
  const near = [0, 3, 6].sort((i, j) => Math.hypot(f[i] - gull()!.x, f[i + 2] - gull()!.z) - Math.hypot(f[j] - gull()!.x, f[j + 2] - gull()!.z))[0], [x, y, z] = f.slice(near, near + 3), eaten = () => m.viewFor(1).gull![0] > 0;
  steer(x, y + 25, z, () => eaten() || Math.hypot(x - gull()!.x, z - gull()!.z) < 2); steer(x, y + 0.2, z, eaten);
  assert.equal(m.viewFor(1).gull![0], 1); assert.equal(m.view().fries!.length, 9); assert.notDeepEqual(m.view().fries, f);
  const g = gull()!, along = part.blocks!(g.x - 1, g.y + 0.2, g.z, 2, 0, 0); assert.ok(along !== null && along > 0.2 && along < 0.8);
  part.hit!(m.find(2)!, [g.x, g.y, g.z]); go(TICK); assert.ok(gull()!.f & DIZZIED);
  assert.equal(part.blocks!(g.x - 1, g.y + 8, g.z, 2, 0, 0), null);
  go(3); assert.ok(!(gull()!.f & DIZZIED));
});
