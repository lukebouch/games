// A pair of siege engines, the field camp, and the drawbridge under the gate.
import type { Kit } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';
import { colour, yes } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const oak = '#995832';
const plank = '#cf8950';
const beam = '#633624';
const iron = '#393446';
const gold = '#ffba37';
const canvas = '#fff0c6';
const vermilion = '#d94432';

function wheel(k: Kit, x: number, z: number, r: number) {
  for (let i = 0; i < 4; i++) {
    k.deco(0.42, 2 * r, r * 0.79, beam, x, r, z, { rx: (i * Math.PI) / 4 });
    k.deco(0.47, 1.78 * r, 0.12, plank, x, r, z, { rx: (i * Math.PI) / 4 });
  }
  k.deco(0.64, r * 0.52, r * 0.52, iron, x, r, z);
}

// A ram with a roof of wet hides. Walk down either side of the suspended log.
piece('Cover and props', 'ground', 'Battering ram', {}, k => {
  k.off(2, 1.15, 5, oak, 0, 0, 0);
  k.off(1.36, 0.86, 6.6, beam, 0, 1.15, -0.62);
  k.deco(1.46, 1, 1, iron, 0, 1.08, -3.56);
  for (const s of both) {
    for (const z of [-1.7, 1.7]) {
      k.deco(0.17, 2.72, 0.22, beam, 1.03 * s, 0.32, z);
      wheel(k, 1.16 * s, z, 0.7);
      k.deco(1.5, 1, 0.24, iron, 0, 1.08, z);
    }
    k.deco(1.67, 0.22, 5.5, vermilion, s * 0.7, 2.92, 0, { rz: -s * 0.37 });
  }
  k.off(2.8, 0.32, 5.4, beam, 0, 2.68, 0);
  k.deco(0.26, 0.26, 5.6, gold, 0, 3.19, 0);
});

piece('Buildings', 'ground', 'Pavilion tent', { stripe: colour(vermilion) }, (k, { stripe }) => {
  k.off(7.6, 2.9, 5.6, canvas, 0, 0, 0);
  for (const s of both) {
    k.deco(7.68, 0.4, 0.14, stripe, 0, 0.1, 2.8 * s);
    for (const i of both) {
      k.deco(0.18, 3.3, 0.18, beam, 3.76 * s, 0, i * 2.73);
      k.deco(0.3, 0.34, 0.3, gold, 3.76 * s, 3.2, i * 2.73);
    }
    k.deco(1.75, 2.3, 0.11, iron, 0, 0, 2.79 * s);
    for (let i = 0; i < 4; i++) k.deco(0.42, 0.6, 0.16, stripe, s * (1.08 - i * 0.22), i * 0.56, 2.83);
  }
  for (let i = 0; i < 6; i++) {
    const w = 8.3 - i * 1.08;
    const d = 6.2 - i * 0.94;
    k.off(w, 0.49, d, canvas, 0, 2.82 + 0.48 * i, 0);
    for (const s of both) k.deco(w * 0.2, 0.51, d + 0.06, stripe, s * w * 0.28, 2.81 + 0.48 * i, 0);
  }
  k.deco(0.12, 1.9, 0.12, beam, 0, 5.62, 0);
  k.deco(1.95, 0.76, 0.1, stripe, 0.98, 6.54, 0, { breeze: [0.9, 0.6] });
  k.deco(0.26, 0.25, 0.26, gold, 0, 7.43, 0);
  k.bracket(-2.6, 2.25, 2.8, 's');
});

// A tall shield with rawhide hinges. The yellow boss faces the approaching players.
function mantlet(k: Kit, x: number, y: number, z: number, w: number) {
  k.off(w, 2.3, 0.44, oak, x, y, z);
  for (const s of both) {
    k.deco(w + 0.04, 0.19, 0.51, iron, x, y + 1.05 + s * 0.86, z);
    k.deco(0.14, 2.3, 0.52, plank, x + s * w * 0.38, y, z);
  }
  k.deco(0.8, 0.8, 0.08, vermilion, x, y + 0.72, z + 0.25, { rz: Math.PI / 4 });
  k.deco(0.4, 0.4, 0.09, gold, x, y + 0.92, z + 0.29, { rz: Math.PI / 4 });
}
piece('Cover and props', 'ground', 'Mantlet', {}, k => mantlet(k, 0, 0, 0, 3.6));

