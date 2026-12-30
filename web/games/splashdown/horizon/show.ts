// What moves out past the edge of play: ships, a whale, a volcano that goes up now and then. Only for looks, all in one
// draw call, and all of it worked out from the match's own clock.
import type { Color, Material, Mesh } from 'three';
import { still } from '../../../kit/canvas/motion.ts';
import { Boxes } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { farMat } from '../../../engine/far/look.ts';
import { hash } from '../../../engine/kit.ts';
import { BELOW, sea } from '../../../engine/sea.ts';
import type { Sight } from '../../../engine/surroundings.ts';
import type { World } from '../../../engine/world.ts';
import type { Show, Shown, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { drawIsles } from './isles.ts';
import { drawTraffic } from './traffic.ts';
import { Vista } from './vista.ts';
import { drawWhales } from './whales.ts';

/** The most blocks there may be at once. */
const MOST = 1100;

export const showHorizon: Show = stage => new HorizonShow(stage);

class HorizonShow implements Shown {
  private readonly stage: Stage;
  private latest: View | null = null;
  /** The world that all this is made for, and what there is to be seen from it, or nothing. */
  private drawn: World | null = null;
  private seen: readonly Sight[] = [];
  private vista: Vista | null = null;
  /** The islands themselves, hidden with all this from under the water. */
  private land: Mesh[] = [];
  /** Seconds since the plane set off, now and a frame ago, and a number of this match's own. */
  private t = 0;
  private was = 0;
  private seed = 0;

  constructor(stage: Stage) {
    this.stage = stage;
  }

  view(v: View) {
    this.latest = v;
  }

  frame(dt: number, tick: number, part: number) {
    const v = this.latest;
    if (!v) return;
    if (still()) {
      this.t = this.was = 0;
      return;
    }
    // From when the plane set off, by the moment everyone is drawn at: before that it counts up to it.
    const to = v.phase === 'ready' ? -v.left : (tick - v.since + part) * TICK;
    const { t } = this;
    this.was = t;
    this.t = Math.abs(to - t) > 1 ? to : t + dt + (to - t - dt) * Math.min(1, dt * 3);
    this.seed = Math.floor(hash(Math.round(v.flight.x0), Math.round(v.flight.z0), 400) * 997);
  }

  draw() {
    const w = this.stage.world();
    if (w && (w !== this.drawn || (this.land.length && !this.land[0].parent))) this.begin(w);
    const { vista } = this;
    if (!w || !vista) return;
    // From under the water there is only water.
    const under = sea.mode.value === BELOW;
    const { boxes } = vista;
    boxes.mesh.visible = !under;
    for (const m of this.land) m.visible = !under;
    boxes.begin();
    if (!under) {
      vista.t = this.t;
      vista.was = this.was;
      vista.seed = this.seed;
      drawTraffic(vista);
      drawWhales(vista);
      drawIsles(vista, this.seen);
    }
    boxes.end();
  }

  /** Another field: everything is made anew, once the islands that field has are there. */
  private begin(w: World) {
    const { field } = this.stage;
    const { land } = w.backdrop;
    this.vista?.boxes.mesh.removeFromParent();
    this.vista?.boxes.dispose();
    this.vista = null;
    this.drawn = w;
    this.seen = land?.far?.seen ?? [];
    this.land = [];
    if (!this.seen.length) return;
    this.land = (field.stage.children as Mesh[]).filter(o => made(o)?.kind === 'far');
    if (!this.land.length) {
      this.drawn = null;
      return;
    }
    const boxes = new Boxes(MOST, farMat(made(this.land[0])!.sky, true));
    boxes.mesh.renderOrder = 1;
    field.stage.add(boxes.mesh);
    this.vista = new Vista(this.stage, boxes, land?.water ?? 0, land?.far?.origin);
  }
}

/** What the engine has written down of what something is made of (engine/ultra/). */
const made = (o: Mesh) =>
  (o.material as Material | undefined)?.userData?.ultra as { kind: string; sky: Color } | undefined;
