// Everything built, and whatever else stands on the ground out of boxes: each square of the map in one draw call, with the biggest boxes first, so that the small ones are left out as it gets further off.
import { Box3, BoxGeometry, BufferAttribute, type BufferGeometry, CylinderGeometry, Euler, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Sphere, Vector3 } from 'three';
import { shape } from '../../paintball/patches.ts';
import { animate, sweepRadius } from '../../paintball/scenery.ts';
import { lit, seen } from '../../paintball/shading.ts';
import type { Scene as Shot } from '../../paintball/bake.ts';
import { C } from '../../paintball/look.ts';
import { POLE } from '../../paintball/models.ts';
import type { Box, World } from '../../paintball/world.ts';
import { familyNumber } from './families.ts';
import { isGrowth } from './growth-parts.ts';
import type { Frame, Make } from './layer.ts';
import { STEP, steps, stepsOf } from './level.ts';
import { print } from './print.ts';
import { sculpted } from './sculpt.ts';

/** Metres to a side of the squares, for boxes and for the few that are round. */
const CELL = 96, WIDE = 160;
/** From how far off each size of box is still drawn, the biggest first, on High, Medium and Low. */
const SEEN = { High: [Infinity, 250, 110, 42, 18], Medium: [Infinity, 200, 80, 30, 12], Low: [420, 120, 45, 16, 6] };
/** Which of those sizes one is. Whatever stops people or hides them is there from any distance, and lamps are seen from further off than what is dark. */
function sizeOf(b: Box) {
  const [least, mid, most] = [b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0].sort((p, q) => p - q);
  if (!b.deco && !b.see) return mid <= 0.4 && most < 6 ? 1 : 0;
  if (b.glow) return most <= 0.2 ? 2 : 1;
  // Seams between boards and the like, which are only broken lines from any further off.
  if (mid <= 0.07) return 4;
  if (most <= 0.65 || mid <= 0.14 || mid <= 0.2 && most <= 2.4) return 3;
  if (most <= 1.6 && least <= 0.65 || mid <= 0.45 && most <= 3.5) return 2;
  return mid <= 0.9 || most <= 2 || least <= 0.2 && most <= 3.2 ? 1 : 0;
}
const ROCKS = new Set(['boulder', 'boulder-pile', 'hoodoo', 'sea-arch', 'giant-clam', 'sea-vents', 'coral-garden', 'giant-mushrooms']);
type Kind = 'box' | 'rock' | 'post' | `form ${string}`;
/** What it is drawn as. Walls and all else that is square stay so. */
function kindOf(b: Box): Kind {
  const x = b.x1 - b.x0, y = b.y1 - b.y0, z = b.z1 - b.z0;
  if (b.part && ROCKS.has(b.part.piece) && Math.min(x, y, z) > 0.2) return 'rock';
  // Lamp posts, flagpoles, masts and pipes.
  return !b.rx && !b.rz && !b.glow && Math.abs(x - z) < 0.01 && x >= 0.07 && x <= 0.3 && y > x * 6 ? 'post' : 'box';
}
/** Flat faces about a ball that has been squared off, to fill a box with a stone. */
function stone() {
  const g = new IcosahedronGeometry(1, 1), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], q = v.map(n => Math.sign(n) * Math.min(0.5, Math.abs(n) ** 0.8 * 0.62)); p.setXYZ(i, q[0], q[1], q[2]); }
  g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}
const SHAPES: Record<'box' | 'rock' | 'post', () => BufferGeometry> = { box: () => { const g = new BoxGeometry(1, 1, 1); g.deleteAttribute('uv'); return g; }, rock: stone, post: () => { const g = new CylinderGeometry(0.55, 0.55, 1, 7); g.deleteAttribute('uv'); return g; } };

