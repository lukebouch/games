// Circuit paintball markers. The bore runs along -z, 3 cm above the centre of the receiver.
// In a player's hands and in the gun picker we see the paint, instruments and hardware up close.
// Across the field keep the silhouette but spend fewer boxes on it.
import type { Rig } from '../../kit/three/rig.ts';
import { C } from './look.ts';
import { GUNS, MACHINE, PISTOL, RIFLE, RPG, SNIPER, type Gun } from './rules.ts';

export const HAND_BOXES = 320;
export const STEEL = '#444b63';
const { ink, cream, lens } = C;
const rubber = '#161d30', shell = '#edf3f4', trim = '#ff731f';
export const BRASS = '#efb657';
const sides = [-1, 1];

type Point = readonly [number, number, number];
export const HELD: Record<Gun, { barrel: number; grip: Point; fore: Point; stock: number; top: number }> = {
  [RIFLE]:   { barrel: 0.87, grip: [0, -0.2, 0.17], fore: [0, -0.19, -0.2], stock: 0.68, top: 0.3 },
  [SNIPER]:  { barrel: 1.52, grip: [0, -0.2, 0.17], fore: [0, -0.1, -0.4], stock: 0.8, top: 0.36 },
  [PISTOL]:  { barrel: 0.55, grip: [0, -0.2, 0.17], fore: [0, -0.24, 0.08], stock: 0.25, top: 0.2 },
  [MACHINE]: { barrel: 1.06, grip: [0, -0.2, 0.17], fore: [0, -0.19, -0.4], stock: 0.68, top: 0.31 },
  [RPG]:     { barrel: 1.02, grip: [0, -0.2, 0.17], fore: [0, -0.21, -0.36], stock: 0.6, top: 0.24 },
};

/** Four intersecting strips form an octagon. Stagger their ends to avoid coplanar faces. */
function sleeve(r: Rig, d: number, length: number, color: string, z: number, detail: boolean) {
  if (!detail) { r.box(d, d, length, color, 0, 0, z); return; }
  r.push().move(0, 0, z);
  for (let i = 0; i < 4; i++) r.box(d, d * .4142, length - i * .0005, color).rz(Math.PI / 4);
  r.pop();
}

function barrel(r: Rig, gun: Gun, c: string, detail: boolean) {
  const end = -HELD[gun].barrel, heavy = gun === MACHINE, small = gun === PISTOL;
  const d = heavy ? .18 : small ? .103 : .12, length = small ? .09 : .15;
  r.push().move(0, .03, 0);
  sleeve(r, d * .58, .009, rubber, end + .0045, detail);
  sleeve(r, d, length, ink, end + length / 2 + .002, detail);
  sleeve(r, d + .012, length * .46, c, end + length * .5, detail);
  sleeve(r, d + .008, .015, trim, end + length * .84, detail);
  const back = gun === SNIPER ? -.56 : -.16, a = end + length, span = back - a;
  r.box(.067, .067, span, STEEL, 0, 0, a + span / 2);
  const shroud = span * (gun === SNIPER ? .42 : .76);
  r.box(d, d * .94, shroud, shell, 0, 0, back - shroud / 2)
    .box(d + .006, .025, shroud, c, 0, -.028, back - shroud / 2);
  for (let i = 0; i < (heavy ? 6 : 3); i++) {
    r.push().move(0, .022, back - shroud + .034 + i * (small ? .036 : .055)).rx(-.42)
      .box(d + .01, d * .42, small ? .016 : .025, rubber).pop();
  }
  if (detail) r.box(.047, .012, shroud * .85, c, 0, d * .47, back - shroud / 2);
  if (heavy) {
    r.box(.09, .04, .4, c, 0, .09, -.54);
    for (const s of sides) r.box(.049, .05, span, STEEL, s * .07, -.061, back - span / 2);
    sleeve(r, .204, .075, ink, -.79, detail);
    sleeve(r, .21, .021, trim, -.8, detail);
  }
  r.pop();
}

function grip(r: Rig, detail: boolean) {
  r.push().move(0, -.055, .136).rx(-.23)
    .box(.099, .292, .117, rubber, 0, -.14)
    .box(.106, .203, .092, ink, 0, -.145)
    .box(.112, .034, .14, trim, 0, -.281);
  if (detail) for (let i = 0; i < 4; i++) r.box(.109, .013, .08, rubber, 0, -.085 - i * .039);
  r.pop().box(.033, .024, .162, STEEL, 0, -.166, .02)
    .limb(0, -.16, -.057, 0, -.064, -.087, .025, STEEL)
    .box(.022, .085, .026, trim, 0, -.105, .044);
}

