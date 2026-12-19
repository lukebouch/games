// Lakeside's summer regatta. Paint, cloth and timber fit against the
// existing pieces. The docks, ladder landings and canoe hulls play as before.
import type { Kit } from '../kit.ts';
import { both, word } from './parts.ts';
import { choice, colour, piece, pieceOf, yes } from './piece.ts';

const INK = '#153957', CREAM = '#fff1ce', LAKE = '#11827b', SEA = '#36c9bb';
const GOLD = '#ffbd29', POPPY = '#f05029', HONEY = '#d49750', OAK = '#914e30';

/** Cleats and collars wrap the four existing posts. No verticals along
 * either approach, including the ladders on the little swimming floats. */
piece('Getting about', 'ground', 'Regatta dock', { raft: yes(false), c: colour(POPPY) }, (k, { raft, c }) => {
  const w = raft ? 3 : 10, d = raft ? 3 : 2.6;
  pieceOf('platform').build(k, { w, d, h: 1.6, c: raft ? '#f4ecd6' : '#c98d4d' });
  for (const s of both) {
    const z = s * d / 2;
    k.deco(w, .34, .14, INK, 0, 1.265, z);
    k.deco(w, .18, .17, c, 0, 1.34, z);
    k.deco(w, .084, .25, CREAM, 0, 1.533, z - s * .049);
    k.deco(.14, .27, d, c, s * w / 2, 1.324, 0);
    k.deco(.21, .085, d - .32, CREAM, s * (w / 2 - .037), 1.53, 0);
    for (const t of both) {
      const x = t * (w / 2 - .2), at = s * (d / 2 - .2);
      k.deco(.36, 1.07, .36, INK, x, .83, at);
      k.deco(.398, .22, .398, CREAM, x, 1.024, at);
      k.deco(.386, .29, .386, c, x, 1.6, at);
      k.deco(.397, .087, .397, CREAM, x, 1.728, at);
      k.deco(.423, .085, .423, INK, x, 1.888, at);
      k.deco(.302, .048, .302, GOLD, x, 1.971, at);
    }
    if (!raft) {
      // A pair of chunky fenders dangle from the outside of each gunwale.
      for (const x of [-2.84, 2.84]) {
        k.deco(.1, .28, .14, INK, x, 1.32, z + s * .115);
        k.deco(.38, .59, .247, CREAM, x, .833, z + s * .144);
        k.deco(.39, .19, .256, POPPY, x, 1.077, z + s * .148);
      }
    }
  }
  if (raft) {
    // A painted ring on the boards, just visible above the far bank.
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      k.deco(.713, i % 2 ? .035 : .026, .3, i % 2 ? c : INK, .75 * Math.sin(a), 1.592, .75 * Math.cos(a), { ry: a });
    }
    k.deco(.39, .023, .39, GOLD, 0, 1.592, 0, { ry: Math.PI / 4 });
  } else {
    for (let i = -7; i <= 7; i++) k.deco(.043, .021, d - .26, OAK, i * .62, 1.59, 0);
    for (const s of both) k.deco(.18, .024, d - .36, c, s * 4.15, 1.594, 0);
  }
});

/** The teams launch two abreast. A spare paddle lies on the seats, and the
 * upturned boats have a raised keel and a pair of canvas straps. */
piece('Cover and props', 'ground', 'Racing canoe', { c: colour(POPPY), upturned: yes(false) }, (k, v) => {
  pieceOf('canoe').build(k, v);
  const accent = v.c === '#ffcf3f' ? POPPY : GOLD;
  for (const side of both) {
    k.deco(3.4, .093, .06, CREAM, 0, .314, side * .45);
    k.deco(3.54, .075, .107, INK, 0, .451, side * .44);
    k.deco(.58, .133, .52, v.c, 1.91 * side, .42, 0, { rz: .18 * side });
    k.deco(.25, .15, .53, CREAM, 2.077 * side, .473, 0, { rz: .18 * side });
    k.deco(.27, .42, .97, accent, side * 1.394, .055, 0);
    if (v.upturned) k.deco(.13, .53, .989, INK, side * 1.39, .047, 0);
  }
  if (v.upturned) {
    k.deco(3.27, .084, .62, v.c, 0, .483, 0);
    k.deco(3.65, .055, .11, HONEY, 0, .551, 0);
  } else {
    k.deco(2.13, .077, .09, HONEY, .12, .562, 0, { ry: .203 });
    k.deco(.56, .087, .26, accent, -.994, .578, .232, { ry: .203 });
    k.deco(.11, .085, .28, CREAM, 1.127, .562, -.213, { ry: .203 });
  }
});

