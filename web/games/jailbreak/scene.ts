// The prison as it is seen: rooms built out of blocks, the farm and the mine, lit, and looked at through your own eyes.
import {
  Color,
  DirectionalLight,
  type Group,
  HemisphereLight,
  Mesh,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Scene,
  Vector3,
  type Object3D,
} from 'three';
import { EYES } from './aim.ts';
import { block, group, release } from './blocks.ts';
import { Doors, buildRooms, roof } from './building.ts';
import { CROPS, H, ORES, TOP, W, WALL, type Box } from './level.ts';
import { crop, oreBlock } from './props.ts';
import { HIT_REACH } from './rules.ts';
import { buildTown } from './town.ts';
import { saving } from '../../kit/canvas/battery.ts';
import { Display } from '../../kit/three/display.ts';
import { Quality } from '../../kit/three/quality.ts';

/** There is no night here. */
const LIGHT = { sun: 2.4, sky: 1.9, back: '#9fd3f0' };
/** How far behind your shoulder the camera is, where there is room. */
const BEHIND = 3.4;
/** How near a wall or the ceiling the camera may come. */
const CLEAR = 0.25;

/** Where someone looks from and which way: `yaw` as `face`, `pitch` down from level. `y` is how high a jump has them. */
export type Gaze = { x: number; y: number; z: number; yaw: number; pitch: number };
const ahead = ({ yaw, pitch }: Gaze) => ({
  x: Math.sin(yaw) * Math.cos(pitch),
  y: -Math.sin(pitch),
  z: Math.cos(yaw) * Math.cos(pitch),
});
const indoors = (x: number, z: number) => x > 0 && x < W && z > 0 && z < H;

export class World {
  private display: Display;
  private quality = new Quality();
  readonly scene = new Scene();
  readonly cam = new PerspectiveCamera(70, 1, 0.05, 200);
  private sun = new DirectionalLight('#fff4dc', LIGHT.sun);
  private sky = new HemisphereLight('#ffffff', '#7c838c', LIGHT.sky);
  private ores = ORES.map(o => oreBlock(o.iron));
  private crops = CROPS.map(() => crop());
  private doors: Doors;
  private roof: Group;
  private spot = new Vector3();

  /** Throws if there is no WebGL to draw with. */
  constructor(canvas: HTMLCanvasElement) {
    const gl = (this.display = new Display({ canvas, antialias: true })).gl;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = PCFSoftShadowMap;
    const { sun } = this;
    const far = Math.max(W, H) * 0.75;
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    sun.position.set(W / 2 + 14, 40, H / 2 + 18);
    sun.target.position.set(W / 2, 0, H / 2);
    Object.assign(sun.shadow.camera, { left: -far, right: far, top: far, bottom: -far, near: 1, far: 110 });
    this.scene.background = new Color(LIGHT.back);
    this.scene.add(sun, sun.target, this.sky, this.cam);

    const root = group(this.scene);
    buildRooms(root);
    this.doors = new Doors(root);
    const put = (thing: Object3D, { x, y }: { x: number; y: number }) => {
      thing.position.set(x, 0, y);
      root.add(thing);
    };
    ORES.forEach((o, i) => put(this.ores[i].root, o));
    CROPS.forEach((c, i) => put(this.crops[i].root, c));
    buildTown(root);
    this.roof = roof();
    root.add(this.roof);
  }

  /** Doors are open for someone with keycards up to `level`. */
  setLevel(level: number) {
    this.doors.open(level);
  }
  /** How grown each crop is, 0 to 10, and which ore blocks have ore. */
  setFarm(crops: readonly number[], ores: readonly number[]) {
    crops.forEach((c, i) => this.crops[i]?.grow(c / 10));
    ores.forEach((o, i) => {
      if (this.ores[i]) this.ores[i].flecks.visible = !!o;
    });
  }

