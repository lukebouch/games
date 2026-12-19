// Adventure Island. Walkable architecture and scenery at street level.
import { door, win, RISE, RUN, STAIR_L, STAIR_W, type Kit } from '../kit.ts';
import { letters } from './parts.ts';
import { choice, colour, num, piece } from './piece.ts';

const cream = '#fff2ce', navy = '#263859', cherry = '#e42b47', gold = '#ffbd22', teal = '#109eaa';
const glow = { glow: true }, both = [-1, 1], candy = [cherry, gold, '#38d4c3', '#ff72aa', '#7663e6'];

function marquee(k: Kit, text: string, y: number, z: number, size: number, c: string, depth = 0.5) {
  const width = (4 * text.length + 2) * size;
  k.deco(width + 0.4, 8 * size, depth - 0.05, c, 0, y - 1.5 * size, z);
  k.deco(width, 7 * size, depth, navy, 0, y - size, z);
  for (const s of both) {
    for (let i = 0; i < text.length; i++) {
      const rows = letters[text[i]];
      for (let j = 0; j < 5; j++) for (let a = 0; a < 3; a++) if (+rows[j] & (4 >> a)) {
        k.deco(size, size, 0.1, cream, s * ((i - (text.length - 1) / 2) * 4 + a - 1) * size, y + (4 - j) * size, z + s * (depth / 2 + 0.03), glow);
      }
    }
    for (let i = 0; i <= text.length * 2; i++) k.deco(size * 0.52, size * 0.52, depth + 0.09, gold, (i - text.length) * 2 * size, y + (s > 0 ? 5.76 : -1.28) * size, z, glow);
  }
}

/** The gate mascot wears the same propeller cap as the little duck hidden in
 * the park. Both sides greet you, including on the walk back to the plaza. */
function welcome(k: Kit, r: number, c: string) {
  const yellow = '#ffcd3b', bill = '#ff7922', blue = '#2075c6', sea = '#1bb898';
  for (const s of both) {
    const x = s * r;
    // The tops of the candy-striped pillars turn into little tent roofs.
    k.deco(2.65, .28, 2.65, cream, x, 8.38, 0);
    for (let i = 0; i < 4; i++) {
      const width = 2.38 - .5 * i, y = 8.66 + .389 * i;
      k.deco(width, .39, width, c, x, y, 0);
      k.deco(width + .05, .384, width * .29, cream, x, y + .003, 0);
      k.deco(width * .29, .384, width + .05, cream, x, y + .003, 0);
    }
    k.deco(.59, .28, .59, gold, x, 10.214, 0);
    k.deco(.14, 2.41, .14, navy, x, 10.38, 0);
    k.deco(.36, .37, .36, gold, x, 12.74, 0, glow);
    k.deco(1.72, 1.2, .1, c, x + s * .88, 11.32, 0, { breeze: .43 });
    for (const a of both) k.deco(.88, .38, .105, c, x + s * 2.15, a > 0 ? 12.14 : 11.32, 0, { breeze: .75 });
    // A pair of gilded wings climbing in steps behind the mascot.
    for (let i = 0; i < 3; i++) {
      const length = 5.3 - i * .89, centre = s * (1.3 + length / 2);
      k.deco(length, .365, .68, gold, centre, 7.68 + .352 * i, 0);
      k.deco(length - .15, .14, .72, cream, centre, 7.816 + .352 * i, 0);
    }
  }
  k.deco(3.74, .61, 2.47, c, 0, 7.64, 0);
  for (const s of both) {
    // The wing tips curl over the top edge, well above the lettering.
    k.deco(1.27, .66, 2.15, yellow, s * 2.085, 7.73, 0);
    for (const j of [-1, 0, 1]) k.deco(.328, j ? .44 : .54, 2.26, '#ffe16c', s * 2.09 + j * .386, j ? 7.54 : 7.44, 0);
  }
  // The head looks from side to side under a free-spinning propeller.
  k.moving({ kind: 'rock', x: 0, y: 8.25, z: 0, yaw: 0, axis: 'up', swing: .17, rate: .72, lit: true }, () => {
    k.deco(3.49, 2.33, 2.32, yellow, 0, 8.25, 0);
    k.deco(1.99, .22, 3.65, '#de512b', 0, 8.41, 0);
    k.deco(2.25, .438, 3.92, bill, 0, 8.62, 0);
    for (const s of both) {
      k.deco(.491, .616, 2.479, navy, s * .91, 9.344, 0);
      k.deco(.17, .16, 2.511, cream, s * .91 - .09, 9.68, 0);
      k.deco(.425, .23, 2.39, '#ff834f', s * 1.387, 9.118, 0);
    }
    k.deco(3.89, .332, 3.187, blue, 0, 10.58, 0);
    for (const s of both) k.deco(1.643, .797, 2.128, s < 0 ? c : sea, .8215 * s, 10.912, 0);
    k.deco(2.271, .41, 1.87, gold, 0, 11.709, 0);
  });
  k.deco(.33, .61, .33, navy, 0, 12.119, 0);
  k.moving({ kind: 'carousel', x: 0, y: 12.69, z: 0, yaw: 0, bob: 0, lit: true }, () => {
    k.deco(.64, .57, .64, c, 0, 12.414, 0);
    for (const s of both) {
      k.deco(2.146, .28, .796, s < 0 ? blue : bill, s * 1.364, 12.554, 0, { rx: .24 * s });
      k.deco(.38, .29, .808, cream, s * 2.555, 12.55, 0, { rx: .24 * s });
    }
  });
}

