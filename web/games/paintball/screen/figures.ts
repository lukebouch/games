// Everyone on the field, and whoever you watched fall.
import { FACING } from '../../../engine/behind.ts';
import { CLIMBING, GROUNDED, SHIELDED } from '../../../engine/match/states.ts';
import type { Body } from '../../../engine/screen/bodies.ts';
import { GLOW } from '../../../engine/screen/lights.ts';
import type { Fallen } from '../../../engine/screen/shoulder.ts';
import { HOT } from '../../../engine/shading.ts';
import * as probe from '../../../shared/client/probe.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import { isRobot } from '../../../kit/robots.ts';
import { beacon, torch } from '../gear-models.ts';
import { TICK } from '../../../shared/protocol.ts';
import { colorOf } from '../look.ts';
import { BEACON, BEACON_RANK, LAMP, POSE, fighter, type Pose } from '../models.ts';
import { LIT, PEERING, SLOSHING, UNARMED, gunOf, type PlayerView } from '../protocol.ts';
import { SLOSH, SOLO, outfitOf } from '../rules.ts';
import { swingOf } from '../physics.ts';
import type { Play } from './play.ts';

/** How thick the line round people is, in a look that draws one (style.ts). */
export const EDGE = 0.018;
/** How far round somebody any of them may be seen, in metres. */
const ROUND = 2.2;
/** The light of a light itself, and of somebody in the dark, who is only a shape. */
const LENS: Light = [0.8, 0.8, 0.8, 0];
const UNSEEN: Light = [0, 0, 0, 0.25];
const SHAPE = '#141820';
/** Of someone who can't be hit, by night. */
const NIGHT_SHIELD: Light = [0.08, 0.08, 0.08, 1];
export class Figures {
  private readonly play: Play;
  private readonly pose: Pose = { ...POSE };
  /** Somebody lying where they fell, and the light there. */
  private readonly lying: Pose = { ...POSE };
  private readonly light = new Float32Array(4);
  /** When each of those swinging their bucket was first seen to. */
  private readonly swings = new Map<number, number>();
  constructor(play: Play) {
    this.play = play;
    this.pose.wings = this.lying.wings = play.settings.elytra === 1;
  }
  draw(now: number) {
    const { match, bodies, onlooker, field } = this.play;
    const { chased, fallen } = onlooker;
    const hideRobots = !!probe.tuning.now.noRobots;
    bodies.startLights();
    for (const p of match.view.players) {
      const d = bodies.of(p.id);
      const lies = d.out >= 0;
      if ((!d.shown && !lies) || (fallen && p.id === chased && lies)) continue;
      if ((hideRobots && isRobot(p.id)) || !field.inView(d.x, d.y + 1, d.z, ROUND)) continue;
      this.drawOne(p, d, now);
      if (!lies) bodies.drawShadow(d);
    }
    if (fallen?.body && field.inView(fallen.x, fallen.y + 1, fallen.z, ROUND)) this.drawFallen(fallen);
  }
  private drawOne(p: PlayerView, d: Body, now: number) {
    const { play, pose } = this;
    const { field, bodies, camera, dark, night, match } = play;
    const { things } = field;
    const warm = camera.peering;
    const lies = d.out >= 0;
    const other = p.id !== match.myId && !lies;
    this.strike(p, d, now);
    const light = bodies.lightOn(d, now);
    things.light = warm ? HOT : light;
    // Someone just back blinks until they can be hit.
    if (!warm && d.f & SHIELDED && !lies && Math.sin(now * 22) > 0.45) things.light = night ? NIGHT_SHIELD : GLOW;
    // In the dark, without light enough to tell who they are, only a shape.
    const unseen = night && !warm && !match.spectating && other && !dark.known(p, d);
    if (unseen) {
      things.light = UNSEEN;
      things.shade = SHAPE;
    }
    things.edge = EDGE;
    fighter(things.rig.reset().move(d.x, d.y, d.z).ry(d.yaw), pose);
    things.edge = 0;
    things.shade = null;
    if (!lies && !unseen && !warm && this.beaconOf(p)) {
      things.rig.m.set(BEACON);
      things.light = LENS;
      beacon(things.rig);
    }
    if (warm && other) this.drawWarmth(d);
    if (!lies && d.f & LIT) this.drawTorch();
  }
  /**
   * A high rank's beacon glows, by day or night, though not to give away someone the dark hides. Your own would be in
   * the way of your aim from behind.
   */
  private beaconOf(p: PlayerView) {
    const { match, input } = this.play;
    return (p.rank ?? 1) >= BEACON_RANK && (p.id !== match.myId || input.prefs.view === FACING);
  }
  /** Their warmth shows through leaves, though not through anything solid. */
  private drawWarmth(d: Body) {
    const { field, dark } = this.play;
    if (dark.sight(d.x, d.y + (d.crouch > 0.5 ? 0.9 : 1.2), d.z) === 'leaves')
      fighter(field.ghosts.rig.reset().move(d.x, d.y, d.z).ry(d.yaw), this.pose);
  }
  /** Under their gun, or on their chest while their hands are full. */
  private drawTorch() {
    const { things } = this.play.field;
    things.rig.m.set(LAMP);
    torch(things.rig);
    things.light = LENS;
    things.rig.box(0.09, 0.09, 0.02, '#fff6df', 0, 0, -0.16);
  }
  /** Has them stand as they do. */
  private strike(p: PlayerView, d: Body, now: number) {
    const { pose } = this;
    const f = d.out >= 0 ? 0 : d.f;
    const rank = p.rank ?? 1;
    pose.c = colorOf(p);
    pose.team = p.team;
    pose.rank = rank;
    pose.outfit = outfitOf(rank);
    pose.stride = d.stride;
    pose.pace = d.pace;
    pose.crouch = d.crouch;
    pose.pitch = d.pitch;
    pose.climb = !!(f & CLIMBING);
    pose.air = !!f && !(f & (GROUNDED | CLIMBING));
    pose.reload = d.load;
    pose.kick = d.kick;
    pose.out = d.out;
    pose.paint = d.paint;
    pose.gun = gunOf(d.f);
    pose.bare = !!(f & UNARMED);
    pose.swipe = this.play.brushes.of(p.id);
    pose.peer = !!(f & PEERING);
    pose.slosh = this.swing(p.id, !!(f & SLOSHING), now);
  }
  /** How far through a swing of their bucket someone is, or -1. */
  private swing(id: number, on: boolean, now: number) {
    const { swings } = this;
    if (!on) {
      swings.delete(id);
      return -1;
    }
    const { match, ahead } = this.play;
    if (id === match.myId && ahead.me) return swingOf(ahead.me);
    const since = swings.get(id) ?? now;
    swings.set(id, since);
    return Math.min(1, (now - since) / (SLOSH.busy * TICK));
  }
  private drawFallen({ x, y, z, yaw, crouch, pitch, at, paint, who }: Fallen<PlayerView>) {
    const { field, camera } = this.play;
    const { things } = field;
    const { lying } = this;
    field.light(x, y + 1, z, this.light);
    things.light = camera.peering ? HOT : this.light;
    lying.c = colorOf(who);
    lying.team = who?.team ?? SOLO;
    lying.outfit = outfitOf(who?.rank ?? 1);
    lying.crouch = crouch;
    lying.pitch = pitch;
    lying.paint = paint;
    lying.out = at;
    things.edge = EDGE;
    fighter(things.rig.reset().move(x, y, z).ry(yaw), lying);
    things.edge = 0;
  }
}
