// How you fly it: the keys, a controller, a finger or the mouse, and what each player has set about them.
import * as rules from '../rules.ts';
import type { Control } from '../physics.ts';
import { Mouse } from './mouse.ts';
import type { Context, Option } from '../../../kit/game.ts';
import { actions, aim, button, stick } from '../../../kit/input/actions.ts';
import { device } from '../../../kit/input/device.ts';
import { preference } from '../../../kit/input/store.ts';
import { clamp } from '../../../kit/math.ts';
import { changed } from '../../../kit/ui/dom.ts';

/**
 * `pull` is whether S and the down arrow climb. `invert` is for everything but keys.
 * Kept before version 2, both were about pulling back to climb being usual, so they are let go and only the mouse is
 * kept.
 */
type Prefs = { invert: boolean; mouse: boolean; pull: boolean; ghost: boolean };
export const kept = preference<Prefs>(
  'hung-out-to-dry:prefs',
  { invert: false, mouse: false, pull: false, ghost: true },
  v => {
    const p = (v ?? {}) as Partial<Prefs & { version: number }>;
    const now = p.version === 2;
    return {
      invert: now && p.invert === true,
      mouse: p.mouse === true,
      pull: now && p.pull === true,
      ghost: p.ghost !== false,
    };
  },
);
type Ctx = Context<rules.Settings, rules.Input>;
type Flying = {
  /** Whether there is a plane to steer or soon will be. */
  flying: () => boolean;
  /** Told what a player has just set with a key, in words. */
  changed: (words: string) => void;
  /** Told how far the mouse went while it looks round, in pixels. */
  look: (x: number, y: number) => void;
};
/** Near enough the middle the mouse is straight on. */
const STILL = 0.06;
const eased = (v: number) => (Math.sign(v) * Math.max(0, Math.abs(v) - STILL)) / (1 - STILL);
const onKeys = () => device() === 'keys';

/** Which key, button or finger does what. */
const bind = (ctx: Ctx, canvas: HTMLCanvasElement, keys: { invert: () => void; mouse: () => void }) =>
  actions(
    ctx,
    {
      way: stick({ touch: { label: 'Steer' } }),
      aim: aim({ pad: 'none' }),
      boost: button({
        keys: ['ShiftLeft', 'ShiftRight'],
        pad: ['A', 'RT'],
        touch: { label: 'Boost', text: 'Boost', in: 'hd-pads', cls: 'hd-pad hd-boost' },
      }),
      fire: button({
        keys: ['Space'],
        pad: ['X'],
        ...(ctx.settings.mode === rules.RALLY
          ? {
              touch: { label: 'Retry from the last gate', text: 'Retry', in: 'hd-pads', cls: 'hd-pad hd-fire' },
            }
          : {
              mouse: 0 as const,
              touch: { label: 'Fire a clothespin', text: 'Fire', in: 'hd-pads', cls: 'hd-pad hd-fire' },
            }),
      }),
      roll: button({
        keys: ['KeyQ', 'KeyE'],
        pad: ['LB', 'RB', 'B'],
        touch: { label: 'Barrel roll', text: 'Roll', in: 'hd-pads', cls: 'hd-pad hd-roll' },
      }),
      invert: button({ keys: ['KeyI'], pad: ['menu'], run: keys.invert }),
      mouse: button({ keys: ['KeyT'], run: keys.mouse }),
    },
    { surface: canvas },
  );
/**
 * Tab is right beside Q, and a button in the bar that has the focus keeps every key, so whoever flies on takes them
 * back.
 */
