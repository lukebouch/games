// The station over the middle of Lantern Express, its clock tower over the hill.
import { type Axis, type Kit, OUT, type Side } from '../../../engine/kit.ts';
import { type Look, Q, both, glow, link, paper, stoneDark, white } from '../../../engine/pieces/express.ts';
import { word } from '../../../engine/pieces/parts.ts';
import {
  cream,
  disc,
  gold,
  hung,
  ink,
  inkDark,
  jade,
  jadeDark,
  lacquer,
  pillar,
  plaster,
  roof,
  star,
  timber,
  timberDark,
  verm,
  vermDark,
} from './express-parts.ts';
import { piece } from './piece.ts';
import { stationRailway } from './station-railway.ts';

const goldPale = '#ffe08a';
const SIDES = ['n', 's', 'e', 'w'] as const;
const COLUMNS = [-9.5, -4.6, 4.6, 9.5];
const ROWS = [-6.5, -3.7, 3.7, 6.5];
/** The bottoms of the lower beams, the lower roof's eaves and the upper roof's. */
const BEAM = 3.45;
const EAVE = 3.95;
const UPPER = 7.2;

/** A beam between two points on the ground plan, its bottom at y. */
function beam(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, h = 0.5, t = 0.4) {
  const ax = z0 === z1;
  const l = ax ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
  const x = (x0 + x1) / 2;
  const z = (z0 + z1) / 2;
  if (ax) k.off(l, h, t, verm, x, y, z);
  else k.off(t, h, l, verm, x, y, z);
  if (ax) k.deco(l, 0.07, t + 0.04, gold, x, y + 0.12, z);
  else k.deco(t + 0.04, 0.07, l, gold, x, y + 0.12, z);
}

/** A clock on the face of a tower that looks to a side, `d` from its middle. Ten to six, on the eve of the festival. */
function clock(k: Kit, side: Side, y: number, d: number, r: number) {
  const [i, j] = OUT[side];
  const ax: Axis = i ? 'x' : 'z';
  const at = (u: number, off: number): [number, number] => [i * off + j * u, j * off - i * u];
  const turn = (a: number): Look => (ax === 'z' ? { rz: -a * j } : { rx: -a * i });
  const put = (w: number, h: number, t: number, c: string, u: number, v: number, off: number, f: Look) => {
    const [x, z] = at(u, off);
    if (ax === 'z') k.deco(w, h, t, c, x, y + v - h / 2, z, f);
    else k.deco(t, h, w, c, x, y + v - h / 2, z, f);
  };
  disc(k, ax, i * (d + 0.04), y, j * (d + 0.04), r + 0.16, 0.08, gold, {}, 7);
  disc(k, ax, i * (d + 0.08), y, j * (d + 0.08), r, 0.08, '#fff4d6', glow, 7);
  disc(k, ax, i * (d + 0.1), y, j * (d + 0.1), r * 0.5, 0.04, '#ffe7b0', glow, 5);
  for (let hour = 0; hour < 12; hour++) {
    const a = (hour * Math.PI) / 6;
    const u = Math.sin(a) * r * 0.8;
    const v = Math.cos(a) * r * 0.8;
    if (hour % 3 === 0) put(0.12, 0.3, 0.04, verm, u, v, d + 0.13, turn(a));
    else put(0.07, 0.14, 0.04, inkDark, u, v, d + 0.13, turn(a));
  }
  for (const [a, l, w, off] of [
    [((5 + 50 / 60) * Math.PI) / 6, r * 0.55, 0.13, 0.16],
    [(50 / 60) * 2 * Math.PI, r * 0.82, 0.08, 0.2],
  ])
    put(w, l + 0.16, 0.04, inkDark, Math.sin(a) * (l / 2 - 0.08), Math.cos(a) * (l / 2 - 0.08), d + off, turn(a));
  put(0.16, 0.16, 0.14, gold, 0, 0, d + 0.18, {});
}

