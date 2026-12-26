import type { Target } from './aim.ts';
import { GROW, HARVEST, REGROW, SMELT, add, fits, isPickaxe, mineTime } from './items.ts';
import { CROPS, FURNACES, ORES } from './level.ts';
import { heldId, type Happenings, type Seat } from './seat.ts';
import { TICK } from '../../shared/protocol.ts';

const FULL = 'Your inventory is full.';

/** Where inmates earn their money: the farm, the mine and the smelter. */
export class Yard {
  /** How grown each crop is, 0 to 1. */
  crops = CROPS.map(() => 1);
  /** Seconds until each ore block has ore again, 0 when it has. */
  ores = ORES.map(() => 0);
  private events: Happenings;
  constructor(events: Happenings) {
    this.events = events;
  }

  /** Which ore blocks have ore in them. */
  oresUp() {
    return this.ores.map(t => t === 0);
  }
  grow() {
    for (let i = 0; i < this.crops.length; i++) this.crops[i] = Math.min(1, this.crops[i] + TICK / GROW);
    for (let i = 0; i < this.ores.length; i++) this.ores[i] = Math.max(0, this.ores[i] - TICK);
  }

  harvest(s: Seat, crop: number) {
    if (this.crops[crop] < 1) return;
    const { wheat, seeds } = HARVEST;
    if (!fits(s.inv, ['wheat', wheat], ['seeds', seeds])) return this.refuse(s, FULL);
    this.crops[crop] = 0;
    add(s.inv, 'wheat', wheat);
    add(s.inv, 'seeds', seeds);
    this.events.add({ e: 'harvest', id: s.id, ...CROPS[crop], text: `+${wheat} wheat +${seeds} seeds` });
  }

  /**
   * Holding the button with a pickaxe on an ore block digs it out, slowly with wood, faster with stone. Wood can't dig
   * iron. `aimed` works out what the crosshair is on.
   */
  mine(s: Seat, aimed: () => Target | null) {
    if (!s.k.hit) s.told = false;
    const held = heldId(s);
    const target = s.k.hit && !s.dead && isPickaxe(held) ? aimed() : null;
    if (target?.kind !== 'ore' || !isPickaxe(held)) return stopMining(s);
    const ore = ORES[target.i];
    const need = mineTime(held, ore);
    if (!need) return this.refuseOnce(s, 'A wooden pickaxe can’t mine iron. You need a stone one.');
    const dug = ore.iron ? 'iron_ore' : 'coal';
    if (!fits(s.inv, [dug, 1])) {
      stopMining(s);
      return this.refuseOnce(s, FULL);
    }
    if (s.mineAt !== target.i) {
      s.mineAt = target.i;
      s.mineT = 0;
    }
    if ((s.mineT += TICK) < need) return;
    stopMining(s);
    this.ores[target.i] = REGROW;
    add(s.inv, dug, 1);
    this.events.add({ e: 'mined', id: s.id, ...ore, text: ore.iron ? '+1 iron ore' : '+1 coal' });
  }

  /** Puts all the iron ore in hand into a furnace. */
  fill(s: Seat, furnace: number) {
    const [, n] = s.inv[s.k.slot]!;
    s.inv[s.k.slot] = null;
    s.smelt += n;
    this.events.add({ e: 'smelted', id: s.id, x: FURNACES[furnace], y: 19.5, text: `Smelting ${n} iron ore…` });
  }
  smelt(s: Seat) {
    if (!s.smelt) return;
    s.smeltT = Math.min(1, s.smeltT + TICK / SMELT);
    if (s.smeltT < 1) return;
    // It waits in the furnace until there is room for it.
    if (!fits(s.inv, ['iron', 1])) {
      if (!s.full) {
        s.full = true;
        this.refuse(s, FULL);
      }
      return;
    }
    s.full = false;
    s.smeltT = 0;
    s.smelt--;
    add(s.inv, 'iron', 1);
    if (!s.smelt) this.events.add({ e: 'smelted', id: s.id, x: s.x, y: s.y, text: 'Your iron ingots are ready!' });
  }

  private refuse(s: Seat, text: string) {
    this.events.add({ e: 'deal', id: s.id, ok: false, text });
  }
  /** Says so once while they hold the button. */
  private refuseOnce(s: Seat, text: string) {
    if (s.told) return;
    s.told = true;
    this.refuse(s, text);
  }
}
function stopMining(s: Seat) {
  s.mineAt = -1;
  s.mineT = 0;
}
