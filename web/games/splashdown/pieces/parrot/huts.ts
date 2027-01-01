// Everybody's house on Parrot Keys: a thatched hut on whatever it can be stood on.
import { type Kit } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { choice, colour, num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { hash } from './sculpt.ts';

export const WOOD = ['#a06c3e', '#8f5f36', '#b27c4a'];
export const THATCH = ['#d9b863', '#c9a24e', '#e2c676', '#bd9545'];
const CLOTH = ['#e4573d', '#2f9fb8', '#f2c14a', '#8b5fbf', '#5fae4f'];

/** A roof of thatch in shaggy tiers, its eaves at a height. */
export function thatch(k: Kit, x: number, y: number, z: number, w: number, d: number, tiers = 4) {
  for (let i = 0; i < tiers; i++) {
    const t = 1 - i / tiers;
    const [a, b] = [w * t + 0.5, d * t + 0.5];
    k.off(a, 0.62, b, THATCH[i % 2], x, y + i * 0.52, z);
    // Straw hangs off the edge of each.
    for (const s of both) {
      k.deco(a + 0.1, 0.34, 0.16, THATCH[2 + (i % 2)], x, y + i * 0.52 - 0.2, z + (s * b) / 2, { breeze: [0.15, 0] });
      k.deco(0.16, 0.34, b + 0.1, THATCH[2 + (i % 2)], x + (s * a) / 2, y + i * 0.52 - 0.2, z, { breeze: [0.15, 0] });
    }
  }
  k.deco(0.5, 0.7, 0.5, WOOD[1], x, y + tiers * 0.52, z);
}

type Side = 'n' | 'e' | 's' | 'w';
type Hut = {
  w: number;
  d: number;
  walls?: Partial<Record<Side, 'full' | 'low' | 'door' | 'none'>>;
  c?: string;
  tall?: number;
};
/** Posts, walls of cane with ways through them, and the roof. Its floor is there already. */
export function hut(k: Kit, x: number, y: number, z: number, { w, d, walls = {}, c = WOOD[0], tall = 2.7 }: Hut) {
  for (const i of both) for (const j of both) k.off(0.36, tall, 0.36, WOOD[1], x + (i * w) / 2, y, z + (j * d) / 2);
  const wall = (side: Side, kind: 'full' | 'low' | 'door' | 'none') => {
    const ns = side === 'n' || side === 's';
    const long = (ns ? w : d) - 0.36;
    const out = ((ns ? d : w) / 2) * (side === 'n' || side === 'w' ? -1 : 1);
    const put = (l: number, h: number, at: number, up: number) => {
      if (l < 0.3) return;
      if (ns) k.off(l, h, 0.2, c, x + at, y + up, z + out);
      else k.off(0.2, h, l, c, x + out, y + up, z + at);
    };
    if (kind === 'none') return;
    if (kind === 'low') put(long, 0.95, 0, 0);
    else if (kind === 'full') {
      // A window with a sill to shoot over, propped open.
      const side1 = (long - 1.6) / 2;
      put(1.6, 1, 0, 0);
      for (const s of both) put(side1, tall, s * (0.8 + side1 / 2), 0);
      put(1.6, 0.5, 0, tall - 0.5);
    } else {
      const side1 = (long - 1.7) / 2;
      for (const s of both) put(side1, tall, s * (0.85 + side1 / 2), 0);
      put(1.7, 0.4, 0, tall - 0.4);
    }
  };
  for (const s of ['n', 'e', 's', 'w'] as const) wall(s, walls[s] ?? 'none');
  thatch(k, x, y + tall, z, w + 1.4, d + 1.4);
}

function goods(k: Kit, look: string, w: number, d: number, c: string) {
  if (look === 'bar' || look === 'shop') {
    k.off(w * 0.56, 1.05, 0.7, WOOD[2], 0, 0.5, d / 2 - 1);
    k.deco(w * 0.6, 0.1, 0.9, c, 0, 1.55, d / 2 - 1);
    for (let i = 0; i < 7; i++) {
      const x = (i / 6 - 0.5) * w * 0.48;
      const tall = 0.25 + 0.25 * hash(i, 2, 51);
      if (look === 'bar') k.deco(0.2, tall, 0.2, CLOTH[i % 5], x, 1.65, d / 2 - 1);
      else k.deco(0.42, 0.34, 0.42, ['#f2a23a', '#e4573d', '#8cc24a', '#f2d24a'][i % 4], x, 1.65, d / 2 - 1, { ry: i });
    }
    k.off(w * 0.7, 1.9, 0.5, WOOD[1], 0, 0.5, -d / 2 + 0.6);
    for (let i = 0; i < 8; i++)
      k.deco(0.3, 0.4, 0.2, CLOTH[(i * 3) % 5], ((i % 4) / 3 - 0.5) * w * 0.55, i < 4 ? 1.1 : 1.8, -d / 2 + 0.92);
    return;
  }
  // Somebody lives here: a bed, a chest of drawers and a rug.
  k.deco(w * 0.5, 0.04, d * 0.4, c, 0.3, 0.5, 0.3);
  k.off(1.1, 0.55, 2, '#f7f1e3', -w / 2 + 0.95, 0.5, -d / 2 + 1.4);
  k.deco(1.14, 0.16, 1.3, c, -w / 2 + 0.95, 1.05, -d / 2 + 1.75);
  k.off(1.2, 0.9, 0.55, WOOD[2], w / 2 - 1, 0.5, -d / 2 + 0.6);
  k.deco(0.3, 0.45, 0.3, '#2f9fb8', w / 2 - 1.2, 1.4, -d / 2 + 0.6);
  k.deco(0.5, 0.4, 0.5, '#e87fa8', w / 2 - 1.2, 1.8, -d / 2 + 0.6, { ry: 0.7 });
}

/** A hut on a low floor, open or shut up, with its front to the south. */
piece(
  'Buildings',
  'ground',
  'Thatch hut',
  {
    w: num(7, 5, 12, 1),
    d: num(6, 5, 10, 1),
    look: choice('home', 'home', 'bar', 'shop', 'open'),
    c: colour('#2f9fb8'),
  },
  (k, { w, d, look, c }) => {
    k.box(w + 0.8, 0.5, d + 0.8, WOOD[2], 0, 0, 0);
    for (let i = 0; i < 4; i++) k.deco(w + 0.82, 0.03, 0.08, WOOD[1], 0, 0.5, ((i + 0.5) / 4 - 0.5) * d);
    const closed = look === 'home';
    hut(k, 0, 0.5, 0, {
      w,
      d,
      walls: closed
        ? { n: 'full', e: 'door', s: 'door', w: 'full' }
        : look === 'open'
          ? { e: 'low', w: 'low' }
          : { n: 'low', e: 'none', w: 'none' },
    });
    if (look !== 'open') goods(k, look, w, d, c);
    k.lamp(0, 3, 0, 5);
    if (look === 'bar' || look === 'shop') {
      // An awning in two colors out over whoever is waiting.
      for (let i = 0; i < 6; i++)
        k.deco(w / 6, 0.08, 1.8, i % 2 ? c : '#f7f1e3', ((i + 0.5) / 6 - 0.5) * w, 2.9, d / 2 + 1.1, { rx: 0.3 });
    }
  },
);

/** A post with a face, and fire on its head. */
piece('Lights', 'ground', 'Tiki torch', { h: num(2.2, 1.4, 4) }, (k, { h }) => {
  k.off(0.5, h, 0.5, WOOD[1], 0, 0, 0);
  k.deco(0.62, 0.9, 0.62, WOOD[0], 0, h * 0.45, 0);
  for (const s of both) {
    k.deco(0.16, 0.14, 0.06, '#f7f1e3', s * 0.15, h * 0.45 + 0.6, 0.33);
    k.deco(0.16, 0.14, 0.06, '#f7f1e3', s * 0.15, h * 0.45 + 0.6, -0.33);
  }
  for (const s of both) k.deco(0.44, 0.16, 0.06, '#f7f1e3', 0, h * 0.45 + 0.2, s * 0.33);
  k.deco(0.8, 0.22, 0.8, THATCH[1], 0, h, 0);
  k.deco(0.42, 0.5, 0.42, '#ffb14a', 0, h + 0.22, 0, { glow: true, ry: 0.6, breeze: [0, 0.4] });
  k.deco(0.24, 0.4, 0.24, '#fff0b8', 0, h + 0.5, 0, { glow: true, ry: 0.2, breeze: [0, 0.6] });
  k.lamps.push({ x: 0, y: h + 0.9, z: 0, i: 6, night: true });
});

/** A carved head taller than a man, looking south: something to hide behind. */
piece('Landmarks', 'ground', 'Tiki head', { h: num(5, 3, 9, 0.5), c: colour('#8f6a48') }, (k, { h, c }) => {
  const u = h / 5;
  k.box(2.9 * u, 0.4, 2.7 * u, '#b8aa88', 0, 0, 0);
  k.off(2.2 * u, 4.2 * u, 2 * u, c, 0, 0.3, 0);
  k.off(2.6 * u, 0.7 * u, 2.4 * u, WOOD[1], 0, 3 * u, 0);
  k.off(1.8 * u, 0.7 * u, 1.6 * u, WOOD[0], 0, 4.3 * u, 0);
  for (const s of both) {
    k.deco(0.66 * u, 0.62 * u, 0.2, '#f7f1e3', s * 0.55 * u, 2.3 * u, 1.02 * u);
    k.deco(0.3 * u, 0.3 * u, 0.3, '#33281f', s * 0.5 * u, 2.4 * u, 1.05 * u);
    k.deco(0.35 * u, 1.3 * u, 0.7 * u, WOOD[0], s * 1.25 * u, 1.9 * u, 0);
  }
  k.deco(0.5 * u, 1.1 * u, 0.6 * u, WOOD[0], 0, 1.6 * u, 1.05 * u);
  k.deco(1.7 * u, 0.7 * u, 0.24, '#33281f', 0, 0.75 * u, 1 * u);
  for (let i = 0; i < 5; i++) k.deco(0.24 * u, 0.26 * u, 0.3, '#f7f1e3', (i - 2) * 0.33 * u, 1.17 * u, 1.02 * u);
  for (let i = 0; i < 5; i++) {
    const a = (i / 4 - 0.5) * 1.6;
    k.deco(
      0.42 * u,
      1.3 * u,
      i % 2 ? 0.2 : 0.24,
      ['#e4573d', '#f2c14a', '#2f9fb8'][i % 3],
      Math.sin(a) * 1.1 * u,
      (4.53 + 0.3 * Math.cos(a)) * u,
      0,
      { rz: -a, breeze: [0, 0.2] },
    );
  }
});