/** A window to buy tickets at, in a wall that looks to a side, x, z on the wall. */
function ticketWindow(k: Kit, side: Side, x: number, z: number) {
  const [i, j] = OUT[side];
  const ax: Axis = i ? 'z' : 'x';
  const put = (w: number, h: number, t: number, c: string, u: number, y: number, off: number, f: Look = {}) =>
    ax === 'x' ? k.deco(w, h, t, c, x + u, y, z + j * off, f) : k.deco(t, h, w, c, x + i * off, y, z + u, f);
  put(1.3, 0.8, 0.06, '#3a2c35', 0, 1.15, 0.01);
  put(1.1, 0.6, 0.04, '#ffc675', 0, 1.25, 0.05, glow);
  for (let n = -2; n <= 2; n++) put(0.04, 0.8, 0.06, gold, n * 0.24, 1.15, 0.09);
  put(1.5, 0.1, 0.1, verm, 0, 1.95, 0.05);
  put(1.6, 0.07, 0.42, timber, 0, 1.08, 0.21);
  put(1.7, 0.36, 0.08, verm, 0, 2.1, 0.04);
  put(1.5, 0.26, 0.09, cream, 0, 2.15, 0.05, glow);
  for (let n = -2; n <= 2; n++) put(0.16, 0.12, 0.1, inkDark, n * 0.26, 2.22, 0.05);
  // Tickets, a punch and a little bell on the shelf.
  for (let n = 0; n < 4; n++)
    put(0.16, 0.012, 0.09, n % 2 ? jade : cream, -0.5, 1.15 + n * 0.012, 0.22, { ry: n * 0.2 });
  put(0.1, 0.16, 0.18, lacquer, -0.15, 1.15, 0.24);
  put(0.12, 0.13, 0.12, gold, 0.5, 1.15, 0.24);
  put(0.05, 0.05, 0.05, gold, 0.5, 1.28, 0.24);
  // Three skewers of festival dango on the counter that faces the shrine.
  if (side === 'n') {
    put(0.5, 0.04, 0.32, vermDark, 0.16, 1.15, 0.26);
    for (const u of [0.01, 0.16, 0.31]) {
      put(0.025, 0.025, 0.41, gold, u, 1.21, 0.29);
      for (const [i, c] of ['#ff8b9c', cream, '#9acb55'].entries())
        put(0.12, 0.12, 0.09, c, u, 1.19, 0.172 + i * 0.098);
    }
  }
}

/** Stone paving with darker joints and a border. */
function paving(k: Kit) {
  k.deco(20, 0.05, 14, '#d9cbb0', 0, -0.02, 0);
  for (let x = -8; x <= 8; x += 2) k.deco(0.05, 0.02, 13.4, '#c4b497', x, 0.015, 0);
  for (let z = -6; z <= 6; z += 2) k.deco(19.4, 0.02, 0.05, '#c4b497', 0, 0.015, z);
  for (const s of both) {
    k.deco(20, 0.04, 0.35, stoneDark, 0, 0, s * 6.85);
    k.deco(0.35, 0.04, 14, stoneDark, s * 9.85, 0, 0);
  }
}

/** The pillars of the station: the outer ones on every side, and four tall ones round the middle. */
function pillars(k: Kit) {
  for (const x of COLUMNS) {
    for (const z of ROWS) {
      const inner = Math.abs(x) < 5 && Math.abs(z) < 5;
      const ox = Math.abs(x) > 9 ? Math.sign(x) : 0;
      const oz = Math.abs(z) > 6 ? Math.sign(z) : 0;
      if (inner) pillar(k, x, z, UPPER, 0.62);
      else if (ox || oz) outerPillar(k, x, z, ox, oz);
    }
  }
}

/** One under the eaves, with a strut leaning out towards them, the way (ox, oz) looks. */
function outerPillar(k: Kit, x: number, z: number, ox: number, oz: number) {
  pillar(k, x, z, BEAM);
  const n = Math.hypot(ox, oz);
  link(k, [x, BEAM + 0.12, z], [x + (ox / n) * 1.15, EAVE - 0.05, z + (oz / n) * 1.15], 0.22, 0.2, verm);
  k.deco(0.2, 0.2, 0.2, gold, x + (ox / n) * 1.15, EAVE - 0.24, z + (oz / n) * 1.15);
  for (let b = 0; b < 2; b++)
    k.deco(0.86 - b * 0.18, 0.12, 0.86 - b * 0.18, b ? gold : vermDark, x, BEAM - 0.24 + b * 0.12, z);
}

