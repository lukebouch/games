// The museum as it is seen, with three.js: built once from the floor plan, lit by the guard's flashlight, and looked at through a camera.
// Fetched with floor.ts once the game is open. Nothing else may import it.
import {
  Color, HemisphereLight, DoubleSide, Fog, Mesh, MeshBasicMaterial, MeshLambertMaterial, PCFSoftShadowMap, PerspectiveCamera,
  PointLight, RingGeometry, Scene, SpotLight, Vector3, WebGLRenderer, type Material,
} from 'three';
import type { Museum } from './map.ts';
import { PLINTH, S, WALL } from './space.ts';
import { shadeOf } from './models.ts';
import { RANGE, GLOW } from './rules.ts';
import { hash } from '../../shared/client/draw.ts';
import { Boxes } from '../../kit/three/boxes.ts';
import { Build } from '../../kit/three/build.ts';
import { Quality } from '../../kit/three/quality.ts';
import { still } from '../../kit/canvas/motion.ts';
import { saving } from '../../kit/canvas/battery.ts';

const FLOORS = ['#8a5a46', '#4f6a78', '#6d5b86', '#7a6a42', '#4f7460', '#865368', '#5d6286'];
const PLASTER = '#b3a2bd', DADO = '#5c4668', GOLD = '#d8b45f', CEILING = '#1d1830', NIGHT = new Color('#05060f');
/** Bars of the cell, which rattle, are drawn every frame. */
export type Cell = { x0: number; z0: number; x1: number; z1: number };
/** How a gallery's ceiling light or alarm is placed. */
type Room = { x: number; z: number; reach: number };

export class Hall {
  readonly cam = new PerspectiveCamera(70, 16 / 9, 0.05, 200);
  /** Everyone, and everything that moves. Fill it every frame. */
  readonly things: Boxes;
  /** What glows of itself, such as the lens of the flashlight. */
  readonly glows: Boxes;
  private gl: WebGLRenderer;
  private scene = new Scene();
  private sky = new HemisphereLight('#b4bcff', '#4a3c5c', 0);
  private beam = new SpotLight('#ffe7b0', 0, RANGE * S + 1, 0.4, 0.35, 1);
  private glow = new PointLight('#ffd98a', 0, GLOW * S * 1.6, 1);
  private ceiling = new PointLight('#fff2d0', 0, 20, 0.7);
  private siren = new PointLight('#ff3020', 0, 20, 1);
  private built: (Mesh | null)[] = [];
  private rings: Mesh[] = [];
  private rooms: Room[] = [];
  private quality = new Quality();
  private ratio = 0; private w = 0; private h = 0;
  private v = new Vector3();
  cell: Cell | null = null;
  lost = false;

