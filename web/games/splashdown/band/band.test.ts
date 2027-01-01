import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finish } from '../../../kit/steps.ts';
import { isRobot } from '../../../kit/robots.ts';
import { seeded } from '../../../kit/math.ts';
import { Rig } from '../../../kit/three/rig.ts';
import { TICK } from '../../../shared/protocol.ts';
import * as G from '../fight/numbers.ts';
import * as K from '../fight/messages.ts';
import { bagOf } from '../fight/guns.ts';
import { fits } from '../../../engine/body.ts';
import { cast, groundAt, type World } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import { step, type Jumper } from '../drop.ts';
import { gunWith } from '../gear.ts';
import { pocket } from '../arms/pocket.ts';
import { island } from '../island.ts';
import { Splashdown } from '../match.ts';
import type { Part } from '../parts.ts';
import * as R from '../rules.ts';
import { NONE } from '../twists/days.ts';
import { landOf, walks } from '../wildlife/land.ts';
import type { Wildlife } from '../wildlife/wildlife.ts';
import { MADE, PLAYS, POSES, SET, SITS, bands, turnOf, type One } from './company.ts';
import { KINDS } from './kinds.ts';
import { deal, make, sits, type Left, type Sit } from './places.ts';
import { newPosed, playing, rest } from './poses.ts';
import type { Band } from './server.ts';

const world = island();
/** Works out every control again as their browser would, from the same body, and checks that it comes to the same. */
class Watched extends Splashdown {
  checked = 0;
  protected override move(p: Player, k: K.Control) {
    const at = !!(p.body as Jumper).perch;
    const b = at ? (structuredClone(p.body) as Jumper) : null;
    const m = at ? structuredClone(p.weapon) : p.weapon;
    const ball = super.move(p, k);
    if (b) {
      step((this as unknown as { land: World }).land, b, m, k, false, this.ticks);
      assert.deepEqual({ ...b, pack: 0 }, { ...(p.body as Jumper), pack: 0 });
      this.checked++;
    }
    return ball;
  }
}
function setup(people = 1, more: Partial<ReturnType<typeof R.defaults>> = {}, seed = 77) {
  const all = Array.from({ length: people }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, connected: true }));
  const m = new Watched(
    {
      settings: { ...R.defaults(), fill: 0, twist: NONE, ...(people > 1 ? { party: R.SOLO } : {}), ...more },
      players: () => all,
      music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
    } as never,
    seeded(seed),
    undefined,
    undefined,
    0,
  );
  const seq = new Map<number, number>();
  const press = (id: number, k: Partial<K.Control> = {}) => {
    const n = (seq.get(id) ?? 0) + 1;
    seq.set(id, n);
    m.input(id, { a: 'run', k: [K.pack(n, K.tidy({ ...K.IDLE, ...k }))] } as never);
  };
  const go = (seconds: number, ks: Record<number, Partial<K.Control>> = {}, each?: () => void) => {
    for (let i = 0; i < Math.round(seconds / TICK); i++) {
      for (const p of all) press(p.id, ks[p.id]);
      m.tick();
      each?.();
    }
  };
  const body = (id = 1) => m.find(id)!.body as Jumper;
  const part = m.parts.find((p): p is Band => 'sits' in p)!;
  const put = (id: number, x: number, y: number, z: number) => {
    const b = body(id);
    delete b.aboard;
    delete b.air;
    Object.assign(b, { x, y, z, vx: 0, vy: 0, vz: 0, ground: true });
    m.find(id)!.shield = 0;
  };
  go(G.COUNTDOWN + 0.2);
  const at = (q: Left | Sit) => ('fx' in q ? ([q.fx, q.fy + 0.02, q.fz] as const) : ([q.x, q.y + 0.02, q.z] as const));
  /** Walks up to it and presses G. */
  const use = (id: number, q: Left | Sit) => {
    put(id, ...at(q));
    go(2 * TICK);
    go(TICK, { [id]: { b: K.DROP } });
    go(2 * TICK);
  };
  return { m, go, body, put, use, part, at };
}
const alone = (s: ReturnType<typeof setup>, far = 6) =>
  s.part.left.find(
    q => s.part.left.every(o => o === q || Math.hypot(o.x - q.x, o.z - q.z) > far) && q.kind !== 'organ',
  )!;

