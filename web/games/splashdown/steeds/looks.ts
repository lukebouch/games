// How each of the animals people ride is held just now, as its model needs to be told.
import type { World } from '../../../engine/world.ts';
import { under } from '../fleet/solid.ts';
import { SOAKED } from '../screen/streams.ts';
import { strideOf } from '../wildlife/gaits.ts';
import type { Beast } from './beasts.ts';
import { SPEC, type Name } from './kinds.ts';
import { SIZE, type Look } from './models.ts';
import { AFLOAT, ALOFT, BALKS } from './move.ts';

/**
 * How far each lowers its head for whoever looks out over it with their own eyes, so that it isn't in the way of their
 * aim.
 */
const BOWS: Record<Name, number> = { horse: 0.29, bison: 0, ostrich: 0.42, tortoise: 0, moose: 0.24, dolphin: 0 };
/** The furthest a foot reaches up or down for the ground, in metres. */
const REACHES = 1.1;

export class Looks {
  private readonly world: () => World | null;
  /** The one it was last asked for, where that stands, and which way it faces. */
  private b!: Beast;
  private w: World | null = null;
  private sin = 0;
  private cos = 1;
  /** The same one for all of them, one after another. */
  private readonly look: Look = {
    n: 0,
    look: 0,
    act: 0,
    rest: 0,
    v: 0,
    s: 0,
    off: 0,
    t: 0,
    gait: 0,
    go: 0,
    down: 0,
    lie: 0,
    alert: 0,
    warn: 0,
    spread: 0,
    turn: 0,
    lean: 0,
    climb: 0,
    wet: 0,
    coat: [],
    paint: () => SOAKED,
    load: null,
    far: 0,
    tilt: 0,
    fur: 0,
    tucked: 0,
    ridden: false,
    flex: 0,
    floor: (x, z) => this.floor(x, z),
  };

  constructor(world: () => World | null) {
    this.world = world;
  }
  /** Each foot finds the ground for itself. */
  private floor(x: number, z: number): number {
    const { b, w, sin, cos } = this;
    const k = SIZE[b.kind];
    if (b.on & (ALOFT | AFLOAT) || !w) return 0;
    if (this.look.far > 1) return -z * Math.tan(b.pitch);
    const y = under(w, b.x + (x * cos + z * sin) * k, b.z + (z * cos - x * sin) * k, b.y + 0.12, 0.6) - b.y;
    return Math.abs(y) > REACHES ? -z * Math.tan(b.pitch) : y / k;
  }
  /**
   * How one is now. `time` is seconds since the start, and `now` those that stand still for less motion. The next that
   * is asked for is written over it.
   */
  of(b: Beast, time: number, now: number): Look {
    const { look } = this;
    const size = SIZE[b.kind];
    const horse = b.kind === 'horse';
    const balks = !!(b.on & BALKS) && !b.rider;
    this.b = b;
    this.w = this.world();
    this.sin = Math.sin(b.yaw);
    this.cos = Math.cos(b.yaw);
    look.n = b.id * 3 + 1;
    look.t = b.kind === 'dolphin' ? b.clock : now;
    look.act = horse && balks ? 4 : 0;
    look.rest = time - b.since;
    look.gait = b.gait;
    look.v = Math.abs(b.v) / size;
    look.s = b.strides * strideOf(SPEC[b.kind].hip / size, look.v, b.gait);
    look.go = b.go;
    look.off = b.aloft > 0.03 ? 1 : 0;
    look.tilt = b.pitch;
    look.down = Math.max(b.down, b.bows * BOWS[b.kind]);
    look.alert = b.alert;
    look.warn = horse ? 0 : b.warn;
    look.spread = b.spread;
    look.tucked = b.tucked;
    look.turn = b.looks;
    look.lean = b.lean;
    look.flex = b.flex;
    look.fur = b.fur;
    look.coat = b.coat;
    look.ridden = b.rider > 0;
    look.far = b.far;
    look.wet = b.wet ? 0.3 : 0;
    return look;
  }
}
