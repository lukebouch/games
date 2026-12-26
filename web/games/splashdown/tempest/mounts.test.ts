import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../fight/players.ts';
import * as messages from '../fight/messages.ts';
import * as guns from '../fight/guns.ts';
import { groundAt, wadeDepth, type World } from '../../../engine/world.ts';
import { step, type Jumper } from '../drop.ts';
import { under } from '../fleet/solid.ts';
import { Splashdown } from '../match.ts';
import * as rules from '../rules.ts';
import { DAYS } from '../skies/days.ts';
import { SPEC, type Name } from '../steeds/kinds.ts';
import { ALOFT } from '../steeds/move.ts';
import type { Steeds } from '../steeds/steeds.ts';
import { NONE } from '../twists/days.ts';
import type { avalanche } from './avalanche.ts';
import { hillOf } from './hill.ts';
import { CRACK, LASTS as RUNS } from './slide.ts';
import type { twister } from './twister.ts';
import { whirling } from './whirled.ts';
import { FAILS, TOUCHES, newFoot, twisterOf } from './wind.ts';

/** Works out every control again as their browser would, from the same body, and checks that it comes to the same. */
class Watched extends Splashdown {
  checked = 0;
  protected override move(p: Player, k: messages.Control) {
    const b = structuredClone(p.body) as Jumper;
    const m = structuredClone(p.weapon);
    const ball = super.move(p, k);
    const now = p.body as Jumper;
    if (b.mount) {
      step(this.world, b, m, k, false);
      assert.deepEqual({ ...b, pack: 0 }, { ...now, pack: 0 });
      this.checked++;
    }
    return ball;
  }
}
function setup(day: string) {
  const all = [{ id: 1, name: 'P', color: 0, connected: true }];
  let r = 77;
  let seq = 0;
  const m = new Watched(
    {
      settings: {
        ...rules.defaults(),
        fill: 0,
        party: rules.SOLO,
        twist: NONE,
        sky: DAYS.findIndex(d => d.name === day),
      },
      players: () => all,
      music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
    } as never,
    () => (r = (r * 16807) % 2147483647) / 2147483647,
  );
  const go = (seconds: number, k: Partial<messages.Control> = {}) => {
    for (let i = 0; i < Math.round(seconds / TICK); i++) {
      m.input(1, { a: 'run', k: [messages.pack(++seq, messages.tidy({ ...messages.IDLE, ...k }))] } as never);
      m.tick();
    }
  };
  while (!m.phase.is('play')) go(TICK);
  const me = m.find(1)!;
  const body = me.body as Jumper;
  const herd = m.parts.find((p): p is Steeds => 'only' in p)!;
  /** Up on one of those, there. */
  const ride = (kind: Name, x: number, z: number) => {
    herd.only([[kind, x, z]]);
    delete body.aboard;
    delete body.air;
    const side =
      [-1, 1]
        .map(s => x + s * (SPEC[kind].wide + 0.8))
        .find(x => guns.fits(m.world, x, groundAt(m.world, x, z) + 0.05, z)) ?? x;
    Object.assign(body, { x: side, z, y: groundAt(m.world, side, z) + 0.05, vx: 0, vy: 0, vz: 0, ground: true });
    go(4 * TICK);
    go(TICK, { b: messages.DROP });
    go(3 * TICK);
    assert.equal(body.mount?.kind, kind);
  };
  return {
    m,
    go,
    me,
    body,
    herd,
    ride,
    wind: m.parts.find(p => 'strike' in p) as ReturnType<typeof twister>,
    snow: m.parts.find(p => 'crack' in p) as ReturnType<typeof avalanche>,
  };
}
/** How far over what it stands on one of them is, in metres. */
const over = (w: World, q: { x: number; y: number; z: number }) => q.y - under(w, q.x, q.z, q.y);

