// Every piece has a fold or a cut edge. Keep this palette in six-digit hex for Sketch.
import type { Rig } from '../../kit/three/rig.ts';
import { print } from './lettering.ts';
import { COLORS } from '../../shared/protocol.ts';
import { LENGTH, type Panel } from './house.ts';
import { dims, spec } from './items.ts';
import type { Mover, Pet } from './physics.ts';

const ink = '#24243b', cream = '#fff8df', red = '#ed3b36', gold = '#ffc433', tape = '#ce9253';
const aqua = '#63dce3', blue = '#226096', pink = '#fa6588', mint = '#129b8e', plum = '#572d59';
const sides = [-1, 1], quarter = Math.PI / 2;

// Two crossing strips make a tube with eight flat faces, including in the flat painter.
function tube(r: Rig, width: number, h: number, color: string, x = 0, y = 0, z = 0) {
  r.push().move(x, y, z);
  for (let i = 0; i < 4; i++) r.box(width, h, width * .414, color).ry(Math.PI / 4);
  r.pop();
}
function legs(r: Rig, x: number, z: number, h: number, c: string) {
  for (const a of sides) for (const b of sides) r.up(.09, h, .09, c, a * x, 0, b * z);
}

export function drawItem(r: Rig, item: { id: number; kind: number; hp: number; toppled?: boolean; fish?: { angle: number; dart: number } }, t: number) {
  const { l, d, h, name } = spec(item), { hp } = item;
  r.push();
  // The door faces local +z. Rotate that face upwards about the centre of the footprint.
  if (item.toppled) {
    const size = dims(item);
    r.move(0, size.h / 2, size.d / 2).rx(-quarter);
  }
  if (hp <= 0) {
    // Concertina the whole original silhouette so it is still identifiable.
    if (item.toppled) r.move(0, h * .285, 0);
    for (let i = 3; i < 6; i++) r.m[i] *= .43;
    for (const s of sides) r.push().move(s * l * .26, h * .46, 0).rz(.22 * s).box(l * .44, h * .7, d, tape).pop();
  } else if (hp < 45) r.rz(.09);
  switch (name) {
    case 'sofa':
      legs(r, .87, .31, .19, plum);
      r.box(l, .2, d, '#a32359', 0, .21).box(l, .57, .2, '#d52e62', 0, .49, -.35);
      for (const s of sides) {
        r.box(.18, .4, d, '#e83e6b', s * .96, .43);
        r.box(.84, .15, .65, pink, s * .43, .38, .11);
        r.push().move(s * .43, .6, -.19).rx(-.2).box(.84, .4, .19, pink).pop();
      }
      r.push().move(-.65, .6, .03).rz(.3).rx(-.4).box(.32, .32, .13, gold).pop();
      break;
    case 'mattress':
      r.box(l, .24, d, '#759acb', 0, .15);
      for (const y of [.035, .265]) r.box(l, .07, d, cream, 0, y);
      for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++)
        r.box(.055, .01, .055, blue, i * .27, .303, j * .36);
      r.box(.13, .02, d, red, -.8, .31);
      break;
    case 'piano':
      legs(r, .7, .28, .69, ink);
      r.box(l, 1.04, .39, ink, 0, .62, -.15).box(l, .07, .46, '#413651', 0, 1.16, -.12);
      r.box(l, .12, d, plum, 0, .67).box(1.47, .05, .28, cream, 0, .76, .21);
      for (let i = -9; i <= 9; i++) if (i % 3) r.box(.043, .05, .17, ink, i * .073, .81, .15);
      r.box(.34, .18, .02, cream, 0, .92, .07);
      for (const s of sides) r.box(.07, .06, .25, gold, s * .08, .08, .14);
      break;
    case 'fridge':
      r.up(l, h, .66, mint, 0, 0, -.07).box(.75, .51, .14, '#abffe4', 0, 1.52, .33);
      r.push().move(-.4, 0, .26).ry(-.06 - .06 * Math.sin(t * 4)).move(.4, 0, .07);
      r.box(.79, 1.16, .14, '#8de6ce', 0, .63).box(.06, .45, .09, cream, .29, .9, .1);
      r.box(.26, .25, .015, cream, -.12, .89, .08);
      for (let i = 0; i < 4; i++) if (hp >= i * 24) r.push().move(-.19 + i * .12, 1 - i * .16, .1).rz(i).box(.1, .1, .05, [red, gold, blue, pink][i]).pop();
      r.pop();
      break;
    case 'wardrobe':
      r.up(l, h, d, '#442d63').box(l + .05, .09, d + .05, plum, 0, 1.97);
      for (const s of sides) {
        r.box(.59, 1.74, .05, '#8d51ae', s * .315, 1, .33).box(.46, 1.51, .02, '#a56fc9', s * .315, 1, .36);
        r.box(.08, .15, .08, gold, s * .11, 1, .4);
      }
      break;
    case 'bath':
      legs(r, .66, .28, .2, gold);
      r.box(1.58, .39, .69, '#80c9dc', 0, .34).box(l, .09, d, cream, 0, .55);
      r.push().move(0, .595, 0).rz(.015 * Math.sin(t * 5)).box(1.5, .027, .6, aqua).pop();
      r.box(.07, .26, .06, blue, .78, .71).box(.2, .06, .06, blue, .71, .81);
      r.box(.17, .09, .12, gold, -.44, .66).box(.1, .1, .1, gold, -.38, .74).box(.06, .04, .06, red, -.31, .74);
      break;
    case 'table': case 'chair': {
      const chair = name === 'chair', y = chair ? .41 : .7;
      legs(r, l / 2 - .065, d / 2 - .065, y, chair ? red : mint);
      r.box(l, .1, d, chair ? gold : '#138880', 0, y);
      if (chair) {
        for (const x of [-.22, 0, .22]) r.up(.06, .45, .06, red, x, y, -.24);
        r.box(l, .13, .08, gold, 0, .84, -.24);
      } else {
        r.box(l, .05, d, '#5bcdb4', 0, .76);
        r.box(.43, .018, d, cream, -.3, .797);
        for (const s of sides) r.box(.04, .01, d, red, -.3 + .16 * s, .811);
      }
      break;
    }
    case 'clock':
      r.up(.46, 1.93, d, plum).box(l, .15, d, '#a73e53', 0, .1).box(.32, 1, .04, ink, 0, .78, .2);
      r.push().move(0, 1.24, .24).rz(.12 * Math.sin(5 * t)).box(.03, .72, .03, gold, 0, -.36);
      r.move(0, -.72, 0).rx(quarter); tube(r, .19, .045, gold); r.pop();
      r.push().move(0, 1.63, .2).rx(quarter); tube(r, .53, .13, gold); tube(r, .45, .15, cream); r.pop();
      r.limb(0, 1.63, .29, -.1, 1.68, .29, .029, ink).limb(0, 1.63, .29, .06, 1.8, .29, .025, ink);
      for (const s of sides) r.limb(0, 2, 0, s * .29, 1.87, 0, .09, red);
      break;
    case 'tv': case 'mirror': {
      const tv = name === 'tv';
      r.up(l, h, d, tv ? ink : gold);
      r.push().move(0, h / 2, d / 2).box(l - .14, h - .14, .02, tv ? blue : aqua);
      if (tv) {
        r.box(1.16, .18, .02, mint, 0, -.235, .02);
        r.push().move(.4 * Math.sin(t * 3), Math.abs(Math.sin(t * 6)) * .31 - .12, .05).rz(t * 4).box(.17, .17, .04, gold).pop();
        for (const s of sides) r.limb(s * .08, .38, -.12, s * .32, .65, -.12, .028, ink);
      } else for (const s of sides) r.push().move(.15 * s, 0, .03).rz(-.44).box(s > 0 ? .15 : .055, 1.1, .02, cream).pop();
      if (hp < 100) r.limb(-.31, h * .4, .09, .02, 0, .09, .035, ink).limb(.02, 0, .09, -.1, -h * .4, .09, .035, ink);
      r.pop();
      break;
    }
    case 'rug':
      r.push().move(0, .15, 0).rz(quarter); tube(r, .3, l, red);
      for (const s of sides) { tube(r, .32, .1, cream, 0, .87 * s); tube(r, .15, .03, plum, 0, 1.15 * s); }
      r.pop();
      break;
    case 'lamp':
      tube(r, .36, .07, ink, 0, .04); r.up(.055, 1.24, .055, gold);
      tube(r, .43, .31, hp ? '#ffe252' : plum, 0, 1.19); tube(r, .37, .08, red, 0, 1.36);
      break;
    case 'box':
      r.up(l, h, d, '#f1b661').box(l, .41, .09, tape, 0, .2);
      r.push().move(0, .415, 0).ry(.13).rx(-quarter).box(.38, .15, .012, cream).move(0, 0, .009);
      print(r, ['SOIL', 'FOG', 'HAIR', 'BEES'][item.id % 4], .02, ink); r.pop();
      break;
    case 'vase':
      tube(r, .27, .31, blue, 0, .17); tube(r, .29, .08, cream, 0, .23);
      tube(r, .13, .19, blue, 0, .4); tube(r, .18, .045, gold, 0, .49); tube(r, .11, .01, ink, 0, .515);
      break;
    case 'fishbowl': {
      tube(r, .36, .25, aqua, 0, .15); tube(r, .31, .06, '#ceffff', 0, .3); tube(r, .26, .02, blue, 0, .34);
      const dart = item.fish?.dart ?? 0;
      // Seen through the top until the bowl cracks, then sulking against the front glass.
      if (hp < 100) r.push().move(.075 * dart * Math.sin(t * 32), .075 + dart * .14, .19).rz(-.19);
      else r.push().move(0, .365, 0).ry(-(item.fish?.angle ?? 0))
        .move(.04 * Math.sin(t * 4) + .06 * dart * Math.sin(t * 32), 0, 0).rx(-quarter);
      r.box(.15, .1, .045, '#ff7b19').box(.05, .115, .04, red, -.09)
        .box(.035, .035, .02, ink, .043, .018, .03).pop();
      break;
    }
    case 'plant':
      tube(r, .32, .31, red, 0, .16); tube(r, .39, .08, '#ff925e', 0, .33);
      for (let i = 0; i < 8; i++) r.push().ry(i * 2.4).move(0, .36, 0).rz(.15 + i * .13).box(.07, .52 - i * .026, .17, i % 2 ? mint : '#61bb48', 0, .21).pop();
      break;
    case 'gnome':
      tube(r, .24, .19, blue, 0, .11); tube(r, .22, .13, cream, 0, .24);
      r.box(.09, .08, .09, '#ff9364', 0, .26, .12);
      for (const s of sides) r.box(.035, .042, .028, ink, .058 * s, .29, .104);
      for (let i = 0; i < 4; i++) tube(r, .27 - i * .062, .06, red, .012 * i, .33 + .055 * i);
  }
  if (hp < 100) for (const s of sides) {
    if (s > 0 && hp > 65) continue;
    r.push().move(0, h + .024 + .008 * s, 0).ry(s * .56).box(Math.min(l, d * 1.4), .018, .085, tape).pop();
    r.push().move(0, .52 * h, d / 2 + .036 + .009 * s).rz(.6 * s).box(Math.min(l, h), .082, .018, tape).pop();
  }
  r.pop();
}