piece('Landmarks', 'ground', 'Park arch', { sign: choice('ISLAND', 'ISLAND', 'CANYON', 'CARNIVAL', 'SPLASH', 'HOLLOW', 'ADVENTURE ISLAND'), c: colour(teal) }, (k, { sign, c }) => {
  const size = sign.length > 10 ? 0.33 : 0.4, r = size * 2 * sign.length;
  for (const s of both) {
    k.off(1.35, 7.8, 1.35, c, s * r, 0, 0);
    for (let j = 0; j < 5; j++) k.deco(1.55, 0.38, 1.55, cream, s * r, j * 1.1, 0);
    k.deco(1.8, 0.68, 1.8, gold, s * r, 7.8, 0);
    if (sign !== 'ADVENTURE ISLAND') {
      k.deco(0.14, 3, 0.14, navy, s * r, 8.4, 0);
      k.deco(2.45, 1.3, 0.1, c, s * (r + 1.25), 10, 0, { breeze: 0.57 });
    }
    k.bracket(s * r, 3.6, 0.675, 's');
  }
  k.deco(r * 2, 0.48, 1, gold, 0, 4.7, 0);
  // Both faces of the sign stand proud of the pillars, including the end letters.
  marquee(k, sign, 5.55, 0, size, c, 1.5);
  if (sign === 'ADVENTURE ISLAND') welcome(k, r, c);
});

