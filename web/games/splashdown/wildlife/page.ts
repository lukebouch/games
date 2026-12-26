// A bare page that draws every animal for scripts/splashdown-wildlife.ts, each at everything it does, side by side and
// to scale, to be judged. Lit much as on the island.
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshLambertMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { COLORS } from '../../../shared/protocol.ts';
import { POSE, fighter } from '../screen/models.ts';
import { rail, steed, type Look } from '../steeds/models.ts';
import { SPEC, type Name as Steed } from '../steeds/kinds.ts';
import { LENGTH, Shoals, type FishKind } from '../sea/life-fish.ts';
import * as L from '../sea/life-models.ts';
import { bird } from '../../../engine/roost.ts';
import { bandana, drip, fries, mess } from '../gull/models.ts';
import { KINDS, LEADER, PLAIN, YOUNG, type Kind, type Name } from './kinds.ts';
import { newDrawn, pose, settle } from './drawn.ts';
import { animal, den } from './models.ts';
import { giant, hut, print, snowman, type Big } from './giants.ts';
import { LEGENDS } from './legends.ts';
import {
  BALL,
  BOLT,
  CALM,
  CHARGE,
  DRINK,
  FLY,
  GO,
  HURL,
  LOOK,
  PERCH,
  SLEEP,
  SOAR,
  SPOUT,
  STAMP,
  WARN,
  YIELD,
  newAt,
  paceOf,
  where,
} from './way.ts';

const W = innerWidth;
const H = innerHeight;
const gl = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const scene = new Scene();
const sun = new DirectionalLight('#fff3da', 2.6);
const boxes = new Boxes(16000, new MeshLambertMaterial());
gl.setSize(W, H);
gl.shadowMap.enabled = true;
gl.shadowMap.type = PCFSoftShadowMap;
document.body.append(gl.domElement);
scene.background = new Color('#7fd0f2');
boxes.mesh.castShadow = boxes.mesh.receiveShadow = true;
const land = new Mesh(new BoxGeometry(900, 1, 900), new MeshLambertMaterial({ color: '#8fcb57' }));
land.receiveShadow = true;
land.position.y = -0.5;
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
scene.add(
  boxes.mesh,
  land,
  sun,
  sun.target,
  new HemisphereLight('#cfeaff', '#8fae6a', 1.5),
  new AmbientLight('#fff', 0.35),
);

type Doing = { act: readonly number[]; at: number; look?: number; paint?: number; wet?: number; load?: boolean };
const far = 4000;
const AIRBORNE = ['soar', 'cave'];
/**
 * What each is shown at, from left to right: standing, walking, trotting, running, staring, then whatever else its kind
 * does, and covered in paint.
 */
