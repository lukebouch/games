// A light in a shell: a great conch standing on its mouth, with a way up it along its own turns and another inside.
import { both } from '../../../../engine/pieces/parts.ts';
import { piece } from '../piece.ts';
import { hash, lerp, sculpt, smooth, TAU } from './sculpt.ts';

const SHELL = ['#f7e6cf', '#f0d3b4', '#f9efe0'];
const BLUSH = ['#f29a8c', '#ee8376', '#f7b7a3'];
const BAND = '#d99a62';
const PITCH = 8;
const TURNS = 3;
export const HIGH = PITCH * TURNS;
/** The shelf goes round it widdershins from the south, and up a `PITCH` every time. */
const turnOf = (x: number, z: number) => (Math.atan2(z, x) / TAU + 1.75) % 1;
/** How far out the shell comes over a shelf that is so many turns up. */
const wide = (t: number) => lerp(10.6, 4.2, Math.min(1, Math.max(0, t / TURNS)) ** 0.85);
const WAY = 2.5;

function shell(x: number, y: number, z: number): string {
  const r = Math.hypot(x, z);
  const a = turnOf(x, z);
  // Which turn of the shell this is a part of: each stands on the shoulder of the last.
  const whorl = Math.ceil(y / PITCH - a);
  const top = (whorl + a) * PITCH;
  const up = (top - y) / PITCH;
  const foot = wide(whorl + a - 1) - WAY;
  const bulge = 1.1 * Math.sin(Math.min(1, up * 1.05) * Math.PI) * (whorl <= 0 ? 0.4 : 1);
  const out = whorl <= 0 ? wide(0) + 0.6 : foot + (up < 0.94 ? bulge : 0);
  if (r > out || y > HIGH) return '';
  // The hall inside, the ladder up the middle of it and the mouth.
  if (y > 1 && y < 6 && r < 6) return '';
  if (y > 1 && y < 5.5 && z > 0 && Math.abs(x) < 2.6 - Math.max(0, y - 3.5) * 0.7) return '';
  if (y > 1 && Math.abs(x) < 1 && Math.abs(z + 1) < 1) return '';
  if (y < 1) return SHELL[1];
  if (y > 1 && y < 8 && z > 4 && Math.abs(x) < 4.4 - Math.max(0, y - 4)) return BLUSH[Math.floor(y) % 2];
  if (up < 0.13 && y < HIGH - 0.6) return `${SHELL[2]}!`;
  const rib = Math.floor((a * 14 + whorl * 0.5) % 2);
  if (up > 0.42 && up < 0.52) return BAND;
  return SHELL[rib];
}

piece('Landmarks', 'ground', 'Conch light', {}, k => {
  sculpt(k, [-12, 0, -12, 12, HIGH, 12], [1, 0.5, 1], shell);
  // Two steps up to the mouth, a lip round it, and the floor.
  k.box(6, 0.5, 1.6, SHELL[2], 0, 0, 11.8);
  for (const s of both) {
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      k.off(
        1.3,
        1.5,
        2.2 - t * 0.6,
        BLUSH[i % 3],
        s * (3.6 - 2.2 * smooth(0.45, 1, t)),
        0.6 + i * 1.05,
        10.4 - t * 1.6,
      );
    }
  }
  k.box(11, 0.06, 11, BLUSH[2], 0, 1, 0);
  k.off(4, 1.8, 3, SHELL[1], 3, 6.4, 2.6);
  k.off(1.4, 1.6, 0.9, SHELL[1], -0.5, 12, -3.4);
  // Spines round its shoulders, out over the way up but over everyone's heads.
  for (let i = 0; i < 26; i++) {
    const t = i / 9;
    const a = (t % 1) * TAU - 0.75 * TAU;
    if (t * PITCH > HIGH - 4) break;
    const r = wide(t) + 0.4;
    const y = t * PITCH - 1.3;
    if (y < 1 && Math.sin(a) > 0.6) continue;
    k.deco(1.7, 0.7, 0.7, i % 2 ? BLUSH[2] : SHELL[2], Math.cos(a) * r, y, Math.sin(a) * r, { ry: -a, rz: 0.35 });
    k.deco(0.9, 0.4, 0.4, BLUSH[1], Math.cos(a) * (r + 1), y + 0.4, Math.sin(a) * (r + 1), { ry: -a, rz: 0.5 });
  }
  // The lamp room on top, open to every side.
  k.slab(
    [-5.4, -5.4, 5.4, 5.4],
    HIGH,
    BAND,
    [
      [-1, -2, 1, 0],
      [0.7, 0, 4.8, 4.8],
    ],
    0.5,
  );
  k.railing([-5.4, -5.4, 5.4, 5.4], HIGH, [['w', 0, 2.4]], 0.9, SHELL[2], 0.25);
  k.ladder(0, -2, 1, HIGH, 's', BLUSH[0]);
  for (const i of both) for (const j of both) k.off(0.5, 3.4, 0.5, BLUSH[1], i * 4.8, HIGH, j * 4.8);
  for (const [w, y, c] of [
    [11, 3.4, SHELL[2]],
    [8, 4, BLUSH[0]],
    [5.4, 4.6, SHELL[0]],
    [3.2, 5.3, BLUSH[0]],
    [1.6, 6, SHELL[2]],
    [0.6, 6.7, BAND],
  ] as const)
    k.off(w, 0.7, w, c, 0, HIGH + y, 0);
  // The light itself is a pearl.
  k.off(1.5, 0.9, 1.5, BAND, 0, HIGH, 0.7);
  for (const t of [0, TAU / 8]) k.deco(1.3, 1.3, 1.3, '#fff6d8', 0, HIGH + 1, 0.7, { ry: t, glow: true });
  k.lamps.push({ x: 0, y: HIGH + 2.8, z: 0.7, i: 14 });
  k.lamp(0, 5.6, 2, 7);
  // Somebody keeps house in the hall.
  k.off(1.2, 0.9, 3, BAND, -4.6, 1, -1);
  k.off(2.4, 0.6, 1.1, '#5fb7b0', 3.6, 1, -3.4);
  k.crate(4.3, 0.6, 1.2, 1);
  for (let i = 0; i < 5; i++)
    k.deco(0.3, 0.45, 0.3, ['#5fb7b0', '#f2c14a', '#e4573d'][i % 3], -4.6, 1.9, -2 + i * 0.5 + 0.1 * hash(i, 1, 2));
});
