// What can be made out: at night by the lights that are on, and through the binoculars by how warm it is.
import type { Beam } from '../../../engine/beams.ts';
import { FACING } from '../../../engine/behind.ts';
import { falls, glows, throughLeaves } from '../../../engine/lamps.ts';
import { DARK_NEAR, EYE, EYE_LOW } from '../../../engine/numbers.ts';
import { ZOOM } from '../../../engine/screen/bits.ts';
import type { Body } from '../../../engine/screen/bodies.ts';
import { EYES, SCOPE, THERMAL } from '../../../engine/shading.ts';
import { murky, sees } from '../../../engine/world.ts';
import { angle, lerp } from '../../../kit/math.ts';
import { lampsIn, shineOf } from '../night.ts';
import { LIT, gunBits, holding, type PlayerView } from '../protocol.ts';
import type { Play } from './play.ts';

/** How far off the binoculars feel someone's warmth just out of view, in metres, and how far round, in radians. */
const HEAT_FAR = 90;
const HEAT_WIDE = 1.2;

export class Dark {
  private readonly play: Play;
  private readonly beams: Beam[] = [];
  constructor(play: Play) {
    this.play = play;
  }
  /** Your lights that are on. */
  get mine() {
    const { ahead, input } = this.play;
    return ahead.me ? shineOf(input.lamps | (input.zoom ? ZOOM : 0) | holding(input.item)) : 0;
  }
  /** Every light that is on, for a frame, and what it is all looked at with. */
  light() {
    const { match, ahead, bodies, field, camera } = this.play;
    const { beams } = this;
    beams.length = 0;
    for (const p of match.view.players) {
      const d = bodies.get(p.id);
      if (p.id === match.myId && ahead.me) this.shine(this.mine | gunBits(ahead.me.gun));
      else if (d?.shown && d.out < 0) {
        const { x, z, yaw, pitch } = d;
        const y = d.y + lerp(EYE, EYE_LOW, d.crouch);
        for (const l of lampsIn(d.f)) beams.push({ x, y, z, yaw, pitch, ...l, mine: false });
      }
    }
    if (camera.peering) field.look(THERMAL);
    else field.look(camera.sniping ? SCOPE : EYES);
    field.shine(beams);
  }
  private shine(f: number) {
    const { eyes, input } = this.play;
    const mine = !eyes.outside;
    const hideGlare = !mine && input.prefs.view === FACING;
    for (const l of lampsIn(f)) this.beams.push({ ...eyes.eye, ...l, mine, hideGlare });
  }
  /** Whether there is light enough to tell who somebody is. The binoculars only show that someone is there. */
  known(p: PlayerView, d: Body) {
    const { match, eyes, night, camera, ahead } = this.play;
    const { cam } = eyes;
    const w = match.world;
    const low = d.crouch > 0.5;
    // Nor is anybody made out through deep water.
    if (murky(w, cam.x, cam.y, cam.z, d.x, d.y + (low ? EYE_LOW : EYE), d.z)) return false;
    if (!night) return true;
    if (camera.peering) return false;
    if (camera.sniping || p.f & LIT) return true;
    const y = d.y + (low ? 0.7 : 1.1);
    const from = ahead.me ? eyes.eye : cam;
    return (
      Math.hypot(d.x - from.x, y - from.y, d.z - from.z) < DARK_NEAR ||
      glows(w, d.x, y, d.z) ||
      this.beams.some(b => falls(w, b, d.x, y, d.z))
    );
  }
  /** How a place is seen from here, or null if something solid is in the way. */
  sight(x: number, y: number, z: number): 'clear' | 'leaves' | null {
    const w = this.play.match.world;
    const { cam } = this.play.eyes;
    if (sees(w, cam.x, cam.y, cam.z, x, y, z)) return 'clear';
    return throughLeaves(w, cam.x, cam.y, cam.z, x, y, z) ? 'leaves' : null;
  }
  /**
   * How warm it is just past each side of the binoculars' view, left then right: someone of the other side there, in
   * sight or behind leaves, the nearer the warmer.
   */
  heat(): [left: number, right: number] | null {
    const { match, eyes, bodies, field, camera } = this.play;
    if (!camera.peering) return null;
    const out: [number, number] = [0, 0];
    const { cam } = eyes;
    const half = Math.atan(Math.tan((field.cam.fov * Math.PI) / 360) * field.cam.aspect);
    for (const p of match.view.players) {
      const d = bodies.get(p.id);
      if (p.id === match.myId || !d?.shown || d.out >= 0 || this.play.mate(p)) continue;
      const dx = d.x - cam.x;
      const dz = d.z - cam.z;
      const far = Math.hypot(dx, dz);
      const round = angle(Math.atan2(-dx, -dz) - cam.yaw);
      const aside = Math.abs(round);
      if (far > HEAT_FAR || aside < half || aside > half + HEAT_WIDE) continue;
      if (!this.sight(d.x, d.y + 1.1, d.z)) continue;
      const side = round > 0 ? 0 : 1;
      out[side] = Math.max(out[side], 1 - far / HEAT_FAR);
    }
    return out;
  }
}