function takeKeysBack(canvas: HTMLCanvasElement, signal: AbortSignal, flying: () => boolean) {
  addEventListener(
    'keydown',
    e => {
      const steers = /^(Key[WASDQE]|Arrow.*)$/.test(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey;
      const inBar = e.target instanceof Element && e.target.closest('#tools button');
      if (!flying() || !steers || !inBar) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      canvas.focus({ preventScroll: true });
      canvas.dispatchEvent(new KeyboardEvent('keydown', e));
    },
    { signal, capture: true },
  );
}

export class Steer {
  prefs: Prefs = { ...kept.get() };
  private changed: (words: string) => void;
  private mouse: Mouse;
  private input: ReturnType<typeof bind>;
  constructor(ctx: Ctx, canvas: HTMLCanvasElement, box: HTMLElement, { flying, changed, look }: Flying) {
    this.changed = changed;
    this.mouse = new Mouse(canvas, box, ctx.signal, { flying, steering: () => this.prefs.mouse, look });
    this.input = bind(ctx, canvas, {
      invert: () => (onKeys() && !this.prefs.mouse ? this.swapKeys() : this.swapRest()),
      mouse: () => this.swapMouse(),
    });
    takeKeysBack(canvas, ctx.signal, flying);
    if (!ctx.spectating) ctx.options(this.options(ctx.settings.mode === rules.RALLY));
  }
  private set(prefs: Partial<Prefs>) {
    this.prefs = { ...this.prefs, ...prefs };
    kept.set({ ...this.prefs, version: 2 } as Prefs);
  }
  // ---- each by a key, which says what it did ----
  private swapKeys() {
    this.set({ pull: !this.prefs.pull });
    this.changed(this.prefs.pull ? 'S goes up, W goes down' : 'W goes up, S goes down');
  }
  private swapRest() {
    this.set({ invert: !this.prefs.invert });
    this.changed(this.prefs.invert ? 'Up and down are swapped' : 'Up and down are the usual way');
  }
  private swapMouse() {
    this.set({ mouse: !this.prefs.mouse });
    this.changed(this.prefs.mouse ? 'The mouse steers' : 'Keys steer');
    this.mouse.center();
    this.mouse.grab();
  }
  /** What there is in the settings dialog, under the game's name. */
  private options(racing: boolean): Option[] {
    const swap = () => this.input.name('invert', 'keys');
    return [
      this.toggle('ghost', {
        label: 'Show my best lap',
        title: 'A pale blue plane follows your fastest recorded lap. Only you see it.',
        hidden: () => !racing,
      }),
      this.toggle('mouse', {
        label: 'Mouse steers',
        title: 'The game holds the mouse while you fly. Esc lets go, and a click takes it again',
        hidden: () => !onKeys(),
        key: () => this.input.name('mouse', 'keys'),
      }),
      this.toggle('pull', {
        label: 'S goes up, W goes down',
        hidden: () => !onKeys(),
        key: () => (this.prefs.mouse ? undefined : swap()),
      }),
      this.toggle('invert', {
        label: 'Swap up and down on the mouse',
        hidden: () => !onKeys() || !this.prefs.mouse,
        key: swap,
      }),
      this.toggle('invert', { label: 'Swap up and down', hidden: onKeys }),
    ];
  }
  /** `key` is what does the same in the game, whatever that is now. */
  private toggle(
    pref: keyof Prefs,
    { key, ...option }: { label: string; title?: string; hidden: () => boolean; key?: () => string | undefined },
  ): Option {
    return {
      kind: 'switch',
      ...option,
      get keys() {
        return key?.();
      },
      get: () => this.prefs[pref],
      set: on => this.set({ [pref]: on }),
    };
  }

  /** The controls as they are this tick. `fired` is whether fire was pressed just now. */
  read(): { controls: Control; fired: boolean } {
    const { mouse, prefs } = this;
    const { way, aim, boost, fire, roll } = this.input.read();
    // Up goes up on everything, unless the keys are set to pull back to climb.
    let x = way.x;
    let y = way.from === 'keys' && prefs.pull ? way.y : -way.y;
    mouse.follow(aim.cursor);
    if (mouse.steers && !way.x && !way.y) {
      x = eased(mouse.point.x);
      y = -eased(mouse.point.y);
    }
    if (prefs.invert && way.from !== 'keys') y = -y;
    return {
      fired: fire.hit,
      controls: { x: clamp(x, -1, 1), y: clamp(y, -1, 1), boost: boost.on, fire: fire.on, roll: roll.on },
    };
  }
  /** What to call a control on a controller, a keyboard or a screen. */
  name(of: 'boost' | 'fire', on: 'pad') {
    return this.input.name(of, on);
  }
  /** Shows on a button under a thumb how much is left of what it does, and whether it is `spent`. */
  mark(of: 'boost' | 'fire' | 'roll', left: number, spent: boolean) {
    const zone = this.input.zone(of);
    if (!zone || !changed(zone, `${left} ${spent}`)) return;
    zone.style.setProperty('--f', String(left));
    zone.classList.toggle('spent', spent);
  }
  /** The mouse steers now, and where the crosshair is then, in pixels from the middle. */
  get byMouse() {
    return this.mouse.steers;
  }
  get crosshair() {
    return this.mouse.pixels;
  }
  /** The mouse looks round now. */
  get looking() {
    return this.mouse.looking;
  }
  /** Takes the mouse, if the browser lets it go without a click. */
  offer() {
    this.mouse.offer();
  }
  /** The game would hold the mouse, once it is clicked. */
  get wantsMouse() {
    return this.mouse.toTake;
  }
  /** Straight on, whatever the mouse did last. */
  center() {
    this.mouse.center();
  }
  /** Shows the buttons on a touch screen, and lets the mouse go once there is nothing to steer. */
  show(going: boolean) {
    this.input.show(going);
    this.mouse.freeUnlessWanted();
  }
}
