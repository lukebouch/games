// One clockwork souvenir per map. The head and the duck it belongs to already
// exist in the level. A spring, a hat and a key share the wildlife draw call.
import type { Vector3 } from 'three';
import type { Rig } from '../../kit/three/rig.ts';
import { lightAt } from './bake.ts';
import { cast, type Box, type World } from './world.ts';
import type { SceneryCue } from './scenery.ts';

const gold = '#f9b437', glint = '#ffe887', brass = '#ac5829', ink = '#17233d', cream = '#fff1ce', red = '#dd3433';
const sides = [-1, 1] as const;
const TAU = Math.PI * 2;

function key(r: Rig, angle: number) {
  r.rx(angle).box(.15, .045, .045, brass, .07).box(.051, .083, .083, glint, .03);
  r.move(.18, 0, 0).box(.109, .033, .046, gold);
  for (const s of sides) {
    for (const p of sides) {
      r.push().move(p * .058, s * .032, 0).rz(-s * p * .49).box(.034, .08, .044, gold).pop();
      r.push().move(p * .061, s * .093, 0).rz(s * p * .43).box(.034, .075, .044, gold).pop();
    }
    r.box(.111, .032, .046, glint, 0, .13 * s);
  }
}

/** Local +Z faces the bill. Each cap fits the 40 cm square head, including on
 * the three ducks hidden under a low bridge or in a tunnel. */
function hat(r: Rig, map: string, turn: number) {
  switch (map) {
    case 'Old Town': // A mandarin with a pair of fresh leaves
      r.up(.42, .047, .42, '#197457').up(.37, .1, .37, '#ff7420', 0, .047).up(.26, .06, .26, '#ff9423', 0, .147);
      for (const s of sides) r.push().move(0, .21, 0).rz(.34 * s).box(.17, .046, .1, s > 0 ? '#6dc42c' : '#399643', .08 * s).pop();
      break;
    case 'Fort Paintball': // A crystal cavern miner’s headlamp
      r.up(.47, .046, .52, '#255889', 0, 0, .04).up(.39, .103, .4, '#278cb1', 0, .046).up(.3, .06, .31, '#42b4d0', 0, .149);
      r.box(.14, .14, .056, ink, 0, .112, .21).box(.1, .1, .04, '#68fff6', 0, .112, .255).box(.044, .044, .02, cream, -.018, .13, .278);
      break;
    case 'Mill Creek':
      r.up(.418, .052, .414, red).up(.28, .15, .28, cream, 0, .052).up(.19, .055, .19, red, 0, .202);
      r.move(0, .167, .18).rz(.69 + turn * 3).box(.079, .079, .087, gold);
      for (let i = 0; i < 4; i++) r.rz(TAU / 4).box(.026, .128, .029, brass, 0, .092).box(.068, .084, .025, '#ffe096', .036, .119);
      break;
    case 'Castle Creek':
      r.up(.42, .05, .42, gold).up(.35, .089, .35, '#ab2044', 0, .05).up(.395, .038, .39, glint, 0, .139);
      for (let i = 0; i < 4; i++) r.ry(TAU / 4).up(.068, .063, .068, gold, .16, .177, .16).box(.068, .068, .038, '#12bcac', 0, .096, .181);
      r.up(.077, .067, .077, glint, 0, .177);
      break;
    case 'Lakeside Camp': // A scout’s broad brim, pine badge and hat cord
      r.up(.57, .044, .51, '#a2662c').up(.35, .129, .35, '#db9a46', 0, .044).up(.24, .044, .24, '#e8b45d', 0, .173);
      r.up(.37, .055, .37, '#17634a', 0, .05).box(.092, .041, .025, '#9add54', 0, .107, .19).box(.052, .043, .025, '#9add54', 0, .149, .19);
      break;
    case 'Alpine Pass':
      r.up(.478, .053, .44, '#0b644f').up(.37, .11, .35, '#1a916b', 0, .053).up(.268, .06, .266, '#40ae71', 0, .163);
      r.up(.39, .042, .37, red, 0, .062).move(-.166, .077, .105).rz(.46);
      r.up(.039, .209, .032, cream).up(.086, .115, .046, cream, 0, .123).up(.062, .056, .045, red, 0, .238);
      break;
    case 'Harbour Town': // The ferry captain
      r.up(.41, .043, .465, ink, 0, 0, .046).up(.391, .078, .393, '#224e81', 0, .043).up(.466, .077, .462, cream, 0, .121);
      r.up(.355, .033, .35, cream, 0, .198).box(.033, .11, .03, gold, 0, .111, .238);
      for (const s of sides) r.push().move(0, .064, .238).rz(.39 * s).box(.083, .025, .029, gold, s * .039).pop();
      break;
    case 'Pirate Cove':
      r.up(.51, .041, .41, '#c6272c').up(.41, .208, .39, ink, 0, .041).up(.27, .041, .3, ink, 0, .249);
      for (const s of sides) r.push().move(s * .19, .14, 0).rz(s * .49).box(.216, .133, .427, ink, s * .037).box(.217, .032, .424, gold, s * .037, .08).pop();
      r.box(.135, .096, .025, cream, 0, .173, .199).box(.082, .041, .025, cream, 0, .105, .199);
      for (const s of sides) r.box(.033, .039, .019, ink, s * .032, .167, .216);
      break;
    case 'Adventure Island':
      r.up(.425, .041, .46, '#2478cc', 0, 0, .028);
      for (const s of sides) r.up(.19, .102, .37, s < 0 ? red : '#5bca93', s * .095, .041);
      r.up(.25, .057, .25, gold, 0, .143).up(.039, .086, .039, ink, 0, .2);
      r.move(0, .269, 0).ry(turn * 4).box(.085, .068, .085, red);
      for (const s of sides) r.box(.218, .036, .086, s < 0 ? '#2378eb' : '#ff6926', s * .134);
      break;
    case 'Lantern Express': // A lotus that opens on the bell’s loop
      r.up(.142, .042, .142, '#3cac82').up(.104, .1, .104, '#ffb629', 0, .042);
      for (let i = 0; i < 6; i++) r.ry(TAU / 6).push().move(0, .037, .044).rx(.37 + .8 * Math.sin(turn * .5) ** 2).up(.1, .143, .055, i % 2 ? '#ff7890' : '#ffb6ba').pop();
      break;
    default: // A curled cowboy brim in Gold Rush Gulch
      r.up(.47, .049, .51, '#914620').up(.343, .122, .32, '#d58c3a', 0, .049).up(.29, .051, .258, '#e0a14b', 0, .171);
      r.up(.36, .066, .34, red, 0, .052);
      for (const s of sides) r.push().move(.224 * s, .021, 0).rz(s * .48).box(.136, .049, .494, '#ad5e2e', s * .061).pop();
      r.move(0, .09, .174).rz(Math.PI / 4).box(.069, .069, .038, glint);
  }
}

