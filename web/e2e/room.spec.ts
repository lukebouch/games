import { DEFENSE_ONLY, MAP_NAMES } from '../games/paintball/rules.ts';
import { GAMES } from './games.ts';
import {
  GAME_CODE,
  card,
  create,
  drawn,
  endMatch,
  expect,
  finger,
  hold,
  join,
  pad,
  pick,
  screen,
  settings,
  start,
  test,
  told,
  unlock,
  until,
  watch,
  type Guest,
} from './kit.ts';

test('the room socket uses /ws on the page host', async ({ visit }) => {
  const g = await visit();
  const socket = g.page.waitForEvent('websocket', ws => !ws.url().endsWith('?check'));
  await create(g);
  expect((await socket).url()).toBe(`ws://${new URL(g.page.url()).host}/ws`);
});

test('every game on the shelf has a row here', async ({ visit }) => {
  const g = await visit();
  await create(g);
  await unlock(g, GAME_CODE);
  await expect(g.page.locator('#havecode, #codeform')).toHaveCount(0);
  const names = await g.page.locator('#shelf button b').allTextContents();
  expect(names.slice(0, 3)).toEqual(['Paintball', 'Splashdown', 'Moving Day']);
  expect(names.sort()).toEqual(GAMES.map(r => r.name).sort());
  for (const r of GAMES) await expect(card(g, r.name)).toBeEnabled();
});

test('games by others are folded away until asked for', async ({ visit }) => {
  const g = await visit();
  await create(g);
  await expect(card(g, 'Boom Party')).toBeVisible();
  await expect(card(g, 'JailBreak')).toBeHidden();
  await g.page.locator('#othersfold').click();
  await expect(card(g, 'JailBreak')).toBeVisible();
  await g.page.locator('#othersfold').click();
  await expect(card(g, 'JailBreak')).toBeHidden();
});

test('settings reach everyone, only the host sets them, and they come back in the next room', async ({ visit }) => {
  const host = await visit('Host');
  const guest = await visit('Guest');
  await join(guest, await create(host));
  await pick(host, 'Boom Party');
  const lives = (g: typeof host) => g.page.getByLabel('Lives');
  await expect(lives(guest)).toBeDisabled();
  await expect(guest.page.locator('#start')).toBeHidden();
  await settings(host);
  await expect(host.page.locator('#reset')).toBeDisabled();
  const before = await lives(host).inputValue();
  const other = await lives(host)
    .locator('option')
    .evaluateAll((o, was) => o.map(x => (x as HTMLOptionElement).value).find(v => v !== was)!, before);
  await lives(host).selectOption(other);
  await expect(lives(guest)).toHaveValue(other);
  expect(guest.room!.settings.lives).toBe(Number(other));
  await start(host, [host, guest]);
  await endMatch(host);
  await expect(lives(host)).toHaveValue(other);
  await host.page.locator('#change').click();
  await pick(host, 'Boom Party');
  await expect(lives(host)).toHaveValue(other);
  await host.page.locator('#leave').click();
  await expect(screen(host)).toHaveAttribute('data-screen', 'join');
  await create(host);
  await pick(host, 'Boom Party');
  await expect(lives(host)).toHaveValue(other);
  await settings(host);
  await host.page.locator('#reset').click();
  await expect(lives(host)).toHaveValue(before);
});

test('a choice on its way to the server stays put when the room is redrawn', async ({ visit }) => {
  const host = await visit('Host');
  const guest = await visit('Guest');
  // Like a slow connection, but only for the choice.
  await host.page.addInitScript(() => {
    const send = WebSocket.prototype.send;
    const w = window as any;
    const held: (() => void)[] = [];
    WebSocket.prototype.send = function (m) {
      if (w.hold && JSON.parse(String(m)).t === 'set') held.push(() => send.call(this, m));
      else send.call(this, m);
    };
    w.letGo = () => {
      w.hold = false;
      for (const go of held) go();
    };
  });
  const code = await create(host);
  await pick(host, 'Boom Party');
  await settings(host);
  const lives = host.page.getByLabel('Lives');
  const before = await lives.inputValue();
  const other = await lives
    .locator('option')
    .evaluateAll((o, was) => o.map(x => (x as HTMLOptionElement).value).find(v => v !== was)!, before);
  await host.page.evaluate(() => {
    (window as any).hold = true;
  });
  await lives.selectOption(other);
  await join(guest, code);
  await told(host, () => host.room!.players.length === 2, 'the guest is here');
  await expect(host.page.locator('#seats li:not(.free)')).toHaveCount(2);
  expect(String(host.room!.settings.lives)).toBe(before);
  expect(await lives.inputValue()).toBe(other);
  await host.page.evaluate(() => (window as any).letGo());
  await expect(guest.page.getByLabel('Lives')).toHaveValue(other);
  await expect(lives).toHaveValue(other);
});

