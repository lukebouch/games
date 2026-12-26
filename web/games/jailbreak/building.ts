// The prison itself: its floors, furniture and signs, its keycard doors and its roof.
import { Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, type Object3D } from 'three';
import { block, group } from './blocks.ts';
import { furnish, placeOf, railing } from './furniture.ts';
import { BOXES, DOORS, H, RED_LINE, W, WALL } from './level.ts';
import { sign, tiles } from './signs.ts';

/** Where each room is, and its two tiles. */
const FLOORS: [x0: number, y0: number, x1: number, y1: number, a: string, b: string][] = [
  [0, 34.3, 20.3, H, '#8e959c', '#868d94'],
  [20.3, 34.3, 40.3, H, '#7a6a4f', '#73634a'],
  [40.3, 34.3, W, H, '#6c6f73', '#65686c'],
  [0, 18.3, 20.3, 34.3, '#8a96a3', '#828e9b'],
  [20.3, 18.3, 40.3, 34.3, '#b9a6c9', '#b09dc0'],
  [40.3, 18.3, W, 34.3, '#9b8f84', '#93877c'],
  [0, 0, 14.3, 18.3, '#8a96a3', '#828e9b'],
  [14.3, 0, 32.3, 18.3, '#9c9c9c', '#949494'],
  [32.3, 0, W, 18.3, '#7a3434', '#713030'],
];
const NAMES: [string, string, number, number][] = [
  ['HALL', '#5a6068', 10, 34.62],
  ['FARM', '#5b8a3a', 30, 34.62],
  ['MINE', '#5a6068', 50, 34.62],
  ['CHILL ROOM', '#6a4a8a', 30, 18.62],
  ['SMELTER', '#a85a2a', 50, 18.62],
  ['NO GUARDS', '#3f6a8a', 12, 18.62],
];

export function buildRooms(root: Object3D) {
  for (const [x0, y0, x1, y1, a, b] of FLOORS) {
    const { x, z, w, d } = placeOf({ x0, y0, x1, y1 });
    const map = tiles(a, b);
    map.repeat.set(w / 2, d / 2);
    const floor = new Mesh(new PlaneGeometry(w, d), new MeshLambertMaterial({ map }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(x, 0, z);
    floor.receiveShadow = true;
    root.add(floor);
  }
  redLine(root);
  for (const q of BOXES) furnish(root, q);
  // Room names over the doorways, seen from the hall side.
  for (const [text, color, x, z] of NAMES) {
    const s = sign(text, color);
    s.position.set(x, 2.6, z + 0.01);
    root.add(s);
  }
}
/** The line across the No Escape Zone, and the signs that warn of it. */
function redLine(root: Object3D) {
  const line = new Mesh(
    new PlaneGeometry(0.35, 17.4),
    new MeshBasicMaterial({ color: '#e0302a', polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
  );
  line.rotation.x = -Math.PI / 2;
  line.position.set(RED_LINE, 0.01, 9.3);
  root.add(line);
  const warning = sign('DO NOT CROSS', '#b23a3a', 3);
  warning.rotation.y = -Math.PI / 2;
  for (const z of [3, 15]) {
    const s = warning.clone();
    s.position.set(RED_LINE - 0.02, 2.4, z);
    root.add(s);
  }
}

const SHUT = '#e0302a';
const OPEN = '#3fd06a';
/** The colors of the three keycards and the escape key, by level, and of the signs that ask for them. */
const DOOR_COLORS = ['', '#3fa7e0', '#8ed04b', '#e2402b', '#f2c230'];
const SIGN_COLORS = ['', '#3fa7e0', '#8ed04b', '#e2402b', '#a8801a'];

/**
 * Keycard doors: bars in the card's color, a lamp that turns green for you once you have it, and what it needs written
 * by it.
 */
export class Doors {
  private bars: Group[] = [];
  private lamps: MeshBasicMaterial[] = [];

  constructor(root: Object3D) {
    for (const door of DOORS) {
      const { x, z, w, d } = placeOf(door.box);
      const { h } = door.box;
      const color = DOOR_COLORS[door.level];
      const bars = group(root);
      const rail = railing(w, d);
      for (const [dx, dz] of rail.posts(9)) block(bars, [0.09, h, 0.09], color, [x + dx, h / 2, z + dz]);
      for (const y of [0.15, h * 0.5, h - 0.08]) block(bars, rail.bar(0.12, 0.1), color, [x, y, z]);
      this.bars.push(bars);

      const label = sign(door.level === 4 ? 'ESCAPE KEY' : `KEYCARD ${door.level}`, SIGN_COLORS[door.level], 2.2);
      for (const side of [-1, 1]) {
        const s = label.clone();
        if (rail.across) {
          s.position.set(x, h + 0.45, z + side * 0.32);
          if (side < 0) s.rotation.y = Math.PI;
        } else {
          s.position.set(x + side * 0.32, h + 0.45, z);
          s.rotation.y = (side * Math.PI) / 2;
        }
        root.add(s);
      }

      const light = new MeshBasicMaterial({ color: SHUT });
      const lamp = new Mesh(new PlaneGeometry(0.4, 0.4), light);
      lamp.position.set(x, h + 0.05, z);
      lamp.rotation.x = -Math.PI / 2;
      root.add(lamp);
      this.lamps.push(light);
    }
  }
  /** They stand open for someone with keycards up to `level`. */
  open(level: number) {
    DOORS.forEach((door, i) => {
      const shut = door.level > level;
      this.bars[i].visible = shut;
      this.lamps[i].color.set(shut ? SHUT : OPEN);
    });
  }
}

/** The prison is a closed box, lit by lamps in the ceiling. Outside is open sky. */
export function roof() {
  const all = new Group();
  const ceiling = new Mesh(new PlaneGeometry(W, H), new MeshLambertMaterial({ color: '#c4c9d0', emissive: '#3a3e44' }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(W / 2, WALL, H / 2);
  const top = new Mesh(new PlaneGeometry(W, H), new MeshLambertMaterial({ color: '#5d6168' }));
  top.rotation.x = -Math.PI / 2;
  top.position.set(W / 2, WALL + 0.02, H / 2);
  all.add(ceiling, top);
  for (let x = 5; x < W; x += 10) {
    for (let z = 4; z < H; z += 8) {
      const lamp = new Mesh(new PlaneGeometry(1.6, 0.5), new MeshBasicMaterial({ color: '#fffbe8' }));
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(x, WALL - 0.01, z);
      all.add(lamp);
    }
  }
  return all;
}
