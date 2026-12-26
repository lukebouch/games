// The wheel of orders for the robots on your side: which one is pointed at, whatever it is pointed with.
import { ORDERS, type Order } from './protocol.ts';

type Source = 'keys' | 'touch' | 'pad';
/** Pixels from the middle at which the pointer stops, and within which nothing is chosen, as for a stick at rest. */
const RIM = 70;
const REST = 15;
const STICK_REST = 0.4;
export const sector = (2 * Math.PI) / ORDERS.length;

/** Relative mouse, drag from touch-down, or absolute stick. Returning to centre cancels. */
export class Command {
  enabled = false;
  source: Source | null = null;
  selected = -1;
  private x = 0;
  private y = 0;
  send: (order: Order) => void = () => {};
  open(source: Source) {
    if (!this.enabled || this.source) return;
    this.source = source;
    this.selected = -1;
    this.x = this.y = 0;
  }
  point(source: Source, x: number, y: number) {
    if (source !== this.source) return;
    if (source === 'keys') {
      x += this.x;
      y += this.y;
    }
    const d = Math.hypot(x, y);
    const scale = Math.max(1, d / RIM);
    this.x = x / scale;
    this.y = y / scale;
    const near = d < (source === 'pad' ? STICK_REST : REST);
    this.selected = near ? -1 : (Math.round(Math.atan2(x, -y) / sector) + ORDERS.length) % ORDERS.length;
  }
  close(source: Source | null, confirm = false) {
    if (!source || source !== this.source) return;
    const order = ORDERS[this.selected];
    this.source = null;
    this.selected = -1;
    if (confirm && this.enabled && order) this.send(order);
  }
}
