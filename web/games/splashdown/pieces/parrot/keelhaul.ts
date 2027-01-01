// A tavern under an upturned ship: her deck is its floor, her ribs its rafters and her keel a walk along the top.
import { type Kit } from '../../../../engine/kit.ts';
import { both, link } from '../../../../engine/pieces/parts.ts';
import { piece } from '../piece.ts';
import { pendant } from '../supports.ts';
import { WOOD } from './huts.ts';
import { hash, sculpt } from './sculpt.ts';

const PLANK = ['#7d5a3c', '#8c6644', '#6e4f35'];
const BELOW = ['#b8523c', '#a84634', '#c45f45'];
const PALE = '#e9dfc6';
const LONG = 19;
const HIGH = 11;
/** Half her width at each frame, and how high her bottom comes there. */
const beam = (z: number) => 7.2 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z) / LONG, 2.6)), 0.6);
const rise = (z: number) => HIGH - 3.4 * Math.pow(Math.abs(z) / LONG, 4);
const skin = (y: number, z: number) =>
  beam(z) * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, y) / rise(z), 2.2)), 0.55);

function hull(k: Kit) {
  sculpt(k, [-8, 0, -LONG, 8, HIGH, LONG], [1, 0.5, 1], (x, y, z) => {
    const out = skin(y, z);
    const side = Math.abs(x);
    if (side > out || y > rise(z)) return '';
    if (side < out - 1.15 && y < rise(z) - 1 && Math.abs(z) < LONG - 1.4) return '';
    // Stove in on her port side, a door cut in the other, and one at each end.
    if (x > 0 && Math.hypot((z + 6) / 3, (y - 0.6) / 3.4) < 1 + 0.12 * Math.sin(y * 3)) return '';
    if (x < 0 && Math.abs(z - 3) < 1.5 && y < 3) return '';
    if (side < 1.6 && y < 3) return '';
    // Gun ports, with light in them at night.
    if (y > 5.4 && y < 6.6 && Math.abs(((z + 40) % 5) - 2.5) < 0.6 && Math.abs(z) < 14) return '';
    // The hatch up onto her keel.
    if (y > HIGH - 3 && side < 1 && z < -10 && z > -11) return '';
    if (y > 7.4) return BELOW[Math.floor(z / 3 + 40) % 3];
    if (y > 6.9) return PALE;
    return PLANK[Math.floor(y * 2 + Math.floor(z / 6)) % 3 < 0 ? 0 : (Math.floor(y * 2) + Math.floor(z / 6 + 9)) % 3];
  });
}

/** Tables, a bar as long as a boat, and hammocks. */
function inside(k: Kit) {
  k.off(1, 1.1, 9, WOOD[2], -3.6, 0, -6.5);
  k.deco(1.3, 0.12, 9.4, PLANK[2], -3.6, 1.1, -6.5);
  for (let i = 0; i < 9; i++)
    k.deco(0.22, 0.35 + 0.15 * (i % 3), 0.22, ['#5fae4f', '#f2c14a', '#2f9fb8'][i % 3], -3.6, 1.22, -10.4 + i * 0.95);
  for (let i = 0; i < 3; i++) {
    k.off(1.3, 1.1, 1.3, PLANK[1], -5.4, 0, -10 + i * 2.6);
    k.deco(1.4, 0.12, 1.4, '#6d7280', -5.4, 0.5, -10 + i * 2.6);
  }
  for (const [x, z] of [
    [2.6, 1],
    [-2.4, 8.5],
    [2.8, 7],
    [1.4, 12],
  ]) {
    k.off(1.5, 0.95, 1.5, WOOD[2], x, 0, z);
    k.deco(1.8, 0.1, 1.8, WOOD[0], x, 0.95, z, { ry: x });
    k.deco(0.24, 0.4, 0.24, '#ffd977', x, 1.05, z, { glow: true });
  }
  // The loft over the bar.
  k.slab([-5.4, -13, 5.4, -3], 4.5, WOOD[0], [[-1.2, -4.2, 0.2, -3]], 0.4);
  k.railing(
    [-5.4, -13, 5.4, -3],
    4.5,
    [
      ['s', -0.5, 1.4],
      ['n', 0, 10],
      ['e', 0, 9],
      ['w', 0, 9],
    ],
    0.8,
    PLANK[2],
  );
  k.ladder(-0.5, -4.2, 0, 4.5, 's', PALE);
  for (const s of both) k.off(0.5, 4.1, 0.5, PLANK[2], s * 4.2, 0, -3.3);
  k.crate(3.4, -11.6, 1.2, 4.5);
  k.off(2, 0.6, 1, '#2f9fb8', -3, 4.5, -11.8);
  // Up through the bottom of her and along the keel.
  k.box(2, 0.5, 25, PALE, 0, HIGH - 0.5, 2.5);
  k.box(2, 0.5, 2.4, PALE, 0, HIGH - 0.5, -12.2);
  k.ladder(0, -11, 4.5, HIGH, 's', PALE);
  for (const z of [-2, 3, 9.6]) pendant(k, 0, 6.4, z, 8, 10);
  for (let z = -15; z <= 15; z += 3) {
    const w = skin(4, z) - 1;
    for (const s of both) {
      link(k, [s * w, 0.2, z], [s * w * 0.92, 4.4, z], 0.34, 0.34, PLANK[2]);
      link(k, [s * w * 0.92, 4.4, z], [s * 1.4, 9.6 - Math.abs(z) * 0.09, z], 0.34, 0.34, PLANK[2]);
    }
  }
}

piece('Landmarks', 'ground', 'Keelhaul hall', {}, k => {
  // Run the deck right out to the curved hull, leaving the sand outside.
  for (let z = -LONG; z < LONG; z++) {
    const side = Math.round(beam(z + 0.5));
    k.tint(-side, z, side, z + 1, z % 2 ? '#b28258' : '#bf9062');
  }
  hull(k);
  inside(k);
  // Her rudder and what is left of her bowsprit.
  k.deco(0.5, 5.2, 2.6, PLANK[0], 0, 3.6, LONG + 0.4);
  k.deco(0.5, 0.5, 7, PLANK[2], 0, 3.6, -LONG - 2.6, { rx: 0.22 });
  // Barnacles, weed and a patch or two.
  for (let i = 0; i < 30; i++) {
    const z = (hash(i, 1, 71) - 0.5) * 30;
    const y = 7.6 + 2 * hash(i, 2, 71);
    const s = i % 2 ? 1 : -1;
    k.deco(0.5, 0.4, 0.5, i % 3 ? PALE : '#7f9a62', s * (skin(y, z) - 0.16), y, z, { ry: i });
  }
  // The sign: a fish with a mug.
  for (const s of both) k.off(0.3, 4.4, 0.3, PLANK[2], s * 2.6, 0, LONG + 3.4);
  k.deco(5.8, 0.3, 0.3, PLANK[2], 0, 4.4, LONG + 3.4);
  for (const s of both) k.deco(0.09, 0.3, 0.09, PLANK[1], s * 0.85, 4.16, LONG + 3.4);
  k.deco(3, 1.3, 0.24, '#2f9fb8', -0.2, 2.9, LONG + 3.4);
  k.deco(1, 1, 0.22, '#2f9fb8', 1.6, 3.05, LONG + 3.4, { rz: 0.78 });
  for (const s of both) k.deco(0.3, 0.3, 0.06, PALE, -1.1, 3.6, LONG + 3.4 + s * 0.14);
  k.lamps.push({ x: 0, y: 4, z: LONG + 4, i: 7, night: true });
});
