// The map from above: your side, whoever of the other was just in plain sight, and what the match is about.
import type { Dot } from '../../../engine/screen/field-map.ts';
import { TeamPing } from '../../../engine/screen/ping.ts';
import { colorOf } from '../look.ts';
import { Minimap, type Pin } from '../minimap.ts';
import type { View } from '../protocol.ts';
import { radiusOf } from '../ring.ts';
import { TEAM_COLORS } from '../rules.ts';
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
    const { match, input, hud, eyes } = this.play;
    const ping = input.active && !input.scores ? match.own.ping : undefined;
    const name = ping && ping.by !== match.myId ? hud.name(ping.by) : 'You';
    this.call.draw(input.prefs.map ? undefined : ping, name, eyes, w, h);
    const v = match.view;
    if (match.spectating || !input.prefs.map || v.phase === 'over' || !input.active) {
      this.minimap.hide();
      return;
    }
    const { ring } = v;
    this.minimap.draw(
      match.world,
      {
        dots: this.dots(v, now),
        pins: this.pins(v),
        ping,
        ...(ring ? { ring: { x: ring.x, z: ring.z, r: radiusOf(ring, match.ringLeft()) } } : {}),
      },
      match.teams && !!this.play.ahead.me && v.phase === 'play' && !input.scores,
    );
  }
  private dots(v: View, now: number) {
    const { match, bodies, names, hud, ahead, eyes, mate } = this.play;
    const dots: Dot[] = [];
    for (const p of v.players) {
      const d = bodies.get(p.id);
      if (p.id === match.myId || !d?.shown || d.out >= 0) continue;
      const at = { x: d.x, z: d.z, yaw: d.yaw, c: colorOf(p) };
      const since = names.since(p.id, now);
      if (mate(p)) dots.push({ ...at, kind: 'mate', name: hud.name(p.id) });
      else if (since !== null) dots.push({ ...at, kind: 'foe', a: Math.min(1, FADE - since) });
    }
    const m = ahead.me;
    if (m) dots.push({ x: m.x, z: m.z, yaw: eyes.cam.yaw, c: colorOf(match.mine), kind: 'me' });
    return dots;
  }
  private pins({ hill, flags: carried }: View) {
    const { match, flags } = this.play;
    const { zone, stands } = match.world;
    const pins: Pin[] = [];
    if (hill) pins.push({ x: zone.x, z: zone.z, w: zone.w, d: zone.d, kind: 'hill', c: flags.hillColour(hill) });
    if (carried) {
      for (const s of stands) pins.push({ x: s.x, z: s.z, kind: 'stand', c: TEAM_COLORS[s.side] });
    }
    carried?.forEach((f, i) => {
      const d = flags.carrier(f);
      pins.push({ x: d ? d.x : f.p[0], z: d ? d.z : f.p[2], kind: 'flag', c: TEAM_COLORS[i] });
    });
    return pins;
  }
}