/** A split-tailed signal flag, with a hoist stripe and a gilt finial. */
function flag(k: Kit, x: number, y: number, z: number, c: string, size: number) {
  k.deco(.103, 1.93 * size, .103, INK, x, y, z);
  k.deco(.225, .206, .225, GOLD, x, y + 1.91 * size, z);
  const top = y + 1.78 * size, f = { breeze: .62 };
  k.deco(1.09 * size, .78 * size, .067, c, x + .55 * size, top - .78 * size, z, f);
  k.deco(.172 * size, .8 * size, .087, CREAM, x + .22 * size, top - .79 * size, z, f);
  for (const s of both) {
    k.deco(.64 * size, .39 * size, .068, c, x + 1.31 * size, top - (.585 + .243 * s) * size, z, { rz: -.235 * s, ...f });
  }
}

piece('Buildings', 'ground', 'Camp lookout', { roof: colour('#2f7de0') }, (k, { roof }) => {
  pieceOf('lookout-tower').build(k, { h: 6, roof });
  for (const s of both) {
    k.deco(4.27, .163, .106, CREAM, 0, 8.49, s * 2.094);
    k.deco(.102, .163, 4.11, CREAM, s * 2.094, 8.49, 0);
    k.deco(3.66, .19, .17, roof, 0, 6.105, s * 1.78);
    k.deco(.17, .19, 3.57, roof, s * 1.78, 6.105, 0);
    k.deco(.11, .61, 3.28, CREAM, s * 1.81, 6.343, 0);
    for (const i of [-1, 0, 1]) k.deco(.13, .636, .51, roof, s * 1.823, 6.333, i * 1.13, { rx: -.245 });
    // The middle of the front rail and the ladder below it stay open.
    k.deco(.84, .62, .114, CREAM, s * 1.13, 6.36, 1.812);
    k.deco(.51, .63, .144, POPPY, s * 1.13, 6.355, 1.824, { rz: .23 });
    for (const t of both) {
      const x = s * 1.66, z = t * 1.66;
      k.deco(.384, .83, .384, roof, x, 0, z);
      for (const y of [.56, 5.52, 8.06]) k.deco(.391, .18, .391, CREAM, x, y, z);
    }
  }
  k.deco(3.26, .62, .13, roof, 0, 6.36, -1.822);
  flag(k, 0, 9.17, 0, GOLD, 1.33);
});

/** Broad rescue floats lashed to the outside of a solid rail. */
function ring(k: Kit, x: number, y: number, z: number, r: number, c: string) {
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    k.deco(.43 * r, .89 * r, i % 2 ? .171 : .198, i % 2 ? CREAM : c, x + r * Math.cos(a), y + r * Math.sin(a) - .445 * r, z, { rz: a });
  }
}

piece('Getting about', 'ground', 'Regatta bridge', {}, k => {
  pieceOf('bridge').build(k, { l: 30, w: 3, finish: 'regatta' });
  for (const s of both) {
    k.deco(30, .19, .105, LAKE, 0, -.28, s * 1.51);
    k.deco(30, .084, .108, CREAM, 0, -.092, s * 1.515);
    for (const x of [-9.81, 0, 9.81]) ring(k, x, .238, s * 1.621, .378, POPPY);
    k.deco(29.91, .021, .12, CREAM, 0, -.01, s * 1.19);
    for (const t of both) k.deco(.34, .098, .29, GOLD, 14.723 * t, .692, s * 1.42);
  }
  for (let x = -14.4; x < 14.41; x += .9) k.deco(.036, .021, 2.26, OAK, x, -.011, 0);
});

/** A miniature sunset over a pine, like a sewn camp badge. Faces left and right. */
function patch(k: Kit, x: number, y: number, z: number, size: number, c: string) {
  const side = Math.sign(x);
  const mark = (w: number, h: number, colour: string, u: number, v: number, out: number) =>
    k.deco(.05, h * size, w * size, colour, x + side * out, y + v * size, z + u * size);
  mark(1.64, 1.57, CREAM, 0, -.69, .03);
  mark(1.19, .22, CREAM, 0, -.87, .031);
  mark(1.47, 1.42, c, 0, -.615, .071);
  mark(1.04, .207, c, 0, -.797, .072);
  mark(.38, .38, GOLD, -.36, .251, .108);
  mark(.106, .337, CREAM, .101, -.512, .115);
  for (let i = 0; i < 4; i++) mark(.93 - i * .224, .218, CREAM, .101, -.26 + i * .206, .128 + .003 * i);
  mark(1.14, .109, SEA, 0, -.492, .14);
}

/** Run rigging clear above players on the roof. Tapered flags hang from
 * the sagging cord between the windsock mast and the front corner posts. */
