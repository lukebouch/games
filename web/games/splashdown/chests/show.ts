// What the browser draws, plays and says of chests, and of what lies under water.
import { still } from '../../../kit/canvas/motion.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import { C } from '../../../engine/look.ts';
import type { World } from '../../../engine/world.ts';
import { KINDS, type Kind } from '../gear.ts';
import { Later } from '../later.ts';
import type { Show, Shown, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import type { Pin } from '../screen/minimap.ts';
import { LAMP, boxOf, drawBox, timesOf, type Box } from './box.ts';
import { isAt, isUnder, marksOf } from './hoard.ts';
import { Hops } from './hops.ts';
import { GOLD, Shine, WARM } from './shine.ts';
import { HUM, creak, fanfare, hum, locked, unlock } from './sounds.ts';

/** How far off chests are drawn at all, in metres. */
const SEEN = 110;
/** How far off one is heard humming. */
const HEARD = { plain: 11, gilded: 26 };
/** Specks off what lies under water. */
const GLINT = { n: 4, wide: 0.5, high: 2.2 };

class Chests implements Shown {
  private readonly stage: Stage;
  private readonly later = new Later();
  private readonly hops: Hops;
  private of: World | null = null;
  private boxes: Box[] = [];
  /** Where there may be something under water, or where only a climber gets to. */
  private spots: { x: number; y: number; z: number; under: boolean }[] = [];
  private shine: Shine | null = null;
  /** Seconds until more of the hum is due, and when a locked one was last tried. */
  private humming = 0;
  private rattled = -9;
  /** Whether any view has been seen. */
  private told = false;
  constructor(stage: Stage) {
    this.stage = stage;
    this.hops = new Hops(stage, this.later);
  }
  /** Once there is a world, everything in it that is ours. */
  private know() {
    const w = this.stage.world();
    if (!w || w === this.of) return !!w;
    this.of = w;
    this.hops.clear();
    this.later.clear();
    this.boxes = marksOf(w, 'chest').map(m => boxOf(this.stage, w, m));
    this.spots = marksOf(w, 'loot').map(m => ({ x: m.x, y: m.y, z: m.z, under: isUnder(w, m) }));
    this.shine ??= new Shine(this.stage.field);
    return true;
  }
  view(v: View) {
    if (!this.know()) return;
    v.chests.forEach((n, i) => {
      const c = this.boxes[i];
      if (!c) return;
      if (!n) c.open = Infinity;
      else if (c.open === Infinity) {
        // One that was open before they came has been open for ever.
        c.open = this.told ? this.later.time : -Infinity;
        if (this.told) this.opens(c);
      }
    });
    this.told = true;
    this.hops.view(v.hops, this.boxes);
  }
  private opens(c: Box) {
    const { stage: s, later } = this;
    const at = timesOf(c);
    const y = c.y + 0.6;
    if (c.gold) s.sound(unlock, c.x, y, c.z);
    later.after(at.lid, () => s.sound(creak, c.x, y, c.z, 0.9));
    later.after(at.out - 0.06, () => {
      s.sound(fanfare(c.gold), c.x, y, c.z, c.gold ? 1.3 : 1);
      if (!c.under) s.burst([c.x, y, c.z], [0, 1, 0], GOLD, c.gold ? 40 : 16, c.gold ? 1.3 : 1, false);
    });
  }
  frame(dt: number) {
    this.humming -= dt;
    this.later.frame(dt);
    if (this.humming > 0 || !this.boxes.length) return;
    this.humming = HUM / 2;
    this.hum();
  }
  /** The loudest of those still shut hums. */
  private hum() {
    const { stage: s } = this;
    const c = s.field.cam.position;
    let loud = 0;
    let near: Box | null = null;
    for (const b of this.boxes) {
      if (b.open !== Infinity) continue;
      const far = b.gold ? HEARD.gilded : HEARD.plain;
      const k = 1 - Math.hypot(b.x - c.x, (b.y - c.y) * 1.5, b.z - c.z) / far;
      if (k > loud) {
        loud = k;
        near = b;
      }
    }
    const b = near;
    if (b) s.sound(hum(b.gold), b.x, b.y + 0.5, b.z, 0.35 + 0.65 * loud, { follow: () => b });
  }
  draw(now: number, light: Light) {
    const { stage: s, hops } = this;
    if (!this.know() || (!this.boxes.length && !this.spots.length && hops.none)) return;
    const shine = this.shine!;
    const { cam, things } = s.field;
    const c = cam.position;
    const t = still() ? 0 : now;
    shine.glow.begin();
    for (const b of this.boxes) {
      const d = Math.hypot(b.x - c.x, b.y - c.y, b.z - c.z);
      if (d < SEEN && s.field.inView(b.x, b.y + 0.8, b.z, 2.6)) drawBox(s, shine, b, d, this.later.time - b.open, t);
    }
    things.light = light;
    hops.draw(t);
    things.light = LAMP;
    this.glints(shine, t);
    things.light = light;
    shine.glow.end();
  }
  /** What lies under water glints, to be seen through the murk. */
  private glints(shine: Shine, t: number) {
    const { field } = this.stage;
    const c = field.cam.position;
    this.stage.view()?.sunk.forEach((n, i) => {
      const p = this.spots[i];
      if (!n || !p?.under) return;
      const d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z);
      if (d > 60 || !field.inView(p.x, p.y + 1, p.z, 2)) return;
      shine.motes(p.x, p.y + 0.3, p.z, t + i, '#fff3b8', GLINT);
      shine.flare(p.x, p.y + 1, p.z, 1.9 + 0.35 * Math.sin(t * 2.6 + i), WARM);
    });
  }
  lies(f: (kind: Kind, x: number, y: number, z: number) => void) {
    const v = this.stage.view();
    const t = this.stage.now();
    if (!v || !this.know()) return;
    v.sunk.forEach((n, i) => {
      const p = this.spots[i];
      if (n && p) f(KINDS[n - 1], p.x, p.y + (p.under ? 0.07 + 0.07 * Math.sin(t * 1.3 + i) : 0), p.z);
    });
  }
  ask() {
    const { stage: s, of: w, later } = this;
    const m = s.me();
    if (!m || !w || m.key) return null;
    for (const c of this.boxes) {
      if (!c.gold || c.open !== Infinity || Math.abs(c.x - m.x) >= 3 || Math.abs(c.z - m.z) >= 3) continue;
      if (isAt(w, c, m, 0.35) && later.time - this.rattled > 1.6) {
        this.rattled = later.time;
        s.sound(locked, c.x, c.y + 0.4, c.z);
      }
      if (isAt(w, c, m, 1.5)) return 'Locked: find a golden key';
    }
    return null;
  }
  /** Whoever has a key sees on their map what it is for. */
  pins(): Pin[] {
    if (!this.stage.me()?.key) return [];
    return this.boxes
      .filter(c => c.gold && c.open === Infinity)
      .map(c => ({ x: c.x, z: c.z, c: C.yellow, kind: 'spot', name: 'Gilded chest' }));
  }
}
export const showChests: Show = stage => new Chests(stage);
