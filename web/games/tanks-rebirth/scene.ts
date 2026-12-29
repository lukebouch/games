// 1:1 3D scene for Tanks Rebirth: loads the real TanksRebirth FBX models and PNG textures
// (with instant fallback geometry while FBX assets stream in). Seen from overhead without perspective, as in Wii Play's
// Tanks, or from the player's own tank (POV).
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OrthographicCamera,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Raycaster,
  RepeatWrapping,
  RingGeometry,
  SRGBColorSpace,
  Scene,
  SphereGeometry,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  type Object3D,
} from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { Display } from '../../kit/three/display.ts';
import { Quality } from '../../kit/three/quality.ts';
import { saving } from '../../kit/canvas/battery.ts';
import { COLORS } from '../../shared/protocol.ts';
import type { Covered } from '../../shared/client/overlays.ts';
import * as G from './rules.ts';
import * as P from './physics.ts';
import { makeGrid, type GridMap } from './levels.ts';

const MODEL_URLS = import.meta.glob<string>('./assets/models/*.fbx', { eager: true, import: 'default', query: '?url' });
const TANK_TEX_URLS = import.meta.glob<string>('./assets/textures/tank/*.png', { eager: true, import: 'default', query: '?url' });
const INGAME_TEX_URLS = import.meta.glob<string>('./assets/textures/ingame/*.png', { eager: true, import: 'default', query: '?url' });
const MISC_TEX_URLS = import.meta.glob<string>('./assets/textures/misc/*.png', { eager: true, import: 'default', query: '?url' });

function findUrl(map: Record<string, string>, name: string): string | undefined {
  for (const [k, v] of Object.entries(map)) {
    if (k.endsWith(`/${name}`)) return v;
  }
  return undefined;
}

const PLAYER_SKINS = ['plrtank_red.png', 'plrtank_blue.png', 'plrtank_yellow.png', 'plrtank_green.png'];

type TankRig = {
  root: Group;
  hull: Group;
  turret: Group;
  cannon: Object3D;
  armorMesh: Object3D;
  mats: MeshLambertMaterial[];
  fbxLoaded: boolean;
  isPlayer: boolean;
  skinKey: string;
  colorHex: string;
  trimHex: string;
  lastX: number;
  lastY: number;
  treadDist: number;
};

type Particle = {
  mesh: Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  grow: number;
  gravity: number;
};

type TreadMark = {
  mesh: Mesh;
  life: number;
  maxLife: number;
};

/** How far down the overhead camera looks, from level: steep enough to be a plan, with the blocks' fronts still showing. */
const PITCH = (66 * Math.PI) / 180;
const PITCH_SIN = Math.sin(PITCH), PITCH_COS = Math.cos(PITCH);
/** What the overhead camera keeps in view, in cells: the arena and its walls. */
const VIEW_HALF_W = G.W / 2 + 1.15;
const VIEW_TOP = (G.H / 2 + 1.15) * PITCH_SIN + 2.2 * PITCH_COS;
const VIEW_BOTTOM = -(G.H / 2 + 1.15) * PITCH_SIN;

/** The models' units: a block is 35 wide, and the arena inside the walls 840 by 665. */
const BLOCK_SCALE = 1 / 35;
const FIELD_X = G.W / 840, FIELD_Z = G.H / 665;
/** block_stack.fbx is a pile 140 tall, of whole blocks with half ones between. How much of its top each height shows. */
const STACK_TALL = 140;
const STACKS = [35, 52.5, 87.5];
/** The parts of outer_bounds.fbx, and the picture on each. Its painted shadows are left out, as ours are cast. */
const BOUNDS: Record<string, string> = {
  Field: 'floor_face.png',
  Floor: 'floor_lower.png',
  Border: 'block_other_c.png',
  Block_Other_A: 'block_other_a.png',
  Block_Other_B: 'block_other_b.png',
  Block_Other_C: 'block_other_c.png',
};

/** How far the walls are drawn from where they are, in cells. */
const WALL_GAP = 0.12;

/** Takes the tall blocks along the near wall down to the rest, as they would hide the row behind them. */
function lowerNearWall(shape: BufferGeometry) {
  const pos = shape.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    if (pos.getZ(i) > 300 && pos.getY(i) > 35) pos.setY(i, 35 + (pos.getY(i) - 35) * 0.1);
  }
}

/** The top `shown` of the pile of blocks, standing on the floor, in cells. */
function stackTop(pile: BufferGeometry, shown: number): BufferGeometry {
  const from = pile.index ? pile.toNonIndexed() : pile;
  const pos = from.getAttribute('position');
  const cut = STACK_TALL - shown;
  const keep: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    if ((pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3 > cut) keep.push(i, i + 1, i + 2);
  }
  const out = new BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = from.getAttribute(name);
    const to = new BufferAttribute(new Float32Array(keep.length * a.itemSize), a.itemSize);
    keep.forEach((v, i) => {
      for (let k = 0; k < a.itemSize; k++) to.setComponent(i, k, a.getComponent(v, k));
    });
    out.setAttribute(name, to);
  }
  return out.translate(0, -cut, 0).scale(BLOCK_SCALE, BLOCK_SCALE, BLOCK_SCALE);
}