function doings(k: Kind): Doing[] {
  if (AIRBORNE.includes(k.life))
    return [0, 0.13, 0.31, 0.55]
      .map((t, i) => ({
        act: [k.life === 'soar' ? SOAR : FLY, 0, 0, 0, 0, 0, 0, 0, 200, 100, 40, 0],
        at: 3 + t * 9,
        ...(i === 3 ? { paint: 6 } : {}),
      }))
      .concat(k.life === 'cave' ? [{ act: [PERCH, 0, 0, 0, 0, 0], at: 2 }] : []);
  const way = (a: number) => [a, 0, 0, 0, 0, -far];
  return [
    { act: [CALM, 0, 0, 0, 0, 0], at: 7 },
    { act: way(CALM), at: 2.2 },
    { act: way(GO), at: 2.35 },
    { act: way(BOLT), at: 1.72 },
    { act: way(BOLT), at: 1.9 },
    { act: [LOOK, 0, 0, 0, 0], at: 2.7 },
    ...(k.led ? [{ act: [CALM, 0, 0, 0, 0, 0], at: 8.8, look: LEADER }] : []),
    ...(k.young ? [{ act: way(CALM), at: 2, look: YOUNG }] : []),
    ...(k.temper
      ? [
          { act: [WARN, 0, 0, 0, 0], at: 0.45 },
          { act: [WARN, 0, 0, 0, 0], at: 1.4 },
          { act: way(CHARGE), at: 1.5 },
        ]
      : []),
    ...(k.lies ? [{ act: [SLEEP, 0, 0, 0], at: 4 }] : []),
    ...(k.drinks ? [{ act: [DRINK, 0, 0, 0], at: 5.6 }] : []),
    ...(k.rolls ? [{ act: [BALL, 0, 0, 0, 0], at: 1.9 }] : []),
    ...(k.wheel
      ? [
          { act: [FLY, 0, 0, 0, 0, 0, 0, 0, 400, 100, 30, 0], at: 4 },
          { act: [FLY, 0, 0, 0, 0, 0, 0, 0, 400, 100, 30, 0], at: 4.1 },
        ]
      : []),
    ...(k.life === 'thief' ? [{ act: way(BOLT), at: 1.8, load: true }] : []),
    { act: way(CALM), at: 3.1, paint: k.temper ? 14 : 7 },
  ];
}
const drawnAt = newAt();
function one(k: Kind, i: number, q: Doing, x: number, z: number, yaw: number, detail: number) {
  const d = newDrawn();
  const t = 40 + i * 3.1;
  for (let s = Math.max(0, q.at - 1.5); s <= q.at; s += 1 / 30) {
    where(null, k.needs, k.pace, q.act, i, s * 60, drawnAt);
    drawnAt.y = drawnAt.off ? 1 : 0;
    settle({ d, k, at: drawnAt, act: q.act, look: q.look ?? PLAIN }, null, i, t + s, 1 / 30);
  }
  pose.far = detail;
  pose.wet = q.wet ?? 0;
  pose.load = q.load ? 'goldRifle' : null;
  pose.paint = c => COLORS[c % COLORS.length];
  pose.coat = Array.from(
    { length: q.paint ?? 0 },
    (_, j) =>
      (j < (q.paint ?? 0) * 0.6 ? 0 : 5) +
      32 * ([1, 1, 0, 2, 1, 3, 1][j % 7] + 8 * (((j * 5 + 2) % 16) + 16 * (4 + ((j * 7) % 11)))),
  );
  boxes.rig
    .reset()
    .move(x, drawnAt.off ? Math.max(1, k.size[1]) : 0, z)
    .ry(yaw);
  const from = boxes.count;
  animal(boxes.rig, k.name as Name, pose);
  return boxes.count - from;
}
function look(eye: readonly number[], to: readonly number[], fov: number, size: number) {
  const cam = new PerspectiveCamera(fov, W / H, 0.05, 2000);
  const c = sun.shadow.camera;
  cam.position.set(eye[0], eye[1], eye[2]);
  cam.lookAt(to[0], to[1], to[2]);
  sun.target.position.set(to[0], 0, to[2]);
  sun.position.set(to[0] + size, size * 1.7, to[2] - size * 0.6);
  c.left = c.bottom = -size * 1.5;
  c.right = c.top = size * 1.5;
  c.near = 0.1;
  c.far = size * 6;
  c.updateProjectionMatrix();
  boxes.end();
  gl.render(scene, cam);
}
const man = (x: number, z: number, yaw: number) => {
  boxes.rig.reset().move(x, 0, z).ry(yaw);
  fighter(boxes.rig, { ...POSE, c: COLORS[0], team: -1 });
};
/** One kind at everything it does, in two rows, seen from one side and the front. */
function sheet(name: Name, detail = 0) {
  const k = KINDS.find(k => k.name === name) as Kind;
  const all = doings(k);
  const l =
    Math.max(k.size[0], k.size[1] * 1.2, k.size[2] * 0.85) * (k.wheel || AIRBORNE.includes(k.life) ? 1.9 : 1.28);
  const half = Math.ceil(all.length / 2);
  boxes.begin();
  all.forEach((q, i) => {
    const row = i < half ? 0 : 1;
    one(k, i, q, ((half - 1) / 2 - (row ? i - half : i)) * l, row ? -l * 1.15 : 0, 1.05, detail);
  });
  const d = half * l * 0.7 + l * 1.15;
  look([0, d * 0.42, -d], [0, k.size[2] * 0.25, -l * 0.5], 38, half * l * 0.6);
}
/** Several of those one under another in one picture, with the empty grass above and below left out. */
function board(names: readonly Name[], detail = 0): string {
  const cv = document.createElement('canvas');
  const g = cv.getContext('2d')!;
  const h = Math.round(H * 0.56);
  cv.width = W;
  cv.height = h * names.length;
  names.forEach((n, i) => {
    sheet(n, detail);
    g.drawImage(gl.domElement, 0, H * 0.24, W, h, 0, h * i, W, h);
  });
  return cv.toDataURL('image/png');
}
/** Everything there is, walking, to scale, with somebody to measure them by. */
function parade(detail = 0) {
  boxes.begin();
  const rows: Name[][] = [
    ['bison', 'moose', 'bear', 'elk', 'cow'],
    ['deer', 'goat', 'seal', 'fox', 'eagle', 'condor'],
    ['pelican', 'goose', 'raccoon', 'beaver', 'marmot', 'armadillo', 'roadrunner', 'rabbit'],
    ['macaw', 'duck', 'crow', 'hen', 'crab', 'bat'],
  ];
  const gaps = [3.9, 2.9, 1.75, 1.4];
  rows.forEach((row, j) =>
    row.forEach((name, i) => {
      const k = KINDS.find(k => k.name === name) as Kind;
      const air = AIRBORNE.includes(k.life);
      one(
        k,
        i + 1,
        {
          act: air ? [SOAR, 0, 0, 0, 0, 0, 0, 0, 200] : [CALM, 0, 0, 0, 0, -far],
          at: 2 + i * 0.3,
          look: k.led ? LEADER : PLAIN,
        },
        (i - (row.length - 1) / 2) * gaps[j],
        [7, 2.4, -1.4, -3.6][j],
        0.95,
        detail,
      );
    }),
  );
  man(-5.6, -1, Math.PI);
  look([0, 4.4, -13.5], [0, 0.9, 1.5], 46, 13);
}
/** Every kind as it is at each distance it is drawn at. */
function details(names: readonly Name[]) {
  boxes.begin();
  names.forEach((name, i) => {
    const k = KINDS.find(k => k.name === name) as Kind;
    for (let f = 0; f < 3; f++)
      one(
        k,
        i,
        { act: [CALM, 0, 0, 0, 0, -far], at: 2.2, look: k.led ? LEADER : PLAIN, paint: 4 },
        (i - (names.length - 1) / 2) * 3.4,
        f * 3.6 - 3,
        1.05,
        f,
      );
  });
  look([0, 7, -14], [0, 0.6, 0], 48, 14);
}
function dens() {
  boxes.begin();
  for (let i = 0; i < 3; i++) {
    boxes.rig
      .reset()
      .move((i - 1) * 3.6, 0, 0)
      .ry(0.4);
    den(boxes.rig, i, 0);
  }
  man(-5.4, 0, Math.PI);
  look([0, 3, -9], [0, 0.6, 0], 46, 8);
}
/**
 * What the legends are shown at: standing, walking, staring, about to go for somebody, at everything it does to them,
 * worn down, and having had enough.
 */
