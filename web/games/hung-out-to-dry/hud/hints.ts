// Which keys do what, for somebody new. One that has been used fades, and the rest stay where they are.
import { PINS } from '../rules.ts';
import type { Body } from '../physics.ts';
import type { Steer } from '../flying/steer.ts';
import { device } from '../../../kit/input/device.ts';
import { mount } from '../../../kit/ui/mount.ts';
import { h, type ComponentChild } from '../../../kit/ui/parts.ts';

/** What is shown: on what they fly, and whether each still has to be said. */
type Shown = { on: ReturnType<typeof device>; mouse: boolean } & Record<'steer' | 'boost' | 'fire' | 'roll', boolean>;
/** Seconds of steering that show they can, and of flying after which nothing more is said. */
const STEERED = 1.2;
const ENOUGH = 60;

export class Hints {
  private done = { steer: 0, boost: false, fire: false, roll: false };
  private flown = 0;
  private steer: Steer;
  private box: ReturnType<typeof mount<Shown>>;
  constructor(into: HTMLElement, signal: AbortSignal, steer: Steer) {
    this.steer = steer;
    this.box = mount<Shown>(into, signal, shown => this.lines(shown), { cls: 'hd-keys' });
    this.box.root.hidden = true;
  }
  private lines(shown: Shown) {
    const pad = shown.on === 'pad';
    const key = (name: string) => h('kbd', null, name);
    const line = (of: 'steer' | 'roll' | 'boost' | 'fire', what: string, ...caps: ComponentChild[]) =>
      h('p', { key: of, class: shown[of] ? of : `${of} off` }, caps, what);
    const cap = (of: 'boost' | 'fire', mouse: string, keys: string) => {
      if (pad) return key(this.steer.name(of, 'pad'));
      return key(shown.mouse ? mouse : keys);
    };
    const letters = (keys: string) => [...keys].map(key);
    const byKeys = shown.mouse ? key('Mouse') : letters('WASD');
    return [
      line('steer', 'Steer', pad ? key('Left stick') : byKeys),
      line('roll', 'Roll', pad ? key('LB') : letters('QE')),
      line('boost', 'Boost', cap('boost', 'Right click', 'Shift')),
      line('fire', 'Fire', cap('fire', 'Click', 'Space')),
    ];
  }
  /** Notes what they have used by now, a frame at a time. */
  flew(me: Body, own: { pins: number }, dt: number) {
    const { done } = this;
    this.flown += dt;
    if (Math.abs(me.w) > 0.3 || Math.abs(me.pitch) > 0.2) done.steer += dt;
    done.boost ||= me.fuel < 0.88;
    done.fire ||= own.pins < PINS;
    done.roll ||= me.roll > 0;
  }
  show(wanted: boolean) {
    const { done } = this;
    const left = { steer: done.steer < STEERED, boost: !done.boost, fire: !done.fire, roll: !done.roll };
    const any = left.steer || left.boost || left.fire || left.roll;
    const now = { on: device(), mouse: this.steer.prefs.mouse, ...left };
    this.box.show(wanted && this.flown < ENOUGH && any ? now : null);
  }
}