const UNIT_BOX = new BoxGeometry(1, 1, 1);
const BARREL_GEO = new CylinderGeometry(0.068, 0.078, 0.62, 10);
const SHELL_GEO = new CylinderGeometry(0.09, 0.1, 0.34, 8);
const MINE_BASE_GEO = new CylinderGeometry(0.28, 0.32, 0.1, 14);
const MINE_LED_GEO = new SphereGeometry(0.11, 10, 8);
const PARTICLE_GEO = new SphereGeometry(0.16, 8, 6);
const RING_GEO = new RingGeometry(0.18, 0.28, 20);
const DOT_GEO = new SphereGeometry(0.065, 8, 6);
const TREAD_GEO = new PlaneGeometry(0.28, 0.32);
const HOLE_GEO = new CircleGeometry(0.44, 28);
const HOLE_RIM_GEO = new RingGeometry(0.43, 0.49, 28);
const SHADOW_GEO = new PlaneGeometry(0.95, 0.95);
const MARK_PLANE_GEO = new PlaneGeometry(0.9, 0.9);
const MARK_BAR_GEO = new BoxGeometry(0.76, 0.025, 0.14);

/** The height shells fly at, which is where the pointer aims. */
const AIM_Y = 0.52;
const FBX_TANK_SCALE = 1 / 25; // Chassis is ~20x8x24 FBX units -> ~0.80x0.32x0.96m per 1.0m cell

export class ArenaScene {
  private display: Display;
  private quality = new Quality();
  readonly scene = new Scene();
  /** Looks down on the whole arena. */
  private over = new OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
  /** Rides on the player's tank. */
  private rider = new PerspectiveCamera(65, 1, 0.15, 160);
  private cam: OrthographicCamera | PerspectiveCamera = this.over;
  private sun = new DirectionalLight('#fff6e6', 2.0);
  private sky = new HemisphereLight('#ffffff', '#b0895c', 1.3);

  private texLoader = new TextureLoader();
  private fbxLoader = new FBXLoader();
  private textures = new Map<string, Texture>();
  private templates = new Map<string, Group>();

  private woodMat: MeshLambertMaterial;
  private corkMat: MeshLambertMaterial;
  private holeMat: MeshBasicMaterial;
  private holeRimMat: MeshBasicMaterial;
  private tpMats: [MeshLambertMaterial, MeshLambertMaterial];
  private footprintTex: Texture | null = null;
  private shadowTex: Texture | null = null;
  private deathMarkTex: Texture | null = null;

  private blocksGroup = new Group();
  private blocksSig = '';
  /** The original blocks by height, once they have loaded. */
  private stacks: BufferGeometry[] = [];
  /** Stands in for the arena until its model has loaded. */
  private table = new Group();
  private grid: GridMap = new Map();

  private tanks = new Map<number, TankRig>();
  private shells = new Map<number, Object3D>();
  private mines = new Map<number, { root: Group; led: Mesh; ledMat: MeshBasicMaterial; ring: Mesh }>();
  private marksGroup = new Group();
  private marksCount = 0;

  private particles: Particle[] = [];
  private treads: TreadMark[] = [];
  private aimDots: Mesh[] = [];
  private aimRing: Mesh;
  /** In the player's own colour, as white is lost on the floor. */
  private aimMat = new MeshBasicMaterial({ transparent: true, opacity: 0.85 });

  private raycaster = new Raycaster();
  private aimPlane = new Plane(new Vector3(0, 1, 0), -AIM_Y);
  private hitPt = new Vector3();
  private ndc = new Vector2();

  private shake = 0;
  private time = 0;
  pov = false;

  constructor(canvas: HTMLCanvasElement) {
    const gl = (this.display = new Display({ canvas, antialias: true })).gl;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = PCFSoftShadowMap;

    const s = this.sun;
    s.castShadow = true;
    s.shadow.mapSize.set(2048, 2048);
    s.shadow.bias = -0.0005;
    s.shadow.normalBias = 0.025;
    s.position.set(G.W * 0.5 + 7, 24, G.H * 0.5 - 7);
    s.target.position.set(G.W * 0.5, 0, G.H * 0.5);
    Object.assign(s.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, near: 4, far: 58 });

    this.scene.background = new Color('#261c14');
    this.scene.add(s, s.target, this.sky, this.table);

    const woodTex = this.loadTex(INGAME_TEX_URLS, 'block.1.png');
    const corkTex = this.loadTex(INGAME_TEX_URLS, 'block.2.png');
    const tpTex = this.loadTex(INGAME_TEX_URLS, 'teleporter.png');
    this.footprintTex = this.loadTex(MISC_TEX_URLS, 'tank_footprint.png');
    this.shadowTex = this.loadTex(MISC_TEX_URLS, 'tank_shadow.png');
    this.deathMarkTex = this.loadTex(MISC_TEX_URLS, 'deathmark_white.png');

