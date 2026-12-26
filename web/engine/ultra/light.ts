// The lights Ultra shades with, and the shadows they cast. Ultra draws shadows for copies of the field's
// shadow-casting lights: three's two renderers each keep a light's shadow map on the light itself.
import { Color, DirectionalLight, SpotLight, Vector3, Vector4, type Object3D } from 'three/webgpu';
import { mix, reference, shadow, smoothstep, uniformArray } from 'three/tsl';
import type { Node } from 'three/webgpu';

/** Other people's lights that cast shadows (beams.ts), then your own, which needs none. */
const CAST = 4;
export const SPOTS = CAST + 1;

/** Light reaching what is drawn, set before each scene: the field's, or the hands'. */
export const lights = {
  sun: new Color(),
  sky: new Color(),
  ground: new Color(),
  up: new Vector3(0, 1, 0),
  /** 0 for the hands, which the sun's shadow map doesn't cover. */
  shadowed: 1,
  spots: 0,
};
export const lit = {
  sun: reference('sun', 'color', lights) as unknown as Node<'vec3'>,
  sky: reference('sky', 'color', lights) as unknown as Node<'vec3'>,
  ground: reference('ground', 'color', lights) as unknown as Node<'vec3'>,
  up: reference('up', 'vec3', lights),
  spots: reference('spots', 'float', lights).greaterThan(0),
  shadowed: reference('shadowed', 'float', lights),
};

const spotPos = Array.from({ length: SPOTS }, () => new Vector3());
const spotDir = Array.from({ length: SPOTS }, () => new Vector3());
const spotColour = Array.from({ length: SPOTS }, () => new Vector3());
/** cos of the cone, cos of where its edge starts to soften, cutoff distance and decay. */
const spotShape = Array.from({ length: SPOTS }, () => new Vector4(1, 1, 1, 1));
const spotUniforms = {
  pos: uniformArray(spotPos, 'vec3'),
  dir: uniformArray(spotDir, 'vec3'),
  colour: uniformArray(spotColour, 'vec3'),
  shape: uniformArray(spotShape, 'vec4'),
};

type Sky = { color: Color; groundColor: Color; intensity: number; position: Vector3 };

export class Lights {
  readonly sun = new DirectionalLight();
  /** The sun's shadow: 1 in sunlight, 0 in shade. */
  readonly sunShadow: Node<'float'>;
  private casters = Array.from({ length: CAST }, () => new SpotLight());
  readonly spotShadows: Node<'float'>[];
  /** Field lights whose shadows Ultra drew in place of WebGL. */
  private stale = new Set<DirectionalLight | SpotLight>();
  private field: SpotLight[] = [];
  private own?: SpotLight;
  private fieldSun: DirectionalLight;
  constructor(fieldSun: DirectionalLight) {
    this.fieldSun = fieldSun;
    this.sun.castShadow = true;
    copy(fieldSun, this.sun);
    this.sunShadow = shadow(this.sun) as unknown as Node<'float'>;
    for (const s of this.casters) {
      s.castShadow = true;
      s.shadow.autoUpdate = false;
      s.intensity = 0;
    }
    this.spotShadows = this.casters.map(s => shadow(s) as unknown as Node<'float'>);
  }
  /** Finds the field's spot lights, once they exist. */
  watch(scene: Object3D) {
    const found: SpotLight[] = [];
    scene.traverse(o => {
      if ((o as SpotLight).isSpotLight) found.push(o as SpotLight);
    });
    this.field = found.filter(s => s.castShadow).slice(0, CAST);
    this.own = found.find(s => !s.castShadow);
  }
  /** Copies the field's lights before Ultra draws. Their shadows are redrawn when the field asked WebGL to. */
  sync(sky: Sky) {
    this.take(this.fieldSun, this.sun);
    copy(this.fieldSun, this.sun);
    lights.sun.copy(this.fieldSun.color).multiplyScalar(this.fieldSun.intensity);
    lights.sky.copy(sky.color).multiplyScalar(sky.intensity);
    lights.ground.copy(sky.groundColor).multiplyScalar(sky.intensity);
    lights.up.copy(sky.position).normalize();
    lights.shadowed = 1;
    // Beams exists only at night. Even then, most frames have no active torch.
    lights.spots = this.own?.intensity || this.field.some(s => s.intensity > 0) ? 1 : 0;
    if (!lights.spots) return;
    this.casters.forEach((c, i) => {
      const f = this.field[i];
      if (f) {
        this.take(f, c);
        copy(f, c);
      } else {
        c.intensity = 0;
      }
      put(i, c);
    });
    if (this.own) put(CAST, this.own);
    else spotColour[CAST].set(0, 0, 0);
  }
  /** For the hands, which only see the sky and the sun. */
  near(sun: { color: Color; intensity: number }, sky: Sky) {
    lights.sun.copy(sun.color).multiplyScalar(sun.intensity);
    lights.sky.copy(sky.color).multiplyScalar(sky.intensity);
    lights.ground.copy(sky.groundColor).multiplyScalar(sky.intensity);
    lights.up.copy(sky.position).normalize();
    lights.shadowed = 0;
    lights.spots = 0;
  }
  /** WebGL draws again: it must redraw the shadows Ultra drew in its place. */
  handBack() {
    for (const l of this.stale) l.shadow.needsUpdate = true;
    const any = this.stale.size > 0;
    this.stale.clear();
    return any;
  }
  private take(from: DirectionalLight | SpotLight, to: DirectionalLight | SpotLight) {
    if (!from.shadow.needsUpdate) return;
    from.shadow.needsUpdate = false;
    to.shadow.needsUpdate = true;
    this.stale.add(from);
  }
  dispose() {
    this.sun.dispose();
    for (const c of this.casters) c.dispose();
  }
}

