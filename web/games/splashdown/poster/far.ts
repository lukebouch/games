// The country beyond the edge of the map: islands, cities and mountains kilometres off, as sheets of paper that pale one behind another. What sails and flies about them is drawn by horizon/, with `movers`.
import { BufferAttribute, BufferGeometry, Color, Mesh, type MeshLambertMaterial } from 'three';
import type { Baked } from '../../paintball/bake.ts';
import { farShape } from '../../paintball/far/look.ts';
import { GLASS, GLOW, LAVA } from '../../paintball/far/sheet.ts';
import { FAMILIES, familyOf } from './families.ts';
import type { Make } from './layer.ts';
import { INK } from './press.ts';
import { print } from './print.ts';

const srgb = (n: number) => (n <= 0.0031308 ? n * 12.92 : 1.055 * n ** (1 / 2.4) - 0.055);
const known = new Map<number, number>();
/** The number of the family that prints a colour, given as seen and in 255ths. */
function inkOf(r: number, g: number, b: number) { const k = r << 16 | g << 8 | b; let n = known.get(k); if (n === undefined) known.set(k, n = FAMILIES.indexOf(familyOf(r / 255, g / 255, b / 255))); return n; }

/** `made` is what it is made of (paintball/far/sheet.ts) and how much sun gets there. */
const INKS = `
int kind = int(vMade.x + .5);
lit *= vMade.y; on = inkOn(lit, vN);
if (kind == ${GLOW} || kind == ${LAVA}) glows = 1.;
// By night there is a light in one window or another.
if (kind == ${GLASS} && inkAir.w > .5 && abs(vN.y) < .6) {
  vec2 p = vec2(dot(vInkAt.xz, vec2(vN.z, -vN.x)), vInkAt.y) / vec2(9., 11.), w = fwidth(p);
  float pane = mix(step(.7, h1(floor(p) + 5.)) * step(.3, fract(p.x)) * step(.35, fract(p.y)), .16, smoothstep(.3, .8, max(w.x, w.y)));
  A = mix(A, vec3(1., .85, .5), pane); B = mix(B, vec3(1., .85, .5), pane); glows = pane;
}`;
const fragment = 'flat varying vec2 vMade;';

/** For what moves out there, drawn with Boxes whose `light` is what a face is made of, how open it is and how much sun it gets. */
export function movers(): MeshLambertMaterial {
  const m = print('each', { miles: true, more: { key: 'movers', vertex: `attribute vec4 light;\nflat varying vec2 vMade;\n${INK}`, sent: 'vInk = float(family(instanceColor)); vMade = light.xz;', fragment, inks: INKS } });
  m.userData.shapes = true;
  return m;
}

export const far: Make = ({ scene, b, ashore }) => {
  const made: Mesh[] = [], mat = print('land', { more: { key: 'far', vertex: 'attribute vec4 light;\nflat varying vec2 vMade;', sent: 'vMade = vec2(light.x * 255., light.z);', fragment, inks: INKS } });
  // By which horizon/ knows them, and what to draw its own with.
  mat.userData.ultra = { kind: 'far', sky: new Color() }; mat.userData.movers = movers;
  const add = (g: BufferGeometry, ink: (i: number) => number) => {
    const n = g.getAttribute('position').count, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = ink(i);
    g.setAttribute('ink', new BufferAttribute(a, 1));
    const m = new Mesh(g, mat); m.matrixAutoUpdate = false; m.renderOrder = 1; made.push(m); ashore.push(m); scene.add(m);
  };
  const land = ({ pos, nor, col, idx }: Baked) => {
    if (!idx.length) return;
    const g = new BufferGeometry(), light = new Uint8Array(pos.length / 3 * 4).fill(255); for (let i = 0; i < light.length; i += 4) light[i] = 0;
    g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 4, true)); g.setAttribute('light', new BufferAttribute(light, 4, true)); g.setIndex(new BufferAttribute(idx, 1)); g.computeBoundingSphere();
    const c = (i: number) => Math.round(srgb(col[i] / 65535) * 255);
    add(g, i => inkOf(c(i * 4), c(i * 4 + 1), c(i * 4 + 2)));
  };
  return {
    *build() {
      const { parts, trees = [], far: out = [] } = b.vista, all = parts.length + trees.length + out.length; let n = 0;
      for (const p of [...parts, ...trees]) { land(p); yield ++n / all; }
      for (const f of out) { const g = farShape(f); g.deleteAttribute('tint'); add(g, i => inkOf(f.tint[i * 4], f.tint[i * 4 + 1], f.tint[i * 4 + 2])); yield ++n / all; }
    },
    dispose() { for (const m of made) { scene.remove(m); m.geometry.dispose(); } mat.dispose(); },
  };
};