test('a twister has whoever rides out of the saddle and round with it, and what they rode is left on its feet and runs', () => {
  const it = setup('Clear noon');
  const { m, go, me, body, herd } = it;
  const w = m.world;
  let f = newFoot();
  let id = 0;
  let s = 0;
  search: for (id = 1; id < 60; id++) {
    for (s = TOUCHES + 14; s < FAILS - 30; s += 4) {
      twisterOf(w, id).at(s / TICK, f);
      const { x, z } = f;
      const y = groundAt(w, x, z);
      if (
        !f.wet &&
        y > 1 &&
        Math.abs(x) < 150 &&
        Math.abs(z) < 150 &&
        !wadeDepth(w, x, y, z) &&
        [-2, 0, 2].every(d =>
          [-2, 0, 2].every(
            e =>
              Math.abs(groundAt(w, x + d, z + e) - y) < 0.4 &&
              guns.fits(w, x + d, groundAt(w, x + d, z + e) + 0.05, z + e),
          ),
        )
      )
        break search;
    }
  }
  it.ride('horse', f.x, f.z);
  const from = { ...herd.all[0].at };
  // Some way off first, for as long as they can sit it out.
  it.wind.strike(id, Math.round((s - 12) / TICK));
  let round = 0;
  for (let i = 0; i < 26 / TICK; i++) {
    go(TICK);
    if (whirling(body)) {
      round++;
      assert.equal(body.mount, undefined);
    }
  }
  assert.ok(round > 2 / TICK, `they are in it for ${round} ticks`);
  assert.ok(me.alive);
  assert.ok(m.checked > 60, `${m.checked} ticks in the saddle`);
  const [horse] = herd.all;
  assert.equal(horse.rider, 0);
  assert.ok(Math.hypot(horse.at.x - from.x, horse.at.z - from.z) > 8, 'it runs');
  go(12);
  assert.ok(Math.abs(over(w, horse.at)) < 0.5, `it is ${over(w, horse.at)} m up`);
});
test(
  'an avalanche has whoever rides off its back and along with it, and leaves no animal under what sets or up in the air over it',
  { timeout: 90_000 },
  () => {
    const it = setup('Fresh powder');
    const { m, go, me, body, herd } = it;
    const w = m.world;
    const [face] = hillOf(w).faces;
    // Somewhere on its way down that is flat enough to stand about on.
    let at: { x: number; z: number } | null = null;
    for (let far = 12; far < 70 && !at; far += 2) {
      for (let a = -8; a <= 8 && !at; a += 2) {
        const x = face.x + face.dx * far - face.dz * a;
        const z = face.z + face.dz * far + face.dx * a;
        const y = groundAt(w, x, z);
        if (
          !wadeDepth(w, x, y, z) &&
          [-2, 0, 2].every(d => [-2, 0, 2].every(e => Math.abs(groundAt(w, x + d, z + e) - y) < 1.1)) &&
          [-1.4, 1.4].some(d => guns.fits(w, x + d, groundAt(w, x + d, z) + 0.05, z))
        )
          at = { x, z };
      }
    }
    assert.ok(at);
    it.ride('horse', at.x, at.z);
    it.snow.crack(0);
    let swept = 0;
    for (let i = 0; i < CRACK + 12 / TICK; i++) {
      go(TICK);
      if (body.snow) {
        swept++;
        assert.equal(body.mount, undefined);
      }
    }
    assert.ok(swept > 30, `it has them for ${swept} ticks`);
    assert.ok(me.alive);
    assert.equal(herd.all[0].rider, 0);
    // And some left where most of it comes to rest, long after they have been frightened off.
    go(RUNS * TICK + 5);
    const {
      high,
      terrain: { h },
    } = w;
    const deep: [Name, number, number][] = [];
    assert.ok(high);
    for (let c = 0; c < h.length && deep.length < 5; c += 97) {
      if (high[c] > h[c] + 0.8) deep.push(['bison', (c % w.w) - w.w / 2 + 0.5, Math.floor(c / w.w) - w.d / 2 + 0.5]);
    }
    assert.ok(deep.length > 2);
    for (const { at: q } of herd.all)
      assert.ok(Math.abs(over(w, q)) < 0.6 && q.y > groundAt(w, q.x, q.z) - 0.6, `${q.kind} is ${over(w, q)} m up`);
    herd.only(deep);
    for (const s of herd.all)
      s.at = { ...s.at, y: h[Math.floor(s.at.z + w.d / 2) * w.w + Math.floor(s.at.x + w.w / 2)] };
    go(3);
    // Across the edge of a drift its middle may be a step over what is under that.
    for (const { at: q } of herd.all)
      assert.ok(
        q.y > groundAt(w, q.x, q.z) - 0.6 && over(w, q) < 1 && !(q.on & ALOFT),
        `${q.kind} stands ${groundAt(w, q.x, q.z) - q.y} m under it`,
      );
  },
);
