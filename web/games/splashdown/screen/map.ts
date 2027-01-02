// The island from above, all of it when asked for and otherwise what is near you, in a corner: your side, whoever of the others was just in plain sight or your radar finds, and the ring.
import type { Dot } from '../../../engine/screen/field-map.ts';
import { aheadOf, circleOf } from '../fight/ring.ts';
import type { View } from '../protocol.ts';
import { colorOf } from './look.ts';
import { Minimap } from './minimap.ts';
import type { Play } from './play.ts';

/** Seconds over which somebody goes from the map. */
const FADE = 2.5;
/** How far the small one shows, in metres each way. */
const NEAR = 110;

export class MatchMap {
  private readonly play: Play;
  private readonly minimap: Minimap;
  /** The one in the corner. */
  private readonly small: Minimap;
  constructor(play: Play) {
    this.play = play;
    this.minimap = new Minimap(play.hud.root);
    this.small = new Minimap(play.hud.root, 'sd-minimap');
  }
  get up() {
    return !this.minimap.root.hidden;
  }
  draw(now: number) {
    const { match, input, strike, isle } = this.play;
    const v = match.view;
    const isLarge = !!input.prefs.map || strike.aiming;
    const isOff = match.spectating || v.phase === 'over' || !input.active;
    if (isOff || !isLarge) this.minimap.hide();
    if (isOff || isLarge) this.small.hide();
    if (isOff) return;
    const left = match.ringLeft();
    const dots = this.dots(v, now);
    const field = {
      dots,
      pins: isle.pins(),
      names: isle.names,
      flood: isle.flood(),
      ring: circleOf(v.ring, left),
      next: aheadOf(v.ring, left),
    };
    if (isLarge) {
      const aim = strike.onMap();
      this.minimap.draw(match.world, { ...field, ...(aim ? { aim } : {}) });
      return;
    }
    const me = dots.find(d => d.kind === 'me');
    if (!me) {
      this.small.hide();
      return;
    }
    const unnamed = dots.map(d => ({ ...d, name: undefined }));
    this.small.draw(match.world, { ...field, dots: unnamed, near: { x: me.x, z: me.z, r: NEAR } });
  }
  private dots(v: View, now: number) {
    const { match, bodies, names, hud, ahead, eyes, mate, isle, camera } = this.play;
    const dots: Dot[] = [];
    for (const p of v.players) {
      const d = bodies.get(p.id);
      if (p.id === match.myId || !d?.shown || d.out >= 0) continue;
      const at = { x: d.x, z: d.z, yaw: d.yaw, c: colorOf(p) };
      const since = names.since(p.id, now);
      if (mate(p)) dots.push({ ...at, kind: 'mate', name: hud.name(p.id) });
      else if (isle.hides(p.id)) continue;
      else if (isle.finds(d.x, d.z)) dots.push({ ...at, kind: 'foe' });
      else if (since !== null) dots.push({ ...at, kind: 'foe', a: Math.min(1, FADE - since) });
    }
    dots.push(...isle.dots());
    const me = ahead.me ?? camera.soul;
    if (me) dots.push({ x: me.x, z: me.z, yaw: eyes.cam.yaw, c: colorOf(match.mine), kind: 'me' });
    return dots;
  }
}
