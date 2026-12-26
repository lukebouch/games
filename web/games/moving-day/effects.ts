import type { Rig } from '../../kit/three/rig.ts';
import { heightAt, type House } from './house.ts';
import type { View } from './rules.ts';

type Burst = { x: number; y: number; z: number; color: string; t: number; dust: boolean; panel?: number };
export class Effects {
  private bursts: Burst[] = [];
  add(v: View, h: House) {
    for (const e of v.events) {
      if (!('x' in e)) continue;
      const panel = e.e === 'break' ? e.panel : undefined;
      const p = panel === undefined ? undefined : h.panels[panel];
      const dust = e.e === 'thud' || e.e === 'fall' || e.e === 'heave';
      if (!dust && !p && e.e !== 'crack' && e.e !== 'splash') continue;
      const color = p?.kind === 'window' ? '#b2f8ff' : e.e === 'splash' ? '#4fcbff' : '#fff6d9';
      this.bursts.push({ x: e.x, y: e.y, z: p?.z0 ?? heightAt(h, e.x, e.y, v.world.truck.x), t: 0, dust, color, panel });
    }
    if (this.bursts.length > 16) this.bursts.splice(0, this.bursts.length - 16);
  }
  draw(r: Rig, h: House, dt: number, t: number, rain: boolean, exhaust: number, low: boolean) {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i], f = b.t += dt * 1.6;
      if (f >= 1) { this.bursts.splice(i, 1); continue; }
      const p = b.panel === undefined ? undefined : h.panels[b.panel];
      if (p?.kind === 'plaster') {
        const w = p.x1 - p.x0, d = p.y1 - p.y0;
        r.reset().move(p.x0 + w / 2, p.z0, p.y0 + d / 2).ry(w < d ? Math.PI / 2 : 0)
          .rx(Math.min(1, f * 2) * 1.56).up(Math.max(w, d) * .83, 1 - f, .08, b.color);
      }
      for (let j = 0; j < (low ? 4 : 10); j++) {
        const a = j * 2.4, v = f * (1 + j * .09), size = (b.dust ? .28 : .2) * (1 - f);
        const z = b.dust ? f * .5 : (1 - f) * (.45 + 4 * f);
        r.reset().move(b.x + v * Math.cos(a), b.z + z, b.y + v * Math.sin(a)).ry(j).rx(v * 6)
          .box(size, b.dust ? size : .025, size * .7, b.color);
      }
    }
    if (rain) for (let j = 0; j < (low ? 45 : 140); j++) {
      const z = 6 - (j * 2.456 + t * 8) % 6;
      r.reset().move(j * 7.247 % h.w + z * .2, z, j * 5.731 % h.h).rz(-.2).box(.028, .25, .025, '#c1efff');
    }
    if (exhaust) for (let j = 0; j < 9; j++) {
      const f = (t * 1.4 + j / 9) % 1, s = .38 * (1 - f);
      r.reset().move(exhaust - 2.7 * f, .48 + f, h.truck.y + 1.34 + .14 * Math.sin(j)).ry(j).rz(f * 3).box(s, s, s, '#fff9ee');
    }
  }
}