  /** Through your own eyes. */
  eyes(from: Gaze) {
    const { x, y, z } = from;
    const to = ahead(from);
    this.roof.visible = true;
    this.cam.position.set(x, y + EYES, z);
    this.cam.lookAt(x + to.x, y + EYES + to.y, z + to.z);
  }
  /** Over your right shoulder, coming in closer rather than go into a wall. */
  behind(from: Gaze, walls: readonly Box[]) {
    const { x, y, z, yaw } = from;
    const to = ahead(from);
    const shoulder = { x: x - Math.cos(yaw) * 0.75, y: y + 2, z: z + Math.sin(yaw) * 0.75 };
    const back = room(shoulder, to, walls);
    this.roof.visible = true;
    const cx = shoulder.x - to.x * back;
    const cy = shoulder.y - to.y * back;
    const cz = shoulder.z - to.z * back;
    this.cam.position.set(cx, indoors(cx, cz) ? Math.min(cy, WALL - CLEAR) : cy, cz);
    // Look at where your eyes' aim is at hitting range, so the crosshair is on what you'd hit.
    this.cam.lookAt(x + to.x * HIT_REACH, y + EYES + to.y * HIT_REACH, z + to.z * HIT_REACH);
  }
  /** Looking down on everyone, for spectators: the roof comes off for them. */
  above(x: number, z: number, following = false) {
    this.roof.visible = false;
    if (following) {
      // Leave room to see the next doorway while keeping the subject inside the frame.
      const margin = Math.min(14, 8 * this.cam.aspect);
      x = Math.max(margin, Math.min(W - margin, x));
      z = Math.max(TOP + 13, Math.min(H - 9, z));
    }
    this.cam.position.set(x, following ? 18 : 26, z + (following ? 9 : 18));
    this.cam.lookAt(x, 0, z);
  }
  /** Your own hand, in front of the camera, holding something or nothing. */
  hand() {
    const root = group(this.cam);
    const arm = group(root, [0.3, -0.32, -0.32]);
    const item = group(arm, [0, 0, -0.3]);
    block(arm, [0.13, 0.13, 0.5], '#e57f1c', [0, 0, 0.05], false);
    block(arm, [0.14, 0.14, 0.13], '#e8b58f', [0, 0, -0.26], false);
    item.rotation.x = Math.PI + 0.3; // things in hand point on down the arm; turned to point ahead and a little up
    item.scale.setScalar(0.6);
    return { root, arm, item };
  }

  /** Where a point in the world is on the screen, in CSS pixels, or null behind the camera. */
  screen(x: number, y: number, z: number) {
    const v = this.spot.set(x, y, z).project(this.cam);
    const { w, h } = this.display;
    return v.z > 1 ? null : { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
  }
  render(dt: number, width: number, height: number) {
    const { display, quality } = this;
    if (display.lost || !width || !height) return;
    quality.frame(dt, 'Auto', saving(), devicePixelRatio || 1);
    display.fit(width, height, quality.ratio, this.cam);
    display.gl.render(this.scene, this.cam);
  }
  dispose() {
    this.scene.traverse(o => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) {
        m.map?.dispose();
        m.dispose();
      }
    });
    release();
    this.sun.dispose();
    this.display.dispose();
  }
}

type Point = { x: number; y: number; z: number };
/** How far back from `shoulder` the camera can go, looking along `to`, before it is in a wall or the floor. */
function room(shoulder: Point, to: Point, walls: readonly Box[]) {
  for (let t = 0.3; t <= BEHIND; t += 0.1) {
    const x = shoulder.x - to.x * t;
    const y = shoulder.y - to.y * t;
    const z = shoulder.z - to.z * t;
    if (y < 0.3 || blocked(x, y, z, walls)) return Math.max(0.5, t - 0.2);
  }
  return BEHIND;
}
const blocked = (x: number, y: number, z: number, walls: readonly Box[]) =>
  (y > WALL - CLEAR && indoors(x, z)) ||
  walls.some(q => x > q.x0 - CLEAR && x < q.x1 + CLEAR && z > q.y0 - CLEAR && z < q.y1 + CLEAR && y < q.h + CLEAR);
