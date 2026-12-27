import { clamp, lerp } from '../../kit/math.ts';
import type { House, Point } from './house.ts';

export const FOV = 28;
const angle = 52 * Math.PI / 180, up = Math.sin(angle), back = Math.cos(angle);
const slope = Math.tan(FOV * Math.PI / 360);
type Focus = Point & { z: number; hold?: number };
type Lot = Pick<House, 'w' | 'h'> & Partial<Pick<House, 'truck' | 'second'>>;
// A pair of houses would be tiny in one picture, so a player's camera shows about this much of the street and follows.
const STREET = 30;

// The wide card takes five em, plus its clip, top inset and shadow.
// The compact card also leaves room for the longest customer's note.
export const clipboardStrip = (width: number, height: number) =>
  width >= 900 && height >= 420 ? 7 * clamp(width / 80, 12, 21) : 106;

// Keep the existing scale wherever possible. Slide along screen-up until
// the high back wall clears the paper. Only retreat if that loses the kerb.
function clearStrip(aim: Focus & { distance: number }, strip: number, height: number, kerb: number) {
  const upper = slope * (1 - 2 * Math.min(.45, strip / height)), lower = slope * .92;
  const top = aim.y * up + (4.6 - aim.z) * back, bottom = (kerb - aim.y) * up + aim.z * back;
  const north = (4.6 - aim.z) * up - aim.y * back, front = (kerb - aim.y) * back - aim.z * up;
  const distance = Math.max(aim.distance, (top + bottom + upper * north + lower * front) / (upper + lower));
  const shift = Math.max(0, top - upper * (distance - north));
  return { x: aim.x, y: aim.y - shift * up, z: aim.z + shift * back, distance };
}

function overview(lot: Lot, aspect: number) {
  const x = lot.w / 2, y = lot.h / 2, margin = .92 * slope;
  // Work in the camera's plane. The front kerb sets the width, the kerb and
  // the high north rooms together set the height. Balance their projected margins.
  const front = y * back, north = 4.5 * up - front;
  const bottom = y * up, top = bottom + 4.5 * back;
  const distance = Math.max(x / (margin * aspect) + front, ((bottom + top) / margin + front + north) / 2);
  const near = distance - front, far = distance - north;
  const shift = (top * near - bottom * far) / (near + far);
  return { x, y: y - shift * up, z: shift * back, distance };
}

export function framing(lot: Lot, width: number, height: number, player?: Focus) {
  const aspect = width / height;
  if (!player || (width >= 640 && height >= 420)) {
    if (!player || lot.second === undefined) return overview(lot, aspect);
    const wide = overview({ w: STREET, h: lot.h }, aspect);
    const half = Math.min(lot.w / 2, (wide.distance - lot.h / 2 * back) * slope * aspect * .92);
    return { ...wide, x: clamp(player.x, half, lot.w - half) };
  }
  const half = Math.max(7 / aspect, 7.4), distance = half / slope;
  const z = clamp(player.z, 0, 2.4) + .65;
  const goal = player.hold && lot.truck ? lot.truck : { x: 10.64 + (lot.second !== undefined && player.x >= lot.second ? 22 : 0), y: lot.h * .29 };
  const portrait = aspect < 1;
  const lead = portrait ? 1 : 5.6;
  const x = player.x + clamp((goal.x - player.x) * .32, -lead, lead);
  const y = player.y + clamp((goal.y - player.y) * .64, -lead, lead);
  // The front edge is closer than the focus. Solve for its screen position
  // instead of letting a tall phone look far past the street.
  const front = (.7 * half - z * (back - .7 * slope * up)) / (up + .7 * slope * back);
  const inset = Math.min(lot.w / 2, .7 * half * aspect);
  const south = lot.h - front;
  return {
    x: clamp(x, inset, lot.w - inset),
    y: clamp(y, Math.min(south, half * .7 / up), Math.max(lot.h * .3, south)),
    z, distance,
  };
}

export class Camera {
  private centre?: Focus;
  private clipboard: boolean;
  constructor(clipboard = true) { this.clipboard = clipboard; }
  /** `bar` is how much of the top the page's own bar covers, with the clipboard under it. */
  place(lot: House, width: number, height: number, dt: number, player?: Focus, departure = 0, pullback = 0, bar = 0) {
    const aim = framing(lot, width, height, player), wide = overview(lot, width / height);
    const a = this.centre ??= { ...aim }, f = 1 - Math.exp(-dt * 8);
    a.x += (aim.x + Math.min(2, departure * .35) - a.x) * f;
    a.y += (aim.y - a.y) * f;
    a.z += (aim.z - a.z) * f;
    const blend = pullback * pullback * (3 - 2 * pullback);
    const focus = {
      x: lerp(a.x, wide.x, blend), y: lerp(a.y, wide.y, blend), z: lerp(a.z, wide.z, blend),
      distance: lerp(aim.distance, wide.distance, blend),
    };
    // A following camera needs to keep only the ground just ahead of the
    // player in frame. Apply after smoothing so turns and resizes stay clear.
    const following = player && (width < 640 || height < 420);
    const kerb = following ? lerp(Math.min(lot.h, player.y + 2.5), lot.h, blend) : lot.h;
    const view = this.clipboard ? clearStrip(focus, bar + clipboardStrip(width, height), height, kerb) : focus;
    return {
      x: view.x, y: view.y + back * view.distance,
      z: view.z + up * view.distance, pitch: -angle,
    };
  }
}
