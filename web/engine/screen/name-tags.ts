// Names over heads: always over whoever is on your side, and over others while you look at them.
import { sees } from '../world.ts';
import type { Body } from './bodies.ts';
import type { Match, PlayerSeen, ViewSeen } from './match.ts';
import type { Play } from './play.ts';
import type { Onlooker } from './onlooker.ts';
import type { Spectator } from './spectator.ts';

/** Seconds between two looks at who is in plain sight, and for which they stay on the map after it. */
const LOOKS = 0.06;
const KEPT = 2.5;
/** How far off the screen a name is still written, in pixels, across and up or down. */
const ASIDE = 60;
const ABOVE = 20;
/** How close to the crosshair they must be: a share of the screen's height, or as a share of that and metres off. */
const CLOSE = 0.09;
const CLOSE_NEAR = 0.62;
/** What a controller's aim slows to with somebody under it. */
const DRAG = 0.5;

/** What a game knows of who can be told apart. */
type Ways<P> = {
  /** On your side. */
  mate(p: P): boolean;
  /** Others see nothing of them, or nothing of `d` from where the camera is, though there is no wall between. */
  hidden(id: number): boolean;
  veiled(d: Body): boolean;
  /** Whether it can be told who they are, from here and in this light. */
  known(p: P, d: Body): boolean;
};
type Used<P extends PlayerSeen> = Pick<Play, 'eyes' | 'input' | 'bodies' | 'hud'> & {
  readonly match: Match<ViewSeen & { players: P[] }>;
  readonly onlooker: Onlooker;
  readonly spectator: Spectator;
};

export class NameTags<P extends PlayerSeen> {
  private readonly play: Used<P>;
  private readonly ways: Ways<P>;
  private looked = 0;
  /** When each of the other side was last in plain sight, and whether anyone is, when last looked at. */
  private readonly sighted = new Map<number, number>();
  private readonly clear = new Map<number, boolean>();
  private readonly at = { x: 0, y: 0, z: 0 };
  constructor(play: Used<P>, ways: Ways<P>) {
    this.play = play;
    this.ways = ways;
  }
  /** Seconds since they were in plain sight, while that is not too long ago to go by, or null. */
  since(id: number, now: number) {
    const at = this.sighted.get(id);
    return at !== undefined && now - at < KEPT ? now - at : null;
  }
  /** Writes them for a frame on a screen `w` by `h`. `aim` is where the crosshair is from its middle, if anywhere. */
  draw(now: number, w: number, h: number, aim: { x: number; y: number } | null) {
    const { match, hud, input } = this.play;
    const check = now - this.looked > LOOKS;
    if (check) this.looked = now;
    input.drag = 1;
    hud.tags.start();
    for (const p of match.view.players) {
      const d = this.play.bodies.get(p.id);
      if (d?.shown && d.out < 0 && !this.watched(p.id)) this.write(p, d, { now, w, h, aim, check });
    }
    hud.tags.end();
  }
  /** Whether the camera is at them already. */
  private watched(id: number) {
    const { match, onlooker, spectator } = this.play;
    if (id === match.myId || (id === onlooker.chased && !onlooker.fallen)) return true;
    return match.spectating && id === spectator.watching;
  }
  private write(
    p: P,
    d: Body,
    s: { now: number; w: number; h: number; aim: { x: number; y: number } | null; check: boolean },
  ) {
    const { eyes, match, hud, input } = this.play;
    const { at, ways } = this;
    const { w, h } = s;
    const ahead = eyes.project(d.x, d.y + (d.crouch > 0.5 ? 1.45 : 2.02), d.z, w, h, at);
    const { x, y, z: far } = at;
    if (!ahead || x < -ASIDE || x > w + ASIDE || y < -ABOVE || y > h + ABOVE) return;
    const mate = match.spectating || ways.mate(p);
    if (!mate && ways.hidden(p.id)) return;
    if (!mate && s.check && this.inSight(d, 1.2) && !ways.veiled(d) && ways.known(p, d)) this.sighted.set(p.id, s.now);
    const near = this.fromAim(d, x, s) < Math.max(h * CLOSE, (h * CLOSE_NEAR) / Math.max(1, far));
    if (!mate && !near) return;
    // Looked up now and then: it is a ray to the head and one to the chest.
    if (s.check || !this.clear.has(p.id))
      this.clear.set(p.id, (this.inSight(d, d.crouch > 0.5 ? 1 : 1.6) || this.inSight(d, 0.9)) && !ways.veiled(d));
    const clear = this.clear.get(p.id)!;
    if (!mate && (!clear || !ways.known(p, d))) return;
    if (!mate) input.drag = DRAG;
    hud.tags.put(p, x, y - 4, !clear, mate);
  }
  /** How far their chest is from the crosshair, in pixels, given how far across the screen their head is. */
  private fromAim(d: Body, x: number, s: { w: number; h: number; aim: { x: number; y: number } | null }) {
    const { w, h, aim } = s;
    if (!aim) return Infinity;
    const { at } = this;
    const up = this.play.eyes.project(d.x, d.y + 1, d.z, w, h, at) ? at.y - h / 2 - aim.y : 0;
    return Math.hypot(x - w / 2 - aim.x, up);
  }
  private inSight(d: Body, up: number) {
    const { eyes, match } = this.play;
    return sees(match.world, eyes.cam.x, eyes.cam.y, eyes.cam.z, d.x, d.y + up, d.z);
  }
}