  /** Throws if there is no WebGL to draw with. */
  constructor(canvas: HTMLCanvasElement) {
    this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance' });
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = PCFSoftShadowMap;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; });
    this.scene.background = NIGHT;
    this.scene.fog = new Fog(NIGHT, 12, 60);
    const b = this.beam;
    b.castShadow = true; b.shadow.mapSize.set(1024, 1024); b.shadow.bias = -0.0006; b.shadow.normalBias = 0.02; b.shadow.camera.near = 0.2;
    this.scene.add(this.sky, b, b.target, this.glow, this.ceiling, this.siren);
    this.things = new Boxes(2400, new MeshLambertMaterial()); this.things.mesh.castShadow = true; this.things.mesh.receiveShadow = true;
    this.glows = new Boxes(200, new MeshBasicMaterial({ fog: false }));
    this.scene.add(this.things.mesh, this.glows.mesh);
    this.cam.rotation.order = 'YXZ';
  }

  /** Builds a museum, in place of the last. */
  setMuseum(m: Museum) {
    this.clear();
    const room = new Build(), shine = new Build(), glass = new Build(), r = room.rig;
    const tile = (x: number, y: number) => m.at(x, y);
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      const t = tile(x, y), cx = (x + 0.5) * S, cz = (y + 0.5) * S;
      if (t === '#') {
        r.reset().move(cx, 0, cz).up(S, WALL, S, PLASTER);
        // Each side that faces a room has a dado, a gold rail, a cornice, and now and then a painting.
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= m.W || ny >= m.H || m.wall(nx, ny)) continue;
          r.reset().move(cx + dx * S / 2, 0, cz + dy * S / 2).ry(Math.atan2(dx, dy));
          r.up(S, 1, 0.06, DADO).up(S, 0.06, 0.1, GOLD, 0, 1, 0).up(S, 0.12, 0.12, GOLD, 0, WALL - 0.12, 0);
          if (hash(x * 31 + y * 7 + dx * 3 + dy * 5) > 0.55) {
            const art = shadeOf(FLOORS[(x + y + dx + 7) % 7], -0.25);
            r.up(1.1, 0.9, 0.06, GOLD, 0, 1.5, 0.02).up(0.9, 0.7, 0.08, art, 0, 1.6, 0.02).up(0.3, 0.3, 0.09, '#9a96a6', 0, 1.78, 0.02);
          }
        }
        continue;
      }
      // Parquet, in each gallery's colour: four planks to a square, laid each way in turn.
      const g = m.galleryAt({ x: x + 0.5, y: y + 0.5 }), base = t === 'J' ? '#4a4656' : t === 'X' ? '#1f3b33' : FLOORS[g < 0 ? 6 : g % FLOORS.length];
      for (let i = 0; i < 4; i++) {
        const u = i % 2, v = i >> 1, c = t === 'J' || t === 'X' ? base : shadeOf(base, ((x * 2 + u + y * 2 + v) % 2 ? 0.05 : -0.08) - hash((y * m.W + x) * 4 + i) * 0.06);
        r.reset().move((x + 0.25 + u * 0.5) * S, -0.1, (y + 0.25 + v * 0.5) * S).up(S / 2, 0.1, S / 2, c);
      }
      if (t === 'P') {
        r.reset().move(cx, 0, cz).up(1.2, 0.1, 1.2, '#8f8683').up(1.05, PLINTH - 0.18, 1.05, '#a79d99', 0, 0.1, 0).up(1.2, 0.08, 1.2, '#d3cac2', 0, PLINTH - 0.08, 0);
        for (const a of [0, 1, 2, 3]) r.push().ry(a * Math.PI / 2).up(0.26, 0.1, 0.02, GOLD, 0, 0.3, -0.535).pop();
      } else if (t === 'C') {
        r.reset().move(cx, 0, cz).up(1.3, 0.85, 1.3, '#5c2740').up(1.34, 0.06, 1.34, GOLD, 0, 0.06, 0).up(1.34, 0.06, 1.34, GOLD, 0, 0.82, 0);
        glass.rig.reset().move(cx, 0.88, cz).up(1.2, 0.62, 1.2, '#cfe7f5');
        // A gold frame round the top of the glass.
        for (const a of [0, 1, 2, 3]) r.push().ry(a * Math.PI / 2).up(1.24, 0.04, 0.04, GOLD, 0, 1.5, -0.6).pop();
      }
    }
    // Exits: a green-lit doorway in the outer wall, with a sign over it.
    for (const e of m.exits) {
      const x = Math.floor(e.x), y = Math.floor(e.y), out = x === 0 ? [-1, 0] : x === m.W - 1 ? [1, 0] : y === 0 ? [0, -1] : [0, 1];
      r.reset().move(e.x * S + out[0] * S * 0.45, 0, e.y * S + out[1] * S * 0.45).ry(Math.atan2(out[0], out[1]));
      r.up(0.16, 2.6, 0.3, GOLD, -S / 2 + 0.08, 0, 0).up(0.16, 2.6, 0.3, GOLD, S / 2 - 0.08, 0, 0).up(S, WALL - 2.6, S * 0.1, PLASTER, 0, 2.6, 0);
      shine.rig.reset().move(e.x * S + out[0] * S * 0.5, 0, e.y * S + out[1] * S * 0.5).ry(Math.atan2(out[0], out[1]));
      shine.rig.up(S - 0.3, 2.5, 0.05, '#163a2c');
      for (let i = 0; i < 4; i++) shine.rig.up(0.12, 2.5, 0.06, '#5ad08f', -0.6 + i * 0.4, 0, -0.01);
      shine.rig.up(0.8, 0.3, 0.05, '#5ad08f', 0, 2.8, -S * 0.06);
    }
    // Where raccoons are let out of the cell: a gold square on the floor.
    if (m.door) {
      r.reset().move(m.door.x * S, 0, m.door.y * S);
      for (const a of [0, 1, 2, 3]) r.push().ry(a * Math.PI / 2).up(1.5, 0.02, 0.08, GOLD, 0, 0, -0.75).pop();
    }
    r.reset().move(m.W * S / 2, WALL, m.H * S / 2).up(m.W * S, 0.2, m.H * S, CEILING);
    this.cell = m.jail.length ? { x0: (Math.min(...m.jail.map(p => p.x)) - 0.5) * S, z0: (Math.min(...m.jail.map(p => p.y)) - 0.5) * S, x1: (Math.max(...m.jail.map(p => p.x)) + 0.5) * S, z1: (Math.max(...m.jail.map(p => p.y)) + 0.5) * S } : null;
    this.rooms = m.galleries.map(([, x, y, w, h]) => ({ x: (x + w / 2) * S, z: (y + h / 2) * S, reach: Math.hypot(w, h) * S * 0.62 }));

    const solid = new Mesh(room.geometry(), new MeshLambertMaterial({ vertexColors: true }));
    solid.castShadow = solid.receiveShadow = true;
    const signs = new Mesh(shine.geometry(), new MeshBasicMaterial({ vertexColors: true }));
    const panes = new Mesh(glass.geometry(), new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false }));
    panes.renderOrder = 2;
    this.built = [solid, signs, panes];
    this.scene.add(solid, signs, panes);
  }
  private clear() {
    for (const m of this.built) if (m) { this.scene.remove(m); m.geometry.dispose(); (m.material as Material).dispose(); }
    this.built = [];
  }

  /** How much can be made out without a light: next to nothing for the guard, enough to sneak by for a raccoon. */
  dark(level: number) { this.sky.intensity = level * 1.6; (this.scene.fog as Fog).far = 18 + level * 60; }
  /** The guard's flashlight, `half` its half angle in degrees, from their eye on the plan. `on` is false while they are stunned. */
  flashlight(x: number, y: number, z: number, yaw: number, pitch: number, half: number, on: boolean) {
    const b = this.beam, cp = Math.cos(pitch);
    b.position.set(x, y, z);
    b.target.position.set(x - Math.sin(yaw) * cp, y + Math.sin(pitch), z - Math.cos(yaw) * cp);
    b.target.updateMatrixWorld();
    b.angle = (half * Math.PI) / 180;
    b.intensity = on ? 14 : 0;
    this.glow.position.set(x, y + 0.3, z);
    this.glow.intensity = 2.2;
  }
  /** The ceiling light of a gallery, or -1 for none. */
  lights(gallery: number) {
    const q = this.rooms[gallery];
    this.ceiling.intensity = q ? 18 : 0;
    if (q) { this.ceiling.position.set(q.x, WALL - 0.3, q.z); this.ceiling.distance = q.reach * 1.6; }
  }
  /** A gallery whose alarm is ringing, or -1. */
  alarm(gallery: number, pulse: number) {
    const q = this.rooms[gallery];
    this.siren.intensity = q ? 4 + pulse * 10 : 0;
    if (q) { this.siren.position.set(q.x, WALL - 0.4, q.z); this.siren.distance = q.reach * 1.5; }
  }
  /** Flat rings on the floor, to show what can be used from here. */
  marks(all: { x: number; z: number; r: number; c: string; y?: number }[]) {
    while (this.rings.length < all.length) {
      const m = new Mesh(new RingGeometry(0.86, 1, 48), new MeshBasicMaterial({ transparent: true, opacity: 0.85, side: DoubleSide, depthWrite: false, fog: false }));
      m.rotation.x = -Math.PI / 2; m.renderOrder = 3;
      this.rings.push(m); this.scene.add(m);
    }
    this.rings.forEach((m, i) => {
      const q = all[i];
      m.visible = !!q;
      if (!q) return;
      m.position.set(q.x, (q.y ?? 0) + 0.03, q.z); m.scale.setScalar(q.r);
      (m.material as MeshBasicMaterial).color.set(q.c);
    });
  }
  /** Where a point is on the canvas, in its CSS pixels, or null behind the camera. */
  screen(x: number, y: number, z: number) {
    const v = this.v.set(x, y, z).project(this.cam);
    if (v.z > 1 || v.z < -1) return null;
    return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h };
  }
  render(dt: number, width: number, height: number) {
    if (this.lost || !width || !height) return;
    const q = this.quality;
    q.frame(dt, 'Auto', saving(), devicePixelRatio || 1);
    if (q.ratio !== this.ratio || width !== this.w || height !== this.h) {
      this.ratio = q.ratio; this.w = width; this.h = height;
      this.gl.setPixelRatio(this.ratio); this.gl.setSize(width, height, false);
      this.cam.aspect = width / height; this.cam.updateProjectionMatrix();
    }
    // Low gives up the soft edge of the flashlight's shadows first.
    this.beam.shadow.radius = q.level === 'Low' || still() ? 1 : 3;
    this.things.end(); this.glows.end();
    this.gl.render(this.scene, this.cam);
  }
  dispose() {
    this.clear();
    for (const m of this.rings) { m.geometry.dispose(); (m.material as Material).dispose(); }
    this.things.dispose(); this.glows.dispose();
    this.beam.dispose(); this.glow.dispose(); this.ceiling.dispose(); this.siren.dispose();
    this.gl.dispose(); this.gl.forceContextLoss();
  }
}
