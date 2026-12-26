// A plane drawn flat: the game's own shape, only simpler, with its furthest parts first.
import * as physics from '../physics.ts';
import { WOOD, paintOf } from '../scene/look.ts';
import { LONG, inLight, sun, type Pen, type V } from './pen.ts';

/**
 * By the number of a color, what is painted across the wings, as in plane/livery.ts, only simpler: from where to where along each, from how far back to
 * how far, and how much it leans.
 */
const BANDS: readonly (readonly (readonly number[])[])[] = [
  [[0.66, 0.78]],
  [
    [0.72, 0.97, 0.06, 0.9],
    [0, 0.14],
  ],
  [
    [0.52, 0.59],
    [0.66, 0.73],
    [0.8, 0.87],
  ],
  [
    [0.3, 0.37, 0.03, 0.96, 0.1],
    [0.5, 0.57, 0.03, 0.96, 0.1],
    [0.7, 0.77, 0.03, 0.96, 0.1],
  ],
  [0, 0.18, 0.36, 0.54, 0.72].map(x => [x, x + 0.08, 0.03, 0.96, 0.16]),
  [
    [0, 0.96, 0.27, 0.45],
    [0, 0.94, 0.58, 0.66],
  ],
  [[0.54, 0.68, 0.15, 0.85]],
  [[0, 0.95]],
];
/** The color whose wings are striped on one side only. */
const HALVES = 7;
/** How far out from its middle the body is, from the nose back. */
const BODY = [
  [0.06, -2.4],
  [0.42, -2.3],
  [0.57, -1.7],
  [0.57, -0.6],
  [0.5, 0.8],
  [0.32, 2.3],
  [0.1, 3.7],
];
const SIDES = 8;
/** The end of a wing, by how far out it is and how far back. */
const TIP = [
  [0.82, 0.02],
  [0.93, 0.08],
  [1, 0.45],
  [0.93, 0.85],
  [0.82, 0.95],
] as const;
type Wing = { span: number; y: number; z: number; chord: number; dihedral: number; striped: boolean };
const WINGS: readonly Wing[] = [
  { span: 4, y: -0.42, z: -1.1, chord: 1.25, dihedral: 0.05, striped: true },
  { span: 4.5, y: 0.95, z: -1.45, chord: 1.35, dihedral: 0.03, striped: true },
  { span: 1.6, y: 0.12, z: 2.75, chord: 0.85, dihedral: 0.02, striped: false },
];
type Flying = Pick<physics.Body, 'x' | 'y' | 'z' | 'yaw' | 'pitch' | 'w' | 'roll' | 'side'>;
type Face = { pts: V[]; far: number; fill: string };