/** `also` is the ink that lies on top of it plus one, or 0, then 1 for a lamp, 2 for what is laid on something else and 3 for the rock of a cave, with 4 more for each step it is drawn up (level.ts), and how far the wind moves its bottom and its top. */
const VERTEX = `
attribute vec4 also;
flat varying vec2 vAlso;
uniform float drift, breeze;`, BEND = `
if (also.z + also.w > 0. && breeze > 0. && drift > 0.) {
  // As the wind in paintball/shading.ts goes, turned back into the box's own unit cube.
  vec3 o = instanceMatrix[3].xyz; float wave = dot(o.xz, vec2(.23, .11)) - drift * 1.8, gust = sin(wave) + .36 * sin(wave * 1.65 + o.y * .8 - drift);
  vec3 by = vec3(.115, 0., .047) * gust * mix(also.z, also.w, position.y + .5) * min(1., drift) * breeze;
  transformed += vec3(dot(instanceMatrix[0].xyz, by) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, by) / dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, by) / dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz));
}`, SENT = `
float steps = floor(also.y * 255. / 4. + .1); vAlso = vec2(also.x * 255., also.y * 255. - steps * 4.);
// Trims stand a centimetre proud of what they are on, which is too little to tell apart from across the island. So they are drawn a thousandth nearer than they are.
gl_Position.z += projectionMatrix[3][2] * (steps * ${STEP} + (vAlso.y > 1.5 && vAlso.y < 2.5 ? .0007 : 0.));`, INKS = `
if (vAlso.y > .5 && vAlso.y < 1.5) { glows = 1.; A = mix(A, vec3(1., .85, .5), .55 * inkAir.w); B = A; lit = 0.; }
else if (vAlso.y > 2.5) {
  // Rock that no sun gets to: hewn into facets, with a layer of another stone here and there, all of it in shade but no two pieces next to each other alike.
  float near = 1. - smoothstep(30., 60., vInkFar), flat_ = step(.6, abs(vN.y)), y = vInkAt.y + (vn(vInkAt.xz * .3) - .5) * 1.3;
  vec2 p = mix(vec2(dot(vInkAt.xz, abs(vN.zx)) + (vInkAt.x + vInkAt.z) * .13, vInkAt.y * 1.25), vInkAt.xz * .8, flat_) * .62; p += (vec2(vn(p * 1.3), vn(p * 1.3 + 19.)) - .5) * .25;
  vec2 i = floor(p), best = vec2(9.), who = vec2(0.);
  for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) { vec2 q = i + vec2(a, b), o = q + .15 + .7 * vec2(h1(q), h1(q + 41.)) - p; float d = abs(o.x + o.y * .35) * .9 + abs(o.y - o.x * .2); if (d < best.x) { best = vec2(d, best.x); who = q; } else best.y = min(best.y, d); }
  float k = h1(who + 7.), layer = h1(vec2(floor(y / 1.15), 5.)) * (1. - flat_);
  B = mix(B, A, near * (k > .74 ? .3 : k > .42 ? .13 : 0.)); B *= 1. - near * (k < .16 ? .16 : 0.);
  B = mix(B, B * (layer > .82 ? 1.16 : .84), near * step(.62, layer));
  // Where one was struck off the next.
  float gap = best.y - best.x, a_ = clamp(fwidth(gap), .004, .05); B *= 1. - .14 * near * (1. - smoothstep(.035 - a_, .035 + a_, gap));
}
else if (vAlso.x > .5 && vN.y > .6) { int cover = int(vAlso.x - .5); A = inkA(cover); B = inkB(cover); }`;

type Lot = { mesh: InstancedMesh; /** How many there are of each size and every bigger one. */ upTo: number[]; box: Box3; x: number; y: number; z: number; r: number };
const known = new Map<string, number>();
const inkOf = (c: string) => { let n = known.get(c); if (n === undefined) known.set(c, n = familyNumber(c)); return n; };