function stock(r: Rig, gun: Gun, c: string, detail: boolean) {
  if (gun === SNIPER) {
    const z = HELD[gun].stock - .04;
    r.box(.095, .067, z - .22, ink, 0, .015, (z + .22) / 2)
      .limb(0, -.068, .21, 0, -.158, z, .05, STEEL)
      .box(.137, .29, .065, rubber, 0, -.052, z)
      .box(.14, .187, .04, c, 0, -.047, z - .04);
    r.box(.12, .05, .23, shell, 0, .055, z - .165).box(.125, .018, .16, trim, 0, .057, z - .145);
    return;
  }
  // A bottle, neck and rubber boot, with two straps over the enamel.
  r.push().move(0, -.048, .214).rx(.32);
  sleeve(r, .094, .135, STEEL, .06, detail);
  sleeve(r, .15, .061, trim, .13, detail);
  sleeve(r, .19, .286, shell, .294, detail);
  sleeve(r, .198, .122, c, .29, detail);
  sleeve(r, .203, .016, ink, .327, detail);
  sleeve(r, .165, .05, rubber, .454, detail);
  r.pop();
}

/** The five bars on the rear of the hopper track the paint level. */
function gauge(r: Rig, fill: number) {
  r.box(.154, .066, .017, rubber);
  for (let i = 0; i < 5; i++) {
    const on = i < Math.ceil(fill * 5), color = on ? fill <= .2 ? '#ff4a34' : '#beff55' : STEEL;
    r.push().move((i - 2) * .026, 0, .01).rz(-.26).box(.017, .034, .007, color).pop();
  }
}

// A low double feed on the pistol, a wide two-storey hopper on the others.
function hopper(r: Rig, gun: Gun, c: string, ammo?: number) {
  const small = gun === PISTOL, heavy = gun === MACHINE, detail = ammo !== undefined;
  const w = small ? .18 : heavy ? .32 : .265, h = small ? .084 : .151, d = heavy ? .429 : .37;
  const end = d / 2, y = .126 + h / 2, top = y + h / 2;
  r.box(w - .046, .063, d - .04, ink, 0, .097).box(w, h, .035, ink, 0, y, -end);
  const wall = (s: number) => {
    const x = s * (w / 2 - .016);
    r.box(.032, h, d, ink, x, y)
      .box(.042, .024, d + .014, shell, x, top - .01)
      .box(.044, h * .52, d * .82, c, x, y - .01);
    r.push().move(x, y, .055).rx(-.47).box(.05, h, .042, cream).box(.05, h, .017, trim, 0, 0, .04).pop();
  };
  // A low, swept nose on the rifle. The heavy feed has an armoured crossbar and an exposed belt.
  if (gun === RIFLE) {
    r.push().move(0, y - .023, -end - .037).rx(.57)
      .box(w - .018, h, .104, shell).box(w - .012, .046, .109, c, 0, -.018)
      .box(w - .006, .016, .112, trim, 0, .018).pop();
  }
  if (heavy) {
    r.box(w + .06, .05, .094, shell, 0, top - .025, -end + .016);
    for (const s of sides) r.box(.046, .105, .348, ink, s * .164, y - .014)
      .box(.056, .024, .35, trim, s * .164, y + .043);
    if (detail) for (let i = 0; i < 5; i++) {
      const z = (i - 2) * .068;
      r.box(.064, .08, .055, BRASS, -.202, y - .026, z);
      if (i < ammo) r.box(.05, .044, .047, c, -.202, y + .035, z);
    }
  }
  wall(1);
  const fill = ammo === undefined ? 1 : Math.min(1, ammo / GUNS[gun].hopper);
  if (!detail) r.box(w - .064, h * .9, d - .036, c, 0, y);
  else {
    const rows = heavy || small ? 5 : 4, cols = small ? 2 : 3, layer = rows * cols;
    const n = Math.ceil(fill * layer * (small ? 1 : 2));
    for (let i = 0; i < n; i++) {
      const x = (i % cols - (cols - 1) / 2) * (w - .064) / cols, z = (Math.floor(i % layer / cols) - (rows - 1) / 2) * (d - .035) / rows;
      const up = .163 + Math.floor(i / layer) * .071 + (i % 3) * .003;
      r.push().move(x, up, z).ry(Math.sin(i * 7) * .2)
        .box(.059, .05, .058, c).box(.048, .015, .046, c, 0, .029)
        .box(.018, .005, .012, cream, -.01, .037, -.006).pop();
    }
  }
  wall(-1);
  r.box(w, h, .033, ink, 0, y, end).box(w + .008, .021, .04, shell, 0, top - .008, end);
  if (detail) {
    if (small) {
      for (const s of sides) r.box(.037, .046, .064, rubber, s * .068, top + .012, end - .012)
        .box(.018, .018, .008, trim, s * .068, top + .014, end + .022);
      r.box(.027, .046, .039, trim, 0, top + .009, -end);
    } else if (heavy) {
      for (const s of sides) r.box(.053, .156, .049, STEEL, s * .143, y, end)
        .box(.039, .037, .017, rubber, s * .142, y + .05, end + .023)
        .box(.019, .019, .014, cream, s * .142, y + .05, end + .029);
      for (let i = -2; i <= 2; i++) r.push().move(i * .035, y - .056, end + .019).rz(-.51).box(.019, .027, .011, trim).pop();
    } else {
      for (const s of sides) r.push().move(s * .101, y, end + .002).rz(-s * .26)
        .box(.058, .143, .052, shell).box(.061, .03, .058, c, 0, .016).pop();
    }
    r.push().move(0, y + (heavy ? .007 : -.006), end + .02).scale(small ? .71 : gun === RIFLE ? .88 : 1);
    gauge(r, fill); r.pop();
    if (gun === RIFLE) for (const s of sides) r.box(.014, .015, .018, rubber, s * .088, y - .042, end + .025);
  }
}