type Feat = { act: number; at: number; hurt?: number; cross?: 1 };
const FEATS: Feat[] = [
  { act: CALM, at: 9 },
  { act: CALM, at: 2.3 },
  { act: LOOK, at: 1.4 },
  { act: WARN, at: 0.7, cross: 1 },
  { act: STAMP, at: 0.8, cross: 1 },
  { act: STAMP, at: 1.25, cross: 1 },
  { act: HURL, at: 0.75, cross: 1 },
  { act: HURL, at: 1, cross: 1 },
  { act: SPOUT, at: 1.1, cross: 1 },
  { act: SPOUT, at: 1.6, cross: 1 },
  { act: CHARGE, at: 1.2, cross: 1, hurt: 40 },
  { act: GO, at: 1.9, cross: 1, hurt: 85 },
  { act: YIELD, at: 1.9, hurt: 100 },
  { act: YIELD, at: 3.2, hurt: 100 },
  { act: BOLT, at: 1.6, hurt: 100 },
];
/** Which of those each does. */
const DOES: readonly (readonly number[])[] = [[STAMP, SPOUT], [HURL, STAMP], [HURL, CHARGE], [STAMP, CHARGE], [], []];
/** What it goes by, over the ground if it is on its way and round in the air if it flies. */
function actOf(act: number, flies: boolean, goes: boolean): readonly number[] {
  if (flies) return [SOAR, 0, 0, 0, 0, 0, 0, 0, 180];
  return goes ? [act, 0, 0, 0, 0, -far] : [act, 0, 0, 0, 0];
}
function gaitOf(act: number): number {
  if (act === GO) return 1;
  return act === BOLT || act === CHARGE ? 2 : 0;
}
function fable(kind: number, f: Feat, x: number, z: number, yaw: number, detail: number) {
  const k = LEGENDS[kind];
  const flies = kind === 4;
  const long = (f.act === CALM && f.at < 9) || f.act === GO || f.act === BOLT || f.act === CHARGE;
  where(null, k.needs, k.pace, actOf(f.act, flies, long), 0, f.at * 60, drawnAt);
  const p: Big = {
    ...pose,
    floor: () => 0,
    paint: c => COLORS[c % COLORS.length],
    n: 1,
    look: 0,
    act: f.act,
    at: f.at,
    rest: drawnAt.rest,
    v: drawnAt.v,
    s: drawnAt.s,
    off: flies ? 1 : 0,
    t: 7.3 + f.at,
    gait: gaitOf(f.act),
    go: long && !flies ? Math.min(1, drawnAt.v / paceOf(k.pace, f.act)) : 0,
    down: 0,
    lie: 0,
    alert: f.act === LOOK ? 1 : 0,
    warn: 0,
    spread: flies ? 1 : 0,
    turn: f.act === LOOK ? 0.6 : 0,
    lean: kind === 3 ? 1 : 0,
    climb: 0,
    wet: 0,
    load: null,
    far: detail,
    hurt: (f.hurt ?? 0) / 100,
    cross: f.cross ?? 0,
    over: f.hurt === 100,
    coat: [],
  };
  p.coat = Array.from(
    { length: Math.round((f.hurt ?? 0) * 0.4) },
    (_, j) => (j % 3 ? 0 : 5) + 32 * ([1, 0, 2, 3, 1, 4, 0][j % 7] + 8 * (((j * 5 + 2) % 16) + 16 * ((j * 7) % 15))),
  );
  const from = boxes.count;
  giant(
    boxes.rig
      .reset()
      .move(x, flies ? 5 : 0, z)
      .ry(yaw),
    kind,
    p,
  );
  return boxes.count - from;
}
/** One legend at everything it does, in two rows, with somebody to measure it by. */
function legend(kind: number, detail = 0) {
  const k = LEGENDS[kind];
  const all = FEATS.filter(f => ![STAMP, HURL, SPOUT, CHARGE].includes(f.act) || DOES[kind].includes(f.act));
  const l = Math.max(...k.size, 1.5) * (kind === 4 ? 1.35 : kind === 0 ? 1.12 : 1.3);
  const half = Math.ceil(all.length / 2);
  boxes.begin();
  all.forEach((f, i) => {
    const row = i < half ? 0 : 1;
    fable(kind, f, ((half - 1) / 2 - (row ? i - half : i)) * l, row ? -l * 1.25 : 0, 0.75, detail);
  });
  man((half * l) / 2 + 0.6, -l * 1.3, Math.PI);
  const d = half * l * 0.72 + l * 1.3;
  look([0, d * 0.36, -d], [0, k.size[2] * 0.2 + (kind === 4 ? 4 : 0), -l * 0.5], 38, half * l * 0.6);
}
/** All of them walking, to scale, and what they leave about. */
function legends(detail = 0) {
  boxes.begin();
  [0, 3, 1, 2, 5].forEach((kind, i) =>
    fable(kind, { act: CALM, at: 2.3 }, [10, 1.5, -5.5, -10, -13.6][i], [2, 1, 0, 0, -1][i], 0.5, detail),
  );
  fable(4, { act: CALM, at: 2 }, -3, 9, 0.5, detail);
  for (let kind = 1; kind < 6; kind++) {
    for (let i = 0; i < 6; i++)
      print(
        boxes.rig
          .reset()
          .move(12 - (kind - 1) * 5.4 - i * 0.7, 0, -4.5 - (i % 2) * 0.2)
          .ry(Math.PI / 2),
        kind,
        i,
      );
  }
  snowman(boxes.rig.reset().move(-16, 0, -1), 1);
  snowman(boxes.rig.reset().move(-17.6, 0, 0), 2);
  hut(boxes.rig.reset().move(18, 0, 3).ry(0.4).rz(0.06), null, 0, 1);
  man(-1.6, -3, Math.PI);
  look([0, 7.5, -25], [0, 2.6, 0], 48, 24);
}
/** How many boxes each takes, near by, a way off and far away. */
const counts = () =>
  Object.fromEntries(
    (KINDS as readonly Kind[]).map(k => {
      boxes.begin();
      return [
        k.name,
        [0, 1, 2].map(f =>
          one(
            k,
            1,
            AIRBORNE.includes(k.life)
              ? doings(k)[0]
              : { act: [CALM, 0, 0, 0, 0, -far], at: 2, look: k.led ? LEADER : PLAIN },
            0,
            0,
            0,
            f,
          ),
        ),
      ];
    }),
  );
