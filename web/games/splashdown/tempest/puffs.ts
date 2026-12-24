// Clouds of paper: round puffs, each in one flat tone and its shade, for what a twister throws up, the cloud it hangs from, and the powder that comes down with an avalanche.
import { type Color, MeshLambertMaterial } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { hash } from '../../paintball/kit.ts';
import { lit } from '../../paintball/shading.ts';
import { CLOUD, type Foot } from './wind.ts';

const MOST = 900;
/** From the darkest of it to the lightest. */
const GREYS = ['#6f737c', '#848893', '#9a9ea8', '#b3b6be', '#cdd0d6', '#e6e8ec'], WHITES = ['#dbe4ef', '#e4ebf3', '#ecf1f7', '#f3f7fa', '#fafcfd', '#ffffff'];

export class Puffs {
  private readonly stuff = lit(new MeshLambertMaterial());
  private readonly boxes = new Boxes(MOST, this.stuff);
  get mesh() { return this.boxes.mesh; }
  constructor() { this.mesh.castShadow = this.mesh.receiveShadow = false; this.boxes.light = [0, 0, 0, 1]; }
  begin() { this.boxes.begin(); }
  end() { this.boxes.end(); }
  add(x: number, y: number, z: number, size: number, turn: number, tone: number, white = false) {
    this.boxes.rig.reset().move(x, y, z).ry(turn).ball(size * 1.2, size, size * 1.1, (white ? WHITES : GREYS)[Math.max(0, Math.min(5, Math.floor(tone * 6)))]);
  }
  /** What goes with the funnel (cone.ts), `s` seconds in, and how far the cloud it hangs from has gathered. */
  funnel(s: number, foot: Foot, gathered: number, skirt: Color, sees: (x: number, y: number, z: number, r: number) => boolean) {
    this.begin();
    const { rig } = this.boxes;
    if (gathered > 0.02) for (let i = 0; i < 130; i++) {
      const q = Math.sqrt((i + 0.5) / 130), a = i * 2.39996 + s * 0.085, r = 20 + q * 165, size = (26 + 20 * hash(i, 2, 77)) * gathered, x = foot.x + foot.lx + Math.cos(a) * r, z = foot.z + foot.lz + Math.sin(a) * r, y = CLOUD + 13 - 11 * Math.exp(-q * 5) + 13 * hash(i, 3, 77);
      if (sees(x, y, z, size)) rig.reset().move(x, y, z).ry(-a).ball(size * 1.7, size * 0.6, size * 1.1, GREYS[Math.floor(hash(i, 4, 77) * 3)]);
    }
    if (foot.force > 0.1) {
      this.boxes.shade = `#${skirt.getHexString()}`;
      for (let i = 0; i < 130; i++) { const life = s * (0.5 + 0.3 * hash(i, 5, 77)) + hash(i, 6, 77), u = life % 1, r = (4 + 14 * u * (0.6 + 0.8 * hash(i, 7, 77))) * foot.wide, a = i * 2.4 + s * 1.3; this.add(foot.x + Math.cos(a) * r, foot.y + 0.5 + u * u * 13 * (0.4 + hash(i, 8, 77)), foot.z + Math.sin(a) * r, (0.9 + 1.9 * u) * Math.min(1, (1 - u) * 4, u * 6) * foot.force, a, 1); }
      this.boxes.shade = null;
    }
    this.end();
  }
  dispose() { this.mesh.removeFromParent(); this.boxes.dispose(); }
}
