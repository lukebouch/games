// The water in flat sheets, deeper ones further out, with foam breathing along the shore, paper dashes that glide over it, and what stands over it in broad slices.
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, type Object3D, ShaderMaterial } from 'three';
import { sea } from '../../paintball/sea.ts';
import { seen } from '../../paintball/shading.ts';
import { LIFETIME, MAX_FISH, MAX_RINGS } from '../../paintball/water.ts';
import type { World } from '../../paintball/world.ts';
import type { Make } from './layer.ts';
import { STEP } from './level.ts';
import { INK, NOISE, PRINT, uniforms } from './press.ts';
import { pool, shoreOf, WATER, wet } from './water-ink.ts';
import { Mirror } from './water-mirror.ts';
import { under } from './water-under.ts';

/** How far the open sea goes on, in metres: past where the haze has it all. */
const OUT = 9000;

/** What is printed on any open water, \`p\`, whose sheet is \`c\`. The great wave has it too (water-wave.ts). */
export const SURFACE = `
uniform int ringCount;
uniform vec4 rings[${MAX_RINGS}], fishShadows[${MAX_FISH}];
uniform bool plain;
uniform vec3 inkGlint;
/** One paper dash to a cell, somewhere in it, lying level across the picture, so that each turns about its own middle as whoever looks turns. \`big\` is how much of it there is, and \`some\` how many cells have one. */
float inkDash(vec2 p, float cell, float some, float big) {
  vec2 q = p / cell, i = floor(q);
  float r = h1(i + 5.);
  if (r > some || big <= 0.) return 0.;
  vec2 mid = (i + .5 + (vec2(h1(i + 3.), h1(i + 9.)) - .5) * .3) * cell, off = p - mid, side = normalize(vec2(viewMatrix[0][0], viewMatrix[2][0]));
  float along = abs(dot(off, side)), over = abs(dot(off, vec2(-side.y, side.x))), half_ = cell * (.15 + .16 * h1(i)) * big, thick = cell * .034 * big * sqrt(max(0., 1. - along * along / (half_ * half_)));
  return along > half_ ? 0. : 1. - smoothstep(-.5, .5, (over - thick) / (fwidth(over) + 1e-4));
}
/** Dashes of a size that goes by how far off they are. Each size grows and shrinks into the next. */
float inkDashes(vec2 p, float far, float some) {
  p += inkDrift * vec2(.32, .11) + .5 * sin(inkDrift * .3 + p.yx * .05);
  float size = log2(max(6., far) / 13.), n = floor(size), f = size - n, d = inkDash(p, 7. * exp2(n), some, 1. - smoothstep(.55, .95, f));
  return plain ? d : max(d, inkDash(p + 31., 7. * exp2(n + 1.), some, smoothstep(.05, .45, f)));
}
/** Rings where something has touched it, in cut paper, and the shade of a fish that has leapt. */
vec3 inkRings(vec3 c, vec2 p, float far) {
  if (far > 90.) return c;
  for (int i = 0; i < ringCount; i++) {
    vec4 r = rings[i]; vec2 q = p - r.xy; float d = length(q), wide = .18 + r.z * (.7 + 1.2 * r.w), age = r.z / ${LIFETIME.toFixed(2)};
    if (d > wide + .3) continue;
    float aa = fwidth(d) + 1e-4, thick = (.03 + .075 * r.w) * (1. - age), a = atan(q.y, q.x), cut = step(-.72 + age * .7, sin(a * 3. + r.x) + .4 * sin(a * 7. + r.y));
    c = mix(c, inkFoam, (1. - smoothstep(thick - aa, thick + aa, abs(d - wide))) * cut * step(age, 1.));
    c = mix(c, inkSea[0], (1. - smoothstep(thick * .6 - aa, thick * .6 + aa, abs(d - wide * .55))) * step(age, .8));
  }
  for (int i = 0; i < ${MAX_FISH}; i++) {
    vec4 fish = fishShadows[i]; if (fish.z == 0.) break;
    vec2 q = (fish.z < 0. ? (p - fish.xy).yx : p - fish.xy) / ((vec2(.45, .19) + .15 * fish.w) * abs(fish.z));
    c = mix(c, inkSea[3] * .85, step(dot(q, q), 1.));
  }
  return c;
}
/** The low sun or the moon lays a path of them. */
float inkPath(vec2 p, vec2 eye) { return smoothstep(.93, .996, dot(normalize(seaSun.xz), normalize(p - eye))) * max(min(1., inkHeaven.y * 1.5), inkAir.w) * step(.3, inkAir.y); }`;