function beams(k: Kit) {
  for (const s of both) {
    beam(k, -9.78, s * 6.5, 9.78, s * 6.5, BEAM);
    beam(k, s * 9.5, -6.5, s * 9.5, 6.5, BEAM);
    beam(k, -9.5, s * 3.7, 9.5, s * 3.7, BEAM, 0.4, 0.34);
    beam(k, s * 4.6, -6.5, s * 4.6, 6.5, BEAM, 0.4, 0.34);
    beam(k, -4.6, s * 3.7, 4.6, s * 3.7, UPPER - 0.45, 0.45);
    beam(k, s * 4.6, -3.7, s * 4.6, 3.7, UPPER - 0.45, 0.45);
  }
}

/** Vermilion boards round the opening in the lower roof that lets light onto the hill. */
function lightWell(k: Kit) {
  for (const s of both) {
    k.deco(12, 0.42, 0.14, verm, 0, 5.3, s * 5.05);
    k.deco(0.14, 0.42, 10, verm, s * 6.05, 5.3, 0);
    k.deco(12.1, 0.08, 0.2, gold, 0, 5.72, s * 5.05);
    k.deco(0.2, 0.08, 10.1, gold, s * 6.05, 5.72, 0);
  }
}

/** A gallery round the foot of the tower. */
function gallery(k: Kit, floor: number) {
  for (const s of both) {
    k.deco(6.6, 0.08, 0.1, verm, 0, floor + 0.55, s * 2.3);
    k.deco(0.1, 0.08, 4.6, verm, s * 3.3, floor + 0.55, 0);
    for (const u of [-3.3, -1.1, 1.1, 3.3]) k.deco(0.12, 0.6, 0.12, verm, u, floor, s * 2.3);
    for (const u of [-1.15, 1.15]) k.deco(0.12, 0.6, 0.12, verm, s * 3.3, floor, u);
  }
}

/**
 * The clock tower on the upper roof: plaster between vermilion posts, a lit face to every side, a belled roof, a
 * lantern room and a gold finial.
 */
function clockTower(k: Kit, foot: number) {
  const top = foot + 3.58;
  k.off(3.4, top - foot, 3.4, plaster, 0, foot, 0);
  for (const y of [foot, top - 0.28]) k.deco(3.56, 0.28, 3.56, verm, 0, y, 0);
  k.deco(3.6, 0.06, 3.6, gold, 0, top - 0.34, 0);
  for (const a of both) {
    for (const b of both) k.deco(0.38, top - foot, 0.38, verm, a * 1.62, foot, b * 1.62);
  }
  for (const s of SIDES) clock(k, s, foot + 1.8, 1.7, 1.25);
  const crown = roof(k, 0, top, 0, 5.2, 5.2, { until: 1.5, bells: true });
  k.deco(1.3, 1.1, 1.3, '#ffd58a', 0, crown, 0, glow);
  for (const a of both) {
    for (const b of both) k.deco(0.16, 1.1, 0.16, verm, a * 0.62, crown, b * 0.62);
  }
  for (const a of [-0.3, 0, 0.3]) {
    k.deco(1.34, 1.1, 0.05, lacquer, a, crown, 0);
    k.deco(0.05, 1.1, 1.34, lacquer, 0, crown, a);
  }
  k.lamps.push({ x: 0, y: crown + 0.55, z: 0, i: 9, night: true });
  finial(k, roof(k, 0, crown + 1.1, 0, 2.4, 2.4, { until: 0.8, ribs: false }));
}

function finial(k: Kit, y: number) {
  k.deco(0.5, 0.2, 0.5, gold, 0, y, 0);
  k.deco(0.12, 1.1, 0.12, gold, 0, y + 0.2, 0);
  for (let n = 0; n < 5; n++) k.deco(0.36 - n * 0.04, 0.06, 0.36 - n * 0.04, gold, 0, y + 0.32 + n * 0.16, 0);
  k.deco(0.3, 0.3, 0.3, goldPale, 0, y + 1.15, 0, { ry: Q, glow: true });
  k.deco(0.12, 0.22, 0.12, goldPale, 0, y + 1.42, 0, { ry: Q, glow: true });
}