/** Only boxes this layer draws. */
const ours = (b: Box) => !!b.form || !b.hide && !b.rough && !b.outline && !b.axle && !isGrowth(b);
/** What flags fly from, which no level has among its boxes. */
const poles = (flags: World['flags']) => flags.map(({ x, y, z }): Box => ({ x0: x - 0.08, y0: y, z0: z - 0.08, x1: x + 0.08, y1: y + POLE, z1: z + 0.08, c: C.cream }));
/** Wholly in the ground, where nobody ever sees it, as a tenth of them are. */
function buried(b: Box, { w, d, h }: World['terrain']) {
  if (b.rx || b.ry || b.rz) return false;
  const x0 = Math.floor(b.x0 + w / 2), x1 = Math.ceil(b.x1 + w / 2), z0 = Math.floor(b.z0 + d / 2), z1 = Math.ceil(b.z1 + d / 2); if (x0 < 0 || z0 < 0 || x1 > w || z1 > d) return false;
  for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) if (h[z * w + x] < b.y1) return false;
  return true;
}
/** Whether it is the rock of a cave: a sheet of its walls, or the roof left over what was dug out. */
function hewn(b: Box, { w, d, h, lie }: World['terrain']) {
  if (b.glow || b.rx || b.ry || b.rz || !lie) return false;
  const c = Math.floor((b.z0 + b.z1) / 2 + d / 2) * w + Math.floor((b.x0 + b.x1) / 2 + w / 2);
  // Its walls are eight centimetres thick and whole metres long (paintball/pieces/caves.ts).
  const x = b.x1 - b.x0, z = b.z1 - b.z0, long = Math.max(x, z);
  if (b.deco) return Math.abs(Math.min(x, z) - 0.08) < 1e-4 && Math.abs(long - Math.round(long)) < 1e-4 && lie[c] - h[c] > 1;
  return !b.part && lie[c] - h[c] > 2.2 && b.y0 > h[c] + 1.7 && b.y0 < lie[c];
}
function* lots(boxes: readonly Box[], ground: World['terrain'], mat: MeshLambertMaterial, up: ReadonlyMap<Box, number>): Generator<number, Lot[]> {
  const cells = new Map<string, [Kind, Box[][]]>(), out: Lot[] = [];
  for (const b of boxes) {
    if (!ours(b) || !b.form && buried(b, ground)) continue;
    const kind = b.form ? `form ${b.form.name}` as const : kindOf(b), S = kind === 'box' ? CELL : WIDE, k = `${kind} ${Math.floor((b.x0 + b.x1) / 2 / S)} ${Math.floor((b.z0 + b.z1) / 2 / S)}`;
    let l = cells.get(k); if (!l) cells.set(k, l = [kind, [[], [], [], [], []]]);
    l[1][b.form ? 0 : sizeOf(b)].push(b);
  }
  yield 0.2;
  const m = new Matrix4(), q = new Quaternion(), e = new Euler(), at = new Vector3(), s = new Vector3();
  let n = 0;
  for (const [kind, sizes] of cells.values()) {
    const all = sizes.flat(), form = kind.startsWith('form ') ? sculpted(kind.slice(5)) : null, g = form ?? SHAPES[kind as keyof typeof SHAPES](), mesh = new InstancedMesh(g, mat, all.length), a = mesh.instanceMatrix.array as Float32Array, ink = new Uint8Array(all.length), also = new Uint8Array(all.length * 4);
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    all.forEach((b, i) => {
      const w = b.x1 - b.x0, h = b.y1 - b.y0, d = b.z1 - b.z0, x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2, z = (b.z0 + b.z1) / 2;
      // A sculpture is in metres about the middle of its bottom.
      if (b.form) { m.makeRotationY(-b.form.turn * Math.PI / 2).setPosition(x, b.y0, z).toArray(a, i * 16); x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); z0 = Math.min(z0, b.z0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); z1 = Math.max(z1, b.z1); }
      else if (b.rx || b.ry || b.rz) { m.compose(at.set(x, y, z), q.setFromEuler(e.set(b.rx ?? 0, b.ry ?? 0, b.rz ?? 0, b.xFirst ? 'ZYX' : 'XYZ')), s.set(w, h, d)).toArray(a, i * 16); const r = Math.hypot(w, h, d) / 2; x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); z0 = Math.min(z0, z - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); z1 = Math.max(z1, z + r); }
      else { const o = i * 16; a.fill(0, o, o + 16); a[o] = w; a[o + 5] = h; a[o + 10] = d; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1; x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); z0 = Math.min(z0, b.z0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); z1 = Math.max(z1, b.z1); }
      ink[i] = inkOf(b.c);
      const sway = b.breeze ?? 0, [low, high] = typeof sway === 'number' ? [sway, sway] : sway;
      also[i * 4] = b.top ? inkOf(b.top) + 1 : 0; also[i * 4 + 1] = (b.glow ? 1 : hewn(b, ground) ? 3 : b.deco && !b.ry && !b.rx && !b.rz ? 2 : 0) + 4 * (up.get(b) ?? 0); also[i * 4 + 2] = low * 255; also[i * 4 + 3] = high * 255;
    });
    if (!form) g.setAttribute('ink', new InstancedBufferAttribute(ink, 1)); g.setAttribute('also', new InstancedBufferAttribute(also, 4, true));
    mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    const x = (x0 + x1) / 2, y = (y0 + y1) / 2, z = (z0 + z1) / 2, r = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 0.2; mesh.boundingSphere = new Sphere(new Vector3(x, y, z), r);
    let to = 0;
    out.push({ mesh, upTo: sizes.map(l => to += l.length), box: new Box3(new Vector3(x0, y0, z0), new Vector3(x1, y1, z1)), x, y, z, r });
    if (++n % 4 === 0) yield 0.2 + 0.8 * n / cells.size;
  }
  return out;
}

