import { create, endMatch, expect, finger, hold, join, pick, settings, start, test, told, watch, type Guest } from './kit.ts';
import { value } from '../games/moving-day/bill.ts';
import { route, truck, type Point } from '../games/moving-day/house.ts';
import { HOUSES } from '../games/moving-day/houses/index.ts';
import { spec } from '../games/moving-day/items.ts';
import { apart, SPEED, target, type Item } from '../games/moving-day/physics.ts';
import { CAB_REACH, COST, DRIVE, LOCKOUT, money, PET_PAY, type View } from '../games/moving-day/rules.ts';

const house = HOUSES[0], { door } = truck(house);
const view = (g: Guest): View => g.last!.view;
const me = (g: Guest) => view(g).world.movers.find(m => m.id === g.id)!;
const item = (g: Guest, id: number) => view(g).world.items.find(i => i.id === id)!;
const grab = (g: Guest) => g.touch ? g.page.getByRole('button', { name: 'Grab', exact: true }).tap() : hold(g, ['KeyE'], 100);

// Look at the inventory during the count-in. The customer may have no sofa or no boxes.
// Use a downstairs piece so the route goes through the hall without a flight of stairs.
async function job(host: Guest, wants?: (i: Item) => boolean, others: Guest[] = []) {
  await pick(host, 'Moving Day');
  await settings(host);
  await host.page.locator('#first button').filter({ hasText: house.name }).click();
  for (const [label, value] of [['Time', '2'], ['Robots', '0'], ['Customer’s note', '0']]) {
    await host.page.locator('#rules').getByLabel(label).selectOption(value);
  }
  for (let deal = 0; deal < 60; deal++) {
    await start(host, [host, ...others]);
    const piece = view(host).world.items.filter(i => !i.z && (!wants || wants(i)))
      .sort((a, b) => apart(a, me(host)) - apart(b, me(host)))[0];
    if (!wants || piece) {
      await told(host, () => view(host).phase === 'play', 'the count-in finished');
      await expect(host.page.locator('.md-clip')).toBeVisible();
      return piece?.id ?? 0;
    }
    await endMatch(host);
  }
  throw new Error('No suitable downstairs piece in 60 jobs');
}

// Stop at the linked waypoints so the last few steps line up with narrow doors.
// Re-read after every burst, including when another mover has nudged the piece.
async function walk(g: Guest, to: Point, fetch = 0) {
  const way = route(house, me(g), to);
  // Stop either side of the cab door instead of both aiming for the same node.
  if (apart(to, door) <= CAB_REACH && way.length > 1) way.splice(-2, 1);
  // The second mover starts between the first mover and the nearest road node.
  if (me(g).y > 14 && me(g).x < 16 && way[1]?.x === 11) way.shift();
  for (const p of way) {
    for (let n = 0; ; n++) {
      const m = me(g), w = view(g).world;
      if (fetch && target(w, m, house)?.id === fetch) return;
      const goal = fetch && p === to ? item(g, fetch) : p;
      const dx = goal.x - m.x, dy = goal.y - m.y, d = Math.max(Math.abs(dx), Math.abs(dy));
      if (d < .17 && !(fetch && p === to)) break;
      if (n >= 16) throw new Error(`${g.name} stuck at ${m.x},${m.y} going to ${goal.x},${goal.y}`);
      const horizontal = Math.abs(dx) >= Math.abs(dy), sign = Math.sign(horizontal ? dx : dy);
      const step = fetch && p === to ? Math.min(.65, d) : d;
      if (g.touch) {
        const box = (await g.page.locator('#stage').boundingBox())!;
        // The five moves in finger() alone can run past a doorway at full speed.
        // Ease off over the last two metres, staying above the 12 px dead zone.
        const px = Math.max(15, Math.min(48, step * 24)), speed = SPEED * px / 48;
        const ms = Math.max(0, Math.min(650, step * 750 / speed - 100));
        await finger(g, [.22, .7], [.22 + (horizontal ? sign * px / box.width : 0), .7 + (horizontal ? 0 : sign * px / box.height)], ms);
      } else {
        const ms = Math.min(650, Math.max(55, step * 950 / SPEED));
        await hold(g, [horizontal ? sign > 0 ? 'KeyD' : 'KeyA' : sign > 0 ? 'KeyS' : 'KeyW'], ms);
      }
      const t = view(g).time;
      await told(g, () => view(g).time > t + .12 && !me(g).dx && !me(g).dy, 'stopped walking');
    }
  }
}

