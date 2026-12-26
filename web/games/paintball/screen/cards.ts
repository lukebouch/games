// The cards that a gun is chosen from: when there is a choice, and when they come up by themselves.
import { replaying } from '../../../shared/client/replay.ts';
import { device } from '../../../kit/input/device.ts';
import { keepStage, opensItself, splatted, stageNow, type Stage } from '../first-gun.ts';
import type { Own, View } from '../protocol.ts';
import type { Gun, Item } from '../rules.ts';
import type { Play } from './play.ts';

export class Cards {
  private readonly play: Play;
  /** Whether they are new, and so the cards wait for their first splat out. */
  private stage = stageNow();
  /**
   * Whether there was a choice last time, so the cards come up when one opens while out. Walking into their own base
   * only says E puts them up, so as not to stop them.
   */
  private could = false;
  /** They came up by themselves in a countdown. */
  private prompted = false;
  constructor(play: Play) {
    this.play = play;
  }
  get fresh() {
    return this.stage === 'new';
  }
  /** Whether there is a gun to choose. */
  get pickable() {
    const { latest, own, spectating } = this.play.match;
    if (spectating || !latest || latest.phase === 'over' || latest.phase === 'switch') return false;
    return !!own.pick || own.back !== undefined;
  }
  /**
   * They are on the screen: on a controller or touch whenever there is a choice, but for someone new only once asked
   * for.
   */
  get up() {
    const { input } = this.play;
    if (!this.pickable || input.menu) return false;
    return input.picking || (device() !== 'keys' && (!this.fresh || input.asked));
  }
  /** Taking a gun from the cards catches the mouse again, to aim with it. */
  choose(g: Gun) {
    const { input, cover } = this.play;
    if (!this.pickable) return;
    input.pick(g);
    input.asked = false;
    if (input.picking) input.resume();
    cover.update();
  }
  /** Something in the bar was tapped. */
  use(i: Item) {
    const { input, exploring } = this.play;
    if (this.fresh && this.pickable && i === input.item && i === input.gun) input.openPick();
    else input.pick(exploring && i === input.item ? input.gun : i);
  }
  /** The menu is up, which has the same cards. */
  shown() {
    if (this.stage === 'due' && this.pickable) this.reach('known');
  }
  private reach(s: Stage) {
    if (this.stage === s || replaying()) return;
    this.stage = s;
    keepStage(s);
  }
  view(v: View, o: Own) {
    const { input, match } = this.play;
    input.choosing = this.pickable;
    if (this.fresh && !match.spectating && splatted(o)) this.reach('due');
    const now = { could: this.could, alive: !!o.me, ready: v.phase === 'ready' };
    if (!input.choosing) this.takeDown();
    else if (input.active && opensItself(this.stage, now)) {
      this.prompted = !!o.me;
      input.openPick();
      this.reach('known');
    }
    if (!input.picking) this.prompted = false;
    this.could = input.choosing;
  }
  private takeDown() {
    const { input } = this.play;
    input.asked = false;
    // The countdown ran out on cards nobody asked for, so give the mouse back. If the browser won't, the menu is up as
    // ever.
    if (this.prompted && input.picking && document.hasFocus()) input.resume();
    else input.closePick();
  }
}