export const built: Make = c => {
  const { scene, w, cam, sun } = c, more = { key: 'built', uniforms: { drift: seen.drift, breeze: seen.breeze }, vertex: VERTEX, bend: BEND, sent: SENT, fragment: 'flat varying vec2 vAlso;', inks: INKS };
  const mat = print('each', { more }), all: Lot[] = [];
  /** What is here for this match alone, and what of it moves. */
  let up: ReadonlyMap<Box, number> = new Map(), drawn: readonly Box[] = [], guests: Lot[] = [], from: World | null = null, moving: { mesh: Mesh; pose(t: number): void; r: number }[] = [], ride: MeshLambertMaterial | undefined;
  /** What was here already and may touch what has come. */
  const near = (come: readonly Box[]) => {
    const cells = new Set<string>(), CELLS = 16;
    for (const b of come) for (let i = Math.floor((b.x0 - 1) / CELLS); i <= (b.x1 + 1) / CELLS; i++) for (let k = Math.floor((b.z0 - 1) / CELLS); k <= (b.z1 + 1) / CELLS; k++) cells.add(`${i} ${k}`);
    return drawn.filter(b => { for (let i = Math.floor(b.x0 / CELLS); i <= b.x1 / CELLS; i++) for (let k = Math.floor(b.z0 / CELLS); k <= b.z1 / CELLS; k++) if (cells.has(`${i} ${k}`)) return true; return false; });
  };
  const add = (l: Lot[]) => { for (const { mesh } of l) scene.add(mesh); }, drop = (l: Lot[]) => { for (const { mesh } of l) { scene.remove(mesh); mesh.geometry.dispose(); mesh.dispose(); } };
  const still = () => { for (const { mesh } of moving) { scene.remove(mesh); mesh.geometry.dispose(); } moving = []; };
  function show(l: Lot, f: Frame, seen: readonly number[]) {
    const d = l.box.distanceToPoint(cam.position);
    // The shadows of the whole island are drawn once, from all but the smallest. Those near by are drawn from what is out of the picture too, so it is always known how many there are to draw.
    let n = sun.shadow.needsUpdate ? l.upTo[2] : 0; for (let i = 0; i < seen.length; i++) if (d < seen[i]) n = Math.max(n, l.upTo[i]);
    l.mesh.count = n; l.mesh.visible = n > 0 && !f.hidden(l.x, l.y, l.z, l.r);
  }
  return {
    *build() { const of = w.boxes.filter(ours), laid = steps(of); let s = laid.next(); while (!s.done) { yield s.value * 0.1; s = laid.next(); } up = s.value; drawn = of;
      const it = lots([...w.boxes, ...poles(w.flags)], w.terrain, mat, up); let r = it.next(); while (!r.done) { yield 0.1 + r.value * 0.9; r = it.next(); } all.push(...r.value); add(r.value); },
    guests(now, shots: readonly Shot[]) {
      if (now !== from) {
        from = now; drop(guests);
        const come = now.under ? now.boxes.slice(now.under.boxes.length) : [];
        const about = near(come), known = new Map(about.map(b => [b, up.get(b) ?? 0])), order = steps([...about, ...come.filter(ours)], known); let s = order.next(); while (!s.done) s = order.next();
        const laid = s.value, it = lots(now.under ? [...come, ...poles(now.flags.slice(now.under.flags.length))] : [], now.terrain, mat, laid); let r = it.next(); while (!r.done) r = it.next();
        add(guests = r.value); c.reshade();
      }
      still();
      for (const part of shots.flatMap(s => s.wheels)) {
        if (!ride) { ride = lit(new MeshLambertMaterial({ vertexColors: true })); ride.defines = { ...ride.defines, STEPPED: 1 }; }
        const g = shape(part); g.setAttribute('up', new BufferAttribute(stepsOf(part), 1));
        const mesh = new Mesh(g, ride), pose = animate(mesh, part.motion);
        mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; scene.add(mesh); pose(0); mesh.updateMatrix(); moving.push({ mesh, r: sweepRadius(mesh, part.motion), pose });
      }
    },
    frame(f) {
      const far = SEEN[f.low ? 'Low' : f.level === 'Medium' ? 'Medium' : 'High'];
      for (const l of all) show(l, f, far);
      for (const l of guests) show(l, f, far);
      for (const { mesh, pose, r } of moving) { const p = mesh.position; if ((mesh.visible = !f.hidden(p.x, p.y, p.z, r) && p.distanceTo(cam.position) < 320)) pose(seen.drift.value); }
    },
    dispose() { drop(all); drop(guests); still(); ride?.dispose(); mat.dispose(); },
  };
};