class Drawing {
  private pen: Pen;
  private at: Flying;
  private color: number;
  private faces: Face[] = [];
  /** From places on the plane to which way they are from its middle. */
  private turn: (x: number, y: number, z: number) => V;
  constructor(pen: Pen, at: Flying, color: number) {
    this.pen = pen;
    this.at = at;
    this.color = color;
    const lean = physics.lean(at);
    const [cy, sy] = [Math.cos(at.yaw), Math.sin(at.yaw)];
    const [cp, sp] = [Math.cos(at.pitch), Math.sin(at.pitch)];
    const [cr, sr] = [Math.cos(lean), Math.sin(lean)];
    this.turn = (x, y, z) => {
      const right = x * cr - y * sr;
      const up = x * sr + y * cr;
      const back = z * cp + up * sp;
      return [right * cy + back * sy, up * cp - z * sp, -right * sy + back * cy];
    };
  }
  /** Where a place on the plane is in the picture. */
  private put([x, y, z]: V): V {
    const [dx, dy, dz] = this.turn(x, y, z);
    return this.pen.at(this.at.x + dx, this.at.y + dy, this.at.z + dz);
  }
  /** Which way its top is: 1 for up. */
  private get upright() {
    return this.turn(0, 1, 0)[1];
  }
  /** Returns how far off it is, which is as far as its middle unless it is said. */
  private face(corners: V[], color: string, light: number, far?: number) {
    const pts = corners.map(at => this.put(at));
    far ??= pts.reduce((sum, at) => sum + at[2], 0) / pts.length;
    this.faces.push({ pts, far, fill: inLight(color, light) });
    return far;
  }
  body(paint: string) {
    const corner = (ring: number, side: number): V => {
      const a = (side / SIDES) * Math.PI * 2;
      const [out, z] = BODY[ring];
      return [Math.cos(a) * out, Math.sin(a) * out, z];
    };
    for (let ring = 0; ring + 1 < BODY.length; ring++) {
      for (let side = 0; side < SIDES; side++) {
        const a = ((side + 0.5) / SIDES) * Math.PI * 2;
        const [x, y, z] = this.turn(Math.cos(a), Math.sin(a), 0);
        const facing = Math.max(0, x * sun[0] + y * sun[1] + z * sun[2]);
        this.face(
          [corner(ring, side), corner(ring, side + 1), corner(ring + 1, side + 1), corner(ring + 1, side)],
          ring ? paint : '#4a3a38',
          0.45 + 0.6 * facing,
        );
      }
    }
  }
  wings() {
    const [, paint, pattern] = paintOf(this.color);
    for (const { span, y, z, chord, dihedral, striped } of WINGS) {
      for (const side of [-1, 1]) {
        const at = (out: number, back: number): V => [side * out * span, y + out * span * dihedral, z + back * chord];
        const outline = [at(0, 0), ...TIP.map(([out, back]) => at(out, back)), at(0, 1)];
        const far = this.face(outline, paint, this.upright > 0 ? 0.95 : 0.55);
        const top = y > 0;
        if (!striped || (this.color === HALVES && side < 0 !== top)) continue;
        for (const [from, to, front = 0.03, back = 0.96, skew = 0] of BANDS[this.color] ?? BANDS[0])
          this.face(
            [at(from, front), at(to, front), at(to + skew, back), at(from + skew, back)],
            pattern,
            0.9,
            far - 0.01,
          );
      }
    }
  }
  tail() {
    this.face(
      [
        [0, 0.12, 2.7],
        [0, 1.2, 3.1],
        [0, 1.3, 3.6],
        [0, 0.12, 3.8],
      ],
      paintOf(this.color)[0],
      0.85,
    );
  }
  /** The line round all of it, the wheels, and then every part with the pilot among them. */
  draw() {
    const { pen } = this;
    const size = LONG / this.put([0, 0, 0])[2];
    this.faces.sort((a, b) => b.far - a.far);
    for (const { pts } of this.faces) pen.poly(pts, '', size * 0.16 + 0.5);
    for (const side of [-1, 1]) {
      this.ball([side * 0.75, -1.25, -1.05], 0.36, '#2c2a29', size);
      this.strut([side * 0.3, -0.4, -1.1], [side * 0.72, -1.2, -1.05], size);
    }
    const middle = this.put([0, 0.9, 0])[2];
    let seated = false;
    for (const { pts, far, fill } of this.faces) {
      if (!seated && far < middle && this.upright < 0.2) {
        this.pilot(size);
        seated = true;
      }
      pen.poly(pts, fill, 0.12, fill);
    }
    if (!seated) this.pilot(size);
    const propeller = Array.from({ length: 20 }, (_, i) =>
      this.put([Math.cos((i / 20) * 6.283) * 1.25, Math.sin((i / 20) * 6.283) * 1.25, -2.5]),
    );
    pen.poly(propeller, '#fff3dc55');
  }
  /** With a scarf, between the struts that hold the top wing. */
  private pilot(size: number) {
    for (const side of [-1, 1]) {
      this.strut([side * 3, -0.35, -0.7], [side * 3, 1, -0.9], size);
      this.strut([side * 0.45, 0.4, -0.9], [side * 0.55, 1, -0.9], size);
    }
    this.ball([0, 0.58, 0.45], 0.3, '#6e4a30', size);
    const scarf = [this.put([0, 0.75, 0.55]), this.put([0.1, 0.85, 1.9])];
    this.pen.path(scarf, '#f0e6d0', Math.max(0.3, size * 0.13));
    this.ball([0, 0.95, 0.42], 0.23, '#5b3a26', size);
  }
  private strut(from: V, to: V, size: number) {
    this.pen.path([this.put(from), this.put(to)], inLight(WOOD, 0.5), Math.max(0.25, size * 0.09));
  }
  private ball(at: V, r: number, color: string, size: number) {
    const [x, y] = this.put(at);
    const round = Array.from({ length: 12 }, (_, i) => [
      x + Math.cos((i / 12) * 6.283) * r * size,
      y + Math.sin((i / 12) * 6.283) * r * size,
    ]);
    this.pen.poly(round, inLight(color, 0.8), Math.max(0.15, size * 0.05));
  }
}
/** `body` is what its body is painted, if not its own color. */
export function plane(pen: Pen, at: Flying, color: number, body = paintOf(color)[0]) {
  const drawing = new Drawing(pen, at, color);
  drawing.body(body);
  drawing.wings();
  drawing.tail();
  drawing.draw();
}
