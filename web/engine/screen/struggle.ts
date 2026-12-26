// What to do about a lighting that is too much for their device: offers the next one down, in the first menu or, once
// they have played, by stopping play to ask.
import { Easier, lower } from '../easier.ts';
import type { Lighting } from '../lighting.ts';
import { saving } from '../../kit/canvas/battery.ts';
import { device } from '../../kit/input/device.ts';
import { replaying } from '../../shared/client/replay.ts';
import type { Play } from './play.ts';
import { SlowDialog } from './slow-dialog.ts';

type Ways = {
  /** Where the lighting they chose is remembered. */
  kept: { set(l: Lighting): void };
  /** Goes back to playing, from a click, and puts up the menu if it isn't playing. */
  resume(): void;
  cover(): void;
};
export class Struggle {
  private readonly play: Pick<Play, 'field' | 'match' | 'input' | 'hud'>;
  private readonly ways: Ways;
  private readonly easier = new Easier();
  private readonly dialog: SlowDialog;
  private offered: Lighting | null = null;
  private begun = false;
  /** `cls` is the dialog's class. */
  constructor(play: Struggle['play'] & Pick<Play, 'ctx'>, cls: string, ways: Ways) {
    this.play = play;
    this.ways = ways;
    // Watching, there may be nobody to ask, as on a TV, so there the picture blurs to keep up.
    play.field.asks = !play.match.spectating;
    this.dialog = new SlowDialog(play.ctx.stage, cls, play.ctx.signal);
  }
  /** It is being asked about. */
  get asking() {
    return this.dialog.open;
  }
  /** What the first menu offers: once they have played, the dialog does. */
  get offer() {
    return this.offered && !this.begun ? { now: this.play.field.lighting, to: this.offered } : null;
  }
  light(l: Lighting) {
    this.play.field.lighting = l;
    this.ways.kept.set(l);
  }
  /** Takes the lighting down by one. */
  ease() {
    const to = lower(this.play.field.lighting);
    this.offered = null;
    if (!to) return;
    this.light(to);
    this.play.hud.say(`Lighting is now ${to}`, performance.now() / 1000);
  }
  keep() {
    this.easier.keep(this.play.field.lighting);
    this.offered = null;
  }
  /** They fired or were hit, so they are left alone for a while. */
  fought(now: number) {
    this.easier.fought(now);
  }
  /** Asks, once they are playing and not in a fight. */
  frame() {
    const { field, match, input } = this.play;
    const { easier, dialog } = this;
    const over = match.view.phase === 'over';
    this.begun ||= input.active;
    this.offered = over || replaying() || saving() ? null : easier.offer(field.lighting, field.slow);
    // Once it is up it stays, though frames may come quicker with nobody playing.
    if (dialog.open) {
      if (over || saving()) dialog.drop();
      return;
    }
    if (!this.offered || !input.active || !easier.calm(performance.now() / 1000)) return;
    input.openMenu();
    dialog.ask(field.lighting, this.offered, field.fps, yes => this.answered(yes));
    this.ways.cover();
  }
  private answered(yes: boolean | null) {
    if (yes) this.ease();
    else this.keep();
    this.easier.answered(performance.now() / 1000);
    // A click catches the mouse again. Closed any other way it can't be, so the menu is there.
    if (yes !== null || device() !== 'keys') this.ways.resume();
    else this.ways.cover();
  }
}
