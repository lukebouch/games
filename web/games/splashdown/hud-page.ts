// A bare page that puts up each thing there is to read in a match, for scripts/splashdown-hud.ts. Nothing in the game
// imports it.
import '../../shared/client/style.css';
import '../../shared/client/load.css';
import '../../kit/ui/style.css';
import '../../kit/input/style.css';
import './screen/layout.css';
import './style.css';
import './folk/style.css';
import './hunt/style.css';
import './forage/style.css';
import './parklife/style.css';
import { el, button, drawn } from '../../kit/ui/dom.ts';
import { mount } from '../../kit/ui/mount.ts';
import { kit } from '../../shared/client/tutorial.ts';
import * as G from './fight/numbers.ts';
import * as K from './fight/messages.ts';
import { Hotbar } from './screen/hotbar.ts';
import { Hud, type State } from './screen/hud.ts';
import { Minimap } from './screen/minimap.ts';
import { pauseMenu, type Menu } from './screen/menu.ts';
import { buildLevel } from './level.ts';
import { type Level } from '../../engine/level.ts';

import './arms/arsenal.ts';
import art from './art.svg';
import icon from './icon.svg';
import { showCompass } from './compass.ts';
import { postcard } from './finale/postcard.ts';
import level from './levels/island.json';
import { picture } from './pictures.ts';
import { defaults, SOLO } from './rules.ts';
import { DAYS } from './skies/days.ts';
import { dress } from './skies/dress.ts';
import { NAMED } from './stock.ts';
import { tutorial } from './tutorial.ts';
import { cleared } from './visitors/grounds.ts';

type Scene = { day?: number; touch?: boolean; bg?: string } & Record<string, unknown>;
const NAMES = [
  'Luke',
  'Marmalade',
  'Turnip',
  'Pickle',
  'Kettle',
  'Deck Chair',
  'Wheelbarrow',
  'Custard',
  'Thimble',
  'Bobbin',
  'Lemonade',
  'Gravel',
  'Hammock',
  'Crumpet',
  'Parsnip',
  'Trellis',
  'Wicket',
  'Doormat',
];
let stop: AbortController | null = null;
let plain: ReturnType<typeof buildLevel> | null = null;
const world = (day: number) => dress((plain ??= buildLevel(cleared(level as unknown as Level))), DAYS[day]);

/** What a match's page has round the hud. */
const PAGE = `
<header id="bar">
  <div id="title"><b id="mark">Splashdown</b><span id="place">Room ABC</span></div>
  <div id="clock"></div>
  <div id="tools">
    <button id="endmatch">End match</button>
    <button id="openoptions">Settings</button>
    <button id="share">Code <b>ABC</b></button>
    <button id="leave">Leave</button>
  </div>
</header>
<main id="game">
  <div id="stagewrap">
    <div id="stage"></div>
    <section id="end"><div id="endbtns"><button class="go">Play again</button><button>Change game</button></div></section>
  </div>
  <aside></aside>
  <p id="hint"></p>
</main>
<dialog id="options">
  <h2>Settings</h2>
  <div class="cols">
    <section>
      <h3>Sound</h3>
      <label class="range">Music<input type="range"><output>50%</output></label>
      <label class="tick"><input type="checkbox" checked>Battery saver</label>
    </section>
    <section>
      <h3>Graphics</h3>
      <label class="choice"><span>Lighting</span><select><option>Auto</option></select></label>
    </section>
  </div>
  <button id="closeoptions" class="go">Done</button>
</dialog>`.replace(/\n */g, '');
const none = () => {};

