// Where the field is seen from: your own eye or from behind you, down a gun, or looking on.
import { TICK } from '../../../shared/protocol.ts';
import { GUNS, RIFLE, SNIPER, THERMAL, THERMAL_ZOOM, specOf } from '../rules.ts';
import type { Body, Weapon } from '../physics.ts';
import type { Play } from './play.ts';

/** Seconds that the Sniper's ball flies. */
export const SNIPE_FOR = GUNS[SNIPER].life * TICK;

export class Camera {
  private readonly play: Play;
  private readonly snipes = () => this.play.shots.list.some(s => s.mine && s.gun === SNIPER && !s.spent);
  constructor(play: Play) {
    this.play = play;
  }
  private through(item: number) {
    return this.play.input.item === item && this.play.eyes.scoped;
  }
  /** Looking down the Sniper, whose scope sees in the dark, or the Rifle, whose scope is wider and doesn't. */
  get sniping() {
    return this.play.ahead.me?.gun === SNIPER && this.through(SNIPER);
  }
  get rifling() {
    return this.play.ahead.me?.gun === RIFLE && this.through(RIFLE);
  }
  /** Looking down either, so the gun and hands are out of the way. */
  get throughScope() {
    return this.sniping || this.rifling;
  }
  /** Looking through the binoculars. */
  get peering() {
    return !!this.play.ahead.me && this.through(THERMAL);
  }
  /** Your own hands, and what is in them, are in sight. */
  get handsInView() {
    return !!this.play.ahead.me && !this.play.eyes.outside && !this.throughScope && !this.peering;
  }

  frame(now: number, dt: number) {
    const { ahead, feel, eyes, input, match, onlooker, spectator } = this.play;
    const m = ahead.me;
    this.raise(m, dt);
    feel.settle(dt, input, !!m);
    feel.fade(dt);
    if (m) this.own(m, dt);
    else if (match.spectating || !onlooker.look(now, dt)) spectator.look(now, dt);
    eyes.aim(now, m ? feel.shake : 0);
  }
  /** Brings what they look through up to their eye. */
  private raise(m: (Body & Weapon) | null, dt: number) {
    const { eyes, input, match } = this.play;
    const { item } = input;
    // The last ball out of the Sniper is watched through the scope until it lands, and the reload is under way
    // meanwhile.
    const stays = eyes.staying(dt, !!m && input.zoom && item === SNIPER, SNIPE_FOR, this.snipes);
    const ready = !!m && (!m.reload || stays) && !m.swing && m.gun === item && !m.down;
    const up = !!m && input.zoom && (item === THERMAL || ready) && match.view.phase !== 'over';
    eyes.raise(dt, up, item);
    const most = item === THERMAL ? THERMAL_ZOOM : specOf(m?.gun ?? RIFLE).zoom;
    eyes.magnify(1 + (most - 1) * eyes.zoom, input.prefs.fov, input);
  }
  private own(m: Body, dt: number) {
    const { eyes, feel, input, match, between, bodies } = this.play;
    feel.walk(dt, m.crouch, m.ground && match.view.phase === 'play' ? Math.hypot(m.vx, m.vz) : 0);
    eyes.open(input, feel, between.part);
    eyes.stand(match.world, input.prefs.view, dt);
    bodies.of(match.myId).shown = eyes.outside;
  }
}
