// The ways boats go: closed, over the water, looked up by how far along them.
import * as land from '../land.ts';
import { mod } from '../../../kit/math.ts';

type Spot = [x: number, z: number];
export class Way {
  private spots: Spot[];
  /** How far along each of them is. */
  private far: number[] = [0];
  readonly long: number;
  constructor(spots: Spot[]) {
    this.spots = [...spots, spots[0]];
    for (let i = 1; i < this.spots.length; i++) {
      const [ax, az] = this.spots[i - 1];
      const [bx, bz] = this.spots[i];
      this.far.push(this.far[i - 1] + Math.hypot(bx - ax, bz - az));
    }
    this.long = this.far[this.far.length - 1];
  }
  at(along: number, to: { x: number; z: number }) {
    along = mod(along, this.long);
    let a = 0;
    let b = this.far.length - 1;
    while (b - a > 1) {
      const middle = (a + b) >> 1;
      if (this.far[middle] > along) b = middle;
      else a = middle;
    }
    const f = (along - this.far[a]) / (this.far[b] - this.far[a]);
    to.x = this.spots[a][0] + (this.spots[b][0] - this.spots[a][0]) * f;
    to.z = this.spots[a][1] + (this.spots[b][1] - this.spots[a][1]) * f;
  }
}
/** Out of the middle of the fjord. */
const SIDE = 15;
/** Where the washing at sea is tied, on poles that stand on rafts. */
const rafts = () =>
  land.strung().flatMap(({ a, b, foot }) => [a, b].filter((_, i) => foot[i] <= 0).map(([x, , z]): Spot => [x, z]));
/** Up one side of the fjord and down the other, turning in the open and at its head. */
export function fjordWay() {
  const all = rafts();
  // Wide of the rafts, or boats would go through them.
  const lane = (z: number, side: number): Spot => {
    let x = land.fjord(z) + side * SIDE;
    for (const [raftX, raftZ] of all) {
      const clear = land.fjord(raftZ) + side * SIDE - raftX;
      x += Math.sign(clear) * Math.max(0, 9 - Math.abs(clear)) * Math.exp(-(((z - raftZ) / 14) ** 2));
    }
    return [x, z];
  };
  /** Half a circle, toward -z or +z. */
  const round = (z: number, side: number) => {
    for (let a = 0.2; a < 3.1; a += 0.2)
      spots.push([land.fjord(z) + side * SIDE * Math.cos(a), z - side * SIDE * Math.sin(a)]);
  };
  const spots: Spot[] = [];
  for (let z = 490; z >= -120; z -= 8) spots.push(lane(z, 1));
  round(-124, 1);
  for (let z = -120; z <= 490; z += 8) spots.push(lane(z, -1));
  round(494, -1);
  return new Way(spots);
}
/** All the way round the island. */
export const roundWay = () =>
  new Way(
    Array.from({ length: 90 }, (_, i): Spot => {
      const a = (i / 90) * Math.PI * 2;
      return [Math.sin(a) * 650, Math.cos(a) * 545];
    }),
  );
