// Ways over the water from island to island: rope bridges high up, walks on posts low down, and a gangway of ribs.
import { type Kit } from '../../../../engine/kit.ts';
import { both, link } from '../../../../engine/pieces/parts.ts';
import { choice, data, num, yes } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { hash } from './sculpt.ts';

const PLANKS = ['#b98a55', '#a87a48', '#c49a66', '#9c7044'];
const POST = '#7a5232';
const ROPE = '#e0c78c';
const BONE = ['#f1ead6', '#e4dabf'];
const FLAGS = ['#e4573d', '#f2c14a', '#2f9fb8', '#f7f1e3', '#5fae4f'];

type P = readonly [x: number, y: number, z: number];
type Spot = { p: P; ry: number; pitch: number; length: number; side: readonly [x: number, z: number]; at: number };

/** Every so often along a line: where that is, and which way is along and to the side. */
function along(keys: readonly P[], gap: number, dip: number): Spot[] {
  const spots: Spot[] = [];
  let gone = 0;
  for (let i = 1; i < keys.length; i++) {
    const [a, b] = [keys[i - 1], keys[i]];
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.round(l / gap));
    const [ux, uz] = [(b[0] - a[0]) / l, (b[2] - a[2]) / l];
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) / n;
      const y = a[1] + (b[1] - a[1]) * u - dip * 4 * u * (1 - u);
      spots.push({
        p: [a[0] + ux * l * u, y, a[2] + uz * l * u],
        ry: Math.atan2(-uz, ux),
        pitch: Math.atan2(b[1] - a[1] - dip * 4 * (1 - 2 * u), l),
        length: l / n,
        side: [-uz, ux],
        at: gone + l * u,
      });
    }
    gone += l;
  }
  return spots;
}

/** What is stood on: squares set along it close enough to be one floor, not drawn. */
function floor(k: Kit, keys: readonly P[], w: number, dip: number) {
  const steep = keys.some((q, i) => i > 0 && Math.abs(q[1] - keys[i - 1][1]) > 0.01) || dip > 0;
  for (const s of along(keys, steep ? 0.7 : w * 0.42, dip)) {
    const turn = Math.abs(Math.sin(2 * s.ry));
    const size = w * (1 - 0.18 * turn);
    k.box(size, 0.24, size, PLANKS[0], s.p[0], s.p[1] - 0.24, s.p[2], { hide: true });
  }
}

/** A line of rope at a height over both edges, from post to post. */
function ropes(
  k: Kit,
  spots: readonly Spot[],
  w: number,
  high: number,
  sag: number,
  off: number,
  step = 4,
  flags = false,
) {
  for (const s of both) {
    const at = (i: number, y: number): P => {
      const q = spots[Math.min(spots.length - 1, i)];
      return [q.p[0] + q.side[0] * s * (w / 2 + off), q.p[1] + y, q.p[2] + q.side[1] * s * (w / 2 + off)];
    };
    for (let i = 0; i < spots.length - 1; i += step) {
      const [a, b] = [at(i, high), at(i + step, high)];
      const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2];
      link(k, a, m, 0.09, 0.09, ROPE);
      link(k, m, b, 0.09, 0.09, ROPE);
      if (step > 1) {
        link(k, at(i, -0.1), a, 0.06, 0.06, ROPE);
        if (i + step >= spots.length - 1) link(k, at(i + step, -0.1), b, 0.06, 0.06, ROPE);
      }
      if (flags && s > 0)
        k.deco(0.42, 0.5, 0.05, FLAGS[(i / step) % FLAGS.length], m[0], m[1] - 0.5, m[2], {
          ry: Math.atan2(a[2] - b[2], b[0] - a[0]),
          breeze: [0.5, 0.1],
        });
    }
  }
}

