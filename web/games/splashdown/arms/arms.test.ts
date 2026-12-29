import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Splashdown } from '../match.ts';
import * as R from '../rules.ts';
import * as K from '../fight/messages.ts';
import * as G from '../fight/numbers.ts';
import * as P from '../fight/guns.ts';
import { Kit } from '../../../engine/kit.ts';
import { HAND_BOXES } from '../screen/guns.ts';
import { hands } from '../screen/models.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import { Rig } from '../../../kit/three/rig.ts';
import { TICK } from '../../../shared/protocol.ts';
import { step, type Jumper } from '../drop.ts';
import {
  GUN_OF,
  KINDS,
  NAMES,
  ODD_GUNS,
  POCKET,
  SET_DOWN,
  THROWN,
  deal,
  gunWith,
  type Kind,
  type Thing,
} from '../gear.ts';
import { NONE } from '../twists/days.ts';
import { BLUNDERBUSS, BOUNCER, BUBBLES, SLINGSHOT, suits } from './guns.ts';
import { kindsOf, manyOf, pocket } from './pocket.ts';
import { itemOf } from '../slots.ts';
import './models.ts';
import { showArms } from './show.ts';
import { smoke } from './smoke.ts';
import { inHand } from './things.ts';
import {
  BUSH,
  CLOUD,
  DUCK,
  PAD,
  PROP,
  SPRINKLER,
  TENT,
  THINGS,
  cloth,
  clouds,
  flies,
  rests,
  thrown,
  type Prop,
  type Tossed,
  cloudAt,
  spotFor,
} from './rules.ts';
import { bare } from '../bare.ts';
import { KINDS as TOYS } from '../toys/table.ts';
import { Field, furnish, newToy } from '../toys/toy.ts';

const seeded = (n: number) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), n | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/**
 * People down on the flat at Harvest Farm, a few metres apart along x, with nothing lying about. The odd ones are on
 * one side and the even ones on the other.
 */
const FLAT = [8, -2] as const;
function yard(people = 2, seed = 4) {
  const all = Array.from({ length: people }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, connected: true }));
  const m = bare(
    new Splashdown(
      {
        settings: { ...R.defaults(), fill: 0, party: R.SIDES, twist: NONE },
        players: () => all,
        music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
      } as never,
      seeded(seed),
      undefined,
      undefined,
      0,
    ),
  );
  const seq = new Map<number, number>();
  const press = (id: number, k: Partial<K.Control> = {}) => {
    const n = (seq.get(id) ?? 0) + 1;
    seq.set(id, n);
    m.input(id, { a: 'run', k: [K.pack(n, K.tidy({ ...K.IDLE, ...k }))] } as never);
  };
  /** Everyone's controls for a while, by id. Whoever isn't given any stands still with a gun. */
  const go = (seconds: number, ks: Record<number, Partial<K.Control>> = {}) => {
    for (let i = 0; i < Math.round(seconds / TICK); i++) {
      for (const p of m.players) press(p.id, ks[p.id] ?? { b: K.holding(p.weapon.gun) });
      m.tick();
    }
  };
  go(G.COUNTDOWN + 0.2);
  m.finds.loot.fill(0);
  const put = (id: number, dx: number, dz = 0) => {
    const b = m.find(id)!.body as Jumper;
    const x = FLAT[0] + dx;
    const z = FLAT[1] + dz;
    delete b.aboard;
    delete b.air;
    Object.assign(b, { x, z, y: groundAt(m.world, x, z) + 0.02, vx: 0, vy: 0, vz: 0, ground: true, wade: false });
  };
  m.players.forEach((p, i) => {
    p.team = i % 2;
    put(p.id, i * 6);
    p.shield = 0;
  });
  go(0.3);
  for (const p of m.players) p.shield = 0;
  const who = (id: number) => m.find(id)!;
  const body = (id: number) => who(id).body as Jumper;
  let given: Thing = 'smoke';
  const give = (id: number, kind: Kind) => {
    const p = who(id);
    const gun = GUN_OF[kind];
    if (gun !== undefined) {
      p.weapon.bag = [...P.bagOf(p.weapon), gunWith(gun)];
    } else {
      pocket(p, kind as Thing, POCKET[kind as Thing].most);
      given = kind as Thing;
    }
  };
  const props = (kind?: Thing) => {
    const l = m.view().props;
    const out: Prop[] = [];
    for (let i = 0; i < l.length; i += PROP)
      out.push({
        id: l[i],
        kind: THINGS[l[i + 1]],
        by: l[i + 2],
        at: l[i + 3],
        x: l[i + 4],
        y: l[i + 5],
        z: l[i + 6],
        yaw: l[i + 7],
        n: l[i + 8],
      });
    return kind ? out.filter(p => p.kind === kind) : out;
  };
  /** Uses the kind of thing that was given last once, looking that way. */
  const use = (id: number, yaw = 0, pitch = 0) => {
    const b = K.holding(itemOf(given));
    go(0.7, { [id]: { b, yaw, pitch } });
    go(TICK, { [id]: { b: b | K.USE, yaw, pitch } });
  };
  return { m, go, put, who, body, give, props, use };
}
/** The yaw to look at `b` from `a`. */
const at = (a: P.Body, b: { x: number; z: number }) => Math.atan2(a.x - b.x, a.z - b.z);
const WEST = Math.PI / 2;
const EAST = -Math.PI / 2;
const room = (f: (k: Kit) => void = () => {}): World => {
  const k = new Kit({ name: 't', w: 60, d: 60 });
  k.zone(0, 0, 0, 2, 2);
  f(k);
  return k.done();
};