/** A great lantern over the hill, a ring of small ones round the light well, and streamers from its corners. */
function festoons(k: Kit) {
  hung(k, 0, UPPER, 0, 0.5, 0.85, { mon: 4, i: 9 });
  for (const s of both) {
    for (const u of [-2.4, -0.8, 0.8, 2.4]) {
      hung(k, u * 1.4, UPPER - 0.45, s * 3.7, 0.15, 0.16, { mon: 0, light: false });
      if (Math.abs(u) < 2) hung(k, s * 4.6, UPPER - 0.45, u * 1.6, 0.15, 0.16, { mon: 0, light: false });
    }
  }
  // Streamers from the corners of the light well.
  const ribbon = [verm, gold, jade, cream, '#6f8fd8'];
  for (const a of both) {
    for (const b of both) {
      for (let n = 0; n < 5; n++)
        k.deco(0.22, 2.3 - n * 0.12, 0.03, ribbon[n], a * 4.25 + (n - 2) * 0.09, UPPER - 2.75 + n * 0.12, b * 3.35, {
          breeze: 0.5 + n * 0.08,
        });
    }
  }
}

/** At every way in, and under the eaves between. */
function doorLanterns(k: Kit) {
  for (const s of both) {
    for (const u of both) {
      hung(k, u * 3.95, BEAM, s * 6.5, 0.3, 0.34);
      hung(k, s * 9.5, BEAM, u * 3.1, 0.3, 0.34);
      hung(k, u * 7.05, EAVE, s * 7.3, 0.35, 0.24, { mon: 0 });
      hung(k, s * 10.2, EAVE, u * 5.1, 0.35, 0.24, { mon: 0 });
    }
  }
}

/** The north side is screened towards the shrine: plaster panels painted with mountains at sunset, under gold lattice. */
function paintedScreens(k: Kit) {
  for (const s of both) {
    const x = s * 7.05;
    k.off(4.34, 2.7, 0.24, plaster, x, 0, -6.5);
    k.deco(4.36, 0.3, 0.3, timberDark, x, 0, -6.5);
    k.deco(4.36, 0.12, 0.3, verm, x, 2.6, -6.5);
    for (const u of [-1.45, 0, 1.45]) k.deco(0.1, 2.3, 0.3, timberDark, x + u, 0.3, -6.5);
    for (let n = 0; n < 9; n++) k.deco(0.05, 0.75, 0.08, gold, x - 2 + n * 0.5, 2.7, -6.5);
    k.deco(4.34, 0.06, 0.1, gold, x, 3.08, -6.5);
    for (const [w, h, u, y] of [
      [2.6, 0.5, -0.4, 0.85],
      [1.7, 0.45, -0.2, 1.3],
      [0.9, 0.42, -0.1, 1.7],
    ])
      k.deco(w, h, 0.03, ink, x + s * u, y, -6.37);
    k.deco(0.42, 0.14, 0.035, cream, x - s * 0.1, 1.98, -6.36);
    k.deco(0.5, 0.2, 0.035, '#41557f', x + s * 1.15, 0.85, -6.365);
    k.deco(1.9, 0.2, 0.03, '#566f9e', x + s * 0.9, 0.62, -6.37);
    disc(k, 'z', x - s * 1.3, 2.05, -6.36, 0.28, 0.03, '#f6a23c', glow);
    bench(k, x, -5.95, 2.4);
  }
}

/** Split curtains over the north way in. */
function curtains(k: Kit) {
  for (let n = -3; n <= 3; n++) {
    k.deco(1.16, 0.85, 0.03, '#2d4a8a', n * 1.22, BEAM - 0.85, -6.25, { breeze: 0.3 });
    if (n === 0) star(k, 'z', 0, BEAM - 0.4, -6.23, 0.42, 0.02, cream, { breeze: 0.3 });
  }
  k.deco(8.8, 0.06, 0.06, gold, 0, BEAM - 0.06, -6.25);
}

