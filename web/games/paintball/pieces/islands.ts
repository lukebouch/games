// What only Paintball's maps have, besides what engine/pieces/islands.ts has for any.
import { ivory, oak, timber } from '../../../engine/pieces/islands.ts';
import { dabs, num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

/** Overlapping sandbanks. Distance inland sets both the colour and the slope into the water.
 * Each dab gives the centre, radius and height of an island above the beach. */
piece(
  'Terrain and water',
  'ground',
  'Lagoon',
  { w: num(60, 16, 200, 2), d: num(40, 16, 200, 2), islands: dabs([-16, 0, 11, 0], [15, 4, 10, 1]) },
  (k, v) => {
    const islands = v.islands;
    const nIsl = islands.length;
    for (let z = -v.d / 2; z < v.d / 2; z++) {
      let start: number | null = null;
      const zc = z + 0.5;
      const cz = Math.cos(z * 0.6);
      for (let x = -v.w / 2; x < v.w / 2; x++) {
        let inland = -Infinity;
        let rise = 0;
        const xc = x + 0.5;
        for (let i = 0; i < nIsl; i++) {
          const isl = islands[i];
          const dx = xc - isl[0];
          const dz = zc - isl[1];
          const edge = isl[2] - Math.sqrt(dx * dx + dz * dz);
          if (edge > inland) inland = edge;
          const r = (edge - 3) * 0.4;
          const clamped = r < isl[3] ? r : isl[3];
          if (clamped > rise) rise = clamped;
        }
        const y = Math.max(-1.3, Math.min(0, inland * 0.4)) + Math.round(rise * 2) * 0.5;
        const sand = inland < 0 ? '#deb981' : inland < 4 + Math.sin(x * 0.7) + cz ? '#ffe19d' : undefined;
        k.dig(x, z, x + 1, z + 1, y, sand);
        if (y < -0.6 && start === null) start = x;
        if (y >= -0.6 && start !== null) {
          k.water(start, z, x, z + 1, -0.6);
          start = null;
        }
      }
      if (start !== null) k.water(start, z, v.w / 2, z + 1, -0.6);
    }
  },
);

/** A supported bridge with gaps between its pilings for people wading underneath. */
piece(
  'Getting about',
  'ground',
  'Gangway',
  { l: num(23, 8, 30), w: num(4, 3, 5) },
  (k, { l, w }) => {
    k.bridge('x', 0, 0, 0, l, w, '#c58248');
    for (let x = 0.5; x < l; x++) k.deco(0.04, 0.02, w, oak, x - l / 2, -0.01, 0);
    const spans = Math.ceil(l / 6);
    for (let i = 0; i < spans; i++) {
      for (const s of [-1, 1]) {
        const x = l * ((i + 0.5) / spans - 0.5);
        const z = s * (w / 2 + 0.1);
        k.off(0.36, 4.8, 0.36, timber, x, -3.8, z);
        k.deco(0.41, 0.18, 0.41, ivory, x, 0.65, z);
        if (i % 2 === 0) k.lantern(x, 1.2, z);
      }
    }
  },
  3.8,
);

/** Low sprays of leaves and flowers, kept below the line of sight. */
piece('Nature and rock', 'ground', 'Beach flowers', {}, k => {
  for (const [x, z, h] of [
    [0, 0, 0.63],
    [0.64, 0.26, 0.4],
    [-0.58, 0.34, 0.5],
  ]) {
    for (const s of [-1, 1]) {
      k.deco(0.26, h, 0.29, '#289451', x + s * 0.21, 0, z, { rz: -s * 0.7, breeze: 0.3 });
      k.deco(0.32, h, 0.24, '#51af38', x, 0, z + s * 0.2, { rx: s * 0.8, breeze: 0.3 });
    }
    k.deco(0.16, h, 0.16, '#257749', x, 0, z);
    k.deco(0.36, 0.18, 0.36, x ? '#ff9328' : '#ff4c36', x, h - 0.1, z);
    k.deco(0.16, 0.12, 0.16, '#ffe459', x, h + 0.08, z);
  }
});