function bunting(k: Kit, side: number) {
  const x = 4.982 * side, run = 8.08, z = -4.09;
  const length = Math.hypot(x, run), ry = Math.atan2(-run, x);
  const high = (u: number) => 7.75 - 1.93 * u - 1.7 * u * (1 - u);
  k.deco(.14, 2.27, .14, CREAM, x, 3.7, z + run);
  k.deco(.236, .227, .236, GOLD, x, 5.92, z + run);
  const cloth = [GOLD, CREAM, POPPY, SEA, GOLD, POPPY, CREAM, SEA];
  for (let i = 0; i < 10; i++) {
    const u = (i + .5) / 10, y = (high(i / 10) + high((i + 1) / 10)) / 2;
    const dy = high((i + 1) / 10) - high(i / 10), rz = Math.atan2(dy, length / 10);
    k.deco(Math.hypot(length / 10, dy) + .024, .052, .049, INK, u * x, y - .026, z + run * u, { ry, rz });
    if (i === 0 || i === 9) continue;
    for (let j = 0; j < 3; j++) {
      const drop = .095 + j * .19, t = u + Math.sin(rz) * drop / length;
      k.deco(.66 - .2 * j, .195, .041, cloth[i - 1], x * t, y - .097 - drop * Math.cos(rz), z + run * t,
        { ry, rz, breeze: [.285 * (j + 1), .285 * j] });
    }
  }
}

piece('Building parts', 'ground', 'Regatta colours', {}, k => {
  // Painted compass rose on the flat deck, clear of the north stair hatch.
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, dx = Math.sin(a), dz = Math.cos(a);
    k.deco(1.59, i % 2 ? .025 : .021, .183, i % 2 ? CREAM : INK, 1.89 * dx, 2.99, .51 + 1.89 * dz, { ry: a });
    if (i % 2) k.deco(.256, .023, .256, GOLD, 1.21 * dx, 2.991, .51 + 1.21 * dz, { ry: a });
    else for (let j = 0; j < 4; j++) {
      const r = .486 + j * .42;
      k.deco(.79 - .2 * j, .026, .43, i === 4 ? POPPY : CREAM, dx * r, 2.992, .51 + dz * r, { ry: a });
    }
  }
  k.deco(.887, .035, .887, INK, 0, 2.991, .51, { ry: Math.PI / 4 });
  k.deco(.494, .04, .494, GOLD, 0, 2.995, .51, { ry: Math.PI / 4 });
  for (const s of both) {
    bunting(k, s);
    patch(k, s * 5, 1.29, 2.62, 1.12, INK);
    for (const t of both) {
      k.deco(.423, 1.33, .128, POPPY, 2.5 * s + 1.2 * t, .993, -4.074);
      k.deco(.46, .153, .149, CREAM, 2.5 * s + 1.2 * t, 1.153, -4.08);
    }
    k.deco(3.04, .149, .22, CREAM, 2.5 * s, .824, -4.067);
  }
  ring(k, 0, 1.44, -4.113, .66, POPPY);
  k.deco(4.25, 1.02, .14, CREAM, 0, 2.59, 4.143);
  k.deco(4.085, .879, .105, INK, 0, 2.662, 4.229);
  // Give the M a wide notch that still reads across the lake.
  word(k, 'CA', -.695, 3.091, 4.292, .139, CREAM);
  word(k, 'P', .973, 3.091, 4.292, .139, CREAM);
  for (const s of both) {
    k.deco(.139, .695, .061, CREAM, .278 + .278 * s, 2.744, 4.292);
    k.deco(.141, .438, .064, CREAM, .278 + .122 * s, 3.022, 4.293, { rz: -.66 * s });
  }
  for (const s of both) k.deco(.283, .283, .079, GOLD, 1.587 * s, 2.95, 4.289, { rz: Math.PI / 4 });
});

/** Oars hung on the logs. Keep the crossed shafts at separate depths. */
function oars(k: Kit, x: number, z: number, c: string, gable = false) {
  for (const s of both) {
    const a = s * .74, out = .083 + .038 * s;
    const part = (w: number, h: number, t: number, paint: string) => {
      const u = t * Math.sin(a), y = 1.43 + t * Math.cos(a) - h / 2;
      if (gable) k.deco(.079, h, w, paint, x + Math.sign(x) * out, y, z + u, { rx: a });
      else k.deco(w, h, .079, paint, x - u, y, z + out, { rz: a });
    };
    part(.14, 1.74, -.253, CREAM);
    part(.35, .163, -1.14, GOLD);
    part(.462, .524, .866, c);
    part(.476, .13, 1.193, GOLD);
  }
}