test('controls carry everything that can be in hand', () => {
  for (const item of [
    G.PISTOL,
    G.GRENADE,
    G.SENTRY,
    ...THINGS.map(itemOf),
    BLUNDERBUSS,
    BOUNCER,
    BUBBLES,
    SLINGSHOT,
  ] as const)
    assert.equal(K.itemOf(K.tidy({ ...K.IDLE, b: K.holding(item) | K.FIRE })), item);
  for (const g of [G.RIFLE, G.RPG, BLUNDERBUSS, SLINGSHOT] as const)
    assert.equal(K.gunOf(K.gunBits(g) | K.ALIVE | K.GROUNDED), g);
});
test('the blunderbuss sends out a fan of paint, the same for the server and for every browser, that only goes a little way', () => {
  const ball = P.shot(0, 1.6, 0, 0, 0, 1, 7, BLUNDERBUSS);
  const all = P.fanned({ ...ball }, 7);
  const { fan, life } = G.specOf(BLUNDERBUSS);
  assert.equal(all.length, fan!.n);
  assert.deepEqual(all[0], ball);
  assert.deepEqual(P.fanned({ ...ball }, 7), all);
  const off = all.slice(1).map(b => Math.hypot(b.vx - ball.vx, b.vy - ball.vy) / Math.hypot(ball.vx, ball.vy, ball.vz));
  assert.ok(Math.max(...off) > fan!.wide * 0.7 && Math.max(...off) < fan!.wide * 1.5);
  const w = room();
  let far = 0;
  for (let i = 0; i < life; i++) {
    if (P.stepBall(w, ball)) break;
    far = -ball.z;
  }
  assert.ok(far > 12 && far < 20, `${far}`);
});
test('the bouncer’s balls come off walls and floors a few times and then splat, and go the same from what is sent of them', () => {
  const w = room(k => {
    k.box(1, 6, 30, '#fff', 10, 0, 0);
    k.box(1, 6, 30, '#fff', -10, 0, 0);
  });
  const ball = P.shot(0, 1.6, 0, EAST, 0.05, 1, 3, BOUNCER);
  const copy = P.ballOf(BOUNCER, ball.x, ball.y, ball.z, ball.vx, ball.vy, ball.vz);
  let turned = 0;
  let hit: ReturnType<typeof P.stepBall> = null;
  for (let i = 0; i < 300 && !hit; i++) {
    const { vx } = ball;
    hit = P.stepBall(w, ball);
    if (Math.sign(ball.vx) !== Math.sign(vx)) turned++;
    P.stepBall(w, copy);
    assert.deepEqual([copy.x, copy.y, copy.z, copy.hops], [ball.x, ball.y, ball.z, ball.hops]);
  }
  assert.ok(turned >= 1 && hit && hit !== 'gone' && !ball.hops);
});
test('bubbles slow to the pace of the breeze and hang about for whoever walks into them', () => {
  const w = room();
  const ball = P.shot(0, 1.4, 0, 0, 0, 1, 3, BUBBLES);
  for (let i = 0; i < 180; i++) assert.equal(P.stepBall(w, ball), null);
  assert.ok(Math.hypot(ball.vx, ball.vy, ball.vz) < 1 && ball.z < -6 && ball.y > 1, `${ball.z}`);
  const hit = P.stepBall(w, ball, [{ id: 9, x: ball.x + 0.5, y: 0, z: ball.z, crouch: false }]);
  assert.ok(hit && hit !== 'gone' && hit.on === 9);
});
test('each gun and each thing fits in the hands, however full and while it is filled', () => {
  const boxes = (h: object) => {
    let n = 0;
    hands(new Rig(() => n++), {
      c: '#ffffff',
      ammo: 0,
      reload: -1,
      tall: false,
      kick: 0.5,
      bobX: 0,
      bobY: 0,
      lagX: 0,
      lagY: 0,
      draw: 0,
      aim: 0,
      torch: true,
      ...h,
    } as never);
    return n;
  };
  for (const item of [BLUNDERBUSS, BOUNCER, BUBBLES, SLINGSHOT] as const) {
    for (let ammo = 0; ammo <= G.specOf(item).hopper; ammo++) {
      for (const reload of [-1, 0.2, 0.75]) {
        const n = boxes({ item, ammo, reload });
        assert.ok(n > 8 && n <= HAND_BOXES, `${G.specOf(item).name} with ${ammo} needs ${n}`);
      }
    }
  }
  for (const kind of THINGS) {
    const n = boxes({ item: itemOf(kind), thing: (r: Rig, c: string) => inHand(r, kind, c) });
    assert.ok(n > 3 && n <= HAND_BOXES, `${kind} needs ${n}`);
  }
});
test('a slingshot is heard by nobody, and its balloon soaks those near where it lands', () => {
  const { m, go, who, body, give, put } = yard(2);
  let heard = 0;
  give(1, 'slingshot');
  put(2, 0.9, -12);
  go(0.5, { 1: { b: K.holding(SLINGSHOT) } });
  assert.equal(who(1).weapon.gun, SLINGSHOT);
  const { pitch } = P.arc(SLINGSHOT, 12, body(2).y - body(1).y - G.EYE)!;
  for (let i = 0; i < 90; i++) {
    go(TICK, { 1: { b: K.holding(SLINGSHOT) | (i ? 0 : K.FIRE), pitch } });
    heard += m.view().players[0].f & K.FIRING;
  }
  assert.equal(heard, 0);
  assert.ok(who(2).alive);
  const [id, wet] = m.view().soaks;
  assert.equal(id, 2);
  assert.ok(wet > 45 && wet <= 55, `${wet}`);
});
test('one shot of the blunderbuss up close soaks them through, once', () => {
  const { go, who, give } = yard(2);
  give(1, 'blunderbuss');
  go(0.5, { 1: { b: K.holding(BLUNDERBUSS), yaw: EAST } });
  go(0.4, { 1: { b: K.holding(BLUNDERBUSS) | K.FIRE, yaw: EAST } });
  assert.ok(!who(2).alive);
  assert.equal(who(1).splats, 1);
});