function put(i: number, l: SpotLight) {
  l.updateMatrixWorld();
  l.target.updateMatrixWorld();
  spotPos[i].setFromMatrixPosition(l.matrixWorld);
  spotDir[i].setFromMatrixPosition(l.target.matrixWorld).sub(spotPos[i]).normalize();
  spotColour[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity);
  spotShape[i].set(Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra)), l.distance, l.decay);
}

/** Copies a light, its aim and its shadow's settings. */
export function copy(from: DirectionalLight | SpotLight, to: DirectionalLight | SpotLight, size?: number) {
  to.color.copy(from.color);
  to.intensity = from.intensity;
  to.position.copy(from.position);
  to.target.position.copy(from.target.position);
  const a = from.shadow;
  const b = to.shadow;
  b.bias = a.bias;
  b.normalBias = a.normalBias;
  b.radius = a.radius;
  b.autoUpdate = false;
  // Three's ShadowNode resizes its existing render target when it draws the shadow.
  const width = size ?? a.mapSize.x;
  const height = size ?? a.mapSize.y;
  if (b.mapSize.x !== width || b.mapSize.y !== height) {
    b.mapSize.set(width, height);
    b.needsUpdate = true;
  }
  if ((from as SpotLight).isSpotLight) {
    const f = from as SpotLight;
    const t = to as SpotLight;
    t.angle = f.angle;
    t.penumbra = f.penumbra;
    t.distance = f.distance;
    t.decay = f.decay;
    t.shadow.camera.near = f.shadow.camera.near;
  } else {
    const c = (from as DirectionalLight).shadow.camera;
    const d = (to as DirectionalLight).shadow.camera;
    if (
      d.left !== c.left ||
      d.right !== c.right ||
      d.top !== c.top ||
      d.bottom !== c.bottom ||
      d.near !== c.near ||
      d.far !== c.far
    ) {
      d.left = c.left;
      d.right = c.right;
      d.top = c.top;
      d.bottom = c.bottom;
      d.near = c.near;
      d.far = c.far;
      d.updateProjectionMatrix();
      b.needsUpdate = true;
    }
  }
  to.updateMatrixWorld();
  to.target.updateMatrixWorld();
}

/** The sky's light, as three's Lambert material takes it, for a world-space normal. */
export const skyLight = (n: Node<'vec3'>) => mix(lit.ground, lit.sky, n.dot(lit.up).mul(0.5).add(0.5));

/** Spot light `i` reaching `p`, facing `n` (world space), as three draws it: a soft cone, falling off to a cutoff. */
export function spotAt(i: number, p: Node<'vec3'>, n: Node<'vec3'>) {
  const at = <T extends 'vec3' | 'vec4'>(a: { element(i: number): unknown }) => a.element(i) as Node<T>;
  const shape = at<'vec4'>(spotUniforms.shape);
  const to = at<'vec3'>(spotUniforms.pos).sub(p);
  const d = to.length();
  const l = to.div(d.max(1e-4));
  const cone = smoothstep(shape.x, shape.y, l.negate().dot(at<'vec3'>(spotUniforms.dir)));
  const cutoff = d.div(shape.z.max(1e-4)).pow(4).oneMinus().clamp().pow(2);
  const fall = d.pow(shape.w).max(0.01).reciprocal().mul(cutoff);
  return at<'vec3'>(spotUniforms.colour).mul(n.dot(l).max(0).mul(cone).mul(fall));
}
