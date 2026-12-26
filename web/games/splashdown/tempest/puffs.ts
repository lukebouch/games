// Clouds for whoever's screen has no depths to draw a veil against, on Low: the same shapes in tumbling blocks, which
// suits the place well enough.
import { type Color, MeshLambertMaterial } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { hash } from '../../../engine/kit.ts';
import { lit } from '../../../engine/shading.ts';
import { CLOUD, leanAt, type Foot } from './wind.ts';

const MOST = 900;
/** From the darkest of it to the lightest. */
const GREYS = ['#6f737c', '#848893', '#9a9ea8', '#b3b6be', '#cdd0d6', '#e6e8ec'];
const WHITES = ['#dbe4ef', '#e4ebf3', '#ecf1f7', '#f3f7fa', '#fafcfd', '#ffffff'];

type Sees = (x: number, y: number, z: number, r: number) => boolean;
/** One of six shades of either, by how light it is, from 0 to 1. */
const shadeOf = (all: readonly string[], light: number) => all[Math.max(0, Math.min(5, Math.floor(light * 6)))];
const grey = (light: number) => shadeOf(GREYS, light);
export const white = (light: number) => shadeOf(WHITES, light);
/** Radians from each block to the next, round the middle: no two ever come to lie in a line. */
const GOLDEN = 2.39996;

export class Puffs {
  private readonly stuff = lit(new MeshLambertMaterial());
  private readonly boxes = new Boxes(MOST, this.stuff);
  get mesh() {
    return this.boxes.mesh;
  }
  constructor() {
    this.mesh.castShadow = this.mesh.receiveShadow = false;
    this.boxes.light = [0, 0, 0, 1];
  }
  begin() {
    this.boxes.begin();
  }
  end() {
    this.boxes.end();
  }
  add(x: number, y: number, z: number, size: number, turn: number, colour: string) {
    this.boxes.rig
      .reset()
      .move(x, y, z)
      .ry(turn)
      .rx(turn * 0.37)
      .box(size, size, size, colour);
  }
  /** The twister, `s` seconds in, and how far the cloud it hangs from has gathered. */
  twister(s: number, foot: Foot, gathered: number, skirt: Color, sees: Sees) {
    this.begin();
    if (foot.down > 0.01) this.funnel(s, foot, sees);
    if (gathered > 0.02) this.cloud(s, foot, gathered);
    if (foot.force > 0.1) this.skirt(s, foot, skirt);
    this.end();
  }
  private funnel(s: number, foot: Foot, sees: Sees) {
    const tall = CLOUD - foot.y;
    const tip = (1 - foot.down) * tall;
    for (let i = 0; i < 300; i++) {
      // Closer together the lower down, where it is thin.
      const u = ((i + 0.5) / 300) ** 1.6;
      const h = tip + u * (tall - tip);
      const v = (h / tall) ** 6;
      const r = foot.wide * (3 + 1.5 * Math.exp(-h * 0.22) + h * 0.05 + 28 * v);
      const a = i * GOLDEN + s * 2.3 - h * 0.035;
      const lean = leanAt(h);
      const x = foot.x + foot.lx * lean + Math.cos(a) * r * 0.75;
      const z = foot.z + foot.lz * lean + Math.sin(a) * r * 0.75;
      if (!sees(x, foot.y + h, z, r)) continue;
      const light = 0.5 + 0.35 * Math.cos(a) - v * 0.3 + 0.15 * hash(i, 1, 77);
      this.add(x, foot.y + h, z, Math.max(1.2, r * 0.8), a, grey(light));
    }
  }
  private cloud(s: number, foot: Foot, gathered: number) {
    for (let i = 0; i < 130; i++) {
      const q = Math.sqrt((i + 0.5) / 130);
      const a = i * GOLDEN + s * 0.085;
      const r = 20 + q * 165;
      const size = (26 + 20 * hash(i, 2, 77)) * gathered;
      const x = foot.x + foot.lx + Math.cos(a) * r;
      const z = foot.z + foot.lz + Math.sin(a) * r;
      const y = CLOUD + 26 - 14 * Math.exp(-q * 5) + 14 * hash(i, 3, 77);
      this.boxes.rig
        .reset()
        .move(x, y, z)
        .ry(-a)
        .box(size * 1.5, size * 0.5, size, GREYS[Math.floor(hash(i, 4, 77) * 3)]);
    }
  }
  /** What it tears up round its foot, which is all of one colour. */
  private skirt(s: number, foot: Foot, colour: Color) {
    this.boxes.shade = `#${colour.getHexString()}`;
    for (let i = 0; i < 180; i++) {
      const life = s * (0.5 + 0.3 * hash(i, 5, 77)) + hash(i, 6, 77);
      const u = life % 1;
      const r = (4 + 14 * u * (0.6 + 0.8 * hash(i, 7, 77))) * foot.wide;
      const a = i * 2.4 + s * 1.3;
      this.add(
        foot.x + Math.cos(a) * r,
        foot.y + 0.5 + u * u * 13 * (0.4 + hash(i, 8, 77)),
        foot.z + Math.sin(a) * r,
        (0.6 + 1.2 * u) * Math.min(1, (1 - u) * 4, u * 6) * foot.force,
        a,
        grey(1),
      );
    }
    this.boxes.shade = null;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.boxes.dispose();
  }
}
