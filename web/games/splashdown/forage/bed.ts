// Draws everything that grows near the eye in one call, and its shadows in another. It is planted again only when
// something comes near, goes out of sight or is picked, and the wind moves it in between.
import { InstancedBufferAttribute, DynamicDrawUsage, MeshLambertMaterial } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { contact, lit, seen } from '../../../engine/shading.ts';
import { GREEN, PICKED, RIPE, plant, type State } from './models.ts';
import type { Grown } from './place.ts';
import { PLANTS, type Haunt, type Id } from './plants.ts';

/**
 * The most boxes and shadows there are at once, how far off plants are drawn, in metres, how near all there is of one
 * is, and how near its shadow.
 */
const MOST = 7000;
const SHADES = 90;
const SEEN = 95;
const CLOSE = 24;
const SHADED = 40;
/** How much larger one is drawn from further off than that, for a sharp eye to have something to find. */
const LARGER = 1.22;
/**
 * Metres further off before one that is drawn in full is drawn plainly again, or not at all, so that nobody on the line
 * between has it flicker.
 */
const SLACK = 3;
/** How far each gives in the wind, 1 being grass. Below nothing it is the sea that moves it. */
const GIVES: Partial<Record<Id, number>> = {
  pepper: 0.4,
  lantern: 0.1,
  clock: 0.95,
  garlic: 0.6,
  honey: 0,
  grape: -1,
  puffball: 0,
  bean: 0.3,
  jack: 0,
  ice: 0.25,
  frogbit: 0,
  goosegrass: 0.85,
  rosehip: 0.45,
  nameless: 0.5,
};
/** How wide a shadow each has under it, in metres. Nothing under water or on a trunk has any. */
const SHADOW: Partial<Record<Id, number>> = {
  pepper: 1.15,
  lantern: 0.9,
  clock: 0.9,
  garlic: 1,
  puffball: 0.95,
  bean: 0.8,
  jack: 0.95,
  ice: 0.9,
  goosegrass: 0.85,
  rosehip: 1.7,
  nameless: 0.8,
};
/** Haunts that no snow falls on. */
const UNDER: readonly Haunt[] = ['cave', 'seabed', 'pond', 'trunk'];
/** What shines of itself. By day it is lit from outside as well. */
const SHINES = [0.62, 0.62, 0.62, 0.35] as const;

type Shown = {
  g: Grown;
  id: Id;
  light: Float32Array | null;
  /** 0 out of sight, 1 plain, 2 in full. */ as: 0 | 1 | 2;
  state: State;
};
type Field = { adopt(b: Boxes): void; light(x: number, y: number, z: number, out: Float32Array): void };

/** How fully one is drawn from that far off, which changes back a little further on than where it changed. */
function howFull(d: number, was: Shown['as']): Shown['as'] {
  if (d < CLOSE + (was === 2 ? SLACK : 0)) return 2;
  return d < SEEN + (was ? SLACK : 0) ? 1 : 0;
}

