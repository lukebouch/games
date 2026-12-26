import { ORDERS, type Order } from './protocol.ts';

type Source = 'keys' | 'touch' | 'pad';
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
    const scale = Math.max(1, d / 70);
    this.x = x / scale;
    this.y = y / scale;
    this.selected =
      d < (source === 'pad' ? 0.4 : 15) ? -1 : (Math.round(Math.atan2(x, -y) / sector) + ORDERS.length) % ORDERS.length;
  }
  close(source: Source | null, confirm = false) {
    if (!source || source !== this.source) return;
    const order = ORDERS[this.selected];
    this.source = null;
    this.selected = -1;
    if (confirm && this.enabled && order) this.send(order);
  }
}
