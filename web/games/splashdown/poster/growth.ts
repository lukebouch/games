// Trees, bushes and all else that grows, drawn anew in paper (growth-shapes.ts) in the place of its boxes, and what grows underfoot (growth-under.ts).
import { BackSide, type BufferGeometry, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Sphere, Vector3 } from 'three';
import { inside } from '../../../engine/bake.ts';
import { seen } from '../../../engine/shading.ts';
import type { Box } from '../../../engine/world.ts';
import { cutOut, type Fine, type Prim, PRIMS } from './growth-shapes.ts';
import { capped, plantsOf, primOf, type Plant } from './growth-parts.ts';
import { under } from './growth-under.ts';
import { familyNumber } from './families.ts';
import type { Frame, Make } from './layer.ts';
import { type More, print } from './print.ts';

export { isGrowth } from './growth-parts.ts';

/** Its leaves and its fruit have inks of its own, wind goes through them, and snow lies on them. */
const PAPER: More = {
  key: 'growth', uniforms: { drift: seen.drift, breeze: seen.breeze },
  vertex: 'attribute vec2 own;\nuniform float drift, breeze;\nflat varying float vOwn;',
  bend: `vOwn = ink > 254.5 ? own.x : ink > 253.5 ? own.y : -1.;
if (vOwn >= 0. && breeze > 0.) {
  mat3 im = mat3(instanceMatrix);
  vec3 foot = instanceMatrix[3].xyz, over = im * transformed;
  float wave = dot(foot.xz + over.xz * .6, vec2(.23, .11)) - drift * 1.6;
  // Box pieces are centred, so their lower vertices have negative heights. Keep the bend bounded on both sides.
  vec3 blow = vec3(.15, 0., .062) * (sin(wave) + .36 * sin(wave * 1.65 + over.y * .5 - drift)) * over.y / (abs(over.y) + 3.) * min(1., drift) * breeze;
  transformed += vec3(dot(im[0], blow) / dot(im[0], im[0]), dot(im[1], blow) / dot(im[1], im[1]), dot(im[2], blow) / dot(im[2], im[2]));
}`,
  fragment: 'flat varying float vOwn;',
  inks: `if (vOwn >= 0.) {
  A = inkA(int(vOwn + .5)); B = inkB(int(vOwn + .5));
  A = mix(A, mix(A, inkHot, .16), step(.66, vn(vInkAt.xz * 1.1 + vInkAt.y * 1.1)) * (1. - smoothstep(50., 90., vInkFar)));
}
if (inkAir.z > 0.) { float s = step(1.02 - .6 * inkAir.z, vN.y + (vOwn >= 0. ? .16 : 0.) + (vn(vInkAt.xz * 1.7 + vInkAt.y) - .5) * .3); A = mix(A, inkPaper, s); B = mix(B, inkPaperShade, s); }`,
};
/** How far off a thing so high is drawn in full, and then somewhat plainer, in metres. */
const NEAR = (high: number) => Math.min(64, 12 + 3.4 * high), MID = (high: number) => Math.min(170, 26 + 8 * high);
/** How much further it has to go before it is drawn plainly again, so that nobody on the line has it flicker. */
const SLACK = 1.12;
/** What is low isn't drawn from further off than this. Nobody can tell who is in it from there. */
const LOW = 1.9, LOW_SEEN = 330;
/** They are sorted out again once the eye has gone so far, in metres, or has turned so much, in radians. */
const GONE = 1.5, TURNED = 0.07;

/** One way of a kind: its three meshes, and everything there is of it. */
type Kind = { meshes: InstancedMesh[]; n: number[]; of: Plant[]; mats: Float32Array; inks: Uint8Array; at: Uint8Array };

