// The game on screen. Fetched with three.js the first time it is opened, so nothing else may import it.
import { Director, type Runner } from '../../../engine/director.ts';
import { atGate, seat } from '../../../engine/coaster.ts';
import { Climb } from '../../../kit/three/climb.ts';
import { Between } from '../../../kit/net/between.ts';
import * as G from '../fight/numbers.ts';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import * as S from './sounds.ts';
import { Ambience, type Heard } from '../../../engine/ambience.ts';
import { arenaAudio, nearPass, type Motion } from '../../../engine/spatial.ts';
import { crowded, placeFor } from '../fight/thrown.ts';
import { bake, type Scene } from '../../../engine/bake.ts';
import { Hud, tank } from './hud.ts';
import { Hotbar, type Slots } from './hotbar.ts';
import { BEHIND as THIRD, INSIDE, FACING, FIRST, VIEWS, aimedAt, place, roomFor } from '../../../engine/behind.ts';
import { FOV, Input, SENS } from './input.ts';
import { Lessons, climbable, lessonsIn, type Climbable, type Lesson } from './lessons.ts';
import { Easier, lower } from '../../../engine/easier.ts';
import { LIGHTING, type Lighting } from '../../../engine/lighting.ts';
import { colorOf, paintColor } from './look.ts';
import { beside } from '../../../engine/watching.ts';
import { OUT_FOR, POSE, muzzle, type Hold, type Pose, fighter, hands, sentry } from './models.ts';
import { Tension } from './tension.ts';
import { HAND_BOXES } from './guns.ts';
import { Minimap, type Dot } from './minimap.ts';
import { Predictor } from './predict.ts';
import { Field, nextPaint } from '../../../engine/scene.ts';
import { Flyer } from '../../../engine/flyer.ts';
import { alreadyDrawn, plane } from '../../../engine/splat.ts';
import { Spray } from '../../../engine/spray.ts';
import { DROPS, Streams } from './streams.ts';
import { matchStatus, pauseMenu, type Menu } from './menu.ts';
import { SlowDialog } from './slow.ts';
import { bellNear } from '../../../engine/scenery.ts';
import { aheadOf, circleOf, isClosing } from '../fight/ring.ts';
import type { Level } from '../../../engine/level.ts';
import { cast, liftAt, murky, sees, type Box, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import * as probe from '../../../shared/client/probe.ts';
import { replay, replaying } from '../../../shared/client/replay.ts';
import { reportError } from '../../../shared/client/report.ts';
import { Outdated } from '../../../shared/client/load.ts';
import { Timeline } from '../../../shared/client/timeline.ts';
import type { Context, Option, Screen } from '../../../kit/game.ts';
import { onKey } from '../../../kit/input/guard.ts';
import { button, drawn, el, show } from '../../../kit/ui/dom.ts';
import { mount } from '../../../kit/ui/mount.ts';
import { device, forDevice } from '../../../kit/input/device.ts';
import { oneOf, preference } from '../../../kit/input/store.ts';
import { clamp, lerp as mix, angle as turn } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { saving } from '../../../kit/canvas/battery.ts';
import type { Speaker } from '../../../kit/proximity.ts';
import { walls } from '../../../engine/earshot.ts';
import { effect, setIntensity } from '../../../shared/client/audio.ts';
import { ARMS } from '../arms/arsenal.ts';
import { waterBalloon } from '../arms/soakers.ts';
import { SHOTS, squirt } from '../arms/sounds.ts';
import { withDress } from '../dress/world.ts';
import { NAMES, kindOf } from '../gear.ts';
import { island } from '../island-file.ts';
import { buildLevel } from '../level.ts';
import { picture } from '../pictures.ts';
import { ABOARD, AIR as AIR_STRIDE, type Own, type View } from '../protocol.ts';
import { ride } from '../ride.ts';
import { NAME, TOGETHER, type Settings } from '../rules.ts';
import { DAYS } from '../skies/days.ts';
import { dress } from '../skies/dress.ts';
import { painted as heard } from '../sound/habitat.ts';
import { MAJOR } from '../sound/music.ts';
import { favourites } from '../wardrobe/favourites.ts';
import type { Input as Sent } from '../wardrobe/wish.ts';
import { landOf } from '../wildlife/land.ts';
import type { Aloft, Soul } from './given.ts';
import { LEARNED, LIGHT } from './saved.ts';

/** What the island's coaster is called. */
const COASTER = 'Comet';

/** How high their chest is over their feet. */
const CHEST = 1.25;
const lighting = preference<Lighting>(LIGHT, 'Auto', oneOf(...LIGHTING));
/** What they have learned by playing, so that it is never asked again. */
const learned = preference<Lesson[]>(LEARNED, [], lessonsIn);
/** The island once it has been built. Never change it. */
let built: World | null = null;
/**
 * The island as last dressed for its day, and how far its bake has got. There are too many days to keep more than one,
 * or more than its one bake.
 */
let dressed: { key: number; w: World; at: number; baking: Generator<number, Scene>; shot?: Scene } | null = null;
/** The island as it looks on the day a match is played on, with everything that can be touched where it was. */
function dressFor(w: World, { sky: [n], dress: how = 0 }: View) {
  const key = how * DAYS.length + n;
  if (dressed?.key !== key) {
    const day = heard(dress(withDress(w, how), DAYS[n]), w);
    dressed = { key, w: day, at: 0, baking: bake(day, true) };
  }
  return dressed;
}
/**
 * Builds the island while the lobby is quiet, so that a match has only to light it, and works out what can be told from
 * it before it is known which day it is. One that can't be fetched is tried again by the match.
 */
export async function prebuild() {
  if (built) return;
  try {
    await island();
  } catch {
    return;
  }
  await quiet();
  if (built) return;
  const w = (built = buildLevel(await island()));
  await quiet();
  landOf(w);
}
/** When the page has nothing else to do, or in two seconds. */
const quiet = () =>
  new Promise<void>(done => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => done(), { timeout: 2000 });
    else setTimeout(done, 200);
  });
/**
 * How many milliseconds of a match's loading are done between one paint and the next. Each paint waited for is time
 * lost, and all that moves by then is a percentage.
 */
const SLICE = 28;
/** How long you see yourself fall before you watch whoever did it. */
const FALL_FOR = 0.6;
/** How many wet patches someone who joins is shown, still drying. The rest have had their time. */
const STILL_WET = 60;
/** How long after being splatted a body is as it stays lying. */
const LYING = OUT_FOR - 0.3;
type Seen = { time: number; v: View };
type Ball = {
  b: number;
  by: number;
  seq: number;
  ball: P.Ball;
  c: string;
  /** Where it is drawn from, until it has caught up with where it is. */ dx: number;
  dy: number;
  dz: number;
  age: number;
  px: number;
  py: number;
  pz: number;
  spent: boolean;
  prediction?: K.Vec;
  passed?: boolean;
  seed: number;
  gun: G.Gun;
  /** Fired by us, and not by a sentry of ours. */ mine: boolean;
  /** Its place among those that left the gun with it. */ n: number;
  /** From a sentry. */ sentry?: boolean;
};
type Body = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  vx: number;
  vz: number;
  shown: boolean;
  stride: number;
  pace: number;
  crouch: number;
  kick: number;
  load: number;
  out: number;
  light: Float32Array;
  next: number;
  f: number;
  life: number;
  fy: number;
  shX: number;
  shY: number;
  shZ: number;
  shGy: number;
  shD: number;
};

/**
 * Throws if there is no WebGL. `say` shows a message in place of the game, or null to show the game, with a button that
 * calls `again` if there is one.
 */