test('so many of each kind are carried and no more', () => {
  const { m, go, who, body } = yard(1);
  const me = who(1);
  const b = body(1);
  const lay = (...kinds: Kind[]) => {
    m.finds.dropped = kinds.map((kind, i) => ({ id: 900 + i, kind, p: [b.x, b.y, b.z] as [number, number, number] }));
  };
  lay('smoke', 'smoke', 'smoke', 'duck', 'sentry', 'sentry');
  go(1);
  assert.deepEqual(b.things, { smoke: POCKET.smoke.most, duck: POCKET.duck.n });
  assert.equal(me.sentries, 1);
  assert.deepEqual(
    m.finds.dropped.map(d => d.kind),
    ['smoke', 'sentry'],
  );
});
test('whoever goes out leaves what they had to throw or set down, as many as there were', () => {
  const { m, who, give } = yard(2);
  give(1, 'tent');
  (m as unknown as { eliminate(p: Player, fate: string): void }).eliminate(who(1), 'splat');
  assert.deepEqual(
    m.finds.dropped.filter(d => d.kind === 'tent').map(d => d.n),
    [POCKET.tent.most],
  );
  assert.equal(manyOf(who(1), 'tent'), 0);
});
test('each of these is a treat to find, and most guns lying about are the ones people know', () => {
  const dealt = deal(40_000, seeded(9))
    .filter(Boolean)
    .map(n => KINDS[n - 1]);
  const share = (l: readonly Kind[]) => dealt.filter(k => l.includes(k)).length / dealt.length;
  const guns = share(KINDS.filter(k => GUN_OF[k] !== undefined));
  for (const k of [...ODD_GUNS, ...THROWN, ...SET_DOWN, 'bush'] as const)
    assert.ok(share([k]) > 0.005 && share([k]) < 0.03, `${NAMES[k]} ${share([k])}`);
  assert.ok(share(ODD_GUNS) / guns < 0.2, `${share(ODD_GUNS) / guns}`);
});

