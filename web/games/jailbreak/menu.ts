// The inventory and the shops, which open over the game.
import { icon } from './icons.ts';
import {
  HOTBAR,
  ITEMS,
  PIECES,
  SHOPS,
  SLOTS,
  count,
  item,
  quote,
  shopDeal,
  swapDeal,
  unequipDeal,
  type ItemId,
  type Offer,
  type Slot,
} from './items.ts';
import { floorPlan, type Plan, type Position, type Selection } from './plan.ts';
import { Route, type Place } from './directions.ts';
import { point } from './pointer.ts';
import { NPCS, outside } from './level.ts';
import { device, forDevice } from '../../kit/input/device.ts';
import { nextSpot, reachable } from '../../kit/input/focus.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Button, Fragment, h } from '../../kit/ui/parts.ts';

/** What someone has to look through and trade with. */
type Carried = { money: number; inv: Slot[]; armor: number };
type Panel = Carried & { menu: 'bag' | 'shop'; shop: number; picked: number; device: string };
type MapPanel = Plan & { menu: 'map'; device: string };
type Surroundings = {
  stage: HTMLElement;
  signal: AbortSignal;
  /** The Money setting: how many times over shops pay. */
  pay: number;
  /** What you carry, once that is known. */
  carried: () => Carried | null;
  position: () => Position | undefined;
  /** It has just been opened or closed. */
  turned: () => void;
  /** It was closed by its button. */
  closed: () => void;
};

const itemName = (k: number) => ITEMS[k].name;
const what = (w: ItemId | '$', n: number) => (w === '$' ? `$${n}` : `${n} ${itemName(item(w)).toLowerCase()}`);
const picture = (k: number) => h('img', { src: icon(k), alt: '', draggable: false });
const small = (words: string) => h('p', { class: 'ld-sub' }, words);

export class Menu {
  open: 'bag' | 'shop' | 'map' | null = null;
  private town = false;
  private goal: Place | null = null;
  private picking = false;
  private route = new Route();
  /** Whose shop it is, by their place in NPCS. */
  private npc = -1;
  /** Inventory slots, or -1: chosen to be moved, being dragged, and under the mouse. */
  private picked = -1;
  private dragged = -1;
  private hovered = -1;
  /** What to ask the server for with the next controls, or 0: see `readDeal`. */
  private deal = 0;
  private at: Surroundings;
  private panel;

  constructor(at: Surroundings) {
    this.at = at;
    this.panel = mount<Panel | MapPanel>(
      at.stage,
      at.signal,
      m => {
        if (m.menu === 'map')
          return floorPlan(
            m,
            this.route,
            town => {
              this.town = town;
              this.show();
            },
            pick => this.choose(pick),
            this.closeButton(),
          );
        return m.menu === 'bag' ? this.bag(m) : this.shop(m);
      },
      {
        cls: 'ld-panel',
      },
    );
    this.panel.root.hidden = true;
    addEventListener('mouseup', () => (this.dragged = -1), { signal: at.signal });
  }

