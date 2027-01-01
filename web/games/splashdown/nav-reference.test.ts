// Every way about the islands written out in full, against what their navs say (engine/nav/testing.ts). And the same for
// the main island on days when some of its places are different and visitors are about.
import test from 'node:test';
import assert from 'node:assert/strict';
import { block, guideOf } from '../../engine/nav.ts';
import { checkTrips, Plain } from '../../engine/nav/testing.ts';
import { seeded } from '../../kit/math.ts';
import { deal as dealDress, named } from './dress/deal.ts';
import { withDress } from './dress/world.ts';
import { island } from './island.ts';
import { DAYS } from './skies/days.ts';
import { deal as dealTown, withTown } from './visitors/town.ts';

for (const map of [0, 1, 2]) {
  test(`robots find the same ways about island ${map} as if each were written out in full`, () => {
    const w = island(map);
    const plain = new Plain(w);
    assert.equal(plain.wrongIn(plain.nav), 0);
    assert.ok(checkTrips(plain, plain.nav, 40, 40) > 10);
    if (map) return;

    const own = guideOf(w, Infinity)!;
    let laid = 0;
    // On the first, a lake is frozen over.
    for (let day = 0; day < 3; day++) {
      const rnd = seeded(day + 1);
      const today = withTown(
        withDress(w, day ? dealDress(rnd, DAYS[day % DAYS.length]) : named(['frozen'])),
        dealTown(rnd),
      );
      const guide = guideOf({ ...today, under: w }, Infinity)!;
      const { nav, good, of } = guide;
      assert.equal(of, own);
      assert.equal(plain.wrongIn(nav, 7), 0);
      const floors = new Set(today.floors?.map(f => f.y1));
      let wrong = 0;
      for (let i = 0; i < nav.count; i++) {
        const y = nav.y(i);
        const raised = y !== own.nav.y(i);
        if (raised) laid++;
        if (raised ? !floors.has(y) || nav.wet[i] : nav.wet[i] !== own.nav.wet[i]) wrong++;
        if (nav.shut![i] ? !nav.off[i] || good[i] : nav.off[i] !== own.nav.off[i] || good[i] !== own.good[i]) wrong++;
      }
      assert.equal(wrong, 0);
      // Something as wide as a balloon comes down, and robots go round it until it has gone.
      const before = [nav.shut, nav.off, good].map(a => a!.slice());
      const free = block(guide, -20, -20, 20, 20, (x, _, z) => Math.hypot(x, z) < 15);
      assert.ok(checkTrips(plain, nav, 20, 40, day + 1) > 5);
      free();
      assert.ok([nav.shut, nav.off, good].every((a, i) => a!.every((v, at) => v === before[i][at])));
    }
    assert.ok(laid > 0, 'no floor was laid on any of the days');
  });
}
