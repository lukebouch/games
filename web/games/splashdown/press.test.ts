// What G is said to be for, against what a press of it does: a newcomer is put down beside things all over the island, in any mix of them, and must get what they were told.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { dice } from '../../kit/testing/match.ts';
import * as P from '../paintball/physics.ts';
import * as K from '../paintball/protocol.ts';
import { groundAt, type World } from '../paintball/world.ts';
import { GUN_OF, KINDS, NAMES, gunWith, isPocketed, type Kind } from './gear.ts';
import type { Jumper } from './jumper.ts';
import { Splashdown } from './match.ts';
import { plainly, type Part, type Spot } from './parts.ts';
import { LOOT } from './places.ts';
import { USE_ELSE, USE_FIND, type Own, type View } from './protocol.ts';
import * as R from './rules.ts';
import { NONE } from './twists/days.ts';

// The browser's side, with a stand-in for the page that has everything and does nothing.
const any: any = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : any), apply: () => any, construct: () => any, set: () => true, has: () => true });
registerHooks({ load(url, context, next) {
  if (/\.(css|svg|mp3)(\?.*)?$/.test(url)) return { format: 'module', source: 'export default ""', shortCircuit: true };
  const got = next(url, context);
  return url.endsWith('splashdown/sound/player.ts') ? { ...got, source: String(got.source).replaceAll('import.meta.glob', '(() => ({}))') } : got;
} });
const page = { document: any, window: globalThis, innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1, matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, localStorage: { getItem: () => null, setItem() {} }, requestAnimationFrame: () => 0, getComputedStyle: () => any, MutationObserver: class { observe() {} disconnect() {} }, Worker: any, Image: any, OffscreenCanvas: any, ImageData: any, AudioNode: any };
for (const [k, value] of Object.entries(page)) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
const { ride } = await import('./ride.ts');

type Inside = { lay(kind: Kind, at: K.Vec): void; parts: Part[]; world: World; take(p: K.PlayerView, asked?: boolean): boolean; got: Map<number, NonNullable<Own['got']>>; swaps(p: unknown): { kind: Kind; p: K.Vec }[] };
/** Everywhere there is something to press G for: what is there now, and the spots where things lie. */
const placesIn = (m: Splashdown): (() => Spot[])[] => {
  const of = (is: string) => m.parts.find(q => q.is === is) as any, craft = m.view().fleet;
  return [() => of('balloon').balloons.map((c: { at: Spot }) => c.at), () => of('folk').folk.map((f: { at: Spot }) => f.at), () => of('steed').all.map((s: { at: Spot }) => s.at), () => of('plant').plants.filter((g: { ripe: boolean }) => g.ripe),
    () => ((m as unknown as Inside).world.marks ?? []).filter(q => q.kind === 'craft' && craft.length || q.kind === 'chest'), () => LOOT.map(([x, y, z]) => ({ x, y, z }))];
};

