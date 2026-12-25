// A crab that lives in a teacup: how it is drawn from how it holds itself (wee.ts), and its cup by itself.
import type { Rig } from '../../../kit/three/rig.ts';
import { GLINT, INK, SIDES, blocks, mix, type Block } from '../wildlife/bones.ts';
import type { Look } from './body.ts';
import { HOP, SLEEP, SPIN } from './kinds.ts';
import { sometimes } from './moves.ts';
import { GLADLY, MOPES, type Pal } from './pal.ts';
import type { Wee } from './wee.ts';

type Cup = { c: string; band: string; dot: string; rim: string; shell: string; two?: true; tin?: true };
const CUPS: readonly Cup[] = [
  { c: '#fbfaf6', band: '#3f74d1', dot: '#3f74d1', rim: '#ffc93f', shell: '#e8503a' },
  { c: '#bfe3c6', band: '#ffffff', dot: '#e8748f', rim: '#ffffff', shell: '#f07a35' },
  { c: '#f7c9d4', band: '#e8748f', dot: '#ffffff', rim: '#ffc93f', shell: '#c4483f' },
  { c: '#5f86a8', band: '#fbfaf6', dot: '#5f86a8', rim: '#2f3c52', shell: '#e8503a', tin: true },
  { c: '#ffc52e', band: '#ffe07a', dot: '#ffe07a', rim: '#ffe07a', shell: '#3f8fc4', two: true },
];
/** The cup of that coat, standing on its foot. */
export function cup(r: Rig, coat: number, far: number) {
  const { c, band, dot, rim, two, tin } = CUPS[coat];
  const w = tin ? 0.23 : 0.25;
  r.up(w * 0.6, 0.03, w * 0.6, rim)
    .up(w * 0.78, 0.07, w * 0.78, c, 0, 0.025, 0)
    .up(w, 0.13, w * 0.72, c, 0, 0.08, 0)
    .up(w * 0.72, 0.13, w, c, 0, 0.08, 0)
    .push()
    .ry(Math.PI / 4)
    .up(w * 0.88, 0.128, w * 0.66, c, 0, 0.08, 0)
    .up(w * 0.66, 0.128, w * 0.88, c, 0, 0.08, 0)
    .pop();
  if (far > 1) return;
  r.up(w * 1.03, 0.022, w * 0.74, rim, 0, 0.2, 0)
    .up(w * 0.74, 0.022, w * 1.03, rim, 0, 0.2, 0)
    .up(w * 0.74, 0.004, w * 0.74, '#5a3f36', 0, 0.221, 0)
    .up(w * 1.015, 0.035, w * 0.735, band, 0, 0.115, 0)
    .up(w * 0.735, 0.035, w * 1.015, band, 0, 0.115, 0);
  for (const s of two ? SIDES : [1])
    r.box(0.075, 0.025, 0.035, c, s * (w / 2 + 0.03), 0.185, 0)
      .box(0.025, 0.1, 0.035, c, s * (w / 2 + 0.065), 0.14, 0)
      .box(0.065, 0.025, 0.035, c, s * (w / 2 + 0.03), 0.095, 0);
  if (!far && !tin) {
    for (const s of SIDES)
      r.box(0.04, 0.04, w * 1.03, dot, s * 0.045, 0.165, 0).box(w * 1.03, 0.04, 0.04, dot, 0, 0.165, s * 0.045);
  }
}
const SHELLS = CUPS.map((cup): Block[] => [[0.25, 0.09, 0.17, cup.shell, 0, 0.09, -0.04]]);