async function lift(g: Guest, id: number) {
  await walk(g, item(g, id), id);
  await grab(g);
  await told(g, () => me(g).hold === id, 'holding ' + spec(item(g, id)).name);
}

test('one person picks up a box and packs it', async ({ visit }) => {
  const g = await visit();
  await create(g);
  const id = await job(g, i => spec(i).name === 'box');
  const clip = g.page.locator('.md-clip'), count = clip.getByText(/^[0-9]+\/[0-9]+ aboard$/);
  const pay = clip.locator('strong');
  async function clipboard(packed: boolean) {
    const v = view(g), box = item(g, id);
    const pet = v.pet === 'saved' ? PET_PAY : v.pet === 'lost' ? -PET_PAY : 0;
    expect(box.aboard).toBe(packed);
    expect(v.total).toBe((packed ? value(v.world, box) : 0) - v.damage + pet);
    await expect(count).toHaveText(`${packed ? 1 : 0}/${v.world.items.length} aboard`);
    await expect(pay).toBeVisible();
    // The cat can escape between receiving a view and reading the painted clipboard.
    await expect.poll(async () => (await pay.textContent()) === money(view(g).total)).toBe(true);
  }
  await clipboard(false);
  await lift(g, id);
  await walk(g, { x: 22, y: 15 });
  await grab(g);
  await told(g, () => item(g, id).aboard, 'the box is aboard');
  await clipboard(true);
});

test('two people carry a sofa out together', async ({ visit }) => {
  const small = { viewport: { width: 640, height: 420 } };
  const a = await visit('Ann', small), b = await visit('Bo', small), fan = await visit('Fan', small);
  const code = await create(a);
  await join(b, code);
  await watch(fan, code);
  const id = await job(a, i => spec(i).name === 'sofa' && i.y < 11, [b, fan]);
  const sofa = item(a, id);
  // Approach along the living room aisle, far end first.
  for (const [g, offset] of [[a, -.8], [b, .8]] as const) {
    await walk(g, { x: sofa.x + offset, y: 10.8 });
    const key = item(g, id).y > me(g).y ? 'KeyS' : 'KeyW';
    for (let n = 0; n < 10 && target(view(g).world, me(g), house)?.id !== id; n++) {
      await hold(g, [key], 100);
      await g.page.waitForTimeout(120);
    }
    expect(target(view(g).world, me(g), house)?.id).toBe(id);
    await grab(g);
    await told(g, () => me(g).hold === id, 'holding the sofa');
  }
  const both = (g: Guest) => view(g).world.movers.filter(m => m.hold === id).length === 2;
  await told(fan, () => both(fan), 'watching both grips');
  const before = item(a, id);
  await Promise.all([a, b].map(g => hold(g, ['KeyS'], 520)));
  await told(a, () => apart(before, item(a, id)) > .5, 'carried the sofa');
  for (const g of [b, fan]) {
    await told(g, () => both(g) && apart(before, item(g, id)) > .5 && apart(item(a, id), item(g, id)) < .3, 'same sofa and both grips');
    await expect(g.page.locator('.md-street')).toBeVisible();
  }
  expect(both(a)).toBe(true);
  expect(fan.inputs).toEqual([]);
});

test('throwing through a window', async ({ visit }) => {
  const g = await visit();
  await create(g);
  const id = await job(g, i => !!spec(i).small);
  await lift(g, id);
  // From the road, face the kitchen window. The item, alone, must break it.
  await walk(g, { x: 16.5, y: 15 });
  const pane = house.panels.findIndex(p => p.kind === 'window' && p.x0 < 16.5 && p.x1 > 16.5 && p.y0 > 12);
  expect(view(g).world.panels[pane]).toBe(0);
  const damage = view(g).damage;
  let thrown = false, broke = false;
  g.onView = s => {
    for (const e of (s.view as View).events) {
      if (e.e === 'throw' && e.item === id) thrown = true;
      if (e.e === 'break' && e.panel === pane && e.item === id) broke = true;
    }
  };
  await hold(g, ['KeyW'], 205);
  await hold(g, ['KeyF'], 850);
  await told(g, () => thrown && broke && view(g).world.panels[pane] === -1, 'the throw broke the glass');
  expect(view(g).damage).toBe(damage + COST.window);
  await expect(g.page.locator('.md-clip').getByText('House ' + money(-view(g).damage), { exact: true })).toBeVisible();
});