async function put(s: Scene) {
  stop?.abort();
  stop = new AbortController();
  const { signal } = stop;
  const stage = page(s);
  if (s.load) {
    stage.append(el('div', 'sd-load', el('p', '', 'Mowing the grass… 64%'), button('', none, 'Try again')));
    await document.fonts.ready;
    return;
  }
  const players = everyone(!!s.solo, !!(s.v as { camps?: unknown } | undefined)?.camps);
  if (s.end && s.solo) finish(players, !!s.robots);
  const v = viewOf(s, players);
  const own = { ack: 0, ...(s.own as object) } as K.Own;
  const hud = new Hud(stage, signal, () => [{ id: 1, name: 'Luke' }] as never, 1, none);
  hud.sorts(new Hotbar({ use() {}, drop() {}, picture }, signal));
  hud.know(v);
  said(hud, s, v);
  if (s.end) hud.keep = () => keepsake(world(s.day ?? 3));
  hud.update(stateOf(s, v, own));
  marks(hud, s, players);
  const compass = showCompass({ field: { cam: { rotation: { y: 0.4 } } }, hud: hud.root, me: () => ({}) } as never);
  compass.view!({ phase: s.end ? 'over' : 'play' } as never, own as never);
  compass.draw!(0, null as never, null as never);
  notes(hud, s);
  if (s.touch) stage.append(...buttons());
  if (s.menu) pause(stage, signal, s);
  if (s.map || s.mini) await chart(hud, s);
  if (s.options) (document.getElementById('options') as HTMLDialogElement).showModal();
  await document.fonts.ready;
}
/** The page itself, and what the match is drawn in on it. */
function page(s: Scene) {
  const { body } = document;
  body.className = s.touch ? 'touch' : '';
  body.dataset.screen = 'game';
  body.dataset.game = 'splashdown';
  body.dataset.phase = s.end ? 'ended' : 'match';
  body.style.background = '';
  body.innerHTML = PAGE;
  const stage = document.getElementById('stage')!;
  const box = el('div', 'sd-box');
  if (s.bg) box.style.background = `url(${s.bg}) center/cover`;
  stage.append(box);
  return stage;
}
const everyone = (solo: boolean, camps = false) =>
  NAMES.map((n, i) => ({
    id: i ? -i : 1,
    ...(i ? { bot: n } : {}),
    color: i % 8,
    team: solo ? (camps ? 2 + (i % 2) * 3 : -1) : i % 2,
    splats: 9 - (i >> 1),
    ...(i > 8 ? { out: 1 as const } : {}),
    f: i > 12 ? 0 : K.ALIVE,
    life: 1,
  })) as unknown as K.PlayerView[];
/** Who lasted longest: Luke, or with `robots` four of them, and Luke next. */
function finish(players: K.PlayerView[], robots: boolean) {
  players.forEach((p, i) => {
    const four = i > 0 && i < 5;
    p.place = i + 1;
    if (robots && i < 5) p.place = four ? 1 : 5;
    p.splats = [0, 2, 1, 0, 2, 3, 2, 1][i] ?? 0;
    p.f = (robots ? four : !i) ? K.ALIVE : 0;
  });
}
function viewOf(s: Scene, players: K.PlayerView[]) {
  const solo = !!s.solo;
  const winners = s.robots ? NAMES.slice(1, 5) : ['Luke'];
  return {
    tick: 0,
    phase: 'play',
    left: 466,
    teams: solo ? undefined : [6, 5],
    players,
    ring: { x: 0, z: 0, r: 190, s: 414, stages: [] },
    won: solo ? winners : ['Red'],
    ...(s.v as object),
  } as unknown as K.View;
}
const carried = (s: Scene) => ({
  on: G.RIFLE,
  worn: (s.worn as string[]) ?? [],
  slots: [
    { item: G.RIFLE, name: 'Drencher', gold: false, full: 0.68, left: '68%', spare: '+2' },
    { item: G.SNIPER, name: 'Long Shot', gold: true, full: 1, left: '100%', spare: '+1' },
    { item: G.GRENADE, name: 'Water balloons', gold: false, full: null, left: '', spare: '×2' },
    { item: G.MACHINE, name: 'Hose', gold: false, full: 0.12, left: '12%', spare: '' },
    null,
    null,
  ],
});
const stateOf = (s: Scene, v: K.View, own: K.Own) =>
  ({
    v,
    own,
    now: 1,
    myId: 1,
    spectating: false,
    gap: 4,
    aim: { x: 0, y: 0 },
    gun: G.RIFLE,
    item: G.RIFLE,
    scoped: false,
    wide: false,
    ammo: 21,
    reload: 0,
    alive: true,
    hopper: 31,
    refill: 90,
    meters: [],
    radio: null,
    way: '',
    idle: false,
    scores: false,
    lift: false,
    ask: null,
    cam: false,
    watch: null,
    soul: false,
    lesson: null,
    total: 720,
    together: false,
    infects: false,
    status: '11 left · The ring closes in 0:52',
    spare: 62,
    carried: carried(s),
    ...(s.state as object),
  }) as unknown as State;
