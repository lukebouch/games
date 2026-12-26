// A gun that is fired from the map: choosing where its shot comes down, and turning a launch into firing at it.
import { eyeOf } from '../body.ts';
import type { Control } from '../control.ts';
import { cast } from '../world.ts';
import { forDevice } from '../../kit/input/device.ts';
import { clamp } from '../../kit/math.ts';
import { FIRE } from './bits.ts';
import type { Aim } from './field-map.ts';
import { empty } from './gun-sounds.ts';
import type { Mine, Play } from './play.ts';

type Lobbed = {
  /** What the gun is called. */
  name: string;
  /** How far off it can come down, and how far round there it reaches, in metres. */
  reach: number;
  blast: number;
  /** The way to look for one to come down that far off from their eye, or null if it can't reach. */
  lob(dx: number, dy: number, dz: number): { yaw: number; pitch: number } | null;
};
type Place = { x: number; z: number };
/** Metres ahead of them that the spot is to begin with, and that it goes for each pixel. */
const AHEAD = 25;
const PER_PIXEL = 0.1;
/** How much further than its reach the spot may be, so that it stays on the map as it is shown. */
const PAST = 1.08;

export class Strike {
  private readonly play: Pick<Play, 'match' | 'ahead' | 'input' | 'hud' | 'ears'>;
  private readonly gun: Lobbed;
  /** Where it would come down. Kept for the life, so it opens where it was. */
  private at: Place | null = null;
  private life = -1;
  constructor(play: Strike['play'], gun: Lobbed) {
    this.play = play;
    this.gun = gun;
  }
  /** The way to look to lob one onto the top of whatever is there. */
  private toward(m: Mine, at: Place) {
    const w = this.play.match.world;
    const top = cast(w, at.x, w.ceiling, at.z, 0, -1, 0, w.ceiling + 50);
    return this.gun.lob(at.x - m.x, (top ? top.y : 0) - eyeOf(m), at.z - m.z);
  }
  /** Moves the spot by what the mouse, stick or finger did, and has a launch fire at it for this one control. */
  steer(k: Control) {
    const { ahead, input, match, hud, ears } = this.play;
    const m = ahead.me;
    if (!m) this.at = null;
    if (!m || !input.targeting) {
      input.nudge.x = input.nudge.y = 0;
      return;
    }
    const at = this.move(m);
    if (!input.launch || match.view.phase !== 'play') return;
    const way = this.toward(m, at);
    if (!way) hud.say(`Too far for the ${this.gun.name}`, performance.now() / 1000);
    if (!way || m.down || m.reload || m.cool || !m.ammo) {
      ears.tell(empty, 0.16);
      return;
    }
    k.yaw = way.yaw;
    k.pitch = way.pitch;
    k.b |= FIRE;
  }
  private move(m: Mine) {
    const { ahead, input, match } = this.play;
    const { w, d } = match.world;
    if (!this.at || this.life !== ahead.life) {
      this.at = { x: m.x - Math.sin(input.yaw) * AHEAD, z: m.z - Math.cos(input.yaw) * AHEAD };
      this.life = ahead.life;
    }
    const { at } = this;
    at.x = clamp(at.x + input.nudge.x * PER_PIXEL, -w / 2, w / 2);
    at.z = clamp(at.z + input.nudge.y * PER_PIXEL, -d / 2, d / 2);
    input.nudge.x = input.nudge.y = 0;
    const dx = at.x - m.x;
    const dz = at.z - m.z;
    const far = Math.hypot(dx, dz);
    const most = this.gun.reach * PAST;
    if (far > most) {
      at.x = m.x + (dx / far) * most;
      at.z = m.z + (dz / far) * most;
    }
    return at;
  }

  /** The map is up to choose where one comes down. */
  get aiming() {
    return this.play.input.targeting && !!this.play.ahead.me;
  }
  /** What the map shows of it. */
  onMap(): Aim | undefined {
    const m = this.play.ahead.me;
    const { at } = this;
    if (!m || !at || !this.aiming) return undefined;
    return {
      x: at.x,
      z: at.z,
      from: { x: m.x, z: m.z },
      reach: this.gun.reach,
      blast: this.gun.blast,
      ok: !!this.toward(m, at),
      ready: !m.reload && !m.down && m.ammo > 0,
      say: forDevice(HOW),
    };
  }
}
const HOW = {
  keys: 'Move the mouse to aim · Click to fire · Right-click to close',
  pad: 'Right stick to aim · RT to fire · LT to close',
  touch: 'Drag to aim · Fire to launch · Map to close',
};