export class Windup {
  private x: number;
  private y: number;
  private z: number;
  private yaw: number;
  private bell: boolean;
  private map: string;
  private wound = -Infinity;
  private pending = false;
  readonly light = new Float32Array(4);
  readonly body: Box;
  /** Use the original solid under a decorative head or loop for the hit test.
   * Its offset from the head gives the facing after turning a piece. */
  static at(w: World, top: Box) {
    const x = (top.x0 + top.x1) / 2, z = (top.z0 + top.z1) / 2;
    const hit = cast(w, x, top.y0, z, 0, -1, 0, .2);
    if (!hit || hit.box < 0) return;
    const body = w.boxes[hit.box];
    if (top.emit === 'bell' ? !body.hide : body.voice !== 'quack') return;
    return new Windup(w, top, body, x, z);
  }
  private constructor(w: World, top: Box, body: Box, x: number, z: number) {
    this.map = top.emit === 'bell' ? 'Lantern Express' : w.name;
    this.x = x; this.y = top.y1; this.z = z;
    this.body = body; this.bell = top.emit === 'bell';
    this.yaw = this.bell ? 0 : Math.atan2(x - (body.x0 + body.x1) / 2, z - (body.z0 + body.z1) / 2);
    lightAt(w, x, this.y + .1, z, this.light);
    for (let i = 0; i < 3; i++) this.light[i] *= .5;
  }
  wind(t: number) {
    if (t - this.wound <= 2.8) return;
    this.wound = t;
    this.pending = true;
  }
  draw(r: Rig, eye: Vector3, t: number, hear?: SceneryCue) {
    const d = Math.hypot(this.x - eye.x, this.y - eye.y, this.z - eye.z);
    if (d > 32 || d < .4) return;
    const age = t - this.wound, u = age >= 2.6 || age <= 0 ? 0 : age / 2.6;
    // The key unwinds quickly. The spring pops high, bounces and settles back on the head.
    const turn = TAU * (1 - (1 - u) ** 3), lift = .205 * Math.abs(Math.sin(12 * u)) * (1 - u) ** 2;
    if (this.pending && age >= .16) {
      this.pending = false;
      if (d < 16 && age < .3) hear?.('ratchet', this.x, this.y + lift / 2, this.z, .32);
    }
    r.reset().move(this.x, this.y, this.z).ry(this.yaw);
    if (!this.bell) {
      // Painted catchlights. A quick wink as the hat snaps upwards.
      for (const s of sides) {
        if (s === 1 && age > .125 && age < .315) {
          r.box(.082, .094, .044, '#ffca29', .12, -.1275, .222).box(.083, .017, .016, ink, .12, -.13, .247);
        } else r.box(.025, .026, .015, cream, s * .12 - .012, -.111, .241);
      }
    }
    r.push();
    if (this.bell) r.ry(Math.PI).move(.22, -.36, 0).scale(.81);
    else r.move(.335, -.568, -.16);
    key(r, turn * 3 - .13);
    r.pop();
    if (lift > .001) {
      r.up(.055, lift, .055, brass);
      for (let j = 1; j < 4; j++) r.box(.09, .016, .09, glint, 0, lift * j / 4);
    }
    hat(r.move(0, lift, 0).ry(turn).rz(lift * .94), this.map, turn);
  }
}