piece('Building parts', 'ground', 'Camp insignia', {
  look: choice('cabin', 'cabin', 'boathouse', 'hall'), c: colour(LAKE),
}, (k, { look, c }) => {
  const hall = look === 'hall', boat = look === 'boathouse';
  const x = hall ? 7 : boat ? 4 : 3.5, z = hall ? 5 : boat ? 3.5 : 3, h = hall ? 6 : 3;
  for (const s of both) {
    patch(k, s * (x + .46), h + .98, 0, hall ? 1.07 : .91, c);
    k.deco(.147, .17, 2 * z + .127, CREAM, s * (x + .044), h - .31, 0);
    k.deco(2 * x + .104, .17, .16, CREAM, 0, h - .31, s * (z + .044));
    if (hall) {
      k.deco(.14, .24, 2 * z + .16, c, s * (x + .048), 2.89, 0);
      k.deco(2 * x + .146, .24, .13, c, 0, 2.89, s * (z + .048));
      for (const t of both) oars(k, s * 7.054, t * 3.27, c, true);
    }
    for (const centre of hall ? [-2.5, 2.5] : boat ? [0] : []) {
      for (const t of both) {
        const at = centre + t * 1.193;
        k.deco(.17, 1.387, .436, c, s * (x + .062), h - 2.043, at);
        k.deco(.186, .119, .464, CREAM, s * (x + .067), h - 1.866, at);
      }
    }
    if (!hall && !boat) k.deco(.45, 1.332, .121, c, s * 1.18, .988, -3.102);
  }
  if (!hall) oars(k, boat ? -1.85 : -2.05, z + .052, c);
});

/** The starting line by each bridge. The hoist sits on an existing lamp. */
piece('Building parts', 'ground', 'Regatta signal', { c: colour(LAKE) }, (k, { c }) => {
  k.deco(.215, 1.13, .215, c, 0, 0, 0);
  k.deco(.224, .21, .224, CREAM, 0, .76, 0);
  k.deco(.232, .182, .232, GOLD, 0, 2.632, 0);
  flag(k, 0, 2.731, 0, c, .88);
});

/** Painted racing shells on the long screens at the edge of camp. */
piece('Building parts', 'ground', 'Canoe mural', { c: colour(POPPY) }, (k, { c }) => {
  for (const s of both) {
    const paint = (w: number, h: number, ink: string, x: number, y: number, out: number) =>
      k.deco(w, h, .053, ink, x, y, s * out);
    paint(13, .274, c, 0, 3.22, .301);
    paint(13, .126, CREAM, 0, 3.09, .304);
    paint(13, .34, c, 0, .017, .301);
    // Sun, canoe and a few glints on the lake.
    paint(1.77, 1.039, GOLD, 0, 1.691, .319);
    paint(1.256, .268, GOLD, 0, 2.714, .32);
    paint(6.86, .33, c, 0, 1.332, .362);
    paint(5.74, .3, c, 0, 1.04, .364);
    paint(7.66, .154, CREAM, 0, 1.65, .385);
    paint(3.42, .133, SEA, 0, .745, .341);
    for (const t of both) {
      paint(1.65, .115, CREAM, t * 3.03, .81, .345);
      paint(1.012, .411, c, t * 3.874, 1.461, .363);
      paint(.82, .173, CREAM, t * 4.087, 1.793, .389);
      paint(.339, 1.978, c, t * 5.645, .764, .339);
      paint(.151, 1.54, CREAM, t * 5.253, .974, .339);
    }
  }
});

/** Orange straps and brass latches turn a few blocks into ice chests. */
piece('Cover and props', 'ground', 'Camp cooler', {}, k => {
  pieceOf('cover-block').build(k, { c: '#ffcf3f' });
  for (const s of both) {
    k.deco(.18, 1.255, .862, POPPY, s * 1.03, .024, 0);
    for (const t of both) {
      k.deco(.233, .249, .09, INK, s * 1.03, 1.107, t * .427);
      k.deco(.143, .084, .072, GOLD, s * 1.03, 1.17, t * .464);
    }
    k.deco(.127, .195, .488, INK, s * 1.493, .84, 0);
  }
});

/** A line of scalloped fabric beneath the lakeside stage. */
piece('Building parts', 'ground', 'Camp festival', {}, k => {
  k.deco(12, .217, .133, LAKE, 0, .902, -3.01);
  k.deco(12, .09, .154, CREAM, 0, 1.119, -3.018);
  const colours = [GOLD, POPPY, CREAM, SEA];
  for (let i = 0; i < 15; i++) {
    const c = colours[i % colours.length], x = (i - 7) * .765;
    k.deco(.727, .229, .099, c, x, .709, -3);
    k.deco(.46, .195, .107, c, x, .532, -3);
  }
});
