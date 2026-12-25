// Loose things to stand about a map.
import type { Mechanism } from '../world.ts';
import { type Axis, C, type Flags, offset } from './shapes.ts';
import { Tunnels } from './tunnels.ts';

export class Props extends Tunnels {
  protected axles: Mechanism[] = [];

  tree(x: number, z: number, k = 1, y = this.floor(x, z)) {
    this.footing(0.7 * k, 2.4 * k, 0.7 * k, C.trunk, x, y, z);
    this.off(3 * k, 1.6 * k, 3 * k, C.leaf, x, y + 2 * k, z, { breeze: 0.16 });
    this.off(2.1 * k, 1.3 * k, 2.1 * k, C.leaf2, x, y + 3.5 * k, z, { breeze: 0.48 });
    this.off(k, 0.8 * k, k, C.leaf3, x, y + 4.8 * k, z, { breeze: 1, emit: 'leaves' });
  }
  crate(x: number, z: number, s = 1.4, y = this.floor(x, z)) {
    this.off(s, s, s, C.wood, x, y, z);
    for (const a of [0, s - 0.17]) this.deco(s + 0.1, 0.16, s + 0.1, C.dark, x, y + a, z);
    for (const i of [-1, 1]) {
      for (const j of [-1, 1])
        this.deco(0.16, s - 0.01, 0.16, C.dark, x + i * (s / 2 - 0.04), y, z + j * (s / 2 - 0.04));
    }
    for (const i of [-1, 1]) this.deco(0.22, 0.22, 0.08, '#515665', x, y + s - 0.25, z + i * (s / 2 + 0.03));
  }
  cover(x: number, z: number, w: number, d: number, c: string = C.blue, h = 1.3, y = this.floor(x, z)) {
    this.off(w, h, d, c, x, y, z);
    this.deco(w + 0.12, 0.14, d + 0.12, C.cream, x, y + h - 0.02, z);
  }
  bush(x: number, z: number, k = 1, y = this.floor(x, z)) {
    this.footing(1.8 * k, 1.1 * k, 1.4 * k, C.leaf, x, y, z, { breeze: 0.06 });
    this.off(1.2 * k, 0.5 * k, k, C.leaf2, x, y + 1.1 * k, z, { breeze: 0.24 });
  }
  /** Layered rock. Its flat top counts as somewhere to walk unless `off`. Returns the height of the top. */
  rock(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    cs: string[] = ['#d98c5a', '#c97a4b', '#e6a36e'],
    f: Flags = {},
    y = 0,
  ) {
    for (let i = 0, a = 0; a < h; i++, a += 2) {
      const t = Math.min(2, h - a);
      this.box(w - i * 0.5, t, d - i * 0.5, cs[i % cs.length], x, y + a, z, {
        ...f,
        ...(a + t < h ? { off: true } : {}),
      });
    }
    return y + h;
  }
  /** A pipe to run through, open at both ends. */
  pipe(x: number, z: number, l: number, ax: Axis = 'x', c: string = C.steel, y = this.floor(x, z)) {
    const t = 0.3;
    const w = 2.6;
    const h = 2.4;
    this.bar(ax, l, t, w + t, c, x, y + h, z, { off: true });
    for (const s of [-1, 1]) {
      const [sx, sz] = offset(ax, x, z, 0, (s * w) / 2);
      this.bar(ax, l, h, t, c, sx, y, sz, { off: true });
      const [ex, ez] = offset(ax, x, z, (s * l) / 2);
      this.bar(ax, 0.5, 0.52, w + 0.7, C.yellow, ex, y + h - 0.02, ez, { off: true });
    }
  }
  /** A market stall: a counter with an awning, its back posts to the north. */
  stall(x: number, z: number, c: string = C.red, y = this.floor(x, z)) {
    this.off(3, 1.1, 1.2, C.wood, x, y, z);
    for (const i of [-1, 1]) this.off(0.2, 2.6, 0.2, C.dark, x + i * 1.42, y, z - 0.6);
    this.off(3.4, 0.2, 2, c, x, y + 2.6, z);
    this.hang(x, y + 2.6, z + 0.2, 0.4);
    for (const i of [-1, 1]) this.deco(0.7, 0.22, 2.02, C.cream, x + i * 0.8, y + 2.59, z);
    // A scalloped edge follows the stripes, with a darker wooden lip on the counter.
    for (const i of [-2, -1, 0, 1, 2]) {
      const width = i === 0 ? 0.9 : Math.abs(i) === 1 ? 0.7 : 0.55;
      const u = x + (Math.abs(i) === 2 ? Math.sign(i) * 1.425 : i * 0.8);
      const cloth = i % 2 ? C.cream : c;
      this.deco(width, 0.18, 0.1, cloth, u, y + 2.43, z + 0.97);
      this.deco(width - 0.12, 0.08, 0.1, cloth, u, y + 2.35, z + 0.97);
    }
    this.deco(3.12, 0.12, 1.3, C.trunk, x, y + 0.98, z);
  }
  /** A heap of five logs. */
  logs(x: number, z: number, y = this.floor(x, z)) {
    for (const [i, j] of [
      [-1, 0],
      [0, 0],
      [1, 0],
      [-0.5, 1],
      [0.5, 1],
    ])
      this.off(5, 0.8, 0.8, j ? '#a97048' : C.trunk, x, y + j * 0.8, z + i * 0.85);
  }
  cart(x: number, z: number, y = this.floor(x, z)) {
    this.off(2, 1.4, 1.5, '#6d7280', x, y, z);
    this.off(1.6, 0.2, 1.1, '#c97a4b', x, y + 1.4, z);
    this.deco(2.1, 0.14, 1.6, C.yellow, x, y + 1.3, z);
  }
  cactus(x: number, z: number, y = this.floor(x, z)) {
    this.off(0.7, 3, 0.7, C.leaf, x, y, z);
    this.off(1.6, 0.5, 0.5, C.leaf, x + 0.5, y + 1.3, z);
    this.off(0.5, 1.2, 0.48, C.leaf2, x + 1.1, y + 1.6, z);
  }
  /** Only the decorations drawn inside this group follow its pivot. */
  moving(axle: Mechanism, draw: () => void) {
    const start = this.boxes.length;
    this.axles.push(axle);
    draw();
    for (let i = start; i < this.boxes.length; i++) {
      if (!this.boxes[i].deco) throw new Error('Moving scenery must be decoration');
      this.boxes[i].axle = axle;
    }
  }
  /** Decoration: a mill wheel against an east or west wall. y is the middle. */
  wheel(
    x: number,
    y: number,
    z: number,
    r = 2.2,
    n = 8,
    paint = { paddle: C.wood, rim: C.trunk, spoke: C.dark, hub: C.dark },
  ) {
    this.moving({ kind: 'wheel', x, y, z, yaw: 0, r }, () => {
      // Each paddle bridges two timber rims. The long edges of the rims meet at the next spoke.
      const rim = r * 0.88;
      const length = 2 * rim * Math.tan(Math.PI / n);
      for (let i = 0; i < n; i++) {
        const a = (i * Math.PI * 2) / n;
        const dy = Math.sin(a);
        const dz = Math.cos(a);
        this.deco(1, 0.15, r * 0.27, paint.paddle, x, y + dy * r - 0.075, z + dz * r, { rx: -a });
        for (const side of [-1, 1]) {
          const u = x + side * 0.45;
          this.deco(0.16, length + 0.04, 0.2, paint.rim, u, y + dy * rim - length / 2 - 0.02, z + dz * rim, { rx: -a });
          this.deco(0.13, 0.14, rim, paint.spoke, u, y + (dy * rim) / 2 - 0.07, z + (dz * rim) / 2, { rx: -a });
        }
      }
      this.deco(1.18, 0.5, 0.5, paint.hub, x, y - 0.25, z);
    });
  }
}