test('a smoke pot goes off where it comes down, for browsers as for the server, and nothing is seen through it until it thins', () => {
  const { m, go, who, give, props, use } = yard(2);
  const w = m.world;
  give(1, 'smoke');
  use(1, 0, 0.1);
  const l = m.view().tossed;
  const t: Tossed = {
    id: l[0],
    kind: THINGS[l[1]],
    by: l[2],
    at: l[3],
    x: l[4],
    y: l[5],
    z: l[6],
    vx: l[7],
    vy: l[8],
    vz: l[9],
  };
  const mine = thrown(t);
  let n = 1;
  while (!flies(w, mine)) n++;
  go(3);
  const [p] = props('smoke');
  const end = rests(w, mine);
  assert.ok(Math.hypot(end.x - p.x, end.y - p.y, end.z - p.z) < 0.002);
  assert.equal(p.at, t.at + n - 1);
  assert.equal(m.view().tossed.length, 0);
  assert.equal(manyOf(who(1), 'smoke'), POCKET.smoke.most - 1);
  const through = (y = 1.4) => m.veils(p.x, p.y + y, p.z - 15, p.x, p.y + y, p.z + 15);
  assert.ok(through());
  assert.ok(!m.veils(p.x - 12, p.y + 1.4, p.z - 15, p.x - 12, p.y + 1.4, p.z + 15), 'only through it');
  assert.ok(!through(12), 'or over it');
  assert.ok(!m.veils(p.x, p.y + 1.4, p.z, p.x + 1, p.y + 1.4, p.z), 'close up they see each other');
  go(CLOUD.last);
  assert.ok(!through());
  assert.equal(props().length, 0);
});
test('smoke is thickest in its middle and drifts with the breeze', () => {
  const p: Prop = { id: 1, kind: 'smoke', by: 1, at: 0, x: 0, y: 0, z: 0, yaw: 0, n: 0 };
  const over = (x: number, s: number) => clouds(p, G.ticks(s), x, 1.5, -20, x, 1.5, 20);
  assert.ok(!over(0, 0.01));
  assert.ok(over(0, 2));
  assert.ok(!over(-4.4, 12));
  assert.ok(over(4.4, 12));
});
test('what smoke hides from robots it hides on a screen as well, from without and within, and nothing else', () => {
  const p: Prop = { id: 1, kind: 'smoke', by: 1, at: 0, x: 0, y: 0, z: 0, yaw: 0, n: 0 };
  const tick = G.ticks(5);
  const m = cloudAt(p, tick);
  const rnd = seeded(3);
  let hid = 0;
  let clear = 0;
  let wrong = 0;
  for (let i = 0; i < 600; i++) {
    // From about eye height or a little above, to someone on the other side or in it.
    const a = rnd() * 6.3;
    const far = i % 3 ? 7 + rnd() * 14 : rnd() * 4;
    const b = a + Math.PI + (rnd() - 0.5) * (i % 4 ? 1.6 : 6);
    const off = 2 + rnd() * 10;
    const eye = [m.x + Math.cos(a) * far, 1 + rnd() * (i % 2 ? 1 : 5), m.z + Math.sin(a) * far];
    const to = [m.x + Math.cos(b) * off, 0.6 + rnd(), m.z + Math.sin(b) * off];
    const way = to.map((v, j) => v - eye[j]);
    const l = Math.hypot(...way);
    let met = false;
    const solid = new Rig((f, w, h, d) => {
      const o = eye.map((v, j) => v - f[9 + j]);
      let from = 0;
      let till = 1;
      [w, h, d].forEach((s, j) => {
        const at = o[0] * f[j * 3] + o[1] * f[j * 3 + 1] + o[2] * f[j * 3 + 2];
        const v = way[0] * f[j * 3] + way[1] * f[j * 3 + 1] + way[2] * f[j * 3 + 2];
        const q = (-s / 2 - at) / v;
        const r = (s / 2 - at) / v;
        from = Math.max(from, Math.min(q, r));
        till = Math.min(till, Math.max(q, r));
      });
      met ||= from <= till;
    });
    smoke(solid.reset().move(m.x, m.y, m.z), new Rig(() => {}), '#3377ee', m.k, 1, {
      x: eye[0] - m.x,
      y: eye[1] - m.y,
      z: eye[2] - m.z,
      yaw: Math.atan2(-way[0], -way[2]),
      pitch: Math.asin(way[1] / l),
      wide: 1.2,
      high: 0.75,
    });
    const veiled = clouds(p, tick, eye[0], eye[1], eye[2], to[0], to[1], to[2]);
    if (veiled) hid++;
    else clear++;
    if (veiled !== met) wrong++;
  }
  assert.ok(hid > 150 && clear > 50, `${hid} and ${clear}`);
  assert.ok(wrong / 600 < 0.08, `${wrong} of 600 differ`);
});
test('robots shoot at a duck and at whoever hides in a tent, but not at their own side’s', () => {
  const { m, go, who, give, use, props, put } = yard(3);
  give(1, 'duck');
  use(1, 0, 0.2);
  go(2.5);
  assert.deepEqual(
    m.baits(who(2)).map(b => b.id),
    [-props('duck')[0].id],
  );
  assert.deepEqual(m.baits(who(3)), []);
  give(1, 'tent');
  use(1);
  go(0.2);
  const [t] = props('tent');
  put(1, 20);
  go(0.1);
  assert.equal(m.baits(who(2)).length, 1, 'an empty tent is no use');
  put(1, t.x - FLAT[0], t.z - FLAT[1]);
  go(0.1);
  assert.equal(m.baits(who(2)).length, 2);
});
test('a duck goes down after a few hits from the other side', () => {
  const { go, body, give, use, props, put } = yard(2);
  give(1, 'duck');
  use(1, WEST, -0.1);
  go(2.5);
  const [d] = props('duck');
  put(2, d.x - FLAT[0], d.z - FLAT[1] + 5);
  go(0.2);
  const k = { yaw: at(body(2), d), pitch: Math.atan2(d.y + 0.7 - body(2).y - G.EYE, 5) };
  go(0.5, { 2: { b: K.holding(G.PISTOL) | K.FIRE, ...k } });
  assert.ok(props('duck')[0].n > 0 && props('duck')[0].n < DUCK.hits);
  go(2, { 2: { b: K.holding(G.PISTOL) | K.FIRE, ...k } });
  assert.equal(props('duck').length, 0);
});
test('a tent stops paint and sight but for its doorway, wears down and falls', () => {
  const p: Prop = { id: 1, kind: 'tent', by: 1, at: 0, x: 0, y: 0, z: 0, yaw: 0, n: 0 };
  assert.ok(cloth(p, 0, 1, -5, 0, 0, 10)! < 0.5, 'its back');
  assert.ok(cloth(p, 0, 1, 5, 0, 0, -5.5) === null, 'in at the door');
  assert.ok(cloth(p, 1.2, 0.8, 5, 0, 0, -5) !== null, 'beside the door');
  assert.ok(cloth(p, 5, 0.6, 0, -10, 0, 0) !== null);
  assert.equal(cloth(p, 0, 2.4, 5, 0, 0, -10), null, 'over the top');
  assert.equal(cloth(p, 1.3, 1.9, 5, 0, 0, -10), null, 'past the slope');
  const { m, go, who, body, give, use, props, put } = yard(2);
  give(1, 'tent');
  use(1, 0);
  go(0.1);
  const [t] = props('tent');
  assert.ok(t);
  put(1, t.x - FLAT[0], t.z - FLAT[1]);
  put(2, t.x - FLAT[0], t.z - FLAT[1] - 7);
  go(0.1);
  who(1).shield = 0;
  assert.ok(m.veils(body(1).x, body(1).y + 1.2, body(1).z, body(2).x, body(2).y + 1.2, body(2).z));
  const k = { b: K.holding(G.PISTOL) | K.FIRE, yaw: Math.PI, pitch: -0.06 };
  go(1, { 2: k });
  assert.ok(who(1).alive && props('tent')[0].n > 0 && props('tent')[0].n < TENT.hits);
  who(2).weapon.ammo = 40;
  who(2).weapon.hopper = 40;
  go(4, { 2: k });
  assert.equal(props('tent').length, 0);
  go(1, { 2: k });
  assert.ok(!who(1).alive, 'and then there is nothing to hide behind');
});
test('nothing is set down on top of a toy', () => {
  const { m, body } = yard(1);
  const b = body(1);
  const field = new Field();
  const solid = TOYS.find(k => newToy(0, k, { x: 0, y: 0, z: 0 }, 0, 0).rounds.length)!;
  for (const kind of SET_DOWN) {
    field.set([]);
    furnish(m.world, field);
    const spot = spotFor(m.world, b, 0, kind)!;
    assert.ok(spot, kind);
    field.set([newToy(0, solid, spot, 0, 0)]);
    assert.equal(spotFor(m.world, b, 0, kind), null, kind);
    field.set([newToy(0, solid, { ...spot, x: spot.x + 9 }, 0, 0)]);
    assert.deepEqual(spotFor(m.world, b, 0, kind), spot, kind);
  }
});
test('a grenade brings a tent down at once', () => {
  const { m, go, who, give, use, props } = yard(2);
  give(1, 'tent');
  use(1, 0);
  go(0.1);
  const [t] = props('tent');
  for (const q of (m as unknown as { parts: { boom?(by: Player, at: K.Vec, reach: number): void }[] }).parts)
    q.boom?.(who(2), [t.x, t.y + 0.3, t.z - 5], G.BLAST);
  assert.equal(props('tent').length, 0);
});
test('a bounce pad throws whoever steps on it, just as their own browser has it, and wears out', () => {
  const { m, go, who, body, give, use, props, put } = yard(2);
  give(1, 'pad');
  use(1, 0);
  go(0.2);
  const [p] = props('pad');
  assert.ok(p);
  for (const id of [1, 2]) {
    put(id, p.x - FLAT[0], p.z - FLAT[1] + 3);
    go(0.3);
    const b = body(id);
    const sent = structuredClone({ ...b, ...who(id).weapon });
    const y = b.y;
    let top = 0;
    assert.ok(b.pads, 'its browser knows of it');
    for (let i = 0; i < 100; i++) {
      const k = K.tidy({ ...K.IDLE, b: K.holding(who(id).weapon.gun), fwd: 1 });
      step(m.world, sent, sent, k, false, undefined);
      go(TICK, { [id]: k });
      top = Math.max(top, b.y - y);
      assert.deepEqual([sent.x, sent.y, sent.z, sent.vy], [b.x, b.y, b.z, b.vy]);
    }
    assert.ok(top > 4 && top < 6, `${top}`);
  }
  assert.equal(props('pad')[0].n, 2);
  put(2, p.x - FLAT[0], p.z - FLAT[1]);
  go(1.5 * PAD.times);
  assert.equal(props('pad').length, 0);
  go(0.2);
  assert.equal(body(2).pads, undefined);
});
test('a sprinkler soaks those of the other side who stay by it, as its owner, and runs dry', () => {
  const { go, who, body, give, use, props, put } = yard(4);
  put(4, 40);
  give(1, 'sprinkler');
  use(1, 0);
  const [s] = props('sprinkler');
  assert.ok(s);
  put(2, s.x - FLAT[0] + 2.5, s.z - FLAT[1]);
  put(3, s.x - FLAT[0] - 2.5, s.z - FLAT[1]);
  go(0.1);
  who(2).shield = who(3).shield = 0;
  go(SPRINKLER.last - 1);
  assert.ok(body(2).floored || !who(2).alive);
  assert.equal(who(1).splats, 1);
  assert.ok(who(1).alive && who(3).alive && !body(3).floored);
  go(1.2);
  assert.equal(props().length, 0);
});
test('a bush is one only while it keeps still, and not to those close by', () => {
  const { m, go, who, body, put } = yard(2);
  body(1).bush = true;
  put(2, 20);
  go(BUSH.still * TICK + 0.2);
  assert.ok(m.hides(who(1), who(2)));
  assert.deepEqual(m.view().bushes, [1, 1]);
  put(2, 3);
  assert.ok(!m.hides(who(1), who(2)));
  put(2, 20);
  go(0.1, { 1: { b: K.holding(G.PISTOL), fwd: 1 } });
  assert.ok(!m.hides(who(1), who(2)));
  assert.deepEqual(m.view().bushes, [1, 0]);
  go(2);
  assert.ok(m.hides(who(1), who(2)));
  go(0.1, { 1: { b: K.holding(G.PISTOL) | K.FIRE } });
  assert.ok(!m.hides(who(1), who(2)));
});
test('there is only so much of theirs out at once, the oldest gone first', () => {
  const { go, give, use, props, put } = yard(1);
  for (let i = 0; i < 4; i++) {
    put(1, i * 4, 0);
    give(1, 'pad');
    use(1, 0);
    go(0.1);
  }
  assert.equal(props('pad').length, 3);
  assert.ok(props('pad').every(p => p.x > FLAT[0] + 2));
});
test('a browser draws everything that is out, as it comes, once it is hit and as it goes, and says who is a bush', () => {
  const { m, go, body, give, use, props, put } = yard(2);
  put(2, -60);
  let drawn = 0;
  let bad = 0;
  const rig = new Rig((e, ...rest) => {
    drawn++;
    if (![...e, ...rest.filter(v => typeof v === 'number')].every(Number.isFinite)) bad++;
  });
  const boxes = { rig, light: [0, 0, 0, 1] };
  const field = {
    things: boxes,
    streaks: boxes,
    inView: () => true,
    cam: { position: { x: FLAT[0], y: 5, z: FLAT[1] + 9 }, rotation: { x: 0, y: 0 }, aspect: 1.6, fov: 75 },
  };
  const quiet = () => {};
  const show = showArms({
    field,
    myId: 1,
    me: () => body(1),
    world: () => m.world,
    yaw: () => 0,
    holding: () => itemOf(kindsOf(m.find(1)!)[0] ?? 'smoke'),
    tell: quiet,
    sound: quiet,
    say: quiet,
    burst: quiet,
    colour: () => '#3377ee',
  } as never);
  let now = 0;
  const look = () => {
    const v = structuredClone(m.view());
    show.view!(v as never, { kit: { grenades: 0, sentries: 0 } } as never);
    now += 0.1;
    show.frame!(0.1, m.ticks, 0);
    drawn = bad = 0;
    show.draw!(now, [0, 0, 0, 1] as never, id => body(id) as never);
    return drawn;
  };
  look();
  for (const kind of THINGS) {
    delete body(1).things;
    const none = look();
    give(1, kind);
    put(1, THINGS.indexOf(kind) * 3 - 6);
    use(1, 0, -0.2);
    go(1.2);
    delete body(1).things;
    assert.ok(props(kind).length, kind);
    look();
    assert.ok(look() > none, `${kind} is drawn`);
    assert.equal(bad, 0, kind);
    const l = m.view().props;
    if (kind !== 'smoke') {
      l[l.length - 1]++;
      look();
      assert.equal(bad, 0, `${kind}, hit`);
    }
  }
  body(1).bush = true;
  go(2);
  look();
  assert.ok(show.hides!(1));
  assert.equal(bad, 0);
  assert.ok(!show.hides!(-1));
});
test('robots take up an odd gun for what it is good for, and leave it otherwise', () => {
  assert.ok(suits(BLUNDERBUSS, 5) > 0 && suits(BLUNDERBUSS, 30) < 0 && suits(BLUNDERBUSS, null) < 0);
  assert.ok(suits(SLINGSHOT, 18) > 0 && suits(SLINGSHOT, 4) < 0 && suits(BUBBLES, 5) > 0 && suits(BUBBLES, 20) < 0);
  assert.equal(suits(G.RIFLE, 5), 0);
});