/** The evening departure, at ten to six like the clock above it. Readable from either side. */
function departures(k: Kit) {
  k.deco(3.8, BEAM - 2.38, 0.4, inkDark, 0, 2.38, 6.5);
  for (const h of [2.38, BEAM - 0.08]) k.deco(3.86, 0.08, 0.48, gold, 0, h, 6.5);
  for (const s of both) {
    // Inlaid lamps are deep enough that even the small strokes stay lit on Low.
    word(k, '17:50', s * 0.42, 2.91, 6.5 + s * 0.055, 0.13, goldPale, s, glow, 0.38);
    const x = -s * 1.34;
    const z = 6.5 + s * 0.23;
    k.deco(0.68, 0.6, 0.08, jade, x, 2.64, z);
    k.deco(0.5, 0.22, 0.08, cream, x, 2.94, z + s * 0.07, glow);
    for (const i of both) {
      k.deco(0.11, 0.11, 0.38, paper, x + i * 0.2, 2.72, 6.5 + s * 0.13, glow);
      k.deco(0.12, 0.1, 0.08, gold, x + i * 0.2, 2.54, z, { rz: -i * 0.5 });
    }
  }
  star(k, 'z', 0, 3.85, 6.5, 0.36, 0.2, gold);
}

/** Lit signs over the way out to the trains on one side. */
function platformSign(k: Kit, s: number) {
  k.deco(0.16, BEAM - 2.45, 3.1, lacquer, s * 9.5, 2.45, 0);
  k.deco(0.18, 0.7, 2.9, white, s * 9.5, 2.6, 0);
  for (const u of [-0.9, -0.3, 0.3, 0.9]) k.deco(0.2, 0.42, 0.34, lacquer, s * 9.5, 2.74, u);
  k.deco(0.2, 0.1, 2.9, verm, s * 9.5, 2.5, 0);
  for (const u of both) k.deco(0.21, 0.08, 0.3, gold, s * 9.5, 2.51, u * 1.2);
}

function bench(k: Kit, x: number, z: number, l: number) {
  k.box(l, 0.42, 0.62, timber, x, 0, z);
  k.deco(l + 0.06, 0.05, 0.66, timberDark, x, 0.42, z);
  for (const s of both) k.deco(0.1, 0.42, 0.66, timberDark, x + s * (l / 2 - 0.2), 0, z);
  k.deco(l, 0.63, 0.08, timber, x, 0.47, z - 0.32);
}

/** A ticket office in the south corner on a side, with windows towards the hill and the middle. */
function kiosk(k: Kit, s: number) {
  const x = s * 7.05;
  const z = 5;
  k.off(2.8, 2.5, 2, plaster, x, 0, z);
  k.deco(2.9, 0.45, 2.1, timber, x, 0, z);
  k.deco(2.92, 0.06, 2.12, gold, x, 0.45, z);
  for (const a of both) {
    for (const b of both) k.deco(0.22, 2.55, 0.22, verm, x + a * 1.36, 0, z + b * 0.96);
  }
  ticketWindow(k, 'n', x, z - 1);
  ticketWindow(k, s > 0 ? 'w' : 'e', x - s * 1.4, z);
  // A route map on the back, with the interchange in gold.
  k.deco(1.74, 1.18, 0.05, timberDark, x, 0.91, z + 1.02);
  k.deco(1.6, 1.04, 0.05, cream, x, 0.98, z + 1.06);
  k.deco(1.4, 0.08, 0.04, jadeDark, x, 1.46, z + 1.1);
  k.deco(0.08, 0.8, 0.04, verm, x, 1.1, z + 1.12);
  for (const side of both) {
    k.deco(0.16, 0.16, 0.05, jadeDark, x + side * 0.62, 1.42, z + 1.13);
    k.deco(0.16, 0.16, 0.05, verm, x, 1.42 + side * 0.35, z + 1.16);
  }
  k.deco(0.24, 0.24, 0.06, gold, x, 1.38, z + 1.17, { rz: Q });
  roof(k, x, 2.5, z, 3.6, 2.8, { ribs: false });
}

piece('Landmarks', 'ground', 'Station clock', {}, k => {
  paving(k);
  pillars(k);
  beams(k);
  // The lower roof is a ring, open to light over the hill, under a higher roof that carries the clock.
  roof(k, 0, EAVE, 0, 22.4, 16.4, { hole: [-6, -5, 6, 5], bells: true });
  stationRailway(k);
  lightWell(k);
  const top = roof(k, 0, UPPER, 0, 13.6, 11.6, { until: 4.6, bells: true });
  gallery(k, top);
  clockTower(k, top);
  festoons(k);
  doorLanterns(k);
  paintedScreens(k);
  curtains(k);
  departures(k);
  for (const s of both) {
    platformSign(k, s);
    kiosk(k, s);
  }
});
