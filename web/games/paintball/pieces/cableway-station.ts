// The valley stations at the ends of Alpine Pass's cableway.
import type { Kit } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';
import { AT_STATION, FRONT, GRIP, type Point, STEEL, STEEL2, WHEEL, beam, sheaves } from './cableway-parts.ts';
import { GILT, ICING } from './summit.ts';

const LARCH = '#b8784d';
const LARCH2 = '#7a5236';
const STONE = '#d9d4c7';
const STONE2 = '#b9b4a8';
const SLATE = '#6c717c';
const PLASTER = '#f2ead8';
/** Half a station's depth across the line, and how far out its roof's posts stand, clear of a cabin on the cable. */
const D = 5.2;
const POST = 5;
/** Half the roof's length along the line, and half its width across. */
const EAVE = 5.4;
const GABLE = 5.8;
/** The roof goes up in this many steps, each this high. */
const TIERS = 4;
const TIER = 0.45;
/** The height of the parapet round the deck. */
const RAIL = 1.2;

type Finish = Parameters<Kit['deco']>[7];

/**
 * A station at an end of the line, on the side `s` of its middle. `u` runs from the station towards the middle and `w`
 * across, so the east one is the west one turned half round.
 */
class Station {
  readonly k: Kit;
  readonly s: number;
  readonly accent: string;
  readonly middle: number;
  /** The heights of the ground at its middle, of its lowest corner, and of its deck, its cable and its eaves. */
  readonly ground: number;
  readonly low: number;
  readonly deck: number;
  readonly cable: number;
  readonly eaves: number;

  constructor(k: Kit, s: number, middle: number, accent: string, next: { x: number; y: number }) {
    this.k = k;
    this.s = s;
    this.accent = accent;
    this.middle = middle;
    this.ground = k.height(middle, 0);
    this.deck = this.ground + 3.5;
    this.cable = this.ground + AT_STATION;
    // The roof clears a cabin climbing out from under the front of it.
    const climb = (3.2 * (next.y - this.cable)) / Math.abs(next.x - middle + s * FRONT);
    this.eaves = this.cable + Math.max(0.9, climb + 0.1);
    let low = this.ground;
    for (const u of [-5.8, 4.5]) {
      for (const w of [-D, D]) low = Math.min(low, k.height(this.x(u), this.z(w)));
    }
    this.low = low;
  }

  x(u: number) {
    return this.middle - this.s * u;
  }
  z(w: number) {
    return -this.s * w;
  }
  /** A solid box between two corners. */
  box([u0, y0, w0]: Point, [u1, y1, w1]: Point, c: string, f: Finish = {}) {
    const [x0, x1] = [this.x(u0), this.x(u1)];
    const [z0, z1] = [this.z(w0), this.z(w1)];
    this.k.span(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), c, f);
  }
  /** The same, only drawn. */
  deco(a: Point, b: Point, c: string) {
    this.box(a, b, c, { deco: true });
  }
}

/** The base, its deck, and a low parapet round it with a gap at the head of the stairs. */
function base(station: Station) {
  const { ground, low, deck: floor } = station;
  const box = station.box.bind(station);
  const deco = station.deco.bind(station);
  box([-4.5, low - 0.3, -D], [4.5, floor - 0.2, D], STONE);
  deco([-4.56, low - 0.3, -D - 0.06], [4.56, ground + 0.6, D + 0.06], STONE2);
  deco([-4.56, floor - 0.75, -D - 0.06], [4.56, floor - 0.6, D + 0.06], STONE2);
  box([-4.5, floor - 0.2, -D], [4.5, floor, D], LARCH);
  // Its top is a hair beyond a jump from the floor, so nobody is meant to stand there.
  box([4.2, floor, -D], [4.5, floor + RAIL, D], STONE2, { off: true });
  for (const w of [-1, 1]) box([-4.5, floor, w * (D - 0.3)], [4.2, floor + RAIL, w * D], STONE2, { off: true });
  box([-4.5, floor, -D], [-4.2, floor + RAIL, -0.45], STONE2, { off: true });
  box([-4.5, floor, 1.05], [-4.2, floor + RAIL, D], STONE2, { off: true });
  for (const [u0, w0, u1, w1] of [
    [4.15, -D - 0.05, 4.55, D + 0.05],
    [-4.55, -D - 0.05, 4.15, -D + 0.35],
    [-4.55, D - 0.35, 4.15, D + 0.05],
    [-4.55, -D - 0.05, -4.15, -0.45],
    [-4.55, 1.05, -4.15, D + 0.05],
  ])
    deco([u0, floor + RAIL, w0], [u1, floor + RAIL + 0.1, w1], LARCH);
}