type Worker = Pick<Mover, 'color' | 'vx' | 'vy' | 'hold' | 'flat' | 'wind' | 'heave'> & {
  hands?: { x: number; y: number; z: number }; cheer?: boolean; strain?: boolean;
};
export function drawMover(r: Rig, m: Worker, t: number) {
  const hands = m.hold ? m.hands : undefined;
  const c = COLORS[m.color], step = Math.sin(t * 17) * Math.min(1, Math.hypot(m.vx, m.vy) / 3);
  r.push();
  if (m.flat) {
    r.scale(1.32);
    for (let i = 3; i < 6; i++) r.m[i] *= .095;
  } else r.move(0, m.cheer ? .27 * Math.abs(Math.sin(t * 8)) : .07 * Math.abs(step), 0);
  for (const s of sides) {
    const x = step * s * .23, z = s * .14;
    r.limb(0, .42, z, x, .13, z, .16, c).box(.31, .14, .2, ink, x + .05, .07, z);
  }
  r.push().move(0, .31, 0).rz(m.wind ? .4 * m.wind : m.strain ? -.24 + .05 * Math.sin(t * 25) : m.heave ? -.31 : -.08);
  tube(r, .56, .55, c, 0, .25); tube(r, .54, .17, cream, 0, .53);
  // Lift the chin and hinge the peak up, leaving the mittens in the mover's frame.
  r.push().move(0, .82, 0).rz(.35);
  tube(r, .63, .43, '#eeae74');
  for (const s of sides) {
    r.box(.046, .128, .078, ink, .317, .008, .124 * s);
    r.box(.03, .045, .08, pink, .29, -.084, .187 * s);
  }
  tube(r, .58, .13, c, 0, .27); tube(r, .48, .073, c, 0, .37);
  r.box(.12, .04, .12, cream, 0, .414);
  r.move(.22, .23, 0).rz(.18).box(.27, .05, .43, c, .115).pop();
  for (const s of sides) r.box(.58, .26, .075, c, 0, .48, .13 * s).box(.04, .055, .055, gold, .295, .4, .13 * s);
  r.pop();
  for (const s of sides) {
    const x = hands?.x ?? (m.hold ? .56 : .1 - step * s * .23);
    const y = hands?.y ?? (m.cheer ? 1.49 : m.hold || m.heave ? .85 : .49);
    const z = hands ? hands.z + .135 * s : (m.cheer ? .54 : .39) * s;
    r.limb(.04, .81, s * .25, x, y, z, .16, c).box(.25, .26, .23, cream, x, y, z).box(.12, .12, .14, cream, x + .08, y + .1, z);
  }
  r.pop();
}