  /** What was asked for, once. */
  takeDeal() {
    const { deal } = this;
    this.deal = 0;
    return deal;
  }
  openShop(npc: number) {
    this.turn('shop', npc);
  }
  close() {
    this.turn(null);
  }
  toggleBag() {
    this.turn(this.open ? null : 'bag');
  }
  toggleMap() {
    if (this.open === 'map') return this.close();
    const here = this.at.position();
    if (!here) return;
    this.town = outside(here);
    this.turn('map');
  }
  /** Keep following a route on foot until the map owner clears it. */
  pointer() {
    if (this.open || !this.goal) return null;
    const p = this.at.position();
    if (!p) return null;
    const trip = this.route.find(p, this.goal);
    return trip && point(p, p.yaw, this.goal, trip);
  }
  private choose(pick: Selection) {
    this.picking = pick === 'choose';
    const focused = this.panel.root.contains(document.activeElement);
    if (typeof pick === 'object') {
      this.goal = pick;
      const here = this.at.position();
      if (here) this.town = outside(here);
    }
    this.show();
    this.panel.root.scrollTop = 0;
    if (!focused) return;
    const buttons = this.buttons();
    const active = this.picking
      ? buttons.find(b => b.getAttribute('aria-pressed') === 'true')
      : buttons.find(b => b.dataset.focus === 'route');
    (active ?? buttons[0])?.focus({ preventScroll: true });
  }
  private turn(open: Menu['open'], npc = -1) {
    const { root } = this.panel;
    if (!open && root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    this.picking = false;
    this.open = open;
    this.npc = npc;
    this.picked = this.dragged = this.hovered = -1;
    this.show();
    root.scrollTop = 0;
    this.at.turned();
    if (open && device() === 'pad')
      this.buttons()
        .find(b => b.dataset.focus !== 'map')
        ?.focus({ preventScroll: true });
  }
  show() {
    if (this.open === 'map') {
      const position = this.at.position();
      this.panel.show(
        position
          ? { menu: 'map', town: this.town, position, device: device(), goal: this.goal, picking: this.picking }
          : null,
      );
      return;
    }
    const carried = this.open && this.at.carried();
    this.panel.show(
      this.open && carried
        ? { menu: this.open, shop: this.npc, ...carried, picked: this.picked, device: device() }
        : null,
    );
  }

  /** Hovering over a slot and pressing 1-9 sends it to that hotbar slot. False if it isn't over one. */
  send(to: number) {
    if (this.open !== 'bag' || this.hovered < 0) return false;
    if (this.hovered !== to) this.deal = swapDeal(this.hovered, to);
    this.hovered = to;
    return true;
  }
  /** A controller goes from button to button: `step` when `way` has just been pushed. */
  steer(way: { dx: number; dy: number }, step: boolean, choose: boolean) {
    const all = this.buttons();
    const on = all.find(b => b === document.activeElement);
    const next = on && step ? nextSpot(all, on, way.dx, way.dy) : null;
    const to = on ? next : all[0];
    if (to) {
      to.focus({ preventScroll: true });
      to.scrollIntoView({ block: 'nearest' });
    }
    if (on && choose) on.click();
  }
  private buttons() {
    return reachable(this.panel.root.querySelectorAll('button'));
  }

  // ---- drawing ----
  private closeButton() {
    return h(Button, {
      cls: 'ld-close',
      keep: true,
      focus: 'close',
      act: () => {
        this.close();
        this.at.closed();
      },
      children: forDevice({ keys: 'Close (E)', pad: 'Close (B)', touch: 'Close' }),
    });
  }
  private bag(m: Panel) {
    const row = (from: number, to: number) =>
      m.inv.slice(from, to).map((s, i) => this.slot(s, from + i, from + i === m.picked));
    const how = forDevice({
      keys:
        'Drag an item where it should go, or click it and then click the slot. Hover over one and press 1–9 to ' +
        'put it on that hotbar slot.',
      pad: 'Choose an item, then the slot it should go in.',
      touch: 'Tap an item, then the slot it should go in.',
    });
    return h(
      Fragment,
      { key: 'bag' },
      h(
        'div',
        { class: 'ld-bag-title' },
        h('h3', null, 'Inventory'),
        h(Button, {
          cls: 'ld-see-map',
          focus: 'map',
          keep: true,
          act: () => this.toggleMap(),
          children: forDevice({ keys: 'Map (M)', pad: 'Map (View)', touch: 'Map' }),
        }),
      ),
      small(`${how} Money: $${m.money}`),
      small(
        forDevice({
          keys: 'Worn (hold a piece and right click to put it on)',
          pad: 'Worn (hold a piece and press LT to put it on)',
          touch: 'Worn (hold a piece and tap Wear to put it on)',
        }),
      ),
      h(
        'div',
        { class: 'ld-grid worn' },
        PIECES.map(([bit, id]) => this.piece(id, bit, !!(m.armor & bit))),
      ),
      h('div', { class: 'ld-grid' }, row(HOTBAR, SLOTS)),
      small('Hotbar'),
      h('div', { class: 'ld-grid hot' }, row(0, HOTBAR)),
      this.closeButton(),
    );
  }
  /** A piece of armor worn, or the empty place for it. Choosing it takes it off. */
  private piece(id: ItemId, bit: number, on: boolean) {
    const name = itemName(item(id));
    return h(Button, {
      key: id,
      cls: 'ld-slot',
      keep: true,
      focus: id,
      label: on ? `Take off the ${name.toLowerCase()}` : `No ${name.toLowerCase()} worn`,
      title: on ? `${name}: choose it to take it off` : 'Nothing worn here',
      act: () => {
        if (on) this.deal = unequipDeal(bit);
      },
      children: on ? picture(item(id)) : null,
    });
  }
  /** Click one then another, or drag one onto another, as hotbars usually work. */
  private slot(s: Slot, i: number, picked: boolean) {
    return h(
      'button',
      {
        key: i,
        type: 'button',
        class: picked ? 'ld-slot picked' : 'ld-slot',
        title: s ? itemName(s[0]) : undefined,
        'aria-label': s ? `${itemName(s[0])}, ${s[1]}` : 'Empty slot',
        'data-focus': `slot${i}`,
        onMouseDown: (e: MouseEvent) => {
          e.preventDefault();
          this.dragged = s ? i : -1;
        },
        onMouseUp: () => {
          if (this.dragged >= 0 && this.dragged !== i) {
            this.swap(this.dragged, i);
            this.show();
          }
          this.dragged = -1;
        },
        onClick: () => {
          if (this.picked >= 0) this.swap(this.picked, i);
          else if (s) this.picked = i;
          this.show();
        },
        onMouseEnter: () => {
          this.hovered = i;
        },
        onMouseLeave: () => {
          if (this.hovered === i) this.hovered = -1;
        },
      },
      s && picture(s[0]),
      s && s[1] > 1 && h('span', null, s[1]),
    );
  }
  private swap(a: number, b: number) {
    if (a !== b) this.deal = swapDeal(a, b);
    this.picked = -1;
  }
  private shop(m: Panel) {
    const npc = NPCS[m.shop];
    const { hello, offers } = SHOPS[npc.id];
    return h(
      Fragment,
      { key: npc.id },
      h('h3', null, npc.name),
      small(`“${hello}” You have $${m.money}.`),
      h(
        'div',
        { class: 'ld-offers' },
        offers.map((o, i) => this.offer(m, o, i)),
      ),
      this.closeButton(),
    );
  }
  private offer(m: Panel, o: Offer, i: number) {
    const [give, giveN] = o.give;
    const [get, getN] = o.get;
    const have = give === '$' ? m.money : count(m.inv, give);
    const thing = item((get === '$' ? give : get) as ItemId);
    const price = what(give, giveN);
    const words = offerWords(o, have, this.at.pay);
    return h(
      'div',
      { key: i, class: 'ld-offer' },
      picture(thing),
      h(
        'span',
        null,
        o.all
          ? [
              itemName(thing),
              h('small', null, `$${getN * this.at.pay} ${giveN === 1 ? 'each' : `per ${giveN}`} · ${have} in bag`),
            ]
          : `${itemName(thing)} for ${price}`,
      ),
      h(Button, {
        cls: have >= giveN ? 'ld-buy' : 'ld-buy no',
        keep: true,
        focus: `offer${i}`,
        act: () => {
          this.deal = shopDeal(m.shop, i);
        },
        label: `${words}, ${itemName(thing)}`,
        children: words,
      }),
    );
  }
}
/** What the button of an offer says to someone who has so many of what it asks for. */
function offerWords(o: Offer, have: number, pay: number) {
  const [give, n] = o.give;
  if (have < n) return give === '$' ? `$${n - have} short` : `Need ${n - have} more`;
  if (o.all) {
    const { spend, receive } = quote(o, have, pay);
    return `Sell ${spend} for $${receive}`;
  }
  return give === '$' ? 'Buy' : 'Trade';
}
