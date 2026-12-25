// A bare page that draws the island's people for scripts/splashdown-folk.ts, each at everything they do, side by side
// and to scale, to be judged. Lit much as on the island.
import { SOAKED } from '../screen/streams.ts';
import { Boxes } from '../../../kit/three/boxes.ts';
import {
  Mesh,
  BoxGeometry,
  MeshLambertMaterial,
  AmbientLight,
  Color,
  DirectionalLight,
  HemisphereLight,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import { COLORS } from '../../../shared/protocol.ts';
import { POSE, fighter } from '../screen/models.ts';
import { CROSS, DANCE, DUCK, HABIT, HAIL, HOVER, IDLE, NAP, OFF, SAIL, SULK, WORK } from './act.ts';
import { doll, newPose, settle, type Pose } from './doll.ts';
import { strike } from './stances.ts';
import { LOOKS } from './looks.ts';
import { FINCHES, FOLK, GUS, NELL, OTTERS, OTTOLINE, WICK } from './people.ts';
import { bed, lie, snores } from './props/beds.ts';
import { camp } from './props/camps.ts';
import { easel, onEasel } from './props/easel.ts';
import type { Setting } from './props/setting.ts';
import { balloon, boat, bunch, hatch } from './props/ways-out.ts';
import { props } from './props/work.ts';
import { crate, sign, suitcase, thing } from './things.ts';
import { stain } from './told.ts';
import { Canvas } from './canvas.ts';
import { THINGS } from './favours.ts';

const W = innerWidth;
const H = innerHeight;
const gl = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const scene = new Scene();
const sun = new DirectionalLight('#fff3da', 2.6);
const boxes = new Boxes(20000, new MeshLambertMaterial());
gl.setSize(W, H);
gl.shadowMap.enabled = true;
gl.shadowMap.type = PCFSoftShadowMap;
document.body.append(gl.domElement);
scene.background = new Color('#9fdcf4');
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

type Doing = Partial<Pose> & { act: number; coats?: number };
const DOINGS: readonly Doing[] = [
  { act: IDLE, t: 1 },
  { act: IDLE, rest: -1, pace: 0.8, step: 1.2, t: 2 },
  { act: WORK, t: 3.2, rest: 4 },
  { act: WORK, t: 5.05, rest: 6 },
  { act: HABIT, t: 1.1, rest: 2 },
  { act: HABIT, t: 3.4, rest: 3, talk: 0.3 },
  { act: HAIL, t: 1.3, talk: 0.4 },
  { act: CROSS, t: 1.05, cross: true, coats: 6, talk: 0.2 },
  { act: SULK, t: 2, cross: true, coats: 9 },
  { act: DUCK, t: 1 },
  { act: DANCE, t: 1.3 },
  { act: IDLE, t: 1.6, cold: true },
  { act: IDLE, t: 1.6, wet: true, dark: true },
  { act: OFF, rest: -1, pace: 0.9, step: 2, t: 1 },
];
/** Which of FOLK, which of those together, and how much there is of them (doll.ts Pose). */
type Who = { who: number; n?: number; far?: number };
/** Draws one of them, and says how many boxes that took. */
const one = ({ who, n = 0, far = 0 }: Who, q: Doing, x: number, z: number, yaw: number) => {
  const k = LOOKS[who][n];
  const p: Pose = Object.assign(newPose(), { n, far, paint: () => SOAKED, rest: 3 }, q);
  const to = p.j.slice();
  const was = boxes.count;
  strike(k, p, to);
  settle(p.j, to, 1);
  p.coat = Array.from({ length: q.coats ?? 0 }, (_, i) =>
    stain(i % 3 ? 0 : 5, n, [0, 1, 7, 0, 2, 4, 0, 6, 1][i], [8, 6, 10, 13, 7, 9, 3, 8, 11][i]),
  );
  doll(boxes.rig.reset().move(x, 0, z).ry(yaw), k, p);
  return boxes.count - was;
};
const man = (x: number, z: number, yaw: number) => {
  boxes.rig.reset().move(x, 0, z).ry(yaw);
  fighter(boxes.rig, { ...POSE, c: COLORS[0], team: -1 });
};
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
/** One of them, and whoever is with them, at everything they do, in two rows. */
function sheet(who: number, n = 0, far = 0) {
  boxes.begin();
  const half = DOINGS.length / 2;
  const l = 2.1;
  DOINGS.forEach((q, i) => {
    const row = i < half ? 0 : 1;
    one({ who, n, far }, q, ((half - 1) / 2 - (row ? i - half : i)) * l, row ? -3.2 : 0, 0.45 - (i % 2) * 0.7);
  });
  look([0, 3.1, -13.4], [0, 0.95, -1.5], 31, 9);
}
/** All of them in a row with a player, to scale, `far` metres off. */
function parade(off = 0, far = 0) {
  boxes.begin();
  let x = -12;
  LOOKS.forEach((all, who) => {
    all.forEach((_, n) => {
      one({ who, n, far }, { act: IDLE, t: 1 + who }, x, n > 0 && who === OTTERS ? 0.5 : 0, 0.25);
      x += who === OTTERS && n ? 0.95 : 1.65;
    });
  });
  man(x, 0, 0.25);
  man(-13.6, 0, 0.25);
  if (off) look([0, 3 + off * 0.1, -off], [0, 1, 0], 40, 16);
  else look([0, 2.6, -21], [0, 1.2, 0], 24, 16);
}
/** Closer: only one of them, from the front, the side and behind. */
function close(who: number, n = 0, act = WORK, t = 3.2) {
  boxes.begin();
  [0.3, -1.1, 2.6].forEach((yaw, i) => one({ who, n }, { act, t, rest: 4 }, 2.6 - i * 2.6, 0, yaw));
  look([0, 1.9, -7.6], [0, 1.12, 0], 32, 6);
}
const setting = (far: number, dark = false): Setting => ({
  far,
  t: 3.2,
  turn: 0,
  busy: true,
  dark,
  less: '',
  glow() {},
});
/** Where one of them works, with all that is theirs about them: `eye` is where from. */
function home(who: number, eye: readonly number[] = [-3.6, 3.4, -7.4], dark = false, far = 0) {
  const r = boxes.rig;
  const o = setting(far, dark);
  boxes.begin();
  LOOKS[who].forEach((_, n) =>
    one(
      { who, n, far },
      { act: WORK, t: 3.2, rest: 4, dark },
      n && who === FINCHES ? 1 : 0,
      n && who === OTTERS ? 0.3 + n * 0.95 : 0,
      0,
    ),
  );
  props(r.reset(), who, o);
  if (who === OTTOLINE) {
    easel(r.reset());
    new Canvas().draw(onEasel(r), 1);
    r.pop();
  }
  if (dark) {
    bed(r.reset().move(3.4, 0, 0.6), who, o, false, who === FINCHES);
  } else {
    camp(r.reset().move(3.4, 0, 0.6), who, o);
  }
  crate(r.reset().move(-1.9, 0, 0.3), '#3f7f9a', who % 2 > 0, far);
  sign(r.reset().move(0, FOLK[who].tall + 0.5, 0), 1, '#ffd84a', who % 2 > 0);
  look(eye, [0.9, 0.95, 0], 38, 9);
}
/** What they leave by, what they sleep in, and all that they lose. */
function ways() {
  const r = boxes.rig;
  const o = setting(0, true);
  boxes.begin();
  balloon(r.reset().move(-9, 0, 4), 2, 1, o, false);
  balloon(r.reset().move(-4, 0, 2), 3, 0, o, true);
  balloon(r.reset().move(-3.6, 0, 9), 4, 0.5, o, false);
  hatch(r.reset().move(-0.6, 0, 0), 1, 0, o);
  hatch(r.reset().move(-3, 0, -2), 0, 0, o);
  boat(r.reset().move(2.4, 0.2, 0).ry(0.6), '#3f86a8', 0.8, o);
  one({ who: NELL }, { act: SAIL, t: 1, rest: 3 }, 2.4, 0, 0.6 + Math.PI);
  bed(r.reset().move(6, 0, 1.5).ry(0.5), 3, o, true, true);
  snores(r.reset().move(6, 1.4, 2), 1.2, 0);
  one({ who: GUS }, { act: OFF, rest: -1, pace: 0.6, step: 1 }, 5, -2.4, 0.7);
  suitcase(r.reset().move(4.3, 0.66, -2.2).ry(0.7), '#7a5638');
  suitcase(r.reset().move(3, 0, -3), '#c0503e', true);
  bunch(r.reset().move(9.4, 0, 2), 1, 1, 0);
  one({ who: WICK }, { act: HOVER, t: 1 }, 9.4, 2, 0.4);
  for (const [i, k] of THINGS.entries())
    thing(
      r
        .reset()
        .move(-6 + i * 1.15, 0, -5.2)
        .ry(0.3),
      k,
      [2, 9, 8, 5, 2, 4, 0, 1, 6, 10, 7, 8][i],
      0.4,
    );
  look([0, 5.4, -15.5], [0, 1.7, 0], 42, 15);
}
const lying = (who: number) => {
  boxes.begin();
  const r = boxes.rig;
  bed(r.reset(), who, setting(0, true), true, who === FINCHES);
  LOOKS[who].forEach((k, n) => {
    const p = Object.assign(newPose(), { act: NAP, rest: 2, shut: true, n, less: 'hat' });
    strike(k, p, p.j);
    doll(lie(r.reset(), n), k, p);
  });
  look([-1.3, 1.65, -3.6], [0.3, 0.7, 0], 40, 5);
};
const counts = () =>
  FOLK.map(
    (k, who) =>
      `${k.name}: ${LOOKS[who]
        .map((_, n) =>
          [0, 1, 2]
            .map(f => {
              boxes.begin();
              return one({ who, n, far: f }, { act: WORK, t: 1 }, 0, 0, 0);
            })
            .join('/'),
        )
        .join(', ')}`,
  );
declare global {
  interface Window {
    folk?: {
      sheet: typeof sheet;
      parade: typeof parade;
      close: typeof close;
      home: typeof home;
      ways: typeof ways;
      lying: typeof lying;
      counts: typeof counts;
      who: string[];
    };
  }
}
window.folk = {
  sheet,
  parade,
  close,
  home,
  ways,
  lying,
  counts,
  who: LOOKS.flatMap((l, i) => l.map((_, n) => `${i}.${n}`)),
};
