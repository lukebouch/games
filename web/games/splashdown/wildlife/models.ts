// Every animal by its name, for the game and for the page they are judged on (page.ts), and what stands where some of
// them live.
import type { Rig } from '../../../kit/three/rig.ts';
import * as B from './beasts.ts';
import * as F from './fowl.ts';
import * as S from './small.ts';
import type { Pose } from './bones.ts';
import { SMALL, YOUNG, type Name } from './kinds.ts';
import { BURROW, LODGE } from './dens.ts';

const MODELS: Record<Name, (r: Rig, p: Pose) => void> = {
  bison: B.bison,
  moose: B.moose,
  bear: B.bear,
  elk: B.elk,
  deer: B.deer,
  goat: B.goat,
  cow: B.cow,
  fox: B.fox,
  rabbit: S.rabbit,
  marmot: S.marmot,
  raccoon: S.raccoon,
  beaver: S.beaver,
  armadillo: S.armadillo,
  crab: S.crab,
  seal: S.seal,
  roadrunner: F.roadrunner,
  hen: F.hen,
  duck: F.duck,
  goose: F.goose,
  crow: F.crow,
  pelican: F.pelican,
  macaw: F.macaw,
  eagle: F.eagle,
  condor: F.condor,
  bat: F.bat,
};
/** Draws one where the rig is, facing the way it does, its feet on the ground there. */
export function animal(r: Rig, name: Name, p: Pose) {
  if (p.look === YOUNG) r.scale(SMALL);
  MODELS[name](r, p);
}

const LOGS = ['#8f6a45', '#7a5a3c', '#a57d54'];
const EARTH = '#8a6a48';
const TURF = '#74b54c';
const STONE = '#9a9ea8';
const INKY = '#2b2230';
/** A heap of sticks leaning in on each other, with mud between and a fresh branch on top. */
function lodge(r: Rig, far: number) {
  r.up(2.1, 0.42, 1.9, '#5b4431', 0, 0, 0)
    .up(1.5, 0.85, 1.3, '#6b4f36', 0, 0, 0)
    .up(0.8, 1.12, 0.7, '#5b4431', 0, 0, 0);
  if (far < 2) {
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const out = 1.5 - (i % 4) * 0.2;
      const top = 0.75 + (i % 5) * 0.14;
      const c = Math.cos(a);
      const n = Math.sin(a);
      r.limb(
        c * out,
        0.02,
        n * out * 0.9,
        c * 0.12 - n * 0.3,
        top + 0.3,
        n * 0.12 + c * 0.3,
        0.12 + (i % 3) * 0.025,
        LOGS[i % 3],
      );
    }
  } else {
    r.up(2.5, 0.3, 2.3, LOGS[1], 0, 0, 0);
  }
  if (!far)
    r.limb(-0.7, 1.05, 0.2, 0.8, 1.35, -0.1, 0.08, LOGS[2])
      .box(0.4, 0.2, 0.3, '#8cc653', 0.9, 1.4, -0.1)
      .box(0.28, 0.16, 0.24, '#6fae3f', 0.55, 1.45, 0.05);
}
function burrow(r: Rig, far: number) {
  r.up(1.3, 0.2, 1.1, EARTH, 0, 0, 0.15)
    .up(0.9, 0.36, 0.7, EARTH, 0, 0, 0.25)
    .up(0.42, 0.3, 0.12, INKY, 0, 0.02, -0.12);
  if (far < 2)
    r.up(0.7, 0.1, 0.5, TURF, 0, 0.36, 0.3)
      .up(0.24, 0.16, 0.2, STONE, 0.55, 0, -0.3)
      .up(0.18, 0.12, 0.16, STONE, -0.5, 0.05, -0.32)
      .up(0.6, 0.05, 0.4, '#a5845c', 0, 0, -0.5);
}
/** A hollow stump with a lookout's window. */
function stump(r: Rig, far: number) {
  r.up(1.1, 1.2, 1.1, '#7a5638', 0, 0, 0)
    .up(1.3, 0.25, 0.7, '#6b4a30', 0, 0, 0)
    .up(0.7, 0.25, 1.3, '#6b4a30', 0, 0, 0)
    .up(0.9, 0.06, 0.9, '#d9b382', 0, 1.2, 0)
    .up(0.46, 0.06, 0.46, '#5b4030', 0, 1.215, 0)
    .up(0.42, 0.52, 0.04, INKY, 0, 0.06, -0.54);
  if (far < 2)
    r.up(0.3, 0.7, 0.3, '#7a5638', 0.4, 1.1, 0.35)
      .box(0.5, 0.1, 0.3, '#e2452f', -0.6, 0.62, 0.1)
      .box(0.2, 0.2, 0.2, '#f4ecd6', -0.6, 0.5, 0.1)
      .box(0.6, 0.1, 0.04, '#f4ecd6', 0, 0.72, -0.56)
      .box(0.06, 0.06, 0.05, '#23233a', -0.12, 0.72, -0.565)
      .box(0.06, 0.06, 0.05, '#23233a', 0.12, 0.72, -0.565);
}
/** What stands where some of them live, `what` being one of dens.ts. */
export function den(r: Rig, what: number, far: number) {
  if (what === LODGE) lodge(r, far);
  else if (what === BURROW) burrow(r, far);
  else stump(r, far);
}
