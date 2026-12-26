// What there is to see in the water itself, for whoever is in it: shafts of light, motes drifting by, the line of the
// surface across the
// lens, and the pools in the floors of dry rooms. How light goes through it is in sea.ts.
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, PlaneGeometry, Points, ShaderMaterial } from 'three';
import { ABOVE, apart, BELOW, CROSSING, sea, SEA, SEA_WHERE } from './sea.ts';
import { airy, segment, waterAt, type World } from './world.ts';

/**
 * For the reduced pass of contact-shading.ts, after `SEA` and the shadow map: how much sunlight the water sends back
 * along `ray` from the eye.
 * `from` and `along` are the same ray in the shadow map. The beams stand where the swell lets them in, so the ones that
 * reach the bed light it.
 */
export const SHAFTS = `
float seaShafts(vec3 ray, float far, vec3 from, vec3 along, float phase) {
  const int steps = 12;
  float sum = 0., ahead = max(0., dot(ray, seaSun));
  for (int i = 0; i < steps; i++) {
    // Closer together near the eye, where a beam is wide.
    float f = (float(i) + phase) / float(steps), t = far * f * f;
    vec3 p = seaEye + ray * t;
    float down = seaLevel - p.y;
    if (down < 0.) break;
    float beam = seaBeam(p.xz + seaSun.xz / max(.3, seaSun.y) * down);
    if (beam > .01) sum += f * beam * texture(shadow, from + along * t) * exp(-.05 * t - .045 * down);
  }
  ahead *= ahead;
  return min(1., sum * far * (.011 + .058 * ahead * ahead) * (.3 + .7 * seaDay) * smoothstep(.3, 2.6, seaLevel - seaEye.y));
}`;

const MOTES = 640;
/**
 * Specks that hang in the water all round the eye, in a box of it that goes along. By night a few of them shine, as
 * plankton does.
 */
function motes() {
  const at = new Float32Array(MOTES * 3);
  const g = new BufferGeometry();
  for (let i = 0; i < MOTES; i++) {
    at[i * 3] = (i * 0.8191725) % 1;
    at[i * 3 + 1] = (i * 0.6710436) % 1;
    at[i * 3 + 2] = (i * 0.5497005) % 1;
  }
  g.setAttribute('position', new BufferAttribute(at, 3));
  const m = new Points(
    g,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...sea.uniforms, size: { value: 600 } },
      vertexShader: `${SEA_WHERE}
uniform float size;
varying vec4 tint;
void main() {
  float key = fract(dot(position, vec3(71.3, 133.1, 297.7))), other = fract(key * 57.3);
  vec3 side = vec3(17., 11., 17.);
  vec3 p = position * side + seaTime * (vec3(.09, -.028, .06) + .05 * vec3(key, 0., other)) + .3 * sin(seaTime * vec3(.31, .23, .27) * (.6 + key) + key * 40.);
  p = seaEye + mod(p - seaEye, side) - side * .5;
  vec3 off = p - seaEye;
  float far = length(off), edge = max(abs(off.x) / side.x, max(abs(off.y) / side.y, abs(off.z) / side.z)) * 2.;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  float wide = size * (.012 + .018 * other * other) / max(.1, gl_Position.w);
  gl_PointSize = clamp(wide, 1., 6.);
  bool wet = p.y < seaRoof(p.xz) - .04 && seaCovers(p.xz) && !seaInRoom(p);
  float shown = wet ? (1. - smoothstep(.72, 1., edge)) * smoothstep(.3, .9, far) * min(1., wide * wide) * smoothstep(0., 1.2, seaRoof(seaEye.xz) - seaEye.y) : 0.;
  // Caught by the light, all a little differently. By night most are only just there.
  vec3 pale = seaGlow * 2. + seaDay * vec3(.3, .36, .3);
  float spark = seaNight < .5 ? 0. : step(.6, key) * pow(.5 + .5 * sin(seaTime * (.7 + other * 1.6) + key * 90.), 2.);
  tint = vec4(mix(pale, vec3(.08, .8, .72), spark), shown * mix(.4 + .5 * other, 1., spark) * seaOpen);
  if (tint.a < .01) gl_Position = vec4(2., 2., 2., 1.);
}`,
      fragmentShader: `varying vec4 tint;
void main() {
  gl_FragColor = tint;
  #include <colorspace_fragment>
}`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 4;
  return m;
}

/**
 * Where the surface cuts across the lens it climbs it a little: a bright line, and a band of darker water hanging from
 * it.
 */
