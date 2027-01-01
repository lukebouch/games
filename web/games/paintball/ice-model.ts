// A solid plinth to run to, with the team's colours and a six-pointed snowflake on top.
import type { Rig } from '../../kit/three/rig.ts';
import { TEAM_COLORS } from './rules.ts';

const ICE = '#77e0fe';
const SNOW = '#e0ffff';
export function iceModel(r: Rig, team: number, face: number, thawed: number) {
  r.up(1.1, 0.12, 1.1, TEAM_COLORS[team]);
  const height = 0.88 - 0.65 * thawed;
  r.up(0.88, height, 0.88, ICE, 0, 0.12, 0);
  r.up(0.94, 0.08, 0.94, SNOW, 0, height + 0.12, 0);
  r.move(0, height + 0.78, 0).ry(face);
  for (let i = 0; i < 6; i++) {
    r.rz(Math.PI / 3).up(0.085, 0.45, 0.1, SNOW);
    for (const side of [-1, 1])
      r.push()
        .move(0, 0.22, 0)
        .rz((side * Math.PI) / 4)
        .up(0.07, 0.18, 0.08, ICE)
        .pop();
  }
  r.box(0.17, 0.17, 0.17, TEAM_COLORS[team]);
}