function planks(k: Kit, spots: readonly Spot[], w: number, gap: number) {
  for (const [i, s] of spots.entries()) {
    const more = 0.16 * (hash(i, 3, 41) - 0.5);
    const long = (s.length - gap) / Math.cos(s.pitch);
    // At a bend the inside corners overlap. Vary the thickness to keep their faces apart.
    k.deco(long, i % 2 ? 0.13 : 0.12, w + more, PLANKS[Math.floor(hash(i, 5, 41) * 4)], s.p[0], s.p[1] - 0.09, s.p[2], {
      ry: s.ry,
      rz: s.pitch,
    });
  }
}

/** Posts down to the bed in pairs, some of them standing up over the deck with a rope between. */
function stilts(k: Kit, keys: readonly P[], w: number, lit: boolean) {
  const spots = along(keys, 3.6, 0);
  const low = Math.min(...keys.map(q => q[1]));
  for (const [i, s] of spots.entries()) {
    for (const e of both) {
      const x = s.p[0] + s.side[0] * e * (w / 2 + 0.12);
      const z = s.p[2] + s.side[1] * e * (w / 2 + 0.12);
      // Where it goes up over a channel nothing stands in the way of a boat.
      const bed = s.p[1] - low > 1.1 ? s.p[1] - 0.7 : Math.min(k.surface(x, z, 'point'), s.p[1] - 0.6);
      const up = 1.05;
      k.off(0.3, s.p[1] + up - bed, 0.3, POST, x, bed, z);
      k.deco(0.4, 0.16, 0.4, BONE[0], x, s.p[1] + up, z);
    }
    // The crossbeam catches both posts, including the short ones clear of the boat channel.
    k.deco(0.25, 0.25, w + 0.5, POST, s.p[0], s.p[1] - 0.44, s.p[2], { ry: s.ry });
    if (lit && i % 5 === 2) {
      const [x, z] = [s.p[0] + s.side[0] * (w / 2 + 0.12), s.p[2] + s.side[1] * (w / 2 + 0.12)];
      k.deco(0.12, 1.5, 0.12, POST, x, s.p[1] + 1.1, z);
      k.deco(0.42, 0.52, 0.42, ['#ff9d6b', '#ffd977', '#ff7f7f'][i % 3], x, s.p[1] + 2.2, z, { glow: true });
      k.deco(0.5, 0.1, 0.5, POST, x, s.p[1] + 2.72, z);
      k.lamps.push({ x, y: s.p[1] + 2.4, z, i: 5, night: true });
    }
  }
  // Two stringers carry the planks between the posts, including over the boat channel.
  for (let i = 1; i < keys.length; i++) {
    const [a, b] = [keys[i - 1], keys[i]];
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const [x, z] = [(-(b[2] - a[2]) / l) * w * 0.42, ((b[0] - a[0]) / l) * w * 0.42];
    for (const e of both)
      link(k, [a[0] + x * e, a[1] - 0.2, a[2] + z * e], [b[0] + x * e, b[1] - 0.2, b[2] + z * e], 0.3, 0.42, POST);
  }
  ropes(k, spots, w, 0.9, 0.16, 0.12, 1);
}

/** Two posts and a beam to walk out under, at an end of a rope bridge. */
function gate(k: Kit, s: Spot, w: number, y: number, lit: boolean) {
  const ends = both.map(
    e => [s.p[0] + s.side[0] * e * (w / 2 + 0.35), s.p[2] + s.side[1] * e * (w / 2 + 0.35)] as const,
  );
  for (const [x, z] of ends) {
    const foot = Math.min(y - 0.3, k.surface(x, z, 'point'));
    k.off(0.45, y + 3 - foot, 0.45, POST, x, foot, z);
    k.deco(0.62, 0.3, 0.62, FLAGS[1], x, y + 3, z);
  }
  const [a, b] = ends;
  link(k, [a[0], y + 2.95, a[1]], [b[0], y + 2.95, b[1]], 0.3, 0.3, POST);
  k.deco(0.7, 0.8, 0.7, BONE[0], s.p[0], y + 2.95, s.p[2], { ry: s.ry });
  if (lit) {
    k.deco(0.34, 0.42, 0.34, '#ffd977', a[0], y + 2.1, a[1], { glow: true });
    k.lamps.push({ x: a[0], y: y + 2.2, z: a[1], i: 5, night: true });
  }
}

