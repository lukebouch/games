// How you fly it: the keys, a controller, a finger or the mouse, and what each player has set about them.
import type * as G from '../rules.ts';
import type { Control } from '../physics.ts';
import type { Context, Option } from '../../../kit/game.ts';
import { actions, aim, button, stick } from '../../../kit/input/actions.ts';
import { capture } from '../../../kit/input/capture.ts';
import { device } from '../../../kit/input/device.ts';
import { preference } from '../../../kit/input/store.ts';
import { clamp } from '../../../kit/math.ts';
import { changed as changedOn } from '../../../kit/ui/dom.ts';

/**
 * `pull` is whether S and the down arrow climb. `invert` is for everything but keys.
 * Kept before version 2, both were about pulling back to climb being usual, so they are let go and only the mouse is
 * kept.
 */
type Prefs = { invert: boolean; mouse: boolean; pull: boolean };
export const kept = preference<Prefs>('hung-out-to-dry:prefs', { invert: false, mouse: false, pull: false }, v => {
  const p = (v ?? {}) as Partial<Prefs & { version: number }>;
  const now = p.version === 2;
  return { invert: now && p.invert === true, mouse: p.mouse === true, pull: now && p.pull === true };
});
export type Steer = ReturnType<typeof steering>;
/**
 * `flying` is whether there is a plane to steer or soon will be, and `changed` is told what a player has just set with
 * a key, in words.
 */
