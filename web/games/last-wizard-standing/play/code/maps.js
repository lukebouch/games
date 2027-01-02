/* More places to fight: the Mine, the Village, the Mountain, the Manor, the Harbor and the Temple. Data only, like the worlds in sim.js.
 * All are mirrored across z = 0, so neither side has an advantage. */
(function (root) {
  'use strict';
  const { World, dig, BUILD, rng } = root.G, TOP = 4.2;

  // Shared drafting tools: shapes are given on the far half (z >= 0) and mirrored
  function draft(w, l) {
    const list = [], up = new Float32Array(w * 2 * l * 2), stairs = [];
    const box = (kind, x0, x1, z0, z1, h, base, more) => {
      for (const m of z0 + z1 === 0 ? [1] : [1, -1]) list.push({ kind, shape: 'box', x: (x0 + x1) / 2, z: (z0 + z1) / 2 * m, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, h, y0: base || 0, top: (base || 0) + h, bot: base || -1.3, side: z0 + z1 === 0 ? 0 : m, ...more });
    };
    const cyl = (kind, x, z, r, h, more) => { for (const m of z === 0 ? [1] : [1, -1]) list.push({ kind, shape: 'cyl', x, z: z * m, r, h, y0: 0, top: h, side: z === 0 ? 0 : m, ...more }); };
    const raise = (x0, x1, z0, z1, h) => { for (let x = x0 + 0.5; x < x1; x++) for (let z = z0 + 0.5; z < z1; z++) for (const m of [1, -1]) up[Math.floor(z * m + l) * w * 2 + Math.floor(x + w)] = typeof h === 'function' ? h(x) : h; };
    // Fourteen low steps along x, then a landing level with the walkway beside it
    const stair = (x, dir, z0, z1, lane) => {
      for (let i = 0; i < 14; i++) { const a = x + dir * i * 0.5, b = a + dir * 0.5; box('pstep', Math.min(a, b), Math.max(a, b), z0, z1, 0.3 * (i + 1)); }
      const a = x + dir * 7, b = x + dir * 9; box('plank', Math.min(a, b), Math.max(a, b), z0, z1, 0.4, TOP - 0.4); raise(Math.min(x, b), Math.max(x, b), z0, z1, (q) => { const t = (q - x) * dir; return t > 7 ? TOP : 0.3 * (Math.floor(t) * 2 + 1.5); });
      for (const m of [1, -1]) stairs.push({ x, dir, z: lane * m });
    };
    const sides = (fn) => { for (const s of [1, -1]) fn(s, (a, b) => (s > 0 ? [a, b] : [-b, -a])); };
    return { list, up, stairs, box, cyl, raise, stair, sides };
  }

  // A smooth closed track with rounded corners, as points a quarter metre apart
  function loop(x0, x1, z, r) {
    const P = [], n = 9, arc = (cx, cz, a) => { for (let i = 0; i <= n; i++) { const t = a + i / n * Math.PI / 2; P.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]); } };
    arc(x1 - r, z - r, 0); arc(x0 + r, z - r, Math.PI / 2); arc(x0 + r, -z + r, Math.PI); arc(x1 - r, -z + r, Math.PI * 1.5);
    const out = []; let left = 0;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 1e-6) continue; let t = left; for (; t < d; t += 0.25) out.push([a[0] + (b[0] - a[0]) * t / d, a[1] + (b[1] - a[1]) * t / d]); left = t - d; }
    return out;
  }

  // The Mine: a crystal cavern crossed by timber walkways, ringed by tunnels with carts running through them
  BUILD.mine = function () {
    const w = 38, l = 64, spawnZ = 53, CEIL = 11, C = 2, W = w, L = l, D = draft(w, l), { list, box, cyl, raise, sides } = D;
    const seg = (x, z, a, b, c, d) => { const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1))); return Math.hypot(x - a - u * t, z - b - v * t); };
    // 0 rock, 1 cavern, 2 tunnel, 3 chamber
    const kind = (x, z) => {
      z = Math.abs(z); const q = Math.abs(x), ang = Math.atan2(z, x), wob = 1 + 0.07 * Math.sin(ang * 5 + 1) + 0.05 * Math.sin(ang * 9 + 2);
      if (Math.hypot(x / 25.5, z / 21) < wob) return 1;
      if (Math.hypot(x / 18, (z - 53) / 9.6) < 1 + 0.05 * Math.sin(x * 0.6)) return 3;
      if (Math.hypot(q - 11, z - 33.5) < 5 || Math.hypot(q - 32, z - 41) < 4) return 3;
      if (seg(x, z, 0, 18, 0, 46) < 3.6 + 0.5 * Math.sin(z * 0.5)) return 2;
      for (const [a, b, c, d, r] of [[31, 0, 31, 28, 3.4], [31, 28, 20, 28, 3.4], [20, 28, 20, 12, 3.4], [22, 0, 31, 0, 2.8], [12, 50, 23, 46, 2.8], [23, 46, 32, 41, 2.8], [32, 41, 31, 28, 2.8], [0, 31, 11, 33.5, 2.6], [11, 33.5, 20, 28, 2.6]]) if (seg(q, z, a, b, c, d) < r) return 2;
      return 0;
    };
    const map = new Uint8Array(W * L); for (let j = 0; j < L; j++) for (let i = 0; i < W; i++) { const x = -w + (i + 0.5) * C, z = -l + (j + 0.5) * C; map[j * W + i] = i === 0 || j === 0 || i === W - 1 || j === L - 1 ? 0 : kind(x, z); }
    const at = (i, j) => (i < 0 || j < 0 || i >= W || j >= L ? 0 : map[j * W + i]);
    // Gather equal cells into the fewest boxes
    const gather = (test, put) => {
      const used = new Uint8Array(W * L);
      for (let j = 0; j < L; j++) for (let i = 0; i < W; i++) {
        if (used[j * W + i] || !test(i, j)) continue; let n = 1, m = 1; while (i + n < W && !used[j * W + i + n] && test(i + n, j)) n++;
        for (let ok = true; ok && j + m < L;) { for (let k = 0; k < n; k++) if (used[(j + m) * W + i + k] || !test(i + k, j + m)) ok = false; if (ok) m++; }
        for (let v = 0; v < m; v++) for (let u = 0; u < n; u++) used[(j + v) * W + i + u] = 1;
        put(-w + i * C + n * C / 2, -l + j * C + m * C / 2, n * C / 2, m * C / 2);
      }
    };
    gather((i, j) => !at(i, j), (x, z, hx, hz) => list.push({ kind: 'cliff', shape: 'box', x, z, hx, hz, h: CEIL, y0: 0, top: CEIL, bot: -1.3, side: Math.sign(z) }));
    for (const [k, y] of [[2, 4.1], [3, 6.6]]) gather((i, j) => at(i, j) === k, (x, z, hx, hz) => list.push({ kind: 'lid', shape: 'box', x, z, hx, hz, h: CEIL - y, y0: y, top: CEIL, bot: y, side: Math.sign(z) }));

    // Walkways: a bridge across the cavern that parts around the great crystal, and a gallery down each side
    cyl('great', 0, 0, 1.7, 8.2);
    box('plank', -4, 4, 2, 4, 0.4, TOP - 0.4); raise(-4, 4, 2, 4, TOP);
    sides((s, X) => {
      box('plank', ...X(2, 14), -2, 2, 0.4, TOP - 0.4); raise(...X(2, 14), 0, 2, TOP);
      box('plank', ...X(14, 17), -14, 14, 0.4, TOP - 0.4); raise(...X(14, 17), 0, 14, TOP); box('rail', ...X(16.85, 17), -14, 14, 0.95, TOP);
      D.stair(5 * s, s, 12, 14, 13);
      for (const [x, z] of [[14.4, 1.7], [16.6, 7], [14.4, 11.6], [8.5, 1.7], [3.6, 3.6]]) cyl('post', x * s, z, 0.22, TOP - 0.4);
      cyl('gem', 8.5 * s, 7.5, 1.25, 2.6); cyl('gem', 21.5 * s, 6.5, 0.9, 2.2);
      box('rock', ...X(4.2, 6.2), 16.2, 18, 1.9); box('crate', ...X(9.6, 11.2), 3.4, 5, 1.9); cyl('prop', 12.2 * s, 9.6, 0.6, 1.05);
      box('crate', ...X(7.8, 9.8), 34, 35.8, 1.9); cyl('gem', 13.6 * s, 36, 0.9, 2.1); cyl('prop', 33.6 * s, 43.2, 0.6, 1.05); cyl('gem', 34 * s, 39.2, 0.8, 1.9);
      box('crate', ...X(8.4, 10.4), 45.6, 47.4, 1.9); cyl('prop', 13.4 * s, 55, 0.6, 1.05); cyl('prop', 12.2 * s, 56.6, 0.6, 1.05); cyl('gem', 8 * s, 60, 0.8, 1.9); box('rock', ...X(1.4, 3), 33.5, 35.1, 1.9);
    });
    // Lanterns where rock meets floor
    const torches = []; let seed = rng(5);
    for (let j = L / 2; j < L; j++) for (let i = 0; i < W; i++) {
      if (!at(i, j)) continue; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (at(i + u, j + v)) continue; const x = -w + (i + 0.5 + u * 0.5) * C, z = -l + (j + 0.5 + v * 0.5) * C; if (seed() < 0.3 || torches.some((t) => Math.hypot(t.x - x, t.z - z) < 8)) continue; for (const m of [1, -1]) torches.push({ x, y: 2.6, z: z * m, nx: -u, nz: -v * m }); }
    }
    const tracks = [1, -1].map((s) => loop(20, 31, 28, 4.5).map(([x, z]) => [x * s, z]));
    return new World({ id: 'mine', w, l, spawnZ, ceil: CEIL, ground: () => 0, list, up: D.up, stairs: D.stairs, torches, cavern: { map, W, L, C, at }, tracks, perches: [[15.5, 6], [-15.5, 6], [0, 3], [9, 0.8], [-9, 0.8], [15.5, 11]] });
  };

  // The Village: a market square between rows of houses. Ground floors to run through, roofs to cross, cellars below.
  BUILD.village = function () {
    const w = 40, l = 64, spawnZ = 54, D = draft(w, l), { list, box, cyl, raise, sides } = D, T = 0.16, UND = 3.7;
    // A house: walls with doorways (side, middle, half width), a flat roof to walk on, and a gabled loft covering part of it
    const house = (x0, x1, z0, z1, doors, loft, windows) => {
      const wall = (along, at, a, b) => {
        const gaps = doors.filter((d) => d[0] === along && Math.abs(d[1] - at) < 0.01).sort((p, q) => p[2] - q[2]); let from = a;
        const put = (p, q, h, base, kind) => { if (q - p < 0.05) return; if (along === 'x') box(kind, p, q, at - T, at + T, h, base, { house: 1 }); else box(kind, at - T, at + T, p, q, h, base, { house: 1 }); };
        for (const d of gaps) { put(from, d[2] - d[3], UND, 0, 'vwall'); put(d[2] - d[3], d[2] + d[3], UND - 2.5, 2.5, 'vlintel'); from = d[2] + d[3]; } put(from, b, UND, 0, 'vwall');
      };
      wall('x', z0 + T, x0, x1); wall('x', z1 - T, x0, x1); wall('z', x0 + T, z0 + T * 2, z1 - T * 2); wall('z', x1 - T, z0 + T * 2, z1 - T * 2);
      box('deck', x0, x1, z0, z1, TOP - UND, UND); raise(x0, x1, z0, z1, TOP); if (loft) { box('loft', ...loft, 2.6, TOP); const [a, b, c, d] = loft; for (let i = 1; i < 4; i++) box('cap', a, b, c + i * 0.7, d - i * 0.7, i > 1 ? 0.55 : 0.8, i > 1 ? TOP + 3.4 + (i - 2) * 0.55 : TOP + 2.6); }
    };
    sides((s, X) => {
      const door = (x, z, h) => ['x', z, x * s, h || 1.1], end = (x, z, h) => ['z', s * x, z, h || 1.1];
      // Front row, facing the square
      house(...X(6, 14), 17, 25, [door(10, 17 + T), door(10, 25 - T), end(14 - T, 20.5)], X(6, 14).concat([20, 25]));
      house(...X(18, 26), 17, 25, [door(22, 17 + T), end(18 + T, 20.5), end(26 - T, 22)], X(18, 23).concat([20, 25]));
      box('plank', ...X(14, 18), 17, 20, 0.4, TOP - 0.4); raise(...X(14, 18), 17, 20, TOP);                      // planks across the alley
      D.stair(35 * s, -s, 17, 19, 18);
      box('plank', ...X(23, 26), 25, 29, 0.4, TOP - 0.4); raise(...X(23, 26), 25, 29, TOP);                      // and over the back lane
      // Back row: the inn, with a way down to the cellars, and a smaller house
      house(...X(6, 20), 29, 38, [door(9.2, 29 + T, 1.2), door(17, 38 - T, 1.2), end(6 + T, 35, 1.2), end(20 - T, 31.4)], X(6, 20).concat([32.2, 38]));
      house(...X(23, 31), 29, 37, [door(27, 37 - T), end(23 + T, 33.4), end(31 - T, 33)], X(23, 31).concat([32.2, 37]));
      box('plank', ...X(20, 23), 29, 32, 0.4, TOP - 0.4); raise(...X(20, 23), 29, 32, TOP);
      // Market stalls, hay and barrels
      box('stall', ...X(8.2, 11.8), 7.4, 9, 1.05); for (const x of [8.4, 11.6]) for (const z of [7.5, 9.6]) cyl('pole', x * s, z, 0.09, 2.6);
      box('hay', ...X(15.6, 17.4), 3.4, 5, 1.6); cyl('prop', 5.4 * s, 12.6, 0.6, 1.05); cyl('prop', 15.4 * s, 13.4, 0.6, 1.05); cyl('prop', 19.6 * s, 11, 0.6, 1.05);
      // Gardens and lanes at the edges
      box('fence', ...X(28, 33), 24.8, 25.2, 1.15); box('hay', ...X(35, 37), 27.5, 29.5, 1.6); for (const [x, z] of [[36.5, 23], [35, 34.5], [37, 41], [34, 14], [22.5, 43]]) cyl('vtree', x * s, z, 0.55, 6);
      cyl('prop', 21.6 * s, 39.6, 0.6, 1.05); cyl('prop', 4.2 * s, 27, 0.6, 1.05); box('cart', ...X(12.6, 15.4), 41, 42.8, 1.5);
      // Home green
      box('fence', ...X(9, 17), 45.8, 46.2, 1.15); box('cottage', ...X(17, 23), 57, 62, 6); box('cottage', ...X(30, 36), 48, 54, 6); cyl('prop', 11.5 * s, 58, 0.6, 1.05); cyl('prop', 25.4 * s, 55, 0.6, 1.05); cyl('vtree', 27 * s, 60.5, 0.55, 6); cyl('vtree', 10.5 * s, 50, 0.55, 6);
    });
    box('plank', -6, 6, 17, 20, 0.4, TOP - 0.4); raise(-6, 6, 17, 20, TOP);                                     // the arch over the main street
    cyl('vwell', 0, 0, 1.5, 1.1); box('cap', -1.3, 1.3, -1.3, 1.3, 0.9, 2.6); cyl('lamp', 0, 6.5, 0.16, 3.4);
    // West: the windmill. East: a chapel open on three sides.
    cyl('mill', -31, 0, 4, 11); box('hay', -26, -24, 4.6, 6.4, 1.6);
    const wallC = (a, b, z) => box('cwallv', a, b, z - 0.25, z + 0.25, 5.4); wallC(25, 30.7, 7); wallC(33.3, 39, 7); box('vlintel', 30.7, 33.3, 6.75, 7.25, 2.6, 2.8, { chapel: 1 }); box('cwallv', 24.75, 25.25, 1.5, 6.75, 5.4); box('vlintel', 24.75, 25.25, -1.5, 1.5, 2.6, 2.8, { chapel: 1 }); box('cwallv', 38.75, 39.25, -6.75, 6.75, 5.4);
    box('vroof', 24.4, 39.4, -7.5, 7.5, 0.4, 5.4); box('altar', 36.4, 37.6, -1.4, 1.4, 1.1); for (const x of [28.4, 30.6, 32.8]) box('pew', x, x + 0.7, 2, 5, 0.95);
    // Furniture stays clear of doors and of the cellar steps
    sides((s, X) => { box('vtable', ...X(8.6, 11), 21.8, 23, 1); box('hearthv', ...X(6.4, 7.2), 20, 22, 2.4); box('vtable', ...X(20.4, 22.6), 21.4, 22.6, 1); cyl('prop', 24.8 * s, 18.4, 0.6, 1.05); cyl('prop', 24.6 * s, 35.6, 0.6, 1.05); box('vtable', ...X(27.6, 29.6), 30.4, 31.6, 1); });
    const under = dig(w, l, list, spawnZ, [[-14, 0, 14, 0, 2], [-14, 0, -14, 22, 2], [14, 0, 14, 22, 2], [-26, 22, 26, 22, 2], [0, 0, 0, 22, 3]], [[0, 0], [-14, 0], [14, 0], [-14, 22], [14, 22], [0, 22], [-26, 22], [26, 22], [14, 11], [-14, 11]], [[13, 33.5], [-13, 33.5], [33, 40], [-20, 8]]);
    return new World({ id: 'village', w, l, spawnZ, ceil: 0, ground: () => 0, list, under, up: D.up, stairs: D.stairs, perches: [[10, 18.4], [-10, 18.4], [0, 18.4], [22, 18.4], [-22, 18.4], [13, 30.5], [-24.5, 27]] });
  };

  // The Mountain: two peaks facing each other across a gorge whose middle has no floor. Heights: 0 the gorge paths, the caves
  // and each team's hollow; 4.2 the terraces; 8.4 the outcrops that hold the highest bridge; 14 crags nobody can climb.
  BUILD.mountain = function () {
    const w = 40, l = 66, spawnZ = 55, D = draft(w, l), { list, box, cyl, up, sides } = D, W = w * 2, L = l * 2, MID = TOP, HIGH = 8.4, CRAG = 14, LIP = 4, CAVE = 3.5;
    const jag = (x) => { const q = Math.abs(x); return q < 11 || (q > 11 && q < 31) ? 0 : Math.round(1 + Math.sin(x * 1.3)); };
    const height = (x, z) => {
      const q = Math.abs(x); z = Math.abs(z); if (q > 38 || z > 64.5) return CRAG;
      if (z < 12 + jag(x)) return 0;
      if (z >= 42) return Math.pow(q / 31, 4) + Math.pow((z - 51) / 12.6, 4) < 1 + 0.12 * Math.sin(x * 0.7) ? 0 : CRAG;
      for (const [a, b, r] of [[34, 21, 5.2], [20, 35.5, 4], [35, 38, 5]]) if (Math.hypot(q - a, z - b) < r + 0.5 * Math.sin(x * 1.7 + z)) return CRAG;
      return q < 10 && z < 26 ? HIGH : MID;
    };
    const cave = (x, z) => { const q = Math.abs(x); z = Math.abs(z); return z >= 12 && z < 42 && height(x, z) > 0 && (q < 3 || Math.abs(q - 27 - Math.sin((z - 12) / 30 * Math.PI) * 1.4) < 2.6 || (z > 26 && z < 30 && q < 28) || Math.hypot(x, z - 28) < 6); };
    // Where the chasm can be crossed at the bottom: two arches of living rock and a low rope bridge
    const crossing = (x) => { const q = Math.abs(x); return (q > 22 && q < 26) || (x > 5 && x < 8); };
    const abyss = (x, z) => Math.abs(z) < LIP && !crossing(x);
    const top = new Float32Array(W * L), hole = new Uint8Array(W * L);
    for (let j = 0; j < L; j++) for (let i = 0; i < W; i++) { const x = i - w + 0.5, z = j - l + 0.5, n = j * W + i; top[n] = height(x, z); hole[n] = cave(x, z) ? 1 : 0; if (top[n] > 0 && top[n] < CRAG) up[n] = top[n]; }
    const at = (x, z) => { const i = Math.floor(x + w), j = Math.floor(z + l); return i < 0 || j < 0 || i >= W || j >= L ? CRAG : top[j * W + i]; }, hollow = (x, z) => { const i = Math.floor(x + w), j = Math.floor(z + l); return i >= 0 && j >= 0 && i < W && j < L && !!hole[j * W + i]; };
    // Gather equal cells into few boxes, half the map at a time so both sides match exactly
    for (const [H, c] of [[MID, 0], [HIGH, 0], [CRAG, 0], [MID, 1], [HIGH, 1], [CRAG, 1]]) {
      const used = new Uint8Array(W * L), ok = (i, j) => i < W && j < L && !used[j * W + i] && Math.abs(top[j * W + i] - H) < 0.01 && hole[j * W + i] === c;
      for (let j = l; j < L; j++) for (let i = 0; i < W; i++) {
        if (!ok(i, j)) continue; let n = 1, m = 1; while (ok(i + n, j)) n++; for (;;) { let all = true; for (let k = 0; k < n; k++) if (!ok(i + k, j + m)) all = false; if (!all) break; m++; }
        for (let v = 0; v < m; v++) for (let u = 0; u < n; u++) used[(j + v) * W + i + u] = 1;
        if (c) box('lid', i - w, i - w + n, j - l, j - l + m, H - CAVE, CAVE); else box('crag', i - w, i - w + n, j - l, j - l + m, H);
      }
    }
    // Rock under the gorge paths, so nobody drifts beneath them on the way down
    box('brink', -w, w, LIP, LIP + 1.4, 60, -60); for (const o of list) if (o.kind === 'brink') { o.top = 0; o.bot = -60; }
    for (const [a, b, kind, deep] of [[22, 26, 'arch', 2.6], [-26, -22, 'arch', 2.6], [5, 8, 'deck', 0.25]]) list.push({ kind, shape: 'box', x: (a + b) / 2, z: 0, hx: (b - a) / 2, hz: LIP, h: deep, y0: -deep, top: 0, bot: -deep, side: 0 });
    // Rope bridges, hanging lower toward the middle
    const bridges = [], span = (x0, x1, H, sag, a, b) => {
      const hang = (z) => H - sag * (1 - (z / 12) ** 2); bridges.push({ x0, x1, H, sag, hang });
      for (let z = 0; z < 12; z++) { const y = hang(z + 0.5); box('deck', x0, x1, z, z + 1, 0.22, y - 0.22); for (let x = a + 0.5; x < b; x++) for (const m of [1, -1]) up[Math.floor((z + 0.5) * m + l) * W + Math.floor(x + w)] = y; }
    };
    span(-1.5, 1.5, HIGH, 1.1, -1, 1); span(11.5, 14.5, MID, 0.8, 12, 14); span(-14.5, -11.5, MID, 0.8, -14, -12); bridges.push({ x0: 5, x1: 8, H: 0, sag: 0, low: true, hang: () => 0 });
    const on = (y, h) => ({ y0: y, top: y + h, bot: y });
    sides((s, X) => {
      D.stair(6 * s, s, 42, 44, 43.01); D.stair(15 * s, s, 10, 12, 10.99);             // out of the hollow, and up from the gorge
      for (let i = 0; i < 14; i++) box('pstep', ...X(19 - (i + 1) * 0.5, 19 - i * 0.5), 20, 22, 0.3 * (i + 1), MID); box('plank', ...X(10, 12), 20, 22, 0.4, HIGH - 0.4); for (const z of [19.75, 22]) box('kerb', ...X(16, 19), z, z + 0.25, 1.1, MID);
      for (let x = 10.5; x < 19; x++) for (const z of [20.5, 21.5]) for (const m of [1, -1]) { const t = 19 - x; up[Math.floor(z * m + l) * W + Math.floor(x * s + w)] = t > 7 ? HIGH : MID + 0.3 * (Math.floor(t) * 2 + 1.5); }
      // Cover on the terraces, in the gorge and at home
      for (const [x, z] of [[16.6, 16.4], [13.4, 31], [6.4, 38.6], [27, 33], [26.4, 15.6], [31, 30.5], [12.6, 25]]) cyl('pine', x * s, z, 0.5, 6, on(MID, 6));
      box('rock', ...X(6.6, 8.6), 30, 31.8, 1.7, MID); box('rock', ...X(23.5, 25.3), 26, 27.8, 1.7, MID); box('rock', ...X(14.6, 16.2), 38, 39.6, 1.7, MID); box('rock', ...X(5, 6.8), 15.4, 17, 1.6, HIGH);
      box('rock', ...X(9.4, 11.4), 6.6, 8.4, 1.9); box('rock', ...X(30.6, 32.6), 7, 8.8, 1.9); cyl('prop', 19.4 * s, 6.4, 0.6, 1.05); cyl('prop', 3.4 * s, 9.6, 0.6, 1.05); cyl('prop', 4.4 * s, 30.4, 0.6, 1.05); cyl('prop', 25.4 * s, 29, 0.6, 1.05);
      box('lodge', ...X(18, 24), 56.4, 61, 5); cyl('pine', 27 * s, 52, 0.5, 6); cyl('pine', 12.4 * s, 61, 0.5, 6); cyl('pine', 22.4 * s, 46.6, 0.5, 6); box('fence', ...X(8, 14), 47.8, 48.2, 1.15); cyl('prop', 15.8 * s, 55, 0.6, 1.05); cyl('prop', 17 * s, 57.2, 0.6, 1.05); cyl('prop', 26 * s, 47, 0.6, 1.05); box('rock', ...X(3.4, 5.2), 44.8, 46.4, 1.7);
    });
    for (const s of [-1, 1]) for (const m of [-1, 1]) list.push({ kind: 'cap', shape: 'box', x: s * 37.7, z: m * 6, hx: 0.55, hz: 6, h: CRAG + 20, y0: -20, top: CRAG, bot: -20, side: 0 });
    cyl('cairn', 0, 23.4, 0.8, 1.9, on(HIGH, 1.9));
    // Lanterns along the cave walls
    const torches = [], seed = rng(9);
    for (let j = l; j < L; j++) for (let i = 1; i < W - 1; i++) {
      if (!hole[j * W + i]) continue; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (j + v) * W + i + u; if (hole[n] || top[n] === 0) continue; const x = i - w + 0.5 + u * 0.5, z = j - l + 0.5 + v * 0.5; if (seed() < 0.4 || torches.some((t) => Math.hypot(t.x - x, t.z - z) < 7.5)) continue; for (const m of [1, -1]) torches.push({ x, y: 2.4, z: z * m, nx: -u, nz: -v * m }); }
    }
    return new World({ id: 'mountain', w, l, spawnZ, ceil: 0, ground: (x, z) => (abyss(x, z) ? -60 : 0), abyss, list, up, stairs: D.stairs, torches, peak: { at, hollow, MID, HIGH, CRAG, LIP, CAVE, bridges }, perches: [[17.6, 13.4], [-17.6, 13.4], [0, 14], [7, 13.6], [-7, 13.6], [23, 13.6], [-23, 13.6]] });
  };

  // Walls with doorways. gaps: [middle, half width, height]. Shared by the Manor and the Harbor.
  function walls(box, kind, T, H) {
    return (along, at, a, b, gaps, base, more) => {
      base = base || 0; const put = (p, q, y0, y1, k) => { if (q - p < 0.05 || y1 - y0 < 0.05) return; const o = { ...more, wall: along }; if (along === 'x') box(k, p, q, at - T, at + T, y1 - y0, base + y0, o); else box(k, at - T, at + T, p, q, y1 - y0, base + y0, o); };
      let from = a; for (const [m, h, top] of (gaps || []).slice().sort((p, q) => p[0] - q[0])) { put(from, m - h, 0, H(base), kind); put(Math.max(a, m - h), m + h, top || 2.6, H(base), kind + 'top'); from = m + h; } put(from, b, 0, H(base), kind);
    };
  }

  // The Manor: a great house of two floors across the middle, hedge gardens on both sides, cellars underneath.
  // Hidden ways run through the thick walls between the ballroom and the wings, on both floors.
  BUILD.manor = function () {
    const w = 40, l = 64, spawnZ = 54, D = draft(w, l), { list, box, cyl, raise, sides } = D, UND = 3.7, ROOF = 7.6, T = 0.16;
    const wall = walls(box, 'mwall', T, (base) => (base ? ROOF - TOP : UND)), secrets = [];
    // Ground floor
    wall('x', 17 - T, -24, 24, [[0, 1.6, 2.9], [-19, 1.1], [19, 1.1]], 0, { out: 1 });
    wall('x', 8, -24 + T * 2, 24 - T * 2, [[0, 1.6, 2.9], [-20, 1.1], [20, 1.1]]);
    // Upper floor
    wall('x', 17 - T, -24, 24, [[0, 1.1], [-19, 1, 2.4], [19, 1, 2.4]], TOP, { out: 1 }); for (const x of [-19, 19]) box('msill', x - 1, x + 1, 17 - T * 2, 17, 0.95, TOP);
    wall('x', 8, -24 + T * 2, 24 - T * 2, [[-6, 1.1], [6, 1.1], [-20, 1.1], [20, 1.1]], TOP);
    sides((s, X) => {
      wall('z', s * (24 - T), 0, 17 - T * 2, [[0, 1.2, 2.7]], 0, { out: 1 }); wall('z', s * (24 - T), 0, 17 - T * 2, [], TOP, { out: 1 });
      for (const base of [0, TOP]) wall('z', s * 13, 8 + T, 17 - T * 2, [[14, 1.1]], base);
      // The hollow wall: in by the fireplace downstairs, out by a bookcase in the wing. Upstairs the other way round.
      const thick = (a, b, z0, z1, y0, y1) => box('mthick', ...X(a, b), z0, z1, y1 - y0, y0), IN = [13, 13.9], OUT = [15.1, 16];
      thick(...IN, 1.1, 4.1, 0, UND); thick(...IN, 0, 1.1, 2.6, UND); thick(...OUT, 0, 2.9, 0, UND); thick(...OUT, 2.9, 4.1, 2.6, UND); thick(13, 16, 4.1, 8 - T, 0, UND);
      thick(...OUT, 1.1, 4.1, TOP, ROOF); thick(...OUT, 0, 1.1, TOP + 2.6, ROOF); thick(...IN, 0, 2.9, TOP, ROOF); thick(...IN, 2.9, 4.1, TOP + 2.6, ROOF); thick(13, 16, 4.1, 8 - T, TOP, ROOF);
      secrets.push({ kind: 'hearth', x: 13 * s, z: 0, half: 1.1, y: 0, nx: -s }, { kind: 'case', x: 16 * s, z: 3.5, half: 0.6, y: 0, nx: s }, { kind: 'case', x: 16 * s, z: -3.5, half: 0.6, y: 0, nx: s });
      secrets.push({ kind: 'mirror', x: 16 * s, z: 0, half: 1.1, y: TOP, nx: s }, { kind: 'case', x: 13 * s, z: 3.5, half: 0.6, y: TOP, nx: -s }, { kind: 'case', x: 13 * s, z: -3.5, half: 0.6, y: TOP, nx: -s });
      // Floors: a gallery round the ballroom, the landing, the wings
      const floor = (a, b, z0, z1) => { box('mdeck', ...X(a, b), z0, z1, TOP - UND, UND); raise(...X(a, b), z0, z1, TOP); };
      floor(10, 13, 0, 8); floor(0, 10, 5, 8); floor(13, 24, 0, 17); floor(0, 13, 8, 9); floor(0, 13, 11, 17); floor(10, 13, 9, 11); floor(0, 1, 9, 11);
      D.stair(10 * s, -s, 9, 11, 10.01);
      const rail = (a, b, z0, z1) => box('mrail', ...X(a, b), z0, z1, 1, TOP);
      rail(9.9, 10, 1.2, 5); rail(1.2, 9.9, 4.9, 5); rail(3, 10, 8.9, 9); rail(3, 10, 11, 11.1); rail(10, 10.1, 9.1, 11);
      cyl('mpillar', 9.7 * s, 4.7, 0.3, UND); cyl('mpillar', 3.6 * s, 4.7, 0.3, UND);
      box('settee', ...X(5, 7.4), 1.7, 2.7, 1); cyl('urn', 11.6 * s, 15.6, 0.45, 1.3); cyl('urn', 2.9 * s, 15.9, 0.4, 1.3);
      // Bedrooms above
      box('bed', ...X(20.6, 23.4), 2.6, 5, 1, TOP); box('wardrobe', ...X(16.4, 17.6), 6, 7.6, 2.3, TOP); box('bed', ...X(20.8, 23.4), 10, 12.4, 1, TOP); box('mchest', ...X(14.4, 16.2), 9, 10, 1, TOP);
    });
    // The library in one wing, the dining hall in the other
    box('shelf', 18.4, 22, 4.7, 5.5, 2.6); box('mtable', 18.6, 21.4, -0.7, 0.7, 1); box('mtable', -21.4, -18.7, 0, 4.6, 1, 0, { long: 1 });
    box('counter', 21.6, 23.4, 10.4, 13.6, 1); box('mchest', 14, 15.6, 9.2, 10.2, 1);
    box('mroof', -24, 24, 0, 17, 0.4, ROOF);
    // The balcony over the front door
    box('mdeck', -4, 4, 17, 20, TOP - UND, UND, { porch: 1 }); raise(-4, 4, 17, 20, TOP); box('mrail', -4, 4, 19.88, 20, 1, TOP); for (const s of [1, -1]) cyl('mpillar', 3.6 * s, 19.5, 0.3, UND, { porch: 1 });
    // Gardens
    cyl('basin', 0, 29, 2.3, 0.85); cyl('nymph', 0, 29, 0.55, 3);
    sides((s, X) => {
      const hedge = (a, b, z0, z1, h) => box('hedge', ...X(a, b), z0, z1, h || 2.5);
      hedge(6, 13, 23, 24); hedge(13, 14, 23, 30); hedge(5, 6, 27, 33); hedge(5, 10, 33, 34); hedge(9, 10, 27, 30, 1.1); hedge(14, 18, 35, 36); hedge(18, 19, 24, 36); hedge(23, 32, 30, 31); hedge(23, 24, 31, 38); hedge(28, 29, 35, 41); hedge(8, 14, 39, 40); hedge(4, 8, 39, 40, 1.1); hedge(33, 37, 36, 37, 1.1); hedge(23, 28, 22, 23, 1.1);
      for (const [x, z] of [[3.4, 23.4], [16, 28], [21, 40], [26, 27], [35, 32]]) cyl('topiary', x * s, z, 0.7, 2.7); cyl('urn', 3.6 * s, 35.6, 0.45, 1.3); cyl('urn', 11.4 * s, 26.4, 0.45, 1.3); cyl('prop', 31.6 * s, 26, 0.6, 1.05);
      // Home, inside the gates
      box('mfence', ...X(9, 26), 45.8, 46.2, 1.5); box('lodgeh', ...X(18, 24), 56, 61.5, 6); cyl('oak', 27.5 * s, 51, 0.6, 7); cyl('oak', 11 * s, 60, 0.6, 7); cyl('oak', 34 * s, 58, 0.6, 7); cyl('prop', 12 * s, 50, 0.6, 1.05); cyl('prop', 16.4 * s, 57, 0.6, 1.05); cyl('urn', 6.6 * s, 46, 0.45, 1.3);
    });
    // East: a broken greenhouse. West: the coach house.
    for (const [a, b, z0, z1] of [[28, 28.3, 4, 8.6], [28, 28.3, 11.4, 16], [36.7, 37, 4, 16], [28.3, 31.2, 4, 4.3], [33.8, 36.7, 4, 4.3], [28.3, 31.2, 15.7, 16], [33.8, 36.7, 15.7, 16]]) box('gwall', a, b, z0, z1, 0.95); box('planter', 31.6, 33.4, 7, 13, 1);
    box('stable', -37.5, -29.5, 5, 13, 5.2); box('coach', -34, -31, 17.4, 19.2, 1.7); cyl('prop', -27.4, 6.4, 0.6, 1.05); cyl('oak', -36, 20.5, 0.6, 7); cyl('oak', 37, 20, 0.6, 7);
    const under = dig(w, l, list, spawnZ, [[-6, 0, 14, 0, 2], [3, 0, 3, 12, 3], [-6, 0, -6, 26, 2], [14, 0, 14, 26, 2], [-6, 14, 14, 14, 2], [-28, 26, 28, 26, 2]], [[-6, 0], [14, 0], [-6, 11], [-6, 14], [14, 14], [-6, 26], [14, 26], [-28, 26], [28, 26], [3, 14]], [[-20, 10], [22, 19], [8, 36], [-30, 34]]);
    return new World({ id: 'manor', w, l, spawnZ, ceil: 0, ground: () => 0, list, under, up: D.up, stairs: D.stairs, upstairs: true, secrets, inside: (x, z) => Math.abs(x) < 24 && Math.abs(z) < 17, perches: [[19, 15.4], [-19, 15.4], [2, 18.4], [-2, 18.4], [11.5, 1], [-11.5, 1]] });
  };

  // The Harbor: two quays joined by a stone mole, a long pier with a crane, and a pair of tall ships lashed bow to bow.
  // The water between is deep: whoever falls in has to swim to a ladder. A ferry crosses it by itself.
  BUILD.harbor = function () {
    const w = 42, l = 64, spawnZ = 54, D = draft(w, l), { list, box, cyl, raise, sides, up } = D, W = w * 2, L = l * 2, SEA = -2.6, UND = 3.7, QUAY = 26;
    const kind = (x, z) => {          // 0 water, 1 quay, 2 mole, 3 pier, 4 ship
      z = Math.abs(z); if (z > QUAY) return 1; if (x < -34) return 2;
      if ((Math.abs(x) < 9 && z < 9) || Math.abs(x) < 3 || (x > 3 && x < 14 && z > 10 && z < 13) || (x > 30 && x < 33 && z > 12) || (x > 28 && x < 35 && z > 12 && z < 17)) return 3;
      return x > 14 && x < 22 && z > 3 && z < 25 ? 4 : 0;
    };
    const map = new Uint8Array(W * L); for (let j = 0; j < L; j++) for (let i = 0; i < W; i++) map[j * W + i] = kind(i - w + 0.5, j - l + 0.5);
    const at = (x, z) => { const i = Math.floor(x + w), j = Math.floor(z + l); return i < 0 || j < 0 || i >= W || j >= L ? 1 : map[j * W + i]; }, water = (x, z) => at(x, z) === 0;
    // Everything solid at the waterline, gathered into few boxes
    for (const k of [1, 2, 3, 4]) {
      const used = new Uint8Array(W * L), ok = (i, j) => i < W && j < L && !used[j * W + i] && map[j * W + i] === k;
      for (let j = l; j < L; j++) for (let i = 0; i < W; i++) { if (!ok(i, j)) continue; let n = 1, m = 1; while (ok(i + n, j)) n++; for (;;) { let all = true; for (let q = 0; q < n; q++) if (!ok(i + q, j + m)) all = false; if (!all) break; m++; } for (let v = 0; v < m; v++) for (let u = 0; u < n; u++) used[(j + v) * W + i + u] = 1; box('bank', i - w, i - w + n, j - l, j - l + m, 5, -5); }
    }
    for (const o of list) if (o.kind === 'bank') { o.top = 0; o.bot = -5; }
    const ladders = []; for (const [x, z, nx, nz] of [[-29, QUAY, 0, -1], [-12, QUAY, 0, -1], [6, QUAY, 0, -1], [26, QUAY, 0, -1], [38, QUAY, 0, -1], [-34, 5.5, 1, 0], [-34, 17.5, 1, 0], [-3, 16.5, -1, 0], [3, 18.5, 1, 0], [-9, 4.5, -1, 0], [9, 4.5, 1, 0], [6, 9, 0, 1], [30, 21.5, -1, 0], [35, 14.5, 1, 0], [28, 14.5, -1, 0]]) for (const m of [1, -1]) ladders.push({ x: x + (nz ? 0.5 : 0), z: (z + (nx ? 0.01 : 0)) * m, nx, nz: nz * m });
    const wall = walls(box, 'wwall', 0.16, (base) => 7.1 - base);

    // A tall ship on each side: a hold at quay level, a deck above, a gangway up from the quay, and planks across to the other ship
    const hull = (x0, x1, z0, z1, h, base) => box('hull', x0, x1, z0, z1, h, base);
    hull(14, 14.4, 3, 10, 5.2); hull(14, 14.4, 13, 25, 5.2); hull(14, 14.4, 10, 13, 2.6, 2.6); hull(21.6, 22, 3, 25, 5.2);
    hull(14.4, 16.5, 3, 3.4, 5.2); hull(19.5, 21.6, 3, 3.4, 5.2); hull(16.5, 19.5, 3, 3.4, TOP); hull(14.4, 18, 24.6, 25, 5.2); hull(21, 21.6, 24.6, 25, 5.2); hull(18, 21, 24.6, 25, TOP);
    const deck = (x0, x1, z0, z1, name) => { box(name || 'sdeck', x0, x1, z0, z1, 0.5, UND); raise(Math.ceil(x0), Math.floor(x1), z0, z1, TOP); };
    deck(14, 19, 3, 25); deck(19, 21, 3, 8); deck(19, 21, 17, 25); deck(21, 22, 3, 25);
    for (let i = 0; i < 14; i++) box('pstep', 19, 21, 8 + i * 0.5, 8.5 + i * 0.5, 0.3 * (i + 1), 0, { along: 'z' }); box('sdeck', 19, 21, 15, 17, 0.4, TOP - 0.4);
    for (let z = 8.5; z < 17; z++) for (const x of [19.5, 20.5]) for (const m of [1, -1]) { const t = z - 8; up[Math.floor(z * m + l) * W + Math.floor(x + w)] = t > 7 ? TOP : 0.3 * (Math.floor(t) * 2 + 1.5); }
    for (const m of [1, -1]) D.stairs.push({ x: 20.01, z: 8 * m, dir: m, along: 'z' });
    for (const q of [[18.9, 19, 8, 15], [19, 21, 7.9, 8], [21, 21.1, 8, 15]]) box('srail', ...q, 1, TOP);
    cyl('mast', 17, 9.4, 0.35, 15); cyl('mast', 17, 18.6, 0.35, 13); box('cabin', 15.2, 17.4, 21.2, 24, 2.3, TOP); box('crate', 14.9, 16.3, 12.4, 13.8, 1.3, TOP); cyl('prop', 20.8, 5, 0.5, 1.05, { y0: TOP, top: TOP + 1.05, bot: TOP });
    box('crate', 14.9, 16.7, 15.6, 17.4, 1.8); cyl('prop', 18.6, 22.4, 0.6, 1.05); cyl('prop', 20.3, 23.4, 0.6, 1.05); box('crate', 15, 16.4, 4.6, 6, 1.4);
    box('gangplank', 16.5, 19.5, 0, 3, 0.2, TOP - 0.2); raise(17, 19, 0, 3, TOP);
    D.stair(29, -1, 26, 28, 27.01); box('plank', 18, 20, 25, 28, 0.4, TOP - 0.4); box('plank', 20, 21, 25, 26, 0.4, TOP - 0.4); raise(18, 20, 25, 28, TOP); raise(20, 21, 25, 26, TOP); box('srail', 18, 22, 27.9, 28, 1, TOP); box('srail', 17.9, 18, 25, 28, 1, TOP); cyl('post', 18.4, 27.6, 0.16, TOP - 0.4); cyl('post', 21.7, 27.6, 0.16, TOP - 0.4);

    // The pier with its crane, the mole with its lighthouse, and a fishing stage
    cyl('crane', -4, 0, 1.1, 6); box('crate', 5.6, 7.4, 5, 6.8, 1.8); cyl('prop', -7.4, 7.2, 0.6, 1.05); cyl('prop', 7.6, 2.4, 0.6, 1.05); box('crate', -2.6, -1, 13.4, 15, 1.6); cyl('prop', 2.2, 21.4, 0.5, 1.05);
    cyl('beacon', -39, 0, 2.2, 14); box('crate', -38.6, -36.8, 9.6, 11.4, 1.8); box('rock', -41.6, -39.6, 17, 19, 1.9); cyl('prop', -36, 21.4, 0.6, 1.05); box('crate', 29, 30.4, 15, 16.4, 1.4); cyl('prop', 34, 13.2, 0.5, 1.05);

    // Warehouses. The big one has a loft whose loading door looks out over the water.
    wall('x', 31.16, -30, -14, [[-22, 1.6, 3]]); wall('x', 40.84, -30, -14, [[-18, 1.2]]); wall('z', -29.84, 31.32, 40.68, [[36.5, 1.2]]); wall('z', -14.16, 31.32, 40.68, [[34, 1.2]]);
    for (const o of list) if (o.kind === 'wwall' && o.x < -25.5 && o.x > -28 && Math.abs(Math.abs(o.z) - 31.16) < 0.01) { o.x = -29.4; o.hx = 0.6; }          // room for the loading door
    box('wwall', -28.8, -27.2, 31, 31.32, TOP + 0.9, 0, { wall: 'x' }); box('wwalltop', -28.8, -27.2, 31, 31.32, 0.6, 6.5, { wall: 'x' }); box('wwall', -27.2, -23.6, 31, 31.32, 7.1, 0, { wall: 'x' });
    D.stair(-17, -1, 38, 40, 39.01); box('mdeck', -30, -26, 31.32, 40.68, 0.5, UND, { loft: 1 }); raise(-29, -26, 32, 40, TOP); box('srail', -26.1, -26, 31.4, 38, 1, TOP); box('wroof', -30.4, -13.6, 30.6, 41.4, 0.4, 7.1);
    box('crate', -21, -19, 34, 36, 1.9); box('crate', -28.6, -26.8, 37.6, 39.4, 1.8); cyl('prop', -16, 32.4, 0.6, 1.05);
    for (const [a, b, c, d, g] of [['x', 32.16, 5, 19, [[12, 1.6, 2.9]]], ['x', 41.84, 5, 19, [[9, 1.2]]], ['z', 5.16, 32.32, 41.68, [[37.5, 1.2]]], ['z', 18.84, 32.32, 41.68, [[36.5, 1.2]]]]) wall(a, b, c, d, g, 0, { low: 1 }); box('wroof', 4.6, 19.4, 31.6, 42.4, 0.4, 7.1);
    box('crate', 8, 10, 34.6, 36.6, 1.9); box('crate', 14, 15.8, 37.6, 39.4, 1.8); cyl('prop', 17, 34, 0.6, 1.05);
    box('tavern', 26, 34, 33, 41, 6);
    box('stall', -9.8, -6.2, 29, 30.6, 1.05); box('cap', -9.8, -6.2, 28.9, 30.7, 0.3, 2.6); cyl('prop', -4.6, 32, 0.6, 1.05); box('crate', 6.8, 8.6, 27.6, 29.2, 1.6); cyl('prop', 31, 30, 0.6, 1.05); cyl('prop', -36, 30, 0.6, 1.05); box('crate', -38, -36, 36, 38, 1.9); cyl('lamp', 0, 34, 0.16, 3.4); box('crate', 36.4, 38.2, 35, 36.8, 1.8); cyl('prop', -11.6, 43.4, 0.6, 1.05); cyl('prop', 22.6, 43, 0.6, 1.05);
    sides((s, X) => { box('boat', ...X(9, 13.4), 46.4, 48.2, 1.2); box('cottage', ...X(20, 27), 55, 61, 6); cyl('prop', 12 * s, 57, 0.6, 1.05); cyl('prop', 16.8 * s, 51.4, 0.6, 1.05); box('boat', ...X(30.4, 34.8), 48, 49.8, 1.2); cyl('lamp', 7 * s, 44, 0.16, 3.4); });

    // Where the moving things are at a given time. The ferry waits at each quay; the crane swings its load to and fro.
    const reach = QUAY - 3.3, sail = 17, wait = 5, lap = (sail + wait) * 2, ease = (t) => t * t * (3 - 2 * t);
    const ferry = (t) => { const u = ((t + sail / 2) % lap + lap) % lap; return u < sail ? reach * (1 - 2 * ease(u / sail)) : u < sail + wait ? -reach : u < sail * 2 + wait ? reach * (2 * ease((u - sail - wait) / sail) - 1) : reach; };
    const movers = (t) => { const a = 1.25 * Math.sin(t * Math.PI * 2 / 15); return [{ kind: 'ferry', x: -18, z: ferry(t), hx: 1.7, hz: 3.2, top: 0, bot: -3 }, { kind: 'load', x: -4 + 7 * Math.cos(a), z: 7 * Math.sin(a), hx: 0.95, hz: 0.95, top: 2.25, bot: 0.35, knock: true, swing: a }]; };
    return new World({ id: 'harbor', w, l, spawnZ, ceil: 0, ground: (x, z) => (water(x, z) ? SEA : 0), water, SEA, list, up, stairs: D.stairs, ladders, movers, shore: { at, QUAY }, perches: [[-28, 32.5], [15.5, 8], [18.5, 23], [20.5, 23], [-28, 32.5]] });
  };

  // The Temple: a walled desert temple between two courtyards. Inside, a roofed hall with a deep sacred pool, a gallery round it and a
  // bridge high above; dark wings on both sides. Upper ways run on over the colonnades to the gates. West of it a chasm, east an oasis,
  // and a tomb underneath.
  BUILD.temple = function () {
    const w = 40, l = 66, spawnZ = 55, D = draft(w, l), { list, box, cyl, raise, sides } = D, SEA = -2.6, UND = 3.7, HALL = 9, WING = 5.2, T = 0.3, LIP = 4.5;
    // The pool, parted by a causeway with a round shrine in the middle
    const causeway = (x, z) => Math.abs(x) < 2 || Math.hypot(x, z) < 3.6, water = (x, z) => Math.abs(x) < 8 && Math.abs(z) < 8 && !causeway(Math.floor(x) + 0.5, Math.floor(z) + 0.5);
    const rim = (x0, x1, z0, z1) => { box('basinwall', x0, x1, z0, z1, 5, -5); }; rim(-9, 9, 8, 9); for (const s of [1, -1]) rim(...(s > 0 ? [8, 9] : [-9, -8]), 0, 8);
    for (let z = 0; z < 8; z++) { let q = 2; while (causeway(q + 0.5, z + 0.5)) q++; rim(-q, q, z, z + 1); }
    for (const o of list) if (o.kind === 'basinwall') { o.top = 0; o.bot = -5; }
    const ladders = []; for (const [x, z, nx, nz] of [[2, 5.5, 1, 0], [-2, 5.5, -1, 0], [8, 3.5, -1, 0], [-8, 3.5, 1, 0], [5, 8, 0, -1], [-5, 8, 0, -1]]) for (const m of [1, -1]) ladders.push({ x: x + (nz ? 0.5 : 0), z: (z + (nx ? 0.01 : 0)) * m, nx, nz: nz * m });
    // The chasm, crossed by a broad stone bridge and a narrower one
    const crossing = (x) => (x > -29 && x < -25) || (x > -37 && x < -34), abyss = (x, z) => x < -24 && Math.abs(z) < 4 && !crossing(x);
    box('brink', -w, -24, 4, 5.4, 60, -60); box('brink', -24, -22.6, -5.4, 5.4, 60, -60); for (const o of list) if (o.kind === 'brink') { o.top = 0; o.bot = -60; }
    for (const [a, b, deep] of [[-29, -25, 1.4], [-37, -34, 0.9]]) list.push({ kind: 'span', shape: 'box', x: (a + b) / 2, z: 0, hx: (b - a) / 2, hz: 4, h: deep, y0: -deep, top: 0, bot: -deep, side: 0 });

    const wall = (h) => walls(box, 'twall', T, () => h), high = wall(HALL), low = wall(WING);
    sides((s, X) => {
      // The great hall and its facade
      high('z', s * 13, 0, 22 - T * 2, [[4, 1.3, 2.8], [15, 1.3, 2.8]]);
      const face = (a, b, y0, y1, k) => box(k || 'twall', ...X(a, b), 22 - T * 2, 22, y1 - y0, y0, { wall: 'x', out: 1 });
      face(2.4, 10.3, 0, HALL); face(10.3, 12.7, 0, TOP); face(10.3, 12.7, TOP + 2.6, HALL, 'twalltop'); face(12.7, 13.3, 0, HALL);
      low('x', 22 - T, ...X(13.3, 24), [[18.5 * s, 1.4, 2.8]], 0, { out: 1 }); low('z', s * (24 - T), 0, 22 - T * 2, [[10, 1.4, 2.8]], 0, { out: 1 }); low('x', 11.6, ...X(13.3, 23.4), [[17 * s, 1.3, 2.8]]);
      // The gallery round the hall and on, over the colonnade of the forecourt, to the gate
      const floor = (a, b, z0, z1, n) => { box(n || 'tdeck', ...X(a, b), z0, z1, TOP - UND, UND); raise(...X(a, b), z0, z1, TOP); };
      floor(10, 12.7, 0, 17); floor(12, 12.7, 17, 19); floor(10, 12.7, 19, 22 - T * 2); raise(...X(10, 13), 0, 22, TOP); floor(10, 13, 22, 31); floor(12, 13, 31, 33); floor(10, 13, 33, 34);
      D.stair(3 * s, s, 17, 19, 18); D.stair(3 * s, s, 31, 33, 32);
      const rail = (a, b, z0, z1) => box('trail', ...X(a, b), z0, z1, 0.95, TOP); rail(9.95, 10.15, 5, 13); rail(12.8, 13, 23, 33); rail(9.95, 10.15, 24, 29); rail(4, 10, 16.8, 17); rail(4, 9.9, 33, 33.2);
      for (const z of [3.2, 8.2, 13.2]) cyl('tpillar', 9.6 * s, z, 0.42, UND, { short: 1 }); for (const [x, z] of [[5.6, 12.6], [5.6, 20], [1.8, 60]].slice(0, 2)) cyl('tpillar', x * s, z, 0.75, HALL);
      for (const z of [23.6, 26.8, 30]) cyl('tpillar', 10.5 * s, z, 0.42, UND, { short: 1, open: 1 });
      // Pylons and the gate between them
      box('pylon', ...X(3, 13), 34, 37, TOP); raise(...X(3, 13), 34, 37, TOP); box('trail', ...X(3, 13), 36.75, 37, 0.95, TOP, { crown: 1 }); box('pylon', ...X(13, 18), 33.4, 38, 12, 0, { tall: 1 });
      low('x', 35.4, ...X(18, 24), [[21 * s, 1.3, 2.8]], 0, { out: 1 }); low('z', s * (24 - T), 22, 35.1, [[27.5, 1.5, 2.8]], 0, { out: 1 });
      // Tombs and stores in the wings, jars and statues in the forecourt
      box('coffin', ...X(17.4, 19), 5, 7.8, 1.15); box('coffin', ...X(20.6, 22.2), 14.4, 17.2, 1.15); cyl('tstatue', 22 * s, 3, 0.65, 3.2); cyl('urn', 14.4 * s, 9.8, 0.45, 1.3); cyl('urn', 15.4 * s, 10.4, 0.4, 1.2); cyl('urn', 14.6 * s, 20.4, 0.45, 1.3); cyl('prop', 22.4 * s, 20, 0.6, 1.05);
      box('coffin', ...X(16.4, 19.2), 25.6, 27.2, 1.15); cyl('tstatue', 7.4 * s, 24, 0.7, 3.4); cyl('urn', 14.6 * s, 31.6, 0.45, 1.3); cyl('palm', 20.6 * s, 31, 0.4, 7); box('tblock', ...X(5, 6.8), 27.4, 29, 1.4);
      // The courtyard at home
      cyl('obelisk', 9 * s, 43, 0.85, 10); box('sphinx', ...X(12.4, 14.4), 45.4, 50, 0.35); box('cap', ...X(12.75, 14.05), 45.7, 49.2, 1.65); box('sphinx', ...X(4.4, 6), 39.4, 42, 0.32, 0, { small: 1 }); box('cap', ...X(4.7, 5.7), 39.6, 41.6, 1.25);
      box('mudhouse', ...X(20, 27), 55, 61, 4.6); box('mudhouse', ...X(30.5, 36.5), 47, 52, 4.2); cyl('palm', 17.4 * s, 57, 0.4, 7); cyl('palm', 15 * s, 62, 0.4, 7); cyl('palm', 28.6 * s, 45.4, 0.4, 7); cyl('palm', 33 * s, 58, 0.4, 7);
      cyl('prop', 18.6 * s, 52, 0.6, 1.05); cyl('urn', 28.2 * s, 57.6, 0.45, 1.3); cyl('urn', 28.4 * s, 58.7, 0.4, 1.2); cyl('prop', 11.6 * s, 59.4, 0.6, 1.05); box('tblock', ...X(19.6, 21.4), 40.4, 42, 1.5); box('rock', ...X(30, 32), 38.6, 40.4, 1.9);
    });
    // Over the gate, and over the pool
    box('tdeck', -3, 3, 34, 37, 0.5, UND); raise(-3, 3, 34, 37, TOP); box('trail', -3, 3, 36.75, 37, 0.95, TOP, { crown: 1 });
    box('tdeck', -10, 10, -2, 2, 0.5, UND, { over: 1 }); raise(-10, 10, 0, 2, TOP); cyl('shrine', 0, 0, 1.15, 1.6);
    box('twalltop', -2.4, 2.4, 22 - T * 2, 22, HALL - 4.4, 4.4, { wall: 'x', out: 1 });
    // Roofs. The hall is open to the sky above the pool.
    box('troof', -13.3, 13.3, 4.7, 22, 0.6, HALL); for (const s of [1, -1]) { box('troof', ...(s > 0 ? [4.7, 13.3] : [-13.3, -4.7]), 0, 4.7, 0.6, HALL); box('troof', ...(s > 0 ? [13.3, 24] : [-24, -13.3]), 0, 22, 0.5, WING, { wing: 1 }); }
    // East: the oasis. West: broken columns on the brink.
    for (const [x, z] of [[27.4, 6], [35.6, 3], [37, 13], [30.6, 19], [27, 31]]) cyl('palm', x, z, 0.4, 7); box('rock', 32.4, 34.6, 7.6, 9.6, 1.9); box('tblock', 28.6, 30.4, 12.4, 14, 1.4); cyl('tstatue', 31, 0, 0.9, 4.2); cyl('prop', 36.6, 24, 0.6, 1.05); box('rock', 34, 36.4, 29, 31, 1.8);
    for (const [x, z, h] of [[-31.5, 6.4, 5.2], [-26.4, 14.6, 1.5], [-36.4, 16, 5.2]]) cyl('stump', x, z, 0.75, h); box('drum', -33, -28.6, 20.2, 21.6, 1.4); box('rock', -37.6, -35.6, 22.4, 24.4, 1.9); cyl('palm', -28, 30, 0.4, 7); cyl('prop', -36, 32, 0.6, 1.05); box('tblock', -30.4, -28.6, 23.8, 25.4, 1.5);
    const torches = []; for (const m of [1, -1]) for (const s of [1, -1]) for (const [x, y, z, nx, nz] of [[12.7, 2.6, 9.4, -1, 0], [12.7, 2.6, 19.8, -1, 0], [13.3, 2.6, 8, 1, 0], [23.4, 2.6, 6, -1, 0], [23.4, 2.6, 16.2, -1, 0], [13.3, 2.6, 18.6, 1, 0], [6.4, 3, 21.4, 0, -1], [12.7, 6.6, 6, -1, 0], [12.7, 6.6, 14, -1, 0], [6, 3, 22, 0, 1], [22, 2.8, 22, 0, 1], [5, 2.8, 37, 0, 1], [15.5, 3.4, 38, 0, 1], [24, 2.8, 13, 1, 0]]) torches.push({ x: x * s, y, z: z * m, nx: nx * s, nz: nz * m });
    const under = dig(w, l, list, spawnZ, [[-16, 0, -16, 26, 2], [11, 0, 11, 26, 2], [-28, 26, 30, 26, 2], [-1, 26, 1, 26, 4]], [[-16, 0], [11, 0], [-16, 13], [11, 13], [-16, 26], [11, 26], [-28, 26], [30, 26], [0, 26]], [[15, 40, 'z', -1], [-15, 40, 'z', -1], [32, 13, 'z', 1], [-32, 11, 'z', 1]]);
    return new World({ id: 'temple', w, l, spawnZ, ceil: 0, ground: (x, z) => (abyss(x, z) ? -60 : water(x, z) ? SEA : 0), abyss, water, SEA, list, under, up: D.up, stairs: D.stairs, ladders, torches, upstairs: true, inside: (x, z) => Math.abs(x) < 24 && Math.abs(z) < 22, chasm: { crossing, LIP: 4 }, perches: [[11.5, 24], [-11.5, 24], [2, 35.5], [-2, 35.5], [11.5, 6], [-11.5, 6], [6, 1], [-6, 1]] });
  };
})(typeof window !== 'undefined' ? window : globalThis);
