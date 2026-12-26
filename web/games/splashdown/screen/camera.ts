// Where the field is seen from: your own eye or from behind you, down a gun, out of whatever you have become, or looking
// on.
import { FIRST } from '../../../engine/behind.ts';
import { TICK } from '../../../shared/protocol.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { angle, clamp } from '../../../kit/math.ts';
import type { Body, Weapon } from '../fight/guns.ts';
import { GUNS, RIFLE, SNIPER, specOf } from '../fight/numbers.ts';
import type { Lens, Soul } from './given.ts';
import type { Play } from './play.ts';

/** Seconds that the Sniper's ball flies. */
export const SNIPE_FOR = GUNS[SNIPER].life * TICK;
/** The fastest that they walk, in metres a second. Whatever carries them faster doesn't shake what they hold. */
const WALK = 9;

export class Camera {
  /** Yours, while you are something else. */
  soul: Soul | null = null;
  private readonly play: Play;
  private readonly snipes = () => this.play.shots.list.some(s => s.mine && s.gun === SNIPER && !s.spent);
  constructor(play: Play) {
    this.play = play;
  }
  private through(gun: number) {
    const { ahead, input, eyes } = this.play;
    return ahead.me?.gun === gun && input.item === gun && eyes.scoped;
  }
  /** Looking down the Sniper, or the Rifle, whose scope is wider. */
  get sniping() {
    return this.through(SNIPER);
  }
  get rifling() {
    return this.through(RIFLE);
  }
  /** Looking down either, so the gun and hands are out of the way. */
  get throughScope() {
    return this.sniping || this.rifling;
  }
  /** Your own hands, and what is in them, are in sight. */
  get handsInView() {
    return !!this.play.ahead.me && !this.play.eyes.outside && !this.throughScope;
  }

  frame(now: number, dt: number) {
    const { ahead, feel, eyes, input, isle, aloft } = this.play;
    const m = ahead.me;
    this.becomes(m ? null : dt);
    this.raise(m, dt);
    const lens = m ? (isle.lens() ?? null) : null;
    if (lens) this.keepTo(lens);
    eyes.magnify(lens?.near ?? 1 + (specOf(m?.gun ?? RIFLE).zoom - 1) * eyes.zoom, input.prefs.fov, input);
    feel.settle(dt, input, !!m);
    feel.fade(dt);
    if (m) this.own(m, dt, !!lens);
    else if (this.soul) Object.assign(eyes.cam, placeOf(this.soul));
    else this.lookOn(now, dt);
    const lean = this.soul && !still() ? this.soul.roll : 0;
    eyes.aim(now, m ? feel.shake : 0, m ? aloft.roll : lean);
  }
  /** What they are by now, having gone out: with `dt` null they are themselves. */
  private becomes(dt: number | null) {
    const { match, isle, onlooker } = this.play;
    const had = this.soul;
    this.soul = (dt !== null && !match.spectating && onlooker.dead && isle.soul(dt)) || null;
    onlooker.elsewhere = !!this.soul;
    if (had && !this.soul && onlooker.chased) onlooker.moveTo(onlooker.chased);
  }
  /** Brings what they look through up to their eye. */
  private raise(m: (Body & Weapon) | null, dt: number) {
    const { eyes, input, match } = this.play;
    const { item } = input;
    // The last ball out of the Sniper is watched through the scope until it lands, and the reload is under way
    // meanwhile.
    const stays = eyes.staying(dt, !!m && input.zoom && item === SNIPER, SNIPE_FOR, this.snipes);
    const ready = !!m && (!m.reload || stays) && m.gun === item;
    eyes.raise(dt, ready && input.zoom && match.view.phase !== 'over', item);
  }
  private keepTo({ yaw, wide, low, high }: Lens) {
    const { input } = this.play;
    input.yaw = angle(yaw + clamp(angle(input.yaw - yaw), -wide, wide));
    input.pitch = clamp(input.pitch, low, high);
  }
  private own(m: Body, dt: number, looking: boolean) {
    const { eyes, feel, input, match, between, bodies, isle, aloft } = this.play;
    const walks = m.ground && match.view.phase === 'play';
    feel.walk(dt, m.crouch, walks ? Math.min(Math.hypot(m.vx, m.vz), WALK) : 0);
    eyes.open(input, feel, between.part);
    eyes.stand(isle.around() ?? match.world, looking || aloft.inside ? FIRST : input.prefs.view, dt);
    aloft.stand();
    bodies.of(match.myId).shown = eyes.outside;
  }
  private lookOn(now: number, dt: number) {
    const { match, onlooker, spectator } = this.play;
    if (match.spectating || !onlooker.look(now, dt)) spectator.look(now, dt);
  }
}
const placeOf = ({ x, y, z, yaw, pitch }: Soul) => ({ x, y, z, yaw, pitch });
