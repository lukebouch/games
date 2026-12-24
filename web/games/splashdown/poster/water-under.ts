// What there is to see in the water itself, for whoever is in it: the water behind everything in flat bands, shafts of light cut from paper, specks that drift by, the line of the surface across the lens, and the pools in the floors of dry rooms.
import { BackSide, BufferAttribute, BufferGeometry, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Points, ShaderMaterial, SphereGeometry } from 'three';
import { ABOVE, BELOW, CROSSING, sea } from '../../paintball/sea.ts';
import { pools } from '../../paintball/underwater.ts';
import type { Ctx, Frame } from './layer.ts';
import { INK, NOISE, PRINT, uniforms } from './press.ts';
import { WATER, wet } from './water-ink.ts';

/** Shafts to a side of the square of them round the eye, metres from one to the next, and how many specks there are. */
const SIDE = 7, APART = 8, MOTES = 220;
const LIT = `${NOISE}\n${INK}\n${PRINT}\n${WATER}`, END = '\n#include <colorspace_fragment>\n}';

/** Past everything, as far as the eye can see in it. */
const backdrop = () => new Mesh(new SphereGeometry(1, 24, 12), new ShaderMaterial({
  side: BackSide, depthWrite: false, uniforms: { ...uniforms(), ...wet() },
  vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
  fragmentShader: `varying vec3 d;\n${LIT}\nvoid main() { if (!seaBelow()) discard; gl_FragColor = vec4(asLight(inkDeep(normalize(d))), 1.);${END}`,
}));

/** They stand where they are as the eye goes by, slanted as the sun is through the surface, and sway a little. */
function shafts() {
  const g = new InstancedBufferGeometry(), n = new Float32Array(SIDE * SIDE * 2);
  g.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < SIDE * SIDE; i++) { n[i * 2] = i % SIDE - (SIDE - 1) / 2; n[i * 2 + 1] = Math.floor(i / SIDE) - (SIDE - 1) / 2; }
  g.setAttribute('cell', new InstancedBufferAttribute(n, 2)); g.instanceCount = SIDE * SIDE;
  return new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, uniforms: { ...uniforms(), ...wet() },
    vertexShader: `attribute vec2 cell;
varying vec2 u;
varying vec3 vAt;
${NOISE}
${WATER.slice(0, WATER.indexOf('uniform highp mat3 seaLens'))}
uniform float inkDrift;
void main() {
  vec2 i = floor(seaEye.xz / ${APART}. + .5) + cell; float r = h1(i), s = h1(i + 41.);
  vec2 top = (i + (vec2(s, h1(i + 13.)) - .5) * .8) * ${APART}. + .7 * sin(inkDrift * .22 + r * 40.);
  // Bent as it goes in, so never far from straight down.
  vec3 way = normalize(vec3(seaSun.x * .6, max(.7, seaSun.y), seaSun.z * .6)), foot = vec3(top.x, seaLevel, top.y) - way * (9. + 9. * s), at = vec3(top.x, seaLevel - .02, top.y);
  vec3 p = mix(foot, at, position.y), side = normalize(cross(way, p - seaEye));
  vec2 off = at.xz - seaEye.xz; float edge = max(abs(off.x), abs(off.y)) / ${(SIDE - 1) / 2 * APART}.;
  // Narrower to nothing at the edge of the square and close by, not fainter: paper is there or it isn't.
  float wide = (.5 + 1.9 * r * r) * (1. - smoothstep(.75, 1., edge)) * smoothstep(1.2, 4.5, length(off));
  p += side * position.x * wide * mix(1.5, 1., position.y);
  u = position.xy; vAt = p;
  bool shown = s > .3 && wide > .02 && seaCovers(at.xz) && seaDay > .02;
  gl_Position = shown ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(2., 2., 2., 1.);
}`,
    fragmentShader: `varying vec2 u;
varying vec3 vAt;
${LIT}
void main() {
  // Three lengths of it, each fainter, with slanted ends.
  float y = u.y + u.x * .06, k = y < .04 ? 0. : y < .28 ? .05 : y < .6 ? .09 : .14;
  k += abs(u.x) < .2 && y > .45 ? .06 : 0.;
  if (k <= 0. || !seaBelow() || seaInRoom(vAt)) discard;
  gl_FragColor = vec4(asLight(mix(inkSea[0], inkFoam, .5)), k * (.5 + .5 * inkAir.y) * seaOpen);${END}`,
  }));
}