const slider = (g: Guest, ch: string) => g.page.locator(`#options [data-channel=${ch}]`);
const levels = async (g: Guest, title: string, music: number, effects: number) => {
  await g.page.locator('#openoptions').click();
  await expect(g.page.locator('#volumehead')).toHaveText(title);
  await expect(slider(g, 'music')).toHaveValue(String(music));
  await expect(slider(g, 'effects')).toHaveValue(String(effects));
  await g.page.locator('#closeoptions').click();
};
const again = async (g: Guest) => {
  await g.page.reload();
  await g.page.locator('#enter').click();
  await expect(g.page.locator('#openoptions')).toBeVisible();
};
const turn = async (g: Guest, music: number, effects: number) => {
  await g.page.locator('#openoptions').click();
  await slider(g, 'music').fill(String(music));
  await slider(g, 'effects').fill(String(effects));
  await g.page.keyboard.press('Escape');
  await expect(g.page.locator('#options')).toBeHidden();
};
test('the lobby and each game remember their own volumes', async ({ visit }) => {
  const g = await visit('Vol');
  await g.page.goto('/');
  await g.page.locator('#joinoptions').click();
  await slider(g, 'music').fill('40');
  await g.page.locator('#closeoptions').click();
  await create(g);
  await levels(g, 'Lobby volume', 40, 50);
  await turn(g, 20, 80);
  await pick(g, 'Boom Party');
  await levels(g, 'Lobby volume', 20, 80);
  await start(g);
  await levels(g, 'Boom Party volume', 50, 50);
  await turn(g, 90, 10);
  await expect(g.page.locator('#openoptions')).not.toBeFocused(); // keys are the game's again
  await again(g);
  await levels(g, 'Boom Party volume', 90, 10);
  await endMatch(g);
  await levels(g, 'Lobby volume', 20, 80);
  await g.page.locator('#change').click();
  await pick(g, 'Night Shift');
  await start(g);
  await levels(g, 'Night Shift volume', 50, 50);
  await turn(g, 0, 100);
  await levels(g, 'Night Shift volume', 0, 100);
  await endMatch(g);
  await again(g);
  await levels(g, 'Lobby volume', 20, 80);
});

test('the switch in the settings shows the FPS counter, keeps up with the ` key, and is remembered', async ({
  visit,
}) => {
  const g = await visit();
  const fps = g.page.locator('#fps');
  const box = g.page.getByLabel('Show FPS');
  await g.page.goto('/');
  await expect(fps).toBeHidden();
  await g.page.locator('#joinoptions').click();
  await box.check();
  await expect(fps).toBeVisible();
  await g.page.locator('#closeoptions').click();
  await g.page.reload();
  await expect(fps).toBeVisible();
  await g.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); // not into the name box
  await g.page.keyboard.press('Backquote');
  await expect(fps).toBeHidden();
  await g.page.locator('#joinoptions').click();
  await expect(box).not.toBeChecked();
});

test('M and N turn music and effects off and back on, but not while typing', async ({ visit }) => {
  const g = await visit('Moaning');
  await g.page.goto('/');
  await g.page.locator('#name').pressSequentially('nm');
  await create(g);
  const says = (t: string) => expect(g.page.locator('#openoptions')).toHaveText(t);
  await says('Settings');
  await turn(g, 70, 50);
  await g.page.keyboard.press('KeyM');
  await says('Settings · Music off');
  await g.page.keyboard.press('KeyN');
  await says('Settings · Sound off');
  await g.page.keyboard.press('Control+KeyM');
  await says('Settings · Sound off');
  await again(g);
  await says('Settings · Sound off');
  await g.page.keyboard.press('KeyM');
  await says('Settings · Effects off');
  await levels(g, 'Lobby volume', 70, 0);
  await g.page.locator('#openoptions').click();
  await g.page.keyboard.press('KeyN');
  await expect(slider(g, 'effects')).toHaveValue('50');
  await g.page.keyboard.press('Escape');
  await pick(g, 'Boom Party');
  await start(g);
  await says('Settings');
  await g.page.keyboard.press('KeyM');
  await says('Settings · Music off');
  await endMatch(g);
  await says('Settings');
});