export function drawPet(r: Rig, pet: Pick<Pet, 'kind' | 'mood' | 'vx' | 'vy'>, t: number) {
  const goose = pet.kind === 'goose', cat = pet.kind === 'cat', sleep = pet.mood === 'sleep';
  const c = goose ? cream : cat ? '#f4882e' : '#af562e', y = sleep ? .23 : goose ? .8 : .53;
  r.box(.58, .32, .38, c, 0, sleep ? .17 : .33).box(.35, .31, .36, c, .29, y);
  if (goose) r.box(.14, .45, .16, cream, .25, .56);
  else r.limb(-.23, .29, 0, -.55, sleep ? .15 : .57, .18 * Math.sin(t * 9), .09, c);
  r.box(.19, .09, .18, goose ? gold : cream, .49, y - .055).box(.06, .06, .08, goose ? gold : ink, .56, y);
  for (const s of sides) {
    r.box(.055, sleep ? .02 : .065, .05, ink, .46, y + .05, s * .106);
    if (!goose) r.push().move(.24, y + (cat ? .17 : 0), s * .17).rx(.43 * s).box(.15, cat ? .16 : .32, .092, cat ? pink : ink).pop();
    if (!sleep) for (const k of sides) r.up(.115, .2, .09, goose ? gold : cream, .18 * k + s * k * Math.min(.09, Math.hypot(pet.vx, pet.vy) * .03) * Math.sin(t * 20), 0, .13 * s);
  }
}

