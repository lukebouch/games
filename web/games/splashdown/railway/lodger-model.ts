// Whoever travels on the wagon.
import type { Boxes } from '../../../kit/three/boxes.ts';
import { bear, cow } from '../wildlife/beasts.ts';
import type { Pose } from '../wildlife/bones.ts';
import { FLOOR } from './cars.ts';
import { CREAM } from './paint.ts';

const { sin } = Math;
const LODGER: Pose = {
  n: 3,
  look: 0,
  act: 0,
  rest: 9,
  v: 0,
  s: 0,
  off: 0,
  t: 0,
  gait: 0,
  go: 0,
  down: 0,
  lie: 0,
  alert: 0,
  warn: 0,
  spread: 0,
  turn: 0,
  lean: 0,
  climb: 0,
  floor: () => 0,
  wet: 0,
  coat: [],
  paint: () => CREAM,
  load: null,
  far: 0,
};
/**
 * Whoever travels on the wagon: a cow that looks about and grazes on the straw, or Brutus, who sleeps the whole way
 * round. Up on their toes, or awake, when somebody soaks them, `fret` 0 to 1.
 */
export function lodger(b: Boxes, load: string, t: number, fret: number, near: boolean) {
  const p = LODGER;
  const r = b.rig;
  p.t = t;
  p.alert = fret;
  p.far = near ? 0 : 1;
  p.n = 3;
  p.act = 0;
  p.lie = 0;
  p.warn = 0;
  p.turn = 0.7 * sin(t * 0.31) + 0.25 * sin(t * 0.83);
  p.down = Math.max(0, sin(t * 0.17)) ** 6 * 0.8 * (1 - fret);
  if (load === 'cow') {
    r.push().move(0, FLOOR + 0.05 * fret * Math.abs(sin(t * 14)), 0.05);
    cow(r, p);
    r.pop();
  } else if (load === 'circus') {
    p.n = 4;
    p.act = 6;
    p.lie = 1 - fret;
    p.warn = fret > 0.6 ? 1 : 0;
    p.turn = 0.25 * sin(t * 0.2) * (1 - fret);
    p.down = 0;
    r.push()
      .move(0, FLOOR + 0.63, 0.1)
      .scale(0.76);
    bear(r, p);
    r.pop();
  }
}