piece('Buildings', 'ground', 'Prize booth', { sign: choice('WIN', 'WIN', 'POP', 'ICE', 'GIFTS', 'CAFE', 'PLAY'), c: colour(cherry) }, (k, { sign, c }) => {
  k.off(8, 3.6, 1.2, c, 0, 0, -1.55);
  k.off(8, 1.15, 3.5, c, 0, 0, 0.65);
  k.deco(8.4, 0.19, 3.7, cream, 0, 1.1, 0.65);
  for (const s of both) {
    k.off(0.38, 2.6, 3.6, navy, 3.8 * s, 1.15, 0.78);
    k.hang(s * 3.1, 3.55, 2.23);
  }
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.97, stripe = i % 2 ? cream : c;
    k.deco(0.97, 0.44, 5.8, stripe, x, 3.55, 0.27);
    k.deco(0.97, 0.43, 0.32, stripe, x, 3.13, 3);
    k.deco(0.75, 0.2, 0.32, stripe, x, 2.93, 3);
    k.deco(0.65, 0.78, 0.09, stripe, x, 0.14, 2.43);
  }
  marquee(k, sign, 4.28, 0.3, 0.28, c);
  k.deco(7.4, 0.15, 1.2, gold, 0, 2.28, -0.42);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.95, coat = candy[(i + 3) % candy.length];
    if (sign === 'WIN' || sign === 'PLAY' || sign === 'GIFTS') {
      k.deco(0.7, 0.68, 0.6, coat, x, 2.43, -0.4);
      for (const s of both) {
        k.deco(0.21, 0.2, 0.25, coat, x + 0.24 * s, 3.11, -0.4);
        k.deco(0.1, 0.12, 0.06, navy, x + 0.17 * s, 2.79, -0.08);
      }
      k.deco(0.27, 0.19, 0.1, cream, x, 2.56, -0.07);
    } else {
      k.deco(0.44, 0.49, 0.44, cream, x, 1.29, 1.77);
      k.deco(0.6, 0.26, 0.6, coat, x, 1.78, 1.77);
      k.deco(0.33, 0.58, 0.34, coat, x, 2.43, -0.4);
    }
  }
});

// A tiled compass pavement, with radial paths leading out to the midway.
piece('Terrain and water', 'ground', 'Promenade', {}, k => {
  for (let z = -94; z < 94; z++) for (let x = -108; x < 108; x++) {
    const a = Math.abs(x + 0.5), b = Math.abs(z + 0.5), r = Math.hypot(a, b);
    const lane = Math.min(a, b, Math.abs(a - b) * 0.71, Math.abs(a - 75), Math.abs(b - 69));
    const tile = ((x >> 1) + (z >> 1)) & 1;
    let c = '';
    if (a > 93 || b > 79) c = '#f8db97';
    else if (a > 15 && b > 16 && a < 73 && b < 75) {
      if (z > 0 && x < 0) c = tile ? '#638c69' : '#688e68';
      if (z < 0 && x < 0) c = tile ? '#e8ad6c' : '#eab474';
      if (z < 0 && x > 0) c = tile ? '#efb68b' : '#f6c799';
    }
    if (lane < 5 || r < 25) c = lane > 4 && r > 25 ? '#c57c58' : tile ? '#f7dca5' : '#ffe4ae';
    if (r < 24 && (Math.floor(r) === 22 || Math.floor(r) === 17)) c = teal;
    if (r < 16) c = r > 15 ? gold : Math.min(a, b) + 0.27 * Math.max(a, b) < 4 || Math.abs(a - b) + r * 0.3 < 4 ? '#ea7660' : cream;
    if (c) k.tint(x, z, x + 1, z + 1, c);
  }
});

piece('Terrain and water', 'ground', 'Lazy river', {}, k => {
  // Joined wading pools inside an undulating loop. One water strip per run, even at the bends.
  for (let z = -31; z < 33; z++) {
    let start: number | undefined;
    for (let x = -40; x <= 40; x++) {
      const a = x + 0.5, b = z + 0.5, angle = Math.atan2(b, a);
      const bank = Math.abs(Math.hypot(a * 0.8, b) - 24 - 2 * Math.sin(4 * angle)) - 3.4;
      const pool = Math.min(Math.hypot(a, b + 3) - 10, Math.hypot(a - 8, b - 5) - 8);
      const edge = Math.min(bank, pool);
      if (edge < 2) k.tint(x, z, x + 1, z + 1, edge > 0.75 ? '#61c9cd' : cream);
      const depth = Math.min(1.25, Math.max(0, -edge * 0.44));
      if (depth) k.dig(x, z, x + 1, z + 1, -depth, '#68c7d4');
      if (depth > 0.44 && start === undefined) start = x;
      if (depth <= 0.44 && start !== undefined) {
        k.water(start, z, x, z + 1, -0.44, pool < bank ? undefined : [-Math.sin(angle), Math.cos(angle), 0]);
        start = undefined;
      }
    }
  }
});