test('driving off early: even a locked-out driver can pull the next driver out', async ({ visit }) => {
  const g = await visit('Ann'), guest = await visit('Bo', { viewport: { width: 640, height: 420 } });
  await join(guest, await create(g));
  await job(g, undefined, [guest]);
  const beside = (who: Guest) => walk(who, { x: door.x + (who === g ? -.4 : .4), y: door.y + .45 });
  await beside(guest);
  await beside(g);
  await told(g, () => view(g).keys, 'keys with 45 seconds left', 100_000);
  await expect(g.page.locator('.md-clip')).toContainText('Keys ✓');
  await grab(g);
  await told(guest, () => view(guest).driver === g.id, 'the host took the wheel');
  await grab(guest);
  await told(g, () => !view(g).driver && !view(g).countdown && !me(g).cab && me(g).lock > 0, 'guest pulled the host out');

  expect(apart(me(g), door)).toBeGreaterThan(CAB_REACH);
  await told(guest, () => !view(guest).driver && !me(guest).grab, 'guest released Grab');
  expect(apart(me(guest), door)).toBeLessThanOrEqual(CAB_REACH);
  await grab(guest);
  await told(g, () => view(g).driver === guest.id && me(g).lock > 0, 'guest driving during the host lockout');
  await told(g, () => !me(g).flat, 'host back on their feet', DRIVE * 1000);
  await beside(g);
  expect(apart(me(g), door)).toBeLessThanOrEqual(CAB_REACH);
  expect(view(g).countdown).toBeGreaterThan(0);
  await grab(g);
  await told(g, () => !view(g).driver && !view(g).countdown && me(g).lock > 0 && !me(g).grab, 'locked-out host pulled the guest out', DRIVE * 1000);
  await told(guest, () => !me(guest).cab && me(guest).lock > 0, 'guest ejected', DRIVE * 1000);

  expect(apart(me(g), door)).toBeLessThanOrEqual(CAB_REACH);
  const lockedAt = view(g).time;
  await grab(g);
  await told(g, () => view(g).time > lockedAt + .3 && !me(g).grab, 'released Grab while locked out');
  expect(me(g).lock).toBeGreaterThan(0);
  expect(view(g).driver).toBe(0);
  await told(g, () => !me(g).lock, 'host can drive again', (LOCKOUT + 2) * 1000);
  await grab(g);
  await told(g, () => me(g).cab && view(g).driver === g.id && view(g).countdown > 0, 'driving');
  const left = view(g).countdown;
  await told(g, () => view(g).countdown < left && view(g).countdown > 0, 'counting down');
  await told(g, () => view(g).phase === 'away' && view(g).world.truck.x > house.truck.x, 'truck moving');
  await told(g, () => view(g).phase === 'over', 'invoice');
  await expect(g.page.locator('.md-review')).toContainText(view(g).invoice!.review);
  await expect(g.page.locator('.md-review')).toBeVisible();
  await expect(g.page.locator('.md-total')).toBeVisible();
  await told(g, () => g.room!.phase === 'ended', 'room result');
  for (const id of ['rematch', 'again', 'other']) await g.page.locator('#end #' + id).click({ trial: true });
});

for (const [width, height] of [[844, 390], [390, 844]]) test(`touch: walk, grab and let go at ${width}x${height}`, async ({ visit }) => {
  const g = await visit('Touch', { hasTouch: true, isMobile: true, viewport: { width, height } });
  await create(g);
  const id = await job(g, i => !!spec(i).small), from = me(g);
  await lift(g, id);
  expect(apart(from, me(g))).toBeGreaterThan(1);
  await expect(g.page.getByRole('button', { name: 'Turn', exact: true })).toBeVisible();
  // The visible stick, not its transparent left-half gesture surface.
  const rects = await g.page.locator('.kit-stick .stick, .kit-press, .md-clip').evaluateAll(nodes =>
    nodes.map(e => e.getBoundingClientRect().toJSON()));
  expect(rects).toHaveLength(5);
  for (const [i, a] of rects.entries()) for (const b of rects.slice(i + 1)) {
    expect(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom).toBe(true);
  }
  await grab(g);
  await told(g, () => !me(g).hold, 'let go');
});
