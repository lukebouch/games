// 3D tabletop diorama for Tanks Rebirth, built with Three.js and kit/three.
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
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
  Vector2,
  Vector3,
} from 'three';
import { Display } from '../../kit/three/display.ts';
import { Quality } from '../../kit/three/quality.ts';
import { saving } from '../../kit/canvas/battery.ts';
import { COLORS } from '../../shared/protocol.ts';
import * as G from './rules.ts';
import * as P from './physics.ts';
import { makeGrid, type GridMap } from './levels.ts';

function woodFloorTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d9b583';
  g.fillRect(0, 0, 256, 256);
  // Subtle alternating wooden planks
  for (let i = 0; i < 4; i++) {
    const y = i * 64;
    g.fillStyle = i % 2 === 0 ? '#d8b482' : '#cfa875';
    g.fillRect(0, y, 256, 64);
    g.fillStyle = 'rgba(110, 72, 34, 0.14)';
    g.fillRect(0, y, 256, 2);
    // Fine grain streaks
    for (let s = 0; s < 14; s++) {
      g.fillStyle = s % 2 === 0 ? 'rgba(120, 78, 36, 0.06)' : 'rgba(255, 236, 204, 0.06)';
      g.fillRect(0, y + 4 + ((s * 17) % 56), 256, 2);
    }
  }
  // Subtle grid lines matching the 22x17 cells
  g.strokeStyle = 'rgba(90, 58, 28, 0.09)';
  g.lineWidth = 2;
  g.strokeRect(1, 1, 254, 254);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(G.W / 2, G.H / 2);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function blockTexture(base: string, grain: string, speck?: string): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = grain;
  for (let y = 4; y < 64; y += 8) g.fillRect(0, y, 64, 2);
  if (speck) {
    g.fillStyle = speck;
    for (let i = 0; i < 36; i++) {
      const sx = (i * 23 + 7) % 58;
      const sy = (i * 37 + 11) % 58;
      g.fillRect(sx, sy, 3, 3);
    }
  }
  g.strokeStyle = 'rgba(0,0,0,0.16)';
  g.lineWidth = 4;
  g.strokeRect(2, 2, 60, 60);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