export class Bed {
  private readonly boxes: Boxes;
  private readonly shades: Boxes;
  private readonly foot = new Float32Array(MOST);
  private readonly gives = new Float32Array(MOST);
  private readonly attributes: InstancedBufferAttribute[];
  private readonly field: Field;
  private all: Shown[] = [];
  private base = 0;
  private give = 0;
  private due = 0;
  private stale = true;
  constructor(field: Field) {
    this.field = field;
    const mat = lit(new MeshLambertMaterial());
    const was = mat.onBeforeCompile;
    mat.onBeforeCompile = (s, gl) => {
      was.call(mat, s, gl);
      s.uniforms.drift = seen.drift;
      s.uniforms.breeze = seen.breeze;
      // It bends more the higher off the ground it is. Under water it goes to and fro with the swell, slowly and
      // further.
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float foot, gives;\nuniform float drift, breeze;')
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
{
  vec4 at = instanceMatrix * vec4(transformed, 1.0);
  float up = max(0.0, at.y - foot), wet = step(gives, -0.001);
  float inAir = dot(at.xz, vec2(0.23, 0.11)) - drift * 1.8;
  float inWater = dot(at.xz, vec2(0.7, 0.4)) + at.y * 0.9 - drift * 0.95;
  float wave = mix(inAir, inWater, wet);
  at.xz += vec2(0.115, 0.047) * (sin(wave) + 0.36 * sin(wave * 1.65 + drift)) * min(2.0, up * 1.5)
    * abs(gives) * min(1.0, drift) * mix(breeze, 1.3, wet);
  mvPosition = viewMatrix * at;
  gl_Position = projectionMatrix * mvPosition;
}`,
        );
    };
    mat.customProgramCacheKey = () => 'forage';
    mat.userData.ultra = { kind: 'undergrowth', far: { value: 1e5 } };
    this.boxes = new Boxes(MOST, mat);
    this.shades = new Boxes(SHADES, contact());
    this.boxes.mesh.receiveShadow = true;
    this.attributes = [this.foot, this.gives].map(a => new InstancedBufferAttribute(a, 1).setUsage(DynamicDrawUsage));
    this.boxes.mesh.geometry.setAttribute('foot', this.attributes[0]);
    this.boxes.mesh.geometry.setAttribute('gives', this.attributes[1]);
    // Each box is told which plant it is of, and how far that bends.
    const { rig } = this.boxes;
    const put = rig.put;
    rig.put = (m, w, h, d, c) => {
      const n = this.boxes.count;
      if (n < MOST) {
        this.foot[n] = this.base;
        this.gives[n] = this.give;
      }
      put(m, w, h, d, c);
    };
    field.adopt(this.boxes);
    field.adopt(this.shades);
    for (const b of [this.boxes, this.shades]) {
      b.begin();
      b.end();
      b.mesh.visible = false;
    }
  }
  /** What grows this match. */
  sow(all: readonly Grown[]) {
    this.all = all.map(g => ({ g, id: PLANTS[g.kind].id, light: null, as: 0, state: g.ripe ? RIPE : GREEN }));
    this.stale = true;
  }
  pick(n: number) {
    const s = this.all.find(s => s.g.n === n);
    if (s) {
      s.state = PICKED;
      this.stale = true;
    }
  }
  /** Looks again, a few times a second, at what is near the eye. `zoom` is how much nearer everything looks. */
  update(dt: number, eye: { x: number; y: number; z: number }, zoom: number, when: number, white: boolean) {
    if ((this.due -= dt) > 0 && !this.stale) return;
    this.due = 0.2;
    for (const s of this.all) {
      const d = Math.hypot(s.g.x - eye.x, s.g.y - eye.y, s.g.z - eye.z) * zoom;
      const as = howFull(d, s.as);
      if (as !== s.as) {
        s.as = as;
        this.stale = true;
      }
    }
    if (this.stale) this.plant(eye, when, white);
    this.stale = false;
  }
  private plant(eye: { x: number; y: number; z: number }, when: number, white: boolean) {
    const { boxes, shades } = this;
    const own = [0, 0, 0, 1] as [number, number, number, number];
    let day: Float32Array = new Float32Array(own);
    const shine = (on: boolean) => {
      boxes.light = on ? SHINES : day;
    };
    boxes.begin();
    shades.begin();
    // The nearest first, in case there is no room for them all.
    for (const s of this.all
      .filter(s => s.as)
      .sort((a, b) => Math.hypot(a.g.x - eye.x, a.g.z - eye.z) - Math.hypot(b.g.x - eye.x, b.g.z - eye.z))) {
      const { g, id } = s;
      if (!s.light) {
        s.light = new Float32Array(4);
        this.field.light(
          g.x + Math.sin(g.yaw) * 0.3,
          g.y + (id === 'honey' ? 1.5 : 0.5),
          g.z + Math.cos(g.yaw) * 0.3,
          s.light,
        );
      }
      day = s.light;
      shine(false);
      this.base = g.y;
      this.give = GIVES[id] ?? 0;
      plant(
        boxes.rig
          .reset()
          .move(g.x, g.y, g.z)
          .ry(g.yaw)
          .scale(s.as === 1 && id !== 'honey' ? LARGER : 1),
        g.kind,
        { n: g.n, state: s.state, far: s.as === 1, when, white: white && !UNDER.includes(PLANTS[g.kind].haunt), shine },
      );
      const wide = SHADOW[id];
      if (wide && Math.hypot(g.x - eye.x, g.z - eye.z) < SHADED) {
        const k = wide * (s.state === RIPE ? 1 : 0.75);
        shades.rig
          .reset()
          .move(g.x, g.y + 0.015, g.z)
          .box(k, 0.004, k, '#000');
      }
    }
    boxes.end();
    shades.end();
    boxes.mesh.visible = boxes.count > 0;
    shades.mesh.visible = shades.count > 0;
    for (const a of this.attributes) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, boxes.count);
      a.needsUpdate = true;
    }
  }
  /** How many boxes there are now, for tests. */
  get count() {
    return this.boxes.count;
  }
}