piece('Landmarks', 'ground', 'Plaza fountain', {}, k => {
  for (const [w, d] of [[12, 6], [10, 10], [6, 12]]) {
    k.box(w, 0.68, d, cream, 0, 0, 0);
    k.deco(w + 0.1, 0.16, d + 0.1, teal, 0, 0.39, 0);
    k.deco(w - 0.62, 0.08, d - 0.62, '#47dfff', 0, 0.67, 0, glow);
  }
  k.off(2, 6.25, 2, cream, 0, 0, 0);
  for (let i = 0; i < 2; i++) {
    const y = 3.2 + i * 2.75, r = 3.7 - 1.6 * i;
    for (let j = 0; j < 12; j++) {
      const ry = j * Math.PI / 6, x = Math.sin(ry), z = Math.cos(ry);
      // Six slabs span the whole bowl. Nest their faces so overlapping spans never fight for depth.
      if (j < 6) {
        const lip = 0.008 * j, pool = r - 0.12;
        k.deco(r * 0.54, 0.37 + 2 * lip, r * 2, cream, 0, y - 0.34 - lip, 0, { ry });
        k.deco(pool * 0.54, 0.12 + 2 * lip, pool * 2, '#47dfff', 0, y + 0.01 - lip, 0, { ry, glow: true });
      }
      const joint = j % 2 ? 0.01 : 0;
      k.deco(r * 0.53, 0.27 + 2 * joint, 0.32, gold, x * r, y - joint, z * r, { ry, glow: true });
      k.deco(0.38, 2.75, 0.38, '#46dbee', x * (r - 0.34), y - 2.7, z * (r - 0.34), { ry, glow: j % 2 === 0 });
    }
  }
  k.deco(1.25, 1.25, 1.25, gold, 0, 6.1, 0, { rz: Math.PI / 4, glow: true, emit: 'spray' });
  for (const s of both) k.lamps.push({ x: s * 2.4, y: 1.6, z: 0, i: 9, night: true });
});

piece('Cover and props', 'ground', 'Midway planter', { c: colour(cherry), w: num(5, 3, 10), h: num(1.25, 0.8, 2.5) }, (k, { c, w, h }) => {
  k.off(w, 0.64, 1.86, '#c67052', 0, 0, 0);
  k.deco(w + 0.18, 0.19, 2, cream, 0, 0.5, 0);
  k.off(w - 0.32, h - 0.64, 1.52, '#36965a', 0, 0.64, 0);
  for (let i = 0; i < w - 0.5; i++) {
    const x = i + 0.5 - w / 2;
    k.deco(0.84, 0.25, 1.3, '#65bc45', x, h - 0.12, 0);
    k.deco(0.5, 0.32, 0.5, i % 3 ? c : gold, x, h + 0.1, i % 2 ? 0.35 : -0.35);
  }
});

piece('Getting about', 'ground', 'Garden terrace', { c: colour(teal) }, (k, { c }) => {
  const end = 7.8;
  k.box(8, 0.46, 18, cream, 0, 3.54, 0);
  for (const s of both) {
    k.stairs(0, 0, s * 14.25, 4, 8, s > 0 ? 'n' : 's', '#dc9861', 0.5, 0.7);
    k.rail('z', s * 3.9, 4, 0, 18, [], 0.85, c, 0.26);
    for (const t of both) {
      // Frame the promenade with pairs of piers. Keep the route from the arch to the flag open.
      for (const z of [3.6, 7.9]) {
        k.off(1.1, 3.54, 1.1, c, 3.25 * s, 0, z * t);
        k.off(1.4, 1, 1.4, cream, 3.25 * s, 0, z * t);
      }
      k.post(3.2 * s, end * t, t > 0 ? 's' : 'n', 4);
    }
    k.hang(0, 3.54, 4 * s);
  }
  const n = 11, step = 2 * end / n, h = (i: number) => 5.6 + 1.05 * (2 * i / n - 1) ** 2;
  for (let i = 0; i < n; i++) {
    const z = (i + 0.5) * step - end, dy = h(i + 1) - h(i), y = h(i) + dy / 2;
    const rx = -Math.atan2(dy, step);
    k.deco(0.08, 0.08, Math.hypot(step, dy) + 0.04, navy, 3.2, y - 0.04, z, { rx });
    // Centre the flag's top edge on the cord and limit sway so gusts can't pull it free.
    const half = 0.315;
    k.deco(0.09, 2 * half, 0.8, candy[i % candy.length], 3.2, y - half * (1 + Math.cos(rx)), z - half * Math.sin(rx), { rx, breeze: 0.2 });
  }
});