export function drawTruck(r: Rig, t: number, open: number, length = LENGTH) {
  const mid = length / 2, extra = length - LENGTH;
  r.box(7 + extra, .39, 2.42, ink, 3.6 + extra / 2, .54).box(length, .21, 2.5, tape, mid, .79);
  for (let i = 0; i < length / .6 - .01; i++) r.box(.584, .04, 2.47, '#fbd58c', .3 + i * .6, .89);
  for (const s of sides) {
    r.box(length + .04, .94, .12, red, mid, 1.32, s * 1.3).box(length + .05, .08, .14, gold, mid, 1.82, s * 1.3);
    r.box(length, .075, .135, cream, mid, 1, s * 1.3);
    for (const x of extra ? [.1, mid, length - .12] : [.1, length - .12]) r.box(.13, .97, .15, tape, x, 1.34, s * 1.3);
    for (const x of extra ? [.85, 1.92, length - 1.6, length + .99] : [.85, 1.92, 6.39]) {
      r.push().move(x, .46, s * 1.25).rx(s * quarter);
      tube(r, .91, .34, ink); tube(r, .53, .07, cream, 0, .18); tube(r, .29, .08, red, 0, .21);
      r.ry(t * 6 * s * (1 - open)).box(.09, .03, .09, ink, .18, .23).pop();
    }
  }
  r.push().move(extra ? mid / 2 : mid, 1.41, 1.37).rz(Math.PI).box(2.66, .64, .025, cream).move(0, 0, .025); print(r, 'FRAGILE', .088, red); r.pop();
  r.push().move(extra, 0, 0);
  r.box(1.77, 1.03, 2.49, red, 6.3, 1.08).box(1.41, .76, 2.35, blue, 6.17, 1.92);
  r.box(1.59, .18, 2.52, red, 6.16, 2.38).box(1.24, .065, 2.17, cream, 6.16, 2.5);
  r.box(.18, .23, 2.62, cream, 7.2, .66);
  for (const s of sides) {
    r.box(1.08, .57, .04, aqua, 6.17, 1.95, 1.18 * s).box(.15, .25, .35, gold, 7.2, 1.14, s * .93);
    r.box(.25, .09, .075, ink, 5.86, 1.35, s * 1.25).box(.26, .32, .12, ink, 6.81, 1.91, s * 1.36);
  }
  r.pop();
  // Twin creased tail flaps.
  r.push().move(0, .9, 0).rz(-quarter + open * (quarter + Math.atan2(.9, 2)));
  for (const s of sides) r.box(2.19, .08, 1.23, '#eab872', -1.095, -.04, .625 * s);
  for (let i = 1; i <= 3; i++) for (const s of sides)
    r.push().move(-i * .57, .02, s * .24).ry(.55 * s).box(.12, .02, .64, cream).pop();
  r.pop();
}

