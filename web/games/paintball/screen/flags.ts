// The flags: those that stand on the map, and in Capture the Flag the two that go about on people's backs.
import { still } from '../../../kit/canvas/motion.ts';
import { landmarkOf } from '../capture-scene.ts';
import { drawDragons, KEEP } from '../dragon.ts';
import { banner, cloth } from '../flag-models.ts';
import { colorOf } from '../look.ts';
import type { FlagView, Hill } from '../protocol.ts';
import { TEAM_COLORS } from '../rules.ts';
import type { Play } from './play.ts';

/** Seconds between two looks at the light on each. */
const LIGHT_REST = 0.15;
const CONTESTED = '#ffcf3f';
const EMPTY = '#f4ecd6';

export class Flags {
  private readonly play: Play;
  private readonly lights = [new Float32Array([0, 0, 0, 1]), new Float32Array([0, 0, 0, 1])];
  private nextLight = 0;
  constructor(play: Play) {
    this.play = play;
  }
  /** Whoever holds the hill, as a colour. */
  holder(by: number) {
    return this.play.match.teams ? TEAM_COLORS[by] : colorOf(this.play.match.player(by));
  }
  /** What the hill is marked in. */
  hillColour({ state, by }: Hill) {
    if (state === 'contested') return CONTESTED;
    return by === null ? EMPTY : this.holder(by);
  }
  /** Where a flag is drawn: on its carrier, if they are seen, or where the match has it. */
  carrier(f: FlagView) {
    const d = f.by ? this.play.bodies.get(f.by) : undefined;
    return d?.shown ? d : undefined;
  }

  /** Those that stand on the map. The hill's flies the colours of whoever holds it. */
  drawStanding(now: number) {
    const { field, match, air } = this.play;
    const { things } = field;
    const by = match.view.hill?.by ?? null;
    things.light = air;
    if (match.world.name === KEEP) {
      drawDragons(field, match.world.zone, now, match.view, still());
      return;
    }
    landmarkOf(match.world.name)?.(things.rig, still() ? 0 : now, field);
    for (const f of match.world.flags) {
      if (!field.inView(f.x, f.y + 2, f.z, 3)) continue;
      const held = f.hill && by !== null;
      const team = f.hill ? (held && match.teams ? by : -1) : TEAM_COLORS.indexOf(f.c);
      const c = held ? this.holder(by) : f.c;
      cloth(things.rig.reset().move(f.x, f.y, f.z), c, team, still() ? 0 : now + f.x);
    }
  }
  /** Each goes about on its carrier's back, and leans where it was dropped. Your own is drawn once you are seen. */
  drawCarried(now: number) {
    const { flags } = this.play.match.view;
    const relight = now > this.nextLight;
    if (relight) this.nextLight = now + LIGHT_REST;
    flags?.forEach((f, i) => this.drawOne(f, i, now, relight));
  }
  private drawOne(f: FlagView, i: number, now: number, relight: boolean) {
    const { field, match, ahead, eyes } = this.play;
    const { things } = field;
    const r = things.rig;
    if (f.by === match.myId && ahead.me && !eyes.outside) return;
    const d = this.carrier(f);
    const [x, y, z] = d ? [d.x, d.y, d.z] : f.p;
    if (!field.inView(x, y + 1.5, z, 2.5)) return;
    const light = this.lights[i];
    if (relight) field.light(x, y + 1.5, z, light);
    things.light = light;
    if (d && d.out < 0) {
      r.reset()
        .move(x, y, z)
        .ry(d.yaw)
        .move(0, d.crouch > 0.5 ? 0.1 : 0.55, 0.36);
    } else {
      const [fx, fy, fz] = f.p;
      r.reset()
        .move(fx, fy, fz)
        .ry(i * Math.PI);
      if (f.state === 'dropped') r.rz(0.3);
    }
    banner(r, TEAM_COLORS[i], i, still() ? 0 : now + i);
  }
}