/** Stairs up the far side, from the south corner as the west one stands. */
function stairs(station: Station) {
  const { k, ground, low, deck: floor } = station;
  const box = station.box.bind(station);
  const deco = station.deco.bind(station);
  for (let i = 0; i < 7; i++) {
    const w = 3.9 - i * 0.6;
    box([-5.8, low - 0.3, w - 0.3], [-4.5, ground + (i + 1) * 0.5, w + 0.3], STONE);
  }
  deco([-5.86, ground + 0.5, 4.2], [-5.74, ground + 1.5, 4.3], LARCH2);
  deco([-5.86, floor, 0], [-5.74, floor + 1, 0.1], LARCH2);
  beam(
    k,
    [station.x(-5.8), ground + 1.5, station.z(4.25)],
    [station.x(-5.8), floor + 1, station.z(0.05)],
    0.1,
    0.1,
    LARCH,
  );
}

/** A door into the base, and the sign over it. */
function door(station: Station) {
  const { ground, accent } = station;
  const deco = station.deco.bind(station);
  deco([-1, ground, -D - 0.06], [1, ground + 2.4, -D], LARCH2);
  deco([-1.15, ground + 2.4, -D - 0.08], [1.15, ground + 2.6, -D], accent);
}

/** A shuttered window over a flower box, `u` along the face on a side. `edge` says how far out from it things are. */
function galleryWindow(station: Station, u: number, edge: (out: number) => number) {
  const { ground, accent } = station;
  const deco = station.deco.bind(station);
  deco([u - 0.97, ground + 1.13, edge(0.01)], [u + 0.97, ground + 2.41, edge(0.1)], LARCH2);
  deco([u - 0.78, ground + 1.29, edge(0.1)], [u + 0.78, ground + 2.25, edge(0.17)], '#34556b');
  deco([u - 0.06, ground + 1.29, edge(0.17)], [u + 0.06, ground + 2.25, edge(0.2)], PLASTER);
  deco([u - 1, ground + 1, edge(0.02)], [u + 1, ground + 1.23, edge(0.26)], accent);
  deco([u - 0.9, ground + 1.23, edge(0.01)], [u + 0.9, ground + 1.41, edge(0.24)], '#568454');
  for (let j = -2; j <= 2; j++) {
    const at = u + j * 0.35;
    deco([at - 0.1, ground + 1.34, edge(0.12)], [at + 0.1, ground + 1.53, edge(0.28)], j % 2 ? '#eb4d36' : GILT);
  }
}

/**
 * Two timber galleries below each departure platform, with hanging flower boxes and a painted fascia on the face toward
 * the village.
 */
function galleries(station: Station) {
  const { k, deck: floor, accent } = station;
  for (const side of both) {
    const edge = (out: number) => side * (D + out);
    for (const u of [-3, 3]) galleryWindow(station, u, edge);
    station.deco([-4.52, floor + 0.04, edge(0.02)], [4.52, floor + RAIL, edge(0.1)], accent);
    for (let i = -4; i <= 4; i++) {
      const c = i % 2 ? ICING : GILT;
      k.deco(0.46, 0.46, 0.11, c, station.x(i * 0.96), floor + 0.37, station.z(edge(0.12)), { rz: Math.PI / 4 });
    }
  }
}

/** Windows between timbers in the face under the front of the deck. */
function frontWindows(station: Station) {
  const { ground, deck: floor } = station;
  const deco = station.deco.bind(station);
  for (const u of [-4.39, 0, 4.39]) deco([4.51, ground + 0.6, u - 0.12], [4.68, floor, u + 0.12], LARCH2);
  for (const w of [-3.4, -1.25, 1.25, 3.4]) {
    deco([4.51, ground + 1.08, w - 0.81], [4.59, ground + 2.43, w + 0.81], LARCH2);
    deco([4.58, ground + 1.22, w - 0.68], [4.62, ground + 2.3, w + 0.68], '#44637b');
    deco([4.62, ground + 1.22, w - 0.06], [4.67, ground + 2.3, w + 0.06], PLASTER);
  }
}