function waterline() {
  const m = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { ...sea.uniforms },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `${SEA}
void main() {
  vec3 p = seaEye + seaLens * vec3(gl_FragCoord.xy, 1.);
  float over = p.y - seaRoof(p.xz);
  if (over < -.05 || over > .02 || !seaCovers(p.xz)) discard;
  float line = 1. - smoothstep(.0004, .0022, abs(over));
  float band = over < 0. ? .62 * exp(over * 95.) : .3 * exp(-over * 330.);
  vec3 light = mix(vec3(.1, .17, .2), vec3(.8, .97, 1.), seaDay);
  gl_FragColor = vec4(mix(over < 0. ? seaBody * .7 : light, light, line), max(band, line * .85));
  #include <colorspace_fragment>
}`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 9;
  return m;
}

/**
 * The pools in the floors of dry rooms, by which people come up into them: wherever nothing but the sea is under the
 * air. `cell` is how finely it looks, in metres.
 */
export function pools(w: World, cell = 0.25): BufferGeometry | null {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const a of apart(w.airs ?? [])) {
    const across = Math.max(1, Math.round((a.x1 - a.x0) / cell));
    const along = Math.max(1, Math.round((a.z1 - a.z0) / cell));
    const dx = (a.x1 - a.x0) / across;
    const dz = (a.z1 - a.z0) / along;
    const y = a.y0;
    const open = (i: number, k: number) => {
      const x = a.x0 + (i + 0.5) * dx;
      const z = a.z0 + (k + 0.5) * dz;
      return (
        !airy(w, x, y - 0.3, z) && waterAt(w, x, y - 0.3, z) !== undefined && !segment(w, x, y + 0.05, z, x, y - 0.3, z)
      );
    };
    for (let k = 0; k < along; k++) {
      for (let i = 0; i < across; i++) {
        if (!open(i, k)) continue;
        const from = i;
        const n = pos.length / 3;
        while (i + 1 < across && open(i + 1, k)) i++;
        // Half a cell over the edge, into the rim, so that there is no gap beside it.
        const mid = (from + i) >> 1;
        const back = k > 0 && open(mid, k - 1) ? 0 : 0.5;
        const on = k + 1 < along && open(mid, k + 1) ? 0 : 0.5;
        const x0 = a.x0 + (from - 0.5) * dx;
        const x1 = a.x0 + (i + 1.5) * dx;
        const z0 = a.z0 + (k - back) * dz;
        const z1 = a.z0 + (k + 1 + on) * dz;
        pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
        idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      }
    }
  }
  if (!idx.length) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  return g;
}
/**
 * Their surface. From the room it is clear, with light running over it. From the water it is a bright way in, with the
 * lamps of the room on it.
 */
function skin(g: BufferGeometry) {
  const m = new Mesh(
    g,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: { ...sea.uniforms },
      vertexShader: `varying vec3 at;
void main() { at = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      fragmentShader: `${SEA}
varying vec3 at;
void main() {
  vec3 ray = at - seaEye;
  float far = length(ray);
  ray /= far;
  // On the same small squares as the rest of the water.
  vec2 p = (floor(at.xz * 12.) + .5) / 12.;
  p += .05 * sin(p.yx * 4.3 + seaTime * vec2(1.1, 1.5));
  float net = seaNetAt(p * 2.6), slant = 1. - abs(ray.y);
  slant *= slant; slant *= slant;
  vec3 lamp = vec3(1., .9, .72) * (.2 + .25 * seaDay);
  bool room = ray.y < 0.;
  vec3 col = room ? seaGlow * (1.3 + net) + lamp * (.35 * net + .8 * slant) : mix(seaGlow * 1.6, lamp, .45) * (.75 + .5 * net);
  float solid = room ? .3 + .4 * slant + .2 * net : .5 + .4 * slant + .15 * net;
  gl_FragColor = vec4(col, min(.9, solid) * exp(-.05 * seaRun(ray, far)));
  #include <colorspace_fragment>
}`,
    }),
  );
  m.renderOrder = 3;
  m.matrixAutoUpdate = false;
  return m;
}

/** All of it, for the world that is up. */
export class Underwater {
  private motes = motes();
  private line = waterline();
  private skin?: Mesh;
  readonly parts: (Mesh | Points)[] = [this.motes, this.line];
  constructor(w: World) {
    const g = pools(w);
    if (g) this.parts.push((this.skin = skin(g)));
  }
  /**
   * What there is of it from where the eye is. `tall` is how many pixels a metre is, a metre off. `most` is how much of
   * the motes there are, up to 1.
   */
  show(tall: number, most: number) {
    const mode = sea.mode.value;
    this.motes.visible = mode === BELOW;
    this.line.visible = mode === CROSSING;
    if (this.skin) this.skin.visible = mode !== ABOVE;
    (this.motes.material as ShaderMaterial).uniforms.size.value = tall;
    this.motes.geometry.setDrawRange(0, Math.round(MOTES * most));
  }
  dispose() {
    for (const m of this.parts) {
      m.geometry.dispose();
      (m.material as ShaderMaterial).dispose();
    }
  }
}