export function drawPanel(r: Rig, p: Panel, hits: number, t: number) {
  const w = p.x1 - p.x0, d = p.y1 - p.y0, l = Math.max(w, d), half = l / 2;
  r.push().move(p.x0 + w / 2, p.z0, p.y0 + d / 2).ry(w < d ? quarter : 0);
  if (hits < 0) {
    for (let j = 0; j < 9; j++) {
      const x = Math.sin(j * 41) * .45 * l;
      r.push().move(x, .045, .38 * Math.cos(7 * j)).ry(j).rz(.16 * Math.sin(j)).box(.17, .035, .12, p.kind === 'window' ? aqua : j % 3 ? cream : tape).pop();
      if (p.kind === 'plaster') for (const s of sides) r.push().move(s * half, j * .11, 0).rz(j * 3).box(.08 + .07 * Math.abs(Math.sin(j)), .12, .14, cream).pop();
    }
  } else if (p.kind === 'riser') {
    const h = p.z1 - p.z0;
    r.up(l, h, .15, '#90a6bc').box(l, .14, .18, cream, 0, h - .08);
    for (let i = .18; i < h - .16; i += .28) r.box(l, .045, .164, '#72849d', 0, i);
  } else if (p.kind === 'window') {
    r.up(l, .95, .04, aqua);
    for (const s of sides) {
      r.up(.105, 1, .17, blue, s * (half - .05));
      r.box(l, .1, .18, blue, 0, .5 + s * .45);
      r.push().move(.21 * s * l, .5, 0).rz(-.44).box(.085, .82, .062, '#d4ffff').pop();
    }
    r.up(.07, 1, .1, cream);
  } else if (p.kind === 'rail') {
    r.push().rz(hits ? -.14 : 0).box(l, .11, .15, red, 0, .84).box(l, .065, .09, cream, 0, .39).pop();
    for (let i = .1; i < l; i += .37) r.up(.074, .84, .08, cream, i - half);
  } else {
    r.up(l, .98, .17, cream).box(l, .11, .19, '#ded8c8', 0, .07).box(l, .045, .18, tape, 0, .98);
    if (p.kind === 'plaster') for (let x = .04; x < l; x += .1)
      r.push().move(x - half, 1.006, 0).ry(.33).box(.03, .01, .15, '#96643d').pop();
    for (let j = 0; j < hits; j++) {
      const x = (j ? .18 : -.14) * l;
      r.limb(x, 1, -.105, x + .11, 1, .105, .042, ink);
      for (const s of sides) {
        const z = .092 * s;
        r.limb(x + .11, 1, z, x - .07, .65, z, .03, ink).limb(x - .07, .65, z, x + .1, .46, z, .033, ink).limb(x + .1, .46, z, x - .09, .09, z, .029, ink);
        r.push().move(x, .54, z).rz(.38).box(.37, .1, .03, tape).pop();
      }
    }
  }
  r.pop();
}