test('every match leaves its instruments somewhere else, all of them on the floor, with room to play, and two or more in at least one place', () => {
  const seen = new Set<string>();
  let bandsOf = 0;
  for (let n = 1; n <= 10; n++) {
    const rnd = seeded(n * 77);
    const made = make(world, rnd);
    const all = finish(deal(world, rnd));
    seen.add(JSON.stringify(all));
    assert.ok(all.length >= 8 && all.length < 30 && new Set(all.map(q => q.kind)).size > 5, `${all.length}`);
    assert.ok(made.made.length > 2 && made.made.length < 9);
    for (const q of all) {
      assert.ok(fits(world, q.x, q.y + 0.03, q.z), `${q.kind} at ${q.x}, ${q.z}`);
      const h = cast(world, q.x, q.y + 0.5, q.z, 0, -1, 0, 1);
      assert.ok(h && Math.abs(h.y - q.y) < 0.06, `${q.kind} in the air at ${q.x}, ${q.z}`);
    }
    if (all.some(q => all.filter(o => Math.hypot(o.x - q.x, o.z - q.z) < 14).length > 2)) bandsOf++;
  }
  assert.equal(seen.size, 10);
  assert.equal(bandsOf, 10);
});
test('whoever plays the alphorn that is part of the island sits behind it, with their mouth to it and both hands on it', () => {
  const q = finish(deal(world, seeded(7))).find(q => q.look < 0)!;
  const p = newPosed();
  const at = { x: 0, y: 0, z: 0 };
  const r = new Rig(() => {});
  assert.ok(q);
  playing(p, q.kind, { look: q.look, beat: 2.3, busy: 1, flash: 0, far: false }, 1);
  rest(p, at, q.x, q.y, q.z, q.yaw);
  const body = () =>
    r
      .reset()
      .move(at.x, at.y + p.up, at.z)
      .ry(p.yaw)
      .rx(p.pitch)
      .rz(-p.roll)
      .move(0, -1.25, 0)
      .scale(0.94);
  const horn = world.boxes.filter(
    b => Math.hypot((b.x0 + b.x1) / 2 - q.x, (b.z0 + b.z1) / 2 - q.z) < 3 && b.y0 > q.y + 0.4 && b.y1 < q.y + 0.65,
  );
  const off = () =>
    Math.min(
      ...horn.map(b =>
        Math.hypot(
          Math.max(b.x0 - r.m[9], 0, r.m[9] - b.x1),
          Math.max(b.y0 - r.m[10], 0, r.m[10] - b.y1),
          Math.max(b.z0 - r.m[11], 0, r.m[11] - b.z1),
        ),
      ),
    );
  body().move(0, 1.34, 0).rx(-p.nod).move(0, 0.1, -0.27);
  assert.ok(off() < 0.12, `their mouth is ${off().toFixed(2)} m off`);
  for (const h of p.hands) {
    body().move(0, 0.67, 0).move(h[0], h[1], h[2]);
    assert.ok(off() < 0.05, `a hand is ${off().toFixed(2)} m off`);
  }
  body().move(0, 0.72, 0);
  assert.ok(r.m[10] - q.y < 0.25, 'they are not sitting down');
});
test('there is somewhere to sit of every sort, on something, with room to be there, and nobody hangs their feet over dry land', () => {
  const all = [...sits(world), ...make(world, seeded(3)).sits];
  assert.ok(all.length > 150);
  assert.deepEqual(
    [...new Set(all.map(s => s.pose))].sort((a, b) => a - b),
    POSES.map((_, i) => i),
  );
  for (const s of all) {
    assert.ok(
      [s.x, s.y, s.z, s.fx, s.fy, s.fz].every(Number.isFinite) && fits(world, s.fx, s.fy + 0.03, s.fz),
      `${POSES[s.pose]} at ${s.x}, ${s.z}`,
    );
    assert.ok(
      s.y - s.fy >= -0.01 && s.y - s.fy < 1.6 && Math.hypot(s.x - s.fx, s.z - s.fz) < 0.7,
      `${POSES[s.pose]} ${s.y - s.fy}`,
    );
  }
});
test('one press of G sits them down or has them play, their browser has the same of every tick, and they are up as soon as they walk', () => {
  const s = setup();
  s.go(0.1);
  const { left, sits } = s.part;
  for (const q of [...left, ...POSES.map((_, i) => sits.find(o => o.pose === i)!)]) {
    const what = 'kind' in q ? q.kind : POSES[q.pose];
    s.use(1, q);
    const p = s.body().perch;
    assert.ok(p, `nobody could use the ${what} at ${q.x}, ${q.z}`);
    assert.equal(p.i >= 0, 'kind' in q, `${what} at ${q.x}, ${q.z}`);
    s.go(0.5, { 1: { yaw: 1, pitch: 0.2 } });
    assert.ok(s.body().perch);
    assert.ok(Math.hypot(s.body().vx, s.body().vz) === 0);
    s.go(TICK, { 1: { fwd: 1, yaw: 'yaw' in q && q.yaw !== null ? q.yaw : 0 } });
    assert.equal(s.body().perch, undefined, `kept at the ${what}`);
    const v = s.m.view().band;
    s.go(TICK);
    assert.equal(s.m.view().band.plays.length + s.m.view().band.sits.length, 0, what);
    assert.ok(v);
    s.go(0.1);
  }
  assert.ok(s.m.checked > 300);
});
test('whoever sits is up and has fired as soon as they shoot, and jumping gets anybody up too', () => {
  const s = setup();
  const q = s.part.sits.find(o => o.pose === 0)!;
  Object.assign(s.m.find(1)!.weapon, gunWith(G.RIFLE));
  s.use(1, q);
  assert.ok(s.body().perch);
  s.go(0.4);
  const n = s.m.find(1)!.weapon.ammo;
  s.go(0.1, { 1: { b: K.FIRE } });
  assert.equal(s.body().perch, undefined);
  assert.ok(s.m.find(1)!.weapon.ammo < n, 'nothing left their gun');
  s.go(0.3);
  s.use(1, q);
  assert.ok(s.body().perch);
  s.go(0.3);
  s.go(0.1, { 1: { b: K.JUMP } });
  assert.equal(s.body().perch, undefined);
  s.go(1);
  s.use(1, alone(s));
  assert.ok(s.body().perch);
  s.go(0.3);
  s.go(0.1, { 1: { b: K.JUMP } });
  assert.equal(s.body().perch, undefined);
});
test('a player leans to be busier or gentler, looks up to go higher, and shows off no oftener than there is room for, with their gun as loaded as it was', () => {
  const s = setup();
  const q = alone(s);
  Object.assign(s.m.find(1)!.weapon, gunWith(G.RIFLE));
  s.use(1, q);
  const n = s.m.find(1)!.weapon.ammo;
  const row = () => s.m.view().band.plays;
  assert.equal(row().length, PLAYS);
  assert.equal(row()[0], 1);
  assert.equal(row()[1], s.part.left.indexOf(q));
  assert.deepEqual(row().slice(2, 5), [0, 0, 0]);
  s.go(0.3);
  for (const want of [1, 2, 2]) {
    s.go(0.1, { 1: { side: 1 } });
    s.go(0.2);
    assert.equal(row()[3], want);
  }
  s.go(0.1, { 1: { side: -1 } });
  s.go(0.1);
  assert.equal(row()[3], 1);
  s.go(0.2, { 1: { pitch: 0.25 } });
  assert.equal(row()[2], 1);
  s.go(0.2, { 1: { pitch: -0.8 } });
  assert.equal(row()[2], -2);
  s.go(3, { 1: { b: K.FIRE } });
  assert.ok(row()[4] >= 2 && row()[4] <= 4, `${row()[4]} in three seconds`);
  assert.equal(s.m.find(1)!.weapon.ammo, n);
  s.go(0.6, { 1: { side: 1 } });
  assert.equal(s.body().perch, undefined, 'kept there though they went on leaning');
});
test('nobody can have what somebody else is at, and one who is out lets go of it', () => {
  const s = setup(2);
  const q = alone(s);
  s.use(1, q);
  s.use(2, q);
  assert.ok(s.body(1).perch);
  assert.ok((s.body(2).perch?.i ?? -1) !== s.body(1).perch!.i);
  const seat = s.part.sits.find(o => o.pose === 4)!;
  s.use(2, seat);
  s.use(1, seat);
  assert.ok(s.body(2).perch);
  assert.notDeepEqual([s.body(1).perch?.x, s.body(1).perch?.z], [seat.fx, seat.fz]);
  s.go(0.3, { 1: { fwd: 1 } });
  s.use(1, q);
  assert.equal(s.m.view().band.plays.length, PLAYS);
  // Soaked from behind by the other, who is up and firing.
  const b = s.body(1);
  const a = [0, 1, 2, 3, 4, 5]
    .map(n => (n * Math.PI) / 3)
    .find(
      a =>
        fits(world, b.x + Math.sin(a) * 2, b.y + 0.05, b.z + Math.cos(a) * 2) &&
        !cast(world, b.x + Math.sin(a) * 2, b.y + 1.2, b.z + Math.cos(a) * 2, -Math.sin(a), 0, -Math.cos(a), 1.6),
    )!;
  Object.assign(s.m.find(2)!.weapon, gunWith(G.RIFLE));
  s.put(2, b.x + Math.sin(a) * 2, b.y + 0.05, b.z + Math.cos(a) * 2);
  s.m.find(1)!.shield = 0;
  s.go(2, { 2: { yaw: a, pitch: -0.15, b: K.FIRE } });
  assert.equal(s.m.find(1)!.alive, false, 'they were missed at two metres');
  assert.equal(s.m.view().band.plays.length, 0);
});
test('one hit gets somebody up from an instrument or a bench, still in and with their gun to hand', () => {
  for (const q of [
    (s: ReturnType<typeof setup>) => alone(s),
    (s: ReturnType<typeof setup>) => s.part.sits.find(o => o.pose === 0)!,
  ]) {
    const s = setup(2);
    const at = q(s);
    s.use(1, at);
    assert.ok(s.body(1).perch);
    s.go(0.5);
    assert.ok(s.body(1).perch);
    const p = s.m.find(1)!;
    const b = s.body(1);
    const high = b.crouch ? 0.7 : 1.2;
    p.shield = 0;
    const a = Array.from({ length: 12 }, (_, n) => (n * Math.PI) / 6).find(
      a =>
        fits(world, b.x + Math.sin(a) * 2.5, b.y + 0.05, b.z + Math.cos(a) * 2.5) &&
        !cast(world, b.x, b.y + high, b.z, Math.sin(a), 0, Math.cos(a), 2.6),
    )!;
    assert.notEqual(a, undefined);
    Object.assign(s.m.find(2)!.weapon, gunWith(G.RIFLE));
    s.put(2, b.x + Math.sin(a) * 2.5, b.y + 0.05, b.z + Math.cos(a) * 2.5);
    let hit = false;
    for (let i = 0; i < 90 && !hit; i++) {
      s.go(TICK, { 2: { yaw: a, pitch: -0.2, b: K.FIRE } });
      hit = s.m.view().soaks.length > 0;
    }
    assert.ok(hit, 'they were missed');
    assert.ok(p.alive);
    assert.equal(b.perch, undefined, 'sat on through it');
    const v = s.m.view().band;
    assert.equal(v.plays.length + v.sits.length, 0);
    const n = p.weapon.ammo;
    s.go(0.3, { 1: { b: K.FIRE } });
    assert.ok(p.weapon.ammo < n, 'they could not shoot back');
  }
});
test('a gun lying by a bench is what they are told of, and Q takes it without sitting them down', () => {
  const s = setup();
  const q = s.part.sits.find(o => o.pose === 0 && !s.part.left.some(l => Math.hypot(l.x - o.x, l.z - o.z) < 4))!;
  const p = s.m.find(1)!;
  const h = { yaw: q.yaw! };
  p.weapon.bag = ([G.PISTOL, G.RIFLE, G.SNIPER] as const).map(gun => gunWith(gun, false));
  for (const k of ['duck', 'tent', 'smoke'] as const) pocket(p, k, 1);
  const x = q.fx - Math.sin(q.yaw!) * 0.6;
  const z = q.fz - Math.cos(q.yaw!) * 0.6;
  const offered = () => s.m.viewFor(1).perch;
  s.put(1, x, q.fy + 0.02, z);
  s.go(0.2, { 1: h });
  assert.equal(offered(), -1, 'not offered the bench');
  (s.m.finds as unknown as { lay(kind: string, at: number[], n: number): void }).lay(
    'rpg',
    [x + Math.cos(q.yaw!) * 0.6, q.fy, z - Math.sin(q.yaw!) * 0.6],
    2,
  );
  s.go(0.1, { 1: h });
  assert.equal(offered(), undefined, 'offered the bench rather than the gun');
  s.go(TICK, { 1: { ...h, b: K.TOSS } });
  s.go(3 * TICK, { 1: h });
  assert.equal(s.body().perch, undefined);
  assert.ok(bagOf(p.weapon).some(g => g.gun === G.RPG));
});
test('playing counts as a tune only after a while, and sitting never does', () => {
  const s = setup(2);
  const q = alone(s);
  const told: string[] = [];
  (s.m.parts as Part[]).push({
    view: () => ({}),
    did: (_, what, which) => {
      if (what === 'tune') told.push(KINDS[which]);
    },
  });
  s.use(1, q);
  s.go(4);
  assert.deepEqual(told, []);
  s.go(7);
  assert.deepEqual(told, [q.kind]);
  s.use(2, s.part.sits[0]);
  s.go(10);
  assert.deepEqual(told, [q.kind, q.kind]);
});
test('two who sit side by side for a bit are friends for the rest of the match, and two who walk past each other are not', () => {
  const s = setup(2);
  const a = s.part.sits.filter(o => o.pose === 0);
  const one = a.find(o => a.some(e => e !== o && Math.hypot(e.x - o.x, e.z - o.z) < 1.2))!;
  const two = a.find(e => e !== one && Math.hypot(e.x - one.x, e.z - one.z) < 1.2)!;
  s.use(1, one);
  s.use(2, two);
  assert.ok(s.body(1).perch && s.body(2).perch);
  s.go(2);
  assert.deepEqual(s.m.view().band.pals, []);
  s.go(4);
  assert.deepEqual(s.m.view().band.pals, [1, 2]);
  s.go(0.5, { 1: { fwd: 1 }, 2: { fwd: 1 } });
  assert.deepEqual(s.m.view().band.pals, [1, 2]);
  assert.equal(s.m.view().band.sits.length, 0);
});
test('who plays with whom goes by who can hear whom, and those who take the tune take it in turns', () => {
  const one = (id: number, kind: (typeof KINDS)[number], x: number, since = id): One => ({
    id,
    kind: KINDS.indexOf(kind),
    x,
    z: 0,
    since,
  });
  const all = bands([one(3, 'fiddle', 24), one(1, 'guitar', 0), one(2, 'accordion', 12), one(4, 'pan', 80)]);
  assert.deepEqual(
    all.map(b => b.map(o => o.id)),
    [[1, 2, 3], [4]],
  );
  assert.deepEqual(turnOf(all[0], 1, 0), { leads: 2, turn: 0 });
  assert.notEqual(turnOf(all[0], 2, 0).turn, turnOf(all[0], 3, 0).turn);
  assert.notEqual(turnOf(all[0], 2, 0).turn, turnOf(all[0], 2, 1).turn);
});
test('animals come to listen to whoever plays, and don’t mind somebody sitting by', () => {
  // Not every match has cows, so this takes the first that does.
  const herdsOf = (s: ReturnType<typeof setup>) => s.m.parts.find((p): p is Wildlife => 'herds' in p)!.herds;
  const cowsOf = (s: ReturnType<typeof setup>) => herdsOf(s).all.filter(a => a.k.name === 'cow');
  let s = setup(2);
  for (let seed = 1; seed <= 10 && !cowsOf(s).length; seed++) s = setup(2, {}, seed);
  const herds = herdsOf(s);
  const cows = cowsOf(s);
  assert.ok(cows.length, 'no match had cows');
  const at = cows[0].at;
  const q = s.part.left[0] as { x: number; y: number; z: number };
  // As if it had been left a little way off from them, on their side of any water.
  const spot = Array.from({ length: 16 }, (_, i) => ({
    x: at.x + Math.sin((i * Math.PI) / 8) * 26,
    z: at.z + Math.cos((i * Math.PI) / 8) * 26,
  }))
    .map(p => ({ ...p, y: groundAt(world, p.x, p.z) }))
    .find(
      p =>
        Math.abs(p.y - at.y) < 2 &&
        walks(landOf(world), cows[0].k.needs, at.x, at.z, p.x, p.z) === 1 &&
        fits(world, p.x, p.y + 0.05, p.z) &&
        fits(world, p.x + 2, groundAt(world, p.x + 2, p.z) + 0.05, p.z),
    )!;
  Object.assign(q, spot);
  for (const id of [1, 2]) s.put(id, spot.x, spot.y + 0.05, spot.z);
  s.part.put(s.m.find(1)!, s.part.left[0]);
  const x = spot.x + 2;
  const y = groundAt(world, x, spot.z);
  const z = spot.z;
  s.part.put(s.m.find(2)!, { pose: 0, x, y: y + 0.5, z, yaw: 0, fx: x, fy: y, fz: z, of: 0 });
  const near = () => herds.all.filter(a => Math.hypot(a.at.x - spot.x, a.at.z - spot.z) < 16).length;
  const was = near();
  let most = 0;
  for (let i = 0; i < 50 && most < was + 3; i++) {
    s.go(1);
    most = Math.max(most, near());
  }
  assert.ok(s.body(1).perch && s.body(2).perch);
  assert.ok(most >= was + 3, `${was} at first, and ${most} at the most`);
});
test('robots play and sit when they have nothing better to do, and are up and off when somebody comes', () => {
  const s = setup(1, { fill: 2 } as never);
  const all = s.m.players.filter(p => isRobot(p.id));
  const team = all[0].team;
  const bots = all.filter(p => p.team === team).slice(0, 5);
  const clear = [
    'aboard',
    'air',
    'laid',
    'ride',
    'rail',
    'drive',
    'seat',
    'swim',
    'line',
    'glide',
    'breath',
    'tumble',
    'mount',
  ] as const;
  // Everybody else is out of it, and whoever fancies something is taken to it.
  for (const o of all) {
    if (!bots.includes(o)) o.alive = false;
  }
  const set = (o: Player, x: number, y: number, z: number) => {
    const b = o.body as Jumper;
    for (const k of clear) delete b[k];
    Object.assign(b, { x, y, z, vx: 0, vy: 0, vz: 0, ground: true });
  };
  bots.forEach((o, i) => {
    const q = s.part.left[i * 2];
    set(o, q.x + 1.6, q.y + 0.3, q.z);
  });
  let at: Player | undefined;
  for (let n = 0; n < 170 && !at; n++) {
    s.put(1, 250, 20, -250);
    s.go(1);
    for (const o of bots) {
      const to = o.alive && !(o.body as Jumper).perch ? s.part.quest!(o) : null;
      if (to) {
        set(o, to.x + 0.3, to.y + 0.05, to.z);
        s.go(3 * TICK);
      }
    }
    at = bots.find(o => o.alive && (o.body as Jumper).perch);
  }
  assert.ok(at, 'they never sat or played');
  const b = at.body as Jumper;
  s.go(0.5);
  assert.ok(b.perch);
  s.m.find(1)!.team = 1 - team;
  const a =
    [0, 1, 2, 3, 4, 5, 6, 7]
      .map(n => (n * Math.PI) / 4)
      .find(
        a =>
          fits(world, b.x + Math.sin(a) * 3, b.y + 0.1, b.z + Math.cos(a) * 3) &&
          !cast(world, b.x, b.y + 1.4, b.z, Math.sin(a), 0, Math.cos(a), 3),
      ) ?? 0;
  s.put(1, b.x + Math.sin(a) * 3, b.y + 0.1, b.z + Math.cos(a) * 3);
  s.m.find(1)!.shield = 1e6;
  s.go(1);
  assert.equal(b.perch, undefined, 'it went on as if nobody were there');
});
test('robots look up, down and level as they play, and get both busier and gentler', () => {
  const s = setup(1, { fill: 2 } as never);
  const bots = s.m.players.filter(p => isRobot(p.id)).slice(0, 12);
  const q = alone(s);
  const ways = new Set<number>();
  const leans = new Set<number>();
  const m = s.m as { ticks: number };
  const from = m.ticks;
  assert.equal(bots.length, 12);
  for (const o of s.m.players) o.alive = false;
  for (const o of bots) {
    o.alive = true;
    o.near.clear();
    m.ticks = from;
    s.part.put(o, q);
    const first = s.part.steps!(o);
    m.ticks = from + 150;
    const next = s.part.steps!(o);
    assert.ok(first && next, `${o.id} got up`);
    for (const { k } of [...first, ...next]) {
      assert.ok(Object.values(k).every(Number.isFinite), `${o.id}: ${JSON.stringify(k)}`);
      ways.add(Math.sign(k.pitch));
    }
    leans.add(Math.sign(next[0].k.side));
    o.alive = false;
    delete (o.body as Jumper).perch;
  }
  assert.deepEqual([...ways].sort(), [-1, 0, 1]);
  assert.deepEqual([...leans].sort(), [-1, 1]);
});
test('what is told of it is flat, short and whole numbers, and what never changes is the same all match', () => {
  const s = setup(2);
  const v = s.m.view().band;
  assert.equal(v.set.length, s.part.left.length * SET);
  assert.equal(v.made.length % MADE, 0);
  s.use(1, alone(s));
  s.use(2, s.part.sits[0]);
  const now = s.m.view().band;
  assert.deepEqual([now.set, now.made], [v.set, v.made]);
  assert.equal(now.sits.length, SITS);
  for (const list of [now.set, now.made, now.plays, now.sits, now.pals]) assert.ok(list.every(Number.isInteger));
});