test('a controller works the volume sliders', async ({ visit }) => {
  const g = await visit('Pad', { pad: true });
  await create(g);
  await g.page.locator('#openoptions').focus();
  await pad(g, ['A'], 120);
  await expect(g.page.locator('#options')).toBeVisible();
  await slider(g, 'music').focus();
  await pad(g, ['RB'], 120);
  await expect(slider(g, 'music')).toHaveValue('55');
  await pad(g, ['left'], 120);
  await expect(slider(g, 'music')).toHaveValue('50');
  await pad(g, ['down'], 120);
  await expect(slider(g, 'effects')).toBeFocused();
  await pad(g, ['B'], 120);
  await expect(g.page.locator('#options')).toBeHidden();
});

test('the host can make someone else the host, and it moves on when the host goes for good', async ({ visit }) => {
  const a = await visit('Ann');
  const b = await visit('Bea');
  await join(b, await create(a));
  await expect(b.page.locator('#handover')).toBeHidden();
  await a.page.locator('#handover').click();
  await a.page.locator('#heirs').getByRole('button', { name: 'Bea' }).click();
  await told(a, () => a.room!.host === b.id, 'Bea is host');
  await expect(a.page.locator('#notice')).toHaveText('Bea is the host now.');
  await expect(b.page.locator('#notice')).toHaveText('You are the host now.');
  await expect(card(a, 'Boom Party')).toBeDisabled();
  await pick(b, 'Boom Party');
  await start(b, [a, b]);
  await expect(a.page.locator('#endmatch')).toBeHidden();
  await expect(b.page.locator('#handover')).toBeHidden();
  await endMatch(b);
  await b.page.locator('#leave').click();
  await told(a, () => a.room!.host === a.id && a.room!.players.length === 1, 'Ann is host again');
  await expect(card(a, 'Boom Party')).toBeHidden(); // still on the settings Bea had open
  await start(a);
  await endMatch(a);
});

test('an admin runs a room they join, and its host stays the host', async ({ visit }) => {
  const host = await visit('Host');
  const admin = await visit('Admin');
  await admin.ctx.request.post('/admin/login', { form: { password: 'e2e' } });
  await join(admin, await create(host));
  await pick(admin, 'Boom Party');
  await settings(admin);
  const lives = (g: typeof host) => g.page.getByLabel('Lives');
  const other = await lives(admin)
    .locator('option')
    .evaluateAll(o => (o as HTMLOptionElement[]).find(x => !x.selected)!.value);
  await lives(admin).selectOption(other);
  await expect(lives(host)).toHaveValue(other);
  await expect(lives(host)).toBeEnabled();
  await start(admin, [host, admin]);
  await expect(host.page.locator('#endmatch')).toBeVisible();
  await endMatch(admin);
  expect(admin.room!.host).toBe(host.id);
  await expect(host.page.locator('#start')).toBeVisible();
});