for (const seed of [2, 5, 8]) test(`a press of G does what it was said to, and for whatever is most plainly in front of them (${seed})`, () => {
  const rnd = dice(seed), ctx = { settings: { ...R.defaults(), twist: NONE, fill: 0 }, players: () => [{ id: 1, name: 'Ada', color: 0, connected: true }], music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 } };
  const m = new Splashdown(ctx as never, rnd), in_ = m as unknown as Inside, p = m.find(1)!;
  let n = 0, did: string | null = null, got: Kind = 'paint', me: unknown = null;
  for (const q of m.parts) { const { press } = q; if (press) q.press = who => { const yes = press.call(q, who); if (yes) did = q.is ?? USE_ELSE; return yes; }; }
  const { take } = in_; in_.take = function (who, asked) { const yes = take.call(this, who, asked); if (yes && asked) { did = USE_FIND; got = this.got.get(1)!.kind; } return yes; };
  const step = (b = 0) => { m.input(1, { a: 'run', k: [K.pack(++n, K.tidy({ ...K.IDLE, yaw: p.yaw, b: b | K.holding(p.weapon.gun) }))] } as never); m.tick(); };
  const says = ride({ field: any, signal: new AbortController().signal, myId: 1, hud: any, holding: () => 0, yaw: () => p.yaw, me: () => me, world: () => in_.world, left: () => 300, tell() {}, say() {}, name: () => 'Ada', sound() {}, splash() {}, burst() {} } as never);
  const told = () => { const v = JSON.parse(JSON.stringify(m.view())) as View, o = JSON.parse(JSON.stringify(m.viewFor(1))) as Own; me = { ...structuredClone(p.body), ...structuredClone(p.weapon) }; says.view(v, o, 0); says.frame(1 / 30, v.tick, 0); return [says.ask(), o.use] as const; };
  while (!m.phase.is('play')) step();
  const all = placesIn(m), guns = KINDS.filter(k => GUN_OF[k] !== undefined || isPocketed(k)), tried = new Map<string, number>(); let mixed = 0;
  for (let i = 0; i < 260; i++) {
    const l = all[i % all.length](), s = l[Math.floor(rnd() * l.length)]; if (!s) continue;
    const a = rnd() * 7, d = 0.4 + rnd() * 2.4, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, b = p.body as Jumper;
    for (const k of ['aboard', 'air', 'laid', 'ride', 'rail', 'drive', 'seat', 'swim', 'line', 'glide', 'breath', 'mount', 'whirl', 'snow', 'tumble', 'ate', 'herd'] as const) delete b[k];
    Object.assign(b, { x, y: groundAt(in_.world, x, z) + 0.02, z, vx: 0, vy: 0, vz: 0 });
    if (!P.fits(in_.world, x, b.y + 0.05, z) || Math.abs(b.y - s.y) > 3) continue;
    // Their hands are full, and now and then there is something more lying about, or two or three.
    m.phase.left = Math.max(m.phase.left, 20000); p.shield = 600; P.draw(p.weapon, ([2, 0, 1] as const).map(gun => gunWith(gun)), 2);
    for (let k = Math.floor(rnd() * 4) - 1; k > 0; k--) in_.lay(guns[Math.floor(rnd() * guns.length)], [x + rnd() * 1.6 - 0.8, b.y, z + rnd() * 1.6 - 0.8]);
    p.yaw = rnd() * 6.283; for (let k = 0; k < 10 || (m.ticks + 1) % 3; k++) step();
    // A wave, a twister or an avalanche on its way is said first, and what is as plain as something else could go either way by the time they press.
    if (b.tide || b.gale || b.slip) continue;
    const [line, use] = told(), there = [...in_.parts.flatMap(q => { const at = q.reach?.(p); return at ? [{ is: q.is ?? USE_ELSE, d: plainly(p, at) }] : []; }), ...in_.swaps(p).slice(0, 1).map(f => ({ is: USE_FIND, d: plainly(p, { x: f.p[0], z: f.p[2] }) }))].sort((q, o) => q.d - o.d);
    if (there.length > 1 && there[1].d - there[0].d < 0.05) continue;
    did = null; const at = `${line} at ${x.toFixed(1)}, ${z.toFixed(1)}, with ${there.map(q => `${q.is} ${q.d.toFixed(2)}`).join(', ')}`;
    step(K.DROP); step();
    assert.equal(use, there[0]?.is, `the plainest is what they are told of: ${at}`);
    if (use) assert.equal(did, use, `and what they get: ${at}`);
    // A chest has nothing to say. It opens as they walk up to it.
    if (use && use !== 'chest') assert.ok(line, `something is said: ${at}`);
    if (did === USE_FIND) assert.ok(line!.endsWith(NAMES[got]), `they get the one it named, and not the ${NAMES[got]}: ${at}`); else assert.ok(!line?.includes(' to swap your ') || use === 'folk', `nothing is said of swapping: ${at}`);
    if (use) tried.set(use, (tried.get(use) ?? 0) + 1); if (there.length > 1) mixed++;
    for (let k = 0; k < 3 && (b.drive || b.seat || b.mount || b.rail); k++) { step(K.DROP); step(); }
    m.dropped.length = 0;
  }
  assert.ok(tried.size >= 5 && mixed > 15, `${[...tried].join(' · ')} and ${mixed} with more than one thing there`);
});