type TankRig = {
  root: Group;
  hull: Group;
  turret: Group;
  barrel: Mesh;
  mats: MeshLambertMaterial[];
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

const UNIT_BOX = new BoxGeometry(1, 1, 1);
const BARREL_GEO = new CylinderGeometry(0.068, 0.078, 0.62, 10);
const SHELL_GEO = new CylinderGeometry(0.09, 0.1, 0.34, 8);
const MINE_BASE_GEO = new CylinderGeometry(0.28, 0.32, 0.1, 14);
const MINE_LED_GEO = new SphereGeometry(0.11, 10, 8);
const PARTICLE_GEO = new SphereGeometry(0.16, 8, 6);
const RING_GEO = new RingGeometry(0.18, 0.28, 20);
const DOT_GEO = new SphereGeometry(0.065, 8, 6);
const TREAD_GEO = new PlaneGeometry(0.14, 0.22);
const SHADOW_GEO = new PlaneGeometry(0.95, 0.95);
const MARK_BAR_GEO = new BoxGeometry(0.76, 0.025, 0.14);

export class ArenaScene {
  private display: Display;
  private quality = new Quality();
  readonly scene = new Scene();
  readonly cam = new PerspectiveCamera(42, 1, 0.5, 140);
  private sun = new DirectionalLight('#fff4de', 2.2);
  private sky = new HemisphereLight('#fff8eb', '#6e5842', 1.35);

  private woodMat: MeshLambertMaterial;
  private woodCapMat: MeshLambertMaterial;
  private corkMat: MeshLambertMaterial;
  private holeMat: MeshLambertMaterial;
  private tpMats: [MeshLambertMaterial, MeshLambertMaterial];

  private blocksGroup = new Group();
  private blocksSig = '';
  private grid: GridMap = new Map();

  private tanks = new Map<number, TankRig>();
  private shells = new Map<number, Mesh>();
  private mines = new Map<number, { root: Group; led: Mesh; ledMat: MeshBasicMaterial; ring: Mesh }>();
  private marksGroup = new Group();
  private marksCount = 0;

  private particles: Particle[] = [];
  private treads: TreadMark[] = [];
  private aimDots: Mesh[] = [];
  private aimRing: Mesh;

  private raycaster = new Raycaster();
  private aimPlane = new Plane(new Vector3(0, 1, 0), -0.52);
  private hitPt = new Vector3();
  private ndc = new Vector2();

  private shake = 0;
  private time = 0;

  constructor(canvas: HTMLCanvasElement) {
    const gl = (this.display = new Display({ canvas, antialias: true })).gl;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = PCFSoftShadowMap;

    const s = this.sun;
    s.castShadow = true;
    s.shadow.mapSize.set(2048, 2048);
    s.shadow.bias = -0.0005;
    s.shadow.normalBias = 0.025;
    s.position.set(G.W * 0.5 + 11, 24, G.H * 0.5 + 9);
    s.target.position.set(G.W * 0.5, 0, G.H * 0.5);
    Object.assign(s.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, near: 4, far: 58 });

    this.scene.background = new Color('#261c14');
    this.scene.add(s, s.target, this.sky, this.cam);

    this.woodMat = new MeshLambertMaterial({ map: blockTexture('#ba854d', '#9e6c38') });
    this.woodCapMat = new MeshLambertMaterial({ color: '#cfa068' });
    this.corkMat = new MeshLambertMaterial({ map: blockTexture('#d6b98b', '#c2a270', '#8f6b3e') });
    this.holeMat = new MeshLambertMaterial({ color: '#1b140e' });
    this.tpMats = [
      new MeshLambertMaterial({ color: '#29d3e8', emissive: '#0c525c' }),
      new MeshLambertMaterial({ color: '#e65ce0', emissive: '#591657' }),
    ];

    this.buildTable();
    this.scene.add(this.blocksGroup, this.marksGroup);

    // Pre-allocate aim guide dots + reticle ring
    const dotMat = new MeshBasicMaterial({ color: '#fff8d6', transparent: true, opacity: 0.78 });
    for (let i = 0; i < 24; i++) {
      const m = new Mesh(DOT_GEO, dotMat);
      m.visible = false;
      this.scene.add(m);
      this.aimDots.push(m);
    }
    this.aimRing = new Mesh(RING_GEO, new MeshBasicMaterial({ color: '#ffe57f', transparent: true, opacity: 0.85 }));
    this.aimRing.rotation.x = -Math.PI / 2;
    this.aimRing.visible = false;
    this.scene.add(this.aimRing);
  }

  private buildTable() {
    // Tabletop wooden surface
    const floor = new Mesh(new PlaneGeometry(G.W, G.H), new MeshLambertMaterial({ map: woodFloorTexture() }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(G.W / 2, 0, G.H / 2);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Outer table apron
    const apron = new Mesh(new PlaneGeometry(G.W + 18, G.H + 18), new MeshLambertMaterial({ color: '#38281c' }));
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(G.W / 2, -0.35, G.H / 2);
    this.scene.add(apron);

    // Thick raised oak frame rails around the 22x17 arena
    const frameMat = new MeshLambertMaterial({ color: '#6b4728' });
    const trimMat = new MeshLambertMaterial({ color: '#4d311a' });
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
      this.scene.add(rail);

      const cap = new Mesh(UNIT_BOX, trimMat);
      cap.scale.set(w + 0.04, 0.08, d + 0.04);
      cap.position.set(x, h - 0.04, z);
      this.scene.add(cap);
    }
  }

  private rebuildBlocks(blocks: G.BlockView[]) {
    while (this.blocksGroup.children.length) this.blocksGroup.remove(this.blocksGroup.children[0]);
    this.grid = makeGrid(blocks);

    for (const b of blocks) {
      const cx = b.c + 0.5;
      const cz = b.r + 0.5;
      if (b.t === 'wood' || b.t === 'cork') {
        const h = Math.max(1, b.h) * 0.68;
        const m = new Mesh(UNIT_BOX, b.t === 'wood' ? this.woodMat : this.corkMat);
        m.scale.set(0.98, h, 0.98);
        m.position.set(cx, h / 2, cz);
        m.castShadow = true;
        m.receiveShadow = true;
        this.blocksGroup.add(m);

        const cap = new Mesh(UNIT_BOX, b.t === 'wood' ? this.woodCapMat : this.corkMat);
        cap.scale.set(0.92, 0.06, 0.92);
        cap.position.set(cx, h + 0.02, cz);
        this.blocksGroup.add(cap);
      } else if (b.t === 'hole') {
        const pit = new Mesh(UNIT_BOX, this.holeMat);
        pit.scale.set(0.92, 0.04, 0.92);
        pit.position.set(cx, 0.01, cz);
        this.blocksGroup.add(pit);
      } else if (b.t === 'tp') {
        const mat = this.tpMats[(b.tp ?? 1) === 2 ? 1 : 0];
        const pad = new Mesh(MINE_BASE_GEO, mat);
        pad.scale.set(1.45, 0.6, 1.45);
        pad.position.set(cx, 0.03, cz);
        this.blocksGroup.add(pad);
      }
    }
  }

  private createTank(colorHex: string, trimHex: string): TankRig {
    const root = new Group();
    const hull = new Group();
    const turret = new Group();
    root.add(hull, turret);

    const bodyMat = new MeshLambertMaterial({ color: colorHex, transparent: true, opacity: 1 });
    const trimMat = new MeshLambertMaterial({ color: trimHex, transparent: true, opacity: 1 });
    const treadMat = new MeshLambertMaterial({ color: '#2b2927', transparent: true, opacity: 1 });
    const barrelMat = new MeshLambertMaterial({ color: '#45484f', transparent: true, opacity: 1 });
    const mats = [bodyMat, trimMat, treadMat, barrelMat];

    // Subtle ground shadow
    const shadow = new Mesh(SHADOW_GEO, new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.24 }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    hull.add(shadow);

    // Treads (left & right along local X = forward)
    for (const side of [-0.34, 0.34]) {
      const tr = new Mesh(UNIT_BOX, treadMat);
      tr.scale.set(0.84, 0.24, 0.18);
      tr.position.set(0, 0.14, side);
      tr.castShadow = true;
      hull.add(tr);
    }

    // Main lower chassis
    const base = new Mesh(UNIT_BOX, bodyMat);
    base.scale.set(0.76, 0.28, 0.56);
    base.position.set(0, 0.24, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    hull.add(base);

    // Upper bevelled deck
    const deck = new Mesh(UNIT_BOX, trimMat);
    deck.scale.set(0.58, 0.1, 0.44);
    deck.position.set(-0.04, 0.41, 0);
    deck.castShadow = true;
    hull.add(deck);

    // Turret dome
    turret.position.y = 0.48;
    const dome = new Mesh(UNIT_BOX, bodyMat);
    dome.scale.set(0.42, 0.24, 0.38);
    dome.position.set(-0.02, 0.1, 0);
    dome.castShadow = true;
    turret.add(dome);

    const hatch = new Mesh(UNIT_BOX, trimMat);
    hatch.scale.set(0.22, 0.07, 0.22);
    hatch.position.set(-0.04, 0.24, 0);
    turret.add(hatch);

    // Barrel pointing along +X in turret space
    const barrel = new Mesh(BARREL_GEO, barrelMat);
    barrel.rotation.z = -Math.PI / 2;
    barrel.position.set(0.36, 0.1, 0);
    barrel.castShadow = true;
    turret.add(barrel);

    this.scene.add(root);
    return { root, hull, turret, barrel, mats, lastX: 0, lastY: 0, treadDist: 0 };
  }

  private spawnTread(x: number, y: number, bodyAngle: number) {
    const mat = new MeshBasicMaterial({ color: '#6b4d30', transparent: true, opacity: 0.35 });
    const mesh = new Mesh(TREAD_GEO, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = -bodyAngle;
    mesh.position.set(x, 0.012, y);
    this.scene.add(mesh);
    this.treads.push({ mesh, life: 6.0, maxLife: 6.0 });
    if (this.treads.length > 140) {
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

  /** Triggers visual FX for a server event. */
  onEvent(e: G.Event) {
    if (e.e === 'shoot') {
      const color = e.kind === 'rocket' ? '#ff943b' : e.kind === 'trailed' ? '#66ff88' : '#fff6d6';
      this.spawnBurst(e.x, 0.56, e.y, 4, color, 2.2, 0.25, 0.65, 0);
    } else if (e.e === 'bounce' || e.e === 'clink') {
      this.spawnBurst(e.x, 0.54, e.y, 6, '#ffe994', 3.4, 0.28, 0.55, 6);
    } else if (e.e === 'explode') {
      this.shake = Math.min(1, this.shake + 0.55);
      // Expanding fireball sphere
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

  /** Converts canvas pixel coordinates into board (x, y) coordinates via 3D raycast. */
  screenToBoard(px: number, py: number, w: number, h: number): [number, number] | null {
    if (w <= 0 || h <= 0) return null;
    this.ndc.set((px / w) * 2 - 1, -(py / h) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.cam);
    if (!this.raycaster.ray.intersectPlane(this.aimPlane, this.hitPt)) return null;
    return [this.hitPt.x, this.hitPt.z];
  }

  /** Syncs the 3D scene with the latest View and renders a frame. */
  render(
    view: G.View,
    myId: number,
    aimAngle: number | null,
    aimWorld: [number, number] | null,
    dt: number,
  ) {
    this.time += dt;
    const canvas = this.display.canvas;
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 420;
    this.quality.frame(dt, 'Auto', saving(), window.devicePixelRatio || 1);
    this.display.fit(w, h, this.quality.ratio, this.cam);

    // Fit entire 22x17 board comfortably at any aspect ratio
    const aspect = Math.max(0.5, w / Math.max(1, h));
    const zoom = aspect < 1.35 ? 1.35 / aspect : 1;
    const sx = (Math.random() - 0.5) * this.shake * 0.45;
    const sy = (Math.random() - 0.5) * this.shake * 0.45;
    this.shake = Math.max(0, this.shake - dt * 2.8);

    this.cam.position.set(G.W / 2 + sx, 19.6 * zoom + sy, G.H + 7.6 * zoom);
    this.cam.lookAt(G.W / 2, 0, G.H / 2 + 0.55);

    // 1. Rebuild blocks only when layout or cork count changes
    const sig = `${view.mission}:${view.blocks.length}`;
    if (sig !== this.blocksSig) {
      this.blocksSig = sig;
      this.rebuildBlocks(view.blocks);
    }

    // 2. Sync death marks
    if (view.marks.length < this.marksCount) {
      while (this.marksGroup.children.length) this.marksGroup.remove(this.marksGroup.children[0]);
      this.marksCount = 0;
    }
    while (this.marksCount < view.marks.length) {
      const mk = view.marks[this.marksCount++];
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

    // 3. Sync player & enemy tanks
    const seenTanks = new Set<number>();
    const updateRig = (
      id: number,
      x: number,
      y: number,
      body: number,
      turret: number,
      alive: boolean,
      recoil: number,
      colorHex: string,
      trimHex: string,
      opacity: number,
    ) => {
      seenTanks.add(id);
      let rig = this.tanks.get(id);
      if (!rig) {
        rig = this.createTank(colorHex, trimHex);
        rig.lastX = x;
        rig.lastY = y;
        this.tanks.set(id, rig);
      }
      rig.root.visible = alive;
      if (!alive) return;

      const moved = Math.hypot(x - rig.lastX, y - rig.lastY);
      if (moved > 0.02 && moved < 2.5) {
        rig.treadDist += moved;
        if (rig.treadDist >= 0.42) {
          rig.treadDist = 0;
          const perpX = -Math.sin(body) * 0.28;
          const perpY = Math.cos(body) * 0.28;
          this.spawnTread(x + perpX, y + perpY, body);
          this.spawnTread(x - perpX, y - perpY, body);
        }
      }
      rig.lastX = x;
      rig.lastY = y;

      rig.root.position.set(x, 0, y);
      rig.hull.rotation.y = -body;
      rig.turret.rotation.y = -turret;
      rig.barrel.position.x = 0.36 - recoil * 0.14;
      for (const m of rig.mats) m.opacity = opacity;
    };

    for (const p of view.players) {
      const c = COLORS[p.color] ?? '#3fa7e0';
      updateRig(p.id, p.x, p.y, p.body, p.turret, p.alive, p.recoil, c, '#24303c', 1);
    }
    for (const e of view.enemies) {
      const spec = G.TIERS[e.tier];
      const op = e.invisible ? Math.max(0.05, Math.min(0.7, e.reveal)) : 1;
      updateRig(e.id, e.x, e.y, e.body, e.turret, e.alive, e.recoil, spec.color, spec.trim, op);
    }
    for (const [id, rig] of this.tanks) {
      if (!seenTanks.has(id)) {
        this.scene.remove(rig.root);
        this.tanks.delete(id);
      }
    }

    // 4. Sync shells
    const seenShells = new Set<number>();
    for (const sh of view.shells) {
      seenShells.add(sh.id);
      let m = this.shells.get(sh.id);
      if (!m) {
        const col = sh.kind === 'rocket' ? '#ff5524' : sh.kind === 'trailed' ? '#4cff72' : '#f2d98d';
        m = new Mesh(SHELL_GEO, new MeshLambertMaterial({ color: col, emissive: sh.kind === 'rocket' ? '#7a1f00' : '#3d300c' }));
        m.castShadow = true;
        this.scene.add(m);
        this.shells.set(sh.id, m);
      }
      m.position.set(sh.x, 0.56, sh.y);
      const ang = Math.atan2(sh.vy, sh.vx);
      m.rotation.set(0, -ang, -Math.PI / 2);
      if ((sh.kind === 'rocket' || sh.kind === 'trailed') && Math.random() < 0.55) {
        this.spawnBurst(sh.x, 0.54, sh.y, 1, sh.kind === 'trailed' ? '#8cff9e' : '#ffaa44', 0.6, 0.22, 0.45, 0);
      }
    }
    for (const [id, m] of this.shells) {
      if (!seenShells.has(id)) {
        this.scene.remove(m);
        this.shells.delete(id);
      }
    }

    // 5. Sync mines
    const seenMines = new Set<number>();
    for (const mn of view.mines) {
      seenMines.add(mn.id);
      let rig = this.mines.get(mn.id);
      if (!rig) {
        const root = new Group();
        const base = new Mesh(MINE_BASE_GEO, new MeshLambertMaterial({ color: '#78736a' }));
        base.position.y = 0.05;
        base.castShadow = true;
        const ledMat = new MeshBasicMaterial({ color: '#ebe449' });
        const led = new Mesh(MINE_LED_GEO, ledMat);
        led.position.y = 0.12;
        const ring = new Mesh(RING_GEO, new MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.45 }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.03;
        ring.visible = false;
        root.add(base, led, ring);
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

    // 6. Aim guide dotted trajectory + reticle for local player
    const me = view.players.find(p => p.id === myId && p.alive);
    if (me && view.phase === 'play' && aimAngle !== null) {
      const m = P.muzzlePoint(me.x, me.y, aimAngle, this.grid);
      const pts = m ? P.traceShot(m[0], m[1], aimAngle, P.PLAYER_RICOCHETS, this.grid, 11, 0.16) : [];
      let placed = 0;
      for (let seg = 1; seg < pts.length && placed < this.aimDots.length; seg++) {
        const [ax, ay] = pts[seg - 1], [bx, by] = pts[seg];
        const dist = Math.hypot(bx - ax, by - ay);
        const step = 0.55;
        for (let d = 0.25; d < dist && placed < this.aimDots.length; d += step) {
          const t = d / dist;
          const dot = this.aimDots[placed++];
          dot.position.set(ax + (bx - ax) * t, 0.52, ay + (by - ay) * t);
          dot.visible = true;
        }
      }
      for (let i = placed; i < this.aimDots.length; i++) this.aimDots[i].visible = false;
      if (aimWorld) {
        this.aimRing.position.set(aimWorld[0], 0.08, aimWorld[1]);
        this.aimRing.visible = true;
      } else {
        this.aimRing.visible = false;
      }
    } else {
      for (const dot of this.aimDots) dot.visible = false;
      this.aimRing.visible = false;
    }

    // 7. Step particles & tread fade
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
      (tr.mesh.material as MeshBasicMaterial).opacity = 0.35 * (tr.life / tr.maxLife);
    }

    this.display.gl.render(this.scene, this.cam);
  }

  dispose() {
    this.display.dispose();
  }
}