test('a match that ends by itself shows the result, and tapping Rematch after keyboard play starts another', async ({
  visit,
}) => {
  const g = await visit('Solo', { hasTouch: true, isMobile: true });
  const lobby = g.page.viewportSize()!;
  await g.page.setViewportSize({ width: 667, height: 375 });
  await create(g);
  await pick(g, 'Boom Party');
  await settings(g);
  await g.page.getByLabel(/^Robots(?! are)/).selectOption('0');
  await start(g);
  await told(g, () => g.last!.view.phase === 'play', 'under way');
  // Standing on your own bomb.
  await until(
    g,
    s => s.view.phase === 'over',
    () => hold(g, ['Space'], 100),
    20,
  );
  await told(g, () => g.room!.phase === 'ended', 'a result');
  const original = g.page.viewportSize()!;
  const panel = g.page.locator('#end');
  for (const [width, height] of [
    [568, 320],
    [320, 480],
    [667, 375],
  ]) {
    await g.page.setViewportSize({ width, height });
    await expect(panel).toBeInViewport({ ratio: 0.999 });
    await expect.poll(() => panel.evaluate(e => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
  }
  await g.page.setViewportSize(original);
  await expect(g.page.locator('#champ')).toHaveText('Practice over');
  // Tap near the lower edge. If the page swaps to the touch layout at
  // pointerdown, Change settings can be under the same finger at click time.
  const b = (await g.page.locator('#rematch').boundingBox())!;
  const stage = (await g.page.locator('#stage').boundingBox())!;
  const at: [number, number] = [
    (b.x + b.width / 4 - stage.x) / stage.width,
    (b.y + b.height - 6 - stage.y) / stage.height,
  ];
  await finger(g, at, at, 100);
  await told(g, () => g.room!.matches === 2 && g.room!.phase === 'match', 'another match');
  await drawn(g);
  await g.page.setViewportSize(lobby);
  await endMatch(g);
  const past = g.page.locator('#past');
  await expect(past).toHaveText('Results · 1');
  await past.click();
  const result = g.page.getByRole('dialog', { name: 'Recent results' });
  await expect(result.getByRole('listitem')).toHaveCount(1);
  await expect(result).toContainText('#1 · Boom Party');
  await expect(result).toContainText('Practice over');
  await g.page.keyboard.press('Escape');
  await expect(past).toBeFocused();
});

test('a controller gets around the lobby', async ({ visit }) => {
  const g = await visit('Pad', { pad: true });
  await create(g);
  await pad(g, ['A'], 120); // lands on the first game
  await expect(card(g, 'Paintball')).toBeFocused();
  await pad(g, ['A'], 120);
  await told(g, () => g.room!.phase === 'setup', 'picked');
  await pad(g, ['A'], 120);
  await expect(g.page.locator('#start')).toBeFocused();
  await pad(g, [], 120, [1, 0]); // the gear, to its right
  await expect(g.page.locator('#gear')).toBeFocused();
  await pad(g, ['A'], 120);
  await expect(g.page.locator('#rules')).toBeVisible();
  await pad(g, ['B'], 120);
  await expect(g.page.locator('#rules')).toBeHidden();
  await pad(g, ['B'], 120);
  await told(g, () => g.room!.phase === 'pick', 'back on the shelf');
});

test('a spectator can wait for a room, and takes no seat in it', async ({ visit }) => {
  const fan = await visit('Fan');
  const host = await visit('Host');
  const code = `Z${Math.floor(Math.random() * 36 ** 2)
    .toString(36)
    .padStart(2, '0')
    .toUpperCase()}`;
  await fan.page.goto('/?watch#' + code);
  await fan.page.locator('#enter').click();
  await expect(screen(fan)).toHaveAttribute('data-screen', 'waiting');
  await join(host, code);
  await told(fan, () => fan.room, 'let in');
  await expect(screen(fan)).toHaveAttribute('data-screen', 'lobby');
  await told(host, () => host.room!.spectators === 1 && host.room!.players.length === 1, 'one watching');
  await expect(host.page.locator('#crowd')).toHaveText('1 spectating');
  await expect(fan.page.locator('#shelf button').first()).toBeDisabled();
  await fan.page.locator('#leave').click();
  await told(host, () => host.room!.spectators === 0, 'nobody watching');
});

test('a TV shows its code, and then the room a player sends it to, until told to stop', async ({ visit }) => {
  const tv = await visit('TV');
  const host = await visit('Host');
  await tv.page.goto('/tv');
  await expect(screen(tv)).toHaveAttribute('data-screen', 'pair');
  const tiles = tv.page.locator('#paircode i');
  await expect(tiles.first()).not.toHaveText(' ');
  const code = (await tiles.allTextContents()).join('');
  expect(code).toMatch(/^[A-Z]{4}$/);
  await create(host);
  await host.page.locator('#cast').click();
  await host.page.locator('#tvcode').fill(code.toLowerCase());
  await host.page.locator('#castform .go').click();
  await expect(host.page.locator('#notice')).toHaveText(`The TV ${code} is showing this room.`);
  await expect(screen(tv)).toHaveAttribute('data-screen', 'lobby');
  await expect(tv.page.locator('#tvbadge')).toHaveText(`TV ${code}`);
  await expect(tv.page).toHaveURL(/\/tv$/);
  await told(host, () => host.room!.spectators === 1, 'one watching');
  // Its code stays its own after a reload, and the last one used is filled in.
  await tv.page.locator('#leave').click();
  await expect(screen(tv)).toHaveAttribute('data-screen', 'pair');
  await told(host, () => host.room!.spectators === 0, 'nobody watching');
  await tv.page.reload();
  await expect(tiles).toHaveText([...code]);
  await host.page.locator('#cast').click();
  await expect(host.page.locator('#tvcode')).toHaveValue(code);
});

test('a dropped connection picks the match up where it was', async ({ visit }) => {
  const g = await visit('Wifi');
  const other = await visit('Other');
  await join(other, await create(g));
  await pick(g, 'Boom Party');
  await start(g, [g, other]);
  await told(g, () => g.last!.view.phase === 'play', 'under way');
  const id = g.id;
  // Closing the socket from inside, as a network would. It is tried again at once, so others may never see them away.
  const { sock } = g;
  await g.page.evaluate(() => (window as any).dropAll());
  await told(g, () => g.sock !== sock, 'trying again');
  g.last = null;
  await told(g, () => g.last, 'back');
  expect(g.id).toBe(id);
  await told(other, () => other.room!.players.every(p => p.connected), 'seen to be back');
  const row = GAMES.find(r => r.id === 'boom-party')!;
  const was = {};
  await until(
    g,
    (s, id) => row.heard(s, id, was),
    () => row.keys(g, g.last!),
  );
});

test('someone who arrives mid-match is shown it', async ({ visit }) => {
  const host = await visit('Host');
  const late = await visit('Late');
  await create(host);
  await pick(host, 'Boom Party');
  await start(host);
  await told(host, () => host.last!.view.phase === 'play', 'under way');
  await join(late, host.code);
  await told(late, () => late.last, 'shown the match');
  await drawn(late);
  await watch(await visit('Fan'), host.code);
  await told(host, () => host.room!.players.length === 2 && host.room!.spectators === 1, 'both there');
});

test('anyone can leave partway through a match, on a second click, and it carries on', async ({ visit }) => {
  const host = await visit('Host');
  const guest = await visit('Guest');
  const code = await create(host);
  await join(guest, code);
  await pick(host, 'Boom Party');
  await start(host, [host, guest]);
  const leave = async (g: typeof host) => {
    const b = g.page.locator('#leave');
    // It only waits three seconds for the second click.
    await expect(async () => {
      if (await b.isVisible()) {
        await b.dispatchEvent('click');
        await expect(b).toHaveText('Sure?', { timeout: 1000 });
        await expect(screen(g)).toHaveAttribute('data-screen', 'game');
        await b.dispatchEvent('click');
      }
      await expect(screen(g)).toHaveAttribute('data-screen', 'join', { timeout: 1000 });
    }).toPass({ timeout: 40_000 });
  };
  await leave(host);
  await told(
    guest,
    () => guest.room!.players.length === 1 && guest.room!.host === guest.id,
    'the host has gone for good',
  );
  expect(guest.room!.phase).toBe('match');
  await join(host, code);
  await told(host, () => host.last && host.room!.players.length === 2, 'back in the match');
  await leave(host);
  await told(guest, () => guest.room!.players.length === 1, 'gone again');
  await leave(guest);
});

test('on a phone, every button fits beside a match', async ({ visit }) => {
  const g = await visit('Thumbs', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const other = await visit('Other');
  await join(other, await create(g));
  for (const r of GAMES.filter(r => (r.needs ?? 1) <= 2)) {
    await pick(g, r.name);
    await start(g);
    // Paintball and Splashdown keep the match bar behind their menu on touch screens.
    if (r.id === 'paintball' || r.id === 'splashdown')
      await g.page.locator(':is(.pb-gear:not(.pb-view),.sd-gear:not(.sd-view))').tap({ timeout: 60_000 }); // Its first frames can take long without a graphics card.
    await expect(g.page.locator('#leave')).toBeInViewport({ ratio: 0.99 });
    await expect(g.page.locator('#endmatch')).toBeInViewport({ ratio: 0.99 });
    await endMatch(g);
    await g.page.locator('#change').tap();
  }
});

test('someone who did nothing for 20 minutes is out of the room and told why, and moving counts as doing something', async ({
  visit,
}) => {
  const a = await visit('Ann');
  const said: any[] = [];
  a.page.on('websocket', ws =>
    ws.on('framesent', f => {
      const m = JSON.parse(String(f.payload));
      if (m.t === 'idle') said.push(m.seconds);
    }),
  );
  await a.page.clock.install();
  await create(a);
  await a.page.clock.fastForward(60_000);
  await a.page.mouse.move(50, 50);
  await a.page.mouse.move(200, 200);
  await expect.poll(() => said.length).toBeGreaterThan(1);
  expect(said.at(-1)).toBeLessThan(5);
  // Only this page's clock can be moved on, so the server hears of it as the page comes back on a new connection.
  await a.page.clock.fastForward(21 * 60_000);
  await a.page.evaluate(() => (window as any).dropAll());
  await expect(screen(a)).toHaveAttribute('data-screen', 'join');
  await expect(a.page.locator('#error')).toHaveText('You left the room after 20 minutes of inactivity.');
});

test('room settings hold from game to game and into the next room, and only the host changes them', async ({
  visit,
}) => {
  const host = await visit('Host');
  const guest = await visit('Guest');
  await join(guest, await create(host));
  const open = async (g: typeof host) => {
    await g.page.locator('#openroom').click();
    return g.page.locator('#roomsettings');
  };
  const box = await open(host);
  await expect(box.locator('select')).toHaveCount(4);
  await box.getByLabel('Voices carry').selectOption({ label: 'Far' });
  const theirs = await open(guest);
  await expect(theirs).toContainText('Only Host can change them.');
  await expect(theirs.getByLabel('Voices carry')).toHaveValue('50');
  await expect(theirs.getByLabel('Voices carry')).toBeDisabled();
  await box.getByLabel('Proximity chat').selectOption({ label: 'Off' });
  // What only matters with it on goes, on both screens.
  for (const b of [box, theirs]) await expect(b.locator('select')).toHaveCount(2);
  await box.getByRole('button', { name: 'Done' }).click();
  await pick(host, 'Paintball');
  await expect.poll(() => guest.room!.roomSettings).toEqual({ proximity: 0, carry: 50, radio: 1, leveling: 1 });
  await host.page.locator('#leave').click();
  await create(host);
  await expect.poll(() => host.room!.roomSettings).toEqual({ proximity: 0, carry: 50, radio: 1, leveling: 1 });
});

test('Paintball asks for the mode first, and shows only the settings that apply to it', async ({ visit }) => {
  const g = await visit('Host');
  await create(g);
  await pick(g, 'Paintball');
  await settings(g);
  const mode = (name: string) => g.page.locator('#first').getByRole('button', { name });
  const names = g.page.locator('#settings select');
  const shown = (...labels: string[]) =>
    expect
      .poll(() => names.evaluateAll(all => all.map(e => e.closest('label')!.firstChild!.textContent)))
      .toEqual(labels);
  await expect(mode('Splat Battle')).toHaveAttribute('aria-pressed', 'true');
  await shown('Teams', 'People', 'Time of day', 'Match length', 'Robots', 'Robots are', 'Melee attack', 'Elytra');
  await g.page
    .locator('#settings')
    .getByLabel(/^Teams/)
    .selectOption({ label: 'Off' });
  await shown('Teams', 'Time of day', 'Match length', 'Robots', 'Robots are', 'Melee attack', 'Elytra');
  await mode('Attack & Defend').click();
  await shown('People', 'Time of day', 'Robots', 'Robots are', 'Melee attack', 'Elytra');
  const map = g.page.locator('#showcase h3');
  const next = g.page.getByRole('button', { name: 'Next map' });
  // Surprise me has room for four pictures. Check every map's own picture as it comes round.
  await expect(g.page.locator('#showcase .mosaic img')).toHaveCount(Math.min(4, DEFENSE_ONLY.size));
  const picture = g.page.locator('#showcase > img');
  for (const name of DEFENSE_ONLY) {
    await next.click();
    await expect(map).toHaveText(name);
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect.poll(() => g.room!.settings.map).toBe(MAP_NAMES.indexOf(name));
  }
  await mode('Explore').click();
  await expect(mode('Explore')).toHaveAttribute('aria-pressed', 'true');
  await shown('Time of day', 'Robots', 'Melee attack', 'Elytra');
  await expect(map).toHaveText('Surprise me');
  await next.click();
  await expect(map).toHaveText('Old Town');
});