export function steering(
  ctx: Context<G.Settings, G.Input>,
  canvas: HTMLCanvasElement,
  box: HTMLElement,
  flying: () => boolean,
  changed: (words: string) => void,
) {
  const { signal } = ctx;
  let prefs = { ...kept.get() };
  const set = (p: Partial<Prefs>) => {
    prefs = { ...prefs, ...p };
    kept.set({ ...prefs, version: 2 } as Prefs);
  };
  /** By a key, which says what it did. */
  const pull = () => {
    set({ pull: !prefs.pull });
    changed(prefs.pull ? 'S goes up, W goes down' : 'W goes up, S goes down');
  };
  const invert = () => {
    set({ invert: !prefs.invert });
    changed(prefs.invert ? 'Up and down are swapped' : 'Up and down are the usual way');
  };
  const mouse = () => {
    set({ mouse: !prefs.mouse });
    changed(prefs.mouse ? 'The mouse steers' : 'Keys steer');
    grab();
  };
  // ---- the mouse, held while it steers ----
  /** Where the crosshair is, -1 to 1 each way from the middle, where the plane flies straight. */
  const point = { x: 0, y: 0 };
  const center = () => {
    point.x = point.y = 0;
  };
  /** How far from the middle the crosshair goes, on the page. */
  const reach = () => Math.max(1, Math.min(box.clientWidth, box.clientHeight) * 0.42);
  const wanted = () => prefs.mouse && flying();
  const push = (x: number, y: number) => {
    point.x = clamp(x, -1, 1);
    point.y = clamp(y, -1, 1);
  };
  const held = capture(
    canvas,
    {
      moved: (x, y) => push(point.x + x / reach(), point.y + y / reach()),
      changed: () => {
        center();
        if (!held.locked) return;
        if (wanted()) canvas.focus({ preventScroll: true });
        else held.free();
      },
    },
    signal,
  );
  const pointing = () => wanted() && device() === 'keys' && (held.locked || held.loose);
  /** Takes the mouse if it is to steer, and otherwise lets it go. Call from a click or a key. */
  const grab = () => {
    if (!wanted()) held.free();
    else if (device() === 'keys') {
      canvas.focus({ preventScroll: true });
      held.take();
    }
  };
  // The click that takes the mouse isn't one to fire with.
  const toTake = () => wanted() && device() === 'keys' && !held.locked && !held.loose && !held.asking;
  canvas.addEventListener(
    'mousedown',
    e => {
      if (e.button === 0 && toTake()) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },
    { signal, capture: true },
  );
  canvas.addEventListener(
    'click',
    () => {
      if (toTake()) grab();
    },
    { signal },
  );
  const input = actions(
    ctx,
    {
      way: stick({ touch: { label: 'Steer' } }),
      aim: aim({ pad: 'none' }),
      boost: button({
        keys: ['ShiftLeft', 'ShiftRight'],
        pad: ['A', 'RT'],
        mouse: 2,
        touch: { label: 'Boost', text: 'Boost', in: 'hd-pads', cls: 'hd-pad hd-boost' },
      }),
      fire: button({
        keys: ['Space'],
        pad: ['X'],
        mouse: 0,
        touch: { label: 'Fire a clothespin', text: 'Fire', in: 'hd-pads', cls: 'hd-pad hd-fire' },
      }),
      roll: button({
        keys: ['KeyQ', 'KeyE'],
        pad: ['LB', 'RB', 'B'],
        touch: { label: 'Barrel roll', text: 'Roll', in: 'hd-pads', cls: 'hd-pad hd-roll' },
      }),
      invert: button({
        keys: ['KeyI'],
        pad: ['menu'],
        run: () => (device() === 'keys' && !prefs.mouse ? pull() : invert()),
      }),
      mouse: button({ keys: ['KeyT'], run: mouse }),
    },
    { surface: canvas },
  );
  // Tab is right beside Q, and a button in the bar that has the focus keeps every key, so whoever flies on takes them
  // back.
  addEventListener(
    'keydown',
    e => {
      if (
        !flying() ||
        !/^(Key[WASDQE]|Arrow.*)$/.test(e.code) ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        !(e.target instanceof Element && e.target.closest('#tools button'))
      )
        return;
      e.stopImmediatePropagation();
      e.preventDefault();
      canvas.focus({ preventScroll: true });
      canvas.dispatchEvent(new KeyboardEvent('keydown', e));
    },
    { signal, capture: true },
  );

  // In the settings dialog, under the game's name.
  if (!ctx.spectating) {
    const toggle = (
      key: keyof Prefs,
      label: string,
      hidden: () => boolean,
      name: () => string | undefined,
      title?: string,
    ): Option => ({
      kind: 'switch',
      label,
      title,
      hidden,
      get keys() {
        return name();
      },
      get: () => prefs[key],
      set(on) {
        set({ [key]: on });
        if (key === 'mouse' && !on) held.free();
      },
    });
    const swap = () => input.name('invert', 'keys');
    ctx.options([
      toggle(
        'mouse',
        'Mouse steers',
        () => device() !== 'keys',
        () => input.name('mouse', 'keys'),
        'Click the game to have it hold the mouse. Esc lets go',
      ),
      toggle(
        'pull',
        'S goes up, W goes down',
        () => device() !== 'keys',
        () => (prefs.mouse ? undefined : swap()),
      ),
      toggle('invert', 'Swap up and down on the mouse', () => device() !== 'keys' || !prefs.mouse, swap),
      toggle(
        'invert',
        'Swap up and down',
        () => device() === 'keys',
        () => undefined,
      ),
    ]);
  }

  /** The controls as they are this tick. */
  function controls(): { k: Control; /** Fire was pressed just now. */ fired: boolean } {
    const { way, aim: at, boost, fire, roll } = input.read();
    // Up goes up on everything, unless the keys are set to pull back to climb.
    let x = way.x;
    let y = way.from === 'keys' && prefs.pull ? way.y : -way.y;
    // Over the settings it is for them.
    if (held.loose && document.querySelector('dialog:modal')) center();
    else if (held.loose && at.cursor) {
      const r = canvas.getBoundingClientRect();
      push((at.cursor.x - r.left - r.width / 2) / reach(), (at.cursor.y - r.top - r.height / 2) / reach());
    }
    // Near enough the middle is straight on.
    if (pointing() && !way.x && !way.y) {
      const ease = (v: number) => (Math.sign(v) * Math.max(0, Math.abs(v) - 0.06)) / 0.94;
      x = ease(point.x);
      y = -ease(point.y);
    }
    if (prefs.invert && way.from !== 'keys') y = -y;
    return {
      fired: fire.hit,
      k: { x: clamp(x, -1, 1), y: clamp(y, -1, 1), boost: boost.on, fire: fire.on, roll: roll.on },
    };
  }
  return {
    controls,
    pointing,
    toTake,
    center,
    /** What to call a control on a controller, a keyboard or a screen. */
    name: input.name,
    /** Shows on a button under a thumb how much is left of what it does, and whether it is `spent`. */
    mark(of: 'boost' | 'fire' | 'roll', left: number, spent: boolean) {
      const e = input.zone(of);
      const now = `${left} ${spent}`;
      if (e && changedOn(e, now)) {
        e.style.setProperty('--f', String(left));
        e.classList.toggle('spent', spent);
      }
    },
    get prefs() {
      return prefs;
    },
    /** Where the crosshair is from the middle, in pixels. */
    at: () => ({ x: point.x * reach(), y: point.y * reach() }),
    /** Shows the buttons on a touch screen, and lets the mouse go once there is nothing to steer. */
    show(going: boolean) {
      input.show(going);
      if (!wanted()) held.free();
    },
  };
}