function scope(r: Rig, c: string, ammo?: number) {
  const detail = ammo !== undefined;
  // Folded legs, feet and a side feed that leaves both sight lines clear.
  for (const s of sides) {
    r.limb(.06 * s, -.067, -.54, s * .077, -.09, -1.05, .036, STEEL)
      .box(.052, .07, .067, rubber, .077 * s, -.09, -1.05);
    r.box(.072, .132, .046, ink, 0, .126, s * .137);
  }
  r.box(.13, .046, .44, shell, -.139, .044).box(.023, .076, .44, trim, -.194, .08);
  for (let i = 0; i < Math.min(5, ammo ?? 5); i++) {
    const z = (i - 2) * .085;
    r.box(.069, .074, .071, c, -.14, .102, z);
    if (detail) r.box(.02, .006, .021, cream, -.154, .14, z - .015);
  }
  r.push().move(0, .222, -.016);
  sleeve(r, .103, .574, ink, 0, detail);
  sleeve(r, .174, .178, shell, -.312, detail);
  sleeve(r, .183, .041, c, -.35, detail);
  sleeve(r, .132, .015, lens, -.406, detail);
  for (const s of sides) sleeve(r, .128, .039, trim, s * .14, detail);
  r.box(.087, .099, .082, STEEL, 0, .066).box(.115, .035, .113, trim, 0, .114);
  if (detail) {
    r.push().move(-.064, 0, 0).ry(-Math.PI / 2);
    sleeve(r, .086, .054, shell, 0, true);
    sleeve(r, .077, .018, trim, .031, true);
    r.box(.011, .045, .006, ink, 0, 0, .042).pop();
    for (let i = -2; i <= 2; i++) r.box(.008, .012, .031, cream, i * .02, .065, .14);
  }
  sleeve(r, .153, .133, ink, .262, detail);
  sleeve(r, .163, .024, trim, .227, detail);
  sleeve(r, .174, .039, rubber, .324, detail);
  sleeve(r, .142, .012, trim, .346, detail);
  if (detail) {
    sleeve(r, .128, .006, '#196092', .353, true);
    sleeve(r, .112, .005, '#263568', .357, true);
    r.box(.052, .017, .005, lens, -.023, .036, .36)
      .box(.014, .013, .005, cream, -.044, .018, .36)
      .box(.036, .009, .005, '#3bafdc', .026, -.038, .36)
      .box(.011, .011, .006, trim, 0, 0, .36);
  }
  r.pop();
}

