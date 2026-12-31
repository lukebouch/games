// What is on the screen while you play: your money and health, the hotbar, and what the crosshair is on.
import type { Aimed } from './crosshair.ts';
import { icon } from './icons.ts';
import { DISGUISE, HOTBAR, ITEMS, PIECES, item, type Slot } from './items.ts';
import { outside, roomAt } from './level.ts';
import type { Inmate, Own } from './rules.ts';
import { forDevice } from '../../kit/input/device.ts';
import { clamp } from '../../kit/math.ts';
import { el } from '../../kit/ui/dom.ts';
import { mount } from '../../kit/ui/mount.ts';
import { h } from '../../kit/ui/parts.ts';

/** Seconds the name of what you have just taken in hand stays up. */
const NAME_STAYS = 2.5;
const HEARTS = 10;

type Stats = {
  money: number;
  room: string;
  hearts: number;
  armor: number;
  out: boolean;
  smelt: number;
  smeltT: number;
};
const bar = (value: number) =>
  h('div', { class: 'ld-bar' }, h('div', { style: { width: `${Math.round(value * 100)}%` } }));

function stats(m: Stats) {
  const full = Math.floor(m.hearts);
  const half = m.hearts > full;
  const worn = PIECES.filter(([bit]) => bit !== DISGUISE && m.armor & bit).map(([, id]) =>
    ITEMS[item(id)].name.replace('Aggressive ', ''),
  );
  return [
    h('b', null, `$${m.money}`),
    h('span', null, m.room),
    h(
      'div',
      { class: 'ld-hearts' },
      '♥'.repeat(full),
      half && h('i', null, '♥'),
      h('em', null, '♥'.repeat(Math.max(0, HEARTS - full - +half))),
    ),
    worn.length > 0 && h('div', { class: 'ld-armor' }, `Armor: ${worn.join(', ')}`),
    m.armor & DISGUISE
      ? h('div', { class: 'ld-armor' }, 'Disguised: the police ignore you')
      : m.out && h('div', { class: 'ld-smelt' }, 'No disguise: police will chase you!'),
    m.smelt > 0 &&
      h(
        'div',
        { class: 'ld-smelt' },
        m.smeltT >= 1 ? `Furnace: ${m.smelt} waiting for room` : `Smelting: ${m.smelt} left`,
        bar(m.smeltT),
      ),
  ];
}

export class Hud {
  /** The hotbar slot in hand, 0 to 8. */
  slot = 0;
  private stats;
  private hotbar = el('div', 'ld-hotbar');
  private held = el('div', 'ld-held');
  private cross = el('div', 'ld-cross');
  private aimed;
  private slots: HTMLElement[];
  /** The item whose name was last put up, and when. */
  private named = -2;
  private namedAt = 0;

  constructor(stage: HTMLElement, signal: AbortSignal) {
    this.stats = mount<Stats>(stage, signal, stats, { cls: 'ld-hud' });
    stage.append(this.hotbar, this.held, this.cross);
    this.aimed = mount<Aimed>(stage, signal, m => [m.words, m.progress >= 0 && bar(m.progress)], { cls: 'ld-aim' });
    for (const e of [this.stats.root, this.hotbar, this.held, this.cross, this.aimed.root]) e.hidden = true;
    this.slots = Array.from({ length: HOTBAR }, (_, i) => {
      const b = el('div', 'ld-slot');
      b.setAttribute('role', 'button');
      b.ariaLabel = `Slot ${i + 1}`;
      b.addEventListener('pointerdown', () => this.pick(i), { signal });
      this.hotbar.append(b);
      return b;
    });
  }

  /** Takes a hotbar slot in hand, counting round past either end. */
  pick(i: number) {
    this.slot = (i + HOTBAR) % HOTBAR;
  }
  hide() {
    for (const e of [this.hotbar, this.held, this.cross]) e.hidden = true;
    this.stats.show(null);
    this.aimed.show(null);
  }
  /** `now` is in seconds, and `aimed` what the crosshair is on. */
  show(body: Inmate, own: Own, aimed: Aimed | null, now: number) {
    for (const e of [this.hotbar, this.held, this.cross]) e.hidden = false;
    this.stats.show({
      money: own.money,
      room: roomAt(body),
      hearts: Math.ceil(body.hp) / 2,
      armor: body.armor,
      out: outside(body),
      smelt: own.smelt,
      smeltT: own.smeltT,
    });
    this.slots.forEach((b, i) => {
      b.className = `ld-slot${i === this.slot ? ' on' : ''}`;
      fill(b, own.inv[i]);
    });
    this.nameHeld(own.inv[this.slot]?.[0] ?? -1, now);
    this.aimed.show(aimed);
    this.cross.className = aimed ? 'ld-cross on' : 'ld-cross';
  }
  /** Puts up the name of what is in hand for a while, and for as long as it is held if it can be put on. */
  private nameHeld(hand: number, now: number) {
    const wearable = PIECES.some(([, id]) => item(id) === hand);
    if (hand !== this.named) {
      this.named = hand;
      this.namedAt = now;
      const how = wearable
        ? forDevice({
            keys: ' (right click to put it on)',
            pad: ' (LT to put it on)',
            touch: ' (tap Wear to put it on)',
          })
        : '';
      this.held.textContent = hand >= 0 ? ITEMS[hand].name + how : '';
    }
    this.held.style.opacity = String(wearable ? 1 : clamp(NAME_STAYS - (now - this.namedAt), 0, 1));
  }
}
/** Shows what is in a hotbar slot, if that has changed. */
function fill(b: HTMLElement, slot: Slot) {
  const want = slot ? `${slot[0]}:${slot[1]}` : '';
  if (b.dataset.k === want) return;
  b.dataset.k = want;
  b.replaceChildren();
  if (!slot) return;
  const [thing, n] = slot;
  const img = el('img');
  img.src = icon(thing);
  b.append(img);
  if (n > 1) b.append(el('span', '', String(n)));
}

/** A line about what has just happened. */
export class Toast {
  private box = el('div', 'ld-toast');
  private until = 0;
  constructor(stage: HTMLElement) {
    stage.append(this.box);
    this.box.hidden = true;
  }
  say(words: string, { good = true, seconds = 2.6 } = {}) {
    this.box.textContent = words;
    this.box.className = good ? 'ld-toast' : 'ld-toast bad';
    this.box.hidden = false;
    this.until = performance.now() / 1000 + seconds;
  }
  /** On a phone the same notice temporarily takes the place of the controls hint. */
  get words() {
    return this.box.hidden ? '' : this.box.textContent;
  }
  tick() {
    if (!this.until || performance.now() / 1000 <= this.until) return;
    this.until = 0;
    this.box.hidden = true;
  }
}