/** Draws the one of that coat. The rig is put on the ground where it stands, and faces north. */
export function crab(r: Rig, d: Wee, p: Pal, q: Look, coat: number) {
  const { t } = q;
  const glad = p.doing === GLADLY || p.doing === HOP || p.doing === SPIN ? 1 : 0;
  const hid = (p.doing === SLEEP && p.since > 1) || (p.doing === MOPES && p.since > 5) ? 1 : 0;
  /** How far down it sits, how much of a walk it is at, and where in a step. */
  const low = Math.max(d.lie * 0.4, hid);
  const walks = d.go;
  const step = d.s * 16;
  // Sideways, whichever way that is, with its face to whoever it is with.
  r.push()
    .ry(p.yaw + walks * (q.n & 1 ? 0.9 : -0.9))
    .move(0, -0.045 * low + glad * 0.025 * Math.abs(Math.sin(t * 9)) + Math.abs(Math.sin(step)) * 0.015 * walks, 0)
    .rz(Math.sin(step) * 0.07 * walks + glad * 0.12 * Math.sin(t * 9));
  const { shell } = CUPS[coat];
  if (low < 0.95) {
    blocks(r, SHELLS[coat], q.far);
    if (q.far < 2) legs(r, step, walks, low, shell, !q.far);
    // Claws up, for whoever it is.
    claws(r, q, Math.max(d.alert * 0.5, glad, sometimes(q, 6, 1.4), d.says), shell);
  }
  if (q.far < 2) stalks(r, d, q, hid, shell);
  // Leant back on it as it goes, and down over it like a lid when it has had enough.
  r.push()
    .move(0, 0.135 + 0.055 * hid, 0.075 - 0.075 * hid)
    .rx(-mix(1.95 + 0.06 * Math.sin(step) * walks, Math.PI, hid))
    .move(0, -0.11, 0);
  cup(r, coat, q.far);
  r.pop();
  r.pop();
}
function legs(r: Rig, step: number, walks: number, low: number, c: string, near: boolean) {
  for (const s of SIDES) {
    for (let i = 0; i < 3; i++) {
      const lift = Math.max(0, Math.sin(step + i * 2.1 + (s < 0 ? 1 : 0))) * 0.05 * walks;
      const z = -0.08 + i * 0.06;
      r.limb(s * 0.11, 0.09, z, s * 0.2, 0.12 + lift, z * 1.3, 0.032, c);
      if (near) r.limb(s * 0.2, 0.12 + lift, z * 1.3, s * 0.245, 0.012 + lift + 0.045 * low, z * 1.6, 0.024, INK);
    }
  }
}
function claws(r: Rig, { t, far }: Look, up: number, c: string) {
  for (const s of SIDES) {
    const snap = Math.max(0, Math.sin(t * 8 + s)) * up;
    r.push()
      .move(s * 0.13, 0.1, -0.13)
      .ry(-s * 0.45)
      .rx(up * (1 + 0.3 * Math.sin(t * 5 + s)))
      .box(0.045, 0.045, 0.11, c, 0, 0, -0.045)
      .move(0, 0, -0.12)
      .box(0.1, 0.085, 0.08, c);
    if (!far)
      r.push()
        .rx(snap * 0.6)
        .box(0.045, 0.035, 0.09, '#ffd9b8', -s * 0.022, 0.024, -0.075)
        .pop()
        .push()
        .rx(-snap * 0.35)
        .box(0.045, 0.035, 0.09, c, s * 0.02, -0.022, -0.075)
        .pop();
    r.pop();
  }
}
/** Its eyes, on their stalks. */
function stalks(r: Rig, d: Wee, q: Look, hid: number, c: string) {
  const peep = 1 - 0.55 * hid;
  for (const s of SIDES)
    r.push()
      .move(s * 0.05, 0.11 + 0.02 * hid, -0.105)
      .rz(-s * (0.14 + 0.25 * sometimes(q, 3 + s, 0.6, s)))
      .rx(-d.tilt * 0.5)
      .up(0.022, 0.09 * peep, 0.022, c)
      .box(0.062, 0.062, 0.062, GLINT, 0, 0.115 * peep, 0)
      .box(0.036, 0.042, 0.02, INK, -Math.sin(d.turn) * 0.016, 0.115 * peep, -0.028)
      .pop();
}