piece('Landmarks', 'ground', 'Haunted mansion', {}, k => {
  const slate = '#362954', plum = '#674581', lilac = '#af8dca', light = '#9eff93';
  const facade = [win(-6), win(-3), door(0, 2.6), win(3), win(6)];
  const h = k.house(0, 0, 18, 12, { fl: 3, c: plum, rc: slate, floor: '#624462', n: facade, s: facade, e: [], w: [], inner: false });
  // The towers close both side walls. Mark the alternating stairs in the dark.
  for (let i = 0; i < 2; i++) {
    const x = (i ? 1 : -1) * (9 - 0.4 - STAIR_W / 2);
    for (let j = 0; j < 5; j++) k.deco(STAIR_W - 0.2, 0.055, 0.05, light, x, 3 * i + RISE * (j + 1) - 0.08, STAIR_L / 2 - RUN * j, glow);
    k.lamp(x, 3 * i + 2.6, 2.5, 5);
  }
  for (let i = 0; i < 3; i++) {
    k.lamp(0, i * 3 + (i === 2 ? 2.8 : 2.6), 0, 8);
    for (const s of both) {
      k.deco(18.7, 0.29, 0.5, lilac, 0, i * 3 + 2.7, 6 * s);
      for (const x of [-6, -3, 3, 6]) {
        k.deco(1.88, 0.18, 0.5, slate, x, 1 + i * 3, 6 * s);
        k.deco(0.09, 1.14, 0.1, light, x, 1.1 + i * 3, 6 * s, glow);
      }
    }
  }
  for (let i = 0; i < 6; i++) k.off(18.5 - i * 2.8, 1, 10.5 - i * 1.6, slate, 0, h + 1 + i, 0);
  for (const s of both) {
    const x = s * 12, top = s > 0 ? 17 : 13;
    k.off(6, top, 9, plum, x, 0, 0);
    for (let j = 0; j < top - 1; j += 4) {
      k.deco(6.4, 0.35, 9.4, lilac, x, j, 0);
      for (const t of both) {
        for (const v of both) {
          k.deco(1.42, 2.3, 0.15, slate, x + v * 1.4, j + 1, t * 4.5);
          k.deco(0.87, 1.7, 0.18, light, x + v * 1.4, j + 1.2, t * 4.55, glow);
          k.deco(1, 0.15, 0.2, slate, x + v * 1.4, j + 2.3, t * 4.63);
        }
        k.deco(0.2, 1.7, 1.5, light, x + s * 3, j + 1.2, t * 2, glow);
      }
    }
    for (let j = 0; j < 9; j++) k.off(8.5 - j * 0.92, 1.22, 10 - j * 1.08, j % 3 ? slate : '#503069', x, top + j * 1.22, 0);
    k.deco(0.16, 3, 0.16, navy, x, top + 9 * 1.22, 0);
    k.deco(0.8, 0.8, 0.8, gold, x, top + 13.6, 0, glow);
    // A luminous ghost in the gable.
    k.deco(6, 6.8, 1.3, slate, 0, 9, 6 * s);
    k.deco(3.8, 3.6, 0.2, light, 0, 10.5, 6.7 * s, glow);
    k.deco(2.7, 0.6, 0.2, light, 0, 14.1, 6.7 * s, glow);
    for (const a of [-1, 0, 1]) k.deco(0.8, 0.6, 0.2, light, a * 1.5, 9.9, 6.7 * s, glow);
    for (const a of both) k.deco(0.56, 1, 0.2, slate, a * 0.8, 12.35, 6.85 * s);
    for (let j = 0; j < 5; j++) k.deco(7.5 - j * 1.5, 0.8, 3.5, plum, 0, 15.8 + j * 0.8, 5.5 * s);
  }
});