/** Ribs of something huge, up from under the deck and in over it. */
function ribs(k: Kit, keys: readonly P[], w: number) {
  // A continuous spine carries the deck. The vertebrae and the roots of each rib meet underneath it.
  for (let i = 1; i < keys.length; i++) {
    const [a, b] = [keys[i - 1], keys[i]];
    link(k, [a[0], a[1] - 0.45, a[2]], [b[0], b[1] - 0.45, b[2]], 0.9, 0.8, BONE[0]);
  }
  const spots = along(keys, 4.4, 0);
  for (const [i, s] of spots.entries()) {
    const swell = 0.75 + 0.45 * Math.sin(((i + 0.5) / spots.length) * Math.PI);
    const out = (w / 2 + 0.5) * (0.9 + 0.3 * swell);
    const line = [
      [0.18, -1.2],
      [1, -0.5],
      [1.22, 1.6],
      [1.05, 3.4 * swell + 0.4],
      [0.45, 4.7 * swell + 0.5],
    ];
    for (const e of both) {
      const at = ([q, y]: number[]): P => [
        s.p[0] + s.side[0] * e * q * out,
        s.p[1] + y,
        s.p[2] + s.side[1] * e * q * out,
      ];
      for (let j = 1; j < line.length; j++)
        link(k, at(line[j - 1]), at(line[j]), 0.62 - j * 0.07, 0.5 - j * 0.04, BONE[(i + j) % 2]);
      const [x, , z] = at([1.2, 0]);
      k.off(0.5, 2, 0.5, BONE[1], x, s.p[1] - 0.1, z);
    }
    k.deco(1.5, 1.1, 1.1, BONE[i % 2], s.p[0], s.p[1] - 1.7, s.p[2], { ry: s.ry });
  }
}

const isPoint = (v: unknown): v is P => Array.isArray(v) && v.length > 2;
/**
 * A way over from point to point, any way at all, each point [x, y, z] from the piece itself. `rope` hangs from its
 * ends and dips in the middle, `quay` stands on posts, and `ribs` goes through the bones of a whale.
 */
piece(
  'Getting about',
  'ground',
  'Island walk',
  {
    keys: data(),
    look: choice('rope', 'rope', 'quay', 'ribs'),
    w: num(2.4, 1.6, 5),
    dip: num(0.8, 0, 3, 0.1),
    lit: yes(true),
  },
  (k, { keys, look, w, dip, lit }) => {
    const given = (keys as readonly unknown[]).filter(isPoint);
    const line: P[] =
      given.length < 2
        ? [
            [0, 0, 0],
            [18, 0, 0],
          ]
        : given;
    const sag = look === 'rope' ? dip : 0;
    floor(k, line, w, sag);
    const spots = along(line, look === 'rope' ? 0.62 : 0.9, sag);
    planks(k, spots, w, look === 'rope' ? 0.1 : 0.05);
    if (look === 'quay') return stilts(k, line, w, lit);
    if (look === 'ribs') {
      ropes(k, spots, w, 1, 0.12, -0.05);
      return ribs(k, line, w);
    }
    ropes(k, spots, w, 1.05, 0.12, -0.05, 4, true);
    // Two thick ropes under it carry the whole thing.
    for (let i = 0; i < spots.length - 1; i += 6) {
      for (const e of both) {
        const at = (s: Spot): P => [s.p[0] + s.side[0] * e * w * 0.36, s.p[1] - 0.1, s.p[2] + s.side[1] * e * w * 0.36];
        link(k, at(spots[i]), at(spots[Math.min(i + 6, spots.length - 1)]), 0.16, 0.16, POST);
      }
    }
    gate(k, spots[0], w, line[0][1], lit);
    gate(k, spots[spots.length - 1], w, line[line.length - 1][1], lit);
  },
);
