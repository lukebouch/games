// Everyone on the island, however the way they go has them, and whoever you watched fall.
import { CLIMBING, GROUNDED, SHIELDED } from '../../../engine/match/states.ts';
import type { Body } from '../../../engine/screen/bodies.ts';
import { GLOW } from '../../../engine/screen/lights.ts';
import type { Fallen } from '../../../engine/screen/shoulder.ts';
import { gunOf, type PlayerView } from '../fight/messages.ts';
import { SOLO } from '../fight/numbers.ts';
import type { Hang } from './given.ts';
import { colorOf } from './look.ts';
import { POSE, fighter, type Pose } from './models.ts';
import type { Play } from './play.ts';

/** How high their chest is over their feet. */
const CHEST = 1.25;
/** How far forward they lie on wings, along the way they go, in radians. */
const GLIDE = -0.95;
/** How far down crouching takes what they wear. */
const SQUAT = 0.45;
/** How far round somebody any of them may be seen, in metres. */
const ROUND = 2.2;

export class Figures {
  private readonly play: Play;
  private readonly pose: Pose = { ...POSE };
  /** Somebody lying where they fell, and the light there. */
  private readonly lying: Pose = { ...POSE };
  private readonly light = new Float32Array(4);
  constructor(play: Play) {
    this.play = play;
  }
  draw(now: number) {
    const { match, bodies, onlooker, field, isle } = this.play;
    const { chased, fallen } = onlooker;
    bodies.startLights();
    for (const p of match.view.players) {
      const d = bodies.of(p.id);
      const lies = d.out >= 0;
      if ((!d.shown && !lies) || (fallen && p.id === chased && lies)) continue;
      if (!field.inView(d.x, d.y + 1, d.z, ROUND) || (!lies && isle.hides(p.id))) continue;
      this.drawOne(p, d, now);
      if (!lies) bodies.drawShadow(d);
    }
    if (fallen?.body && field.inView(fallen.x, fallen.y + 1, fallen.z, ROUND)) this.drawFallen(fallen, chased);
  }
  private drawOne(p: PlayerView, d: Body, now: number) {
    const { pose } = this;
    const { field, bodies, isle } = this.play;
    const { things } = field;
    const lies = d.out >= 0;
    const light = bodies.lightOn(d, now);
    // Someone just back blinks until they can be hit.
    things.light = d.f & SHIELDED && !lies && Math.sin(now * 22) > 0.45 ? GLOW : light;
    const hang = lies ? null : isle.hang(p.id);
    this.strike(p, d);
    this.bend(d, hang);
    fighter(this.stand(d, hang), pose);
    if (lies) return;
    const worn = this.stand(d, hang, SQUAT * d.crouch);
    isle.wear(p.id, hang?.twist ? worn.ry(hang.twist) : worn);
  }
  /** Goes to where they are, the way up they are. On their own feet that is `down` lower. */
  private stand(d: Body, hang: Hang | null, down = 0) {
    const r = this.play.field.things.rig.reset();
    if (!hang)
      return r
        .move(d.x, d.y - down, d.z)
        .ry(d.yaw)
        .rx(this.pose.wings ? GLIDE : 0);
    return r
      .move(d.x, d.y + (hang.up ?? CHEST), d.z)
      .ry(hang.swim ? d.yaw : hang.yaw)
      .rx(tiltOf(d, hang))
      .rz(-hang.roll)
      .move(0, -CHEST, 0);
  }
  /** Has them stand as they do. */
  private strike(p: PlayerView, d: Body) {
    const { pose } = this;
    const { isle } = this.play;
    const f = d.out >= 0 ? 0 : d.f;
    pose.c = colorOf(p);
    pose.team = p.team;
    pose.wear = isle.dress(p.id);
    pose.stride = d.stride;
    pose.pace = d.pace;
    pose.crouch = d.crouch;
    pose.pitch = d.pitch;
    pose.climb = !!(f & CLIMBING);
    pose.air = !!f && !(f & (GROUNDED | CLIMBING));
    pose.reload = d.load;
    pose.kick = d.kick;
    pose.out = d.out;
    pose.gun = gunOf(d.f);
    pose.wings = isle.wings(p.id);
  }
  /** Has them hold on, sit or swim as the way they go asks. */
  private bend(d: Body, hang: Hang | null) {
    const { pose } = this;
    pose.hands = hang?.hands;
    pose.sit = hang?.sit;
    pose.twist = hang?.twist;
    pose.swim = hang?.swim;
    pose.grip = hang?.grip;
    pose.legs = hang?.legs;
    pose.nod = hang?.nod;
    pose.turn = hang?.turn;
    if (!hang) return;
    pose.pace = 0;
    if (hang.legs) pose.crouch = 0;
    // They look and aim where they did, however they lie.
    if (hang.swim || hang.aims) pose.pitch = d.pitch - tiltOf(d, hang) * Math.cos(hang.twist ?? 0);
  }
  private drawFallen({ x, y, z, yaw, crouch, pitch, at, who }: Fallen<PlayerView>, id: number) {
    const { field, isle } = this.play;
    const { things } = field;
    const { lying } = this;
    field.light(x, y + 1, z, this.light);
    things.light = this.light;
    lying.c = colorOf(who);
    lying.team = who?.team ?? SOLO;
    lying.wear = isle.dress(id);
    lying.crouch = crouch;
    lying.pitch = pitch;
    lying.out = at;
    fighter(things.rig.reset().move(x, y, z).ry(yaw), lying);
  }
}
/** How far nose up they are. */
const tiltOf = (d: Body, { pitch, swim }: Hang) => pitch + (swim ? d.pitch * swim.follow : 0);
