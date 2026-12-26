import { show } from '../ui/dom.ts';
import type { Zone } from './spec.ts';

/** The touch controls of a game's actions, by name. */
export class Zones {
  private readonly into: HTMLElement;
  private readonly zones = new Map<string, HTMLElement>();
  private readonly boxes = new Map<string, HTMLElement>();
  constructor(into: HTMLElement) {
    this.into = into;
  }

  add(name: string, zone: Zone, kind: 'stick' | 'press') {
    const e = document.createElement('div');
    e.className = zone.cls ? `kit-touch ${zone.cls}` : `kit-touch kit-${kind}`;
    e.ariaLabel = zone.label;
    // Nothing but a finger can work it, so it is kept out of the way of everything else.
    e.setAttribute('role', kind === 'press' ? 'button' : 'img');
    if (zone.text) e.append(zone.text);
    this.zones.set(name, e);
    const together = kind === 'press' && !zone.cls ? 'kit-presses' : '';
    const box = zone.in ?? together;
    (box ? this.box(box) : this.into).append(e);
    return e;
  }
  private box(cls: string) {
    let box = this.boxes.get(cls);
    if (!box) {
      box = document.createElement('div');
      box.className = `kit-touch-box ${cls}`;
      this.boxes.set(cls, box);
      this.into.append(box);
    }
    return box;
  }
  get(name: string) {
    return this.zones.get(name);
  }
  show(on: boolean) {
    for (const e of [...this.zones.values(), ...this.boxes.values()]) show(e, on);
  }
}