/** The same for each legend. */
const weights = () =>
  Object.fromEntries(
    LEGENDS.map((k, i) => {
      boxes.begin();
      return [k.name, [0, 1, 2].map(f => fable(i, { act: CALM, at: 2.3 }, 0, 0, 0, f))];
    }),
  );
/**
 * Every steed standing and at a run, in each of its coats, with a pink ball where their riders sit: the horses, or all
 * the others.
 */
function steeds(horses = true) {
  const side = horses ? 1 : -1;
  boxes.begin();
  let x = horses ? -5.2 : -7.4;
  for (const [kind, coats] of [
    ['horse', 6],
    ['ostrich', 2],
    ['bison', 2],
    ['moose', 1],
    ['tortoise', 2],
    ['dolphin', 1],
  ] as [Steed, number][]) {
    if ((kind === 'horse') === horses) {
      for (let fur = 0; fur < coats; fur++) {
        const wide = kind === 'horse' ? 1.75 : 2.2;
        x += wide / 2;
        for (const row of [0, 1]) {
          const { hip = 1, seat } = SPEC[kind] as { hip?: number; seat: readonly number[] };
          const p: Look = {
            ...pose,
            n: fur + 1,
            floor: () => 0,
            act: 0,
            off: 0,
            look: 0,
            v: row * 7,
            s: 1.3 + fur,
            t: 8 + fur,
            gait: row ? 2 : 0,
            go: row,
            down: 0,
            lie: 0,
            alert: 0,
            warn: 0,
            spread: 0,
            turn: 0,
            lean: 0,
            climb: 0,
            wet: 0,
            coat: [],
            load: null,
            far: 0,
            tilt: 0,
            fur,
            tucked: 0,
            ridden: true,
            flex: 0,
          };
          steed(
            boxes.rig
              .reset()
              .move(x, kind === 'dolphin' ? 0.6 : 0, row * 4.4)
              .ry(0.9 * side),
            kind,
            p,
          );
          if (!row && fur === 0 && hip) {
            boxes.rig
              .reset()
              .move(x, kind === 'dolphin' ? 0.6 : 0, 0)
              .ry(0.9 * side)
              .ball(0.09, 0.09, 0.09, '#ff5ac8', 0, seat[1], seat[2]);
          }
        }
        x += wide / 2;
      }
    }
  }
  rail(boxes.rig.reset().move(-3, 0, -2.6), 0);
  man(horses ? 3 : 8, -2, Math.PI);
  look([0, 3.6, horses ? -9.5 : -11.5], [0, 0.9, 0.6], 50, 10);
}
/**
 * The gull people turn into, in the air and down, from above and below, with its bandana, and what it eats and drops;
 * and the engine's other birds.
 */