/** Few and round, in a box of water that goes along with the eye. At night some of them shine. */
function motes() {
  const at = new Float32Array(MOTES * 3), g = new BufferGeometry();
  for (let i = 0; i < MOTES; i++) { at[i * 3] = i * 0.8191725 % 1; at[i * 3 + 1] = i * 0.6710436 % 1; at[i * 3 + 2] = i * 0.5497005 % 1; }
  g.setAttribute('position', new BufferAttribute(at, 3));
  return new Points(g, new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...uniforms(), ...wet(), size: { value: 600 } },
    vertexShader: `uniform float size, inkDrift;
flat varying float vSpark;
${WATER.slice(0, WATER.indexOf('uniform highp mat3 seaLens'))}
void main() {
  float key = fract(dot(position, vec3(71.3, 133.1, 297.7))), other = fract(key * 57.3);
  vec3 side = vec3(17., 11., 17.), p = position * side + inkDrift * vec3(.09, -.028, .06) + .3 * sin(inkDrift * vec3(.31, .23, .27) * (.6 + key) + key * 40.);
  p = seaEye + mod(p - seaEye, side) - side * .5;
  vec3 off = p - seaEye; float far = length(off), edge = max(abs(off.x) / side.x, max(abs(off.y) / side.y, abs(off.z) / side.z)) * 2.;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  float wide = size * (.012 + .02 * other * other) * (1. - smoothstep(.7, 1., edge)) / max(.1, gl_Position.w);
  gl_PointSize = min(wide, 14.);
  vSpark = step(.5, seaNight) * step(.55, key);
  if (wide < 1.3 || far < .7 || p.y > seaRoof(p.xz) - .05 || !seaCovers(p.xz) || seaInRoom(p)) gl_Position = vec4(2., 2., 2., 1.);
}`,
    fragmentShader: `flat varying float vSpark;\n${LIT}\nvoid main() { if (length(gl_PointCoord - .5) > .5) discard; gl_FragColor = vec4(asLight(vSpark > .5 ? inkFoam : mix(inkSea[1], inkSea[0], .6)), vSpark > .5 ? .9 : .5);${END}`,
  }));
}

/** Where the surface cuts across the lens: a crisp pale line, and a band of darker water under it. */
const waterline = () => new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false, uniforms: { ...uniforms(), ...wet() },
  vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `${LIT}
void main() {
  vec3 p = seaEye + seaLens * vec3(gl_FragCoord.xy, 1.);
  float over = p.y - seaRoof(p.xz); vec2 q = (seaLens * vec3(gl_FragCoord.xy, 1.)).xz;
  float wave = .0011 * sin(q.x * 60. + inkDrift * 1.3) * sin(q.y * 47. - inkDrift);
  if (over > .0032 + wave || over < -.012 + wave * 3. || !seaCovers(p.xz)) discard;
  bool line = over > -.0012 + wave;
  gl_FragColor = vec4(asLight(line ? inkFoam : inkSea[2] * .8), line ? 1. : .55);${END}`,
}));

/** The way in from the water to a dry room, or out of it. */
const way = (g: BufferGeometry) => new Mesh(g, new ShaderMaterial({
  transparent: true, depthWrite: false, side: DoubleSide, uniforms: { ...uniforms(), ...wet() },
  vertexShader: 'varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 at;\n${LIT}
void main() {
  vec3 ray = at - seaEye; float far = length(ray), net = inkNet(at.xz * 1.1), aa = fwidth(net) + 1e-4; ray /= far;
  bool room = ray.y < 0.;
  vec3 c = mix(room ? inkSea[1] : inkSea[0], inkFoam, 1. - smoothstep(-aa, aa, net - .09));
  float t = inkLost(seaRun(ray, far));
  gl_FragColor = vec4(asLight(room ? c : mix(c, inkDeep(ray), t)), room ? .8 : .85);${END}`,
}));

export function under({ scene, w, cam }: Ctx) {
  const back = backdrop(), beams = shafts(), specks = motes(), line = waterline(), all: (Mesh | Points)[] = [back, beams, specks, line];
  let door: Mesh | undefined;
  back.renderOrder = -900; beams.renderOrder = 4; specks.renderOrder = 4; line.renderOrder = 9;
  return {
    all,
    build() {
      const g = pools(w);
      if (g) { all.push(door = way(g)); door.renderOrder = 3; }
      for (const m of all) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; scene.add(m); }
    },
    frame(f: Frame) {
      const mode = sea.mode.value;
      back.visible = mode !== ABOVE; beams.visible = mode !== ABOVE && !f.low; specks.visible = mode === BELOW; line.visible = mode === CROSSING;
      if (door) door.visible = mode !== ABOVE;
      (specks.material as ShaderMaterial).uniforms.size.value = f.height / 2 * cam.projectionMatrix.elements[5];
      specks.geometry.setDrawRange(0, f.low || f.calm ? MOTES / 3 : MOTES);
    },
    dispose() { for (const m of all) { scene.remove(m); m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } },
  };
}
