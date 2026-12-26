// The menu over the game, which is up whenever a match is on and nobody is playing it.
import { VIEWS } from '../behind.ts';
import { device } from '../../kit/input/device.ts';
import { mount } from '../../kit/ui/mount.ts';
import type { ComponentChild } from '../../kit/ui/parts.ts';
import type { Controls } from './controls.ts';
import type { Play } from './play.ts';
import type { LookPrefs } from './prefs.ts';

type Used = Pick<Play, 'ctx' | 'hud'> & {
  readonly input: Pick<
    Controls<number, number, LookPrefs>,
    'prefs' | 'locked' | 'unlock' | 'active' | 'stand' | 'resume'
  >;
  readonly canvas: HTMLElement;
  /** There is a match on, and a field to play it on. */
  readonly playing: boolean;
};

/** `Menu` is what the menu is drawn from. */
export abstract class Cover<Menu> {
  protected readonly menu: ReturnType<typeof mount<Menu>>;
  protected readonly play: Used;
  private was = { idle: false, playing: false };
  /** The look speed and view that they have been told. */
  private told: { sens: number; view: number };
  constructor(play: Used, cls: string, draw: (m: Menu) => ComponentChild) {
    this.play = play;
    this.menu = mount<Menu>(play.ctx.stage, play.ctx.signal, draw, { cls });
    this.menu.root.hidden = true;
    this.told = { sens: play.input.prefs.sens, view: play.input.prefs.view };
  }
  /** A match is on, and nobody is playing it. */
  protected get idle() {
    return this.play.playing && !this.play.input.active;
  }
  /** Puts the menu up or takes it down, as things are now, with whatever stands beside it. */
  abstract update(): void;

  /** Back to playing, from a click. */
  resume() {
    this.play.input.resume();
    this.play.canvas.focus({ preventScroll: true });
  }
  frame() {
    const { input, playing } = this.play;
    const { idle, was, told } = this;
    const { sens, view } = input.prefs;
    if (!idle && idle === was.idle && playing === was.playing && told.sens === sens && told.view === view) return;
    was.idle = idle;
    was.playing = playing;
    this.update();
  }
  /** The first button has the keyboard, and a controller. */
  protected focus() {
    if (device() !== 'touch') this.menu.root.querySelector<HTMLElement>('.go')!.focus({ preventScroll: true });
  }
  /** Says what they changed of how they look about, unless the menu is up. */
  protected tell(up: boolean) {
    const { hud, input } = this.play;
    const { told } = this;
    const { sens, view } = input.prefs;
    if (told.sens !== sens && !up) hud.say(`Look speed ${sens.toFixed(1)}`, performance.now() / 1000);
    if (told.view !== view && !up) hud.say(VIEWS[view], performance.now() / 1000);
    told.sens = sens;
    told.view = view;
  }
}
