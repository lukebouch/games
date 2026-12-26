// What is in your hands as you see it: how it sways as you walk, lags as you turn, and is lit.
import { still } from '../../kit/canvas/motion.ts';
import { clamp } from '../../kit/math.ts';
import type { Frame } from '../../kit/three/rig.ts';
import type { Spot } from './eyes.ts';
import type { Held } from './figure/gun-in-hand.ts';
import type { Mine, Play } from './play.ts';

/** Seconds between two looks at the light. */
const LIGHT_REST = 0.1;
/** How much it sways at a full run, of so many metres a second. */
const SWAY = 0.014;
const FULL = 6;

/** How anything is held before the first frame. */
export const AT_REST = {
  c: '#fff',
  ammo: 20,
  reload: -1,
  kick: 0,
  bobX: 0,
  bobY: 0,
  lagX: 0,
  lagY: 0,
  tall: false,
  draw: 0,
  aim: 0,
};

export class InHand {
  private readonly play: Pick<Play, 'field' | 'match' | 'input' | 'eyes' | 'feel'>;
  private readonly light = new Float32Array([0, 0, 0, 1]);
  private readonly now = new Float32Array(4);
  private readonly tip: Spot = { x: 0, y: 0, z: 0 };
  private next = 0;
  private lagX = 0;
  private lagY = 0;
  private sway = 0;
  constructor(play: InHand['play']) {
    this.play = play;
  }
  /** Lights whatever is drawn of the hands in a frame. */
  shine(now: number) {
    const { field, eyes } = this.play;
    const { light } = this;
    if (now > this.next) {
      this.next = now + LIGHT_REST;
      field.light(eyes.cam.x, eyes.cam.y, eyes.cam.z, this.now);
      for (let i = 0; i < 4; i++) light[i] += (this.now[i] - light[i]) * 0.55;
    }
    field.hands.light = light;
  }
  /** Says in `held` how it is held for a frame. */
  hold(held: Held & { ammo: number }, m: Mine, dt: number) {
    this.follow(m, dt);
    const { field, eyes, feel } = this.play;
    const { sway } = this;
    const calm = still();
    held.ammo = m.ammo;
    held.reload = m.reload ? 1 - m.reload / m.refill : -1;
    held.aim = eyes.zoom;
    held.kick = calm ? 0 : feel.kick;
    held.bobX = calm ? 0 : Math.sin(feel.bob) * SWAY * sway;
    held.bobY = calm ? 0 : -Math.abs(Math.cos(feel.bob)) * SWAY * sway + (SWAY / 2) * sway;
    held.lagX = calm ? 0 : this.lagX;
    held.lagY = calm ? 0 : -this.lagY + clamp(m.vy * -0.005, -0.05, 0.05);
    held.tall = field.cam.aspect < 1;
    held.draw = calm ? 0 : feel.draw;
  }
  /** The end of a gun, given a rig that has gone there from your eye. */
  endOf(gun: Frame): Spot {
    const { eye } = this.play.eyes;
    const { tip } = this;
    tip.x = eye.x + gun[9];
    tip.y = eye.y + gun[10];
    tip.z = eye.z + gun[11];
    return tip;
  }
  private follow(m: Mine, dt: number) {
    const { turned } = this.play.input;
    const k = dt ? 1 - Math.exp(-dt * 12) : 0;
    this.lagX += (clamp(turned.x * 0.5, -0.05, 0.05) - this.lagX) * k;
    this.lagY += (clamp(turned.y * 0.4, -0.04, 0.04) - this.lagY) * k;
    turned.x = turned.y = 0;
    const walks = m.ground && this.play.match.view.phase === 'play';
    this.sway += ((walks ? Math.min(1, Math.hypot(m.vx, m.vz) / FULL) : 0) - this.sway) * k;
  }
}
