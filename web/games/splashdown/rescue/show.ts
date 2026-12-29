// The browser's side of going down: how they crawl, the towel, how long a friend has left, and what there is to press.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { GLOW } from '../../../engine/screen/lights.ts';
import { ALIVE } from '../fight/messages.ts';
import { BACK } from '../screen/models.ts';
import type { Hang } from '../screen/given.ts';
import type { Pin } from '../screen/minimap.ts';
import type { Show, Shown, Spot, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { slung } from '../sea/slung.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { bar, crawling, towel } from './models.ts';
import { FLOORED, lastsFor } from './rules.ts';
import { rub } from './sounds.ts';

/** How far off a friend's bar is drawn, how far off it is its own size, in metres, and the least and most of that. */
const SEEN = 120;
const PLAIN = 14;
const SIZES = [0.3, 4] as const;
/** How high over their feet their name is, which it goes under. */
const NAME = 1.42;
/** Seconds left at which time is short. */
const SHORT = 8;
/** Seconds to a rub of the towel, and after the last drying that is told of for which it goes on. */
const RUB = 0.34;
const LINGERS = 0.3;
/** How far round their crawl a metre takes them, in radians. */
const STRIDE = 5.2;
const TIME = '#ffcf3f';
const HURRY = '#ff5a4a';
const DRY = '#7fe3ff';

/** Someone down, as last told: seconds left, how dry, 0 to 1, and until when somebody is at it. */
type Down = {
  left: number;
  dry: number;
  until: number;
  due: number;
  back: boolean;
  way: number;
  at: Spot | null;
  hang: Hang;
};

class Rescuing implements Shown {
  private readonly stage: Stage;
  private readonly downs = new Map<number, Down>();
  private time = 0;
  private step = 0;
  constructor(stage: Stage) {
    this.stage = stage;
  }

  view(v: View) {
    const { downs, time } = this;
    const seen = new Set<number>();
    for (let i = 0; i < v.floored.length; i += FLOORED) {
      const [id, left, dry] = v.floored.slice(i, i + FLOORED);
      seen.add(id);
      let d = downs.get(id);
      if (!d) {
        d = { left, dry: 0, until: -1, due: 0, back: false, way: 0, at: null, hang: crawling(0) };
        downs.set(id, d);
      }
      // Dry again only bit by bit, it grows for as long as somebody is at it.
      if (dry / 100 > d.dry) d.until = time + LINGERS;
      else if (dry / 100 < d.dry) d.until = -1;
      d.left = left;
      d.dry = dry / 100;
    }
    for (const id of downs.keys()) if (!seen.has(id)) downs.delete(id);
  }
  frame(dt: number) {
    this.time += dt;
    this.step = dt;
  }

  // ---- How they look
  private isRubbed(d: Down) {
    return this.time < d.until;
  }
  /** Afloat they swim like anyone. */
  private isAfloat(id: number) {
    const v = this.stage.view();
    if (id === this.stage.myId) return !!this.stage.me()?.swim;
    for (let i = 0; i < (v?.swimmers.length ?? 0); i += 2) if (v!.swimmers[i] === id) return true;
    return false;
  }
  hang(id: number) {
    const d = this.downs.get(id);
    return d && !this.isAfloat(id) ? d.hang : null;
  }
  /** Their gun, while both hands are on the ground. */
  back(id: number) {
    return this.downs.has(id);
  }
  wear(id: number, r: Rig) {
    if (!this.hang(id)) return;
    const pv = this.stage.view()?.players.find(p => p.id === id);
    if (!pv) return;
    r.m.set(BACK);
    slung(r, pv.f);
  }
  draw: NonNullable<Shown['draw']> = (_now, light, at) => {
    const { stage, downs } = this;
    const { field, myId } = stage;
    const v = stage.view();
    if (!v || v.phase !== 'play' || !downs.size) return;
    const mine = v.players.find(p => p.id === myId)?.team;
    for (const [id, d] of downs) {
      const pv = v.players.find(p => p.id === id);
      const p = pv && pv.f & ALIVE ? at(id) : undefined;
      if (!p) continue;
      this.crawl(d, p);
      if (this.isRubbed(d)) {
        field.things.light = light;
        this.dries(id, d, p, pv!.p?.[3] ?? 0);
      }
      if (id === myId || pv!.team !== mine) continue;
      field.things.light = GLOW;
      this.tells(d, p);
    }
  };
  private crawl(d: Down, p: Spot) {
    if (d.at) d.way += Math.min(0.5, Math.hypot(p.x - d.at.x, p.z - d.at.z)) * STRIDE;
    d.at = { x: p.x, y: p.y, z: p.z };
    d.hang = crawling(d.way);
  }
  private dries(id: number, d: Down, p: Spot, yaw: number) {
    const { stage, time } = this;
    if ((d.due -= this.step) <= 0) {
      d.due = RUB;
      d.back = !d.back;
      if (id === stage.myId) stage.tell(rub(d.back), 0, 0.6);
      else stage.sound(rub(d.back), p.x, p.y + 0.6, p.z, 0.6);
      stage.burst([p.x, p.y + 0.8, p.z], [0, 1, 0], DRY, still() ? 1 : 3, 0.5, false);
    }
    // They can't see their own back.
    if (id === stage.myId || !this.hang(id)) return;
    towel(stage.field.things.rig.reset().move(p.x, p.y, p.z).ry(yaw), still() ? 0 : time);
  }
  /** Over a friend: how long there is left, or how dry they are by now. */
  private tells(d: Down, p: Spot) {
    const { field } = this.stage;
    const { x, y, z } = field.cam.position;
    const far = Math.hypot(p.x - x, p.y - y, p.z - z);
    if (far > SEEN || !field.inView(p.x, p.y + 1.6, p.z, 1.5)) return;
    const bob = Math.sin(this.stage.now() * 3) * 0.05;
    const size = clamp(far / PLAIN, ...SIZES);
    const r = field.things.rig.reset().move(p.x, p.y + NAME - (0.16 - bob) * size, p.z);
    const [n, c] = this.isRubbed(d) ? [d.dry, DRY] : [d.left / most, d.left <= SHORT ? HURRY : TIME];
    bar(r, Math.min(1, n), c, size, field.cam.rotation.y);
  }

  // ---- What the screen says
  private get mine() {
    return this.stage.me() ? this.downs.get(this.stage.myId) : undefined;
  }
  /** The friend at your feet. */
  private get friend() {
    const id = this.stage.me()?.tends;
    const d = id ? this.downs.get(id) : undefined;
    return d && id ? { id, d } : null;
  }
  warn() {
    const { mine, friend } = this;
    if (mine) {
      if (this.isRubbed(mine)) return 'Keep still: a friend is drying you off';
      return `Crawl to a friend: ${mine.left} s left`;
    }
    if (!friend) return null;
    const name = this.stage.name(friend.id);
    if (this.isRubbed(friend.d)) return `Drying off ${name}…`;
    return `${forDevice({ keys: 'Hold E', pad: 'Hold RB', touch: 'Hold Dry off' })} to dry off ${name}`;
  }
  gadget() {
    return this.friend ? 'Dry off' : null;
  }
  idle() {
    const { mine, friend } = this;
    return !!mine || (!!friend && this.isRubbed(friend.d));
  }
  meters() {
    const { mine, friend } = this;
    const d = mine ?? friend?.d;
    if (!d) return [];
    const short = d.left <= SHORT;
    return [
      ...(mine ? [{ label: 'Time left', n: Math.min(1, d.left / most), c: TIME, low: short }] : []),
      ...(d.dry > 0 ? [{ label: 'Dried off', n: d.dry, c: DRY }] : []),
    ];
  }
  pins(): Pin[] {
    const v = this.stage.view();
    const team = v?.players.find(p => p.id === this.stage.myId)?.team;
    return [...this.downs].flatMap(([id, d]) => {
      const pv = v!.players.find(p => p.id === id);
      if (!d.at || id === this.stage.myId || pv?.team !== team) return [];
      return [{ x: d.at.x, z: d.at.z, c: HURRY, kind: 'spot' as const, name: 'Down' }];
    });
  }
}
/** The longest anyone has, in seconds. */
const most = lastsFor(1) / 60;
export const showRescue: Show = stage => new Rescuing(stage);
