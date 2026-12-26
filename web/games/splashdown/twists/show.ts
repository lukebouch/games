// The browser's side of the day's surprise: says what it is, and draws what comes of it.
import { still } from '../../../kit/canvas/motion.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import type { Show, Shown, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { GOLD } from '../screen/look.ts';
import type { Pin } from '../screen/minimap.ts';
import { crown } from './models.ts';
import { Procession } from './procession.ts';
import type { Way } from './sky.ts';
import { Starfall } from './starfall.ts';

export const showTwist: Show = stage => new TwistShow(stage);

class TwistShow implements Shown {
  private readonly stage: Stage;
  private readonly starfall: Starfall;
  private readonly procession: Procession;
  private latest: View | null = null;
  /** Who was wanted when last told. */
  private wanted = 0;
  /** The tick everyone is drawn at. */
  private at = 0;

  constructor(stage: Stage) {
    this.stage = stage;
    this.starfall = new Starfall(stage);
    this.procession = new Procession(stage);
  }

  view(v: View) {
    const first = !this.latest;
    this.latest = v;
    if (v.phase !== 'play') return;
    const who = v.wanted ?? 0;
    if (who !== this.wanted && who === this.stage.myId)
      this.stage.say('You are Most Wanted! Everyone can see where you are', true);
    this.wanted = who;
    this.procession.told(v, first);
  }

  frame(_dt: number, tick: number, part: number) {
    this.at = tick + part;
    const v = this.latest;
    if (!v) return;
    this.procession.plan(v);
    this.starfall.listen(v, this.at);
  }

  wear(id: number, r: Rig) {
    if (this.latest?.wanted === id) crown(r, this.stage.now());
  }

  draw(now: number, light: Light) {
    const v = this.latest;
    if (!v) return;
    const clock = still() ? 0 : now;
    this.starfall.draw(v, this.at, clock, light);
    this.procession.draw(v, this.at, clock);
  }

  /** So that paint stops on a balloon as the server has it do. */
  blocks(...way: Way) {
    return this.procession.blocks(this.latest, way);
  }

  pins(): Pin[] {
    const v = this.latest;
    if (!v) return [];
    const pins = [...this.starfall.pins(v, this.at), ...this.procession.pins(v, this.at)];
    const w = v.wanted && v.wanted !== this.stage.myId ? v.players.find(p => p.id === v.wanted)?.p : undefined;
    if (w) pins.push({ x: w[0], z: w[2], c: GOLD, kind: 'spot', name: 'Wanted' });
    return pins;
  }
}
