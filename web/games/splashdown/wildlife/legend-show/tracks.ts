// What a legend leaves about: footprints, scorched ground, and a snowman here and there. The first of them are there
// before anybody finds it, along the way it came.
import { print, snowman } from '../giants.ts';
import * as H from '../howls.ts';
import { floorAt, type Land } from '../land.ts';
import { BIRD, GOLDEN, HARE, MOSSY, YETI, type Scene } from './scene.ts';

/** Footprints kept, how far apart each leaves them, and how far off they are drawn. */
const PRINTS = 110;
const STRIDE = [1.5, 1.6, 1.5, 2.1, 9, 0.9];
const PRINTED = 62;
const SNOWMEN = 6;
type Print = { x: number; y: number; z: number; yaw: number; n: number; light: Float32Array };

export class Tracks {
  private readonly c: Scene;
  private prints: Print[] = [];
  private men: Print[] = [];
  /** Where it last put its foot down. */
  private last: { x: number; z: number; n: number } | null = null;

  constructor(c: Scene) {
    this.c = c;
  }
  clear() {
    this.prints = [];
    this.men = [];
    this.last = null;
  }
  private get gap(): number {
    return STRIDE[this.c.kind] * this.c.k.big;
  }
  /** One more footprint, or whatever it leaves instead. */
  add(x: number, z: number, yaw: number, n: number) {
    const { land, field } = this.c;
    if (!land || this.c.depth(x, z) > 0.05) return;
    const y = floorAt(land, x, z);
    const p: Print = { x, y, z, yaw, n, light: new Float32Array(4) };
    field.light(x, y + 0.3, z, p.light);
    this.prints.push(p);
    if (this.prints.length > PRINTS) this.prints.shift();
  }

  /** What it left on its way here, before anybody came. */
  lay(land: Land) {
    const {
      kind,
      told: { trail },
    } = this.c;
    const { gap } = this;
    let n = 0;
    let owed = 0;
    for (let i = 0; i + 3 < trail.length; i += 2) {
      const x = trail[i] / 10;
      const z = trail[i + 1] / 10;
      const dx = trail[i + 2] / 10 - x;
      const dz = trail[i + 3] / 10 - z;
      const l = Math.hypot(dx, dz) || 1;
      for (; owed < l; owed += gap) {
        // Feathers come down to either side of where it flew.
        const aside = kind === BIRD ? Math.sin(n * 2.7) * 3 : 0;
        this.add(x + (dx / l) * owed + aside, z + (dz / l) * owed, Math.atan2(-dx, -dz), n++);
      }
      owed -= l;
    }
    if (kind === YETI && trail.length) this.build(land);
  }
  /** Snowmen it has made, here and there along the way. */
  private build(land: Land) {
    const { prints, men, c } = this;
    for (let i = 0; i < SNOWMEN; i++) {
      const p = prints[Math.floor(((i + 0.6) / SNOWMEN) * prints.length)];
      if (!p) continue;
      const side = i & 1 ? 1 : -1;
      const x = p.x + Math.cos(p.yaw) * side * 2.2;
      const z = p.z - Math.sin(p.yaw) * side * 2.2;
      const y = floorAt(land, x, z);
      if (Math.abs(y - p.y) >= 1 || c.depth(x, z)) continue;
      const m: Print = { x, y, z, yaw: p.yaw, n: i, light: new Float32Array(4) };
      c.field.light(x, y + 1, z, m.light);
      men.push(m);
    }
  }

  /** It leaves another as it goes, and is heard to. */
  tread() {
    const { at, d, kind, told, s } = this.c;
    if (at.v <= 0.3 || kind === MOSSY || kind === BIRD) return;
    const { last } = this;
    if (last && Math.hypot(at.x - last.x, at.z - last.z) < this.gap) return;
    const n = (last?.n ?? 0) + 1;
    this.last = { x: at.x, z: at.z, n };
    if (kind !== YETI || told.hurt < 100) this.add(at.x, at.z, d.yaw, n);
    if (kind !== HARE) s.sound(H.tread, at.x, at.y, at.z, 0.9);
  }
  /** Whoever walks into a snowman knocks it down. */
  topple() {
    if (!this.men.length) return;
    const { c } = this;
    const me = c.field.cam.position;
    this.men = this.men.filter(m => {
      if (Math.hypot(m.x - me.x, m.z - me.z) > 0.9 || Math.abs(m.y + 1.6 - me.y) > 1.5) return true;
      c.burst(m.x, m.y + 0.9, m.z, '#ffffff', 40, 1.8);
      c.s.sound(H.slam, m.x, m.y, m.z, 0.5);
      return false;
    });
  }

  draw(zoom: number) {
    const { c } = this;
    const { r, boxes, field, kind } = c;
    const { big } = c.k;
    for (const p of this.prints) {
      if (!c.near(p.x, p.z, PRINTED, zoom) || !field.inView(p.x, p.y, p.z, 1)) continue;
      boxes.light = kind === HARE ? GOLDEN : p.light;
      print(r.reset().move(p.x, p.y, p.z).ry(p.yaw).scale(big), kind, p.n);
    }
    for (const m of this.men) {
      if (!c.near(m.x, m.z, 150, zoom) || !field.inView(m.x, m.y + 1, m.z, 1.4)) continue;
      boxes.light = m.light;
      snowman(r.reset().move(m.x, m.y, m.z), m.n);
    }
  }
}