const make = (mirror: Mirror, u: object) => new ShaderMaterial({
  side: DoubleSide, transparent: true, forceSinglePass: true, uniforms: { ...uniforms(), ...wet(), ...mirror.u, vision: seen.vision, ...u },
  vertexShader: `attribute vec2 flow;
varying vec3 at;
flat varying vec2 vFlow;
void main() { at = position; vFlow = flow; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
  // It gives way to whatever lies dead level with it, as the land does.
  gl_Position.z -= projectionMatrix[3][2] * ${2 * STEP}; }`,
  fragmentShader: `varying vec3 at;
flat varying vec2 vFlow;
uniform sampler2D mirror;
uniform mat4 mirrorView;
uniform float mirrorLevel, vision;
${NOISE}
${INK}
${PRINT}
${WATER}
${SURFACE}
void main() {
  vec2 p = at.xz, eye = cameraPosition.xz;
  float far = distance(p, eye), up = cameraPosition.y - at.y, solid = 1.;
  bool open = abs(at.y - seaLevel) < .1, below = open && seaBelow();
  // Never the side of it that the eye is not on: the lens has gone through that already.
  if (open && below == gl_FrontFacing) discard;
  vec3 c;
  if (below) {
    vec3 ray = at - seaEye; float run = length(ray); ray /= run;
    c = mix(inkRoof(at, ray, run), inkDeep(ray), inkLost(seaRun(ray, run)));
  } else {
    float wob = inkWob(p), shore = inkOff(p) + wob * .7, aa = fwidth(shore) + 1e-3, swell = .3 * sin(inkDrift * .6 + wob * 1.4 + p.x * .02), graze = 1. - abs(up) / length(vec2(far, up));
    c = inkWater(shore, aa);
    bool runs = dot(vFlow, vFlow) > 0.;
    // What stands over it, in slices as broad as they are far off, each pushed a little to one side. Every slice shows something, or the sheet beneath would come through in streaks.
    if (abs(at.y - mirrorLevel) < .2 && far < 330.) {
      vec2 to = (p - eye) / max(far, .1), side = vec2(-to.y, to.x);
      float slant = far / max(up, .3), row = log2(max(far, .5)) * mix(5., 11., smoothstep(2., 30., slant)) + .35 * sin(dot(p, side) * .35) + .25 * sin(p.x * .23 + p.y * .31), n = floor(row);
      float push = (h1(vec2(n, 7.)) - .5) * 1.4 + .35 * sin(inkDrift * .8 + n * 2.1);
      vec4 r = mirrorView * vec4(at + vec3(side.x, 0., side.y) * push * (.04 + far * .011), 1.);
      vec3 m = texture2D(mirror, clamp(r.xy / r.w * .5 + .5, .001, .999)).rgb;
      float shown = (inkAir.w > .5 ? .62 : .46) * (.4 + .75 * smoothstep(0., .5, graze)) * smoothstep(-aa, aa, shore - 1.2), away = 1. - floor(smoothstep(170., 330., far) * 4. + .5) / 4.;
      c = mix(c, m, shown * away);
    }
    // Foam at the shore, and a second line of it further out, broken up. Both breathe in and out.
    float a = min(aa, .5);
    c = mix(c, inkFoam, 1. - smoothstep(-a, a, shore - wob * .3 + swell * .5 - .8));
    float bits = vn(p * .45 + inkDrift * .03), line = abs(shore - 2.3 - wob * .5 + swell * 1.6);
    if (!runs) c = mix(c, inkFoam, (1. - smoothstep(.13 - a, .13 + a, line)) * smoothstep(-.5, .5, (bits - .44) / (fwidth(bits) + 1e-4)) * (1. - smoothstep(.6, 1.2, aa)));
    if (runs) {
      // Running water has its dashes along it.
      float near = 1. - smoothstep(70., 130., far); vec2 q = vec2(dot(p, vFlow) - inkDrift * 1.7, dot(p, vec2(-vFlow.y, vFlow.x)) + .15 * sin(dot(p, vFlow) * .8)) / vec2(3.4, .55), i, f; q.x += h1(vec2(floor(q.y), 3.)) * 7.; i = floor(q); f = abs(fract(q) - .5) * vec2(3.4, .55);
      float half_ = 3.4 * (.12 + .3 * h1(i)), thick = .075 * near * sqrt(max(0., 1. - f.x * f.x / (half_ * half_)));
      if (h1(i + 5.) < .42 && thick > 0. && far < 130.) c = mix(c, inkFoam, 1. - smoothstep(-.5, .5, (f.y - thick) / (fwidth(dot(p, vec2(-vFlow.y, vFlow.x))) + 1e-4)));
    } else {
      float path = inkPath(p, eye), d = inkDashes(p, far, .34 + path * .66) * step(2.6, shore);
      c = mix(c, path > .08 ? mix(inkFoam, inkSun, .4) : inkGlint, d * (path > .08 ? 1. : .8));
    }
    c = inkOpen(inkRings(c, p, far), at, far);
    // Straight down into the sea there is something to see. Across it there isn't.
    if (open) { float e = graze + wob * .02, a = fwidth(e) + 1e-4; solid = .45 + .25 * smoothstep(-a, a, e - .62) + .3 * smoothstep(-a, a, e - .72); }
  }
  if (vision > .5) c = vec3(.1 + .16 * dot(c, vec3(.33)));
  gl_FragColor = vec4(asLight(c), solid);
  #include <colorspace_fragment>
}`,
});