/** A paint rocket launcher: a long tube over the shoulder with a flared back, and the rocket's painted nose out of the front while it is loaded. */
function launcher(r: Rig, c: string, ammo?: number, kick = 0) {
  const detail = ammo !== undefined, loaded = ammo === undefined || ammo > 0, end = -HELD[RPG].barrel;
  r.push().move(0, .03, 0);
  sleeve(r, .17, 1.24, ink, -.18, detail);
  sleeve(r, .182, .46, c, -.3, detail);
  sleeve(r, .186, .05, shell, -.56, detail);
  sleeve(r, .186, .05, shell, -.04, detail);
  sleeve(r, .2, .05, trim, -.79, detail);
  sleeve(r, .206, .025, rubber, -.81, detail);
  // The flared back, which kicks back as it fires.
  r.push().move(0, 0, kick * .03);
  sleeve(r, .21, .1, shell, .47, detail);
  sleeve(r, .24, .06, ink, .54, detail);
  sleeve(r, .25, .016, trim, .575, detail);
  r.pop();
  if (loaded) {
    sleeve(r, .14, .08, c, end + .16, detail);
    sleeve(r, .11, .05, c, end + .095, detail);
    sleeve(r, .072, .035, cream, end + .052, detail);
    r.box(.04, .04, .035, trim, 0, 0, end + .0175);
  }
  r.pop();
  // A sight on the left, a grip under the front and a pad on the shoulder.
  r.box(.035, .11, .05, STEEL, -.11, .1, -.42).box(.05, .05, .06, ink, -.11, .17, -.42).box(.03, .03, .007, lens, -.11, .17, -.455);
  r.box(.035, .08, .05, STEEL, -.11, .09, .05).box(.045, .04, .04, trim, -.11, .14, .05);
  const z = HELD[RPG].fore[2];
  r.box(.094, .22, .096, rubber, 0, -.15, z).box(.107, .044, .113, trim, 0, -.25, z);
  grip(r, detail);
  r.box(.12, .05, .3, STEEL, 0, -.075, .06).box(.15, .08, .2, rubber, 0, -.03, .34);
  if (detail) for (const s of sides) r.box(.012, .03, .2, trim, s * .092, .03, -.3);
}

export function marker(r: Rig, gun: Gun, c: string, ammo?: number, kick = 0) {
  if (gun === RPG) { launcher(r, c, ammo, kick); return; }
  const detail = ammo !== undefined, small = gun === PISTOL, heavy = gun === MACHINE;
  const w = small ? .142 : heavy ? .202 : .17, length = small ? .44 : heavy ? .69 : .56;
  barrel(r, gun, c, detail);
  if (gun === SNIPER) r.box(.135, .108, .423, shell, 0, -.008, -.479).box(.14, .028, .317, c, 0, -.017, -.5);
  else if (!small) {
    const z = HELD[gun].fore[2];
    r.box(.094, .275, .096, rubber, 0, -.174, z).box(.107, .044, .113, trim, 0, -.28, z);
  }
  grip(r, detail);
  r.box(w, .166, length, ink).box(w + .009, .094, length * .83, c, 0, .014)
    .box(w + .016, .026, length * .77, shell, 0, -.045);
  r.push().move(0, 0, kick * (small ? .06 : .025));
  r.box(w + .022, .125, length * .29, shell, 0, .018, length * .335);
  for (let i = 0; i < 3; i++) r.push().move(0, .021, length * .255 + i * .038).rx(-.38)
    .box(w + .029, .078, .017, i === 0 ? trim : ink).pop();
  r.pop();
  if (heavy) {
    // The large marker feeds from side drums under the hopper.
    for (const s of sides) {
      r.push().move(s * .123, -.013, -.104).ry(s * Math.PI / 2);
      sleeve(r, .245, .127, ink, 0, detail);
      sleeve(r, .203, .033, c, .073, detail);
      sleeve(r, .129, .021, shell, .094, detail);
      r.rz(kick * .5).box(.07, .07, .022, trim, 0, 0, .108).pop();
    }
  }
  if (detail) {
    // A sliding bolt and matching index stripe just below the rear sight.
    r.box(w * .66, .048, .08, STEEL, 0, .043, length / 2 - .0185 + kick * .031)
      .box(w * .4, .014, .012, trim, 0, .044, length / 2 + .021 + kick * .031);
    for (const s of sides) {
      const x = s * (w / 2 + .007);
      r.box(.017, .035, .038, ink, x, .013, -length * .32)
        .box(.02, .014, .016, cream, x, .015, -length * .32);
    }
  }
  if (gun === SNIPER) scope(r, c, ammo);
  else hopper(r, gun, c, ammo);
  if (!small) stock(r, gun, c, detail);
}