export const growth: Make = c => {
  const { scene, w, cam } = c, mat = print('each', { more: PAPER }), thin = print('each', { sided: true, more: PAPER }), cast = new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    // The far side of a crown throws the same shadow, and none on the crown itself, which is cut a little differently.
    hull = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: BackSide });
  const kinds: Kind[] = [], casters: InstancedMesh[] = [], simple: { near: InstancedMesh; far: InstancedMesh; at: Vector3; r: number }[] = [], geos: BufferGeometry[] = [], m = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), s = new Vector3();
  const floor = under(c, w);
  let last: { x: number; y: number; z: number; dir: Vector3; fov: number; low: boolean } | null = null;

  function* trees() {
    const by = new Map<string, Plant[]>();
    for (const p of plantsOf(w)) { const k = `${p.kind}/${p.way}`, l = by.get(k); if (l) l.push(p); else by.set(k, [p]); }
    let done = 0;
    for (const [k, of] of by) {
      const [kind, way] = k.split('/'), n = of.length, mats = new Float32Array(n * 16), inks = new Uint8Array(n * 2), sided = kind === 'coconut-palm' || kind === 'bracken';
      of.forEach((p, i) => { m.compose(v.set(p.x, p.y, p.z), q.setFromEuler(e.set(0, p.turn, 0)), s.set(p.wide, p.tall, p.wide)).toArray(mats, i * 16); inks[i * 2] = p.leaf; inks[i * 2 + 1] = p.spot; });
      const meshes = ([0, 1, 2] as Fine[]).map(fine => {
        const g = cutOut(kind, +way, fine), mesh = new InstancedMesh(g, sided ? thin : mat, n); geos.push(g);
        g.setAttribute('own', new InstancedBufferAttribute(new Uint8Array(n * 2), 2)); mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; scene.add(mesh);
        return mesh;
      });
      kinds.push({ meshes, n: [0, 0, 0], of, mats, inks, at: new Uint8Array(n).fill(9) });
      // Their shadows are drawn once for all, from the plainer cut, which only shows itself for that.
      const caster = new InstancedMesh(meshes[1].geometry, sided ? cast : hull, n); caster.instanceMatrix = new InstancedBufferAttribute(mats, 16); caster.castShadow = true; caster.frustumCulled = false; caster.matrixAutoUpdate = false; caster.visible = false; casters.push(caster); scene.add(caster);
      yield ++done / by.size * 0.7;
    }
  }
  /** Some ivy in the level hangs down past the foot of its cliff, or out in front of it, and only what has something behind it is drawn. */
  const clings = (b: Box) => { const x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2, z = (b.z0 + b.z1) / 2; return [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].some(([i, k]) => inside(w, x + i, y, z + k)); };
  /** What is drawn box by box, in squares of the map. */
  function* rest() {
    const CELL = 96, cells = new Map<string, Box[]>();
    for (const b of capped(w.boxes)) { const p = primOf(b); if (p && (b.part!.piece !== 'ivy' || clings(b))) { const k = `${p[0]}/${Math.floor(b.x0 / CELL)}/${Math.floor(b.z0 / CELL)}`, l = cells.get(k); if (l) l.push(b); else cells.set(k, [b]); } }
    const cut = Object.fromEntries(Object.entries(PRIMS).map(([k, make]) => [k, [make(false), make(true)]])) as Record<Prim, BufferGeometry[]>;
    geos.push(...Object.values(cut).flat());
    let done = 0;
    for (const [k, l] of cells) {
      const prim = k.split('/')[0] as Prim, near = new InstancedMesh(cut[prim][0].clone(), prim === 'blade' ? thin : mat, l.length), far = new InstancedMesh(cut[prim][1].clone(), near.material, l.length);
      const ink = new InstancedBufferAttribute(new Uint8Array(l.length).fill(255), 1), own = new InstancedBufferAttribute(Uint8Array.from(l.flatMap(b => [familyNumber(b.c), 0])), 2);
      l.forEach((b, i) => {
        const grow = primOf(b)![1], x = b.x1 - b.x0, y = b.y1 - b.y0, z = b.z1 - b.z0;
        q.setFromEuler(e.set(b.rx ?? 0, b.ry ?? 0, b.rz ?? 0, b.xFirst ? 'ZYX' : 'XYZ')); s.set(x * grow, y * (prim !== 'ball' ? 1 : b.part!.piece === 'tulip-rows' ? 1.7 : grow), z * grow);
        // A can and a blade go along whichever way it is longest.
        if (prim === 'can' && Math.max(x, z) > y * 1.6 && Math.min(x, z) < Math.max(x, z) * 0.7 || prim === 'blade' && Math.max(x, z) > y * 3) {
          const flat = prim === 'blade', long = x > z; q.multiply(new Quaternion().setFromEuler(new Euler(long ? 0 : Math.PI / 2, 0, long ? -Math.PI / 2 : 0)));
          if (flat && !long) q.multiply(new Quaternion().setFromAxisAngle(v.set(0, 1, 0), Math.PI / 2));
          s.set(flat ? 1 : long ? y * grow : x * grow, long ? x : z, (long ? z : flat ? x : y) * grow);
        }
        // A blade is as wide as its box, whichever of its sides that is.
        else if (prim === 'blade') { if (x > z) q.multiply(new Quaternion().setFromAxisAngle(v.set(0, 1, 0), Math.PI / 2)); s.set(1, y, Math.max(x, z) * grow); }
        near.setMatrixAt(i, m.compose(v.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2), q, s));
      });
      near.computeBoundingSphere(); far.instanceMatrix = near.instanceMatrix; far.boundingSphere = near.boundingSphere; const ball = near.boundingSphere as Sphere;
      for (const o of [near, far]) { o.geometry.setAttribute('ink', ink); o.geometry.setAttribute('own', own); o.receiveShadow = true; o.castShadow = prim !== 'blade' && o === far; o.matrixAutoUpdate = false; geos.push(o.geometry); scene.add(o); }
      simple.push({ near, far, at: ball.center, r: ball.radius });
      if (++done % 6 === 0) yield 0.7 + 0.3 * done / cells.size;
    }
  }

  const across = new Vector3(), side = [new Vector3(), new Vector3()], look = new Vector3(), up = new Vector3();
  /** Whether it is within the left and the right of the picture, right way up or as a lake shows it. */
  const beside = (x: number, y: number, z: number, r: number) => { for (const n of side) if (n.x * x + n.y * y + n.z * z < -r && n.x * x - n.y * y + n.z * z < -r) return true; return false; };
  function sort(f: Frame) {
    const p = cam.position; cam.getWorldDirection(look);
    if (last && last.low === f.low && Math.abs(last.fov - cam.fov) < 0.5 && Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) < GONE && look.angleTo(last.dir) < TURNED) return;
    if (!last) last = { x: 0, y: 0, z: 0, dir: new Vector3(), fov: 0, low: false };
    last.x = p.x; last.y = p.y; last.z = p.z; last.dir.copy(look); last.fov = cam.fov; last.low = f.low;
    // With room to spare for turning until it is done again.
    const half = Math.min(1.5, Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) + TURNED * 1.3), k = f.low ? 0.45 : 40 / Math.max(28, cam.fov) + 0.25;
    across.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1);
    side[0].copy(look).multiplyScalar(Math.sin(half)).addScaledVector(across, Math.cos(half)); side[1].copy(look).multiplyScalar(Math.sin(half)).addScaledVector(across, -Math.cos(half));
    for (const g of kinds) {
      g.n[0] = g.n[1] = g.n[2] = 0;
      for (let i = 0; i < g.of.length; i++) {
        const t = g.of[i], dx = t.x - p.x, dy = t.y + t.high / 2 - p.y, dz = t.z - p.z, d = Math.hypot(dx, dy, dz), r = Math.max(t.high * 0.6, t.r) + GONE;
        if (d > r + 2 && (beside(dx, dy, dz, r) || t.high < LOW && d > LOW_SEEN)) continue;
        const was = g.at[i], fine = d < NEAR(t.high) * k * (was === 0 ? SLACK : 1) ? 0 : d < MID(t.high) * k * (was < 2 ? SLACK : 1) ? 1 : 2, o = g.meshes[fine], n = g.n[fine]++; g.at[i] = fine;
        const a = o.instanceMatrix.array as Float32Array, b = o.geometry.getAttribute('own').array as Uint8Array;
        for (let j = 0; j < 16; j++) a[n * 16 + j] = g.mats[i * 16 + j];
        b[n * 2] = g.inks[i * 2]; b[n * 2 + 1] = g.inks[i * 2 + 1];
      }
      g.meshes.forEach((o, j) => {
        const n = o.count = g.n[j]; o.visible = n > 0; if (!n) return;
        const own = o.geometry.getAttribute('own') as InstancedBufferAttribute;
        for (const [a, size] of [[o.instanceMatrix, 16], [own, 2]] as const) { a.clearUpdateRanges(); a.addUpdateRange(0, n * size); a.needsUpdate = true; }
      });
    }
  }
  return {
    *build() { yield* trees(); yield* rest(); },
    guests(to) { floor.on(to); },
    frame(f) {
      sort(f);
      const p = cam.position, baking = c.sun.shadow.needsUpdate;
      for (const o of casters) o.visible = baking;
      for (const o of simple) { const near = p.distanceTo(o.at) - o.r < (f.low ? 14 : 34); o.near.visible = near; o.far.visible = !near || baking; }
      floor.frame(f);
    },
    dispose() {
      for (const g of kinds) for (const o of g.meshes) { scene.remove(o); o.dispose(); }
      for (const o of casters) { scene.remove(o); o.dispose(); }
      for (const { near, far } of simple) for (const o of [near, far]) { scene.remove(o); o.dispose(); }
      for (const g of geos) g.dispose();
      for (const o of [mat, thin, cast]) o.dispose();
      floor.dispose();
    },
  };
};