/** What else than being soaked out may have happened to each of those in the feed. */
const FELL: Partial<Record<number, object>> = { 2: { down: 1 }, 4: { up: 1 }, 5: { slow: 1 } };
/** What has just happened, and what is said of it. */
function said(hud: Hud, s: Scene, v: K.View) {
  if (s.feed) {
    for (const [by, on] of [
      [1, -2],
      [-3, -4],
      [-5, -5],
      [-6, -7],
    ])
      hud.splat(v, { by, on, ...(s.fell ? FELL[-on] : {}), id: 0 } as never, 1);
  }
  if (s.say) hud.say(s.say as string, 1, 60);
  if (s.mask) hud.mask(5);
}
/** What someone takes home from a match. */
function keepsake(w: ReturnType<typeof world>) {
  const card = postcard(
    w,
    { route: [-150, -150, -80, -60, 0, 0, 60, 80], landed: { x: -150, z: -150 } } as never,
    [
      'Dear Mum,',
      'Jumped out of a plane, landed by the lake and found a golden gun. Soaked four people!',
      'Wish you were here.',
    ],
    'Luke',
    { day: null, won: true, n: 3, date: '23 DEC' },
  );
  return el(
    'div',
    'sd-keep',
    el(
      'figure',
      '',
      card,
      el(
        'div',
        'sd-keep-do',
        button('ghost', () => {}, 'Save postcard'),
      ),
    ),
    el(
      'ul',
      'sd-awards',
      ...['Furthest soaking', 'Walked furthest', 'Jumped most', 'First down'].map((t, i) =>
        el('li', i ? '' : 'me', el('b', '', t), el('span', '', NAMES[i]), el('i', '', '48 m')),
      ),
    ),
  );
}
/** What shows only for a moment as they are hit, stopped in the middle of it, and who the names over heads are. */
function marks(hud: Hud, s: Scene, players: K.PlayerView[]) {
  if (s.hit) {
    hud.hit(s.hit as 'wet');
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = 80;
    }
  }
  if (s.tags) {
    hud.startTags();
    hud.tag(players[2], innerWidth * 0.3, innerHeight * 0.5, false, true);
    hud.tag(players[1], innerWidth * 0.68, innerHeight * 0.58, false, false);
    hud.tag(players[4], innerWidth * 0.16, innerHeight * 0.44, true, true);
    hud.endTags();
  }
}
function notes(hud: Hud, s: Scene) {
  if (s.said) {
    const b = el('div', 'sd-said on', el('b', '', 'Ranger Rosa'), 'The bears have had your sandwiches again.');
    b.style.translate = `${innerWidth * 0.6}px ${innerHeight * 0.4}px`;
    hud.root.append(b);
  }
  if (s.sketch) hud.root.append(el('div', 'hunt-sketch run', el('i'), el('canvas'), el('kbd', '', 'Y')));
}
/** What a touch screen has to press. */
function buttons() {
  const line = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const svg = (p: string) => drawn('', `<svg viewBox="0 0 24 24" ${line}>${p}</svg>`);
  const fire = '<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1"/>';
  const move = el('div', 'sd-touch move', el('span', 'stick', el('b')));
  return [
    move,
    el('div', 'sd-touch look'),
    el('div', 'sd-touch fire', svg(fire)),
    el('div', 'sd-touch shoot', svg(fire)),
    ...['Jump', 'Crouch', 'Zoom', 'Take', 'Use'].map((n, i) =>
      el('div', `sd-touch ${['jump', 'duck', 'zoom', 'drop', 'gadget'][i]}`, n),
    ),
    el('div', 'sd-touch reload', svg('<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>')),
    button(
      'sd-gear',
      () => {},
      drawn(
        '',
        '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M3 5h18v3H3zm0 6h18v3H3zm0 6h18v3H3z"/></svg>',
      ),
    ),
    button('sd-gear sd-view', () => {}, 'View'),
    button('sd-gear sd-view sd-chart', () => {}, 'Map'),
  ];
}
function pause(stage: HTMLElement, signal: AbortSignal, s: Scene) {
  const menu = mount<Menu>(stage, signal, pauseMenu({ ease: none, keep: none, play: none, options: none }), {
    cls: 'sd-menu',
  });
  menu.show({
    slow: s.slow ? { now: 'Ultra', to: 'High' } : null,
    status: 'Live · 7:46',
    watching: false,
    device: s.touch ? 'touch' : 'keys',
    waiting: false,
    people: 1,
    robots: 17,
  });
}
async function chart(hud: Hud, s: Scene) {
  const map = new Minimap(hud.root, s.mini ? 'sd-minimap' : undefined);
  const w = world(s.day ?? 3);
  const spot = (x: number, z: number, c: string, kind = 'spot', name?: string) => ({ x, z, c, kind, name }) as never;
  const f = {
    names: NAMED,
    flood: null,
    dots: [
      { x: -40, z: 20, yaw: 0.6, c: '#f0503c', kind: 'me' },
      { x: -60, z: 40, yaw: 2, c: '#f0503c', kind: 'mate', name: 'Turnip' },
      { x: 20, z: -10, yaw: 1, c: '#2f7de0', kind: 'foe' },
    ] as never,
    pins: [
      spot(60, 40, '#ffcf3f', 'spot', 'Buggy'),
      spot(-10, 90, '#c0ff3f', 'cross'),
      spot(-120, 20, '#ff8a1f', 'crate'),
    ],
    ring: { x: 0, z: 0, r: 190 },
    next: { x: -30, z: 20, r: 95 },
    ...(s.mini ? { near: { x: -40, z: 20, r: 110 } } : {}),
    ...(s.aim
      ? {
          aim: {
            x: -20,
            z: 0,
            from: { x: -40, z: 20 },
            reach: 60,
            blast: 4,
            ok: true,
            ready: true,
            say: 'Move the mouse to aim · Click to fire',
          },
        }
      : {}),
  };
  const t = performance.now();
  map.draw(w, f);
  console.log('map', Math.round(performance.now() - t));
  await new Promise(r => setTimeout(r, 60));
  map.draw(w, f);
}
/** The pictures of how to play, at a moment each. */
async function lessons(at: number | null) {
  stop?.abort();
  document.body.dataset.screen = 'x';
  document.body.className = '';
  document.body.innerHTML =
    '<div id="all" style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding:12px;overflow:auto"></div>';
  await document.fonts.load('700 20px "Bricolage Grotesque"');
  const all = document.getElementById('all')!;
  const t0 = performance.now();
  const spent: number[] = [];
  for (const s of [
    ...tutorial(defaults()).chapters[0].steps,
    ...tutorial({ ...defaults(), party: SOLO }).chapters[0].steps.slice(-1),
  ]) {
    const c = el('canvas');
    c.width = 1000;
    c.height = 562;
    c.style.width = '100%';
    all.append(c);
    const g = c.getContext('2d')!;
    const k = kit(g, s.picture.view);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const t = performance.now();
    for (let i = 0; i < 10; i++) s.picture.draw(k, at ?? s.picture.still);
    g.getImageData(0, 0, 1, 1);
    spent.push(Math.round(performance.now() - t) / 10);
  }
  console.log('lessons', Math.round(performance.now() - t0), spent.join());
}
/** Every slot picture, large and as it is in the bar, and the lobby's art. */
async function slots() {
  stop?.abort();
  document.body.dataset.screen = 'x';
  document.body.innerHTML = '<div id="all" style="padding:12px;overflow:auto"></div>';
  const all = document.getElementById('all')!;
  const { THINGS } = await import('./arms/rules.ts');
  for (const [i, gold] of [
    ...G.GUNS.map((_, i) => [i, false] as const),
    [0, true] as const,
    [1, true] as const,
    ...[...Array(4).keys()].map(i => [100 + i, false] as const),
    [G.GRENADE, false] as const,
    [G.SENTRY, false] as const,
    ...THINGS.map((_, i) => [G.THING + i, false] as const),
  ]) {
    for (const size of [144, 60]) {
      const c = el('canvas');
      c.width = c.height = 144;
      c.style.cssText = `width:${size}px;height:${size}px;background:#1f3d52;border-radius:12px;margin:4px`;
      try {
        const g = c.getContext('2d')!;
        picture(g, 144, 144, i as G.Item, gold);
        all.append(c);
      } catch {
        /* no such gun */
      }
    }
  }
  for (const [svg, w, h] of [
    [art, 1000, 400],
    [art, 280, 112],
    [icon, 256, 256],
    [icon, 64, 64],
    [icon, 32, 32],
  ] as const) {
    const d = el('div');
    d.style.cssText = `display:inline-block;width:${w}px;height:${h}px;margin:8px`;
    d.innerHTML = svg.replace('<svg', '<svg width="100%" height="100%"');
    all.append(d);
  }
}
Object.assign(globalThis, { put, lessons, slots });