function gulls() {
  boxes.begin();
  const r = boxes.rig;
  const at = (x: number, y: number, z: number, yaw: number) => r.reset().move(x, y, z).ry(yaw).scale(1.5);
  [
    [3.4, 1.6, 0.5, 1, 0.6],
    [1.9, 1.7, -0.9, 1, -0.6],
    [0.5, 1.8, 2.4, 1, 0.1],
    [2.6, 0, 0.5, 0, 0],
    [1.3, 0, -0.7, 0, 0],
    [0, 0, 2.6, 0, 0],
  ].forEach(([x, y, yaw, spread, beat], i) => {
    bird(at(x, y, 0, yaw), 'gulls', i, 1.2, spread, beat, 0);
    bandana(at(x, y, 0, yaw), COLORS[i], spread);
  });
  bird(at(-1.2, 0, 0, 0.6), 'macaws', 0, 1.2, 0, 0, 0);
  bird(at(-2.3, 0, 0, -0.6), 'macaws', 1, 1.2, 0, 0, 0);
  bird(at(-1.6, 1.7, 0, 0.6), 'macaws', 1, 1.2, 1, 0.5, 0);
  bird(at(-3.2, 0, 0, 0.6), 'pigeons', 0, 1.2, 0, 0, 0);
  bird(at(-4.1, 0, 0, 0.6), 'pigeons', 1, 1.2, 0, 0, 0);
  fries(r.reset().move(-3.2, 1.2, 0), 0.4);
  drip(r.reset().move(-4.4, 1.7, 0));
  mess(r.reset().move(4, 0, -0.5), 2);
  look([0, 2.2, -8], [0, 1, 0], 44, 7);
}
/** What lives in the sea, out of the water. */
let shoals: Shoals | null = null;
function sea(t = 1.3) {
  const r = boxes.rig;
  const at = (x: number, y: number, z: number, k = 1) => r.reset().move(x, y, z).ry(0.9).scale(k);
  const fish = (shoals ??= new Shoals(scene));
  const light = new Float32Array([0, 0, 0, 1]);
  boxes.begin();
  boxes.light = new Float32Array([0, 0, 0, 1]);
  L.ray(at(-6.5, 1, 2), L.RAYS.sting, t);
  L.ray(at(-3.6, 1.2, 2.6), L.RAYS.eagle, t + 1);
  L.ray(at(0, 1.4, 3, 1.4), L.RAYS.manta, t, true);
  L.turtle(at(3.6, 1, 2.4, 1.3), t);
  L.dolphin(at(6.6, 1.1, 2.2), t, 0.5);
  const shut = L.pulse(t);
  at(-5.6, 1.7, -0.5);
  L.bell(r, '#ff9fd0', '#ffd0ea', shut);
  L.trails(r, '#ff9fd0', '#fff3a8', t, shut, 6);
  L.seahorse(at(-4.2, 0.6, -1, 1.6), '#f0a030', '#fff1c0', t);
  L.eel(at(-3.2, 0, -1, 1.6), '#6d8a3c', 0.5, t, 1);
  L.crab(at(-2, 0, -1, 1.3), '#f07a35', '#ffd9b8', t * 6, 0.6);
  L.octopus(at(-0.3, 0, -1), '#d9628a', '#ffd0dc', t, 0);
  L.octopus(at(1.5, 0.6, -1), '#d9628a', '#ffd0dc', t, 1);
  L.puffer(at(2.8, 0.5, -1), t, 0);
  L.puffer(at(3.8, 0.6, -1), t, 1);
  L.angler(at(5.3, 0.6, -1), t, 0.7);
  L.whale(at(3, 9, 40, 1), '#3f5a78', '#8fa8c0', t);
  fish.begin();
  (Object.keys(LENGTH) as FishKind[]).forEach((kind, i) => {
    const k = Math.max(1, 0.55 / LENGTH[kind]);
    const x = -6 + i * 1.12;
    for (const j of [0, 1])
      fish.add(
        kind,
        x,
        0.5 + j * 0.75,
        -3.4,
        j ? 0.35 : 0.94,
        j ? -0.94 : -0.35,
        0,
        0,
        k * (kind === 'grouper' || kind === 'barracuda' ? 0.6 : 1),
        i * 1.3 + j,
        light,
        1,
      );
  });
  fish.end();
  look([0, 3, -10.5], [0, 0.9, 0], 48, 10);
  boxes.light = new Float32Array([0, 0, 0, 1]);
  fish.begin();
  fish.end();
}
declare global {
  interface Window {
    wildlife?: {
      legend: typeof legend;
      legends: typeof legends;
      weights: typeof weights;
      names: Name[];
      sheet: typeof sheet;
      parade: typeof parade;
      board: typeof board;
      details: typeof details;
      dens: typeof dens;
      steeds: typeof steeds;
      sea: typeof sea;
      gulls: typeof gulls;
      counts: typeof counts;
    };
  }
}
window.wildlife = {
  legend,
  legends,
  weights,
  names: KINDS.map(k => k.name),
  sheet,
  board,
  parade,
  details,
  dens,
  counts,
  steeds,
  sea,
  gulls,
};