/** Posts carry the roof clear of the cabins' way in and out and round the wheel. */
function posts(station: Station) {
  const { k, deck: floor, cable, eaves } = station;
  const box = station.box.bind(station);
  const deco = station.deco.bind(station);
  for (const u of [-4.35, 4.35]) {
    for (const w of [-POST, POST]) {
      box([u - 0.15, floor, w - 0.15], [u + 0.15, eaves, w + 0.15], LARCH2, { off: true });
      beam(
        k,
        [station.x(u), eaves - 1.1, station.z(w)],
        [station.x(u * 0.75), eaves, station.z(w)],
        0.16,
        0.16,
        LARCH2,
      );
    }
  }
  for (const w of [-POST, POST]) deco([-4.5, eaves - 0.35, w - 0.17], [4.5, eaves, w + 0.17], LARCH2);
  for (const w of [-WHEEL, WHEEL]) sheaves(k, station.x(FRONT), cable, station.z(w), eaves - 0.35);
  for (const u of [-4.35, 4.35]) deco([u - 0.17, eaves - 0.35, -D], [u + 0.17, eaves, D], LARCH2);
}

/** A slate roof, gabled along the line, edged in the village's colour. */
function roof(station: Station) {
  const { eaves, accent } = station;
  const box = station.box.bind(station);
  const deco = station.deco.bind(station);
  for (let i = 0; i < TIERS; i++)
    box([-EAVE, eaves + i * TIER, -GABLE + i * 1.45], [EAVE, eaves + (i + 1) * TIER, GABLE - i * 1.45], SLATE, {
      off: true,
    });
  deco([-EAVE - 0.06, eaves + 1.8, -0.2], [EAVE + 0.06, eaves + 2, 0.2], accent);
  for (const w of [-1, 1])
    deco([-EAVE - 0.06, eaves - 0.04, w * (GABLE - 0.04)], [EAVE + 0.06, eaves + 0.3, w * (GABLE + 0.06)], accent);
  for (const u of both) {
    for (let i = 0; i < TIERS; i++)
      deco(
        [u * EAVE, eaves + i * TIER - 0.04, -GABLE - 0.06 + i * 1.45],
        [u * (EAVE + 0.06), eaves + i * TIER + 0.12, GABLE + 0.06 - i * 1.45],
        accent,
      );
  }
}

/** The plaque on the gable that looks up the line. */
function plaque(station: Station) {
  const { k, eaves, accent } = station;
  const deco = station.deco.bind(station);
  deco([EAVE + 0.06, eaves + 0.5, -1.4], [EAVE + 0.1, eaves + 1.3, 1.4], PLASTER);
  deco([EAVE + 0.08, eaves + 0.6, -1.2], [EAVE + 0.12, eaves + 1.2, 1.2], accent);
  for (let j = -1; j < 2; j++)
    k.deco(0.06, 0.25, 0.25, GILT, station.x(EAVE + 0.14), eaves + 0.77, station.z(j * 0.6), { rx: Math.PI / 4 });
}

/** The bull wheel, level under the roof, its rim in the village's colour, turned by the gear house over it. */
function bullWheel(station: Station) {
  const { k, cable, eaves, accent } = station;
  const deco = station.deco.bind(station);
  deco([-0.18, cable + 0.2, -0.18], [0.18, eaves, 0.18], STEEL);
  deco([-0.7, eaves - 0.9, -0.7], [0.7, eaves - 0.35, 0.7], GRIP);
  k.moving({ kind: 'carousel', x: station.x(0), y: cable, z: 0, yaw: 0, bob: 0 }, () => {
    const rim = (a: number): Point => [station.x(WHEEL * Math.sin(a)), cable + 0.12, station.z(WHEEL * Math.cos(a))];
    for (let i = 0; i < 16; i++) beam(k, rim((i * Math.PI) / 8), rim(((i + 1) * Math.PI) / 8), 0.26, 0.34, accent);
    for (let i = 0; i < 4; i++)
      beam(k, rim((i * Math.PI) / 4 + 0.2), rim((i * Math.PI) / 4 + Math.PI + 0.2), 0.14, 0.14, STEEL2);
    k.deco(0.9, 0.5, 0.9, STEEL, station.x(0), cable - 0.1, 0);
  });
}

/** A lantern by the stairs' foot and one at the head of them, under the roof. */
function lanterns(station: Station) {
  const { k, s } = station;
  k.post(station.x(-6.3), station.z(4.4), s < 0 ? 's' : 'n', station.low);
  k.bracket(station.x(-4.35), station.deck + 2.3, station.z(-POST - 0.15), s < 0 ? 'n' : 's');
}

/** The station at an end of the line, `middle` its x and `next` the first pylon its cables climb to. */
export function valleyStation(k: Kit, s: number, middle: number, accent: string, next: { x: number; y: number }) {
  const station = new Station(k, s, middle, accent, next);
  base(station);
  stairs(station);
  door(station);
  galleries(station);
  frontWindows(station);
  posts(station);
  roof(station);
  plaque(station);
  bullWheel(station);
  lanterns(station);
}
