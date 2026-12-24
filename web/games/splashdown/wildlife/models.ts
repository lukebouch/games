// Every animal by its name, for the game and for the page they are judged on (page.ts), and what stands where some of them live.
import type { Rig } from '../../../kit/three/rig.ts';
import * as B from './beasts.ts';
import * as F from './fowl.ts';
import * as S from './small.ts';
import { type Pose } from './bones.ts';
import { SMALL, YOUNG, type Name } from './kinds.ts';
import { BURROW, LODGE } from './dens.ts';

const MODELS: Record<Name, (r: Rig, p: Pose) => void> = {
  bison: B.bison, moose: B.moose, bear: B.bear, elk: B.elk, deer: B.deer, goat: B.goat, cow: B.cow, fox: B.fox,
  rabbit: S.rabbit, marmot: S.marmot, raccoon: S.raccoon, beaver: S.beaver, armadillo: S.armadillo, crab: S.crab, seal: S.seal,
  roadrunner: F.roadrunner, hen: F.hen, duck: F.duck, goose: F.goose, crow: F.crow, pelican: F.pelican, macaw: F.macaw, eagle: F.eagle, condor: F.condor, bat: F.bat,
};
/** Draws one where the rig is, facing the way it does, its feet on the ground there. */
export function animal(r: Rig, name: Name, p: Pose) { if (p.look === YOUNG) r.scale(SMALL); MODELS[name](r, p); }

const LOGS = ['#b5763c', '#6b4226', '#d9a86a'], EARTH = '#7a5236', LEAF = '#7fb84c', TURF = '#74b54c', INKY = '#23232e';
/** What stands where some of them live. */
export function den(r: Rig, what: number, far: number) {
  if (what === LODGE) {
    // A heap of sticks leaning in on each other, with mud between and a fresh branch on top.
    r.ball(2.2, 1.7, 2, '#5b3a24', 0, 0, 0);
    if (far < 2) for (let i = 0; i < 14; i++) { const a = i * 2.4, out = 1.5 - (i % 4) * 0.18, top = 0.75 + (i % 5) * 0.14, c = Math.cos(a), n = Math.sin(a); r.bone(c * out, 0.02, n * out * 0.9, c * 0.12 - n * 0.3, top + 0.3, n * 0.12 + c * 0.3, 0.19, 0.11, LOGS[i % 3]); }
    if (!far) { r.bone(-0.7, 1.05, 0.2, 0.8, 1.35, -0.1, 0.1, 0.06, LOGS[1]); r.ball(0.5, 0.28, 0.38, LEAF, 0.85, 1.42, -0.08); }
  } else if (what === BURROW) {
    r.ball(1.5, 0.95, 1.3, EARTH, 0, 0.02, 0.22).ball(0.5, 0.52, 0.3, INKY, 0, 0.12, -0.34);
    if (far < 2) r.ball(1.1, 0.3, 0.8, TURF, 0, 0.42, 0.34).ball(0.32, 0.24, 0.28, '#8e929c', 0.55, 0.06, -0.36).ball(0.9, 0.1, 0.6, EARTH, 0, 0.01, -0.55);
  } else {
    // A hollow stump with a lookout's window.
    r.can(1.4, 0.34, 1.4, '#6b4226', 0, 0.15, 0, 0.8, 0.8).can(1.16, 1.24, 1.16, '#6b4226', 0, 0.61, 0, 0.94, 0.06).can(0.98, 0.05, 0.98, '#e6c08c', 0, 1.23, 0).can(0.5, 0.06, 0.5, '#6b4226', 0, 1.24, 0).soft(0.44, 0.58, 0.1, INKY, 0, 0.32, -0.545, 1);
    if (far < 2) { r.bone(0.38, 1.1, 0.32, 0.5, 1.75, 0.42, 0.34, 0.24, '#6b4226'); r.pill(0.09, 0.26, 0.09, '#f4ecd6', -0.62, 0.52, 0.1).ball(0.5, 0.26, 0.42, '#d9662f', -0.63, 0.66, 0.1).pill(0.6, 0.15, 0.1, '#f4ecd6', 0, 0.76, -0.545); for (const s of [-1, 1]) r.ball(0.08, 0.08, 0.05, INKY, s * 0.12, 0.76, -0.59); }
  }
}