/** Haunted, with a face that glows, or bleached by a desert sun and nearly bare. Either way lanterns hang in it. */
piece('Nature and rock', 'ground', 'Twisted tree', { h: num(8, 6, 12), look: choice('haunted', 'haunted', 'bleached') }, (k, { h, look }) => {
  const dry = look === 'bleached', trunk = dry ? '#d9c2a0' : '#4c354b';
  k.off(1.35, 3.3, 1.35, trunk, 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4, x = Math.sin(a), z = Math.cos(a), y = h * (0.5 + i * 0.08);
    k.deco(0.78, y - 1.6, 0.78, trunk, x, 2.5, z, { rz: -0.48, ry: a - Math.PI / 2 });
    k.deco(0.65, 0.63, 2.7, trunk, x * 2.8, y, z * 2.8, { ry: a });
    k.deco(0.51, 2.2, 0.51, trunk, x * 4, y, z * 4, { rz: 0.35, ry: a - Math.PI / 2 });
    if (i % 2) k.deco(dry ? 2 : 3.8, dry ? 0.8 : 1.7, dry ? 1.8 : 3.6, dry ? i === 3 ? '#b4c49c' : '#9fb08a' : i === 3 ? '#905292' : '#604671', x * 3.8, y + (dry ? 2 : 1.6), z * 3.8, { breeze: 0.2 });
    else if (y > 4.5) k.hang(x * 3, y, z * 3, 1.1);
  }
  if (!dry) for (const s of both) k.deco(0.32, 0.18, 0.12, '#ff9233', s * 0.33, 2.2, 0.69, { rz: s * 0.4, glow: true });
});

piece('Cover and props', 'ground', 'Graves', {}, k => {
  for (let i = -1; i <= 1; i++) {
    const x = i * 3.1, z = i ? 0 : -0.8, h = i ? 1.35 : 2;
    k.off(2.1, 0.29, 3.4, '#716b84', x, 0, z + 1.2);
    k.off(1.8, h, 0.65, '#8f8da5', x, 0, z);
    k.off(1.38, 0.22, 0.65, '#a8a2b8', x, h, z);
    for (const s of both) {
      k.deco(0.19, 0.68, 0.1, navy, x, h - 0.72, z + s * 0.34);
      k.deco(0.61, 0.17, 0.1, navy, x, h - 0.47, z + s * 0.34);
    }
    k.deco(0.65, 0.58, 0.65, '#ff7618', x + 0.5, 0.29, z + 1);
    k.deco(0.18, 0.21, 0.18, '#659136', x + 0.5, 0.87, z + 1);
  }
});