export function arena(
  ctx: Context<Settings, Sent>,
  say: (text: string | null, again?: () => void) => void,
): Screen<View, Own> {
  const { myId, signal, spectating } = ctx;
  const total = ctx.settings.minutes * 60;
  const canvas = document.createElement('canvas');
  canvas.tabIndex = -1;
  canvas.setAttribute('aria-label', 'The field');
  const field = new Field(canvas, {
    name: 'splashdown',
    lighting: lighting.get(),
    sides: G.TEAM_COLORS,
    watery: true,
    hands: HAND_BOXES,
  });
  const zone = (cls: string, label: string, face: Node | string = label) => {
    const e = el('div', 'sd-touch ' + cls, face);
    e.ariaLabel = label;
    return e;
  };
  const icon = (path: string) =>
    drawn(
      '',
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`,
    );
  const fire = () =>
    icon('<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1"/>');
  const zones = {
    look: zone('look', 'Look around', ''),
    move: zone('move', 'Move', ''),
    fire: zone('fire', 'Fire', fire()),
    shoot: zone('shoot', 'Fire', fire()),
    jump: zone('jump', 'Jump'),
    duck: zone('duck', 'Crouch'),
    zoom: zone('zoom', 'Zoom'),
    reload: zone('reload', 'Reload', icon('<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>')),
    drop: zone('drop', 'Take'),
    gadget: zone('gadget', 'Use'),
  };
  // For the match's journal: what this browser draws on and how it copes, where.
  signal.addEventListener(
    'abort',
    probe.attach({
      gl: field.context,
      webgl: () => field.webgl,
      lighting: () => field.lighting,
      stats: out => {
        const s = field.stats();
        out[0] = s.calls;
        out[1] = s.triangles;
        out[2] = s.programs;
        out[3] = s.geometries;
        out[4] = s.textures;
      },
      at: () => {
        const p = !spectating && !dead && ahead.me ? me : cam;
        return [p.x, p.y, p.z, cam.yaw, cam.pitch];
      },
    }),
  );
  const box = el('div', 'sd-box', canvas);
  ctx.stage.append(box);
  let boxW = 0;
  let boxH = 0;
  const ro = new ResizeObserver(entries => {
    const r = entries[entries.length - 1]?.contentRect;
    if (r) {
      boxW = Math.round(r.width);
      boxH = Math.round(r.height);
    }
  });
  ro.observe(box);
  signal.addEventListener('abort', () => ro.disconnect());
  const hud = new Hud(ctx.stage, signal, ctx.players, myId, by => {
    if (by) switchTo(by);
    else turned = true;
  });
  const minimap = new Minimap(hud.root);
  const gear = button(
    'sd-gear',
    () => input.openMenu(),
    drawn(
      '',
      '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M3 5h18v3H3zm0 6h18v3H3zm0 6h18v3H3z"/></svg>',
    ),
  );
  gear.ariaLabel = 'Settings';
  const viewer = button('sd-gear sd-view', () => input.turnView(), 'View');
  viewer.ariaLabel = 'Change how you see yourself';
  const chart = button('sd-gear sd-view sd-chart', () => input.turnMap(), 'Map');
  chart.ariaLabel = 'Open the map';
  if (!spectating) ctx.stage.append(...Object.values(zones), gear, viewer, chart);
  // ---- the menu over the game ----
  const play = () => {
    input.resume();
    canvas.focus({ preventScroll: true });
  };
  const menu = mount<Menu>(
    ctx.stage,
    signal,
    pauseMenu({
      quick: ctx.quick,
      play,
      ease: () => ease(),
      keep: () => keepLighting(),
      options: () => ctx.openOptions(),
    }),
    { cls: 'sd-menu' },
  );
  menu.root.hidden = true;
  // ---- a lighting that is too much for their device ----
  // Watching, there may be nobody to ask, as on a TV, so there the picture blurs to keep up.
  field.asks = !spectating;
  const easier = new Easier();
  const slowly = new SlowDialog(ctx.stage, signal);
  /**
   * What to offer in place of the lighting they chose, and whether they have played yet: until then the first menu says
   * it.
   */
  let offered: Lighting | null = null;
  let begun = false;
  const light = (l: Lighting) => {
    field.lighting = l;
    lighting.set(l);
  };
  const ease = () => {
    const to = lower(field.lighting);
    offered = null;
    if (to) {
      light(to);
      hud.say(`Lighting is now ${to}`, performance.now() / 1000);
    }
  };
  const keepLighting = () => {
    easier.keep(field.lighting);
    offered = null;
  };
  /** Asks, once they are playing and not in a fight. */
  function struggling() {
    begun ||= input.active;
    offered = snap!.phase === 'over' || replaying() || saving() ? null : easier.offer(field.lighting, field.slow);
    // Once it is up it stays, though frames may come quicker with nobody playing.
    if (slowly.open) {
      if (snap!.phase === 'over' || saving()) slowly.drop();
      return;
    }
    if (!offered || !input.active || !easier.calm(performance.now() / 1000)) return;
    // The mouse is let go to click it, and a click catches it again. Closed any other way it can't be, so the menu is
    // there.
    input.openMenu();
    slowly.ask(field.lighting, offered, field.fps, yes => {
      if (yes) ease();
      else keepLighting();
      easier.answered(performance.now() / 1000);
      if (yes !== null || device() !== 'keys') play();
      else cover();
    });
    cover();
  }
  const playing = () => !spectating && document.body.dataset.phase === 'match' && !!world;
  const input = new Input(canvas, zones, playing, () => cover(), signal);
  // There it hides what they play with, so it is never up before they ask for it.
  if (device() === 'touch') input.prefs.map = false;
  {
    /** Has two of their slots change places, if anything can be moved now. */
    const swap = (from: number, to: number) => {
      const { row } = input;
      const a = row[from];
      const b = row[to];
      if (!ahead.me || snap?.phase !== 'play') return false;
      input.move(from, to);
      if (a !== null && a !== undefined) isle.like(a, to);
      if (b !== null && b !== undefined) isle.like(b, from);
      return true;
    };
    const bar = new Hotbar({ use: i => input.pick(i), swap, picture }, signal);
    hud.sorts(bar);
    input.sorter = {
      nudge: (x, y) => bar.nudge(x, y),
      press: down => bar.press(down),
      shift: (from, to) => {
        if (swap(from, to)) bar.sorted();
      },
    };
  }
  canvas.onclick = () => {
    if (playing() && !input.active) input.resume();
  };
  // In the settings dialog, under Splashdown. Battery saver is there for every game.
  const toggle = (label: string, key: 'invert' | 'raw', o: Partial<Option> = {}): Option =>
    ({ kind: 'switch', label, get: () => input.prefs[key], set: on => input.set({ [key]: on }), ...o }) as Option;
  const blurLocked = () => (still() ? 'Reduced motion is on' : saving() && 'Battery saver turns off motion blur');
  const blurAmount = () => (blurLocked() ? 0 : input.prefs.blur);
  ctx.options([
    ...(spectating ? [] : favourites(ctx.send)),
    {
      kind: 'range',
      label: 'Look speed',
      min: SENS[0],
      max: SENS[1],
      step: 0.05,
      get: () => input.prefs.sens,
      set: sens => input.set({ sens }),
      shown: n => n.toFixed(2),
    },
    {
      kind: 'range',
      label: 'Field of view',
      min: FOV[0],
      max: FOV[1],
      step: 1,
      get: () => input.prefs.fov,
      set: fov => input.set({ fov }),
    },
    {
      kind: 'range',
      label: 'Motion blur',
      min: 0,
      max: 100,
      step: 5,
      title: 'Blur the edges on quick turns and leave short streaks behind water balloons.',
      locked: blurLocked,
      get: blurAmount,
      set: blur => input.set({ blur }),
      shown: n => (n ? n + '%' : 'Off'),
    },
    toggle('Turn up and down over', 'invert'),
    toggle('Raw mouse', 'raw', {
      title: 'Ignore the system’s mouse speed and acceleration',
      hidden: () => device() !== 'keys',
    }),
    {
      kind: 'choice',
      label: 'Lighting',
      choices: LIGHTING,
      title:
        'Auto adjusts lighting to keep play smooth. Medium adds soft shadows, cloud shade and sunbeams. High adds bounced daylight and reflections. Ultra adds volumetric clouds, rolling mist and windblown grass.',
      locked: () => saving() && 'Battery saver uses low lighting',
      get: () => (saving() ? 'Low' : field.lighting),
      set: l => light(l as Lighting),
    },
  ]);
  let soundedSens = input.prefs.sens;
  let shownView = input.prefs.view;
  function cover() {
    const on = playing() && !input.active && !slowly.open;
    const opened = on && menu.root.hidden;
    const all = snap?.players ?? [];
    const robots = all.filter(p => isRobot(p.id)).length;
    menu.show(
      on
        ? {
            slow: offered && !begun ? { now: field.lighting, to: offered } : null,
            status: matchStatus(snap, own),
            watching: !!own.out,
            device: device(),
            waiting: input.waiting,
            people: all.length - robots,
            robots,
          }
        : null,
    );
    if (opened) {
      input.stand();
      if (device() !== 'touch') menu.root.querySelector<HTMLElement>('.go')!.focus({ preventScroll: true });
    }
    show(gear, !on && playing());
    show(viewer, !on && playing());
    show(chart, !on && playing());
    const up = input.prefs.map;
    if (chart.classList.toggle('on', up) !== (chart.textContent === 'Close')) {
      chart.textContent = up ? 'Close' : 'Map';
      chart.ariaLabel = up ? 'Close the map' : 'Open the map';
    }
    if (soundedSens !== input.prefs.sens && !on)
      hud.say(`Look speed ${input.prefs.sens.toFixed(1)}`, performance.now() / 1000);
    if (shownView !== input.prefs.view && !on) hud.say(VIEWS[input.prefs.view], performance.now() / 1000);
    soundedSens = input.prefs.sens;
    shownView = input.prefs.view;
  }

  // ---- state ----
  const lessons = new Lessons(learned.get(), done => learned.set([...new Set([...learned.get(), ...done])]));
  const ahead = new Predictor();
  const past = new Timeline<Seen>();
  const bodies = new Map<number, Body>();
  /** The field as built, and as this match has it. */
  let plain: World | null = null;
  let world: World | null = null;
  let building = false;
  let snap: View | null = null;
  let own: Own = { ack: 0 };
  let arrived = 0;
  let offset = Infinity;
  let seen = 0;
  let beeped = 9;
  let dead = false;
  let balls: Ball[] = [];
  let queue: [View, Own][] = [];
  const painted = new Set<number>();
  const between = new Between();
  const climb = new Climb();
  const tension = new Tension(total, myId);
  signal.addEventListener('abort', () => setIntensity(0));
  /** Seconds left to stay in the scope after the shot that emptied the Sniper. */
  let linger = 0;
  /**
   * Muzzle rise: how much more the aim is still to be lifted by the last shot, and how much of it is still to come back
   * down.
   */
  let lift = 0;
  let owed = 0;
  let liftRate = 0;
  let zoom = 0;
  let eyeY = G.EYE;
  let dip = 0;
  let kick = 0;
  let shake = 0;
  let bob = 0;
  let draw = 0;
  let lagX = 0;
  let lagY = 0;
  let wasGround = true;
  let fallV = 0;
  let dry = 0;
  let boardOn = false;
  const cam = { x: 0, y: 12, z: 0, yaw: 0, pitch: -0.3 };
  const me = { x: 0, y: 0, z: 0 };
  const camLight = new Float32Array([0, 0, 0, 1]);
  const v3 = { x: 0, y: 0, z: 0 };
  /** Your eye, wherever the camera is, and how far the camera is from it. */
  const eye = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  let back = 0;
  /** Whether you are seen from outside. */
  const outside = () => !!ahead.me && !spectating && back > INSIDE;
  let camNext = 0;
  let diedAt = 0;
  let killer = 0;
  let placed = false;
  /**
   * Who is watched while out: their id, or 0. `fallen` is where they lie, or were last seen, and stays even if they
   * come back first.
   */
  let chased = 0;
  let fallen: {
    x: number;
    y: number;
    z: number;
    vy: number;
    floor: number;
    yaw: number;
    pitch: number;
    crouch: number;
    at: number;
    c: string;
    team: number;
    body: boolean;
    from: number;
  } | null = null;
  const clock = () => (snap ? snap.clock + performance.now() / 1000 - arrived : 0);
  const tickNow = () => (performance.now() / 1000 - offset) / TICK;
  /** The server tick that others are drawn at now, as `move` does it. */
  const shownTick = () => {
    const { a, b, f } = past.at(performance.now() / 1000, G.BEHIND, G.GUESS_AHEAD);
    return Math.round(mix(a.time, b.time, f) / TICK);
  };
  const playerMap = new Map<number, K.PlayerView>();
  const player = (id: number) => playerMap.get(id);
  const teams = () => !!snap!.teams;
  /** On your side, shown on the map and named wherever they are. */
  const ally = (mine: K.PlayerView | undefined, p: K.PlayerView) => !!mine && mine.team >= 0 && mine.team === p.team;
  const body = (id: number) => {
    let b = bodies.get(id);
    if (!b)
      bodies.set(
        id,
        (b = {
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          pitch: 0,
          vx: 0,
          vz: 0,
          shown: false,
          stride: 0,
          pace: 0,
          crouch: 0,
          kick: 0,
          load: -1,
          out: -1,
          light: new Float32Array([0, 0, 0, 1]),
          next: 0,
          f: 0,
          life: -1,
          fy: 0,
          shX: NaN,
          shY: NaN,
          shZ: NaN,
          shGy: NaN,
          shD: 0,
        }),
      );
    return b;
  };
  const ballColor = (by: number) => colorOf(player(by));

  // ---- sound ----
  const audio = arenaAudio(cam);
  function sound(s: S.Sound, x: number, y: number, z: number, loud = 1, motion?: Motion) {
    const route = audio.source(world!, { x, y, z }, loud, motion);
    if (route) effect(s, clock() - 0.2, route);
  }
  // Respond to a visible little performance, never to a hidden paint hit.
  field.hearScenery = (cue, x, y, z, loud) => {
    if (!world || !field.inView(x, y, z, 0) || !sees(world, cam.x, cam.y, cam.z, x, y, z)) return false;
    sound(S[cue], x, y, z, loud);
    return true;
  };
  const tell = (s: S.Sound, side = 0, loud = 1) => effect(s, clock() - 0.2, audio.local(side, loud));
  /**
   * What the map sounds like of itself. What is at a place is mixed afresh as the listener moves, as it lasts a while.
   */
  let ambience: Ambience | null = null;
  function voice(h: Heard) {
    // A horn plays its own note of the island's music.
    const s = h.voice === 'alphorn' ? S.horn(h.note ?? 0, MAJOR) : S[h.voice];
    if (h.side === undefined) sound(s, h.x, h.y, h.z, h.loud, { follow: () => h });
    else tell(s, h.side, h.loud);
  }

  // ---- from the server ----
  function view(v: View, o: Own) {
    if (!building) {
      building = true;
      ctx.place(NAME);
      void build(v);
    }
    if (!world) {
      queue.push([v, o]);
      // While a level that didn't arrive waits to be tried again. Only what happened lately matters, but a whole view
      // must not be lost.
      if (queue.length > 900) queue = [...queue.filter(([w]) => w.full).slice(-1), ...queue.slice(-450)];
      return;
    }
    take(v, o);
  }
  /** Bakes the island and prepares its graphics a slice at a time, so the page stays alive. */
  async function build(first: View) {
    say('Mowing the grass…');
    let level: Level | null = null;
    if (!built) {
      // Usually fetched already, in the lobby.
      try {
        level = await island();
      } catch (e) {
        console.error(e);
        reportError('splashdown level', e);
        if (signal.aborted) return;
        if (e instanceof Outdated) say('The field didn’t load. Reload the page to try again.');
        else say('The field didn’t load. Check your connection.', () => void build(first));
        return;
      }
      if (signal.aborted) return;
    }
    try {
      if (!built) {
        await nextPaint();
        if (signal.aborted) return;
        built = buildLevel(level!);
        await nextPaint();
        if (signal.aborted) return;
      }
      const day = dressFor(built, first);
      const { w } = day;
      const fromCache = !!day.shot;
      if (!day.shot) {
        if (day.at > 0) say(`Mowing the grass… ${Math.round(day.at * 70)}%`);
        for (let t = performance.now(); ;) {
          const r = day.baking.next();
          if (r.done) {
            day.shot = r.value;
            break;
          }
          day.at = r.value;
          if (performance.now() - t > SLICE) {
            say(`Mowing the grass… ${Math.round(r.value * 70)}%`);
            await nextPaint();
            t = performance.now();
            if (signal.aborted) return;
          }
        }
      }
      if (signal.aborted) return;
      const base = fromCache ? 0 : 70;
      const span = 100 - base;
      say(`Mowing the grass… ${base}%`);
      await nextPaint();
      if (signal.aborted) return;
      await field.loadWorld(
        w,
        day.shot,
        false,
        spectating,
        p => say(`Mowing the grass… ${Math.min(99, Math.round(base + p * span))}%`),
        signal,
      );
      if (signal.aborted) return;
      world = plain = w;
      ambience = new Ambience(w);
      bells = w.boxes.filter(box => box.emit === 'bell');
    } catch (e) {
      console.error(e);
      reportError('splashdown field', e);
      if (!signal.aborted) say('The field couldn’t be drawn on this device.');
      return;
    }
    // `frame` takes the card away once the field draws smoothly.
    settling = true;
    settleBy = quick = 0;
    const c = Math.max(w0().w, w0().d);
    cam.x = 0;
    cam.z = c * 0.6;
    cam.y = c * 0.5;
    const late = queue;
    queue = [];
    replay(late, ([v, o]) => take(v, o));
    cover();
  }
  const w0 = () => world!;
  function take(v: View, o: Own) {
    world = isle.world(plain!, v);
    const now = performance.now() / 1000;
    const was = snap;
    snap = v;
    own = o;
    arrived = now;
    hud.know(v);
    playerMap.clear();
    for (const p of v.players) playerMap.set(p.id, p);
    if (!replaying()) setIntensity(tension.view(v, o, now));
    const first = !was;
    offset = Math.min(offset + 0.0002, now - v.tick * TICK);
    past.push({ time: v.tick * TICK, v }, now);
    if (o.kit) kit = o.kit;
    isle.view(v, o);
    const fresh = ahead.snap(world, o, v.phase === 'play');
    if (v.full && !K.keptUp(was, seen, v)) {
      seen = v.full.last;
      balls = [];
      streams.clear();
      spray.clear();
      painted.clear();
      hud.clearFeed();
      field.clearPaint();
      // Water has dried by the time it is this far back.
      for (const p of v.full.paint.slice(-STILL_WET)) paint(p, true);
      for (const b of v.full.balls) launch(b, true);
      for (const s of v.full.feed) hud.splat(v, s, now);
    }
    for (const e of v.events) {
      if (e.id > seen) {
        seen = e.id;
        event(e, v, now);
      }
    }
    // Balls we fired but the server never did.
    for (const b of balls) {
      if (!b.b && b.seq <= o.ack) b.spent = true;
    }
    if (ahead.me) {
      const { gun } = ahead.me;
      if (held !== null && held !== gun) {
        draw = 1;
        kick = 0;
        tell(S.swap, 0.16);
      }
      held = gun;
    } else {
      held = null;
    }
    input.only = !o.me || v.phase === 'ready';
    if (isle.row()) stowed(v.phase === 'play');
    else if (o.me) input.own(o.me.gun);
    if (fresh && o.me) arrive(v, first);
    if (!o.me && !dead && ahead.life < 0) {
      dead = true;
      diedAt = now;
      killer = o.by ?? 0;
      chased = 0;
      fallen = null;
      input.stand();
      input.pick(input.gun);
    }
    if (o.me) {
      dead = false;
      chased = 0;
      fallen = null;
      looked.yaw = looked.pitch = 0;
    }
    if (v.phase === 'ready' && Math.ceil(v.left) < beeped) {
      beeped = Math.ceil(v.left);
      tell(S.tick);
    }
    if (was?.phase === 'ready' && v.phase === 'play') tell(S.go);
    if (was?.phase === 'play' && v.phase === 'over') tell(S.over);
    for (const id of bodies.keys()) {
      if (!v.players.some(p => p.id === id)) bodies.delete(id);
    }
    ctx.marks(new Map(v.players.map(p => [p.id, { out: !(p.f & K.ALIVE), note: String(p.splats) }])));
  }
  /** What was in each of their slots when last looked at in play. */
  let had: readonly (G.Item | null)[] | null = null;
  /** Tells the controls what is in which slot, and finds a place for whatever is new. */
  function stowed(play: boolean) {
    const row = isle.row()!;
    const was = had;
    const count = (r: typeof row) => r.reduce<number>((n, i) => n + +(i !== null), 0);
    input.stow(row, ahead.me!.gun);
    if (!play) {
      input.settle();
      return;
    }
    had = row;
    if (was === row) return;
    // Whatever they find is better than the pistol they came with, though not one they had to put a gun down for, which
    // is in hand already.
    const found =
      was && input.item === G.PISTOL && count(row) > count(was)
        ? row.find(i => i !== null && P.isGun(i) && !was.includes(i))
        : null;
    if (found !== null && found !== undefined) input.pick(found);
    row.forEach((i, n) => {
      const to = i === null || was?.includes(i) ? null : isle.likes(i);
      if (to !== null && to !== n && row[to] === null) input.move(n, to);
    });
  }
  let held: G.Gun | null = null;
  /** What they have to throw and set down. */
  let kit: NonNullable<Own['kit']> = { streak: 0, grenades: 0, sentries: 0 };
  const me0 = (v: View) => v.players.find(p => p.id === myId);
  /** Back in play, looking the way the spawn does. */
  function arrive(v: View, first: boolean) {
    const p = me0(v)?.p;
    const m = ahead.me!;
    if (p) {
      input.yaw = p[3];
      input.pitch = p[4];
    }
    if (first) input.own(m.gun);
    placed = true;
    zoom = 0;
    eyeY = m.crouch ? G.EYE_LOW : G.EYE;
    climb.reset();
    dip = 0;
    draw = 1;
    kick = 0;
    lift = owed = 0;
    wasGround = true;
    dead = false;
    input.stand();
    hud.wipe();
    if (!first) tell(S.back);
  }
  function paint(p: K.Paint & { quiet?: 1 }, restored = false, prediction?: K.Vec) {
    if (painted.has(p.b)) return;
    painted.add(p.b);
    // Forget only the oldest, so a mark still on the walls is never drawn twice.
    if (painted.size > G.PAINT_KEPT * 2) painted.delete(painted.values().next().value!);
    if (alreadyDrawn(prediction, p.at)) return;
    impact(p.b, p.at, p.n, paintColor(teams(), p.c), restored, !!p.quiet, p.gun);
  }
  /** Predicted and confirmed hits have the same effect. Water leaves no paint, even on a replay. */
  function impact(seed: number, at: K.Vec, n: K.Vec, c: string, restored: boolean, quiet = false, gun?: G.Gun) {
    const live = !restored && !replaying();
    const leaves = gun === undefined ? undefined : G.specOf(gun).leaves?.(seed);
    let surface: number | undefined;
    if (leaves) {
      const { u, v } = plane(n);
      for (const [x, y, size] of leaves) {
        const p = [...at];
        p[u] += x;
        p[v] += y;
        surface = field.splat(0, p, n, c, live, size) ?? surface;
      }
    } else {
      surface = field.splat(seed, at, n, c, live);
    }
    if (restored) return;
    if (live && surface === undefined) field.startle(at, n);
    // By a clock that runs whether or not frames are drawn, so a hidden tab or a field not yet drawn still rings each
    // time.
    const rung = ambience?.ring(at, performance.now() / 1000);
    if (rung) voice(rung);
    if (quiet || !live) return;
    if (surface !== undefined && !spray.deep(at[1], surface)) {
      spray.splash(at[0], surface, at[2], 0.38);
    }
    // Paint that got down to something in deep water only thuds there, and hangs as a cloud. One of many at once is
    // only its share of the noise.
    else {
      const share = gun !== undefined && G.specOf(gun).fan ? 0.3 : 1;
      sound(
        surface === undefined ? (armOf(gun)?.land ?? S.splat) : S.splat,
        ...at,
        (surface === undefined ? 0.8 : 0.35) * share,
      );
      spray.burst(at, n, DROPS, 12 * share);
    }
  }
  function event(e: K.GameEvent, v: View, now: number) {
    switch (e.e) {
      case 'shot': {
        const mine = e.by === myId && !e.sentry ? balls.filter(b => !b.b && b.seq === e.seq) : [];
        for (const b of mine) b.b = e.b + b.n;
        if (!mine.length) launch(e);
        if (e.sentry) sound(armOf(e.gun)?.sound ?? S.sentry, ...e.at, 0.6);
        else if (e.by !== myId) {
          const b = body(e.by);
          b.kick = 1;
          sound(soundOf(e.gun), ...e.at, 0.7);
        }
        break;
      }
      case 'paint': {
        const i = balls.findIndex(b => b.b === e.b);
        const b = balls[i];
        if (i >= 0) balls.splice(i, 1);
        paint(e, false, b?.prediction);
        break;
      }
      case 'toss':
        if (e.by === myId) lessons.did('grenade');
        sound(S.toss, e.at[0], e.at[1], e.at[2], 0.8);
        break;
      case 'placed':
        if (e.by === myId) lessons.did('sentry');
        sound(S.placed, e.at[0], e.at[1], e.at[2], 0.8);
        break;
      case 'boom':
        if (e.gun) {
          const { reach, marks } = G.specOf(e.gun).blast!;
          sound(armOf(e.gun)?.burst ?? S.boom, ...e.at, 1);
          spray.burst(e.at, [0, 1, 0], DROPS, marks * 3, reach * 0.8);
          break;
        }
        sound(S.boom, e.at[0], e.at[1], e.at[2], e.rocket ? 1.5 : 1.2);
        spray.burst(e.at, [0, 1, 0], DROPS, e.rocket ? 140 : 90, (e.rocket ? G.ROCKET_BLAST : G.BLAST) * 0.8);
        break;
      case 'gone':
        balls = balls.filter(b => b.b !== e.b);
        break;
      case 'ding': {
        balls = balls.filter(b => b.b !== e.b);
        const soft = isle.soft(e.at);
        spray.burst(e.at, e.n, DROPS, 6, 1, false);
        sound(soft ? S.splat : S.ding, ...e.at, 0.5);
        if (e.by === myId && !soft) tell(S.safe);
        break;
      }
      case 'wreck':
        sound(S.boom, e.at[0], e.at[1], e.at[2], 0.6);
        spray.burst([e.at[0], e.at[1] + 0.6, e.at[2]], [0, 1, 0], DROPS, 40, 2);
        break;
      case 'hit': {
        balls = balls.filter(b => b.b !== e.b);
        if (e.on !== myId) spray.burst(e.at, e.n, DROPS, e.safe ? 5 : 16, 1, !e.safe);
        if (e.on === myId) easier.fought(now);
        if (e.by === myId && e.on !== myId) {
          hud.hit(e.safe ? 'safe' : e.wet ? 'wet' : 'out');
          tell(e.safe ? S.safe : e.wet ? S.splat : S.splatted);
        } else if (e.on === myId && e.safe) tell(S.safe);
        sound(S.splat, ...e.at, e.on === myId || e.by === myId ? 0.55 : 1);
        break;
      }
      case 'out': {
        if (!replaying()) hud.splat(v, e, now);
        const b = body(e.on);
        b.out = 0;
        if (e.on === myId) {
          hud.mask(e.id);
          tell(S.out);
          b.x = me.x;
          b.y = me.y;
          b.z = me.z;
          b.yaw = input.yaw;
          b.shown = true;
        }
        if (b.shown) {
          const n = [0, 1, 0] as const;
          spray.burst([b.x, b.y + 1.1, b.z], n, DROPS, 34, 1.35);
        }
        watched = e.by;
        focusAt = now;
        break;
      }
      case 'back': {
        const b = body(e.on);
        b.out = -1;
        if (e.on !== myId) sound(S.back, ...e.at, 0.4);
        break;
      }
      case 'reload': {
        const b = body(e.by);
        b.load = 0;
        if (e.by !== myId) {
          const hands = () => ({ x: b.x, y: b.y + 1.2 - b.crouch * 0.45, z: b.z });
          sound(S.reload(reloadOf(player(e.by)?.f ?? 0)), b.x, hands().y, b.z, 0.5, { follow: hands });
        }
        break;
      }
    }
  }

  const reloadOf = (f: number) => G.specOf(K.gunOf(f)).reload * TICK;
  const armOf = (g: G.Gun | undefined) => (G.isOdd(g) ? ARMS[g] : undefined);
  const soundOf = (g: G.Gun) => armOf(g)?.sound ?? SHOTS[g] ?? squirt;

  // ---- water in the air ----
  /** A stream cut short in the air would show, where one ball fewer doesn't. */
  const flying = 400;
  function add(b: Ball) {
    balls.push(b);
    if (balls.length > flying) balls.shift();
    streams.add(b);
    return b;
  }
  function launch(e: K.BallView, restored = false) {
    P.fanned(P.ballOf(e.gun, ...e.at, ...e.v), e.seq).forEach((ball, n) => put(e, ball, n, restored));
  }
  function put(e: K.BallView, ball: P.Ball, i: number, restored: boolean) {
    const b = add({
      b: e.b + i,
      by: e.by,
      seq: e.seq,
      ball,
      c: ballColor(e.by),
      dx: 0,
      dy: 0,
      dz: 0,
      age: 0,
      px: 0,
      py: 0,
      pz: 0,
      spent: false,
      seed: e.b + i,
      gun: e.gun,
      mine: e.by === myId && !e.sentry,
      n: i,
      sentry: !!e.sentry,
    });
    const from = e.sentry ? undefined : bodies.get(e.by);
    const x = from?.shown ? from.x - Math.sin(from.yaw) * 0.7 : e.at[0];
    const y = from?.shown ? from.y + (from.crouch > 0.5 ? 0.85 : 1.25) : e.at[1] - 0.2;
    const z = from?.shown ? from.z - Math.cos(from.yaw) * 0.7 : e.at[2];
    b.px = b.ball.x;
    b.py = b.ball.y;
    b.pz = b.ball.z;
    // What hangs about was fired long before a joiner came.
    for (let n = Math.min(restored && ball.as ? ball.t : 30, Math.floor(tickNow() - e.tick)); n > 0 && !b.spent; n--)
      fly(b, restored);
    if (Math.hypot(x - e.at[0], y - e.at[1], z - e.at[2]) < 4) {
      b.dx = x - b.ball.x;
      b.dy = y - b.ball.y;
      b.dz = z - b.ball.z;
    }
  }
  /** One tick. A copy that lands waits out of sight for the server's word, except that our own paint shows at once. */
  function fly(b: Ball, restored = false) {
    if (b.spent) {
      if (--b.ball.t < -60) b.b = -1;
      return;
    }
    b.px = b.ball.x;
    b.py = b.ball.y;
    b.pz = b.ball.z;
    const { hops, vx: wx, vy: wy, vz: wz } = b.ball;
    const hit = P.stepBall(world!, b.ball, b.mine ? targets() : []);
    const solid = isle.blocks(b.px, b.py, b.pz, b.ball.x - b.px, b.ball.y - b.py, b.ball.z - b.pz);
    // Stopped by a boat, say. The server tells everyone where, with a mark to show for it.
    if (solid !== null) {
      b.spent = true;
      return;
    }
    if (hops !== b.ball.hops && !restored) {
      // It left a dab where it bounced, on the face that turned it.
      const turned = [
        b.ball.vx / b.ball.as!.hops!.keep - wx,
        b.ball.vy / b.ball.as!.hops!.keep - wy,
        b.ball.vz / b.ball.as!.hops!.keep - wz,
      ];
      const l = Math.hypot(...turned) || 1;
      const at = [b.ball.x, b.ball.y, b.ball.z] as const;
      field.splat(
        0,
        at.map((v, i) => v - (turned[i] / l) * 0.02),
        turned.map(v => Math.round(v / l)),
        b.c,
        true,
        0.13,
      );
      sound(armOf(b.gun)?.hop ?? S.splat, ...at, 0.7);
    }
    if (!restored && !b.mine && !b.passed && !b.ball.as?.drift) {
      const pass = nearPass(cam, b.px, b.py, b.pz, b.ball);
      if (pass) {
        b.passed = true;
        const { x, y, z } = pass.at;
        const { vx, vy, vz } = b.ball;
        sound(S.whiz, x, y, z, pass.loud, { velocity: { x: vx, y: vy, z: vz } });
      }
    }
    if (!hit) return;
    b.spent = true;
    if (!restored && hit === 'gone' && b.ball.t > 0)
      spray.burst([b.ball.x, b.ball.y, b.ball.z], [0, 1, 0], DROPS, 4, 1, false);
    // A rocket's blast is the server's to say.
    if (hit === 'gone' || hit.on !== null || !b.mine || b.gun === G.RPG || b.ball.as?.blast) return;
    b.prediction = [hit.x, hit.y, hit.z];
    impact(b.b || b.seq * 7 + 3 + b.n, b.prediction, [hit.nx, hit.ny, hit.nz], b.c, restored, false, b.gun);
  }
  const marks: P.Target[] = [];
  /**
   * Where others are drawn. Only to guess whether our own ball hit the wall behind them. On teams, our paint goes
   * through our own side.
   */
  function targets() {
    marks.length = 0;
    const side = teams() ? (player(myId)?.team ?? G.SOLO) : G.SOLO;
    for (const p of snap!.players) {
      const b = bodies.get(p.id);
      if (p.id !== myId && p.f & K.ALIVE && b?.shown && !(side >= 0 && p.team === side))
        marks.push(P.targetOf(p.id, { x: b.x, y: b.y, z: b.z, crouch: !!(p.f & K.CROUCHED) }));
    }
    return marks;
  }
  const spray = new Spray(field, cam, () => world!, sound);
  const streams = new Streams(myId, (x, y, z, r) => field.inView(x, y, z, r));

  // ---- the balloon launcher, fired from the map ----
  /**
   * Where on the map a balloon of ours would come down, while it is up. Kept for the life, so it opens where it was.
   */
  let strike: { x: number; z: number } | null = null;
  let strikeLife = -1;
  /** The way to look to lob a balloon from `m` onto the top of whatever is at the spot, or null if it can't reach. */
  function strikeAim(m: P.Body, at: { x: number; z: number }) {
    const top = cast(world!, at.x, world!.ceiling, at.z, 0, -1, 0, world!.ceiling + 50);
    const eye = P.eyeOf(m);
    return P.lob(at.x - m.x, (top ? top.y : 0) - eye, at.z - m.z);
  }
  /**
   * Moves the spot by what the mouse, stick or finger did, and turns a launch into firing at it for this one control.
   */
  function aimStrike(k: K.Control) {
    const m = ahead.me;
    const w = world!;
    if (!m || !input.targeting) {
      input.nudge.x = input.nudge.y = 0;
      if (!m) strike = null;
      return;
    }
    if (!strike || strikeLife !== ahead.life) {
      const f = 25;
      strike = { x: m.x - Math.sin(input.yaw) * f, z: m.z - Math.cos(input.yaw) * f };
      strikeLife = ahead.life;
    }
    const step = 0.1;
    strike.x = clamp(strike.x + input.nudge.x * step, -w.w / 2, w.w / 2);
    strike.z = clamp(strike.z + input.nudge.y * step, -w.d / 2, w.d / 2);
    input.nudge.x = input.nudge.y = 0;
    // No further than just past its reach, so it stays on the map as it is shown.
    {
      const dx = strike.x - m.x;
      const dz = strike.z - m.z;
      const d = Math.hypot(dx, dz);
      const most = G.ROCKET_REACH * 1.08;
      if (d > most) {
        strike.x = m.x + (dx / d) * most;
        strike.z = m.z + (dz / d) * most;
      }
    }
    if (!input.launch || snap!.phase !== 'play') return;
    const at = strikeAim(m, strike);
    if (!at) {
      hud.say(`Too far for the ${NAMES.rpg}`, performance.now() / 1000);
      tell(S.empty, 0.16);
      return;
    }
    if (m.reload || m.cool || !m.ammo) {
      tell(S.empty, 0.16);
      return;
    }
    k.yaw = at.yaw;
    k.pitch = at.pitch;
    k.b |= K.FIRE;
  }

  /** Until when something rare is being named, which a common find doesn't talk over. */
  let told = 0;
  /** Everything on the island that a level hasn't: the plane, the way down, the finds and all its parts. */
  const isle = ride({
    field,
    signal,
    myId,
    hud: hud.root,
    holding: () => input.item,
    yaw: () => input.yaw,
    me: () => ahead.me,
    world: () => world,
    left: () => ringLeft(),
    tell,
    say(words, rare) {
      const now = performance.now() / 1000;
      if (rare || now > told) hud.say(words, now, rare ? 3.2 : 1.8);
      if (rare) told = now + 3.2;
      tell(rare ? S.earn : S.pocket, 0.16);
    },
    name: id => hud.name(id),
    sound: (s, x, y, z, loud, motion) => {
      if (world) sound(s, x, y, z, loud, motion);
    },
    splash: (x, y, z, k) => spray.splash(x, y, z, k),
    burst: (at, n, c, count, wide, stain) => spray.burst(at, n, c, count, wide, stain),
  });
  hud.keep = isle.keepsake;
  /**
   * The camera while in the air: how far it has gone from your own eye to behind you, 0 to 1, whether it is to go
   * there, and what it last went by.
   */
  let aloft = 0;
  let behind = true;
  let flown: Aloft | null = null;
  let swung = { up: 0, back: 0 };
  input.viewing = () => {
    if (!flown) return false;
    behind = !behind;
    hud.say(VIEWS[behind ? THIRD : FIRST], performance.now() / 1000);
    return true;
  };

  // ---- every tick ----
  /** Yours, while you are something else, and whether they asked to be by the button for it. */
  let soul: Soul | null = null;
  let turned = false;
  let readyToFly = false;
  let watching = 0;
  let auto = true;
  let watched = 0;
  let focusAt = 0;
  let hopAt = 0;
  function tick() {
    if (!world || !snap) return;
    between.tick();
    climb.tick(0);
    const wasActive = input.active;
    const k = input.tick(TICK);
    if (input.menu && device() === 'pad' && k.go) input.resume();
    for (const b of balls) fly(b);
    if (balls.some(b => b.b < 0 || (b.spent && !b.b && b.seq <= own.ack)))
      balls = balls.filter(b => b.b >= 0 && !(b.spent && !b.b && b.seq <= own.ack));
    if (spectating) {
      if (k.dx) cycle(k.dx);
      if (k.go) soar();
      return;
    }
    aimStrike(k);
    // Picking up a controller can dismiss the mouse prompt in the same tick.
    // Wait for a neutral jump button while watching before accepting a flight.
    if (!own.out || !wasActive || !input.active || soul) readyToFly = false;
    else if (!(k.b & K.JUMP)) readyToFly = true;
    if (own.out && !soul && !readyToFly && (k.b & K.JUMP || !wasActive)) {
      k.b &= ~K.JUMP;
      k.go = false;
    }
    if (turned) {
      turned = false;
      k.b |= K.JUMP;
      k.go = true;
    }
    if (input.active && (k.dx || k.go) && !soul && !(isle.turns && own.out && k.b & K.JUMP))
      switchTo(k.dx < 0 ? -1 : 1);
    const c = K.tidy(k);
    const m = ahead.me;
    const y = m?.y ?? 0;
    const vy = m?.vy ?? 0;
    const could = !!m && m.reload > 0;
    const ball = ahead.tick(world, c, snap.phase === 'play', myId);
    const i = ahead.take(shownTick());
    if (i) ctx.send(i);
    if (!m && own.out && snap.phase === 'play') isle.after(c, ahead.seq);
    if (!m || snap.phase !== 'play') return;
    // What they moved has moved.
    if (isle.row()) stowed(true);
    lessons.watch(c, m, !!ball, could);
    if (ball) {
      easier.fought(performance.now() / 1000);
      for (const [n, one] of P.fanned(ball, ahead.seq).entries()) {
        const b = add({
          b: 0,
          by: myId,
          seq: ahead.seq,
          ball: one,
          c: ballColor(myId),
          dx: 0,
          dy: 0,
          dz: 0,
          age: 0,
          px: ball.x,
          py: ball.y,
          pz: ball.z,
          spent: false,
          seed: ahead.seq + n,
          gun: m.gun,
          mine: true,
          n,
        });
        if (!outside()) continue;
        b.dx = -Math.sin(input.yaw) * 0.8;
        b.dz = -Math.cos(input.yaw) * 0.8;
        b.dy = (m.crouch ? 0.85 : 1.25) - (m.crouch ? G.EYE_LOW : G.EYE) + Math.sin(input.pitch) * 0.6;
      }
      kick = 1;
      if (!still()) shake = Math.max(shake, G.specOf(m.gun).shake);
      {
        const g = G.specOf(m.gun);
        const r = g.rise * (0.85 + 0.3 * Math.random());
        lift += r;
        owed += r * g.settle;
        liftRate = g.recover;
      }
      if (!outside()) {
        tell(soundOf(m.gun), 0.12, 0.8);
      } else {
        const b = balls[balls.length - 1];
        sound(soundOf(m.gun), ball.x + b.dx, ball.y + b.dy, ball.z + b.dz, 0.8);
      }
      if (m.gun === G.SNIPER && m.reload > 0 && zoom > 0.6) linger = G.GUNS[G.SNIPER].life * TICK;
    }
    if (!could && m.reload > 0) tell(S.reload(m.refill * TICK), 0.16, 0.9);
    if (c.b & K.FIRE && (m.reload > 0 || !m.ammo) && !dry) {
      tell(S.empty, 0.16);
      dry = 1;
    } else if (!(c.b & K.FIRE) || (!m.reload && m.ammo)) dry = 0;
    if (c.b & K.USE && G.isThing(input.item)) isle.used();
    if (c.b & K.USE && input.item === G.SENTRY) {
      const s = site(m, c.yaw);
      if (typeof s === 'string') {
        hud.say(s, performance.now() / 1000);
        tell(S.empty, 0.16);
      }
    }
    // Steps are climbed smoothly.
    const rise = m.y - y;
    if (!m.ride && m.ground && wasGround && Math.abs(rise) > 0.12 && Math.abs(rise) < 0.7 && !isle.seat(myId))
      climb.tick(rise);
    if (!wasGround && m.ground && fallV < -5) {
      if (!still()) dip -= Math.min(0.16, -fallV * 0.012);
    }
    if (!m.ground) fallV = vy;
    wasGround = m.ground;
  }
  /** Where a sentry would stand, or why it can't. */
  function site(m: P.Body, yaw: number) {
    const at = placeFor(world!, m, yaw);
    const side = player(myId)?.team ?? G.SOLO;
    if (!at) return 'No room for it here';
    const why = crowded(
      at.x,
      at.z,
      (snap!.sentries ?? [])
        .filter(s => s.by === myId || (side >= 0 && player(s.by)?.team === side))
        .map(s => ({ x: s.p[0], z: s.p[2] })),
    );
    return why ? 'Too close to another sentry' : at;
  }
  function cycle(d: number) {
    const ids = [0, ...snap!.players.filter(p => !(p.f & K.AWAY)).map(p => p.id)];
    const i = ids.indexOf(auto ? 0 : watching);
    auto = false;
    watching = ids[(Math.max(0, i) + d + ids.length) % ids.length];
  }
  /** Space: to fly over the field, or from there back to letting it choose. */
  function soar() {
    if (!auto && !watching) {
      auto = true;
      hopAt = 0;
    } else {
      auto = false;
      watching = 0;
    }
  }
  if (spectating)
    canvas.onclick = () => {
      if (flyer.drag.moved > 6) flyer.drag.moved = 0;
      else if (snap) cycle(1);
    };

  // ---- flying over the field, for a spectator ----
  const flyer = new Flyer(
    canvas,
    signal,
    spectating,
    () => input.prefs,
    () => watching,
  );
  function flyOver(now: number, dt: number) {
    if (flyer.fly(world!, cam, now, dt)) auto = false;
    field.cam.fov = 60;
  }

  // ---- drawing ----
  const pose: Pose = { ...POSE };
  const hold: Hold = {
    c: '#fff',
    ammo: 20,
    reload: -1,
    kick: 0,
    bobX: 0,
    bobY: 0,
    lagX: 0,
    lagY: 0,
    tall: false,
    draw: 0,
    item: G.RIFLE,
    aim: 0,
  };
  let lastLabels = 0;
  let lastCoverOn = false;
  let lastCoverPlaying = false;
  const lookable = new Map<number, boolean>();
  const aPlayers = new Map<number, K.PlayerView>();
  const bPlayers = new Map<number, K.PlayerView>();
  let lastA: View | null = null;
  let lastB: View | null = null;
  function frame(now: number, dt: number, part: number) {
    if (document.body.dataset.phase !== 'match') {
      if (input.locked) input.unlock();
    }
    if (!spectating) {
      const playNow = playing();
      const onNow = playNow && !input.active;
      if (
        onNow ||
        onNow !== lastCoverOn ||
        playNow !== lastCoverPlaying ||
        soundedSens !== input.prefs.sens ||
        shownView !== input.prefs.view
      ) {
        lastCoverOn = onNow;
        lastCoverPlaying = playNow;
        cover();
      }
    }
    if (!world || !snap) return;
    between.frame(dt, part);
    if (!spectating) struggling();
    ahead.fade(dt);
    move(now, dt);
    discover();
    camera(now, dt);
    audio.follow();
    // Battery saver spares these, as it spares every other sound: it saves on drawing.
    ambience?.tick(dt, cam, false, field.clock, voice);
    const w = boxW || box.clientWidth;
    const h = boxH || box.clientHeight;
    if (!w || !h) return;
    field.updateFrustum(w, h);
    paintHands(now, dt);
    const blur = blurAmount() / 100;
    field.turnBlur.update(cam.yaw, cam.pitch, dt, ahead.me && !spectating && input.active && !zoom ? blur : 0);
    paintThings(now, dt, blur);
    field.ring(
      snap.phase === 'over' ? null : { ...circleOf(snap.ring, ringLeft()), closing: isClosing(snap.ring, ringLeft()) },
    );
    probe.beginRender();
    field.render(settling ? 0 : dt, !spectating && !!ahead.me && !outside(), w, h, coasterTime, scoped());
    probe.endRender();
    overlay(now, w, h);
    if (field.lost) say('The graphics card stopped. If this stays, wait a minute or two, then reload the page.');
    else if (settling) settle(now, dt);
    else if (lostShown) say(null);
    lostShown = field.lost;
  }
  let lostShown = false;

  /**
   * Whether the field is drawn behind the loading card still. Its first frames send all of it to the graphics card and
   * make ready what this match adds, which would freeze the game just as it appears.
   */
  let settling = false;
  /**
   * When the card goes even if frames are still slow, as they always are on some devices. 0 until one has been drawn,
   * and never until all that is new in the field is ready.
   */
  let settleBy = 0;
  /** Quick frames in a row. One can come between two slow ones. */
  let quick = 0;
  function settle(now: number, dt: number) {
    if (!settleBy) {
      settleBy = Infinity;
      const go = () => {
        if (world && settling) settleBy = performance.now() / 1000 + 0.25;
      };
      void field
        .settle()
        .catch(e => console.warn(e))
        .then(go);
      return;
    }
    if (settleBy === Infinity) return;
    quick = dt < 1 / 40 ? quick + 1 : 0;
    if (quick >= 3 || now >= settleBy) {
      settling = false;
      say(null);
    }
  }
  /** Bells marked in the level, and whether one has already been found this match. */
  let bells: Box[] = [];
  let found = false;
  function discover() {
    if (found || !bells.length || spectating || !ahead.me || !input.active || snap!.phase !== 'play') return;
    const bell = bellNear(bells, me.x, me.y, me.z);
    if (!bell) return;
    found = true;
    field.sparkle(bell);
    sound(S.foxChime, (bell.x0 + bell.x1) / 2, bell.y1, (bell.z0 + bell.z1) / 2, 0.8);
  }
  /** Seconds of the match left, for the ring, as smoothly as the clock goes. */
  const ringLeft = () =>
    snap!.phase === 'ready' ? Infinity : snap!.phase === 'over' ? 0 : snap!.left - (performance.now() / 1000 - arrived);
  let coasterTime = 0;
  let riding: ReturnType<typeof seat> | undefined;
  /**
   * Where everyone else is drawn, a moment ago. When the views are late, they carry on as they were going for a moment,
   * rather than stop dead.
   */
  function move(now: number, dt: number) {
    const { a, b, f } = past.at(now, G.BEHIND, G.GUESS_AHEAD);
    const cars = world!.coaster;
    const ride = ahead.me?.ride;
    if (cars && ride && !spectating) {
      // Ease timing corrections along the rails so the car and camera never drift apart.
      const target = (ride.tick - 1 + between.part) * TICK;
      coasterTime =
        riding && Math.abs(target - coasterTime) < 0.15 ? mix(coasterTime + dt, target, Math.min(1, dt * 12)) : target;
      const next = seat(cars[ride.car], coasterTime);
      if (!riding) {
        input.yaw = next.yaw;
        input.pitch = next.pitch;
        climb.reset();
      } else if (!still()) {
        input.yaw += turn(next.yaw - riding.yaw);
        input.pitch = clamp(input.pitch + next.pitch - riding.pitch, -K.MAX_PITCH, K.MAX_PITCH);
      }
      riding = next;
    } else {
      riding = undefined;
      coasterTime = mix(a.time, b.time, f);
    }
    isle.frame(dt, mix(a.time, b.time, f) / TICK, between.part);
    const flying = !spectating && ahead.me ? (isle.air() ?? null) : null;
    // They look about from under it, so it takes the view round with it.
    if (flying && flown) {
      input.yaw = turn(input.yaw + turn(flying.yaw - flown.yaw));
      input.pitch = clamp(input.pitch + (flying.pitch ?? 0) - (flown.pitch ?? 0), -K.MAX_PITCH, K.MAX_PITCH);
    }
    if (flying) swung = flying;
    else behind = true;
    flown = flying;
    aloft +=
      ((flying && !flying.only && behind ? 1 : 0) - aloft) * (still() ? 1 : 1 - Math.exp(-dt * (flying ? 3 : 6)));
    if (aloft < 0.01) aloft = 0;
    if (a.v !== lastA) {
      lastA = a.v;
      aPlayers.clear();
      for (const q of a.v.players) aPlayers.set(q.id, q);
    }
    if (b.v !== lastB) {
      lastB = b.v;
      bPlayers.clear();
      for (const q of b.v.players) bPlayers.set(q.id, q);
    }
    for (const p of snap!.players) {
      const d = body(p.id);
      d.kick = Math.max(0, d.kick - dt * 7);
      if (d.load >= 0) {
        d.load += (dt * 60) / G.specOf(K.gunOf(p.f)).reload;
        if (d.load > 1) d.load = -1;
      }
      if (d.out >= 0) {
        d.out += dt;
        if (d.out > OUT_FOR) {
          d.out = -1;
          d.shown = false;
        }
      }
      if (p.id === myId && ahead.me) {
        if (riding) {
          me.x = riding.x;
          me.y = riding.y;
          me.z = riding.z;
        } else {
          ahead.at(between.part, me);
        }
        // Nobody moves in the countdown, but what they are in may.
        const seated = !riding && isle.seat(myId);
        if (seated) {
          me.x = seated.x;
          me.y = seated.y;
          me.z = seated.z;
        }
        myself(d, p, ahead.me, dt);
        continue;
      }
      const pa = aPlayers.get(p.id);
      const pb = bPlayers.get(p.id);
      const q =
        pb?.p && (!pa?.p || pa.life !== pb.life)
          ? f >= 1 || a === b
            ? pb
            : undefined
          : pa?.p
            ? pa
            : pb?.p
              ? pb
              : undefined;
      if (!(p.f & K.ALIVE) && p.id === myId) {
        if (d.out < 0) d.shown = false;
        continue;
      }
      if (!q?.p) {
        if (d.out < 0) d.shown = false;
        continue;
      }
      if (d.out >= 0 && q.life === d.life) continue;
      d.out = -1;
      const [x, y, z, yaw, pitch] = q.p;
      const to = q === pa && pb?.p && pb.life === q.life ? pb.p : q.p;
      const inside = isle.seat(p.id) ?? null;
      const rider = cars && q.car !== undefined ? seat(cars[q.car], coasterTime) : inside;
      const walks = rider === inside && inside?.vx !== undefined;
      const nx = rider?.x ?? mix(x, to[0], f);
      const ny = rider?.y ?? mix(y, to[1], f);
      const nz = rider?.z ?? mix(z, to[2], f);
      const jump = !d.shown || d.life !== q.life;
      if (jump) {
        d.stride = p.id;
        d.pace = 0;
      }
      const vx = walks ? inside!.vx! : jump || !dt ? 0 : (nx - d.x) / dt;
      const vz = walks ? (inside!.vz ?? 0) : jump || !dt ? 0 : (nz - d.z) / dt;
      const k = Math.min(1, dt * 14);
      d.vx += (vx - d.vx) * k;
      d.vz += (vz - d.vz) * k;
      const speed = rider && !walks ? 0 : Math.hypot(d.vx, d.vz);
      const back = d.vx * -Math.sin(d.yaw) + d.vz * -Math.cos(d.yaw) < -0.5 ? -1 : 1;
      d.pace += (Math.min(1, speed / 5) - d.pace) * Math.min(1, dt * 12);
      const before = d.stride;
      d.stride +=
        (q.f & K.CLIMBING ? 9 : Math.max(speed * 2.15, d.pace > 0.05 ? 2 : 0)) * dt * (q.f & K.CLIMBING ? 1 : back);
      if (Math.floor(before / Math.PI) !== Math.floor(d.stride / Math.PI)) {
        if (q.f & K.WADING && q.f & K.GROUNDED && !still() && field.inView(nx, ny, nz, 2))
          field.ripples.add(nx, nz, 0.24);
      }
      d.crouch += ((q.f & K.CROUCHED ? 1 : 0) - d.crouch) * Math.min(1, dt * 14);
      d.yaw = jump ? yaw : yaw + turn(to[3] - yaw) * f;
      d.pitch = mix(pitch, to[4], f);
      d.x = nx;
      d.y = ny;
      d.z = nz;
      d.f = q.f;
      d.life = q.life;
      d.shown = true;
      if (!(q.f & K.RELOADING) && d.load > 0.3) d.load = -1;
    }
  }
  /** You, as others see you but without the wait. The camera says whether you are drawn. */
  function myself(d: Body, p: K.PlayerView, m: P.Body & P.Weapon, dt: number) {
    const go = snap!.phase === 'play';
    const speed = go ? Math.hypot(m.vx, m.vz) : 0;
    const climbing = go && m.climb && Math.abs(m.vy) > 0.1;
    d.x = me.x;
    d.y = me.y + climb.at(between.part);
    d.z = me.z;
    d.yaw = input.yaw;
    d.pitch = input.pitch;
    d.out = -1;
    d.pace += (Math.min(1, speed / 5) - d.pace) * Math.min(1, dt * 12);
    d.stride +=
      (m.climb
        ? climbing
          ? 9
          : 0
        : Math.max(speed * 2.15, d.pace > 0.05 ? 2 : 0) *
          (m.vx * -Math.sin(d.yaw) + m.vz * -Math.cos(d.yaw) < -0.5 ? -1 : 1)) * dt;
    d.crouch += (+m.crouch - d.crouch) * Math.min(1, dt * 14);
    d.kick = still() ? 0 : kick;
    d.load = m.reload ? 1 - m.reload / m.refill : -1;
    const mine = K.CROUCHED | K.GROUNDED | K.CLIMBING | K.GUN_BITS;
    d.f =
      (p.f & ~mine) |
      (m.crouch ? K.CROUCHED : 0) |
      (m.ground || !go ? K.GROUNDED : 0) |
      (m.climb ? K.CLIMBING : 0) |
      K.gunBits(m.gun);
  }
  let eyed: G.Item = G.RIFLE;
  const spot = { x: 0, y: 0, z: 0 };
  function camera(now: number, dt: number) {
    const m = ahead.me;
    const w = world!;
    const c = cam;
    const had = soul;
    soul = (!m && !spectating && dead && isle.soul(dt)) || null;
    if (had && !soul && chased) moveTo(chased);
    // The last ball out of the Sniper is watched through the scope until it lands, and the reload is under way
    // meanwhile.
    linger = !m || !input.zoom || input.item !== G.SNIPER ? 0 : Math.max(0, linger - dt);
    if (
      linger > 0 &&
      linger < G.GUNS[G.SNIPER].life * TICK - 0.3 &&
      !balls.some(b => b.mine && b.gun === G.SNIPER && !b.spent)
    )
      linger = 0;
    const up =
      !!m && !spectating && input.zoom && (!m.reload || linger > 0) && m.gun === input.item && snap!.phase !== 'over';
    zoom = still() ? +up : clamp(zoom + (up ? dt : -dt) * 7, 0, 1);
    if (input.item !== eyed) {
      eyed = input.item;
      if (!up) zoom = 0;
    }
    const lens = m && !spectating ? (isle.lens() ?? null) : null;
    if (lens) {
      input.yaw = turn(lens.yaw + clamp(turn(input.yaw - lens.yaw), -lens.wide, lens.wide));
      input.pitch = clamp(input.pitch, lens.low, lens.high);
    }
    const near = lens?.near ?? 1 + (G.specOf(m?.gun ?? G.RIFLE).zoom - 1) * zoom;
    input.scale = 1 / near;
    field.cam.fov = (Math.atan(Math.tan((input.prefs.fov * Math.PI) / 360) / near) * 360) / Math.PI;
    // The aim is thrown up at once, then eases part of the way back down.
    if (lift > 0 || owed > 0) {
      const up = lift * Math.min(1, dt * 40);
      const down = owed * (1 - Math.exp(-dt * liftRate)) * (lift > 0.001 ? 0.3 : 1);
      lift -= up;
      owed -= down;
      if (m && !spectating) input.pitch = clamp(input.pitch + up - down, -K.MAX_PITCH, K.MAX_PITCH);
      else lift = owed = 0;
      if (owed < 1e-5) owed = 0;
      if (lift < 1e-5) lift = 0;
    }
    climb.fade(dt);
    dip *= Math.exp(-dt * 13);
    kick = Math.max(0, kick - dt * 8);
    shake *= Math.exp(-dt * 14);
    draw = Math.max(0, draw - dt * 3.2);
    if (m && !spectating) {
      eyeY += ((m.crouch ? G.EYE_LOW : G.EYE) - eyeY) * Math.min(1, dt * 16);
      const v = m.ground && snap!.phase === 'play' ? Math.hypot(m.vx, m.vz) : 0;
      bob += Math.min(v, 9) * dt * 1.55;
      eye.x = me.x;
      eye.y = me.y + eyeY + climb.at(between.part) + dip;
      eye.z = me.z;
      eye.yaw = input.yaw;
      eye.pitch = input.pitch;
      // Down the gun it is always your own eye. Walls push the camera in at once, and it eases out again.
      const view = lens || (flown && !behind) ? FIRST : input.prefs.view;
      const walls = isle.around() ?? w;
      const most = view === FIRST || (view === FACING && zoom > 0) ? 0 : roomFor(walls, eye, view);
      const how = view === FACING && most <= INSIDE ? FIRST : view;
      const room = how === FIRST ? 0 : most * (1 - zoom);
      back = room < back || still() || how === FACING ? room : Math.min(room, back + dt * 9);
      place(walls, eye, how === FACING ? FACING : THIRD, back, c);
      if (aloft) {
        // Straight behind and above, so all of the canopy is in sight. Down the gun it comes in to your own eye, as it
        // does on foot.
        const away = aloft * (1 - zoom);
        const s = Math.sin(eye.yaw);
        const q = Math.cos(eye.yaw);
        const cp = Math.cos(eye.pitch);
        const sp = Math.sin(eye.pitch);
        const y = eye.y + swung.up;
        const h = cast(w, eye.x, y, eye.z, s * cp, -sp, q * cp, swung.back + 0.4);
        const far = h ? Math.max(0, h.dist - 0.4) : swung.back;
        c.x = mix(c.x, eye.x + s * cp * far, away);
        c.y = mix(c.y, y - sp * far, away);
        c.z = mix(c.z, eye.z + q * cp * far, away);
        back = mix(back, far, away);
        if (flown) {
          c.yaw = eye.yaw;
          c.pitch = eye.pitch;
        }
      }
      body(myId).shown = outside();
    } else if (soul) {
      c.x = soul.x;
      c.y = soul.y;
      c.z = soul.z;
      c.yaw = soul.yaw;
      c.pitch = soul.pitch;
    } else if (!spectating && dead && chase(now, dt)) {
      // Watching whoever did it.
    } else if (!spectating && dead && placed && bodies.get(myId)) {
      // Drawn back from where you fell, swinging round to face whoever did it, with you between.
      const b = bodies.get(myId)!;
      const back = Math.min(2.6, (now - diedAt) * 6);
      const up = 1.55;
      const k = killer !== myId && player(killer) && bodies.get(killer);
      if (k && k.shown) {
        const dx = k.x - b.x;
        const dy = k.y + 1.2 - (b.y + up);
        const dz = k.z - b.z;
        const e = still() ? 1 : Math.min(1, dt * 10);
        input.yaw += turn(Math.atan2(-dx, -dz) - input.yaw) * e;
        input.pitch += (clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 0.6) - input.pitch) * e;
      }
      const s = Math.sin(input.yaw);
      const q = Math.cos(input.yaw);
      const h = cast(w, b.x, b.y + up, b.z, s, 0, q, back + 0.25);
      const d = Math.max(0, (h ? h.dist : back + 0.25) - 0.25);
      c.x = b.x + s * d;
      c.y = b.y + up;
      c.z = b.z + q * d;
      c.yaw = input.yaw;
      c.pitch = input.pitch;
    } else {
      watch(now, dt);
    }
    // Firing jolts the view, harder the heavier the gun; mostly up, as the barrel climbs. Down a scope it is magnified,
    // so it is cut back, though not all the way.
    const j = m && !spectating ? shake / Math.sqrt(near) : 0;
    field.cam.position.set(c.x, c.y, c.z);
    field.cam.rotation.set(
      c.pitch + j * (0.7 + 0.3 * Math.sin(now * 97)),
      c.yaw + j * 0.6 * Math.sin(now * 83 + 1),
      j * 0.8 * Math.sin(now * 71 + 2) -
        (flown && m && !spectating && !still()
          ? flown.roll * mix(0.85, 0.4, aloft * (1 - zoom))
          : soul && !still()
            ? soul.roll
            : 0),
    );
  }
  /**
   * Once you have fallen, behind whoever splatted you, or over where they fell. False if it isn't time yet, or there is
   * nobody to watch.
   */
  function chase(now: number, dt: number) {
    if (placed && now - diedAt < FALL_FOR) return false;
    const cut = !chased;
    if (cut) {
      const known = killer !== myId && player(killer) && bodies.get(killer);
      chased = known && (known.life >= 0 || known.shown) ? killer : placed ? myId : own.out ? nextUp() : 0;
      if (!chased) return false;
      hud.wipe();
      // From where you fell to over their shoulder, rather than a cut.
      const b = bodies.get(chased);
      swoop =
        chased === killer && placed && b && !still()
          ? {
              x: cam.x,
              y: cam.y,
              z: cam.z,
              yaw: cam.yaw,
              pitch: cam.pitch,
              at: now,
              for: SWOOP + Math.min(0.4, Math.hypot(b.x - cam.x, b.z - cam.z) / 150),
            }
          : null;
      // The mouse turns the camera around them from here.
      lookFrom = input.yaw;
      input.pitch = 0;
      looked.yaw = looked.pitch = 0;
    }
    // Out for good: a moment after whoever is watched goes down, on to someone still in, a teammate first.
    if (own.out && fallen && now - Math.max(diedAt, fellAt) > NEXT_AFTER) {
      const next = nextUp();
      if (next) moveTo(next);
    }
    const p = player(chased);
    const d = bodies.get(chased);
    if (!fallen && d && (!p || !(p.f & K.ALIVE) || d.out >= 0)) {
      fall(d, p, cut);
      fellAt = now;
    }
    const oy = input.yaw - lookFrom;
    const op = input.pitch;
    if (fallen) {
      lie(fallen, dt, cut, oy, op);
      return true;
    }
    if (d) {
      last = d;
      const g = swoop && (now - swoop.at) / swoop.for;
      if (!swoop || g! >= 1) {
        swoop = null;
        follow(d, dt, cut, oy, op);
        return true;
      }
      // Where following them would put the camera, then only part of the way there from where it started.
      follow(d, dt, true, oy, op);
      const e = g! * g! * (3 - 2 * g!);
      const c = cam;
      c.x = mix(swoop.x, c.x, e);
      c.y = mix(swoop.y, c.y, e);
      c.z = mix(swoop.z, c.z, e);
      c.yaw = swoop.yaw + turn(c.yaw - swoop.yaw) * e;
      c.pitch = mix(swoop.pitch, c.pitch, e);
      return true;
    }
    if (last) {
      fall(last, undefined, cut);
      lie(fallen!, dt, cut, oy, op);
    }
    return true;
  }
  /** Someone still in to watch, a teammate first, or 0. */
  const nextUp = (from = 0, by: 1 | -1 = 1) =>
    beside(snap!.players, myId, from, by, id => !!(player(id)!.f & K.ALIVE) && !!bodies.get(id)?.shown);
  /** On to watching someone else, from behind them. */
  function moveTo(id: number) {
    chased = id;
    fallen = null;
    last = null;
    swoop = null;
    lookFrom = input.yaw;
    input.pitch = 0;
    looked.yaw = looked.pitch = 0;
  }
  /** Whether they are out for good and watching, and so may choose whom. */
  const choosing = () => !spectating && !!own.out && !!chased && !soul && snap?.phase === 'play';
  /** The next one still in, either way round. */
  function switchTo(by: 1 | -1) {
    const next = choosing() ? nextUp(chased, by) : 0;
    if (next) moveTo(next);
  }
  /** When whoever is watched went down. */
  let fellAt = 0;
  /** Seconds to see them lie there before watching someone else, once out. */
  const NEXT_AFTER = 3;
  /**
   * How far you have turned the camera yourself while watching who splatted you, measured from `lookFrom`, and how much
   * of that the camera has taken up.
   */
  let lookFrom = 0;
  const looked = { yaw: 0, pitch: 0 };
  /** Eases the camera toward where it would look on its own, with your own turning on top at once. */
  function aim(yaw: number, pitch: number, k: number, kp: number, oy: number, op: number) {
    const c = cam;
    c.yaw -= looked.yaw;
    c.pitch -= looked.pitch;
    c.yaw += turn(yaw - c.yaw) * k;
    c.pitch += (pitch - c.pitch) * kp;
    c.yaw += oy;
    c.pitch += op;
    looked.yaw = oy;
    looked.pitch = op;
  }
  let last: Body | null = null;
  /**
   * The camera's way from where you fell to behind whoever did it: where it set off, when, and over how many seconds.
   */
  let swoop: { x: number; y: number; z: number; yaw: number; pitch: number; at: number; for: number } | null = null;
  /** Seconds of that swoop, and a little more the further they are. */
  const SWOOP = 0.5;
  function fall(d: Body, p: K.PlayerView | undefined, cut: boolean) {
    const w = world!;
    const floor = cast(w, d.x, d.y + 0.4, d.z, 0, -1, 0, 40);
    // From the side it is already seen from, unless a wall is in the way there.
    const yaw = cut ? d.yaw : cam.yaw;
    let from = yaw;
    let room = 0;
    for (const turned of [0, 1, -1, 2, -2, 3, -3, 4]) {
      const a = yaw + (turned * Math.PI) / 4;
      const h = cast(w, d.x, d.y + 0.4, d.z, Math.sin(a) * 0.8, 0.6, Math.cos(a) * 0.8, 3.4);
      const far = h ? h.dist : 3.4;
      if (far > room + 0.2) {
        from = a;
        room = far;
      }
      if (room > 2.6) break;
    }
    // Someone who left, rather than being splatted, leaves nothing behind.
    const body = !!p && (d.out >= 0 || !(p.f & K.AWAY));
    fallen = {
      x: d.x,
      y: d.y,
      z: d.z,
      vy: 0,
      floor: floor ? d.y + 0.4 - floor.dist : d.y,
      yaw: d.yaw,
      pitch: d.pitch,
      crouch: d.crouch,
      at: d.out >= 0 ? d.out : LYING,
      c: colorOf(p),
      team: p?.team ?? G.SOLO,
      body,
      from,
    };
  }
  function lie(d: NonNullable<typeof fallen>, dt: number, cut: boolean, oy = 0, op = 0) {
    // Nobody is left hanging in the air or on a ladder.
    d.at = Math.min(LYING, d.at + dt);
    if (d.y > d.floor) {
      d.vy += G.GRAVITY * dt;
      d.y = Math.max(d.floor, d.y - d.vy * dt);
    } else {
      d.y = d.floor;
    }
    const rise = Math.atan2(0.6, 0.8);
    const up = clamp(rise - op, 0.05, 1.4);
    const op2 = rise - up;
    const a = d.from + oy;
    const c = cam;
    const s = Math.sin(a) * Math.cos(up);
    const q = Math.cos(a) * Math.cos(up);
    const y = Math.sin(up);
    const h = cast(world!, d.x, d.y + 0.4, d.z, s, y, q, 3.4);
    const l = Math.max(0.3, (h ? h.dist : 3.4) - 0.3);
    const k = cut || still() ? 1 : Math.min(1, dt * 5);
    const kc = cut || still() ? 1 : Math.min(1, dt * 14);
    c.x += (d.x + s * l - c.x) * kc;
    c.y += (d.y + 0.4 + y * l - c.y) * kc;
    c.z += (d.z + q * l - c.z) * kc;
    aim(d.from, -rise, k, k, oy, op2);
  }
  /** Over someone's shoulder. */
  function follow(b: Body, dt: number, cut = false, oy = 0, op = 0) {
    const w = world!;
    const c = cam;
    const yaw = b.yaw + oy;
    const pitch = clamp(b.pitch + op, -K.MAX_PITCH, K.MAX_PITCH);
    const s = Math.sin(yaw);
    const q = Math.cos(yaw);
    const up = b.crouch > 0.5 ? 1.5 : 2;
    const cp = Math.cos(pitch * 0.5);
    const dx = s * cp * 0.97 + q * 0.2;
    const dy = 0.14 - Math.sin(pitch * 0.5);
    const dz = q * cp * 0.97 - s * 0.2;
    const l = Math.hypot(dx, dy, dz);
    const h = cast(w, b.x, b.y + up, b.z, dx / l, dy / l, dz / l, 3.7);
    const d = Math.max(0.3, (h ? h.dist : 3.7) - 0.3);
    spot.x = b.x + (dx / l) * d;
    spot.y = b.y + up + (dy / l) * d;
    spot.z = b.z + (dz / l) * d;
    const far = cut || Math.hypot(spot.x - c.x, spot.z - c.z) > 8;
    const k = far ? 1 : Math.min(1, dt * 14);
    c.x += (spot.x - c.x) * k;
    c.y += (spot.y - c.y) * k;
    c.z += (spot.z - c.z) * k;
    const k2 = far ? 1 : Math.min(1, dt * 9);
    const seen = clamp(b.pitch * 0.7 - 0.04 + op, -K.MAX_PITCH, K.MAX_PITCH) - b.pitch * 0.7 + 0.04;
    aim(b.yaw, b.pitch * 0.7 - 0.04, k2, k2, oy, seen);
  }
  const director = new Director();
  function watch(now: number, dt: number) {
    const v = snap!;
    const before = watching;
    if (now >= hopAt) {
      hopAt = now + 0.25;
      const up: Runner[] = [];
      const ring = circleOf(v.ring, ringLeft());
      const passengers = new Set<number>();
      const jumping = new Set<number>();
      for (let i = 0; i < v.aboard.length; i += ABOARD) passengers.add(v.aboard[i]);
      for (let i = 0; i < v.air.length; i += AIR_STRIDE) jumping.add(v.air[i]);
      const grounded = (id: number) => !passengers.has(id) && !jumping.has(id);
      for (const p of v.players) {
        const b = bodies.get(p.id);
        if (!b?.shown || b.out >= 0 || p.f & K.AWAY) continue;
        const { x, y, z, yaw } = b;
        up.push({
          id: p.id,
          team: p.team,
          x,
          y,
          z,
          yaw,
          danger: grounded(p.id) && Math.hypot(x - ring.x, z - ring.z) > ring.r - 4,
        });
      }
      if (auto && v.phase !== 'over')
        watching =
          v.phase === 'play'
            ? director.choose(
                now,
                up,
                now - focusAt < 4 ? watched : 0,
                (p, q) => grounded(p.id) && grounded(q.id) && sees(world!, p.x, p.y + 1.4, p.z, q.x, q.y + 1.4, q.z),
              )
            : 0;
      const shot = !watching
        ? 'Field view'
        : !auto
          ? 'Player cam'
          : passengers.has(watching)
            ? 'In flight'
            : jumping.has(watching)
              ? 'Dropping in'
              : director.caption;
      ctx.broadcast?.({
        phase: v.phase,
        focus: watching,
        teams: v.teams,
        title: shot + ' · ' + v.players.filter(p => p.f & K.ALIVE).length + ' left',
        field: { w: world!.w, d: world!.d, ring, initialRadius: v.ring.r },
        rows: v.players.map(p => {
          const b = up.find(a => a.id === p.id);
          return {
            id: p.id,
            name: hud.name(p.id),
            color: colorOf(p),
            x: b?.x,
            z: b?.z,
            out: !(p.f & K.ALIVE),
            stat: p.splats + ' soaked',
          };
        }),
      });
    }
    const b = watching ? bodies.get(watching) : undefined;
    if (b && (b.shown || b.out >= 0)) {
      flyer.on = false;
      follow(b, dt, watching !== before);
    } else {
      flyOver(now, dt);
    }
  }
  /** Where the water of a shot comes from now: the end of the gun it left, while whoever fired it still has it up. */
  function spout(s: { by: number; mine: boolean; gun: G.Gun; sentry?: boolean }) {
    if (s.sentry) return null;
    if (s.mine && ahead.me && !outside()) {
      // From just under the eye with a scope up, so that it doesn't fill the glass.
      if (throughScope()) return { x: eye.x, y: eye.y - 0.16, z: eye.z };
      const tip = muzzle(field.things.rig, hold, s.gun, input.yaw, input.pitch, field.cam.fov);
      return { x: eye.x + tip[9], y: eye.y + tip[10], z: eye.z + tip[11] };
    }
    const b = bodies.get(s.by);
    return b?.shown && b.out < 0
      ? {
          x: b.x - Math.sin(b.yaw) * 0.7,
          y: b.y + (b.crouch > 0.5 ? 0.85 : 1.25) + Math.sin(b.pitch) * 0.6,
          z: b.z - Math.cos(b.yaw) * 0.7,
        }
      : null;
  }
  function paintThings(now: number, dt: number, blur: number) {
    const t = field.things;
    const r = t.rig;
    const w = world!;
    t.begin();
    field.streaks.begin();
    field.shades.begin();
    field.ghosts.begin();
    let turnLight = 0;
    for (const p of snap!.players) {
      const d = body(p.id);
      if ((!d.shown && d.out < 0) || (fallen && p.id === chased && d.out >= 0)) continue;
      if (!field.inView(d.x, d.y + 1, d.z, 2.2) || (d.out < 0 && isle.hides(p.id))) continue;
      if (now > d.next && turnLight < 3) {
        d.next = now + 0.12;
        turnLight++;
        field.light(d.x, d.y + 1, d.z, scratch);
        for (let i = 0; i < 4; i++) d.light[i] += (scratch[i] - d.light[i]) * 0.6;
      }
      t.light = d.light;
      const f = d.out >= 0 ? 0 : d.f;
      pose.c = colorOf(p);
      pose.team = p.team;
      pose.wear = isle.dress(p.id);
      pose.stride = d.stride;
      pose.pace = d.pace;
      pose.crouch = d.crouch;
      pose.pitch = d.pitch;
      pose.climb = !!(f & K.CLIMBING);
      pose.air = !!f && !(f & (K.GROUNDED | K.CLIMBING));
      pose.reload = d.load;
      pose.kick = d.kick;
      pose.out = d.out;
      pose.gun = K.gunOf(d.f);
      pose.wings = isle.wings(p.id);
      // Someone just back blinks until they can be hit.
      if (d.f & K.SHIELDED && d.out < 0 && Math.sin(now * 22) > 0.45) t.light = GLOW;
      // On wings, they lie along the way they go.
      const lean = isle.wings(p.id) ? -0.95 : 0;
      const hang = d.out < 0 ? isle.hang(p.id) : null;
      const swim = hang?.swim;
      const tilt = !hang ? 0 : hang.pitch + (swim ? d.pitch * swim.follow : 0);
      const stand = (down = 0) =>
        hang
          ? r
              .reset()
              .move(d.x, d.y + (hang.up ?? CHEST), d.z)
              .ry(swim ? d.yaw : hang.yaw)
              .rx(tilt)
              .rz(-hang.roll)
              .move(0, -CHEST, 0)
          : r
              .reset()
              .move(d.x, d.y - down, d.z)
              .ry(d.yaw)
              .rx(lean);
      pose.hands = hang?.hands;
      pose.sit = hang?.sit;
      pose.twist = hang?.twist;
      pose.swim = swim;
      pose.grip = hang?.grip;
      pose.legs = hang?.legs;
      pose.nod = hang?.nod;
      pose.turn = hang?.turn;
      if (hang) pose.pace = 0;
      if (hang?.legs) pose.crouch = 0;
      // They look and aim where they did, however they lie.
      if (swim || hang?.aims) pose.pitch = d.pitch - tilt * Math.cos(hang?.twist ?? 0);
      fighter(stand(), pose);
      if (d.out < 0) isle.wear(p.id, hang?.twist ? stand().ry(hang.twist) : stand(0.45 * d.crouch));
      if (d.out < 0) {
        if (Math.abs(d.x - d.shX) + Math.abs(d.y - d.shY) + Math.abs(d.z - d.shZ) > 0.02) {
          d.shX = d.x;
          d.shY = d.y;
          d.shZ = d.z;
          const g = cast(w, d.x, d.y + 0.4, d.z, 0, -1, 0, 3.4);
          d.shGy = g ? g.y : NaN;
          d.shD = g ? g.dist : 0;
        }
        if (d.shGy === d.shGy) {
          const s = 1 - (d.shD - 0.4) / 3.4;
          field.shades.rig
            .reset()
            .move(d.x, d.shGy + 0.012, d.z)
            .ry(d.yaw)
            .box(1.18 * s, 0.004, 0.94 * s, '#000');
        }
      }
    }
    if (fallen?.body && field.inView(fallen.x, fallen.y + 1, fallen.z, 2.2)) {
      const d = fallen;
      field.light(d.x, d.y + 1, d.z, scratch);
      t.light = scratch;
      pose.c = d.c;
      pose.team = d.team;
      pose.wear = isle.dress(chased);
      pose.stride = 0;
      pose.pace = 0;
      pose.crouch = d.crouch;
      pose.pitch = d.pitch;
      pose.climb = pose.air = false;
      pose.reload = -1;
      pose.kick = 0;
      pose.out = d.at;
      pose.gun = G.RIFLE;
      pose.bare = false;
      pose.hands = undefined;
      pose.swim = undefined;
      pose.sit = pose.twist = undefined;
      pose.legs = undefined;
      pose.nod = pose.turn = undefined;
      fighter(r.reset().move(d.x, d.y, d.z).ry(d.yaw), pose);
    }
    const k = between.part;
    t.light = AIR;
    for (const b of balls) {
      if (b.spent) continue;
      // Anchor once to the rendered eye and gun, then let the ball follow its simulated path.
      if (!b.age && b.mine && !b.b && ahead.me && !outside() && !throughScope()) {
        const tip = muzzle(r, hold, b.gun, input.yaw, input.pitch, field.cam.fov);
        b.dx = eye.x + tip[9] - b.px;
        b.dy = eye.y + tip[10] - b.py;
        b.dz = eye.z + tip[11] - b.pz;
      }
      b.age += dt;
      const arm = armOf(b.gun);
      const u = Math.max(0, 1 - b.age / (b.by === myId ? 0.11 : 0.22));
      const x = mix(b.px, b.ball.x, k) + b.dx * u;
      const y = mix(b.py, b.ball.y, k) + b.dy * u;
      const z = mix(b.pz, b.ball.z, k) + b.dz * u;
      if (!field.inView(x, y, z, 0.9)) continue;
      t.light = y < -0.4 ? DIM : AIR;
      const { vx, vy, vz } = b.ball;
      // Drawn all together below, once each has moved on.
      if (Streams.jets(b.gun)) continue;
      if (blur && b.age > dt && !b.ball.as?.drift && b.gun !== G.RPG) {
        // Keep the solid ball at its simulated position. The streak covers up to 12 ms of flight.
        const length = Math.min(0.65, Math.hypot(vx, vy, vz) * 0.012 * blur);
        const size = 0.14;
        field.streaks.light = t.light;
        field.streaks.rig
          .reset()
          .move(x, y, z)
          .ry(Math.atan2(-vx, -vz))
          .rx(Math.atan2(vy, Math.hypot(vx, vz)))
          .box(size, size, length, DROPS[1], 0, 0, length / 2);
      }
      if (arm) {
        const film = field.streaks.rig;
        const yaw = Math.atan2(-vx, -vz);
        const up = Math.atan2(vy, Math.hypot(vx, vz));
        field.streaks.light = t.light;
        film.reset().move(x, y, z).ry(yaw).rx(up);
        arm.ball(r.reset().move(x, y, z).ry(yaw).rx(up), b.c, still() ? 0 : b.age, b.seed, film);
        continue;
      }
      // A balloon tumbles, and leaks as it goes.
      waterBalloon(
        r
          .reset()
          .move(x, y, z)
          .ry(Math.atan2(-vx, -vz))
          .rx(still() ? 0 : b.age * -5),
        b.c,
        0.42,
      );
      for (let i = 1; i <= (saving() ? 3 : 7); i++) {
        const q = 0.03 * i;
        const e = b.seed + i * 2.4;
        r.reset()
          .move(
            x - vx * q + Math.sin(e) * 0.1,
            y - vy * q - 3 * q * q + Math.cos(e) * 0.08,
            z - vz * q + Math.cos(e * 1.7) * 0.1,
          )
          .ry(e)
          .box(0.07, 0.07, 0.07, DROPS[i % 3]);
      }
    }
    t.light = AIR;
    streams.draw(balls, r, cam, dt, k, now, spout);
    isle.draw(now, AIR, id => (id === myId && ahead.me && !spectating ? me : bodies.get(id)));
    kits(now);
    spray.draw(w, dt, r);
    t.light = AIR;
  }

  /** The kind of thing they have in hand. */
  const inHand = () => (P.isGun(input.item) ? undefined : isle.things().find(t => t.item === input.item));
  function paintHands(now: number, dt: number) {
    const m = ahead.me;
    const h = field.hands;
    h.begin();
    if (!m || spectating) return;
    if (now > camNext) {
      camNext = now + 0.1;
      field.light(cam.x, cam.y, cam.z, scratch);
      for (let i = 0; i < 4; i++) camLight[i] += (scratch[i] - camLight[i]) * 0.55;
    }
    h.light = camLight;
    const tx = input.turned.x;
    const ty = input.turned.y;
    const go = dt ? 1 - Math.exp(-dt * 12) : 0;
    input.turned.x = input.turned.y = 0;
    lagX += (clamp(tx * 0.5, -0.05, 0.05) - lagX) * go;
    lagY += (clamp(ty * 0.4, -0.04, 0.04) - lagY) * go;
    const speed = m.ground && snap!.phase === 'play' ? Math.min(1, Math.hypot(m.vx, m.vz) / 6) : 0;
    sway += (speed - sway) * go;
    const calm = still();
    hold.c = colorOf(player(myId));
    hold.gold = !!m.gold;
    hold.wear = isle.dress(myId);
    hold.ammo = m.ammo;
    hold.reload = m.reload ? 1 - m.reload / m.refill : -1;
    hold.item = P.isGun(input.item) ? m.gun : input.item;
    hold.thing = inHand()?.hold;
    hold.aim = zoom;
    hold.kick = calm ? 0 : kick;
    hold.bobX = calm ? 0 : Math.sin(bob) * 0.014 * sway;
    hold.bobY = calm ? 0 : -Math.abs(Math.cos(bob)) * 0.014 * sway + 0.007 * sway;
    hold.lagX = calm ? 0 : lagX;
    hold.lagY = calm ? 0 : -lagY + clamp(m.vy * -0.005, -0.05, 0.05);
    hold.tall = field.cam.aspect < 1;
    hold.draw = calm ? 0 : draw;
    // Behind the scope there is only the scope.
    hold.one = !!isle.hang(myId)?.grip;
    if (!throughScope() && !outside() && !isle.idle()) hands(h.rig.reset().ry(input.yaw).rx(input.pitch), hold);
  }
  const sentryLights = new Map<number, Float32Array>();
  /** Water balloons and sentries, a moment ago like everyone else, and where a sentry of yours would go. */
  function kits(now: number) {
    const t = field.things;
    const r = t.rig;
    const { a, b, f } = past.at(now, G.BEHIND);
    for (const p of b.v.nades ?? []) {
      const q = a.v.nades?.find(o => o.id === p.id) ?? p;
      const x = mix(q.p[0], p.p[0], f);
      const y = mix(q.p[1], p.p[1], f);
      const z = mix(q.p[2], p.p[2], f);
      if (!field.inView(x, y + 0.1, z, 0.5)) continue;
      t.light = AIR;
      const at = r
        .reset()
        .move(x, y + 0.08, z)
        .ry(now * 5 + p.id)
        .rx(now * 7);
      waterBalloon(at, ballColor(p.by), 0.26);
    }
    const sentries = b.v.sentries ?? [];
    if (sentryLights.size > sentries.length + 12) sentryLights.clear();
    for (const p of sentries) {
      const q = a.v.sentries?.find(o => o.id === p.id) ?? p;
      const [x, y, z] = p.p;
      if (!field.inView(x, y + 0.6, z, 1.4)) continue;
      let sl = sentryLights.get(p.id);
      if (!sl) {
        sl = new Float32Array(4);
        field.light(x, y + 0.8, z, sl);
        sentryLights.set(p.id, sl);
      }
      t.light = sl;
      if (p.end && Math.sin(now * 14) > 0.3) t.light = GLOW;
      sentry(
        r.reset().move(x, y, z),
        ballColor(p.by),
        p.yaw,
        q.aim + turn(p.aim - q.aim) * f,
        mix(q.pitch, p.pitch, f),
      );
    }
    const m = ahead.me;
    if (m && !spectating && input.item === G.SENTRY && kit.sentries && snap!.phase === 'play') {
      const at = site(m, input.yaw);
      if (typeof at !== 'string') {
        t.light = GLOW;
        sentry(r.reset().move(at.x, at.y, at.z), colorOf(player(myId)), input.yaw, input.yaw, 0);
        for (const s of [-1, 1])
          r.reset()
            .move(at.x, at.y + 0.06, at.z)
            .ry(input.yaw + s * G.SENTRY_ARC)
            .box(0.06, 0.03, 5, '#ffcf3f', 0, 0, -2.9);
      }
    }
    t.light = AIR;
  }
  /** Zoomed in, with the camera at your own eye: a scope is never drawn over yourself seen from outside. */
  const eyeing = () => zoom > 0.6 && !outside();
  const scoped = () => ahead.me?.gun === G.SNIPER && input.item === G.SNIPER && eyeing();
  /** Looking through the Rifle's scope, which is wider and doesn't see in the dark. */
  const rifleScoped = () => ahead.me?.gun === G.RIFLE && input.item === G.RIFLE && eyeing();
  /** Looking through either scope, so the gun and hands are out of the way. */
  const throughScope = () => scoped() || rifleScoped();
  /** Whether it can be told who somebody is: nobody is made out through deep water. */
  const known = (d: Body) => !murky(world!, cam.x, cam.y, cam.z, d.x, d.y + (d.crouch > 0.5 ? G.EYE_LOW : G.EYE), d.z);
  let sway = 0;
  const scratch = new Float32Array(4);
  const AIR = [0, 0, 0, 1] as const;
  const DIM = [0.25, 0.2, 0.12, 0.5] as const;
  /** Of someone who can't be hit, and of a light itself. */ const GLOW = [0.5, 0.5, 0.5, 1] as const;

  /** Onto the screen, in pixels. False if it is behind. */
  function project(x: number, y: number, z: number, w: number, h: number, out: { x: number; y: number; z: number }) {
    const dx = x - cam.x;
    const dy = y - cam.y;
    const dz = z - cam.z;
    const sy = Math.sin(cam.yaw);
    const cy = Math.cos(cam.yaw);
    const sp = Math.sin(cam.pitch);
    const cp = Math.cos(cam.pitch);
    const rx = dx * cy - dz * sy;
    const f0 = -dx * sy - dz * cy;
    const f = f0 * cp + dy * sp;
    const u = dy * cp - f0 * sp;
    const lean = field.cam.rotation.z;
    const cr = Math.cos(lean);
    const sr = Math.sin(lean);
    const k = h / 2 / Math.tan((field.cam.fov * Math.PI) / 360);
    out.z = f;
    const q = k / Math.max(0.05, f);
    out.x = w / 2 + (rx * cr + u * sr) * q;
    out.y = h / 2 - (u * cr - rx * sr) * q;
    return f > 0.1;
  }
  /** When each of the other side was last in plain sight. */
  const sighted = new Map<number, number>();
  function drawMap(now: number) {
    const v = snap!;
    const p = input.prefs;
    const m = ahead.me;
    const mine = me0(v);
    const aiming = input.targeting && !!m && !spectating;
    if (spectating || !(p.map || aiming) || v.phase === 'over' || !input.active) {
      minimap.hide();
      return;
    }
    const dots: Dot[] = [];
    for (const q of v.players) {
      const d = bodies.get(q.id);
      if (q.id === myId || !d?.shown || d.out >= 0) continue;
      const mate = ally(mine, q);
      const seen = sighted.get(q.id);
      if (mate) dots.push({ x: d.x, z: d.z, yaw: d.yaw, c: colorOf(q), kind: 'mate', name: hud.name(q.id) });
      else if (isle.hides(q.id)) continue;
      else if (isle.finds(d.x, d.z)) dots.push({ x: d.x, z: d.z, yaw: d.yaw, c: colorOf(q), kind: 'foe' });
      else if (seen !== undefined && now - seen < 2.5)
        dots.push({ x: d.x, z: d.z, yaw: d.yaw, c: colorOf(q), kind: 'foe', a: Math.min(1, (2.5 - (now - seen)) / 1) });
    }
    dots.push(...isle.dots());
    if (m || soul) dots.push({ x: (m ?? soul!).x, z: (m ?? soul!).z, yaw: cam.yaw, c: colorOf(mine), kind: 'me' });
    const ring = v.ring;
    const at = aiming && strike ? strike : null;
    const aim =
      at && m
        ? {
            x: at.x,
            z: at.z,
            from: { x: m.x, z: m.z },
            reach: G.ROCKET_REACH,
            blast: G.ROCKET_BLAST,
            ok: !!strikeAim(m, at),
            ready: !m.reload && m.ammo > 0,
            say: forDevice(
              {
                keys: 'Move the mouse to aim · Click to fire · Right-click to close',
                pad: 'Right stick to aim · RT to fire · LT to close',
                touch: 'Drag to aim · Fire to launch · Map to close',
              },
              device(),
            ),
          }
        : undefined;
    minimap.draw(world!, {
      dots,
      pins: isle.pins(),
      names: isle.names,
      flood: isle.flood(),
      ring: circleOf(ring, ringLeft()),
      next: aheadOf(ring, ringLeft()),
      ...(aim ? { aim } : {}),
    });
  }
  /** What is in front of them, looked up a few times a second. */
  let near: Climbable | null = null;
  let room = false;
  let nextLook = 0;
  /**
   * What a new player is to try next, while they can and nothing else needs the space or their attention. `taken` is
   * something else to say there.
   */
  function lesson(now: number, taken: boolean): string | null {
    const m = ahead.me;
    const v = snap!;
    if (
      !m ||
      spectating ||
      taken ||
      v.phase !== 'play' ||
      !input.active ||
      input.scores ||
      boardOn ||
      hud.saying ||
      !minimap.root.hidden ||
      own.outside !== undefined ||
      isle.idle() ||
      isle.carried()
    )
      return lessons.ask(null, device(), now);
    if (now >= nextLook) {
      nextLook = now + 0.25;
      near = lessons.has('climb') ? null : climbable(world!, m, input.yaw);
      room = !lessons.has('sentry') && kit.sentries > 0 && typeof site(m, input.yaw) !== 'string';
    }
    return lessons.ask(
      {
        gun: m.gun,
        item: input.item,
        ammo: m.ammo,
        hopper: m.hopper,
        reload: m.reload,
        spare: m.spare,
        row: input.row,
        grenades: kit.grenades,
        sentries: kit.sentries,
        room,
        near,
      },
      device(),
      now,
    );
  }
  /** What is in their slots, for the bar, looked up a few times a second and whenever they do something about it. */
  let bar: Slots | null = null;
  let barNext = 0;
  function carried(now: number): Slots | null {
    const m = ahead.me;
    const row = isle.row();
    const sort = input.sorting
      ? input.locked
        ? ('point' as const)
        : ('free' as const)
      : device() === 'pad'
        ? input.scores
          ? ('pad' as const)
          : null
        : input.menu || boardOn
          ? ('free' as const)
          : null;
    if (!m || !row) return null;
    if (
      bar &&
      now < barNext &&
      bar.on === input.item &&
      bar.sort === sort &&
      bar.slots.every((s, i) => (s?.item ?? null) === row[i])
    )
      return bar;
    barNext = now + 0.07;
    const guns = P.bagOf(m);
    const things = isle.things();
    return (bar = {
      on: input.item,
      sort,
      worn: isle.worn(),
      slots: row.map(item => {
        if (item === null) return null;
        const g = guns.find(h => h.gun === item);
        const t = things.find(t => t.item === item);
        if (!g) return t ? { item, name: t.name, gold: false, full: null, left: '', spare: `×${t.n}` } : null;
        const [left, spare = ''] = tank(g.ammo, g.hopper, g.spare).split(' ');
        return {
          item,
          name: NAMES[kindOf({ gun: g.gun })],
          gold: !!g.gold,
          full: Math.min(1, g.ammo / g.hopper),
          left,
          spare,
        };
      }),
    });
  }
  function overlay(now: number, w: number, h: number) {
    const m = ahead.me;
    const mine = me0(snap!);
    const alive = !!m;
    // Follow the shot from behind. Keep the crosshair centred when facing yourself or looking past the target.
    const aim = { x: 0, y: 0 };
    if (m && !spectating && back > 0 && cam.yaw === eye.yaw) {
      const at = aimedAt(world!, eye, targets());
      if (project(at.x, at.y, at.z, w, h, v3) && v3.x >= 0 && v3.x <= w && v3.y >= 0 && v3.y <= h) {
        aim.x = v3.x - w / 2;
        aim.y = v3.y - h / 2;
      }
    }
    hud.startTags();
    const check = now - lastLabels > 0.06;
    if (check) lastLabels = now;
    input.drag = 1;
    for (const p of snap!.players) {
      const d = bodies.get(p.id);
      if (
        !d?.shown ||
        d.out >= 0 ||
        p.id === myId ||
        (p.id === chased && !fallen) ||
        (spectating && p.id === watching && watching)
      )
        continue;
      const on = project(d.x, d.y + (d.crouch > 0.5 ? 1.45 : 2.02), d.z, w, h, v3);
      const dist = v3.z;
      if (!on || v3.x < -60 || v3.x > w + 60 || v3.y < -20 || v3.y > h + 20) continue;
      const mate = spectating || ally(mine, p);
      if (!mate && isle.hides(p.id)) continue;
      // On the map for a moment after being in plain sight.
      if (
        !mate &&
        check &&
        sees(world!, cam.x, cam.y, cam.z, d.x, d.y + 1.2, d.z) &&
        !isle.veils(cam.x, cam.y, cam.z, d.x, d.y + 1.2, d.z) &&
        known(d)
      )
        sighted.set(p.id, now);
      const x = v3.x;
      const y = v3.y;
      const off = aim
        ? Math.hypot(x - w / 2 - aim.x, project(d.x, d.y + 1, d.z, w, h, v3) ? v3.y - h / 2 - aim.y : 0)
        : Infinity;
      const near = off < Math.max(h * 0.09, (h * 0.62) / Math.max(1, dist));
      if (!mate && !near) continue;
      // Looked up now and then: it is a ray to the head and one to the chest.
      if (check || !lookable.has(p.id))
        lookable.set(
          p.id,
          (sees(world!, cam.x, cam.y, cam.z, d.x, d.y + (d.crouch > 0.5 ? 1 : 1.6), d.z) ||
            sees(world!, cam.x, cam.y, cam.z, d.x, d.y + 0.9, d.z)) &&
            !isle.veils(cam.x, cam.y, cam.z, d.x, d.y + 1.2, d.z),
        );
      const clear = lookable.get(p.id)!;
      if (!mate && (!clear || !known(d))) continue;
      if (!mate && near) input.drag = 0.5;
      hud.tag(p, x, y - 4, !clear, mate);
    }
    hud.endTags();
    drawMap(now);
    const gap =
      m && P.isGun(input.item) && !isle.idle()
        ? (P.spreadOf(m) * h) / 2 / Math.tan((field.cam.fov * Math.PI) / 360)
        : 0;
    let coaster = null;
    if (m?.ride) coaster = `${COASTER} · Jump to get off`;
    else if (m && atGate(world!, m)) {
      const cars = world!.coaster!;
      const lap = cars[0].track.times.at(-1)!;
      const elapsed = (snap!.tick * TICK) % lap;
      const full = cars.every((_, i) => snap!.players.some(p => p.car === i));
      const arrival = full
        ? 'All cars full'
        : elapsed < 1 || lap - elapsed < 0.1
          ? 'Boarding'
          : `Next train in ${Math.ceil(lap - elapsed)}s`;
      coaster = m.waiting ? `${arrival} · Walk away to cancel` : `Crouch here to ride the ${COASTER}`;
    }
    const lift = alive && !!liftAt(world!, m.x, m.y, m.z);
    const here = coaster ?? isle.ask();
    hud.update({
      v: snap!,
      own,
      now,
      myId,
      spectating,
      gap,
      aim,
      gun: m?.gun ?? G.RIFLE,
      item: input.item,
      scoped: alive && throughScope(),
      wide: rifleScoped(),
      ammo: m?.ammo ?? 0,
      spare: m?.spare,
      reload: m?.reload ?? 0,
      hopper: m?.hopper ?? G.GUNS[G.RIFLE].hopper,
      refill: m?.refill ?? 1,
      alive,
      total,
      together: ctx.settings.party === TOGETHER,
      ask: here,
      lesson: lesson(now, !!here || lift),
      lift,
      status: snap!.phase === 'over' ? '' : isle.status(),
      way: isle.way(),
      idle: isle.idle(),
      carried: carried(now),
      meters: isle.meters(),
      radio: isle.radio(),
      scores: input.scores || boardOn,
      cam: !!chased,
      watch: choosing()
        ? { id: chased === myId ? 0 : chased, more: !!nextUp(chased), turns: own.gullWait ? null : isle.turns }
        : null,
      soul: !!soul,
    });
    if (spectating) {
      const flying = !watching;
      const choose = !auto && flying;
      ctx.hint(
        `${watching ? `Watching ${hud.name(watching)}` : 'Flying over the field'}. ${forDevice({
          keys: flying
            ? `WASD flies, E and Q up and down, drag to look. Left and right watch someone, Space ${choose ? 'lets it choose' : 'stays here'}. B shows the scores.`
            : 'Left and right change who you watch, Space flies over the field. B shows the scores.',
          pad: flying
            ? `The sticks fly, the triggers go up and down. Left and right watch someone, A ${choose ? 'lets it choose' : 'stays here'}. Y shows the scores.`
            : 'Left and right change who you watch, A flies over the field. Y shows the scores.',
          touch: `${flying ? 'Drag to look around. ' : ''}Tap to change who you watch, or tap the scores for the rest.`,
        })}`,
      );
    }
    input.gadget = alive || soul ? isle.gadget() : null;
    ctx.stage.classList.toggle('sd-soul', !!soul);
    show(zones.gadget, !!input.gadget);
    if (input.gadget && zones.gadget.textContent !== input.gadget) {
      zones.gadget.textContent = input.gadget;
      zones.gadget.ariaLabel = input.gadget;
    }
    zones.duck.classList.toggle('on', input.ducking);
    zones.zoom.classList.toggle('on', input.zoom);
    const act = G.isThing(input.item)
      ? (inHand()?.act ?? 'Throw')
      : input.item === G.GRENADE
        ? 'Throw'
        : input.item === G.SENTRY
          ? 'Place'
          : input.item === G.RPG
            ? 'Map'
            : 'Zoom';
    if (zones.zoom.textContent !== act) {
      zones.zoom.textContent = act;
      zones.zoom.ariaLabel = act;
    }
  }
  // On touch there is no Tab, so the scores at the top open the rest.
  hud.scores.addEventListener(
    'click',
    () => {
      boardOn = !boardOn;
    },
    { signal },
  );
  const turnTo = (d: number) => () => {
    if (snap) cycle(d);
  };
  if (spectating)
    onKey(signal, {
      ArrowRight: turnTo(1),
      KeyD() {
        if (watching) turnTo(1)();
      },
      ArrowLeft: turnTo(-1),
      KeyA() {
        if (watching) turnTo(-1)();
      },
      Space: soar,
      KeyB() {
        boardOn = !boardOn;
      },
    });
  signal.addEventListener('abort', () => field.dispose());
  if (signal.aborted) field.dispose();
  // ---- the voice call ----
  function speaker(id: number): Speaker | null {
    const p = player(id);
    if (!p) return null;
    const team = teams() ? p.team : G.SOLO;
    const d = bodies.get(id);
    if (!(p.f & K.ALIVE) || !d || !(d.shown || d.out >= 0)) return null;
    return { x: d.x, y: d.y + mix(G.EYE, G.EYE_LOW, d.crouch), z: d.z, team };
  }
  // Spectators hear everyone, as does everyone once the match is over.
  if (!spectating)
    ctx.hearing({
      ear() {
        const mine = snap && player(myId);
        return snap && mine && world && snap.phase !== 'over'
          ? { x: eye.x, y: eye.y, z: eye.z, yaw: cam.yaw, team: teams() ? mine.team : G.SOLO }
          : null;
      },
      mouth: speaker,
      walls: (a, b) => (world ? walls(world, a, b) : 0),
    });
  /**
   * The same match on a new connection. What was held for a field still being drawn is no base for the whole view to
   * come.
   */
  function rejoined() {
    ahead.restart();
    queue = [];
    // Our balls the server never said it fired are let go: the whole view brings those it did.
    for (const b of balls) {
      if (!b.b) {
        b.spent = true;
        b.seq = 0;
      }
    }
  }
  return { view, tick, frame, rejoined, loading: () => !world || settling };
}
