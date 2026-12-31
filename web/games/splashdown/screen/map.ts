// The island from above: your side, whoever of the others was just in plain sight or your radar finds, and the ring.
import type { Dot } from '../../../engine/screen/field-map.ts';
import { TeamPing } from '../../../engine/screen/ping.ts';
import { aheadOf, circleOf } from '../fight/ring.ts';
import type { View } from '../protocol.ts';
import { colorOf } from './look.ts';
import { Minimap } from './minimap.ts';
import type { Play } from './play.ts';

/** Seconds over which somebody goes from the map. */
const FADE = 2.5;

export class MatchMap {
  private readonly play: Play;
  private readonly minimap: Minimap;
  private readonly call: TeamPing;
  constructor(play: Play) {
    this.play = play;
    this.call = new TeamPing(play.hud.root);
    this.minimap = new Minimap(play.hud.root);
    play.input.mapCall = this.minimap.allowCalls(mark => play.ctx.send(mark));
  }
  get up() {
    return !this.minimap.root.hidden;
  }
  draw(now: number, w: number, h: number) {
    const { match, input, strike, isle, hud, eyes } = this.play;
    const ping = input.active && !input.scores && !strike.aiming ? match.own.ping : undefined;
    const name = ping && ping.by !== match.myId ? hud.name(ping.by) : 'You';
    this.call.draw(input.prefs.map ? undefined : ping, name, eyes, w, h);
    const v = match.view;
    if (match.spectating || !(input.prefs.map || strike.aiming) || v.phase === 'over' || !input.active) {
      this.minimap.hide();
      return;
    }
    const left = match.ringLeft();
    const aim = strike.onMap();
    this.minimap.draw(
      match.world,
      {
        dots: this.dots(v, now),
        pins: isle.pins(),
        ping,
        names: isle.names,
        flood: isle.flood(),
        ring: circleOf(v.ring, left),
        next: aheadOf(v.ring, left),
        ...(aim ? { aim } : {}),
      },
      match.teams && !!this.play.ahead.me && v.phase === 'play' && !input.scores,
    );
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