    this.woodMat = new MeshLambertMaterial({ map: woodTex ?? undefined });
    this.corkMat = new MeshLambertMaterial({ map: corkTex ?? undefined });
    this.holeMat = new MeshBasicMaterial({ color: '#2a1c10' });
    this.holeRimMat = new MeshBasicMaterial({ color: '#a87a45' });
    this.tpMats = [
      new MeshLambertMaterial({ color: '#29d3e8', emissive: '#0c525c', map: tpTex ?? undefined }),
      new MeshLambertMaterial({ color: '#e65ce0', emissive: '#591657', map: tpTex ?? undefined }),
    ];

    this.buildTable();
    this.scene.add(this.blocksGroup, this.marksGroup);

    for (let i = 0; i < 24; i++) {
      const m = new Mesh(DOT_GEO, this.aimMat);
      m.visible = false;
      this.scene.add(m);
      this.aimDots.push(m);
    }
    this.aimRing = new Mesh(RING_GEO, this.aimMat);
    this.aimRing.rotation.x = -Math.PI / 2;
    this.aimRing.visible = false;
    this.scene.add(this.aimRing);

    void this.loadFbxAssets();
  }

  private loadTex(map: Record<string, string>, name: string): Texture | null {
    const key = name;
    if (this.textures.has(key)) return this.textures.get(key)!;
    const url = findUrl(map, name);
    if (!url) return null;
    const t = this.texLoader.load(url);
    t.colorSpace = SRGBColorSpace;
    this.textures.set(key, t);
    return t;
  }

  private async loadFbxAssets() {
    const loadOne = (name: string) => new Promise<Group | null>(resolve => {
      const url = findUrl(MODEL_URLS, name);
      if (!url) { resolve(null); return; }
      this.fbxLoader.load(url, g => resolve(g), undefined, () => resolve(null));
    });

    const names = ['tank_p.fbx', 'tank_e.fbx', 'bullet.fbx', 'mine.fbx', 'armor.fbx', 'block_stack.fbx', 'outer_bounds.fbx'];
    const loaded = await Promise.all(names.map(loadOne));
    for (let i = 0; i < names.length; i++) {
      if (loaded[i]) this.templates.set(names[i], loaded[i]!);
    }
    // Upgrade any existing tank rigs once the real FBX models arrive
    for (const rig of this.tanks.values()) {
      if (!rig.fbxLoaded) this.upgradeTankToFbx(rig);
    }
    this.templates.get('block_stack.fbx')?.traverse(o => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      m.updateWorldMatrix(true, false);
      const pile = m.geometry.clone().applyMatrix4(m.matrixWorld);
      this.stacks = STACKS.map(shown => stackTop(pile, shown));
      this.blocksSig = ''; // so that they are built again
    });
    this.buildBounds();
  }

  /** The original arena: its floor, and the walls of toy blocks around it. */
  private buildBounds() {
    const tmpl = this.templates.get('outer_bounds.fbx');
    if (!tmpl) return;
    const arena = new Group();
    arena.position.set(G.W / 2, 0, G.H / 2);
    tmpl.traverse(o => {
      const m = o as Mesh;
      const picture = BOUNDS[m.name];
      if (!m.isMesh || !picture) return;
      m.updateWorldMatrix(true, false);
      const map = this.loadTex(INGAME_TEX_URLS, picture);
      if (map) map.wrapS = map.wrapT = RepeatWrapping;
      const ground = m.name === 'Field' || m.name === 'Floor';
      const shape = m.geometry.clone().applyMatrix4(m.matrixWorld);
      if (!ground) lowerNearWall(shape);
      shape.scale(FIELD_X, FIELD_X, FIELD_Z);
      // Tanks are drawn a little wider than they are to drive, so the walls stand back to not cut into them.
      if (!ground) shape.scale(1 + WALL_GAP / (G.W / 2), 1, 1 + WALL_GAP / (G.H / 2));
      const part = new Mesh(shape, new MeshLambertMaterial({ map }));
      if (m.name === 'Floor') part.position.y = -0.02; // it runs on under the field
      part.castShadow = !ground;
      part.receiveShadow = true;
      arena.add(part);
    });
    this.scene.remove(this.table);
    this.scene.add(arena);
  }

  private buildTable() {
    const floorTex = this.loadTex(INGAME_TEX_URLS, 'floor_face.png');
    if (floorTex) {
      floorTex.wrapS = floorTex.wrapT = RepeatWrapping;
    }
    const floor = new Mesh(
      new PlaneGeometry(G.W, G.H),
      new MeshLambertMaterial({ map: floorTex ?? undefined }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(G.W / 2, 0, G.H / 2);
    floor.receiveShadow = true;
    this.table.add(floor);

    const apron = new Mesh(
      new PlaneGeometry(G.W + 200, G.H + 200),
      new MeshLambertMaterial({ color: '#8a6a45' }),
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(G.W / 2, -0.35, G.H / 2);
    this.scene.add(apron);

    const frameTex = this.loadTex(INGAME_TEX_URLS, 'block_other_a.png');
    const frameMat = new MeshLambertMaterial({ map: frameTex ?? undefined });
    const trimMat = new MeshLambertMaterial({ color: '#c99a5e' });
    const rails: [number, number, number, number, number][] = [
      [G.W / 2, -0.45, G.W + 1.8, 0.9, 0.9],
      [G.W / 2, G.H + 0.45, G.W + 1.8, 0.9, 0.9],
      [-0.45, G.H / 2, 0.9, 0.9, G.H],
      [G.W + 0.45, G.H / 2, 0.9, 0.9, G.H],
    ];
    for (const [x, z, w, h, d] of rails) {
      const rail = new Mesh(UNIT_BOX, frameMat);
      rail.scale.set(w, h, d);
      rail.position.set(x, h / 2 - 0.05, z);
      rail.castShadow = true;
      rail.receiveShadow = true;
      this.table.add(rail);

      const cap = new Mesh(UNIT_BOX, trimMat);
      cap.scale.set(w + 0.04, 0.08, d + 0.04);
      cap.position.set(x, h - 0.04, z);
      this.table.add(cap);
    }
  }

  private rebuildBlocks(blocks: G.BlockView[]) {
    while (this.blocksGroup.children.length) this.blocksGroup.remove(this.blocksGroup.children[0]);
    this.grid = makeGrid(blocks);

    for (const b of blocks) {
      const cx = b.c + 0.5;
      const cz = b.r + 0.5;
      if (b.t === 'wood' || b.t === 'cork') {
        const step = Math.min(STACKS.length, Math.max(1, b.h)) - 1;
        const pile = this.stacks[step];
        const m = new Mesh(pile ?? UNIT_BOX, b.t === 'wood' ? this.woodMat : this.corkMat);
        if (pile) m.position.set(cx, 0, cz);
        else {
          const h = STACKS[step] * BLOCK_SCALE;
          m.scale.set(0.98, h, 0.98);
          m.position.set(cx, h / 2, cz);
        }
        m.castShadow = true;
        m.receiveShadow = true;
        this.blocksGroup.add(m);
      } else if (b.t === 'hole') {
        for (const [geo, mat] of [[HOLE_GEO, this.holeMat], [HOLE_RIM_GEO, this.holeRimMat]] as const) {
          const pit = new Mesh(geo, mat);
          pit.rotation.x = -Math.PI / 2;
          pit.position.set(cx, 0.018, cz);
          this.blocksGroup.add(pit);
        }
      } else if (b.t === 'tp') {
        const mat = this.tpMats[(b.tp ?? 1) === 2 ? 1 : 0];
        const pad = new Mesh(MINE_BASE_GEO, mat);
        pad.scale.set(1.45, 0.6, 1.45);
        pad.position.set(cx, 0.03, cz);
        this.blocksGroup.add(pad);
      }
    }
  }

  private createTank(isPlayer: boolean, skinKey: string, colorHex: string, trimHex: string): TankRig {
    const root = new Group();
    const hull = new Group();
    const turret = new Group();
    root.add(hull, turret);

    const bodyMat = new MeshLambertMaterial({ color: colorHex, transparent: true, opacity: 1 });
    const trimMat = new MeshLambertMaterial({ color: trimHex, transparent: true, opacity: 1 });
    const treadMat = new MeshLambertMaterial({ color: '#2b2927', transparent: true, opacity: 1 });
    const barrelMat = new MeshLambertMaterial({ color: '#45484f', transparent: true, opacity: 1 });
    const mats = [bodyMat, trimMat, treadMat, barrelMat];

    const shadow = new Mesh(
      SHADOW_GEO,
      new MeshBasicMaterial({ color: '#000000', map: this.shadowTex ?? undefined, transparent: true, opacity: 0.35 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    hull.add(shadow);

    // Fallback primitive tank geometry (replaced seamlessly when FBX finishes loading)
    for (const side of [-0.34, 0.34]) {
      const tr = new Mesh(UNIT_BOX, treadMat);
      tr.scale.set(0.84, 0.24, 0.18);
      tr.position.set(0, 0.14, side);
      tr.castShadow = true;
      hull.add(tr);
    }
    const base = new Mesh(UNIT_BOX, bodyMat);
    base.scale.set(0.76, 0.28, 0.56);
    base.position.set(0, 0.24, 0);
    base.castShadow = true;
    hull.add(base);

    turret.position.y = 0.48;
    const dome = new Mesh(UNIT_BOX, bodyMat);
    dome.scale.set(0.42, 0.24, 0.38);
    dome.position.set(-0.02, 0.1, 0);
    dome.castShadow = true;
    turret.add(dome);

    const barrel = new Mesh(BARREL_GEO, barrelMat);
    barrel.rotation.z = -Math.PI / 2;
    barrel.position.set(0.36, 0.1, 0);
    barrel.castShadow = true;
    turret.add(barrel);

    // Armor badge (shown when armor > 0)
    const armorMesh = new Mesh(UNIT_BOX, new MeshLambertMaterial({ color: '#d0d8e0' }));
    armorMesh.scale.set(0.84, 0.16, 0.66);
    armorMesh.position.set(0, 0.34, 0);
    armorMesh.visible = false;
    hull.add(armorMesh);

    this.scene.add(root);
    const rig: TankRig = {
      root, hull, turret, cannon: barrel, armorMesh, mats,
      fbxLoaded: false, isPlayer, skinKey, colorHex, trimHex,
      lastX: 0, lastY: 0, treadDist: 0,
    };
    this.upgradeTankToFbx(rig);
    return rig;
  }

  private upgradeTankToFbx(rig: TankRig) {
    const tmpl = this.templates.get(rig.isPlayer ? 'tank_p.fbx' : 'tank_e.fbx');
    if (!tmpl) return;
    rig.fbxLoaded = true;

    const skinTex = this.loadTex(TANK_TEX_URLS, rig.skinKey);
    const fbxMat = new MeshLambertMaterial({
      color: skinTex ? '#ffffff' : rig.colorHex,
      map: skinTex ?? undefined,
      transparent: true,
      opacity: 1,
    });
    const shadowMat = new MeshBasicMaterial({
      color: '#ffffff',
      map: this.shadowTex ?? undefined,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });

    // Clear fallback children from hull & turret
    while (rig.hull.children.length) rig.hull.remove(rig.hull.children[0]);
    while (rig.turret.children.length) rig.turret.remove(rig.turret.children[0]);
    rig.turret.position.set(0, 0, 0);

    // Align TanksRebirth FBX forward (+Z in model) to +X in our rig.
    // Use plain Mesh(m.geometry, mat) instead of cloning SkinnedMesh, because the FBX
    // rig's bone root has a 100x scale that would otherwise blow up the tank 100x.
    const align = new Group();
    align.scale.setScalar(FBX_TANK_SCALE);
    align.rotation.y = Math.PI / 2;

    const turretAlign = new Group();
    turretAlign.scale.setScalar(FBX_TANK_SCALE);
    turretAlign.rotation.y = Math.PI / 2;

    const meshes: Mesh[] = [];
    tmpl.traverse(o => { if ((o as Mesh).isMesh) meshes.push(o as Mesh); });

    let cannonObj: Object3D = turretAlign;
    for (const m of meshes) {
      if (m.name === 'Shadow') {
        const copy = new Mesh(m.geometry, shadowMat);
        copy.position.y = 0.2;
        align.add(copy);
      } else if (m.name === 'Cannon') {
        const copy = new Mesh(m.geometry, fbxMat);
        copy.castShadow = true;
        copy.receiveShadow = true;
        turretAlign.add(copy);
        cannonObj = copy;
      } else {
        const copy = new Mesh(m.geometry, fbxMat);
        copy.castShadow = true;
        copy.receiveShadow = true;
        align.add(copy);
      }
    }

    rig.hull.add(align);
    rig.turret.add(turretAlign);
    rig.cannon = cannonObj;
    rig.mats = [fbxMat];

    // Attach real armor.fbx plate if loaded
    const armorTmpl = this.templates.get('armor.fbx');
    if (armorTmpl) {
      const armorGrp = new Group();
      armorGrp.scale.setScalar(FBX_TANK_SCALE * 1.05);
      armorGrp.rotation.y = Math.PI / 2;
      const armorMat = new MeshLambertMaterial({ color: '#d0d8e0' });
      armorTmpl.traverse(o => {
        if ((o as Mesh).isMesh) {
          const copy = new Mesh((o as Mesh).geometry, armorMat);
          copy.castShadow = true;
          armorGrp.add(copy);
        }
      });
      armorGrp.visible = false;
      rig.hull.add(armorGrp);
      rig.armorMesh = armorGrp;
    } else {
      const a = new Mesh(UNIT_BOX, new MeshLambertMaterial({ color: '#d0d8e0' }));
      a.scale.set(0.84, 0.16, 0.66);
      a.position.set(0, 0.34, 0);
      a.visible = false;
      rig.hull.add(a);
      rig.armorMesh = a;
    }
  }

  private spawnTread(x: number, y: number, bodyAngle: number) {
    const mat = new MeshBasicMaterial({
      color: this.footprintTex ? '#ffffff' : '#6b4d30',
      map: this.footprintTex ?? undefined,
      transparent: true,
      opacity: 0.42,
    });
    const mesh = new Mesh(TREAD_GEO, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = -bodyAngle + Math.PI / 2;
    mesh.position.set(x, 0.014, y);
    this.scene.add(mesh);
    this.treads.push({ mesh, life: 6.5, maxLife: 6.5 });
    if (this.treads.length > 150) {
      const old = this.treads.shift()!;
      this.scene.remove(old.mesh);
      (old.mesh.material as MeshBasicMaterial).dispose();
    }
  }

  private spawnBurst(x: number, y: number, z: number, count: number, color: string, speed: number, life: number, scale = 1, gravity = 9) {
    for (let i = 0; i < count; i++) {
      const mat = new MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
      const m = new Mesh(PARTICLE_GEO, mat);
      m.position.set(x, y, z);
      m.scale.setScalar(scale * (0.6 + Math.random() * 0.7));
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(a) * sp,
        vy: 1.5 + Math.random() * speed * 0.8,
        vz: Math.sin(a) * sp,
        life,
        maxLife: life,
        grow: 0,
        gravity,
      });
    }
  }

  onEvent(e: G.Event) {
    if (e.e === 'shoot') {
      const color = e.kind === 'rocket' ? '#ff943b' : e.kind === 'trailed' ? '#66ff88' : '#fff6d6';
      this.spawnBurst(e.x, 0.56, e.y, 4, color, 2.2, 0.25, 0.65, 0);
    } else if (e.e === 'bounce' || e.e === 'clink' || e.e === 'armor') {
      this.spawnBurst(e.x, 0.54, e.y, 7, e.e === 'armor' ? '#d4e9ff' : '#ffe994', 3.6, 0.28, 0.55, 6);
    } else if (e.e === 'explode') {
      this.shake = Math.min(1, this.shake + 0.55);
      const mat = new MeshBasicMaterial({ color: '#ff7b24', transparent: true, opacity: 0.88 });
      const ball = new Mesh(PARTICLE_GEO, mat);
      ball.position.set(e.x, 0.45, e.y);
      ball.scale.setScalar(1.2);
      this.scene.add(ball);
      this.particles.push({ mesh: ball, vx: 0, vy: 0.4, vz: 0, life: 0.42, maxLife: 0.42, grow: e.r * 5.2, gravity: 0 });
      this.spawnBurst(e.x, 0.5, e.y, 16, '#ffd24d', 6.5, 0.55, 1.1, 10);
      this.spawnBurst(e.x, 0.5, e.y, 10, '#44403c', 4.0, 0.75, 1.3, 2);
    } else if (e.e === 'cork') {
      this.spawnBurst(e.x, 0.4, e.y, 8, '#d4b37f', 5.2, 0.6, 0.9, 12);
    } else if (e.e === 'kill') {
      this.shake = Math.min(1, this.shake + 0.32);
      this.spawnBurst(e.x, 0.5, e.y, 14, e.color, 5.5, 0.65, 0.95, 11);
      this.spawnBurst(e.x, 0.55, e.y, 8, '#ff9d3b', 4.2, 0.4, 1.1, 3);
    } else if (e.e === 'warp') {
      this.spawnBurst(e.x, 0.4, e.y, 8, '#5cf2ff', 3.5, 0.4, 0.7, 0);
      this.spawnBurst(e.toX, 0.4, e.toY, 10, '#5cf2ff', 3.5, 0.4, 0.7, 0);
    }
  }

  /** Fits the arena and its walls to what isn't `covered` of a `w` by `h` picture. */
  private lookDown(w: number, h: number, covered: Covered, sx: number, sy: number) {
    const cam = this.over;
    const wide = Math.max(1, w - covered.left - covered.right);
    const tall = Math.max(1, h - covered.top - covered.bottom);
    const cells = Math.max((VIEW_HALF_W * 2) / wide, (VIEW_TOP - VIEW_BOTTOM) / tall); // to a pixel
    // In the middle of the window if it can be, and otherwise only as far over as clears what is at the sides.
    const half = VIEW_HALF_W / cells;
    const across = Math.max(covered.left + half, Math.min(w - covered.right - half, w / 2));
    const down = covered.top + tall / 2;
    cam.left = -across * cells;
    cam.right = cam.left + w * cells;
    cam.top = (VIEW_TOP + VIEW_BOTTOM) / 2 + down * cells;
    cam.bottom = cam.top - h * cells;
    cam.updateProjectionMatrix();
    const x = G.W / 2 + sx, z = G.H / 2 + sy;
    cam.position.set(x, 50 * PITCH_SIN, z + 50 * PITCH_COS);
    cam.lookAt(x, 0, z);
    cam.updateMatrixWorld();
  }

  screenToBoard(px: number, py: number, w: number, h: number): [number, number] | null {
    if (w <= 0 || h <= 0) return null;
    this.ndc.set((px / w) * 2 - 1, -(py / h) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.cam);
    if (!this.raycaster.ray.intersectPlane(this.aimPlane, this.hitPt)) return null;
    return [this.hitPt.x, this.hitPt.z];
  }

  render(
    view: G.View,
    myId: number,
    aimAngle: number | null,
    aimWorld: [number, number] | null,
    dt: number,
    covered: Covered,
  ) {
    this.time += dt;
    const canvas = this.display.canvas;
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 420;
    this.quality.frame(dt, 'Auto', saving(), window.devicePixelRatio || 1);
    this.display.fit(w, h, this.quality.ratio, this.rider);

    const sx = (Math.random() - 0.5) * this.shake * 0.45;
    const sy = (Math.random() - 0.5) * this.shake * 0.45;
    this.shake = Math.max(0, this.shake - dt * 2.8);

    const me = view.players.find(p => p.id === myId && p.alive);
    if (this.pov && me) {
      // First-Person POV Mode (TanksRebirth POV modifier / V toggle)
      const look = aimAngle ?? me.turret;
      const back = 0.25;
      this.cam = this.rider;
      this.cam.position.set(me.x - Math.cos(look) * back + sx * 0.3, 0.95 + sy * 0.2, me.y - Math.sin(look) * back);
      this.cam.lookAt(me.x + Math.cos(look) * 8, 0.65, me.y + Math.sin(look) * 8);
    } else {
      this.cam = this.over;
      this.lookDown(w, h, covered, sx, sy);
    }

    const sig = `${view.mission}:${view.blocks.length}`;
    if (sig !== this.blocksSig) {
      this.blocksSig = sig;
      this.rebuildBlocks(view.blocks);
    }

    // Sync death marks
    if (view.marks.length < this.marksCount) {
      while (this.marksGroup.children.length) this.marksGroup.remove(this.marksGroup.children[0]);
      this.marksCount = 0;
    }
    while (this.marksCount < view.marks.length) {
      const mk = view.marks[this.marksCount++];
      if (this.deathMarkTex) {
        const m = new Mesh(MARK_PLANE_GEO, new MeshBasicMaterial({ color: mk.color, map: this.deathMarkTex, transparent: true }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(mk.x, 0.022, mk.y);
        this.marksGroup.add(m);
      } else {
        const grp = new Group();
        const mat = new MeshBasicMaterial({ color: mk.color });
        for (const rot of [Math.PI / 4, -Math.PI / 4]) {
          const bar = new Mesh(MARK_BAR_GEO, mat);
          bar.rotation.y = rot;
          grp.add(bar);
        }
        grp.position.set(mk.x, 0.02, mk.y);
        this.marksGroup.add(grp);
      }
    }

    // Sync player & enemy tanks
    const seenTanks = new Set<number>();
    const updateRig = (
      id: number,
      isPlayer: boolean,
      skinKey: string,
      x: number,
      y: number,
      body: number,
      turret: number,
      alive: boolean,
      recoil: number,
      armor: number,
      canLayTread: boolean,
      colorHex: string,
      trimHex: string,
      opacity: number,
    ) => {
      seenTanks.add(id);
      let rig = this.tanks.get(id);
      if (!rig) {
        rig = this.createTank(isPlayer, skinKey, colorHex, trimHex);
        rig.lastX = x;
        rig.lastY = y;
        this.tanks.set(id, rig);
      }
      const hideSelfInPov = this.pov && id === myId;
      rig.root.visible = alive && !hideSelfInPov;
      if (!alive) return;

      const moved = Math.hypot(x - rig.lastX, y - rig.lastY);
      if (canLayTread && moved > 0.02 && moved < 2.5) {
        rig.treadDist += moved;
        if (rig.treadDist >= 0.45) {
          rig.treadDist = 0;
          this.spawnTread(x, y, body);
        }
      }
      rig.lastX = x;
      rig.lastY = y;

      rig.root.position.set(x, 0, y);
      rig.hull.rotation.y = -body;
      rig.turret.rotation.y = -turret;
      if (rig.fbxLoaded) rig.cannon.position.z = -recoil * 3.2;
      else rig.cannon.position.x = 0.36 - recoil * 0.14;
      rig.armorMesh.visible = armor > 0;
      for (const m of rig.mats) m.opacity = opacity;
    };

    for (const p of view.players) {
      const c = COLORS[p.color] ?? '#3fa7e0';
      const skin = PLAYER_SKINS[p.color % PLAYER_SKINS.length];
      updateRig(p.id, true, skin, p.x, p.y, p.body, p.turret, p.alive, p.recoil, p.armor, true, c, '#24303c', 1);
    }
    for (const e of view.enemies) {
      const spec = G.TIERS[e.tier];
      const op = e.invisible ? Math.max(0.04, Math.min(0.7, e.reveal)) : 1;
      updateRig(e.id, false, `tank_${e.tier}.png`, e.x, e.y, e.body, e.turret, e.alive, e.recoil, e.armor, e.canLayTread, spec.color, spec.trim, op);
    }
    for (const [id, rig] of this.tanks) {
      if (!seenTanks.has(id)) {
        this.scene.remove(rig.root);
        this.tanks.delete(id);
      }
    }

    // Sync shells
    const seenShells = new Set<number>();
    const bulletTmpl = this.templates.get('bullet.fbx');
    for (const sh of view.shells) {
      seenShells.add(sh.id);
      let m = this.shells.get(sh.id);
      if (!m) {
        const col = sh.homing ? '#ff44cc' : sh.kind === 'rocket' ? '#ff5524' : sh.kind === 'trailed' ? '#4cff72' : '#f2d98d';
        const mat = new MeshLambertMaterial({ color: col, emissive: sh.kind === 'rocket' ? '#7a1f00' : '#3d300c' });
        if (bulletTmpl) {
          const g = new Group();
          g.scale.setScalar(0.045);
          bulletTmpl.traverse(o => {
            if ((o as Mesh).isMesh) {
              const copy = new Mesh((o as Mesh).geometry, mat);
              copy.castShadow = true;
              g.add(copy);
            }
          });
          m = g;
        } else {
          const mesh = new Mesh(SHELL_GEO, mat);
          mesh.castShadow = true;
          m = mesh;
        }
        this.scene.add(m);
        this.shells.set(sh.id, m);
      }
      m.position.set(sh.x, 0.56, sh.y);
      const ang = Math.atan2(sh.vy, sh.vx);
      if (bulletTmpl) m.rotation.set(0, -ang + Math.PI / 2, 0);
      else m.rotation.set(0, -ang, -Math.PI / 2);
      if ((sh.kind === 'rocket' || sh.kind === 'trailed' || sh.homing) && Math.random() < 0.55) {
        this.spawnBurst(sh.x, 0.54, sh.y, 1, sh.homing ? '#ff77e0' : sh.kind === 'trailed' ? '#8cff9e' : '#ffaa44', 0.6, 0.22, 0.45, 0);
      }
    }
    for (const [id, m] of this.shells) {
      if (!seenShells.has(id)) {
        this.scene.remove(m);
        this.shells.delete(id);
      }
    }

    // Sync mines
    const seenMines = new Set<number>();
    const mineTmpl = this.templates.get('mine.fbx');
    for (const mn of view.mines) {
      seenMines.add(mn.id);
      let rig = this.mines.get(mn.id);
      if (!rig) {
        const root = new Group();
        const ledMat = new MeshBasicMaterial({ color: '#ebe449' });
        if (mineTmpl) {
          const g = new Group();
          g.scale.setScalar(0.03);
          const mMat = new MeshLambertMaterial({ color: '#8f887d' });
          const sMat = new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.3, depthWrite: false });
          mineTmpl.traverse(o => {
            if ((o as Mesh).isMesh) {
              const copy = new Mesh((o as Mesh).geometry, o.name === 'shadow' ? sMat : mMat);
              copy.castShadow = o.name !== 'shadow';
              g.add(copy);
            }
          });
          root.add(g);
        } else {
          const base = new Mesh(MINE_BASE_GEO, new MeshLambertMaterial({ color: '#78736a' }));
          base.position.y = 0.05;
          base.castShadow = true;
          root.add(base);
        }
        const led = new Mesh(MINE_LED_GEO, ledMat);
        led.position.y = 0.14;
        const ring = new Mesh(RING_GEO, new MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.45 }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.03;
        ring.visible = false;
        root.add(led, ring);
        this.scene.add(root);
        rig = { root, led, ledMat, ring };
        this.mines.set(mn.id, rig);
      }
      rig.root.position.set(mn.x, 0, mn.y);
      const flash = mn.hot ? Math.sin(this.time * 26) > 0 : Math.sin(this.time * 5) > 0.7;
      rig.ledMat.color.set(mn.hot && flash ? '#ff2a40' : '#ebe449');
      rig.ring.visible = mn.hot;
      if (mn.hot) {
        const pulse = 1 + 0.35 * Math.sin(this.time * 18);
        rig.ring.scale.setScalar(P.MINE_BLAST_R * 1.45 * pulse);
      }
    }
    for (const [id, rig] of this.mines) {
      if (!seenMines.has(id)) {
        this.scene.remove(rig.root);
        this.mines.delete(id);
      }
    }

    // Aim guide dotted trajectory + reticle
    if (me && view.phase === 'play' && aimAngle !== null) {
      const m = P.muzzlePoint(me.x, me.y, aimAngle, this.grid);
      const pts = m ? P.traceShot(m[0], m[1], aimAngle, P.PLAYER_RICOCHETS, this.grid, 11, 0.16) : [];
      this.aimMat.color.set(COLORS[me.color] ?? '#3fa7e0');
      let placed = 0;
      for (let seg = 1; seg < pts.length && placed < this.aimDots.length; seg++) {
        const [ax, ay] = pts[seg - 1], [bx, by] = pts[seg];
        const dist = Math.hypot(bx - ax, by - ay);
        for (let d = 0.25; d < dist && placed < this.aimDots.length; d += 0.55) {
          const t = d / dist;
          const dot = this.aimDots[placed++];
          dot.position.set(ax + (bx - ax) * t, 0.52, ay + (by - ay) * t);
          dot.visible = true;
        }
      }
      for (let i = placed; i < this.aimDots.length; i++) this.aimDots[i].visible = false;
      if (aimWorld && !this.pov) {
        this.aimRing.position.set(aimWorld[0], AIM_Y, aimWorld[1]);
        this.aimRing.visible = true;
      } else {
        this.aimRing.visible = false;
      }
    } else {
      for (const dot of this.aimDots) dot.visible = false;
      this.aimRing.visible = false;
    }

    // Step particles & tread fade
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as MeshBasicMaterial).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      if (p.grow > 0) p.mesh.scale.addScalar(p.grow * dt);
      (p.mesh.material as MeshBasicMaterial).opacity = Math.max(0, p.life / p.maxLife);
    }

    for (let i = this.treads.length - 1; i >= 0; i--) {
      const tr = this.treads[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        (tr.mesh.material as MeshBasicMaterial).dispose();
        this.treads.splice(i, 1);
        continue;
      }
      (tr.mesh.material as MeshBasicMaterial).opacity = 0.42 * (tr.life / tr.maxLife);
    }

    this.display.gl.render(this.scene, this.cam);
  }

  dispose() {
    this.display.dispose();
  }
}