/** Every rectangle of it at \`level\`, or all of the rest. */
function sheet(w: World, level: number, open: boolean) {
  const pos: number[] = [], flow: number[] = [], X = w.w / 2, Z = w.d / 2;
  const rect = (x0: number, z0: number, x1: number, z1: number, y: number, f: readonly number[] = [0, 0]) => { pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0); for (let i = 0; i < 6; i++) flow.push(f[0], f[1]); };
  for (const q of w.water) if (Math.abs(q.y - level) < 0.01 === open) rect(q.x0, q.z0, q.x1, q.z1, q.y, q.flow);
  if (open) { rect(-OUT, -OUT, OUT, -Z, level); rect(-OUT, Z, OUT, OUT, level); rect(-OUT, -Z, -X, Z, level); rect(X, -Z, OUT, Z, level); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('flow', new BufferAttribute(new Float32Array(flow), 2));
  return g;
}

export const water: Make = c => {
  const { scene, w, drift, ripples, ashore } = c, level = w.water.find(q => q.deep)?.y ?? sea.level.value, mirror = new Mirror(c), plain = { value: false };
  const mat = make(mirror, { rings: ripples.rings, ringCount: ripples.count, fishShadows: ripples.fishShadows, plain }), made: Mesh[] = [], down = under(c);
  let map: ReturnType<typeof shoreOf> | undefined, all: Object3D[] = [];
  return {
    *build() {
      map = shoreOf(w, level); yield 0.7;
      for (const open of [true, false]) {
        const m = new Mesh(sheet(w, level, open), mat);
        // Before anything else that can be seen through: it hides from above whatever is in the water, and from below what is in the air.
        m.frustumCulled = false; m.renderOrder = -3; m.matrixAutoUpdate = false; made.push(m); scene.add(m);
        if (!open) ashore.push(m);
      }
      down.build(); all = [...made, ...down.all]; yield 1;
    },
    // Whoever moves the sea draws all of it.
    moveWater(y, flow) { if (Math.abs(y - level) < 0.01) { made[0]?.layers.set(flow ? 31 : 0); mirror.moved = !!flow; } },
    frame(f) { pool.inkDrift.value = drift.value; plain.value = f.low; down.frame(f); mirror.draw(f, all); },
    dispose() { for (const m of made) { scene.remove(m); m.geometry.dispose(); } mat.dispose(); mirror.dispose(); down.dispose(); map?.dispose(); },
  };
};