piece('Landmarks', 'ground', 'Canyon tunnel', {}, k => {
  // A pedestrian mine under the track, and a separate opening for the coaster above.
  const stone = ['#a64b3e', '#d96b43', '#f5a458', '#ba5235', '#e7824c'];
  for (const s of both) {
    for (let i = 0; i < 6; i++) {
      const d = 9 - i * 0.55;
      k.off(23 - i, 2.25, d, stone[i % 5], 0, i * 2.25, s * (3 + d / 2));
    }
    for (const t of both) {
      k.off(1.1, 5, 1.1, '#713c31', s * 11.6, 0, t * 2.7);
      k.deco(1.1, 5, 1.1, '#713c31', s * 9, 8.1, t * 2.9);
      k.bracket(s * 11.6, 2.75, t * 3.25, t > 0 ? 's' : 'n');
    }
    k.off(1.25, 0.8, 8, '#713c31', s * 11.6, 4.25, 0);
    k.deco(1.25, 0.8, 8, '#713c31', s * 9, 13, 0);
  }
  k.off(22, 4, 6, stone[1], 0, 4.2, 0);
  for (let i = 0; i < 5; i++) k.off(18 - i * 2.2, 2.15, 17 - i * 2, stone[(i + 2) % 5], i * 0.6, 13.5 + i * 2.15, 0);
  // Broken pinnacles and ledges around the two portals.
  for (const [x, z, width, height] of [[-6, 6, 6, 13], [6, 6, 5, 7], [-2, -6, 6, 10], [5, -5, 6, 16]]) {
    for (let i = 0; i < height; i += 2) {
      const size = width - i * 0.24;
      k.off(size, 2, size, stone[(i / 2 + 1) % 5], x, 13.5 + i, z);
    }
  }
  for (const s of both) for (const t of both) {
    for (let j = 0; j < 6; j++) {
      const h = 1.6 + j * 1.8;
      k.deco(1.9 + (j % 3), 0.6, 0.58, stone[(j + 1) % 5], s * (j % 2 ? 6 : 3), h, t * (11.9 - Math.floor(h / 2.25) * 0.55));
    }
  }
  for (const x of [-7, 0, 7]) k.lamp(x, 4, 0, 8);
});

piece('Landmarks', 'ground', 'Show beacon', {}, k => {
  k.off(2, 8.5, 2, navy, 0, 0, 0);
  for (const y of [0, 3, 6, 8]) k.deco(2.2, 0.4, 2.2, gold, 0, y, 0);
  k.deco(1.5, 0.6, 1.5, '#a4faff', 0, 8.5, 0, { glow: true, emit: 'show' });
  k.bracket(0, 3.6, 1, 's');
});

piece('Cover and props', 'ground', 'Beach umbrella', { c: colour(cherry) }, (k, { c }) => {
  k.off(0.26, 3.6, 0.26, cream, 0, 0, 0);
  k.off(1.2, 0.4, 1.2, teal, 0, 0, 0);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    for (let j = 1; j <= 3; j++) {
      const r = 0.8 * j - 0.42;
      // The coloured panels overlap their neighbours, so the cream ones are a little narrower and stand a little proud above and below, or the two would flicker where they meet.
      const y = 3.75 - 0.24 * j, x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (i % 2) k.deco(r * 0.52, 0.32, 0.86, cream, x, y - 0.025, z, { ry: a }); else k.deco(r * 0.58 + 0.2, 0.27, 0.86, c, x, y, z, { ry: a });
    }
  }
  for (const s of both) {
    k.off(1.35, 0.48, 3.4, cream, s * 1.72, 0, 1.7);
    k.off(1.35, 0.5, 0.84, c, s * 1.72, 0.48, 0.42);
    for (let j = 1; j <= 3; j++) k.deco(1.37, 0.05, 0.38, c, s * 1.72, 0.48, j * 0.82 + 0.36);
  }
});

piece('Lights', 'ground', 'Festival lights', { w: num(16, 8, 30) }, (k, { w }) => {
  for (const s of both) {
    k.off(0.29, 5.35, 0.29, navy, s * w / 2, 0, 0);
    k.deco(0.54, 0.54, 0.54, gold, s * w / 2, 5.35, 0, glow);
    k.bracket(s * w / 2, 3.1, 0.145, 's');
  }
  const n = Math.ceil(w / 0.9), h = (i: number) => 4 + 1.3 * (2 * i / n - 1) ** 2;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * w / n - w / 2, dy = h(i + 1) - h(i);
    k.deco(Math.hypot(w / n, dy) + 0.05, 0.07, 0.07, navy, x, h(i) + dy / 2, 0, { rz: Math.atan2(dy, w / n) });
    k.deco(0.29, 0.38, 0.29, candy[i % 5], x, h(i) + dy / 2 - 0.36, 0, glow);
  }
});