piece('Walls and forts', 'ground', 'Siege tower', { breach: yes() }, (k, { breach }) => {
  // The rungs are on the sheltered side. The deck lines up with the wall walk.
  k.box(6, 8, 6, oak, 0, 0, 0);
  k.ladder(0, 3, 0, 8, 's', gold);
  for (const s of both) {
    for (const z of [-2, 2]) wheel(k, 3.08 * s, z, 1.04);
    for (const i of both) k.deco(0.42, 11, 0.42, beam, s * 2.84, 0, i * 2.84);
    for (const y of [0.3, 3.7, 7.5, 10.6]) {
      k.deco(0.36, 0.36, 6.25, beam, s * 3, y, 0);
      k.deco(6.16, 0.36, 0.28, beam, 0, y, 2.9 * s);
    }
    for (const y of [1.9, 5.7, 9.1]) {
      for (const i of both) k.deco(0.22, 0.3, 6.38, plank, s * 3.06, y, 0, { rx: i * 0.49 });
    }
    k.off(0.4, 2.9, 6, oak, 2.8 * s, 8, 0);
    k.bracket(2 * s, 4.7, 3, 's');
    k.deco(1.1, 4.2, 0.1, vermilion, s * 1.78, 3.6, 3.09, { breeze: [0.65, 0] });
    k.deco(0.72, 0.72, 0.14, gold, s * 1.78, 5.9, 3.15, { rz: Math.PI / 4 });
    for (const z of [-2, 2]) k.off(0.84, 1.4, 1.3, beam, 2.7 * s, 10.9, z);
  }
  if (breach) {
    k.bridge('z', 0, 8, -12, 18, 4.4, plank);
    for (let z = -4; z >= -20; z -= 2) {
      k.deco(4.48, 0.06, 0.13, beam, 0, 7.96, z);
      for (const s of both) k.deco(0.22, 1.46, 0.25, oak, s * 2.09, 7.66, z);
    }
    for (const s of both) {
      k.deco(0.16, 0.16, 18.3, iron, 2.08 * s, 9.21, -12, { rx: -0.17 });
      mantlet(k, s * 1.2, 8, -12 + s * 3.3, 1.8);
    }
  } else {
    k.off(5.2, 1.1, 0.44, oak, 0, 8, -2.75);
    k.deco(6.8, 0.27, 6.8, vermilion, 0, 11, 0);
  }
});

piece('Getting about', 'ground', 'Keep drawbridge', {}, k => {
  k.bridge('z', 0, 0, 0, 18, 9, plank);
  for (let i = -8; i <= 8; i++) {
    k.deco(8.72, 0.03, 0.04, beam, 0, -0.019, i);
    if (i % 2 === 0)
      for (const s of both) {
        k.deco(0.48, 1.82, 0.44, beam, s * 4.39, -0.68, i);
        k.deco(0.53, 0.17, 0.5, iron, s * 4.39, 1.02, i);
      }
  }
  for (const s of both) {
    k.deco(0.46, 0.7, 18, beam, 3.64 * s, -0.89, 0);
    k.deco(0.21, 0.21, 17.76, iron, s * 4.48, 4.7, -1, { rx: 0.42 });
    for (let i = 0; i < 22; i++)
      k.deco(i % 2 ? 0.24 : 0.44, i % 2 ? 0.42 : 0.18, 0.47, '#6c6470', s * 4.48, 8.18 - i * 0.33, -8.7 + i * 0.74, {
        rx: 0.42,
      });
    for (const z of [-6, 0, 6]) k.lantern(s * 4.39, 1.39, z);
    // Overhead shields against the parapet, open down the middle to see the gate.
    k.off(3.4, 0.25, 5.6, beam, 2.67 * s, 2.86, 4.6 * s);
    for (const dz of [-2.6, 2.6]) {
      k.off(0.24, 2.86, 0.25, oak, 4.2 * s, 0, 4.6 * s + dz);
      k.deco(3.48, 0.2, 0.32, plank, 2.67 * s, 2.69, 4.6 * s + dz);
    }
  }
  for (const [x, z] of [
    [-1.5, 6],
    [1.6, 1],
    [-1.3, -4],
  ])
    mantlet(k, x, 0, z, 3.8);
});

// Shoring between the pavilion and the lip of the gorge protects the crew climbing the tower.
piece('Walls and forts', 'ground', 'Siege palisade', {}, k => {
  k.off(0.56, 2.56, 15.5, oak, 0, 0, 0);
  for (let i = -7; i <= 7; i++) {
    k.deco(0.72, 2.7, 0.28, plank, 0, 0, i);
    k.deco(0.53, 0.56, 0.56, beam, 0, 2.49, i, { rx: Math.PI / 4 });
  }
  for (const y of [0.52, 2.1]) k.deco(0.76, 0.22, 15.5, beam, 0, y, 0);
});
