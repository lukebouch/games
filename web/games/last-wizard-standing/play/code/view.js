/* Everything you see in 3D: world, characters, nameplates, weapons, effects.
 * Reads the match state and its events; never changes the rules. */
(function (root) {
  'use strict';
  const { RULES, EYE, DEEP, getWorld, rng } = root.G;
  const T3 = THREE, V = (x, y, z) => new T3.Vector3(x, y, z);

  // One entry for each people. ui: names and marks; blood: health; magic, glow: their spells; well: their Wellspring; soul: dots over a wizard; tall: how high names float, for wizards and soldiers
  const c3 = (dim) => new THREE.Color(dim);
  const TEAM = [
    { ui: '#8ed2f7', blood: '#4db4f2', magic: '#39b6ff', glow: 0x9fe4ff, well: 0x9fe4ff, soul: '#4fc3ff', hit: '#ffb0a0', boom: '#58c4ff', fog: ['#5d7f9a', '#a9c4d8', '#4a5a72'], lamp: '#ffb35c', tall: [2.85, 2.55], gem: { hue: ['#1c7fc4', '#54c1f5', '#a9e6ff'], edge: '#e8faff', dim: c3('#2a86c9'), halo: 0x9fe4ff } },
    { ui: '#c79bf5', blood: '#a56be0', magic: '#ff5cbc', glow: 0xff9ad8, well: 0xff7cc8, soul: '#ff7fcb', hit: '#d9ffb8', boom: '#ff8ad2', fog: ['#9a5f80', '#d8a9c6', '#6a4a62'], lamp: '#ff9ed4', tall: [2.45, 2.35], gem: { hue: ['#c4307f', '#ff6fbd', '#ffb8e0'], edge: '#fff0f8', dim: c3('#b8407f'), halo: 0xff9ad8 } },
    { ui: '#86dd7c', blood: '#4fbb55', magic: '#58e81e', glow: 0x86ff4a, well: 0x86ff4a, soul: '#6dff2e', hit: '#c9ffd8', boom: '#7dff3a', fog: ['#4c6a45', '#8fb07c', '#39423c'], lamp: '#8dff63', tall: [2.95, 2.5], gem: { hue: ['#2f9a1c', '#6fe236', '#a8ff74'], edge: '#e2ffcf', dim: c3('#3f9a28'), halo: 0x86ff4a } },
    { ui: '#ffd93b', blood: '#f2b70c', magic: '#ffd21c', glow: 0xffe45c, well: 0xffcf1f, soul: '#ffe75a', hit: '#b8d4ff', boom: '#ffe25a', fog: ['#8f7a4a', '#d6c48c', '#5c4f38'], lamp: '#ffcf4a', tall: [2.4, 2.2], gem: { hue: ['#c98a0c', '#ffd026', '#fff08a'], edge: '#fffbe0', dim: c3('#b98a1c'), halo: 0xffe45c } },
    { ui: '#e2352c', blood: '#e2352c', magic: '#ff2f26', glow: 0xff6a58, well: 0xff3524, soul: '#ff5a4c', hit: '#ffb0a0', boom: '#ff6a50', fog: ['#8a4a42', '#c98f84', '#4f3330'], lamp: '#ff5a42', tall: [2.3, 2.2], gem: { hue: ['#a5130f', '#ff3a2e', '#ff9080'], edge: '#ffe4de', dim: c3('#a8241c'), halo: 0xff6a58 } },
  ];
  TEAM.forEach((t, i) => { t.name = root.G.FOLK[i].name; t.one = root.G.FOLK[i].one; });
  let KD = [0, 1];                             // which people each side is, in the match on screen
  // 24 x 24 symbols, shared by nameplates and the HUD
  const ICONS = {
    wizard: 'M12 0.4 L17.5 14.3 H6.5 Z M3 15.7 H21 V18.7 H3 Z M12 19.4 L14.25 21.65 L12 23.9 L9.75 21.65 Z',
    warrior: 'M5 0.8 L7 3.6 V14.4 H9 V16.8 H6.2 V20.2 A1.7 1.7 0 1 1 3.8 20.2 V16.8 H1 V14.4 H3 V3.6 Z M16.8 4 L23.2 6.4 V12 C23.2 16.6 20.6 19.8 16.8 21.6 C13 19.8 10.4 16.6 10.4 12 V6.4 Z M16.8 9.6 A2.4 2.4 0 1 0 16.8 14.4 A2.4 2.4 0 1 0 16.8 9.6 Z',
    hunter: 'M2.5 7.7 Q13.0 1.8 17.6 6.4 Q22.2 11.0 16.3 21.5 L14.8 20.0 Q19.4 11.8 15.8 8.2 Q12.2 4.6 4.0 9.2 Z M2.3 9.2 L3.1 8.4 L15.6 20.9 L14.8 21.7 Z M4.8 18.0 L16.7 6.1 L17.9 7.3 L6.0 19.2 Z M14.2 4.5 L20.3 3.7 L19.5 9.8 Z M1.2 18.3 L3.5 16.1 L6.8 16.0 L8.0 17.2 L7.9 20.5 L5.7 22.8 L4.9 19.1 Z',
    assassin: 'M8.4 12.1 L12.5 7.2 Q16.2 3.5 21.6 3.7 Q20.2 12.1 12.3 15.7 Z M5.9 10.9 L13.1 17.4 L11.7 19.0 L4.5 12.5 Z M6.4 15.3 L9.0 17.7 L5.1 22.0 L2.5 19.6 Z',
  };

  root.FOLKART = {};                           // elves, dwarfs and goblins: see folk.js

  // ---- Low-poly kit: many shapes merged into one mesh with painted faces ----
  const _m = new T3.Matrix4(), _q = new T3.Quaternion(), _e = new T3.Euler(), _c = new T3.Color();
  const WHITE = [1, 1, 1];
  // Every source shape as a plain list of triangles with its size, worked out once
  // A stone with worn corners: the twelve flat sides of a dodecahedron melted into one another, a little uneven. fine: how many faces
  const SIDES = (() => { const t = (1 + Math.sqrt(5)) / 2, k = Math.hypot(1, t), out = []; for (const a of [-1, 1]) for (const b of [-1, 1]) out.push([0, a / k, b * t / k], [a / k, b * t / k, 0], [b * t / k, 0, a / k]); return out; })();
  const stoneOf = (fine) => { const p = new T3.IcosahedronGeometry(1, fine).attributes.position.array.slice(); for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; let sum = 0; for (const s of SIDES) { const d = x * s[0] + y * s[1] + z * s[2]; if (d > 0) sum += Math.pow(d, 14); } const r = 0.835 / Math.pow(sum, 1 / 14) + 0.03 * Math.sin(x * 5.1 + y * 3.3) * Math.sin(z * 4.7 - y * 2.9); p[i] = x * r; p[i + 1] = y * r; p[i + 2] = z * r; } return p; };
  let stones = null; const pebbles = () => stones || (stones = [[1, 0.06], [2, 0.028], [4, 0]].map(([k, far]) => { const p = stoneOf(k); return { p, n: soften(p, -1), far }; }));
  const raws = new WeakMap(), rawOf = (geo) => {
    const P = geo.attributes.position.array; let q = raws.get(geo); if (q && q.P === P) return q; const I = geo.index && geo.index.array; let p = P;
    if (I) { p = new Float32Array(I.length * 3); for (let i = 0, o = 0; i < I.length; i++) { const k = I[i] * 3; p[o++] = P[k]; p[o++] = P[k + 1]; p[o++] = P[k + 2]; } }
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.length; i += 3) for (let a = 0; a < 3; a++) { const v = p[i + a]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
    raws.set(geo, q = { P, p, lo, hi, sharp: geo.userData.sharp, smooth: null }); q.geo = geo; if (geo.type === 'DodecahedronGeometry') q.smooth = pebbles(); return q;
  };
  // ---- Rounding. Shapes are built from few faces; here each gets soft normals, kept crisp where faces meet at more than about 78 degrees,
  // and finer faces wherever it bends, so that its outline is round as well. Every edge is bent the same way from both sides, so nothing comes apart.
  const CREASE = 0.2, weld = (p, n) => {          // which corners lie in the same place
    const at = new Map(), id = new Int32Array(n); let size = 1e-9; for (let i = 0; i < p.length; i++) { const a = Math.abs(p[i]); if (a > size) size = a; } const k = 20000 / size; for (let i = 0; i < n; i++) { const key = (Math.round(p[i * 3] * k) + 32768) * 4294967296 + (Math.round(p[i * 3 + 1] * k) + 32768) * 65536 + Math.round(p[i * 3 + 2] * k) + 32768; let v = at.get(key); if (v === undefined) at.set(key, v = at.size); id[i] = v; } return [id, at.size];
  };
  function soften(p, crease) {
    const n = p.length / 3, [id, m] = weld(p, n), F = new Float32Array(n), N = new Float32Array(n * 3), first = new Int32Array(m).fill(-1), next = new Int32Array(n);
    for (let i = 0; i < n * 3; i += 9) { const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2], a = uy * vz - uz * vy, b = uz * vx - ux * vz, c = ux * vy - uy * vx; F[i / 3] = a; F[i / 3 + 1] = b; F[i / 3 + 2] = c; }
    const L = new Float32Array(n / 3); for (let f = 0; f < n / 3; f++) { const l = Math.hypot(F[f * 3], F[f * 3 + 1], F[f * 3 + 2]) || 1e-12; L[f] = l; F[f * 3] /= l; F[f * 3 + 1] /= l; F[f * 3 + 2] /= l; }
    for (let i = 0; i < n; i++) { next[i] = first[id[i]]; first[id[i]] = i; }
    const wide = new Float32Array(n); for (let f = 0; f < n / 3; f++) for (let v = 0; v < 3; v++) { const a = (f * 3 + v) * 3, b = (f * 3 + (v + 1) % 3) * 3, c = (f * 3 + (v + 2) % 3) * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; wide[f * 3 + v] = Math.atan2(L[f], ux * vx + uy * vy + uz * vz); }
    for (let i = 0; i < n; i++) { const f = i / 3 | 0, x = F[f * 3], y = F[f * 3 + 1], z = F[f * 3 + 2]; let a = 0, b = 0, c = 0; for (let j = first[id[i]]; j >= 0; j = next[j]) { const g = (j / 3 | 0) * 3; if (F[g] * x + F[g + 1] * y + F[g + 2] * z > crease) { const w = wide[j]; a += F[g] * w; b += F[g + 1] * w; c += F[g + 2] * w; } } const l = Math.hypot(a, b, c); if (l < 1e-9) { N[i * 3] = x; N[i * 3 + 1] = y; N[i * 3 + 2] = z; } else { N[i * 3] = a / l; N[i * 3 + 1] = b / l; N[i * 3 + 2] = c / l; } }
    return N;
  }
  // One finer step: edges that bend are split in the middle, which moves out onto the curve. far: the most any point moved
  function finer(p, N) {
    const n = p.length / 3, [id] = weld(p, n), E = new Map(), mid = new Array(n); let far = 0;
    for (let i = 0; i < n; i++) {
      const j = i % 3 === 2 ? i - 2 : i + 1, a = i * 3, b = j * 3, ex = p[b] - p[a], ey = p[b + 1] - p[a + 1], ez = p[b + 2] - p[a + 2], w0 = ex * N[a] + ey * N[a + 1] + ez * N[a + 2], w1 = -(ex * N[b] + ey * N[b + 1] + ez * N[b + 2]), d = [-(w0 * N[a] + w1 * N[b]) / 8, -(w0 * N[a + 1] + w1 * N[b + 1]) / 8, -(w0 * N[a + 2] + w1 * N[b + 2]) / 8];
      const u = id[i], v = id[j], key = u < v ? u * 1048576 + v : v * 1048576 + u; let e = E.get(key); if (!e) E.set(key, e = { d, n: 1, i, l: Math.hypot(ex, ey, ez), cut: false }); else { e.n++; if (e.n === 2) { const k = e.i * 3, k2 = (e.i % 3 === 2 ? e.i - 2 : e.i + 1) * 3, same = N[k] * N[b] + N[k + 1] * N[b + 1] + N[k + 2] * N[b + 2] > 0.995 && N[k2] * N[a] + N[k2 + 1] * N[a + 1] + N[k2 + 2] * N[a + 2] > 0.995; if (!same) e.d = [e.d[0] + d[0], e.d[1] + d[1], e.d[2] + d[2]]; } } mid[i] = e;
    }
    for (const e of E.values()) { const q = Math.hypot(e.d[0], e.d[1], e.d[2]); e.cut = q > e.l * 0.014; if (e.cut && q > far) far = q; }
    const P2 = [], N2 = [], put = (c) => { P2.push(c[0], c[1], c[2]); N2.push(c[3], c[4], c[5]); };
    for (let f = 0; f < n; f += 3) {
      const C = [], M = []; for (let v = 0; v < 3; v++) { const i = f + v, a = i * 3; C.push([p[a], p[a + 1], p[a + 2], N[a], N[a + 1], N[a + 2]]); }
      for (let v = 0; v < 3; v++) { const e = mid[f + v]; if (!e.cut) { M.push(null); continue; } const A = C[v], B = C[(v + 1) % 3], ex = B[0] - A[0], ey = B[1] - A[1], ez = B[2] - A[2], sx = A[3] + B[3], sy = A[4] + B[4], sz = A[5] + B[5], t = 2 * (ex * sx + ey * sy + ez * sz) / (ex * ex + ey * ey + ez * ez || 1); let x = sx - t * ex * 0.5, y = sy - t * ey * 0.5, z = sz - t * ez * 0.5; const l = Math.hypot(x, y, z) || 1; M.push([(A[0] + B[0]) / 2 + e.d[0], (A[1] + B[1]) / 2 + e.d[1], (A[2] + B[2]) / 2 + e.d[2], x / l, y / l, z / l]); }
      const k = (M[0] ? 1 : 0) + (M[1] ? 1 : 0) + (M[2] ? 1 : 0); if (!k) { C.forEach(put); continue; }
      if (k === 3) { for (const t of [C[0], M[0], M[2], M[0], C[1], M[1], M[2], M[1], C[2], M[0], M[1], M[2]]) put(t); continue; }
      if (k === 1) { const v = M.findIndex((m) => m), A = C[v], B = C[(v + 1) % 3], D = C[(v + 2) % 3], m = M[v]; for (const t of [A, m, D, m, B, D]) put(t); continue; }
      const v = M.findIndex((m) => !m), A = C[v], B = C[(v + 1) % 3], D = C[(v + 2) % 3], m = M[(v + 1) % 3], q = M[(v + 2) % 3]; for (const t of [A, B, m, A, m, q, q, m, D]) put(t);
    }
    return { p: new Float32Array(P2), n: new Float32Array(N2), far };
  }
  // Before rounding, corners are drawn in by as much as the sides are about to bulge. The round shape then just touches the flat sides of the old one, and whatever was pinned to those stays in sight
  function drawnIn(p, N, much) {
    const n = p.length / 3, [id, m] = weld(p, n), groups = Array.from({ length: m }, () => []), at = new Int32Array(n), short = new Float32Array(m).fill(1e9);
    for (let i = 0; i < n; i++) { const G = groups[id[i]], a = i * 3; let k = G.findIndex((g) => g.n[0] * N[a] + g.n[1] * N[a + 1] + g.n[2] * N[a + 2] > 0.999); if (k < 0) { k = G.length; G.push({ n: [N[a], N[a + 1], N[a + 2]], s: 0 }); } at[i] = k; }
    for (let i = 0; i < n; i++) { const j = i % 3 === 2 ? i - 2 : i + 1, a = i * 3, b = j * 3, ex = p[b] - p[a], ey = p[b + 1] - p[a + 1], ez = p[b + 2] - p[a + 2], w0 = ex * N[a] + ey * N[a + 1] + ez * N[a + 2], w1 = -(ex * N[b] + ey * N[b + 1] + ez * N[b + 2]), l = Math.hypot(ex, ey, ez); for (const v of [i, j]) { const g = groups[id[v]][at[v]], s = -(w0 + w1) / 8 * 1.12; if (Math.abs(s) > Math.abs(g.s)) g.s = s; if (l > 1e-6 && l < short[id[v]]) short[id[v]] = l; } }
    const D = new Float32Array(m * 3); for (let v = 0; v < m; v++) { const G = groups[v], k = G.length > 3 ? 1 / G.length : 1; let x = 0, y = 0, z = 0; for (const g of G) { x -= g.n[0] * g.s * k * much; y -= g.n[1] * g.s * k * much; z -= g.n[2] * g.s * k * much; } const l = Math.hypot(x, y, z), c = l > short[v] * 0.3 ? short[v] * 0.3 / l : 1; D[v * 3] = x * c; D[v * 3 + 1] = y * c; D[v * 3 + 2] = z * c; }
    const q = new Float32Array(p.length); for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) q[i * 3 + a] = p[i * 3 + a] + D[id[i] * 3 + a]; return q;
  }
  // Cylinders and cones are simply made again with more sides
  function turned(geo, map) {
    const a = geo.parameters; if (!a || (geo.type !== 'CylinderGeometry' && geo.type !== 'ConeGeometry') || a.radialSegments < 5) return null; const r0 = geo.type === 'ConeGeometry' ? 0 : a.radiusTop, r1 = geo.type === 'ConeGeometry' ? a.radius : a.radiusBottom, n = a.radialSegments, turn = a.thetaLength / TAU0, make = (k, f) => new T3.CylinderGeometry(r0 * f, r1 * f, a.height, k, a.heightSegments, a.openEnded, a.thetaStart, a.thetaLength);
    const P = geo.attributes.position.array, Q = make(n, 1).attributes.position.array; if (P.length !== Q.length) return null; for (let i = 0; i < P.length; i++) if (Math.abs(P[i] - Q[i]) > 1e-5) return null;
    const S = [], f = Math.cos(Math.PI / n * turn), r = Math.max(r0, r1); for (let k = Math.max(8, n), i = 0; i < 4; k *= 2, i++) S.push({ k, far: i === 3 ? 0 : r * (1 - Math.cos(Math.PI / k * turn)), f: n < 8 || map ? (1 + f) / 2 : f });
    return S.map((s) => ({ far: s.far, get p() { this.make(); return this.p; }, get n() { this.make(); return this.n; }, make() { const o = make(s.k, s.f), I = o.index.array, P = o.attributes.position.array, N = o.attributes.normal.array, p = [], n = []; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3; if (Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]) < 1e-7 || Math.hypot(P[a] - P[c], P[a + 1] - P[c + 1], P[a + 2] - P[c + 2]) < 1e-7 || Math.hypot(P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2]) < 1e-7) continue; for (const q of [a, b, c]) { p.push(P[q], P[q + 1], P[q + 2]); n.push(N[q], N[q + 1], N[q + 2]); } } Object.defineProperty(this, 'p', { value: new Float32Array(p) }); Object.defineProperty(this, 'n', { value: new Float32Array(n) }); } }));
  }
  const TAU0 = Math.PI * 2;
  // A shape as fine as its size calls for. limits: how far, in meters, an outline may miss the curve before the next step is worth it
  const CLOSE = [0.00035, 0.0006, 0.0008], FINE = [0.0016, 0.0024], BROAD = [0.061, 0.12];
  function rounded(g, size, limits) {
    const map = limits === BROAD; if (map) { let o = g.forMap; if (!o) { o = g.forMap = Object.create(g); o.smooth = g.geo.type === 'DodecahedronGeometry' ? g.smooth : null; } g = o; }
    if (limits === BROAD && g.geo.type === 'BufferGeometry') return g.soft || (g.soft = { p: g.p, n: soften(g.p, CREASE) });          // cave walls and the like: smooth to look at, but they must still meet their neighbours
    if (!g.smooth && !g.sharp) { g.smooth = turned(g.geo, map); if (!g.smooth) { const n = soften(g.p, g.geo.userData.crease || (/^(Extrude|Shape)/.test(g.geo.type) ? 0.72 : /^(Octa|Tetra)/.test(g.geo.type) ? 0.9 : CREASE)); g.smooth = [{ p: drawnIn(g.p, n, map ? 0.5 : 1), n, far: null }]; } }
    const S = g.smooth || (g.smooth = [{ p: g.p, n: null, far: null }]); if (g.sharp) { if (!S[0].n) S[0].n = soften(g.p, 0.999); return S[0]; }
    let i = 0; while (i < limits.length) { const s = S[i]; if (s.far === null) { if (s.p.length > 30000) { s.far = 0; } else { const q = finer(s.p, s.n); s.far = q.far; if (q.far > 0) S[i + 1] = { p: q.p, n: q.n, far: null }; } } if (s.far * size <= (limits === BROAD && s.p.length < 540 ? 0.03 : limits[i]) || !S[i + 1]) break; i++; } return S[i];
  }
  // A box with its edges taken off, for anything small that hands have made. Boxes of much the same size share one, made to the size they share
  const boxes = new Map();
  function softBox(x, y, z) {
    [x, y, z] = [x, y, z].map((v) => Math.max(1, Math.round(v * 200 + 0.01)) / 200); const r = Math.min(x, y, z) * 0.2, q = Math.min(0.022, r), k = [x, y, z].join(), was = boxes.get(k); if (was) return was; const H = [0.5, 0.5, 0.5], I = [0.5 - q / x, 0.5 - q / y, 0.5 - q / z], p = [], n = [], s3 = [-1, 1];
    const at = (s, a) => [0, 1, 2].map((i) => s[i] * (i === a ? H[i] : I[i])), nor = (s, a) => [0, 1, 2].map((i) => (i === a ? s[i] : 0)), tri = (...c) => { const [A, B, C] = c.map((v) => at(v[0], v[1])), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], m = [A[0] + B[0] + C[0], A[1] + B[1] + C[1], A[2] + B[2] + C[2]], out = (u[1] * v[2] - u[2] * v[1]) * m[0] + (u[2] * v[0] - u[0] * v[2]) * m[1] + (u[0] * v[1] - u[1] * v[0]) * m[2] >= 0; for (const w of out ? c : [c[0], c[2], c[1]]) { p.push(...at(w[0], w[1])); n.push(...nor(w[0], w[1])); } };
    for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3, S = (i, j, l) => { const s = [0, 0, 0]; s[a] = i; s[b] = j; s[c] = l; return s; };
      for (const i of s3) { tri([S(i, -1, -1), a], [S(i, 1, -1), a], [S(i, 1, 1), a]); tri([S(i, -1, -1), a], [S(i, 1, 1), a], [S(i, -1, 1), a]); }
      for (const j of s3) for (const l of s3) { tri([S(-1, j, l), b], [S(1, j, l), b], [S(1, j, l), c]); tri([S(-1, j, l), b], [S(1, j, l), c], [S(-1, j, l), c]); } }
    for (const i of s3) for (const j of s3) for (const l of s3) tri([[i, j, l], 0], [[i, j, l], 1], [[i, j, l], 2]);
    const o = { p: new Float32Array(p), n: new Float32Array(n) }; boxes.set(k, o); return o;
  }
  // ---- What things are made of, told from their color: 0 nothing special, 1 cloth, 2 leather, 3 wood, 4 steel, 5 gold, 6 skin, 7 hair and fur, 8 bone, 9 stone, 10 leaves, 11 plaster and paint, 12 polished
  const known = new Map(), name = (m, list) => { for (const c of list.split(' ')) known.set('#' + c, m); };
  name(6, 'f2b78f f6c6a4 ec8d76 f08f79 efbda6 d8a99a e9a27c ffd6c4 ffd9c4 ffe3cf c6f6d5 a6e4bb 8fd0a6 dcfbe5 6f9f80 f3dccb eaa891 fbeadd dcb9a2 8f9843 6c752e adb660 6d9be0 626a29 c0c27e d77fa6');
  name(7, 'f7f7f4 fbe6a4 c8c8c8 85858b e4e0d8 cbc6bb c4672a a65220 7a4a2a 623a20 2e2624 211b1a f4f6ee dfe8dc e9c65a d3a93f a4522a 88401f 24382c 1a2a21 9a7f60 c2a784'); name(7, '6b6358 8f8577 5f574c 7d7468'); name(4, 'd8d0c0 cfc6b4 aab89f dff0cf 93a886 dcffc6 5f7255 6c7d62 8d5cc4 c9d3dc 7f8f78 6f7f68 77706a 8d857a 5c5650 c3dccb f3fff5 86a892 dfe8ee a8a096'); name(3, '7a5230'); name(2, '4d2f1d 4a2c1a 4a3120 6b2f2a 7f3a32 634227'); name(8, 'fbeb9c d8c070');
  const SMOOTH = 48, SCLERA = '#fefefe'; known.set(SCLERA, SMOOTH); known.set('#e3cfd1', SMOOTH);      // no relief and no pattern at all: the whites of eyes, painted cheeks
  const POLISHED = SMOOTH + 4, steely = (c, k) => { const q = new T3.Color(c).multiplyScalar(k || 1); q.mat = POLISHED; return q; };      // bare, smooth steel, for blades
  const hsl = { h: 0, s: 0, l: 0 }, _k = new T3.Color(); let guesses = new Map();
  function made(color, map, tool) {
    let c = color; if (c && c.slot) c = c.now || c.a || '#888888'; const key = (typeof c === 'string' ? c : _k.copy(c).getHexString()) + (map ? (Kit.sand ? 's' : 'm') : tool ? 't' : ''), was = guesses.get(key); if (was !== undefined) return was; const sure = !map && known.get(typeof c === 'string' ? c : ''); let m = 0;
    if (sure) m = sure; else { _k.set(c).getHSL(hsl, T3.SRGBColorSpace); const h = hsl.h * 360, { s, l } = hsl;
      if (map && Kit.sand && h > 12 && h < 60 && l > 0.4 && s < 0.75) m = 9; else if (map) m = h > 66 && h < 165 && s > 0.2 ? 10 : h >= 38 && h < 50 && s > 0.6 && l > 0.4 && l < 0.66 ? 5 : h > 14 && h < 38 && s > 0.62 && l > 0.38 && l < 0.66 ? 10 : h > 12 && h < 44 && s > 0.16 && l < 0.64 ? 3 : h > 195 && h < 225 && s < 0.2 && l < 0.45 ? 4 : s < 0.2 ? (l > 0.86 ? 11 : 9) : l > 0.74 ? 11 : h > 235 && h < 300 ? 9 : 11;
      else if (tool && s < 0.28 && l > 0.3 && l < 0.97) m = 4; else m = h >= 37 && h < 50 && s >= 0.55 && l > 0.38 && l < 0.72 ? 5 : h > 195 && h < 220 && s < 0.27 && l > 0.3 ? 4 : h >= 40 && h < 54 && s > 0.17 && s < 0.56 && l > 0.5 ? 8 : h > 10 && h < 42 && s > 0.15 && s < 0.56 && l < 0.6 ? (tool ? 3 : 2) : h > 72 && h < 165 && s > 0.25 && l < 0.72 ? 10 : s > 0.95 && l > 0.5 && l < 0.85 ? 12 : l > 0.9 ? 8 : 1; }
    guesses.set(key, m); return m;
  }
  const _p = new T3.Vector3(), _s = new T3.Vector3(), _f = new T3.Matrix4(), _n = [0, 0, 0], _sn = [0, 0, 0], _mid = [0, 0, 0], F32 = new Float32Array(1), U32 = new Uint32Array(F32.buffer), tints = new Map();
  const half = (v) => { F32[0] = v; const f = U32[0] + 0x1000; return f < 0x38800000 ? 0 : (f >>> 13) - 0x1c000; };      // a number of 32 bits in 16, for colors
  const grown = (A, n) => { const B = new Float32Array(Math.max(n, A ? A.length * 2 : 0)); if (A) B.set(A); return B; };
  // While a map is being prepared, Kit.later collects the work instead of doing it, so it can be spread over many frames.
  // It is always done in the order it was asked for: lamplight and jitter depend on that.
  // Which of a shape's ends are flat: a face there could land exactly on another
  const flats = (g) => {
    if (g.ends) return g.ends; const { p, lo, hi } = g, E = g.ends = [false, false, false]; for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3, t = (hi[a] - lo[a]) * 1e-4 + 1e-9, all = (hi[u] - lo[u]) * (hi[v] - lo[v]); let sum = 0; for (let i = 0; i < p.length; i += 9) for (const end of [lo[a], hi[a]]) if (Math.abs(p[i + a] - end) < t && Math.abs(p[i + 3 + a] - end) < t && Math.abs(p[i + 6 + a] - end) < t) sum += Math.abs((p[i + 3 + u] - p[i + u]) * (p[i + 6 + v] - p[i + v]) - (p[i + 6 + u] - p[i + u]) * (p[i + 3 + v] - p[i + v])) / 2; E[a] = sum > all * 0.25; } return E;
  };
  // How much bigger to make a piece along each of its axes, so that none of its flat ends lies in the same plane as one already there. The map's faces are kept in a table by direction, height and place
  const STEP = 0.0009, CELL = 3, NEAR = 0.00063, LAP = 0.0083;          // odd numbers, so that nothing ever lies exactly on the limit: every browser must come to the same answer, or the light maps wouldn't fit
  function apart(g, e, size, k) {
    const T = Kit.planes, { lo, hi } = g, f = [1, 1, 1], E = T ? flats(g) : null, c = [0, 1, 2].map((w) => e[w] * (lo[0] + hi[0]) / 2 + e[4 + w] * (lo[1] + hi[1]) / 2 + e[8 + w] * (lo[2] + hi[2]) / 2 + e[12 + w]), h = [0, 1, 2].map((w) => (Math.abs(e[w]) * (hi[0] - lo[0]) + Math.abs(e[4 + w]) * (hi[1] - lo[1]) + Math.abs(e[8 + w]) * (hi[2] - lo[2])) / 2);
    for (let a = 0; a < 3; a++) {
      const d = size[a], thin = d < 1e-6, lap = thin ? 0.0103 : -LAP; let grow = thin ? 0 : Math.min(k, d * 0.03); f[a] = thin ? 1 : 1 + 2 * grow / d; if (!E || !(thin || E[a])) continue;
      const q = [Math.abs(e[a * 4]), Math.abs(e[a * 4 + 1]), Math.abs(e[a * 4 + 2])], w = q[0] > q[1] ? (q[0] > q[2] ? 0 : 2) : q[1] > q[2] ? 1 : 2, u = (w + 1) % 3, v = (w + 2) % 3; if (q[u] + q[v] > q[w] * 1e-3) continue;
      const u0 = c[u] - h[u], u1 = c[u] + h[u], v0 = c[v] - h[v], v1 = c[v] + h[v], i0 = Math.floor((u0 + 0.0137) / CELL), i1 = Math.floor((u1 + 0.0137) / CELL), j0 = Math.floor((v0 + 0.0137) / CELL), j1 = Math.floor((v1 + 0.0137) / CELL); if (i0 < -60 || i1 > 60 || j0 < -60 || j1 > 60) continue; const wide = (i1 - i0 + 1) * (j1 - j0 + 1) > 30;
      const hits = (list, at) => { if (list) for (const o of list) if (Math.abs(o[0] - at) < NEAR && Math.min(o[2], u1) - Math.max(o[1], u0) > lap && Math.min(o[4], v1) - Math.max(o[3], v0) > lap) return true; return false; };
      const taken = (at, side) => {
        const n = at / 0.002, m = Math.floor(n), near = n - m < 0.5 ? m - 1 : m + 1; for (const b of [m, near]) { const K = ((b + 60000) * 6 + w * 2 + side) * 16384; if (hits(T.get(K + 16383), at)) return true; if (wide) { for (const l of T.wide.get(K) || []) if (hits(l, at)) return true; } else for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (hits(T.get(K + (i + 60) * 122 + j + 60), at)) return true; } return false;
      };
      const face = thin ? facing(g, e, a, w) : 2; for (let n = 0; n < 13 && ((face && taken(c[w] + d / 2 + grow, 1)) || (face !== 1 && taken(c[w] - d / 2 - grow, 0))); n++) grow += STEP; if (thin) f.move = [w, face ? grow : -grow]; else f[a] = 1 + 2 * grow / d;
      for (const side of thin ? [face ? 1 : 0] : [0, 1]) { const at = c[w] + (side ? 1 : -1) * (d / 2 + grow), K = ((Math.floor(at / 0.002) + 60000) * 6 + w * 2 + side) * 16384, o = [at, u0, u1, v0, v1], put = (key) => { let l = T.get(key); if (!l) { T.set(key, l = []); let all = T.wide.get(K); if (!all) T.wide.set(K, all = []); all.push(l); } l.push(o); }; if (wide) put(K + 16383); else for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) put(K + (i + 60) * 122 + j + 60); }
    }
    return f;
  }
  // Which way a flat sheet looks along the map's axis w: 1 forward, 0 back
  const facing = (g, e, a, w) => { const p = g.p, u = (a + 1) % 3, v = (a + 2) % 3, s = (p[3 + u] - p[u]) * (p[6 + v] - p[v]) - (p[6 + u] - p[u]) * (p[3 + v] - p[v]), X = e[u * 4 + (w + 1) % 3] * e[v * 4 + (w + 2) % 3] - e[u * 4 + (w + 2) % 3] * e[v * 4 + (w + 1) % 3]; return s * X > 0 ? 1 : 0; };
  const faces = (g, N) => { const b = new T3.InterleavedBuffer(N, 4); g.setAttribute('normal', new T3.InterleavedBufferAttribute(b, 3, 0, true)); g.setAttribute('mat', new T3.InterleavedBufferAttribute(b, 1, 3)); return g; };
  // A copy of such a shape that can be moved about by itself
  const twin = (g) => { const o = new T3.BufferGeometry(); for (const k of ['position', 'color']) o.setAttribute(k, new T3.BufferAttribute(g.attributes[k].array.slice(), 3)); return faces(o, g.attributes.normal.data.array.slice()); };
  const nearKit = () => { const k = new Kit(); k.near = true; k.cloth = []; return k; };
  class Kit {
    constructor(jitter, now) { this.wind = null; this.cloth = null; this.P = this.C = this.N = null; this.n = this.size = 0; this.cuts = []; this.j = jitter || 0; this.r = rng(5); this.now = now; }
    get pos() { this.settle(); return this.P ? this.P.subarray(0, this.n) : []; }
    get nor() { this.settle(); return this.N ? this.N.subarray(0, this.n / 3 * 4) : []; }
    get col() { this.settle(); return this.C ? this.C.subarray(0, this.n) : []; }
    settle() { if (Kit.later && this.n < this.size) for (const f of Kit.later.splice(0)) f(); }
    add(geo, color, x, y, z, rx, ry, rz, sx, sy, sz) {
      if (color && color.slot && Kit.dress) {
        if (Kit.planes) { const g = rawOf(geo); if (sx === undefined) sx = 1; if (sy === undefined) sy = sx; if (sz === undefined) sz = sx; _m.compose(_p.set(x || 0, y || 0, z || 0), _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)), _s.set(sx, sy, sz)); if (this.base) _m.premultiply(this.base); const e = _m.elements, size = [0, 1, 2].map((a) => (g.hi[a] - g.lo[a]) * Math.hypot(e[a * 4], e[a * 4 + 1], e[a * 4 + 2])); if (Math.min(...size) >= 0.004) { const f = apart(g, e, size, 0); sx *= f[0]; sy *= f[1]; sz *= f[2]; } }
        Kit.dress.push({ geo, color, x, y, z, rx, ry, rz, sx, sy, sz, base: this.base && this.base.clone(), light: this.light, up: this.up }); return this; }      // team colors go up later, once it is known who fights here
      if ((geo === ball || geo === orb) && sx < 0.075) geo = Math.max(sx, sy || sx, sz || sx) < 0.0235 && geo === ball ? pip : ball;       // small parts need few faces
      const g = rawOf(geo), p = g.p;
      if (sx === undefined) sx = 1; if (sy === undefined) sy = sx; if (sz === undefined) sz = sx;
      if (!this.whole) this.cuts.push(this.size);
      _m.compose(_p.set(x || 0, y || 0, z || 0), _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)), _s.set(sx, sy, sz));
      if (this.base) _m.premultiply(this.base);
      if (Kit.part) {                          // on maps, neighbouring pieces differ by a millimetre or two, so no two faces lie in exactly the same place and flicker
        const { lo, hi } = g, k = (this.made = (this.made || 0) + 1) * 3 % 7 * 0.0014, e = _m.elements, size = [0, 1, 2].map((a) => (hi[a] - lo[a]) * Math.hypot(e[a * 4], e[a * 4 + 1], e[a * 4 + 2]));
        if (Math.min(...size) < 1e-6 && Kit.planes) { const f = apart(g, e, size, 0); if (f.move) _m.elements[12 + f.move[0]] += f.move[1]; }
        else if (p.length >= 21 && Math.min(...size) >= 0.004) {
          const f = apart(g, e, size, k); _m.multiply(_f.set(f[0], 0, 0, (hi[0] + lo[0]) / 2 * (1 - f[0]), 0, f[1], 0, (hi[1] + lo[1]) / 2 * (1 - f[1]), 0, 0, f[2], (hi[2] + lo[2]) / 2 * (1 - f[2]), 0, 0, 0, 1));
        }
      }
      // Rounded to suit its size. What characters wear and carry is finer than a wall
      const e = _m.elements, sx2 = Math.hypot(e[0], e[1], e[2]), sy2 = Math.hypot(e[4], e[5], e[6]), sz2 = Math.hypot(e[8], e[9], e[10]), grown = Math.max(sx2, sy2, sz2), S = geo === box && (Kit.part ? grown < 2.4037 && Math.min(sx2, sy2, sz2) > 0.0897 : Math.min(sx2, sy2, sz2) > 0.011) ? softBox(sx2, sy2, sz2) : rounded(g, grown, Kit.part ? BROAD : this.rough ? [] : this.near ? CLOSE : FINE), mat = typeof color === 'function' ? (color.mat === undefined ? -1 : color.mat) : color && color.mat !== undefined ? color.mat : made(color, !!Kit.part, this.tool);
      let paint = null, c = null; if (typeof color === 'function') paint = color; else if (typeof color === 'string') { c = tints.get(color); if (!c) { _c.set(color); tints.set(color, c = [_c.r, _c.g, _c.b]); } } else { _c.set(color); c = [_c.r, _c.g, _c.b]; }
      if (this.cloth) this.cloth.push({ o: this.size, end: this.size + S.p.length, size: Math.hypot(...[0, 1, 2].map((a) => (g.hi[a] - g.lo[a]) * [sx2, sy2, sz2][a])), solid: !/Torus|Tube|Buffer/.test(geo.type) });
      this.size += S.p.length; const light = this.light; let run = -1, axis = 0; for (let a = 0; a < 3; a++) { const long = (g.hi[a] - g.lo[a]) * [sx2, sy2, sz2][a]; if (long > run) { run = long; const k = a * 4, q = [Math.abs(e[k]), Math.abs(e[k + 1]), Math.abs(e[k + 2])]; axis = q[0] > q[1] && q[0] > q[2] ? 1 : q[2] > q[1] ? 2 : 0; } }
      if (mat >= SMOOTH) axis = 0; if (mat === 7 && axis && !Kit.part) { let tall = 0; for (let a = 0; a < 3; a++) tall += (g.hi[a] - g.lo[a]) * Math.abs(e[a * 4 + 1]); if (tall > run * 0.5) axis = 0; }          // hair hangs down
      const blow = Kit.part ? this.wind : null; if (Kit.later && !this.now) { const m = _m.elements.slice(), part = !!Kit.part; Kit.later.push(() => this.put(S, m, paint, c, light, mat, part, axis, blow)); } else this.put(S, _m.elements, paint, c, light, mat, !!Kit.part, axis, blow);
      if (this.cloth && (this.pin || (!this.near && (geo === star || geo === moon)))) this.embroider(this.cloth[this.cloth.length - 1], _m.elements);
      return this;
    }
    // Work of a map's own that belongs in the same line
    static after(f) { if (Kit.later) Kit.later.push(f); else f(); }
    // Triangles moved into place, painted and lit
    put(S, e, paint, c, light, mat, part, axis, blow) {
      const p = S.p, n = p.length, o = this.n, end = o + n; if (!this.P || this.P.length < end) { const room = Math.max(this.size, end); this.P = grown(this.P, room); this.C = grown(this.C, room); const B = new Int16Array(this.P.length / 3 * 4 + 4); if (this.N) B.set(this.N); this.N = B; } this.n = end;
      { const q = S.n, N = this.N, a = e[5] * e[10] - e[6] * e[9], b = e[6] * e[8] - e[4] * e[10], d = e[4] * e[9] - e[5] * e[8], f = e[9] * e[2] - e[10] * e[1], g = e[10] * e[0] - e[8] * e[2], h = e[8] * e[1] - e[9] * e[0], i2 = e[1] * e[6] - e[2] * e[5], j = e[2] * e[4] - e[0] * e[6], k = e[0] * e[5] - e[1] * e[4]; for (let i = 0, w = o / 3 * 4; i < n; i += 3, w += 4) { const x = q[i], y = q[i + 1], z = q[i + 2], X = a * x + f * y + i2 * z, Y = b * x + g * y + j * z, Z = d * x + h * y + k * z, l = 32767 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1); N[w] = X * l; N[w + 1] = Y * l; N[w + 2] = Z * l; N[w + 3] = mat + axis * 16; } }
      const P = this.P, C = this.C, e0 = e[0], e1 = e[1], e2 = e[2], e4 = e[4], e5 = e[5], e6 = e[6], e8 = e[8], e9 = e[9], e10 = e[10], e12 = e[12], e13 = e[13], e14 = e[14];
      for (let i = 0; i < n; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; P[o + i] = e0 * x + e4 * y + e8 * z + e12; P[o + i + 1] = e1 * x + e5 * y + e9 * z + e13; P[o + i + 2] = e2 * x + e6 * y + e10 * z + e14; }
      if (c) _c.setRGB(c[0], c[1], c[2], T3.LinearSRGBColorSpace); const own = paint || light; let shade = 1;
      for (let i = o; i < end; i += 9) {
        if (i === o) shade = 1 + (this.r() - 0.5) * this.j; const k = shade; if (!own) { const r = _c.r * k, g = _c.g * k, b = _c.b * k; C[i] = C[i + 3] = C[i + 6] = r; C[i + 1] = C[i + 4] = C[i + 7] = g; C[i + 2] = C[i + 5] = C[i + 8] = b; continue; }
        const x0 = P[i], y0 = P[i + 1], z0 = P[i + 2], ax = P[i + 3] - x0, ay = P[i + 4] - y0, az = P[i + 5] - z0, bx = P[i + 6] - x0, by = P[i + 7] - y0, bz = P[i + 8] - z0;
        const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz) || 1; _n[0] = nx / l; _n[1] = ny / l; _n[2] = nz / l;
        let mid = null; if (paint) { mid = _mid; mid[0] = (x0 + P[i + 3] + P[i + 6]) / 3; mid[1] = (y0 + P[i + 4] + P[i + 7]) / 3; mid[2] = (z0 + P[i + 5] + P[i + 8]) / 3; }
        for (let v = i; v < i + 9; v += 3) {
          const x = P[v], y = P[v + 1], z = P[v + 2]; if (paint) { _c.made = 0; paint(_c, x, y, z, _n, mid); if (mat < 0 && v === i) { const g = (_c.made || made(_c, part, this.tool)) + axis * 16, w = i / 3 * 4; this.N[w + 3] = this.N[w + 7] = this.N[w + 11] = g; } }
          if (light) { const w = v / 3 * 4, N = this.N; _sn[0] = N[w] / 32767; _sn[1] = N[w + 1] / 32767; _sn[2] = N[w + 2] / 32767; const q = light(x, y, z, _sn); C[v] = _c.r * k * q[0]; C[v + 1] = _c.g * k * q[1]; C[v + 2] = _c.b * k * q[2]; } else { C[v] = _c.r * k; C[v + 1] = _c.g * k; C[v + 2] = _c.b * k; }
        }
      }
      if (blow) for (let v = o + 1, w = o / 3 * 4 + 3; v < end; v += 3, w += 4) this.N[w] += Math.round(255 * blow[2] * Math.max(0, Math.min(1, (P[v] - blow[0]) / blow[1])) ** 1.5) * 64 + (blow[3] || 0);
    }
    // ---- On a dressed body (cloth: its pieces so far). Where the clothes are, seen from outside at this height and in this direction: [x, y, z, and which way they face]
    skin(x, y, z, small) {
      const r = Math.hypot(x, z); if (r < 1e-4) return null; const P = this.P, dx = -x / r, dz = -z / r, ox = -dx * 2, oz = -dz * 2; let best = 1e9, N = null;
      for (const q of this.cloth) {
        if (!q.solid || q.size < 0.22 || q.size < small * 2.2) continue;
        for (let i = q.o; i < q.end; i += 9) {
          const y0 = P[i + 1], y1 = P[i + 4], y2 = P[i + 7]; if ((y0 < y && y1 < y && y2 < y) || (y0 > y && y1 > y && y2 > y)) continue;
          const ax = P[i], az = P[i + 2], ux = P[i + 3] - ax, uy = y1 - y0, uz = P[i + 5] - az, vx = P[i + 6] - ax, vy = y2 - y0, vz = P[i + 8] - az, hx = -dz * vy, hy = dz * vx - dx * vz, hz = dx * vy, det = ux * hx + uy * hy + uz * hz; if (Math.abs(det) < 1e-10) continue;
          const sx = ox - ax, sy = y - y0, sz = oz - az, u = (sx * hx + sy * hy + sz * hz) / det; if (u < -1e-4 || u > 1.0001) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dz * qz) / det; if (v < -1e-4 || u + v > 1.0001) continue;
          const d = (vx * qx + vy * qy + vz * qz) / det; if (d <= 0 || d >= best) continue; best = d; const w = i / 3 * 4, M = this.N, n = [0, 1, 2].map((a) => M[w + a] * (1 - u - v) + M[w + 4 + a] * u + M[w + 8 + a] * v), l = Math.hypot(...n) || 1; N = n.map((q2) => q2 / l);
        }
      }
      return N && N[0] * -dx + N[2] * -dz > 0.15 ? [ox + dx * best, y, oz + dz * best, V(...N)] : null;
    }
    // Lays a flat ornament on the cloth, bent to its shape, like embroidery
    embroider(q, e) {
      const P = this.P, N = this.N, c = [0, 0, 0], n = (q.end - q.o) / 3; for (let i = q.o; i < q.end; i++) c[(i - q.o) % 3] += P[i] / n; const h = this.skin(c[0], c[1], c[2], q.size); if (!h) return;
      const face = V(e[8], e[9], e[10]).normalize(); if (face.dot(h[3]) < 0) face.negate(); const turn = new T3.Quaternion().setFromUnitVectors(face, h[3]), p = V(0, 0, 0), C = V(...c); let low = 0;
      for (let i = q.o; i < q.end; i += 3) { p.set(P[i], P[i + 1], P[i + 2]).sub(C); low = Math.min(low, p.dot(face)); p.applyQuaternion(turn); P[i] = p.x; P[i + 1] = p.y; P[i + 2] = p.z; const w = i / 3 * 4; p.set(N[w], N[w + 1], N[w + 2]).applyQuaternion(turn); N[w] = p.x; N[w + 1] = p.y; N[w + 2] = p.z; }
      for (let i = q.o; i < q.end; i += 3) { p.set(P[i], P[i + 1], P[i + 2]); const up = p.dot(h[3]), x = h[0] + p.x, y = h[1] + p.y, z = h[2] + p.z, g = this.skin(x, y, z, q.size), off = g ? (x - g[0]) * g[3].x + (z - g[2]) * g[3].z : up, move = Math.abs(off - up) < 0.03 ? up - off - low - 0.002 : -low - 0.002; P[i] = x + h[3].x * move; P[i + 1] = y + h[3].y * move; P[i + 2] = z + h[3].z * move; }
    }
    // What is added next hangs on the clothes at this spot: x to the side, y up along the cloth, z away from it. lift: how far out
    seat(x, y, z, lift) {
      const h = this.skin(x, y, z, 0.1) || [x, y, z, V(x, 0, z).normalize()], Z = h[3], X = V(0, 1, 0).cross(Z).normalize(), Y = Z.clone().cross(X);
      this.base = new T3.Matrix4().makeBasis(X, Y, Z).setPosition(h[0] + Z.x * lift, h[1] + Z.y * lift, h[2] + Z.z * lift); return this;
    }
    // What is added inside gives in the wind: not at all at height y, and by a (1: as much as a treetop) from H meters above it (or below, if H is negative)
    sway(y, H, a, fn, still) { const was = this.wind; this.wind = [y, H, a, still ? 16384 : 0]; fn(this); this.wind = was; return this; }
    // Everything added inside counts as one piece when a skeleton comes apart
    group(fn) { this.cuts.push(this.size); this.whole = true; fn(this); this.whole = false; return this; }
    // A tapering limb that really does run from a to b
    limb(color, a, b, r0, r1, sides) {
      const d0 = b.clone().sub(a).normalize(); a = a.clone().addScaledVector(d0, -r0 * 0.45); b = b.clone().addScaledVector(d0, r1 * 0.45);      // overlap at the joints
      const d = b.clone().sub(a), len = d.length(), e = new T3.Euler().setFromQuaternion(new T3.Quaternion().setFromUnitVectors(new T3.Vector3(0, 1, 0), d.normalize()));
      return this.add(new T3.CylinderGeometry(r1, r0, len, sides || 5, 1, true), color, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, e.x, e.y, e.z);
    }
    at(x, y, z, ry, s) { this.base = new T3.Matrix4().compose(V(x, y, z), new T3.Quaternion().setFromEuler(new T3.Euler(0, ry || 0, 0)), V(s || 1, s || 1, s || 1)); return this; }
    // Every shape added, as a loose piece centred on itself
    pieces() {
      return this.cuts.map((a, i) => {
        const b = i + 1 < this.cuts.length ? this.cuts[i + 1] : this.pos.length, P = this.pos.slice(a, b), c = [0, 0, 0], n = P.length / 3;
        for (let k = 0; k < P.length; k++) c[k % 3] += P[k] / n; for (let k = 0; k < P.length; k++) P[k] -= c[k % 3];
        const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(this.col.slice(a, b), 3)); faces(g, this.nor.slice(a / 3 * 4, b / 3 * 4));
        return { geo: g, at: new T3.Vector3(...c) };
      });
    }
    geo() {
      const g = new T3.BufferGeometry(); if (this.light && this.light.calm) g.userData.light = this.light;
      if (Kit.later && !this.now) Kit.later.push(() => this.fill(g)); else this.fill(g);
      return g;
    }
    // Rock that was laid face by face is smoothed across all of them
    join(P, n) { const q = soften(P.subarray(0, n), this.weld), N = this.N; for (let i = 0, w = 0; i < n; i += 3, w += 4) { N[w] = q[i] * 32767; N[w + 1] = q[i + 1] * 32767; N[w + 2] = q[i + 2] * 32767; } }
    fill(g) {
      const small = Kit.part && Kit.small && !this.now, P = !this.P ? new Float32Array(0) : this.P.length === this.n ? this.P : this.P.slice(0, this.n), C = this.C || P, n = P.length;
      g.setAttribute('position', new T3.BufferAttribute(P, 3));
      if (!small) { g.setAttribute('color', new T3.BufferAttribute(C.slice(0, n), 3)); faces(g, (this.N || new Int16Array(0)).slice(0, n / 3 * 4)); g.computeBoundingSphere(); return; }
      // On maps, colors and directions take a third of the space: less for the graphics chip to fetch for every frame
      const c = new Uint16Array(n / 3 * 4); let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity; if (this.weld) this.join(P, n);
      for (let v = 0, o = 0; v < n; v += 3, o += 4) { c[o] = half(C[v]); c[o + 1] = half(C[v + 1]); c[o + 2] = half(C[v + 2]); const x = P[v], y = P[v + 1], z = P[v + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      const cb = new T3.InterleavedBuffer(c, 4); cb.isFloat16BufferAttribute = true; g.setAttribute('color', new T3.InterleavedBufferAttribute(cb, 3, 0)); faces(g, (this.N || new Int16Array(0)).slice(0, n / 3 * 4));
      const S = g.boundingSphere = new T3.Sphere(V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), 0); let m = 0; for (let i = 0; i < n; i += 3) { const x = P[i] - S.center.x, y = P[i + 1] - S.center.y, z = P[i + 2] - S.center.z, q = x * x + y * y + z * z; if (q > m) m = q; } S.radius = Math.sqrt(m);
    }
  }
  const pip = new T3.OctahedronGeometry(1.1, 0), box = new T3.BoxGeometry(1, 1, 1), ball = new T3.IcosahedronGeometry(1, 1), bead = new T3.OctahedronGeometry(1.1, 0), orb = new T3.IcosahedronGeometry(1, 2);
  pip.userData.crease = CREASE;
  const cyls = new Map(), cyl = (a, b, n) => { const k = a + ',' + b + ',' + (n || 8); let g = cyls.get(k); if (!g) cyls.set(k, g = new T3.CylinderGeometry(a, b, 1, n || 8)); return g; };
  const rod = cyl(1, 1, 7), cone = new T3.ConeGeometry(1, 1, 8), cone12 = new T3.ConeGeometry(1, 1, 12);
  const ring = new T3.TorusGeometry(1, 0.16, 5, 12), dome = new T3.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  // ---- Surfaces. Everything solid is drawn with Phong shading: soft light across rounded shapes and a highlight that suits what the thing is made of.
  // The fabric, leather, grain and brushed metal are worked out from where a point lies, so they need no pictures. SHADE is shared by every surface.
  const MANY = 8, SHADE = {
    fine: { value: 2 }, glowN: { value: 0 }, glowP: { value: Array.from({ length: MANY }, () => new T3.Vector4()) }, glowC: { value: Array.from({ length: MANY }, () => new T3.Vector3()) },
    gridA: { value: null }, gridB: { value: null }, gridO: { value: new T3.Vector3() }, gridS: { value: new T3.Vector3(1, 1, 1) }, gridK: { value: new T3.Vector4() }, lampOn: null, lampA: null, lampB: null,
    wind: { value: new T3.Vector4(0, 0, 0.94, 0.342) }, cloud: { value: new T3.Vector4(0, 0, 0, 0.07) }, haze: { value: new T3.Vector4(1, 1, 1, 0) }, hazeF: { value: -1 },
    still: { value: null }, live: { value: null }, stillM: { value: new T3.Matrix4() }, liveM: { value: new T3.Matrix4() }, sunD: { value: new T3.Vector3(0, 1, 0) }, sunK: { value: new T3.Vector4(0, 0, 1, 0) }, lmap: { value: null }, lmK: { value: 0 }, sunT: { value: new T3.Vector4() },          // wind: time, strength, direction. cloud: how far the shadows have drifted, how dark they are, how close together
  };
  // The land beyond the edge of a map pales into the foot of the sky. haze: half the map's width and length, how far out the haze is at its fullest, how full it gets
  const HAZE = `uniform vec4 haze;uniform float hazeF;
    vec3 hazy(vec3 c,vec3 at){if(haze.w<=0.)return c;vec2 o=max(abs(at.xz)-haze.xy,0.);float k=min(length(o)/haze.z,1.);if(k<=0.)return c;k=k*k*(3.-2.*k)*haze.w*(.35+.65*exp(-max(at.y-6.,0.)*.045));
      float z=normalize(at-cameraPosition).z;return mix(c,mix(vec3(1.,.86,.66),vec3(.42,.36,.55),hazeF<0.?smoothstep(-.55,.55,z):hazeF),k);}`;
  // Shadows in the sun or the moon. Those of everything that stands still are baked into one picture of the whole map (still) when it is entered; whoever moves is drawn anew into another (live).
  // sunK: x live shadows on, y baked ones on, z soft edges. sunT: the size of a dot in each picture
  const SUNV = 'uniform mat4 stillM,liveM;uniform vec3 sunD;varying vec3 vStill,vLive;', SUNAT = (at) => `{ vec4 sp=vec4(${at}+inverseTransformDirection(transformedNormal,viewMatrix)*.05+sunD*.035,1.);vStill=(stillM*sp).xyz;vLive=(liveM*sp).xyz; }`;
  const SUNF = `uniform highp sampler2DShadow still,live;uniform vec4 sunK,sunT;varying vec3 vStill,vLive;
    float shade4(highp sampler2DShadow m,vec3 p,vec2 t){return .25*(textureLod(m,p+vec3(-.45,-1.15,0.)*vec3(t,1.),0.)+textureLod(m,p+vec3(1.15,-.45,0.)*vec3(t,1.),0.)+textureLod(m,p+vec3(.45,1.15,0.)*vec3(t,1.),0.)+textureLod(m,p+vec3(-1.15,.45,0.)*vec3(t,1.),0.));}
    float sunlight(){ float a=1.;
      if(sunK.y>0.&&all(greaterThan(vStill,vec3(0.)))&&all(lessThan(vStill,vec3(1.))))a=sunK.z>0.?shade4(still,vStill,sunT.xy):textureLod(still,vStill,0.);
      if(a>0.&&sunK.x>0.&&all(greaterThan(vLive,vec3(0.)))&&all(lessThan(vLive,vec3(1.))))a*=sunK.z>0.?shade4(live,vLive,sunT.zw):textureLod(live,vLive,0.);return a; }`;
  const shaded = (s) => {
    const a = T3.ShaderChunk.lights_fragment_begin, i = a.indexOf('getShadow( directionalShadowMap'), j = a.indexOf(' : 1.0;', i), k = a.lastIndexOf('#if', i), e = a.indexOf('#endif', j);      // only the line for the sun, and no longer tied to three.js's own shadows
    const line = 'directLight.color *= receiveShadow ? sunlight() : 1.0;\n';
    s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', '').replace('#include <lights_fragment_begin>', (a.slice(0, k) + line + a.slice(e + 6)).replace('DirectionalLightShadow directionalLightShadow;', ''));
    s.vertexShader = s.vertexShader.replace('#include <shadowmap_pars_vertex>', '').replace('#include <shadowmap_vertex>', '');
  };
  // Gives the haze to a material that isn't one of ours, such as water
  const hazed = (m) => { const old = m.onBeforeCompile; m.customProgramCacheKey = () => 'hazed' + m.type + (m.flatShading ? 1 : 0); m.onBeforeCompile = (s) => { old.call(m, s); for (const k of ['haze', 'hazeF', 'still', 'live', 'stillM', 'liveM', 'sunD', 'sunK', 'sunT']) s.uniforms[k] = SHADE[k]; const sun = s.fragmentShader.includes('#include <lights_fragment_begin>'); if (sun) { shaded(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SUNV).replace('#include <project_vertex>', '#include <project_vertex>\n' + SUNAT('(modelMatrix*vec4(transformed,1.)).xyz')); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + SUNF); } s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFar;').replace('#include <project_vertex>', '#include <project_vertex>\nvFar=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFar;' + HAZE).replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb=hazy(gl_FragColor.rgb,vFar);'); }; return m; };
  // Soft shadows of passing clouds: 0 in the sun, 1 in the deepest shade. The same sum in both languages, since hands are lit from here.
  const PASSING = `float passing(vec3 p){if(cloud.z<=0.)return 0.;vec2 q=(p.xz-vec2(.5,-.7)*p.y-cloud.xy)*cloud.w;float c=sin(q.x)+sin(q.y*1.3+q.x*.4)+sin(q.x*.6-q.y*.9+2.)+.45*sin(q.x*2.3+q.y*1.9);return smoothstep(.35,1.55,c)*cloud.z*smoothstep(-2.6,-.9,p.y);}`;
  const passing = (x, y, z) => { const c = SHADE.cloud.value, X = (x - 0.5 * y - c.x) * c.w, Z = (z + 0.7 * y - c.y) * c.w, k = Math.max(0, Math.min(1, (Math.sin(X) + Math.sin(Z * 1.3 + X * 0.4) + Math.sin(X * 0.6 - Z * 0.9 + 2) + 0.45 * Math.sin(X * 2.3 + Z * 1.9) - 0.35) / 1.2)); return k * k * (3 - 2 * k) * c.z * (y < -1.5 ? 0 : 1); };
  // Relief is followed by its exact slope, never by comparing neighbouring dots, which gives a blocky, sandy look. Every layer of detail softens away before it gets
  // too fine for the dots on the screen, and lines widen and pale instead of breaking up, so surfaces stay smooth at any distance.
  // pa, pb: how far a spot's place on the thing moves from one dot to the next, across and down. rise: how much the relief climbs over the same steps
  const SOFT = `
    float g1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    vec2 rise=vec2(0.);
    // How much of a detail is left. a, b: its steps from dot to dot, where 1 is as wide as the detail
    float keep(vec2 a,vec2 b){float x=dot(a,a),y=dot(b,b);return 1.-smoothstep(.018,.15,.4*max(x,y)+.6*sqrt(x*y));}
    // Smooth noise. x: its value, y and z: its slope, w: how much of it is left
    vec4 gn(vec2 p,vec2 a,vec2 b){float k=keep(a,b);if(k<=0.)return vec4(.5,0.,0.,0.);vec2 i=floor(p),f=fract(p),w=f*f*(3.-2.*f),d=6.*f*(1.-f);float A=g1(i),B=g1(i+vec2(1,0)),C=g1(i+vec2(0,1)),D=g1(i+vec2(1,1));
      d*=vec2(mix(B-A,D-C,w.y),mix(C-A,D-B,w.x));return vec4(mix(.5,mix(mix(A,B,w.x),mix(C,D,w.x),w.y),k),dot(d,a)*k,dot(d,b)*k,k);}
    // A thin line along the middle heights of a noise: x how much, y and z its slope
    vec3 vein(vec4 n,float w){if(n.w<=0.)return vec3(0.);float e=n.x-.5,W=w+abs(n.y)+abs(n.z),t=min(abs(e)/W,1.);return n.w*w/W*vec3(1.-t*t*(3.-2.*t),-6.*t*(1.-t)/W*sign(e)*n.yz);}
    // Which two sides of space a flat pattern lies along
    vec2 on(int c,vec3 v){return c==0?v.xz:c==1?v.zy:c==2?v.xy:c==3?v.zx:c==4?v.yx:v.yz;}
    int facing(vec3 n){vec3 a=abs(n);return a.y>.62?0:a.x*1.04>a.z?1:2;}`;
  const STUFF = `
    // What a material looks like at a spot. out: a tint, how strongly it shines, how tight the highlight is and how much of a mirror it is
    #define U(F,O) gn(u*(F)+(O),ua*(F),ub*(F))
    #define L(F,O) gn(l*(F)+(O),la*(F),lb*(F))
    vec3 stuff(int k,int ax,vec3 p,vec3 pa,vec3 pb,vec3 n,out float gloss,out float tight,out float metal){
      gloss=.1;tight=12.;metal=0.;if(k==0&&ax==3){gloss=.3;tight=34.;return vec3(1.);}
      if(k==4&&ax==3){ // a smooth blade. It is hollowed and swells so slightly that only a soft sheen shows it
        gloss=1.3;tight=40.;metal=.5;float y=p.y*5.5+.6;rise=-2.6*(p.x*vec2(pa.x,pb.x)+p.z*vec2(pa.z,pb.z))+.2*cos(y)*vec2(pa.y,pb.y);return vec3(.93+.2*gn(p.zy*vec2(2.,5.)+p.x*2.,pa.zy*5.,pb.zy*5.).x);}
    #ifdef WORLD
      const float Z=.16;
    #else
      const float Z=1.;
    #endif
      int c=facing(n);vec2 u=on(c,p)*Z,ua=on(c,pa)*Z,ub=on(c,pb)*Z;
      if(k==0){vec4 a=U(24.,0.);rise=.0016*a.yz;return vec3(.95+.1*a.x);}
      if(k==1){gloss=.1;tight=9.;vec2 s=u*300.;float e=keep(ua*95.,ub*95.),w=sin(s.x)*sin(s.y)*e;vec2 d=vec2(cos(s.x)*sin(s.y),sin(s.x)*cos(s.y))*300.*e;vec4 b=U(vec2(30.,11.),0.),q=U(64.,0.);rise=.0008*vec2(dot(d,ua),dot(d,ub))+.0042*b.yz+.0014*q.yz;return vec3(.84+.2*b.x+.08*q.x+.055*w);}
      if(k==2){gloss=.34;tight=20.;vec4 a=U(26.,0.),b=U(88.,0.);vec3 q=vein(U(40.,5.),.09);rise=.0042*a.yz+.0015*b.yz-.0026*q.yz;return vec3(.76+.3*a.x+.14*b.x-.16*q.x);}
      if(k==6){gloss=.2;tight=13.;vec4 a=U(15.,0.),b=U(190.,0.);rise=.0012*a.yz+.0003*b.yz;return vec3(.96,.95,.96)+vec3(.07,.07,.05)*a.x+.04*b.x;}
      if(k==8){gloss=.24;tight=18.;vec4 a=U(20.,0.),b=U(85.,0.);vec3 q=vein(U(vec2(30.,14.),3.),.05);rise=.003*a.yz+.0013*b.yz-.0026*q.yz;return vec3(.84+.18*a.x+.1*b.x-.2*q.x)*mix(vec3(1.),vec3(1.,.95,.84),a.x*.5);}
      if(k==9){gloss=.14;tight=12.;vec4 a=U(9.,0.),b=U(34.,0.);
      #ifdef WORLD
        vec4 e=U(19.,4.);rise=.006*a.yz+.004*b.yz+.004*e.yz;return vec3(.72+.22*a.x+.18*b.x+.1*e.x);
      #else
        vec3 q=vein(U(13.,7.),.1);rise=.0072*a.yz+.0036*b.yz-.0034*q.yz;return vec3(.74+.26*a.x+.2*b.x-.14*q.x);
      #endif
      }
      if(k==10){gloss=.24;tight=18.;vec4 a=U(16.,0.),b=U(46.,0.),q=U(120.,0.);rise=.005*a.yz+.0038*b.yz;return vec3(.66+.3*a.x+.24*b.x+.1*q.x)*mix(vec3(.94,.98,1.06),vec3(1.06,1.03,.86),b.x);}
      if(k==11){gloss=.07;tight=8.;vec4 a=U(6.,0.),b=U(vec2(40.,26.),0.),q=U(130.,0.);rise=.0022*b.yz+.0008*q.yz;return vec3(.87+.13*a.x+.08*b.x+.04*q.x);}
      if(k==14){gloss=.06;u=p.xz;ua=pa.xz;ub=pb.xz;vec4 a=U(1.3,0.),b=U(5.,0.),q=U(21.,0.);rise=.004*b.yz+.0014*q.yz;return vec3(.8+.2*a.x+.14*b.x+.1*q.x);}
      if(k==15){ // bricks in running bond. e: how far it is to the nearest joint
        const vec2 S=vec2(.46,.165);vec2 q=u/Z/S,da=ua/Z,db=ub/Z;q.x+=.5*mod(floor(q.y),2.);vec2 o=fract(q)-.5,d=(.5-abs(o))*S;float side=d.x<d.y?1.:0.,e=min(d.x,d.y);vec2 to=side>.5?-sign(o.x)*vec2(da.x,db.x):-sign(o.y)*vec2(da.y,db.y);
        float wide=.016+abs(to.x)+abs(to.y),t=clamp((e-.004)/wide,0.,1.),thin=min(1.,.045/(.01+wide)),line=(1.-t*t*(3.-2.*t))*thin;vec4 m=gn(u/Z*9.,da*9.,db*9.);gloss=.12;tight=12.;rise=.0024*6.*t*(1.-t)/wide*to*thin+.0007*m.yz;
        return mix(vec3(.84+.26*mix(.5,g1(floor(q)),keep(da/S.y*.7,db/S.y*.7)))*(.9+.14*m.x),vec3(1.,1.08,1.12)*.72,line);}
      if(k==13){ // cobblestones: rounded stones of uneven size, with sand between them
        vec2 q=p.xz*2.3,da=pa.xz*2.3,db=pb.xz*2.3,c=floor(q),d=fract(q);float fade=keep(da*.8,db*.8);gloss=.3;tight=20.;if(fade<=0.)return vec3(.93);
        float a=9.,b=9.;vec2 w=vec2(0.),ra=w,rb=w;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 o=vec2(i,j),r=o+.5+.34*(vec2(g1(c+o),g1(c+o+57.))*2.-1.)-d;float e=dot(r,r);if(e<a){b=a;rb=ra;a=e;ra=r;w=c+o;}else if(e<b){b=e;rb=r;}}
        vec2 go=normalize(ra+1e-4)-normalize(rb+1e-4),to=vec2(dot(go,da),dot(go,db));float gap=sqrt(b)-sqrt(a),soft=.28+abs(to.x)+abs(to.y),top=smoothstep(.02,.02+soft,gap),t=min(gap/(.14+soft),1.);vec4 m=gn(p.xz*9.,pa.xz*9.,pb.xz*9.);
        rise=(.0062*6.*t*(1.-t)/(.14+soft)*to+.0014*m.yz)*fade;return mix(vec3(.93),mix(vec3(.55,.52,.5),vec3(.82+.34*g1(w))*(.86+.16*m.x),top),fade);}
      if(k!=3&&k!=4&&k!=5&&k!=7){gloss=1.;tight=90.;metal=.35;return vec3(.96+.08*U(20.,0.).x);}
      // What has a grain. l: x across it, y along it. cut: this is a sawn end
      vec3 a=abs(n);bool cut=false;if(k==7&&ax==0)c=a.x>a.z?1:2;else if(ax==0){cut=a.y>.8;c=cut?0:a.x>a.z?1:2;}else if(ax==1){cut=a.x>.8;c=cut?1:a.y>a.z?3:4;}else{cut=a.z>.8;c=cut?2:a.y>a.x?0:5;}
      vec2 l=on(c,p)*Z,la=on(c,pa)*Z,lb=on(c,pb)*Z;
      if(k==3){gloss=.2;tight=18.;if(cut){vec2 o=fract(l*9.)-.5,d=normalize(o+1e-4);float r=length(o),f=keep(la*175.,lb*175.);rise=.0016*cos(r*60.)*540.*f*vec2(dot(d,la),dot(d,lb));return vec3(.78+.2*sin(r*60.)*f);}
        vec4 w=L(vec2(17.,3.),0.);vec2 F=vec2(130.,6.),G=vec2(58.,3.5);vec4 q=gn(l*F+vec2(w.x*9.,0.),la*F+vec2(w.y*9.,0.),lb*F+vec2(w.z*9.,0.)),b=L(vec2(330.,13.),0.),e=gn(l*G+vec2(w.x*5.,0.),la*G+vec2(w.y*5.,0.),lb*G+vec2(w.z*5.,0.));vec3 v=vein(q,.12);
        rise=.0038*e.yz+.0024*q.yz-.002*v.yz;return vec3(.72+.26*q.x+.1*b.x+.1*e.x)*mix(vec3(1.),vec3(.78,.7,.62),v.x*.55);}
      if(k==7){gloss=.3;tight=24.;vec4 w=L(vec2(22.,9.),0.);vec2 F=vec2(150.,11.),G=vec2(62.,6.);vec4 q=gn(l*F+w.x*vec2(5.,0.),la*F+w.y*vec2(5.,0.),lb*F+w.z*vec2(5.,0.)),b=L(vec2(360.,17.),0.),e=gn(l*G+w.x*vec2(5.,0.),la*G+w.y*vec2(5.,0.),lb*G+w.z*vec2(5.,0.));rise=.0052*e.yz+.0022*q.yz;return vec3(.62+.34*q.x+.14*b.x+.14*e.x);}
      gloss=1.;tight=k==4?56.:40.;metal=k==4?.8:.7;const mat2 T=mat2(.8,.6,-.6,.8),S=mat2(.5,-.866,.866,.5);vec4 q=L(vec2(420.,9.),0.),b=gn(T*u*15.,T*ua*15.,T*ub*15.),e=gn(S*u*19.+7.,S*ua*19.,S*ub*19.);rise=.0011*(e.yz+b.yz);return vec3(.88+.1*q.x+.14*b.x);
    }`;
  const PATTERN = `
    vec3 grain(vec3 p,vec3 pa,vec3 pb,vec3 n){
      int c=facing(n);vec2 u=on(c,p),ua=on(c,pa),ub=on(c,pb);float px=length(abs(pa)+abs(pb));
      #define U(F,O) gn(u*(F)+(O),ua*(F),ub*(F))
      #if GRAIN==1
        bool lie=c==0;vec2 s=lie?vec2(1.5,1.12):vec2(1.04,.46);float row=floor(u.y/s.y),x=(u.x+g1(vec2(row,7.))*s.x)/s.x,w=s.x;
        vec2 id=vec2(floor(x),row),f=vec2(fract(x)*s.x,fract(u.y/s.y)*s.y);if(g1(id+3.)>.62){w=s.x*.5;id.x+=.37*step(w,f.x);f.x=mod(f.x,w);}
        vec2 e=min(f,vec2(w,s.y)-f);bool side=e.x<e.y;vec2 to=side?vec2(ua.x,ub.x)*(f.x<w*.5?1.:-1.):vec2(ua.y,ub.y)*(f.y<s.y*.5?1.:-1.);
        vec4 m=U(7.,0.),wo=U(5.,0.),big=U(.45,3.);float wide=.03+abs(to.x)+abs(to.y),t=clamp((min(e.x,e.y)+(wo.x-.5)*.035-.01)/wide,0.,1.),thin=min(1.,.08/(.02+wide)),joint=(1.-t*t*(3.-2.*t))*thin,own=keep(ua/s.y*.7,ub/s.y*.7),k=mix(.5,g1(id*1.7+11.),own);
        rise=.034*(.43*6.*t*(1.-t)/wide*thin*(to+.035*wo.yz)+.12*m.yz+.16*big.yz);
        vec3 q=vec3(.86+.27*k)*mix(vec3(1.05,1.,.93),vec3(.95,.99,1.06),mix(.5,g1(id+5.),own));q*=.93+.14*m.x;
        if(!lie)q*=1.+own*(.1*smoothstep(.08,.02,s.y-f.y)-.12*smoothstep(.09,.02,f.y));q*=.92+.16*big.x;return mix(q,vec3(.52,.5,.52),joint);
      #elif GRAIN==2
        float q=max(.35,length(n.xz)),v=p.y/q/.42,row=floor(v),fy=fract(v);bool z=abs(n.x)*1.04>abs(n.z);vec2 dv=vec2(pa.y,pb.y)/q/.42,dx=(z?vec2(pa.z,pb.z):vec2(pa.x,pb.x))/.38;float x=(z?p.z:p.x)/.38+.5*mod(row,2.),fx=fract(x)-.5,fade=keep(vec2(dx.x,dv.x)*.8,vec2(dx.y,dv.y)*.8);if(fade<=0.)return vec3(.8);
        vec2 dl=dv-1.8*fx*dx;float wl=.12+abs(dl.x)+abs(dl.y),t=clamp((fy-(.24-.9*(.25-fx*fx)))/wl,0.,1.),ws=.07+abs(dx.x)+abs(dx.y),h=clamp((.5-abs(fx))/ws,0.,1.),lip=t*t*(3.-2.*t),side=h*h*(3.-2.*h);
        float own=.84+.32*g1(vec2(floor(x),row));rise=.034*fade*own*(.34*6.*t*(1.-t)/wl*dl-.24*6.*h*(1.-h)/ws*sign(fx)*dx-.14*dv);return mix(vec3(.8),vec3(own)*(.62+.38*lip)*(.72+.28*side)*(1.1-.2*fy),fade);
      #elif GRAIN==3
        vec4 a=U(1.7,0.),b=U(4.3,9.),w=U(4.,0.),w2=U(4.,31.),d=U(17.,0.);vec2 o=.7*vec2(w.x,w2.x),oa=.7*vec2(w.y,w2.y),ob=.7*vec2(w.z,w2.z);vec3 v=vein(gn(u*1.5+4.+o,ua*1.5+oa,ub*1.5+ob),.07);float m=smoothstep(.56,.74,U(.8,20.).x);
        float y=fract(u.y*1.3+a.x*.9)-.5,t=min(abs(y)*4.,1.),band=keep(vec2(ua.y,0.)*1.3,vec2(ub.y,0.)*1.3);vec2 dy=vec2(ua.y,ub.y)*1.3+.9*a.yz;rise=.034*(.28*a.yz+.2*b.yz-.13*m*v.yz+.1*band*24.*t*(1.-t)*sign(y)*dy+.09*d.yz);
        return vec3(.76+.28*a.x+.2*b.x)*(1.-.13*v.x*m)*(1.-.1*mix(.25,1.-t*t*(3.-2.*t),band))*(.94+.12*d.x);
      #else
        vec4 a=U(.9,0.),b=U(3.1,7.),d=U(15.,0.);vec2 k=floor(u*3.2),o=(fract(u*3.2)-.5-.5*(vec2(g1(k),g1(k+9.))-.5))*vec2(1.,1.5);float t=g1(k+21.),f=t>.55?keep(ua*9.,ub*9.):0.,r=length(o),up=(g1(k+31.)>.5?.3:-.28)*f;vec2 dir=normalize(o+1e-4)*vec2(1.,1.5)*3.2,to=vec2(dot(dir,ua),dot(dir,ub));
        float wide=.07+abs(to.x)+abs(to.y),h=clamp((.16*t-r)/wide,0.,1.),peb=h*h*(3.-2.*h);rise=.03*(.2*a.yz+.14*b.yz+.11*d.yz-up*6.*h*(1.-h)/wide*to);return vec3(.84+.2*a.x+.14*b.x)*(.93+.14*d.x)*(1.+up*peb);
      #endif
    }`, KINDS = { mason: 1, tile: 2, rock: 3, earth: 4 };
  // o: kind (one of KINDS), world (the pattern stays with the map, not with the thing), hands (lit by hand, see Hands). more: changes of its own, after all others
  function phong(params, o, more) {
    const q = o || {}, m = new T3.MeshPhongMaterial({ vertexColors: true, ...params }), key = 'phong' + (q.kind || '') + (q.world ? 'w' : '') + (q.hands ? 'h' : '') + (q.key || ''); m.customProgramCacheKey = () => key; if (q.world || q.kind) m.userData.still = true;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, SHADE); if (!q.hands) shaded(s); const head = (q.kind ? '#define GRAIN ' + KINDS[q.kind] + '\n' : '') + (q.world ? '#define WORLD\n' : '') + (q.hands ? '#define HANDS\n' : '');
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float mat;uniform vec4 wind;flat varying int vMat;varying vec3 vSpot;' + (q.world || q.kind ? '' : 'varying vec3 vOwn,vOwnN;') + (q.world || q.kind ? 'attribute vec2 lm;varying vec2 vLm;' : '') + (q.hands ? '' : SUNV)).replace('#include <project_vertex>', `#include <project_vertex>
        int M=int(mat+.5);vMat=M&63;${q.world || q.kind ? '' : 'vOwn=position;vOwnN=normal;'}{vec4 q=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          q=instanceMatrix*q;
        #endif
        vSpot=(modelMatrix*q).xyz;}
        ${q.hands ? '' : SUNAT('vSpot')}${q.world || q.kind ? 'vLm=lm;' : ''}
        // Plants lean with the breeze. Everything that belongs to one tree is moved by the same rule, so nothing comes apart; patterns and shadows stay where they were. Leaves (10) also flutter, except under snow (16384).
        if(M>63&&wind.y>0.){ float w=float((M>>6)&255)/255.*wind.y,a=wind.x*1.15-dot(vSpot.xz,wind.zw)*.3,s=.5+.32*sin(a)+.18*sin(a*1.73+vSpot.z*.35+1.);vec2 across=vec2(-wind.w,wind.z);vec3 o=vec3(0.);o.xz=wind.zw*s*w*.3+across*sin(a*.83+vSpot.x*.27)*w*.09;
          if((M&15)==10&&M<16384)o+=min(1.,w*9.)*.022*vec3(sin(wind.x*3.3+vSpot.x*2.9+vSpot.y*3.1),.7*sin(wind.x*2.9+vSpot.z*3.3+vSpot.x),sin(wind.x*3.7+vSpot.z*2.7-vSpot.y*2.3));
          mvPosition.xyz+=mat3(viewMatrix)*o;gl_Position=projectionMatrix*mvPosition; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${head}#define MANY ${MANY}
        flat varying int vMat;varying vec3 vSpot;${q.world || q.kind ? '' : 'varying vec3 vOwn,vOwnN;'}uniform int fine,glowN;uniform vec4 glowP[MANY];uniform vec3 glowC[MANY];uniform highp sampler3D gridA,gridB;uniform vec3 gridO,gridS;uniform vec4 gridK;uniform vec2 lampOn;uniform vec3 lampA,lampB;uniform vec4 cloud;${q.hands ? '' : SUNF}${q.world || q.kind ? 'varying vec2 vLm;uniform sampler2D lmap;uniform float lmK;' : ''}
        ${PASSING}
        float vGloss=.1,vTight=12.,vMetal=0.,vSkin=0.;vec3 vTint=vec3(1.);` + HAZE + SOFT + (q.kind ? PATTERN : STUFF))
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        { float px=length(fwidth(vSpot)),h=1.;int k=vMat&15;
          #ifdef GRAIN
            vec3 pa=dFdx(vSpot),pb=dFdy(vSpot);vTint=grain(vSpot,pa,pb,normalize(cross(pa,pb)));vGloss=.22;vTight=14.;
          #else
            #ifdef WORLD
              vec3 P=vSpot,pa=dFdx(P),pb=dFdy(P),Q=normalize(cross(pa,pb));h=7.;
            #else
              vec3 P=vOwn,pa=dFdx(P),pb=dFdy(P),Q=vOwnN;
            #endif
            if(fine>0)vTint=stuff(k,vMat>>4,P,pa,pb,Q,vGloss,vTight,vMetal);
          #endif
          diffuseColor.rgb*=vTint;vSkin=k==6?1.:0.;
          #ifdef HANDS
            h*=.5;
          #endif
          if(fine>0){h*=clamp(1.3-px*GRADE,0.,1.);vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),r1=cross(b,normal),r2=cross(normal,a);float d=dot(a,r1);rise*=h/vec2(max(length(a),1e-6),max(length(b),1e-6));rise/=sqrt(1.+dot(rise,rise)*1.4);vec3 bent=abs(d)*normal-sign(d)*(rise.x*length(a)*r1+rise.y*length(b)*r2);float l=length(bent);if(l>0.)normal=bent/l;}
        }`.replace('GRADE', q.world || q.kind ? '14.' : '60.'))
        .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb=hazy(gl_FragColor.rgb,vSpot);')
        .replace('#include <lights_phong_fragment>', `BlinnPhongMaterial material;vec3 base=diffuseColor.rgb;
        material.diffuseColor=base*(1.-vMetal*.72);material.specularColor=mix(vec3(.05),base*.55+.04,vMetal);material.specularShininess=vTight;material.specularStrength=vGloss;`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 N=normal,W=geometryViewDir;float edge=1.-saturate(dot(N,W));
          #ifndef HANDS
            { float c=passing(vSpot);reflectedLight.directDiffuse*=1.-c;reflectedLight.directSpecular*=1.-c;reflectedLight.indirectDiffuse*=1.-c*.22; }
          #endif
          #if NUM_HEMI_LIGHTS>0
            vec3 up=hemisphereLights[0].direction,sky=hemisphereLights[0].skyColor,gnd=hemisphereLights[0].groundColor;
            if(vMetal>0.||vGloss>.3){float t=dot(reflect(-W,N),up);vec3 env=mix(gnd*.55,sky,smoothstep(-.2,.45,t))*(1.-.45*smoothstep(.2,.0,abs(t+.02)));reflectedLight.indirectSpecular+=env*material.specularColor*(vMetal>0.?.95:.5)*(.55+.45*edge)*vGloss;}
            #ifndef WORLD
              reflectedLight.indirectDiffuse+=sky*(base*.16+.012)*edge*edge*edge*(.5+.5*dot(N,up));
            #endif
          #endif
          #ifndef HANDS
            if(gridK.x>0.){ vec3 wn=inverseTransformDirection(N,viewMatrix),c=(vSpot+wn*gridK.w-gridO)*gridS;
              if(all(greaterThan(c,vec3(0.)))&&all(lessThan(c,vec3(1.)))){ vec4 A=texture(gridA,c),B=texture(gridB,c);
                #if defined(WORLD)||defined(GRAIN)
                  float much=gridK.y;
                #else
                  float much=gridK.x;
                #endif
                vec3 d=B.xyz*2.-1.;float dl=length(d);d=(viewMatrix*vec4(d/max(dl,1e-3),0.)).xyz;float nd=dot(N,d),w=mix(1.,max(0.,nd*(.8+.2*vSkin)+.2+.2*vSkin)*1.45,clamp(dl*1.3,0.,1.));vec3 L=A.rgb*A.rgb*gridK.z*much;
                #if defined(WORLD)||defined(GRAIN)
                  // Baked lamplight, with the relief of the surface still catching it. Pieces that the lamps never reach lie at the very edge of the picture
                  if(vLm.x>0.&&lmK>0.){ float n0=dot(nonPerturbedNormal,d);w=clamp((max(nd,-.25)*.8+.55)/(max(n0,-.25)*.8+.55),.7,1.35);w=mix(1.,w,clamp(dl*1.3,0.,1.));L=vLm.x>.9999?vec3(0.):textureLod(lmap,vLm,0.).rgb;L*=L*4.; }
                  else if(vLm.x>0.)L/=max(much,.45);
                #endif
                { float hi=max(L.r,max(L.g,L.b)),lo=min(L.r,min(L.g,L.b)),sat=hi>0.?clamp((hi-lo)/hi*1.2,0.,1.)*.82:0.;if(vSpot.z<0.&&lampOn.x>.5)L=mix(vec3(hi),lampA*hi,sat);if(vSpot.z>=0.&&lampOn.y>.5)L=mix(vec3(hi),lampB*hi,sat); }
                reflectedLight.indirectDiffuse*=mix(1.,A.a,.62);reflectedLight.indirectSpecular*=mix(1.,A.a,.62);
                reflectedLight.directDiffuse+=L*w*material.diffuseColor;if(nd>0.)reflectedLight.directSpecular+=L*dl*BRDF_BlinnPhong(d,W,N,material.specularColor,vTight)*vGloss*PI*.5;
              } }
            for(int i=0;i<MANY;i++){ if(i>=glowN)break;vec3 d=glowP[i].xyz-vSpot;float l=length(d),a=1.-l/glowP[i].w;if(a<=0.)continue;d=(viewMatrix*vec4(d/max(l,1e-3),0.)).xyz;vec3 L=glowC[i]*a*a*.42;float nd=dot(N,d);
              reflectedLight.directDiffuse+=L*max(0.,nd*.8+.2)*material.diffuseColor;if(nd>0.)reflectedLight.directSpecular+=L*BRDF_BlinnPhong(d,W,N,material.specularColor,vTight)*vGloss*PI*.4; }
          #endif
        }`)
        .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,.74+.34*(1.-exp(-(outgoingLight-.74)/.34)),step(vec3(.74),outgoingLight));\n#include <opaque_fragment>');
      if (more) more(s);
    }; return m;
  }
  const flat = phong(), built = phong({}, { world: true });
  const glimmer = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt,vEye;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt=position;vEye=-mvPosition.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt,vEye;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 n=normalize(cross(dFdx(vEye),dFdy(vEye)));float f=abs(dot(n,normalize(vEye))),hi=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));vec3 p=vAt*3.;float streak=.5+.5*sin(p.x*2.3+p.y*1.1+sin(p.z*2.1+p.y)*1.7);
        diffuseColor.rgb=mix(diffuseColor.rgb*diffuseColor.rgb/max(hi,1e-3)*1.02,mix(diffuseColor.rgb,vec3(hi),.22),smoothstep(.15,.95,f)*.75+.25*streak); }`); };
  const lit = new T3.MeshBasicMaterial({ vertexColors: true, fog: true }); lit.customProgramCacheKey = () => 'glimmer'; lit.onBeforeCompile = glimmer; hazed(lit); lit.customProgramCacheKey = () => 'glimmer';
  const grains = {}, grain = (kind) => grains[kind] || (grains[kind] = phong({}, { kind }));

  // ---- Characters (facing -z, feet at 0) -----------------------------------
  const STEEL = '#c9d3dc', WOOD = '#7a5230', GOLD = '#f0bf4c', BONE = '#ebe4cb', DARK = '#1b1426';
  const cache = {}, STRING = 0.32;            // how far behind the grip a bow's string rests
  // ---- Wizards' staffs. The hand holds them at 0; the gem rests in a grip at GEM.
  const GEM = 1.15, TAU = Math.PI * 2;
  const tube = (pts, r, seg, sides) => new T3.TubeGeometry(new T3.CatmullRomCurve3(pts), seg, r, sides || 5);
  // A tube that narrows to a point, for roots and claws
  function taper(pts, r0, r1, seg, sides) {
    const g = tube(pts, 1, seg, sides), P = g.attributes.position, c = new T3.CatmullRomCurve3(pts), n = (sides || 5) + 1, o = new T3.Vector3();
    for (let i = 0; i <= seg; i++) { c.getPointAt(i / seg, o); const r = r0 + (r1 - r0) * i / seg; for (let j = 0; j < n; j++) { const q = i * n + j; P.setXYZ(q, o.x + (P.getX(q) - o.x) * r, o.y + (P.getY(q) - o.y) * r, o.z + (P.getZ(q) - o.z) * r); } }
    return g;
  }
  const coil = (y0, y1, turns, r, a0, n) => Array.from({ length: n }, (_, i) => { const u = i / (n - 1), a = a0 + u * turns * TAU; return V(Math.cos(a) * r, y0 + (y1 - y0) * u, Math.sin(a) * r); });
  function band(k, y, r, h, color, stud) { k.add(cyl(r, r, 10), color, 0, y, 0, 0, 0, 0, 1, h, 1); for (const s of [-1, 1]) k.add(cyl(r * 1.14, r * 1.14, 10), color, 0, y + s * h / 2, 0, 0, 0, 0, 1, h * 0.24, 1); if (stud) for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.4; k.add(ball, stud, Math.cos(a) * r, y, Math.sin(a) * r, 0, 0, 0, h * 0.27); } }
  // Gnomes: three living branches twisted together, bound in gold, with roots closing round the gem
  function woodStaff(k) {
    const dark = '#5b3a20', mid = '#8a5c34', pale = '#a9763f', leaf = '#5fae3c';
    k.add(tube([V(0, -0.8, 0), V(0.012, -0.4, 0.008), V(-0.01, 0, -0.008), V(0.012, 0.45, 0.006), V(0, 0.93, 0)], 0.026, 14, 6), dark, 0, 0, 0);
    k.add(tube(coil(-0.76, 0.9, 2.6, 0.026, 0, 26), 0.0165, 48, 5), mid, 0, 0, 0).add(tube(coil(-0.7, 0.92, 2.6, 0.027, TAU / 2, 26), 0.0145, 48, 5), pale, 0, 0, 0);
    k.add(tube(coil(0.2, 0.86, -2.2, 0.039, 1, 18), 0.006, 34, 4), GOLD, 0, 0, 0);                                                         // gold wire
    k.add(cone12, GOLD, 0, -0.84, 0, Math.PI, 0, 0, 0.042, 0.13, 0.042); band(k, -0.74, 0.045, 0.045, GOLD); band(k, 0.17, 0.05, 0.05, GOLD, '#e2443c'); band(k, 0.88, 0.055, 0.055, GOLD, '#e2443c');
    for (let i = 0; i < 9; i++) k.add(cyl(0.047, 0.047, 9), i % 2 ? '#6b2f2a' : '#7f3a32', 0, -0.13 + i * 0.03, 0, 0.09, 0, 0.05, i % 2 ? 0.95 : 1, 0.031, i % 2 ? 0.95 : 1);             // leather grip
    for (let i = 0; i < 5; i++) {                                                                                                          // roots, some forked
      const a = i * TAU / 5 + 0.3, c = Math.cos(a), n = Math.sin(a), b = a + 0.45, at = (r, y, w) => V(Math.cos(a + (w || 0)) * r, y, Math.sin(a + (w || 0)) * r);
      k.add(taper([at(0.03, 0.88), at(0.075, 0.95, 0.1), at(0.128, 1.05, 0.25), at(0.137, 1.15, 0.4), at(0.112, 1.235, 0.5)], 0.021, 0.006, 11, 5), i % 2 ? mid : pale, 0, 0, 0);
      if (i % 2) k.add(taper([at(0.115, 1.03, 0.2), at(0.165, 1.08, 0.1), at(0.18, 1.14, 0.02)], 0.011, 0.004, 5, 4), mid, 0, 0, 0);
      if (i % 2 === 0) k.add(ball, leaf, Math.cos(b) * 0.085, 0.96, Math.sin(b) * 0.085, 0.5 * n, -a, 0.9 * c, 0.042, 0.008, 0.021);
    }
    k.add(taper([V(0.02, 0.42, 0.02), V(0.07, 0.48, 0.03), V(0.085, 0.55, 0.02)], 0.011, 0.004, 5, 4), pale, 0, 0, 0).add(ball, leaf, 0.1, 0.57, 0.02, 0, 0.3, 0.7, 0.045, 0.008, 0.022).add(ball, leaf, 0.066, 0.5, 0.055, 0.6, 0.8, 0.2, 0.034, 0.007, 0.018);
  }
  // Undead: black iron wound with thorns, a spine up the shaft, and a small horned skull below the claws
  function boneStaff(k) {
    const iron = '#3a3547', edge = '#575068', old = '#cfc6a6', violet = '#6a3fa0';
    k.add(cyl(0.024, 0.03, 7), iron, 0, 0.06, 0, 0, 0, 0, 1, 1.72, 1).add(tube(coil(-0.72, -0.2, 2.5, 0.031, 0, 16), 0.008, 30, 4), edge, 0, 0, 0);
    for (let i = 0; i < 7; i++) { const a = i * 2.1, y = -0.68 + i * 0.075; k.add(cone, edge, Math.cos(a) * 0.045, y, Math.sin(a) * 0.045, Math.sin(a) * 1.2, 0, Math.cos(a) * -1.2, 0.01, 0.045, 0.01); }             // thorns
    k.add(new T3.ConeGeometry(1, 1, 5), edge, 0, -0.86, 0, Math.PI, 0, 0, 0.034, 0.18, 0.034); band(k, -0.74, 0.04, 0.03, edge); band(k, 0.18, 0.044, 0.035, edge, '#86ec52'); band(k, 0.71, 0.046, 0.035, edge);
    for (let i = 0; i < 9; i++) k.add(cyl(0.04, 0.04, 8), i % 2 ? '#3d2360' : violet, 0, -0.13 + i * 0.03, 0, -0.1, 0, 0.06, i % 2 ? 0.94 : 1, 0.031, i % 2 ? 0.94 : 1);                                            // cloth grip
    for (let i = 0; i < 7; i++) { const y = 0.25 + i * 0.066, w = 0.052 - Math.abs(i - 3) * 0.002; k.add(cyl(w * 0.86, w, 7), i % 2 ? BONE : old, 0, y, 0, 0, 0, 0, 1, 0.04, 1).add(cone, BONE, 0, y + 0.004, w + 0.014, 1.9, 0, 0, 0.013, 0.06, 0.013); for (const s of [-1, 1]) k.add(cone, old, s * (w + 0.012), y, 0, 0, 0, -s * 1.75, 0.012, 0.05, 0.012); }      // spine
    k.add(ball, BONE, 0, 0.845, -0.02, 0, 0, 0, 0.086, 0.082, 0.092).add(box, BONE, 0, 0.775, -0.055, 0, 0, 0, 0.082, 0.05, 0.07).add(box, old, 0, 0.738, -0.045, 0.25, 0, 0, 0.074, 0.022, 0.07).add(cone, DARK, 0, 0.812, -0.107, 0, 0, 0, 0.012, 0.028, 0.012);
    for (let i = -2; i <= 2; i++) k.add(box, '#fffdf0', i * 0.0155, 0.752, -0.09, 0, 0, 0, 0.011, 0.024, 0.008);
    for (const s of [-1, 1]) { k.add(ball, DARK, s * 0.035, 0.85, -0.094, 0, 0, 0, 0.026, 0.025, 0.02).add(ball, '#8dff4f', s * 0.035, 0.85, -0.111, 0, 0, 0, 0.009); k.add(taper([V(s * 0.06, 0.89, 0), V(s * 0.125, 0.9, 0.01), V(s * 0.165, 0.95, 0), V(s * 0.16, 1.02, -0.02)], 0.022, 0.004, 9, 5), old, 0, 0, 0); }
    band(k, 0.94, 0.05, 0.03, edge);
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8, at = (r, y) => V(Math.cos(a) * r, y, Math.sin(a) * r); k.add(taper([at(0.035, 0.94), at(0.1, 0.985), at(0.142, 1.07), at(0.138, 1.17), at(0.1, 1.255)], 0.02, 0.004, 11, 4), iron, 0, 0, 0).add(ball, edge, Math.cos(a) * 0.139, 1.06, Math.sin(a) * 0.139, 0, 0, 0, 0.022); }
  }
  // An octahedron: eight plain faces in alternating shades with bright edges, centred on itself
  function gemKit(g, team) {
    const { hue, edge } = TEAM[team].gem, r = 0.118;
    const top = V(0, r, 0), low = V(0, -r, 0), rim = [0, 1, 2, 3].map((i) => V(Math.cos(i * TAU / 4) * r, 0, Math.sin(i * TAU / 4) * r));
    const face = (a, b, c, color) => { const q = new T3.BufferGeometry().setFromPoints([a, b, c]); g.add(q, color, 0, 0, 0); };
    for (let i = 0; i < 4; i++) { const a = rim[i], b = rim[(i + 1) % 4]; face(top, b, a, hue[i % 2 ? 1 : 2]); face(low, a, b, hue[i % 2 ? 1 : 0]); g.limb(edge, a, b, 0.0035, 0.0035, 4).limb(edge, a, top, 0.0035, 0.0035, 4).limb(edge, a, low, 0.0035, 0.0035, 4); }
  }
  const FULLGEM = new T3.Color('#ffffff');
  let gemDot = null;
  // The gem on a staff: brightens while charging; at full charge it tumbles in its grip, never quite the same way twice
  // Follows a waiting time smoothly, also online, where it arrives rounded to a tenth of a second
  class Countdown { constructor() { this.t = 0; } tick(v, dt) { this.t = Math.max(0, this.t - dt); if (!v || Math.abs(this.t - v) > 0.06) this.t = v; return this.t; } }
  class Gem {
    constructor(geo, team, parent) {
      this.team = team; this.glow = 0; this.wild = 0; this.g = new T3.Group(); this.g.position.y = GEM; parent.add(this.g);
      this.o = mesh(geo, new T3.MeshBasicMaterial({ vertexColors: true, side: T3.DoubleSide }), false); this.g.add(this.o); this.pale = mesh(geo, new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }), false); this.pale.visible = false; this.g.add(this.pale); gemDot = gemDot || dotTexture();
      this.halo = [0, 1].map((i) => { const h = new T3.Sprite(new T3.SpriteMaterial({ map: gemDot, color: i ? 0xffffff : TEAM[team].gem.halo, blending: T3.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); this.g.add(h); return h; });
      this.light = null;
    }
    // wait: seconds until the staff can fire again. After a shot the gem fades, and goes out just as it is ready: from a faint glow, or from full after a charged one
    update(charge, dt, time, wait) {
      const was = this.cool ? this.cool.t : 0, left = (this.cool = this.cool || new Countdown()).tick(wait || 0, dt); if (left > was + 0.1) { this.peak = Math.max(0.42, this.glow); this.from = left; }
      const full = charge >= 1, ease = (now, to, up, down) => now + (to - now) * Math.min(1, dt * (to > now ? up : down));
      this.glow = left > 0 ? Math.max(charge, this.peak * left / this.from) : ease(this.glow, charge, 30, 7); this.wild = full ? Math.min(1, this.wild + dt * 5) : Math.max(0, this.wild - dt * 4);
      _v.set(0, 1, 0).applyQuaternion(this.o.quaternion); this.o.quaternion.premultiply(_qa.setFromUnitVectors(_v, UP)).premultiply(_qb.setFromAxisAngle(UP, (0.12 + this.wild * 6.2) * dt));      // turns upright at one steady rate, about a turn a second
      const k = this.glow, beat = full ? beatOf(time) * k : 0, c = this.o.material.color;
      c.copy(TEAM[this.team].gem.dim).lerp(FULLGEM, k).multiplyScalar(0.62 + k * 0.95); this.pale.visible = beat > 0.01; this.pale.material.opacity = beat * 0.8; this.pale.quaternion.copy(this.o.quaternion); this.pale.scale.setScalar(1.015 + k * 0.08);
      this.o.scale.setScalar(1 + k * 0.08);
      this.halo[0].material.opacity = 0.1 + k * 0.6 + beat * 0.12; this.halo[0].scale.setScalar(0.3 + k * 0.42 + beat * 0.05); this.halo[1].material.opacity = k * k * 0.45; this.halo[1].scale.setScalar(0.12 + k * 0.2);
      if (this.light) this.light.intensity = 0.05 + k * 1.1 + beat * 0.2;
    }
    dim(a) { this.o.material.transparent = a < 1; this.o.material.opacity = a; if (a < 1) this.pale.visible = false; for (const h of this.halo) h.material.opacity *= a; }
  }
  function weaponKits(role, team) {
    const k = new Kit(), g = new Kit(), u = team === 1, F = root.FOLKART[team]; k.tool = true;
    if (role === 'wizard') { if (F) F.staff(k); else (u ? boneStaff : woodStaff)(k); gemKit(g, team); }
    else if (role === 'warrior') swordKit(k, u, F && F.sword); else if (role === 'assassin') daggerKit(k, u, F && F.sword); else bowKit(k, u, F && F.bow);
    if (F && F.trim) F.trim(k, role); return { k, g };
  }
  // ---- Shapes shared by the decorated gear
  const flatShape = (pts, d) => { const q = new T3.Shape(); pts.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); const g = new T3.ExtrudeGeometry(q, { depth: d || 0.2, bevelEnabled: false }); g.translate(0, 0, -(d || 0.2) / 2); return g; };
  const star = flatShape(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, r = i % 2 ? 0.42 : 1; return [Math.sin(a) * r, Math.cos(a) * r]; }));
  const leafShape = flatShape([[0, -1], [0.34, -0.45], [0.42, 0.05], [0.26, 0.55], [0, 1], [-0.26, 0.55], [-0.42, 0.05], [-0.34, -0.45]]);
  const diamond = flatShape([[0, 1], [0.6, 0], [0, -1], [-0.6, 0]]), moon = flatShape(Array.from({ length: 22 }, (_, i) => { const out = i < 13, a = out ? 0.7 + i / 12 * 4.9 : 5.4 - (i - 13) / 8 * 4.5; return out ? [Math.cos(a), Math.sin(a)] : [Math.cos(a) * 0.74 + 0.36, Math.sin(a) * 0.74]; }));
  const buckleRing = new T3.TorusGeometry(1, 0.2, 5, 4); buckleRing.rotateZ(Math.PI / 4); buckleRing.userData.crease = 0.75; const thinRing = new T3.TorusGeometry(1, 0.05, 5, 18), wrapRing = new T3.TorusGeometry(1, 0.34, 6, 9, 4.5); wrapRing.rotateX(Math.PI / 2); wrapRing.rotateY(Math.PI / 2 + 2.25);
  const prism = new T3.CylinderGeometry(1, 1, 1, 4, 1), spire = new T3.ConeGeometry(1, 1, 4);       // four-sided: a blade with a ridge down each face
  // A sword's blade and its point: a ridge down each face, and sharpened edges that run together at the tip. Measured in meters. out: the edges or the middle
  const BEVEL = 0.64, blade = (from, to, tip, w, t, part) => {
    const P = [], tri = (...c) => c.forEach((v) => P.push(...v)), ring = (y) => [[w, 0], [w * BEVEL, t * 0.74], [0, t], [-w * BEVEL, t * 0.74], [-w, 0], [-w * BEVEL, -t * 0.74], [0, -t], [w * BEVEL, -t * 0.74]].map(([x, z]) => [x, y, z]), A = ring(from), B = ring(to), T = [0, tip, 0];
    for (let i = 0; i < 8; i++) { const n = (i + 1) % 8, sharp = i % 4 === 0 || i % 4 === 3; if (part && (part === 'edge') !== sharp) continue; tri(A[i], B[n], A[n], A[i], B[i], B[n], B[i], T, B[n]); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.userData.sharp = true; return g;
  }, LONG = [0.17, 1.28, 1.55, 0.104, 0.027], bladeFlat = blade(...LONG, 'flat'), bladeEdge = blade(...LONG, 'edge'), bladeSkin = blade(0.175, 1.295, 1.585, 0.112, 0.035);
  const engrave = (k, color, y0, n, gap, z, size) => { for (const f of [-1, 1]) for (let i = 0; i < n; i++) { const y = y0 + i * gap, q = f * z; k.add(box, color, 0, y, q, 0, 0, 0, size * 0.22, size * 1.5, 0.006); if (i % 3 !== 1) k.add(box, color, size * 0.32, y + size * 0.35, q, 0, 0, -0.8, size * 0.2, size * 0.85, 0.006); if (i % 3 !== 2) k.add(box, color, -size * 0.32, y - size * 0.2, q, 0, 0, -0.8, size * 0.2, size * 0.85, 0.006); } };
  function swordKit(k, u, S) {
    const { steel, bright, deep, gold, dark, rune, gem, grip, wire, barbs } = S || (u ? { steel: '#aab89f', bright: '#dff0cf', deep: '#6f7f68', gold: '#8d5cc4', dark: '#4a2a72', rune: '#7bea3f', gem: '#86ec52', grip: DARK, wire: '#8fdc5a', barbs: true } : { steel: '#cfd9e2', bright: '#ffffff', deep: '#8ea0b2', gold: GOLD, dark: '#b87f1e', rune: '#4aa8dd', gem: '#e2443c', grip: '#5a3a24', wire: '#f3dfa6' });
    k.add(bladeFlat, steely(steel, 0.78), 0, 0, 0).add(bladeEdge, steely(bright), 0, 0, 0);
    for (const f of [-1, 1]) k.add(box, steely(deep), 0, 0.66, f * 0.0225, 0, 0, 0, 0.03, 0.86, 0.014);                                                                 // groove
    engrave(k, rune, 0.34, 6, 0.125, 0.031, 0.034);
    k.add(prism, gold, 0, 0.215, 0, 0, 0, 0, 0.122, 0.11, 0.045).add(cyl(0.05, 0.062, 8), dark, 0, 0.15, 0, 0, 0, 0, 1, 0.05, 1);                                      // collar
    for (const q of [-1, 1]) {                                                                                                                                 // guard with curled ends
      k.add(taper([V(0, 0.12, 0), V(q * 0.1, 0.12, 0), V(q * 0.2, 0.135, 0), V(q * 0.275, 0.185, 0), V(q * 0.268, 0.245, 0), V(q * 0.222, 0.235, 0)], 0.042, 0.02, 14, 7), gold, 0, 0, 0).add(ball, dark, q * 0.222, 0.235, 0, 0, 0, 0, 0.03).add(thinRing, dark, q * 0.13, 0.123, 0, 0, Math.PI / 2, 0, 0.046, 0.046, 0.15);
      k.add(diamond, gem, 0, 0.125, q * 0.048, 0, 0, 0, 0.03, 0.036, 0.08);
    }
    k.add(rod, grip, 0, 0, 0, 0, 0, 0, 0.03, 0.24, 0.03).add(tube(coil(-0.105, 0.09, 6, 0.032, 0, 40), 0.0085, 60, 4), wire, 0, 0, 0);          // wire-wound grip
    k.add(cyl(0.045, 0.036, 8), gold, 0, -0.125, 0, 0, 0, 0, 1, 0.035, 1).add(orb, gem, 0, -0.178, 0, 0, 0, 0, 0.052);
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.78; k.add(taper([V(Math.cos(a) * 0.035, -0.135, Math.sin(a) * 0.035), V(Math.cos(a) * 0.06, -0.178, Math.sin(a) * 0.06), V(Math.cos(a) * 0.022, -0.232, Math.sin(a) * 0.022)], 0.012, 0.005, 6, 4), gold, 0, 0, 0); }
    if (barbs) for (const q of [-1, 1]) for (const f of [0, 1]) k.add(cone, steely(bright), q * 0.115, 0.32 + f * 0.09, 0, 0, 0, -q * 0.85, 0.022, 0.075, 0.012);                    // barbs above the guard
  }
  function daggerKit(k, u, S) {
    // one sharp, curved edge (facing forward) and a flat spine
    const cut = (pts, d) => { const q = new T3.Shape(); q.moveTo(pts[0], pts[1]); q.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); q.quadraticCurveTo(pts[6], pts[7], pts[8], pts[9]); q.closePath(); const x = new T3.ExtrudeGeometry(q, { depth: d, bevelEnabled: false, curveSegments: 9 }); x.translate(0, 0, -d / 2); return x; };
    const D = S ? { ...S, back: S.deep, spine: S.steel, notch: S.deep } : u ? { gold: '#8d5cc4', dark: '#4a2a72', gem: '#86ec52', rune: '#5fc42f', spine: '#93a886', bright: '#dcffc6', back: '#5f7255', notch: '#6c7d62', grip: DARK, wire: '#8fdc5a' } : { gold: GOLD, dark: '#b87f1e', gem: '#e2443c', rune: '#4aa8dd', spine: '#9fb0bf', bright: '#f3f8fc', back: '#71879b', notch: '#7d90a3', grip: '#4d2f1d', wire: '#f3dfa6' }, { gold, dark, gem, rune } = D;
    k.add(cut([-0.035, 0.002, -0.045, 0.3, 0.084, 0.527, 0.148, 0.22, 0.042, 0.002], 0.024), steely(D.spine), 0, 0.07, 0, 0, Math.PI / 2, 0, 1);
    k.add(cut([0.05, 0, 0.16, 0.22, 0.09, 0.54, 0.095, 0.24, 0.018, 0], 0.03), steely(D.bright), 0, 0.07, 0, 0, Math.PI / 2, 0, 1);
    for (const f of [-1, 1]) { k.add(taper([V(f * 0.0145, 0.12, 0.012), V(f * 0.0145, 0.26, 0.008), V(f * 0.0145, 0.38, -0.016), V(f * 0.0145, 0.48, -0.05)], 0.008, 0.002, 9, 4), steely(D.back), 0, 0, 0); for (let i = 0; i < 4; i++) k.add(box, rune, f * 0.016, 0.16 + i * 0.055, -0.035 - (i === 1 || i === 2 ? 0.008 : 0), 0.7 * (i % 2 ? 1 : -1), 0, 0, 0.004, 0.03, 0.008); }
    for (let i = 0; i < 4; i++) k.add(box, steely(D.notch), 0, 0.13 + i * 0.036, 0.04, 0.5, 0, 0, 0.032, 0.012, 0.014);                                   // notches along the spine
    for (const q of [-1, 1]) k.add(taper([V(0, 0.06, 0), V(0, 0.055, q * 0.05), V(0, 0.075, q * 0.09), V(0, 0.11, q * 0.098)], 0.026, 0.01, 8, 6), gold, 0, 0, 0).add(ball, dark, 0, 0.115, q * 0.098, 0, 0, 0, 0.015).add(diamond, gem, q * 0.027, 0.062, 0, 0, Math.PI / 2, 0, 0.02, 0.024, 0.05);
    k.add(rod, D.grip, 0, -0.045, 0, 0, 0, 0, 0.023, 0.19, 0.023).add(tube(coil(-0.125, 0.035, 6, 0.024, 0, 38), 0.0065, 52, 4), D.wire, 0, 0, 0);
    k.add(cyl(0.032, 0.026, 8), gold, 0, -0.142, 0, 0, 0, 0, 1, 0.022, 1).add(orb, gem, 0, -0.175, 0, 0, 0, 0, 0.029).add(thinRing, gold, 0, -0.175, 0, 0, 0, 0, 0.033, 0.033, 0.22).add(thinRing, gold, 0, -0.175, 0, 0, Math.PI / 2, 0, 0.033, 0.033, 0.22);
  }
  function bowKit(k, u, S) {
    // The grip sits at the middle, where the hand is; the limbs sweep back to the string (z = STRING, y = +-0.61)
    const { wood, pale, wrap, wrapD, gold, gem, thorns, vine, leaf, bud } = S || (u ? { wood: BONE, pale: '#bfb491', wrap: '#6a3fa0', wrapD: '#472a6b', gold: '#79d94a', gem: '#b6ff8a', thorns: '#fffdf0' } : { wood: '#8a5a33', pale: '#b98247', wrap: '#c23a33', wrapD: '#a32f29', gold: GOLD, gem: '#6cd0ff', vine: '#4f9a34', leaf: '#6cc24a' });
    for (const s of [-1, 1]) {
      const P = [V(0, s * 0.06, -0.004), V(0, s * 0.2, 0.004), V(0, s * 0.36, 0.07), V(0, s * 0.5, 0.18), V(0, s * 0.6, STRING - 0.01), V(0, s * 0.665, STRING - 0.035)], c = new T3.CatmullRomCurve3(P), at = (t) => c.getPointAt(t);
      k.add(taper(P, 0.034, 0.013, 18, 7), wood, 0, 0, 0).add(taper(P.map((q) => V(0, q.y, q.z - 0.02)), 0.02, 0.006, 16, 5), pale, 0, 0, 0);                                    // a paler strip along the front
      k.add(taper([at(1), V(0, s * 0.70, STRING - 0.075), V(0, s * 0.71, STRING - 0.115), V(0, s * 0.685, STRING - 0.13)], 0.014, 0.006, 8, 5), gold, 0, 0, 0);               // curled tips
      for (const [t, r] of [[0.08, 0.039], [0.3, 0.036], [0.62, 0.028], [0.86, 0.023]]) { const q = at(t), d = c.getTangentAt(t), e = new T3.Euler().setFromQuaternion(new T3.Quaternion().setFromUnitVectors(V(0, 1, 0), d)); k.add(cyl(r, r, 8), gold, q.x, q.y, q.z, e.x, e.y, e.z, 1, 0.014, 1).add(cyl(r * 0.96, r * 0.96, 8), wrap, q.x + d.x * 0.018, q.y + d.y * 0.018, q.z + d.z * 0.018, e.x, e.y, e.z, 1, 0.022, 1).add(cyl(r, r, 8), gold, q.x + d.x * 0.036, q.y + d.y * 0.036, q.z + d.z * 0.036, e.x, e.y, e.z, 1, 0.014, 1); }
      if (thorns) for (const t of [0.42, 0.5, 0.74]) { const q = at(t); k.add(cone, thorns, 0, q.y, q.z - 0.04, -Math.PI / 2, 0, 0, 0.012, 0.055, 0.012); }                          // thorns of bone
      if (vine) { const V1 = Array.from({ length: 16 }, (_, i) => { const t = 0.34 + i / 15 * 0.26, q = at(t), a = i / 15 * TAU * 1.7; return V(Math.cos(a) * 0.033, q.y, q.z + Math.sin(a) * 0.033); }); k.add(new T3.TubeGeometry(new T3.CatmullRomCurve3(V1), 26, 0.0055, 4), vine, 0, 0, 0); for (const i of [3, 8, 13]) k.add(leafShape, bud && i === 8 ? bud : leaf, V1[i].x * 1.7, V1[i].y, V1[i].z * 1.0 - 0.01, 0.3, 0.6, i, 0.018, 0.034, 0.02); }      // ivy
    }
    for (let i = 0; i < 9; i++) k.add(cyl(0.037, 0.037, 8), i % 2 ? wrap : wrapD, 0, -0.092 + i * 0.023, 0, 0.1, 0, 0, i % 2 ? 1.05 : 1, 0.024, i % 2 ? 1.05 : 1);
    k.add(diamond, gem, 0, 0.115, -0.04, 0, 0, 0, 0.016, 0.026, 0.05);
  }
  const SHIELD = [{ field: '#6cbdec', deep: '#4a9fd4', metal: STEEL, gold: GOLD, strap: '#a3452f', mark: '#dc3a32', dot: '#fffaf0' }, { field: '#5b3386', deep: '#472a6b', metal: BONE, gold: '#8fdc5a', strap: '#472a6b', mark: BONE, dot: DARK },
    { field: '#7cc653', deep: '#4f9a3c', metal: '#8a6238', gold: '#ffb3dc', strap: '#5a7a3a', mark: '#fff3e0', dot: '#ff6fbd' }, { field: '#a32a24', deep: '#4a2724', metal: '#8f979f', gold: '#d9a93c', strap: '#5a3a24', mark: '#d9a93c', dot: '#fff0b0' }, { field: '#96683c', deep: '#6d4a2b', metal: '#77675a', gold: '#b9a88c', strap: '#4a3626', mark: '#e9e2c4', dot: '#c42a22' }];
  function shieldKit(team) {
    const k = new Kit(), u = team === 1, F = root.FOLKART[team], { field, deep, metal, gold, strap } = SHIELD[team], z = -0.036, disc = cyl(1, 1, 22);
    k.add(disc, field, 0, 0, 0, Math.PI / 2, 0, 0, 0.45, 0.062, 0.45);
    for (const i of [0, 2]) { const q = new T3.CircleGeometry(0.405, 8, i * TAU / 4 + 0.785, TAU / 4); q.rotateY(Math.PI); k.add(q, deep, 0, 0, z); }                             // quartered field
    k.add(new T3.TorusGeometry(0.45, 0.034, 7, 26), metal, 0, 0, -0.012).add(new T3.TorusGeometry(0.385, 0.01, 5, 26), gold, 0, 0, z);
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; k.add(ball, gold, Math.cos(a) * 0.45, Math.sin(a) * 0.45, -0.046, 0, 0, 0, 0.0185); if (u && i % 2 === 0) k.add(cone, '#fffdf0', Math.cos(a) * 0.51, Math.sin(a) * 0.51, -0.012, 0, 0, a - Math.PI / 2, 0.026, 0.085, 0.026); }
    if (F) F.crest(k, z); else if (u) {                                                       // a skull in bone
      k.add(orb, BONE, 0, 0.055, z - 0.012, 0, 0, 0, 0.165, 0.15, 0.06).add(box, BONE, 0, -0.09, z - 0.014, 0, 0, 0, 0.16, 0.12, 0.055);
      for (const s of [-1, 1]) k.add(ball, DARK, s * 0.066, 0.04, z - 0.062, 0, 0, s * 0.2, 0.046, 0.05, 0.016).add(ball, '#8dff4f', s * 0.066, 0.045, z - 0.078, 0, 0, 0, 0.014).add(box, '#cfc6a6', s * 0.07, 0.108, z - 0.05, 0, 0, s * -0.3, 0.09, 0.02, 0.03);
      k.add(diamond, DARK, 0, -0.035, z - 0.05, 0, 0, 0, 0.024, 0.028, 0.06); for (let i = -2; i <= 2; i++) k.add(box, DARK, i * 0.029, -0.115, z - 0.042, 0, 0, 0, 0.006, 0.062, 0.004);
      for (const s of [-1, 1]) k.limb('#cfc6a6', V(s * 0.28, 0.24, z - 0.006), V(s * 0.13, 0.12, z - 0.006), 0.018, 0.018, 6).limb('#cfc6a6', V(s * 0.28, -0.24, z - 0.006), V(s * 0.1, -0.08, z - 0.006), 0.018, 0.018, 6);
    } else {                                                       // the gnomes' toadstool: a red cap with white spots
      const half = new T3.SphereGeometry(1, 20, 8, 0, TAU, 0, Math.PI / 2), Y = -0.02, W = 0.285, H = 0.255, D = 0.085, on = (x, y) => z - D * Math.sqrt(Math.max(0, 1 - (x / W) ** 2 - ((y - Y) / H) ** 2));
      k.add(new T3.CylinderGeometry(0.066, 0.098, 0.25, 12), '#fbeed2', 0, -0.15, z, 0, 0, 0, 1, 1, 0.62).add(cyl(1, 0.8, 20), '#ead6ae', 0, Y - 0.014, z, 0, 0, 0, W * 0.97, 0.034, D).add(new T3.TorusGeometry(0.078, 0.013, 5, 14), '#fff8e6', 0, -0.1, z, Math.PI / 2, 0, 0, 1, 0.66, 1);
      for (let i = -3; i <= 3; i++) k.add(box, '#cdb488', i * 0.066, Y - 0.026, z - 0.078 * Math.sqrt(1 - (i * 0.066 / W) ** 2), 0, 0, 0, 0.007, 0.03, 0.012);
      k.add(half, '#dc3a32', 0, Y, z, 0, 0, 0, W, H, D);
      for (const [x, y, r] of [[0.015, 0.125, 0.052], [-0.13, 0.075, 0.039], [0.145, 0.06, 0.036], [-0.045, 0.028, 0.024], [0.075, 0.02, 0.022], [-0.075, 0.185, 0.026], [0.098, 0.168, 0.027], [-0.215, 0.022, 0.021], [0.222, 0.008, 0.017]]) k.add(ball, '#fffaf0', x, y, on(x, y) + 0.004, 0, 0, 0, r, r * 0.92, 0.014);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.add(spire, i % 2 ? '#8fd25a' : '#5fae3c', s * (0.075 + i * 0.04), -0.262 + i * 0.012, z - 0.02, 0, 0.785, s * -(0.2 + i * 0.3), 0.017, 0.085 - i * 0.014, 0.012);
    }
    // the back: planks, a crossbar and two straps
    for (let i = -3; i <= 3; i++) { const w = 0.118, h = Math.sqrt(Math.max(0.01, 0.405 ** 2 - (Math.abs(i) * w + 0.03) ** 2)) * 2; k.add(box, i % 2 ? '#8a5c34' : '#7a4e2b', i * w, 0, 0.034, 0, 0, 0, w - 0.008, h, 0.014); }
    k.add(box, '#5a3a24', 0, 0, 0.048, 0, 0, 0.0, 0.7, 0.06, 0.016); for (const s of [-1, 1]) { const g = new T3.TorusGeometry(0.075, 0.013, 5, 9, Math.PI); g.rotateY(-Math.PI / 2); g.rotateX(0); k.add(g, strap, s * 0.13, 0, 0.05, 0, 0, 0, 1.6, 1, 1); for (const q of [-1, 1]) k.add(ball, gold, s * 0.13, q * 0.075, 0.054, 0, 0, 0, 0.016); }
    return k;
  }

  // The moving parts of a bow: a string in two halves that meet at the nock, and the arrow on it
  const stringGeo = new Kit().add(box, '#f4f0e4', 0, 0.5, 0, 0, 0, 0, 0.009, 1, 0.009).geo();
  const FEATHER = [['#e2443c', '#fff4dc'], ['#86ec52', '#4a2a72'], ['#ff8fd0', '#6bb84a'], ['#ffd84a', '#e2711a'], ['#6d9be0', '#8a2320']], fletch = (k, t, z) => { const [c, d] = FEATHER[t]; for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.5, g = flatShape([[0.008, -0.075], [0.05, -0.052], [0.056, 0.05], [0.03, 0.07], [0.008, 0.045]], 0.005); g.rotateX(Math.PI / 2); g.rotateZ(a); k.add(g, i ? c : d, 0, 0, z); } for (const q of [-0.09, 0.075]) k.add(cyl(0.0185, 0.0185, 6), d, 0, 0, z + q, Math.PI / 2, 0, 0, 1, 0.02, 1); return k; };
  const arrowTip = (k, z, s) => k.add(spire, '#eef4f9', 0, 0, z - 0.06 * s, -Math.PI / 2, 0, 0, 0.042 * s, 0.13 * s, 0.017 * s).add(cyl(0.02, 0.026, 6), GOLD, 0, 0, z + 0.012, Math.PI / 2, 0, 0, s, 0.03, s);
  const FLYING = [], flyGeo = (t) => FLYING[t] || (FLYING[t] = fletch(arrowTip(new Kit().add(rod, WOOD, 0, 0, 0, 1.57, 0, 0, 0.02, 0.9, 0.02), -0.44, 1.4), t, 0.34).geo());      // an arrow in flight
  // A quiver's arrows, points down: the very ones that fly from the bow. at: the middle of the quiver, how wide and how long it is
  const QUIVER = [[0.12, 1.1, 0.42, 0.1, 0.55], [0.12, 1.15, 0.26, 0.09, 0.55], [0.1, 1.22, 0.27, 0.084, 0.52], [0.12, 0.96, 0.47, 0.104, 0.52], [0.12, 0.98, 0.42, 0.09, 0.5]];
  const quiverful = (t, n) => {
    const [x, y, z, r, len] = QUIVER[t], one = flyGeo(t), out = new T3.BufferGeometry(), size = one.attributes.position.count, m = new T3.Matrix4(), tilt = new T3.Matrix4().makeRotationZ(-0.35).setPosition(x, y, z), S = 0.94;
    const parts = Array.from({ length: n }, (_, i) => { const a = i * 2.4 + 0.5, q = n < 2 ? 0 : i ? 0.72 : 0.15, fan = 0.12 * q; m.makeRotationFromEuler(new T3.Euler(Math.PI / 2 + Math.sin(a + 1.2) * 0, 0, 0)); const g = twin(one).applyMatrix4(new T3.Matrix4().makeScale(S, S, S)).applyMatrix4(new T3.Matrix4().makeRotationZ(a)).applyMatrix4(new T3.Matrix4().makeRotationX(-Math.PI / 2)).applyMatrix4(new T3.Matrix4().makeRotationFromEuler(new T3.Euler(Math.cos(a) * fan, 0, -Math.sin(a) * fan))); return g.translate(Math.sin(a) * r * q, 0.49 * S - len / 2 + 0.07 + (i % 3) * 0.022, Math.cos(a) * r * q).applyMatrix4(tilt); });
    for (const k of ['position', 'color']) { const all = new Float32Array(size * 3 * n); parts.forEach((g, i) => all.set(g.attributes[k].array, i * size * 3)); out.setAttribute(k, new T3.BufferAttribute(all, 3)); }
    const N = new Int16Array(size * 4 * n); parts.forEach((g, i) => N.set(g.attributes.normal.data.array, i * size * 4)); faces(out, N); out.userData.one = size; return out;
  };
  const nockGeo = [0, 1, 2, 3, 4].map((t) => fletch(arrowTip(new Kit().add(rod, WOOD, 0, 0, -0.42, Math.PI / 2, 0, 0, 0.0125, 0.86, 0.0125), -0.84, 1), t, -0.1).geo());
  class BowRig {
    constructor(parent, team, shadow) {
      this.parts = [mesh(stringGeo, flat, false), mesh(stringGeo, flat, false)]; this.arrow = mesh(nockGeo[team], flat, shadow); this.ghost = new T3.Mesh(bits(nockGeo[team]), formMat(team));
      parent.add(...this.parts, this.arrow, this.ghost);
    }
    // draw: how far the string is pulled; arrow: on the string or not; made: 0..1 while magic is forming one
    set(draw, arrow, made, time, lift) {
      const z = STRING + draw, len = Math.hypot(0.61, draw), a = Math.atan2(draw, 0.61);
      this.parts.forEach((o, i) => { const s = i ? -1 : 1; o.position.set(0, 0, z); o.rotation.set(s > 0 ? -a : Math.PI + a, 0, 0); o.scale.set(1, len, 1); });
      this.arrow.visible = arrow; this.arrow.position.set(0, 0.01, z); this.arrow.rotation.set(lift || 0, (lift || 0) * 0.95, 0); this.ghost.position.copy(this.arrow.position); setForm(this.ghost, arrow ? 0 : made, time);
    }
  }

  // Things made of light: pieces drift in and lock together as made goes from 0 to 1
  const MAGIC = TEAM.map((t) => t.magic);
  function formMat(team) {
    return new T3.ShaderMaterial({
      transparent: true, depthWrite: false, side: T3.DoubleSide, uniforms: { m: { value: 0 }, t: { value: 0 }, c: { value: new T3.Color(MAGIC[team]) } },
      vertexShader: `attribute vec4 bit; varying float r, on; uniform float m, t; float h(float x){return fract(sin(x*127.1)*43758.5);}
        void main(){ r=bit.w; on=smoothstep(r*.65,r*.65+.35,m); float k=1.-on; vec3 d=vec3(h(r+1.)-.5,h(r+2.)-.35,h(r+3.)-.5); float a=k*(4.+r*5.);
          vec3 q=(position-bit.xyz)*(1.-.45*k); q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz; vec3 p=bit.xyz+q+d*k*.75+vec3(0.,sin(t*3.+r*20.)*.02*k,0.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying float r, on; uniform float m, t; uniform vec3 c;
        void main(){ float seen=smoothstep(r*.65-.25,r*.65,m); if(seen<.02)discard; float w=.5+.5*sin(t*8.+r*25.); gl_FragColor=vec4(mix(c,vec3(1.),.12+.3*on*w+.25*m*on),seen*(.35+.4*on)); }`,
    });
  }
  // A fully charged blade or arrowhead lights up in its team's color: a bright skin over the metal and a soft haze around it
  const cutBlade = (pts, d) => { const q = new T3.Shape(); q.moveTo(pts[0], pts[1]); q.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); q.quadraticCurveTo(pts[6], pts[7], pts[8], pts[9]); q.closePath(); const x = new T3.ExtrudeGeometry(q, { depth: d, bevelEnabled: false, curveSegments: 9 }); x.translate(0, 0, -d / 2); return x; };
  const HOT = {
    warrior: { skin: () => new Kit().add(bladeSkin, '#fff', 0, 0, 0), at: [0, 0.88, 0], size: [0.31, 0.92, 0.22] },
    assassin: { skin: () => new Kit().add(cutBlade([-0.04, 0, -0.05, 0.3, 0.092, 0.556, 0.17, 0.22, 0.056, 0], 0.036), '#fff', 0, 0.066, 0, 0, Math.PI / 2, 0, 1), at: [0, 0.34, -0.03], size: [0.15, 0.41, 0.2] },
    hunter: { skin: () => new Kit().add(spire, '#fff', 0, 0, -0.904, -Math.PI / 2, 0, 0, 0.05, 0.15, 0.024), at: [0, 0, -0.9], size: [0.16, 0.16, 0.19] },
    quiver0: { skin: () => new Kit().add(rod, '#fff', 0.12, 1.1, 0.42, 0, 0, -0.35, 0.114, 0.58, 0.114), at: [0.17, 1.24, 0.43], size: [0.3, 0.56, 0.3] },
    quiver1: { skin: () => new Kit().add(rod, '#fff', 0.12, 1.15, 0.26, 0, 0, -0.35, 0.104, 0.58, 0.104), at: [0.17, 1.29, 0.27], size: [0.3, 0.56, 0.3] },
    quiver2: { skin: () => new Kit().add(rod, '#fff', 0.1, 1.22, 0.27, 0, 0, -0.35, 0.098, 0.56, 0.098), at: [0.15, 1.36, 0.28], size: [0.28, 0.54, 0.28] },
    quiver3: { skin: () => new Kit().add(rod, '#fff', 0.12, 0.96, 0.47, 0, 0, -0.35, 0.118, 0.56, 0.118), at: [0.17, 1.1, 0.48], size: [0.3, 0.54, 0.3] },
    quiver4: { skin: () => new Kit().add(rod, '#fff', 0.12, 0.98, 0.42, 0, 0, -0.35, 0.104, 0.54, 0.104), at: [0.17, 1.12, 0.43], size: [0.29, 0.52, 0.29] },
  }, hotSkin = {}, hotBall = new T3.SphereGeometry(1, 24, 16);
  const beatOf = (time) => 0.5 + 0.5 * Math.sin(time * 4 * Math.PI);      // everything fully charged pulses together, twice a second
  class Heat {
    constructor(parent, role, team) {
      const H = HOT[role], c = new T3.Color(MAGIC[team]), make = (geo, blending, frag) => { const o = new T3.Mesh(geo, new T3.ShaderMaterial({ transparent: true, depthWrite: false, blending, uniforms: { k: { value: 0 }, b: { value: 0 }, c: { value: c } },
        vertexShader: 'varying vec3 n, v; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); v=-p.xyz; n=normalMatrix*normal; gl_Position=projectionMatrix*p; }',
        fragmentShader: `varying vec3 n, v; uniform float k, b; uniform vec3 c; void main(){ float f=abs(dot(normalize(n),normalize(v))); ${frag}\n#include <colorspace_fragment>\n}` })); o.castShadow = false; o.visible = false; parent.add(o); return o; };
      this.calm = role.startsWith('quiver'); this.k = 0; this.skin = make(hotSkin[role] = hotSkin[role] || H.skin().geo(), T3.NormalBlending, 'gl_FragColor=vec4(mix(c,vec3(1.),min(.92,.04+.8*b+.12*f*f)),k*.92);'); this.skin.renderOrder = 6;
      this.haze = make(hotBall, T3.NormalBlending, role === 'hunter' ? 'gl_FragColor=vec4(mix(c,vec3(1.),min(.92,.04+.6*b+.5*pow(f,14.))),k*min(1.,pow(f,3.2)*(1.+.2*b)));' : 'gl_FragColor=vec4(mix(c,vec3(1.),min(.9,.04+.6*b+.22*f*f)),k*pow(f,2.2)*(.6+.18*b));'); this.haze.position.set(...H.at); this.haze.scale.set(...H.size); this.haze.renderOrder = 7;
    }
    set(on, dt, time) {
      this.k += ((on ? 1 : 0) - this.k) * Math.min(1, dt * (on ? 13 : 9)); const k = this.k < 0.02 ? 0 : this.k, b = this.calm ? 0.12 : beatOf(time);
      for (const o of [this.skin, this.haze]) { o.visible = k > 0; o.material.uniforms.k.value = k; o.material.uniforms.b.value = b; } if (this.light) { this.light.intensity = k * (0.7 + 0.2 * b); if (k) this.haze.getWorldPosition(this.light.position); }
    }
    off() { this.k = 0; this.skin.visible = this.haze.visible = false; }
  }
  // Splits a model into loose triangles, each with its own centre and a random number
  const loose = new Map();
  function bits(geo) {
    if (loose.has(geo)) return loose.get(geo);
    const g = twin(geo), P = g.attributes.position.array, n = P.length / 3, B = new Float32Array(n * 4), r = rng(3);
    for (let i = 0; i < n; i += 3) { const w = r(); for (let v = 0; v < 3; v++) { for (let a = 0; a < 3; a++) B[(i + v) * 4 + a] = (P[i * 3 + a] + P[i * 3 + 3 + a] + P[i * 3 + 6 + a]) / 3; B[(i + v) * 4 + 3] = w; } }
    g.setAttribute('bit', new T3.BufferAttribute(B, 4)); loose.set(geo, g); return g;
  }
  function setForm(o, made, time) { o.visible = made > 0; if (made > 0) { o.material.uniforms.m.value = made; o.material.uniforms.t.value = time; } }
  // How far a wizard has got with a soldier's shield or dagger
  const mending = (p) => (p.alive && p.broken && (p.healer >= 0 || p.supply) ? Math.max(0.01, Math.min(1, p.care / (p.role === 'assassin' ? RULES.daggerTime : RULES.healTime))) : 0);
  // Shield forced down by a blocked full charge, and not yet back
  const knocked = (p) => p.alive && !p.broken && p.shieldCd > 0 && (p.role === 'wizard' || (p.role === 'warrior' && p.shieldMax >= RULES.warriorKnock));
  const DOWN = new T3.Vector3(0, -1, 0), UP = new T3.Vector3(0, 1, 0), SIDE = new T3.Vector3(1, 0, 0), _v = new T3.Vector3(), _u = new T3.Vector3(), _w = new T3.Vector3(), _qa = new T3.Quaternion(), _qb = new T3.Quaternion(), _qc = new T3.Quaternion();
  const AHEAD = new T3.Vector3(0, 0, -1), AT_EASE = new T3.Quaternion().setFromRotationMatrix(new T3.Matrix4().makeBasis(SIDE, AHEAD, UP));      // how a fist sits at the end of an arm that hangs down

  // The handle runs along y; the back of the hand faces x and the wrist z. at, s: for a hand at the end of an arm that hangs down, where it is and how big (the handle then points forward).
  // c: { skin, line, nail }. bone: bare finger bones; claws: pointed nails
  // hold: how thick the thing in it is; the fingers then close around it, with the thumb wrapped the other way, or across the fingers (over)
  function fist(k, c, { at, s = 1, bone, claws, tight, hold, over }) {
    const F0 = bone ? 0.0105 : 0.0178, round = hold ? hold + F0 : 0, low = at || hold, from = k.size, [R0, R1, R2, R3] = hold ? [round + 0.002, 0, 0, 0] : tight ? [0.049, 0.049, 0.041, 0.028] : [0.062, 0.065, 0.059, 0.052];          // tight: round something thin, or nothing
    const put = (x, y, z) => (at ? V(at[0] + x * s, at[1] + z * s, at[2] - y * s) : V(x, y, z)), on = (deg, r, y) => { const a = deg * Math.PI / 180; return put(Math.cos(a) * r, y, -Math.sin(a) * r); }, f = (bone ? 0.0105 : 0.0178) * s, knob = (p, r, color) => k.add(hold ? orb : ball, color || c.skin, p.x, p.y, p.z, 0, 0, 0, r), fat = (p, a, b, d) => (at ? k.add(ball, c.skin, p.x, p.y, p.z, 0, 0, 0, a * s, d * s, b * s) : k.add(ball, c.skin, p.x, p.y, p.z, 0, 0, 0, a, b, d));
    if (bone) { for (let i = 0; i < 4; i++) k.limb(c.skin, put(0.03, 0.022 - i * 0.015, 0.06), on(28, R0, 0.051 - i * 0.034), 0.0095 * s, 0.0105 * s, 6); knob(put(0.022, 0, 0.066), 0.027 * s); }
    else { fat(put(0.05, -0.001, 0.016), 0.024, 0.062, 0.05); fat(put(0.032, 0.004, 0.05), 0.034, 0.047, 0.03); for (let i = 0; i < 4; i++) k.limb(c.skin, put(0.05, 0.034 - i * 0.022, 0.035), on(28, R0 - 0.002, 0.051 - i * 0.034), 0.021 * s, 0.0195 * s, 9); }
    for (let i = 0; i < 4; i++) {
      const y = 0.051 - i * 0.034, q = [0.97, 1.04, 1, 0.9][i], arc = Math.min(238, 0.2 * q / round * 57.3), bends = bone ? 3 : 7, P = hold ? Array.from({ length: bends + 1 }, (_, n) => on(28 + arc * n / bends, n && n < bends && bone ? round / Math.cos(arc / 6 / 57.3) : round, y)) : [on(28, R0, y), on(28 + 62 * q, R1, y), on(28 + 138 * q, R2, y), on(28 + 192 * q, R3, y)], w = f * (i === 3 ? 0.92 : 1), tip = P[P.length - 1], last = P[P.length - 2];
      if (bone) { for (let n = 0; n < 3; n++) k.limb(c.skin, P[n], P[n + 1], w * (1 - n * 0.05), w * (0.96 - n * 0.05), 9); knob(P[0], w * 1.26, c.line); for (const n of [1, 2]) knob(P[n], w * 1.4, c.line); knob(P[3], w * 1.15); }
      else { k.add(taper(P, w * 1.02, w * 0.88, low ? 9 : 16, low ? 8 : 12), c.skin, 0, 0, 0); knob(P[0], w * 1.18); if (!hold) knob(P[1], w * 1.1); knob(tip, w * 0.95); }
      if (claws) { const d = tip.clone().sub(last).normalize(); k.limb(c.nail, tip.clone().addScaledVector(d, w * 0.5), tip.clone().addScaledVector(d, w * 2.2), w * 0.55, w * 0.1, 6); }
    }
    const wrap = round + (over ? F0 * 2.05 : 0), T = hold ? (over ? [put(0.03, 0.03, 0.056), on(262, wrap, 0.042), on(205, wrap * 1.04, 0.045), on(146, wrap, 0.036)] : [put(0.03, 0.034, 0.056), on(262, wrap * 1.06, 0.076), on(205, wrap * 1.06, 0.09), on(146, wrap, 0.091)]) : tight ? [put(0.03, 0.03, 0.056), put(0.0, 0.046, 0.066), put(-0.038, 0.036, 0.058), put(-0.064, 0.024, 0.026)] : [put(0.03, 0.03, 0.056), put(-0.004, 0.05, 0.078), put(-0.05, 0.043, 0.07), put(-0.08, 0.034, 0.03)], w = f * 1.1; if (bone) { for (let n = 0; n < 3; n++) k.limb(c.skin, T[n], T[n + 1], w * (1.12 - n * 0.08), w * (1.04 - n * 0.08), 9); knob(T[1], w * 1.4, c.line); knob(T[2], w * 1.35, c.line); } else k.add(taper(T, w * 1.14, w * 0.96, low ? 9 : 16, low ? 8 : 12), c.skin, 0, 0, 0); knob(T[3], w * (bone ? 1 : 0.99));
    if (hold) knob(put(0.02, 0, 0.072), bone ? 0.025 : 0.034);      // the wrist, which bends
    if (claws) { const d = T[3].clone().sub(T[2]).normalize(); k.limb(c.nail, T[3].clone().addScaledVector(d, w * 0.5), T[3].clone().addScaledVector(d, w * 2.2), w * 0.55, w * 0.1, 6); } if (at) k.hand = { from, to: k.size, c, s, bone, claws, make: () => fist(new Kit(), c, { at, s, bone, claws, tight: true }).geo() }; return k;
  }
  // The same arm with an empty hand: closed all the way
  const emptied = (g, h) => { const e = h.make(), o = new T3.BufferGeometry(), join = (a, b, n) => { const q = new a.constructor(a.length - (h.to - h.from) / 3 * n + b.length); q.set(a.subarray(0, h.from / 3 * n)); q.set(b, h.from / 3 * n); q.set(a.subarray(h.to / 3 * n), h.from / 3 * n + b.length); return q; }; for (const k of ['position', 'color']) o.setAttribute(k, new T3.BufferAttribute(join(g.attributes[k].array, e.attributes[k].array, 3), 3)); return faces(o, join(g.attributes.normal.data.array, e.attributes.normal.data.array, 4)); };

  // and with no hand at all, for a hand that turns at the wrist
  const NOTHING = { attributes: { position: { array: [] }, color: { array: [] }, normal: { data: { array: [] } } } }, handless = (g, h) => emptied(g, { ...h, make: () => NOTHING });

  // A long beard hanging over the clothes: to the navel, or to the belt for wizards.
  // Built around the chin; each row sits just outside the belly, robe or breastplate behind it.
  // How far forward an outfit reaches at each spot on the chest, so that a beard can hang in front of all of it
  function chest(geo) {
    const N = 32, X0 = -0.32, Y0 = 0.68, S = 0.02, M = 36, raw = new Float32Array(N * M), P = geo.attributes.position.array, put = (x, y, z) => { const i = Math.floor((x - X0) / S), j = Math.floor((y - Y0) / S); if (i >= 0 && j >= 0 && i < N && j < M && -z > raw[j * N + i]) raw[j * N + i] = -z; };
    for (let t = 0; t < P.length; t += 9) {
      if (Math.min(P[t + 2], P[t + 5], P[t + 8]) > -0.1 || Math.max(P[t + 1], P[t + 4], P[t + 7]) < Y0 || Math.min(P[t + 1], P[t + 4], P[t + 7]) > 1.4) continue;
      const n = Math.max(2, Math.ceil(Math.max(Math.hypot(P[t] - P[t + 3], P[t + 1] - P[t + 4]), Math.hypot(P[t] - P[t + 6], P[t + 1] - P[t + 7])) / 0.012));
      for (let a = 0; a <= n; a++) for (let b = 0; a + b <= n; b++) { const u = a / n, v = b / n, w = 1 - u - v; put(P[t] * w + P[t + 3] * u + P[t + 6] * v, P[t + 1] * w + P[t + 4] * u + P[t + 7] * v, P[t + 2] * w + P[t + 5] * u + P[t + 8] * v); }
    }
    return (x, y, r) => { let m = 0; const i = Math.floor((x - X0) / S), j = Math.floor((y - Y0) / S), q = r || 2; for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) if (i + a >= 0 && j + b >= 0 && i + a < N && j + b < M) m = Math.max(m, raw[(j + b) * N + i + a]); return m; };
  }
  function drape(kit, color, role, over) {
    const wiz = role === 'wizard', chin = 1.33, end = wiz ? 0.8 : role === 'assassin' ? 1.07 : 0.9, len = chin - end, cols = 8, rows = 7;
    const front = (y) => { let z = wiz ? 0.3 + (1.36 - y) / 1.28 * 0.3 : 0.36 * Math.sqrt(Math.max(0.12, 1 - ((y - 0.98) / 0.42) ** 2)); if (role === 'warrior' && y < 1.26 && y > 0.9) z = Math.max(z, 0.41); return Math.max(z, 0.215 + 0.12 * Math.min(1, (chin - y) * 4)); };
    // Smooth the outfit's outline down the middle so the beard falls in one easy curve
    const line = (y) => { let m = 0; for (let k = -3; k <= 3; k++) m += over(0, y + k * 0.025, 4); return m / 7; };
    const pt = (i, j, back) => {
      const u = i / cols * 2 - 1, v = j / rows, wide = 0.235 * (1 - 0.12 * v) * Math.sqrt(1 - Math.pow(v, 3) * 0.82), lock = Math.cos(i * 2.35) * 0.5 + 0.5, y = (j ? 0 : 0.045) - v * len * (1 - (j === rows ? 0.13 * (1 - lock) + 0.1 * Math.abs(u) : 0));
      const x = u * wide + Math.sin(j * 1.3 + i) * 0.006, Y = chin + y, easy = Math.min(1, j / 1.5), rest = Math.max(front(Y) + 0.035, (line(Y) + 0.03) * easy) - u * u * 0.05, z = -(Math.max(rest, j ? over(x, Y, 3) + 0.02 : role === 'assassin' ? Math.min(0.345, over(x, Y, 3) + 0.02) : 0) + (back ? 0 : 0.075 * (1 - u * u * 0.8) + 0.014 * Math.cos(i * 3.1 + j * 0.9)));
      return [x, y, z];
    };
    const P = [], quad = (a, b, c, d) => P.push(...a, ...c, ...b, ...a, ...d, ...c);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { quad(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j)); quad(pt(i + 1, j, 1), pt(i + 1, j + 1, 1), pt(i, j + 1, 1), pt(i, j, 1)); }
    for (let j = 0; j < rows; j++) { quad(pt(0, j, 1), pt(0, j + 1, 1), pt(0, j + 1), pt(0, j)); quad(pt(cols, j), pt(cols, j + 1), pt(cols, j + 1, 1), pt(cols, j, 1)); }
    for (let i = 0; i < cols; i++) { quad(pt(i, rows), pt(i, rows, 1), pt(i + 1, rows, 1), pt(i + 1, rows)); quad(pt(i, 0, 1), pt(i, 0), pt(i + 1, 0), pt(i + 1, 0, 1)); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); kit.add(g, color, 0, 0, 0);
  }

  // ---- Storybook finery, sewn onto the plain bodies. rx and rz follow the body's shape at each height.
  const ringOf = (k, n, y, rx, rz, fn, a0) => { for (let i = 0; i < n; i++) { const a = (a0 || 0) + i * TAU / n; fn(Math.sin(a) * rx, y, Math.cos(a) * rz, a, i); } };
  function stitch(k, color, n, y, rx, rz, w) { ringOf(k, n, y, rx, rz, (x, yy, z, a) => k.add(box, color, x, yy, z, 0, a, 0, w || 0.026, 0.009, 0.008)); }
  function peaks(k, color, n, y, rx, rz, h, up) { k.pin = true; ringOf(k, n, y, rx, rz, (x, yy, z, a) => k.add(diamond, color, x, yy, z, 0, a, 0, h * 0.62, h, 0.05)); k.pin = false; }
  function buckle(k, x, y, z, s, gold, ry) { k.add(buckleRing, gold, x, y, z, 0, ry || 0, 0, s, s * 0.86, s * 0.5).add(box, gold, x, y, z, 0, ry || 0, 0, s * 0.18, s * 1.2, s * 0.2); }
  // Things that hang from a belt rest against the clothes, whatever their shape there
  function pouch(k, x, y, z, ry, s, color, flap, gold) { k.seat(x, y, z, 0.036 * s).add(ball, color, 0, -0.02 * s, 0, 0, 0, 0, 0.075 * s, 0.08 * s, 0.05 * s).add(box, flap, 0, 0.03 * s, 0, 0, 0, 0, 0.135 * s, 0.06 * s, 0.1 * s).add(ball, gold, 0, 0.006 * s, 0.052 * s, 0, 0, 0, 0.014 * s).base = null; }
  function vial(k, x, y, z, color, s) { k.seat(x, y, z, 0.036 * s).add(ball, color, 0, 0, 0, 0, 0, 0, 0.034 * s).add(cyl(0.013, 0.017, 6), '#eafcff', 0, 0.042 * s, 0, 0, 0, 0, s, 0.035 * s, s).add(cyl(0.017, 0.015, 6), '#8a5c34', 0, 0.066 * s, 0, 0, 0, 0, s, 0.02 * s, s).add(box, '#4a3020', 0, 0.096 * s, -0.008, 0.12, 0, 0, 0.012, 0.05 * s, 0.01).base = null; }
  // Throwing knives tucked behind a strap that runs through these points
  function knives(k, pts, n, wide, steel, knob, s) {
    const c = new T3.CatmullRomCurve3(pts), up = V(0, 1, 0); for (let i = 0; i < n; i++) {
      const p = c.getPointAt(0.3 + i * 0.46 / (n - 1)), Z = V(p.x, 0, p.z).normalize(), X = up.clone().cross(Z); k.base = new T3.Matrix4().makeBasis(X, up, Z).setPosition(p.x + Z.x * (wide * 0.8 + 0.004), p.y, p.z + Z.z * (wide * 0.8 + 0.004));
      k.add(leafShape, steel, 0, -0.03, 0, 0, 0, 2.6, 0.026 * s, 0.075 * s, 0.05); if (knob) k.add(ball, knob, 0.03 * s, 0.045 * s - 0.005, 0, 0, 0, 0, 0.014);
    } k.base = null;
  }
  // A book on a strap. mark: what its cover shows
  function tome(k, x, y, z, cover, page, mark, color, tie) { k.seat(x, y, z, 0.041).add(box, cover, 0, 0, 0, 0, 0, 0, 0.19, 0.24, 0.07).add(box, page, 0.007, 0, 0, 0, 0, 0, 0.19, 0.22, 0.05); if (mark) k.add(mark, color, 0, 0, 0.037, 0, 0, 0, 0.05, 0.05, 0.05); for (const q of [-0.05, 0.05]) k.add(box, tie, q, 0.135, -0.018, 0, 0, 0, 0.026, 0.09, 0.016); k.base = null; }
  function scroll(k, x, y, z, paper, band) { k.seat(x, y, z, 0.033).add(cyl(0.028, 0.028, 8), paper, 0, 0, 0, 0, 0, Math.PI / 2, 1, 0.22, 1); for (const q of [-1, 1]) k.add(cyl(0.032, 0.032, 8), band, q * 0.06, 0, 0, 0, 0, Math.PI / 2, 1, 0.026, 1).add(box, band, q * 0.06, 0.055, -0.016, 0.1, 0, 0, 0.022, 0.09, 0.012); k.base = null; }
  const strap = (k, pts, color, w, seg) => k.add(tube(pts, w, seg || 14, 4), color, 0, 0, 0);

  function dressGnome(role, { T, H, AL, LG, Q }) {
    const wiz = role === 'wizard', cream = '#fff1cf', darkGold = '#b87f1e', hide = '#5a3a24', tan = '#a9713d', skin = '#f2b78f', blush = '#f08f79', deep = '#3f8fc7', red = '#dd3f38', wine = '#a32b2b', pine = '#3f7a3a', night = '#2c4f7c', beard = { wizard: '#f7f7f4', warrior: '#fbe6a4', hunter: '#c8c8c8', assassin: '#85858b' }[role];
    // face: brows, lids, a sparkle in the eye, rosy cheeks, ears with an inside
    for (const s of [-1, 1]) {
      H.add(ball, beard, s * 0.105, 0.236, -0.25, 0.2, 0, s * (role === 'assassin' || role === 'warrior' ? 0.42 : -0.16), 0.068, 0.02, 0.026).add(ball, SCLERA, s * 0.1 - 0.009, 0.181, -0.294, 0, 0, 0, 0.0085).add(ball, skin, s * 0.1, 0.196, -0.236, 0.25, 0, 0, 0.054, 0.03, 0.05);
      H.add(ball, blush, s * 0.158, 0.09, -0.212, 0, s * -0.6, 0, 0.046, 0.034, 0.022).add(cone, blush, s * 0.315, 0.125, 0.004, 0, 0, -s * 1.3, 0.042, 0.13, 0.026);
    }
    H.add(ball, '#ffd9c4', 0.022, 0.112, -0.354, 0, 0, 0, 0.02, 0.016, 0.012);
    if (role === 'hunter') H.add(tube([V(-0.095, -0.012, -0.243), V(-0.05, -0.014, -0.262), V(0, -0.014, -0.268), V(0.05, -0.014, -0.262), V(0.095, -0.012, -0.243)], 0.012, 10, 6), '#a3473c', 0, 0, 0);      // a mouth that gives nothing away
    // sleeves, cuffs and hands with fingers
    const cuff = wiz ? 0.186 : 0.136; AL.add(new T3.TorusGeometry(cuff, 0.012, 5, 14), GOLD, 0, -0.367, 0, Math.PI / 2, 0, 0).add(new T3.TorusGeometry(cuff, 0.012, 5, 14), GOLD, 0, -0.434, 0, Math.PI / 2, 0, 0); peaks(AL, cream, wiz ? 10 : 8, -0.4, cuff - 0.004, cuff - 0.004, 0.022);
    
    if (!wiz) for (const y of [-0.12, -0.24]) AL.add(new T3.TorusGeometry(0.112 + (y < -0.2 ? 0.008 : 0), 0.013, 5, 12), '#5fb0de', 0, y, 0, Math.PI / 2 + 0.15, 0, 0);                         // folds in the sleeve
    // boots: turned-down tops, laces, soles, and a curled toe
    if (!wiz) {
      LG.add(cyl(0.168, 0.15, 10), role === 'hunter' ? tan : '#7b5130', 0, -0.325, 0, 0, 0, 0, 1, 0.06, 1).add(ball, '#3b2415', 0, -0.585, -0.06, 0, 0, 0, 0.146, 0.034, 0.226).add(taper([V(0, -0.5, -0.23), V(0, -0.49, -0.3), V(0, -0.43, -0.335), V(0, -0.395, -0.305)], 0.06, 0.018, 8, 6), hide, 0, 0, 0).add(ball, GOLD, 0, -0.39, -0.3, 0, 0, 0, 0.025);
      for (let i = 0; i < 3; i++) LG.add(box, cream, 0, -0.42 - i * 0.035, -0.147 - i * 0.022, 0.4, 0, i % 2 ? 0.45 : -0.45, 0.085, 0.011, 0.012); stitch(LG, cream, 9, -0.327, 0.163, 0.163, 0.03);
      LG.add(box, wine, 0.02, -0.19, -0.122, 0, 0, 0.15, 0.09, 0.08, 0.02); for (const [x, y] of [[-0.022, -0.155], [0.06, -0.145], [-0.015, -0.225], [0.067, -0.215]]) LG.add(box, cream, x, y, -0.134, 0, 0, 0.7, 0.024, 0.007, 0.008);      // a patched knee
    }
    // the hat: seams, a few folds, and something of each class tucked into the band
    const hh = wiz ? 0.95 : 0.78, at = (t) => 0.27 + hh * t, rr = (t) => 0.3 * (1 - t), lean = (t) => (at(t) - 0.27 - hh / 2) * 0.05, seam = wiz ? '#2f6f9f' : wine;
    for (const t of [0.46, 0.66]) H.add(new T3.TorusGeometry(rr(t) + 0.004, 0.014, 5, 14), wiz ? '#5aa9dd' : '#ef5d50', 0, at(t), lean(t), Math.PI / 2 + 0.2, 0.1, 0);
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.9; H.limb(seam, V(Math.sin(a) * 0.262, at(0.13), Math.cos(a) * 0.262 + lean(0.13)), V(Math.sin(a) * 0.03, at(0.9), Math.cos(a) * 0.03 + lean(0.9)), 0.007, 0.005, 4); }
    stitch(H, cream, wiz ? 26 : 18, wiz ? 0.277 : 0.285, wiz ? 0.41 : 0.334, wiz ? 0.41 : 0.334, 0.03);
    if (wiz) {
      H.add(new T3.TorusGeometry(0.515, 0.014, 5, 26), GOLD, 0, 0.24, 0, Math.PI / 2, 0, 0).add(new T3.TorusGeometry(0.296, 0.011, 5, 18), GOLD, 0, 0.383, -0.018, Math.PI / 2 + 0.05, 0, 0).add(ball, GOLD, 0, at(1.0), lean(1.0), 0, 0, 0, 0.032);
      const tilt = Math.atan2(0.3, hh); for (const [a, t, q, g] of [[0.7, 0.3, 0.05, star], [-1.05, 0.38, 0.055, moon], [2.4, 0.28, 0.055, star], [-1.9, 0.3, 0.045, star], [3.1, 0.52, 0.045, moon], [1.5, 0.52, 0.032, star], [-1.5, 0.6, 0.03, star]]) { const r = rr(t) + 0.006, e = new T3.Euler().setFromQuaternion(new T3.Quaternion().setFromAxisAngle(V(0, 1, 0), a + Math.PI).multiply(new T3.Quaternion().setFromAxisAngle(V(1, 0, 0), tilt))); H.add(g, '#ffe27a', -Math.sin(a) * r, at(t), -Math.cos(a) * r + lean(t), e.x, e.y, e.z, q, q, 0.03); }
      buckle(H, 0, 0.34, -0.325, 0.055, GOLD);
    } else if (role === 'warrior') {
      H.add(cyl(0.312, 0.322, 14), STEEL, 0, 0.335, 0, 0, 0, 0, 1, 0.11, 1).add(new T3.TorusGeometry(0.32, 0.014, 5, 20), GOLD, 0, 0.392, 0, Math.PI / 2, 0, 0).add(new T3.TorusGeometry(0.328, 0.014, 5, 20), GOLD, 0, 0.283, 0, Math.PI / 2, 0, 0).add(box, STEEL, 0, 0.225, -0.308, -0.1, 0, 0, 0.045, 0.13, 0.03).add(diamond, '#e2443c', 0, 0.34, -0.326, 0, 0, 0, 0.03, 0.04, 0.08);
      ringOf(H, 10, 0.337, 0.324, 0.324, (x, y, z, a, i) => { if (i !== 5) H.add(ball, GOLD, x, y, z, 0, 0, 0, 0.017); });
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) H.add(leafShape, i % 2 ? '#dfe8ee' : '#ffffff', s * (0.35 + i * 0.022), 0.42 + i * 0.045, 0.05 + i * 0.035, -0.5, 0, s * (-0.45 - i * 0.2), 0.05, 0.12 - i * 0.012, 0.09);              // little wings
    } else if (role === 'hunter') {
      H.add(cyl(0.294, 0.31, 14), pine, 0, 0.34, 0, 0, 0, 0, 1, 0.085, 1).add(leafShape, '#f4f7f9', 0.29, 0.52, 0.06, -0.35, 0.3, -0.35, 0.075, 0.23, 0.05).add(leafShape, '#e2443c', 0.315, 0.62, 0.095, -0.35, 0.3, -0.35, 0.045, 0.12, 0.09).add(leafShape, '#5fae3c', 0.27, 0.44, -0.08, 0, 0.9, -0.6, 0.05, 0.1, 0.05).add(ball, '#e2443c', 0.255, 0.35, -0.185, 0, 0, 0, 0.026).add(ball, '#e2443c', 0.283, 0.335, -0.14, 0, 0, 0, 0.022); buckle(H, 0, 0.34, -0.312, 0.042, GOLD);
    } else {
      H.add(cyl(0.29, 0.31, 14), night, 0, 0.34, 0, 0, 0, 0, 1, 0.085, 1);
    }
    if (wiz) {
      // embroidered hem, stars on the skirt, sash, book, scroll and potions
      T.add(new T3.TorusGeometry(0.592, 0.013, 5, 26), GOLD, 0, 0.185, 0, Math.PI / 2, 0, 0).add(new T3.TorusGeometry(0.612, 0.013, 5, 26), GOLD, 0, 0.068, 0, Math.PI / 2, 0, 0); peaks(T, cream, 22, 0.125, 0.603, 0.603, 0.036);
      const wall = (y) => 0.3 + (1.36 - y) / 1.28 * 0.3; [[0.75, 0.42, star, 0.05], [-0.75, 0.45, moon, 0.055], [1.5, 0.34, moon, 0.06], [-1.5, 0.36, star, 0.055], [2.3, 0.44, star, 0.06], [-2.35, 0.4, moon, 0.055], [3.1, 0.35, star, 0.06], [2.75, 0.62, star, 0.035], [-2.7, 0.6, star, 0.035]].forEach(([a, y, g, q]) => { const r = wall(y) + 0.004; T.add(g, '#ffe27a', -Math.sin(a) * r, y, -Math.cos(a) * r, 0, a + Math.PI, 0, q, q, 0.05); });
      for (const s of [-1, 1]) T.limb(GOLD, V(s * 0.068, 1.28, -0.345), V(s * 0.068, 0.2, -0.598), 0.008, 0.008, 4); for (const y of [0.32, 0.45, 0.58]) T.add(diamond, GOLD, 0, y, -wall(y) - 0.012, 0.235, 0, 0, 0.026, 0.036, 0.05);
      T.add(new T3.TorusGeometry(0.275, 0.045, 6, 18), deep, 0, 1.28, 0.02, Math.PI / 2, 0, 0).add(new T3.TorusGeometry(0.44, 0.009, 4, 22), cream, 0, 0.83, 0, Math.PI / 2, 0, 0).add(new T3.TorusGeometry(0.455, 0.009, 4, 22), cream, 0, 0.75, 0, Math.PI / 2, 0, 0); buckle(T, 0, 0.79, -0.482, 0.075, darkGold);
      tome(T, 0.45, 0.58, 0.15, '#8a2f3a', cream, star, GOLD, hide); vial(T, -0.41, 0.645, -0.25, '#ff7ab0', 1.25); vial(T, -0.47, 0.655, -0.12, '#7dffb0', 1.1); scroll(T, -0.46, 0.66, 0.15, cream, red);
    } else {
      T.add(new T3.TorusGeometry(0.458, 0.013, 5, 22), GOLD, 0, 0.585, 0, Math.PI / 2, 0, 0, 1, 0.9, 1); peaks(T, cream, 16, 0.625, 0.447, 0.402, 0.03); stitch(T, cream, 20, 0.9, 0.417, 0.386, 0.028); stitch(T, cream, 20, 0.822, 0.426, 0.394, 0.028); buckle(T, 0, 0.86, -0.42, 0.078, darkGold);
      if (role === 'hunter') {
        const back = []; for (let i = -6; i <= 6; i++) { const a = i / 6 * 2.2; back.push(V(Math.sin(a) * 0.272, 1.325 - 0.045 * (1 - Math.cos(a)) * 0.5, Math.cos(a) * 0.25)); } T.add(tube(back, 0.043, 26, 8), '#5fb0de', 0, 0, 0);
        for (const q of [-1, 1]) T.add(taper([V(q * 0.22, 1.289, -0.147), V(q * 0.185, 1.262, -0.222), V(q * 0.115, 1.2, -0.3), V(q * 0.018, 1.115, -0.352)], 0.043, 0.02, 14, 8), '#5fb0de', 0, 0, 0).add(ball, '#5fb0de', q * 0.22, 1.289, -0.147, 0, 0, 0, 0.043); T.add(ball, GOLD, 0, 1.112, -0.37, 0, 0, 0, 0.026);
      } else T.add(new T3.TorusGeometry(0.21, 0.045, 6, 16), role === 'assassin' ? '#1d2c69' : '#5fb0de', 0, 1.31, 0, Math.PI / 2, 0, 0, 1.05, 1, 1);
      pouch(T, 0.36, 0.77, -0.24, 2.3, 1.25, tan, hide, GOLD);
      if (role === 'warrior') {
        T.add(new T3.TorusGeometry(0.036, 0.01, 4, 12), GOLD, 0, 1.17, -0.41).limb(GOLD, V(-0.2, 1.235, -0.366), V(0.2, 1.235, -0.366), 0.011, 0.011, 5).limb(GOLD, V(-0.2, 0.935, -0.402), V(0.2, 0.935, -0.402), 0.011, 0.011, 5);
        for (const s of [-1, 1]) { T.limb(GOLD, V(s * 0.2, 1.235, -0.366), V(s * 0.2, 0.935, -0.402), 0.011, 0.011, 5); for (const [q, y] of [[0.5, 1.235], [0.5, 1.19]]) T.add(new T3.TorusGeometry(0.17 + (1.24 - y) * 0.9, 0.013, 5, 14), GOLD, s * 0.42 + s * (y - 1.2) * 0.55, y, 0, Math.PI / 2, -s * q, 0); for (let i = 0; i < 5; i++) { const a = i / 4 * Math.PI - Math.PI / 2; T.add(ball, GOLD, s * (0.45 + Math.cos(a) * 0.14), 1.3 - Math.cos(a) * 0.05, Math.sin(a) * 0.15, 0, 0, 0, 0.018); } T.add(box, STEEL, s * 0.34, 0.68, -0.27, -0.12, s * -0.75, 0, 0.17, 0.2, 0.03).add(box, GOLD, s * 0.345, 0.585, -0.285, -0.12, s * -0.75, 0, 0.17, 0.02, 0.036).add(ball, GOLD, s * 0.35, 0.69, -0.288, 0, 0, 0, 0.022); strap(T, [V(s * 0.24, 1.32, -0.18), V(s * 0.27, 1.36, 0.02), V(s * 0.25, 1.2, 0.3), V(s * 0.2, 0.92, 0.38)], hide, 0.028); }
        AL.add(cyl(0.118, 0.142, 10), STEEL, 0, -0.32, 0, 0, 0, 0, 1, 0.13, 1).add(diamond, GOLD, 0, -0.32, -0.135, 0, 0, 0, 0.03, 0.04, 0.05); LG.add(box, STEEL, 0, -0.27, -0.142, 0, 0, 0, 0.17, 0.16, 0.035).add(diamond, GOLD, 0, -0.27, -0.164, 0, 0, 0, 0.03, 0.045, 0.05);
      }
      if (role === 'hunter') {
        strap(T, [V(-0.26, 1.33, 0.02), V(-0.22, 1.2, -0.32), V(0.05, 1.0, -0.405), V(0.33, 0.86, -0.25), V(0.36, 0.95, 0.12), V(0.12, 1.15, 0.36), V(-0.16, 1.31, 0.22), V(-0.26, 1.33, 0.02)], '#7b5130', 0.024, 34);
        T.add(ring, GOLD, 0.21, 1.355, 0.42, Math.PI / 2, -0.35, 0, 0.1).add(ring, darkGold, 0.032, 0.86, 0.42, Math.PI / 2, -0.35, 0, 0.1).add(ball, darkGold, 0.022, 0.83, 0.42, 0, 0, 0, 0.09, 0.05, 0.09); for (let i = 0; i < 4; i++) T.add(box, cream, 0.17 - i * 0.03, 1.24 - i * 0.085, 0.522, 0, 0, 0.45, 0.05, 0.01, 0.01);
        T.add(leafShape, '#5fae3c', 0.27, 1.27, -0.2, 0, 2.6, 0.7, 0.05, 0.1, 0.05).add(leafShape, '#7cc653', 0.31, 1.24, -0.15, 0, 2.4, 1.3, 0.04, 0.085, 0.05); T.add(ball, '#7a8b4e', -0.35, 0.74, -0.2, 0, 0, 0, 0.06, 0.09, 0.05).add(cyl(0.02, 0.024, 6), hide, -0.35, 0.84, -0.2, 0, 0, 0, 1, 0.03, 1);
        AL.add(cyl(0.125, 0.14, 10), tan, 0, -0.29, 0, 0, 0, 0, 1, 0.16, 1); for (let i = 0; i < 3; i++) AL.add(box, cream, 0, -0.235 - i * 0.05, -0.133, 0, 0, i % 2 ? 0.5 : -0.5, 0.09, 0.011, 0.01);
        for (let i = 0; i < 3; i++) Q.add(rod, WOOD, 0.13 + i * 0.06, 1.37 - i * 0.02, 0.38 + i * 0.05, 0, i, -0.35, 0.013, 0.2, 0.013).add(leafShape, cream, 0.18 + i * 0.06, 1.53 - i * 0.02, 0.38 + i * 0.05, 0, i + 0.8, -0.35, 0.04, 0.13, 0.03);
      }
      if (role === 'assassin') {
        for (const s of [-1, 1]) T.add(ball, GOLD, s * 0.17, 1.29, -0.26, 0, 0, 0, 0.034); strap(T, [V(-0.17, 1.29, -0.26), V(0, 1.24, -0.31), V(0.17, 1.29, -0.26)], GOLD, 0.01);
        strap(T, [V(0.27, 1.3, 0), V(0.24, 1.18, -0.31), V(-0.05, 1.0, -0.405), V(-0.33, 0.86, -0.25)], '#3a2a22', 0.026, 20); knives(T, [V(0.27, 1.3, 0), V(0.24, 1.18, -0.31), V(-0.05, 1.0, -0.405), V(-0.33, 0.86, -0.25)], 4, 0.026, '#e8f1f8', GOLD, 1);
        for (let i = 0; i < 4; i++) AL.add(cyl(0.12 + i * 0.004, 0.124 + i * 0.004, 10), i % 2 ? '#3b6596' : night, 0, -0.22 - i * 0.04, 0, 0.12 * (i % 2 ? 1 : -1), 0, 0, 1, 0.042, 1);
      }
    }
  }
  function dressBones(role, { T, H, AL, LG, Q }) {
    const wiz = role === 'wizard', old = '#cfc6a6', shade = '#a89d7c', robe = '#5e3591', dark = '#38205c', lilac = '#9a6bd0', green = '#79d94a', pale = '#c6f59a', iron = '#7f8f78', gleam = '#b9c8ad', gold = '#d9b45a';
    // skull: brows, cheekbones, a hairline crack, lower teeth and a hinged jaw
    for (const s of [-1, 1]) {
      H.add(taper([V(s * 0.025, 0.252, -0.225), V(s * 0.1, 0.295, -0.21), V(s * 0.19, 0.245, -0.145)], 0.027, 0.014, 8, 5), old, 0, 0, role === 'warrior' ? -0.02 : 0).add(ball, BONE, s * 0.155, 0.075, -0.155, 0, s * 0.5, s * 0.4, 0.07, 0.034, 0.055).add(ball, old, s * 0.13, -0.07, -0.02, 0, 0, 0, 0.028, 0.055, 0.04).add(ball, '#e9e0c2', s * 0.235, 0.14, 0.02, 0, 0, 0, 0.03, 0.07, 0.07);
      H.add(cone, DARK, s * 0.016, 0.09, -0.238, 0.1, 0, s * 0.35, 0.016, 0.06, 0.02);
    }
    for (let i = -2; i <= 2; i++) H.add(box, '#f4eed6', i * 0.043 + 0.0065, -0.093, -0.187, 0, 0, 0, 0.028, 0.034, 0.02).add(box, shade, i * 0.045 + 0.022, -0.05, -0.211, 0, 0, 0, 0.005, 0.06, 0.02);
    if (!wiz) for (const [x, y, r] of [[0.13, 0.36, 0.5], [0.155, 0.325, -0.5], [0.13, 0.295, 0.4]]) H.add(box, '#7d7356', x, y, -0.158 + (y - 0.3) * 0.7, -0.6, 0, r, 0.008, 0.05, 0.01);
    // arms: elbow knobs and real finger bones
    AL.group((k) => {
      for (const y of [-0.24, -0.3]) k.add(ball, old, 0.03, y, 0, 0, 0, 0, 0.03).add(ball, old, -0.03, y, 0, 0, 0, 0, 0.03); k.add(rod, old, 0.026, -0.38, 0.012, 0, 0, 0.03, 0.017, 0.2, 0.017);
      
      if (wiz) { k.add(new T3.TorusGeometry(0.182, 0.014, 5, 14), green, 0, -0.385, 0, Math.PI / 2, 0, 0).add(new T3.TorusGeometry(0.166, 0.008, 4, 14), lilac, 0, -0.33, 0, Math.PI / 2, 0, 0); ringOf(k, 8, -0.415, 0.176, 0.176, (x, y, z, a, i) => k.add(diamond, i % 2 ? robe : dark, x, y, z, 0, a, 0, 0.05, 0.06, 0.05)); }
      if (role === 'warrior') { k.add(cyl(0.062, 0.085, 8), iron, 0, -0.38, 0, 0, 0, 0, 1, 0.15, 1).add(new T3.TorusGeometry(0.068, 0.01, 4, 12), gleam, 0, -0.31, 0, Math.PI / 2, 0, 0).add(new T3.TorusGeometry(0.087, 0.01, 4, 12), gleam, 0, -0.45, 0, Math.PI / 2, 0, 0); for (const y of [-0.35, -0.41]) k.add(cone, BONE, 0, y, -0.1, -Math.PI / 2, 0, 0, 0.014, 0.06, 0.014); }
      if (role === 'hunter' || role === 'assassin') for (let i = 0; i < 4; i++) k.add(cyl(0.052, 0.054, 7), i % 2 ? lilac : dark, 0, -0.34 - i * 0.026, 0, 0.18 * (i % 2 ? 1 : -1), 0, 0, 1, 0.028, 1);
    });
    if (!wiz) LG.group((k) => {
      k.add(ball, old, 0, -0.315, -0.055, 0, 0, 0, 0.045, 0.052, 0.03).add(rod, old, 0.04, -0.46, 0.015, 0, 0, 0.04, 0.02, 0.25, 0.02).add(ball, old, 0, -0.6, 0.04, 0, 0, 0, 0.05); for (let i = -1; i <= 1; i++) k.limb(BONE, V(i * 0.022, -0.615, -0.15), V(i * 0.05, -0.64, -0.255), 0.022, 0.014, 5).add(ball, old, i * 0.052, -0.64, -0.26, 0, 0, 0, 0.018);
      if (role === 'warrior') k.add(cyl(0.075, 0.085, 8), iron, 0, -0.46, 0, 0, 0, 0, 1, 0.2, 1).add(new T3.TorusGeometry(0.078, 0.01, 4, 12), gleam, 0, -0.37, 0, Math.PI / 2, 0, 0).add(diamond, green, 0, -0.45, -0.086, 0, 0, 0, 0.022, 0.034, 0.05); else for (let i = 0; i < 3; i++) k.add(cyl(0.056, 0.058, 7), i % 2 ? lilac : dark, 0, -0.42 - i * 0.035, 0, 0.2 * (i % 2 ? 1 : -1), 0, 0, 1, 0.034, 1);
    });
    // chest: vertebrae, breastbone, collar and hip bones, then belt and trimmings
    if (!wiz) {
      T.group((k) => { for (let i = 0; i < 7; i++) k.add(ball, i % 2 ? old : BONE, 0, 0.72 + i * 0.09, 0.05, 0, 0, 0, 0.062, 0.034, 0.055).add(cone, old, 0, 0.72 + i * 0.09, 0.115, Math.PI / 2, 0, 0, 0.018, 0.07, 0.018); });
      T.group((k) => { k.add(box, old, 0, 1.12, -0.175, -0.1, 0, 0, 0.06, 0.32, 0.03).add(diamond, old, 0, 0.94, -0.158, 0, 0, 0, 0.03, 0.05, 0.12); for (const s of [-1, 1]) k.add(taper([V(s * 0.03, 1.3, -0.17), V(s * 0.16, 1.33, -0.15), V(s * 0.33, 1.36, -0.02)], 0.024, 0.018, 8, 5), BONE, 0, 0, 0).add(ball, old, s * 0.35, 1.35, 0, 0, 0, 0, 0.055); });
      T.group((k) => { k.add(new T3.TorusGeometry(0.272, 0.011, 4, 18), pale, 0, 0.792, 0, Math.PI / 2, 0, 0, 1, 0.78, 1).add(new T3.TorusGeometry(0.276, 0.011, 4, 18), pale, 0, 0.728, 0, Math.PI / 2, 0, 0, 1, 0.78, 1).add(orb, BONE, 0, 0.765, -0.225, 0, 0, 0, 0.05, 0.05, 0.035).add(box, BONE, 0, 0.722, -0.23, 0, 0, 0, 0.05, 0.03, 0.035); for (const s of [-1, 1]) k.add(ball, DARK, s * 0.02, 0.768, -0.257, 0, 0, 0, 0.014); pouch(k, 0.22, 0.7, -0.14, 2.2, 1.05, dark, lilac, green); });
      T.group((k) => { ringOf(k, 10, 0.515, 0.315, 0.235, (x, y, z, a, i) => i === 5 ? 0 : k.add(diamond, i % 2 ? robe : dark, x, y, z, 0, a, 0, 0.1, 0.075, 0.05)); ringOf(k, 18, 0.56, 0.318, 0.24, (x, y, z, a) => { if (z > 0 || Math.abs(x) > 0.13) k.add(box, pale, x, y, z, 0, a, 0, 0.024, 0.009, 0.008); }); k.add(box, green, 0, 0.305, -0.2, 0, 0, 0, 0.225, 0.018, 0.036).add(box, green, -0.1, 0.46, -0.2, 0, 0, 0, 0.012, 0.32, 0.036).add(box, green, 0.1, 0.46, -0.2, 0, 0, 0, 0.012, 0.32, 0.036).add(orb, pale, 0, 0.5, -0.22, 0, 0, 0, 0.045, 0.042, 0.016).add(box, pale, 0, 0.455, -0.221, 0, 0, 0, 0.045, 0.028, 0.018); for (const s of [-1, 1]) k.add(ball, dark, s * 0.017, 0.5, -0.234, 0, 0, 0, 0.012); });
    }
    if (wiz) {
      T.group((k) => { k.add(new T3.TorusGeometry(0.522, 0.012, 5, 26), green, 0, 0.245, 0, Math.PI / 2, 0, 0).add(new T3.TorusGeometry(0.504, 0.008, 4, 26), lilac, 0, 0.3, 0, Math.PI / 2, 0, 0); const wall = (y) => 0.26 + (1.225 - y) / 1.05 * 0.29; [[0, 0.5, 0], [1.1, 0.46, 1], [-1.1, 0.46, 1], [2.1, 0.5, 2], [-2.1, 0.5, 2], [3.14, 0.46, 1]].forEach(([a, y, q]) => { const r = wall(y) + 0.008, x = -Math.sin(a) * r, z = -Math.cos(a) * r; if (q === 1) k.add(moon, pale, x, y, z, 0, a + Math.PI, 0, 0.055, 0.055, 0.05); else if (q === 2) k.add(star, pale, x, y, z, 0, a + Math.PI, 0, 0.055, 0.055, 0.05); else { k.add(orb, pale, x, y, z, 0, 0, 0, 0.07, 0.064, 0.016).add(box, pale, x, y - 0.07, z - 0.012, 0, 0, 0, 0.07, 0.045, 0.02); for (const s of [-1, 1]) k.add(ball, dark, x + s * 0.027, y, z - 0.015, 0, 0, 0, 0.018); } }); });
      T.group((k) => { ringOf(k, 14, 0.92, 0.378, 0.378, (x, y, z, a, i) => k.add(ball, i % 2 ? pale : '#4fa82f', x * 1.13, y, z * 1.13, 0, 0, 0, 0.02)); k.add(orb, BONE, 0, 0.93, -0.445, 0, 0, 0, 0.06, 0.06, 0.04).add(box, BONE, 0, 0.875, -0.448, 0, 0, 0, 0.06, 0.035, 0.04); for (const s of [-1, 1]) k.add(ball, DARK, s * 0.024, 0.932, -0.48, 0, 0, 0, 0.016); strap(k, [V(-0.32, 0.88, -0.27), V(-0.2, 0.72, -0.43), V(-0.02, 0.86, -0.45)], gold, 0.009); strap(k, [V(0.32, 0.88, -0.27), V(0.2, 0.76, -0.42), V(0.02, 0.86, -0.45)], gold, 0.009); vial(k, 0.38, 0.8, -0.14, '#8dff4f', 1.2); vial(k, 0.4, 0.8, 0, '#c07bff', 1.05); tome(k, -0.43, 0.72, 0.08, '#2a1a3f', old, moon, green, '#2a1a3f'); });
      stitch(H, pale, 22, -0.19, 0.415, 0.365, 0.026); H.add(ball, gold, 0, -0.2, -0.345, 0, 0, 0, 0.038).add(diamond, '#8dff4f', 0, -0.2, -0.385, 0, 0, 0, 0.018, 0.026, 0.05); for (const s of [-1, 1]) H.add(leafShape, gold, s * 0.055, -0.195, -0.35, 0, 0, s * 1.35, 0.022, 0.045, 0.05);
    }
    if (role === 'warrior') {
      T.group((k) => { for (const s of [-1, 1]) { k.add(new T3.TorusGeometry(0.197, 0.014, 5, 16), gleam, s * 0.385, 1.335, 0, Math.PI / 2, -s * 0.5, 0); for (let i = 0; i < 5; i++) { const a = i / 4 * Math.PI - Math.PI / 2; k.add(ball, gold, s * (0.41 + Math.cos(a) * 0.155), 1.375 - Math.cos(a) * 0.06, Math.sin(a) * 0.165, 0, 0, 0, 0.018); } k.add(diamond, green, s * 0.53, 1.43, -0.11, 0, s * 2.3, 0, 0.03, 0.045, 0.05); } });
      T.group((k) => { for (const s of [-1, 1]) strap(k, [V(s * 0.24, 1.36, 0), V(s * 0.17, 1.25, -0.23), V(s * 0.05, 1.03, -0.23)], '#2a1a3f', 0.022); k.add(ring, gold, 0, 1.0, -0.215, 0, 0, 0, 0.05).add(orb, '#8dff4f', 0, 1.0, -0.215, 0, 0, 0, 0.032); });
      H.add(new T3.TorusGeometry(0.278, 0.018, 5, 20), gleam, 0, 0.25, 0.02, Math.PI / 2, 0, 0).add(box, iron, 0, 0.2, -0.27, -0.05, 0, 0, 0.04, 0.12, 0.03).add(box, gleam, 0, 0.415, -0.17, 0.85, 0, 0, 0.03, 0.22, 0.02); ringOf(H, 8, 0.29, 0.272, 0.28, (x, y, z) => H.add(ball, gold, x, y, z + 0.02, 0, 0, 0, 0.016), 0.39);
      for (const s of [-1, 1]) H.add(taper([V(s * 0.24, 0.36, 0.03), V(s * 0.36, 0.39, 0.03), V(s * 0.43, 0.49, 0.01), V(s * 0.42, 0.6, -0.03)], 0.05, 0.008, 12, 7), BONE, 0, 0, 0).add(cyl(0.056, 0.058, 8), gold, s * 0.265, 0.365, 0.03, 0, 0, 1.3 * s, 1, 0.03, 1);
    }
    if (role === 'hunter' || role === 'assassin') {
      const hunt = role === 'hunter'; if (hunt) T.group((k) => { k.add(new T3.TorusGeometry(0.4, 0.013, 5, 22, Math.PI), green, 0, 0.43, 0.115, Math.PI / 2 + 0.14, 0, 0, 1, 0.42, 1); for (let i = 0; i < 7; i++) { const a = -1.35 + i * 0.45; k.add(diamond, i % 2 ? robe : dark, Math.sin(a) * 0.385, 0.42, 0.1 + Math.cos(a) * 0.155, 0, a, 0, 0.09, 0.07, 0.05); } });
      stitch(hunt ? H : T, pale, 14, hunt ? -0.1 : 1.4, 0.275, 0.275, 0.022); if (hunt) H.add(ball, gold, 0, -0.115, -0.235, 0, 0, 0, 0.034).add(diamond, '#8dff4f', 0, -0.115, -0.268, 0, 0, 0, 0.016, 0.022, 0.05);
      if (hunt) { T.group((k) => { k.add(ring, green, 0.21, 1.4, 0.26, Math.PI / 2, -0.35, 0, 0.09).add(ring, lilac, 0.04, 0.93, 0.26, Math.PI / 2, -0.35, 0, 0.09).add(orb, BONE, 0.13, 1.16, 0.355, 0, 0, 0, 0.045, 0.045, 0.03); for (const s of [-1, 1]) k.add(ball, DARK, 0.13 + s * 0.018, 1.16, 0.383, 0, 0, 0, 0.013); }); T.group((k) => strap(k, [V(-0.25, 1.38, 0), V(-0.18, 1.26, -0.22), V(0.06, 1.02, -0.25), V(0.27, 0.82, -0.12)], '#2a1a3f', 0.02, 20)); for (let i = 0; i < 3; i++) Q.add(rod, WOOD, 0.13 + i * 0.06, 1.42 - i * 0.02, 0.22 + i * 0.05, 0, i, -0.35, 0.013, 0.2, 0.013).add(leafShape, lilac, 0.18 + i * 0.06, 1.58 - i * 0.02, 0.22 + i * 0.05, 0, i + 0.8, -0.35, 0.04, 0.13, 0.03); H.add(leafShape, green, 0.29, 0.42, 0.1, -0.4, 0.4, -0.5, 0.05, 0.17, 0.05).add(leafShape, lilac, 0.3, 0.38, 0.16, -0.5, 0.4, -0.8, 0.04, 0.14, 0.05); }
      else { T.group((k) => { strap(k, [V(0.25, 1.38, 0), V(0.18, 1.26, -0.22), V(-0.06, 1.02, -0.25), V(-0.27, 0.82, -0.12)], '#2a1a3f', 0.022, 20); knives(k, [V(0.25, 1.38, 0), V(0.18, 1.26, -0.22), V(-0.06, 1.02, -0.25), V(-0.27, 0.82, -0.12)], 4, 0.022, '#dcffc6', green, 0.88); }); T.add(ball, gold, 0, 1.385, -0.235, 0, 0, 0, 0.034);
        // eyepatch: a leather lozenge over his right eye, its strap running up over the brow and round the back of the skull
        H.group((k) => { const c = V(0, 0.2, 0.02), loop = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * Math.PI * 2, x = Math.sin(a), z = -Math.cos(a), y = 0.03 - x * 0.42 + (z > 0 ? z * 0.05 : 0), l = Math.hypot(x / 0.256, y / 0.262, z / 0.272); loop.push(V(c.x + x / l, c.y + y / l, c.z + z / l)); } strap(k, loop, '#1b1210', 0.013, 60);
          k.add(cyl(0.076, 0.09, 10), '#2b1c17', 0.093, 0.198, -0.232, -Math.PI / 2, 0, -0.36, 1, 0.034, 1.08).add(cyl(0.055, 0.07, 10), '#40291f', 0.1, 0.198, -0.25, -Math.PI / 2, 0, -0.36, 1, 0.016, 1.08); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, u = Math.sin(a) * 0.075; k.add(ball, '#b98f4a', 0.098 + u * 0.93, 0.198 + Math.cos(a) * 0.08, -0.249 + u * 0.35, 0, 0, 0, 0.0075); } });
      }
    }
  }

  // A ragged cape: folds that deepen toward the hem, strips torn up from below, a few holes, and a dark lining
  function tatters(K, o) {
    const N = 16, M = 7, r = rng(o.seed), hem = [], P = [], out = [], inn = []; for (let i = 0; i <= N; i++) hem.push(r() * 0.1);
    const at = (i, t, inside) => { const u = i / N * 2 - 1, a = u * o.wide, y = o.top - (o.top - o.hem - hem[i] - Math.abs(u) * 0.05) * t, R = o.r0 + (o.r1 - o.r0) * Math.pow(t, 0.75) + Math.sin(i * 2.1) * 0.03 * t - (inside ? 0.014 : 0); return V(Math.sin(a) * R, y, Math.cos(a) * R * 0.95 + 0.015); };
    for (let i = 0; i <= N; i++) P.push([0, 1].map((n) => Array.from({ length: M + 1 }, (_, j) => at(i, j / M, n))));
    const tri = (a, b, c) => { out.push(a[0], b[0], c[0]); inn.push(a[1], c[1], b[1]); }, p = (i, j) => [P[i][0][j], P[i][1][j]];
    for (let i = 0; i < N; i++) {
      const end = o.tears[i] === undefined ? M : M - o.tears[i];
      for (let j = 0; j < end; j++) { if (o.holes.includes(i + ',' + j)) { tri(p(i, j), p(i, j + 1), p(i + 1, j + 1)); continue; } tri(p(i, j), p(i, j + 1), p(i + 1, j)); tri(p(i + 1, j), p(i, j + 1), p(i + 1, j + 1)); }
      const a = p(i, end), b = p(i + 1, end), mid = (n, drop, k) => { const v = a[n].clone().lerp(b[n], k); v.y -= drop; v.x *= 1.02; v.z *= 1.02; return v; };
      if (end === M) { const d = 0.05 + r() * 0.13, k = 0.25 + r() * 0.5; tri(a, [mid(0, d, k), mid(1, d, k)], b); }                            // a frayed point
      else for (const [e, s] of [[a, 0.32], [b, 0.68]]) { const j = i + (s > 0.5 ? 1 : 0); for (let n = end; n < M; n++) { const u = p(j, n), w = p(j, n + 1), k = 0.3 * (n - end) / (M - end) + 0.02, side = (v, q, m) => v[m].clone().lerp(P[s > 0.5 ? i : i + 1][m][q], 0.34 - k), x = [side(u, n, 0), side(u, n, 1)], z = [side(w, n + 1, 0), side(w, n + 1, 1)]; if (s < 0.5) { tri(u, w, x); tri(x, w, z); } else { tri(x, z, u); tri(u, z, w); } } }      // both lips of a tear
    }
    const geo = (list) => { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(list.flatMap((v) => [v.x, v.y, v.z]), 3)); return g; }, A = new T3.Color(o.cloth[0]), B = new T3.Color(o.cloth[1]);
    K.group((k) => { k.add(geo(out), (c, x, y) => { const t = Math.max(0, Math.min(1, (o.top - y) / (o.top - o.hem))); c.copy(A).lerp(B, 0.25 + 0.75 * t * t); }, 0, 0, 0).add(geo(inn), o.lining, 0, 0, 0); });
  }
  function bodyParts(team, role, afresh) {
    const key = team + role;
    if (cache[key] && !afresh) return cache[key];
    const T = new Kit(0.05), H = new Kit(0.05), AL = new Kit(), LG = new Kit(), Q = new Kit(), B = new Kit(0.13), glow = new Kit(), wiz = role === 'wizard'; for (const k of [T, H, AL, LG]) k.cloth = [];
    const F = root.FOLKART[team]; if (F) F.body(role, { T, H, AL, LG, Q, glow }); else if (team === 0) {
      const blue = '#7cc6f0', deep = '#3f8fc7', red = '#dd3f38', skin = '#f2b78f', boot = '#5a3a24';
      if (wiz) {
        T.add(cyl(0.3, 0.6, 12), blue, 0, 0.72, 0, 0, 0, 0, 1, 1.28, 1).add(cyl(0.585, 0.61, 12), red, 0, 0.12, 0, 0, 0, 0, 1, 0.12, 1);
        T.add(box, red, 0, 0.75, -0.45, 0.235, 0, 0, 0.13, 1.1, 0.03);
        T.add(cyl(0.432, 0.455, 12), '#5a3a24', 0, 0.79, 0, 0, 0, 0, 1, 0.1, 1).add(box, GOLD, 0, 0.79, -0.45, 0, 0, 0, 0.17, 0.14, 0.05);
      } else {
        T.add(ball, blue, 0, 0.98, 0, 0, 0, 0, 0.4, 0.42, 0.36).add(cyl(0.38, 0.46, 10), blue, 0, 0.72, 0, 0, 0, 0, 1, 0.3, 0.9);
        T.add(cyl(0.41, 0.42, 10), boot, 0, 0.86, 0, 0, 0, 0, 1, 0.1, 0.93).add(box, GOLD, 0, 0.86, -0.4, 0, 0, 0, 0.15, 0.13, 0.05);
      }
      if (role === 'warrior') T.add(dome, STEEL, 0.42, 1.2, 0, 0, 0, -0.5, 0.2).add(dome, STEEL, -0.42, 1.2, 0, 0, 0, 0.5, 0.2).add(box, STEEL, 0, 1.08, -0.35, -0.12, 0, 0, 0.4, 0.3, 0.06);
      if (role === 'hunter') { T.add(rod, boot, 0.12, 1.1, 0.42, 0, 0, -0.35, 0.1, 0.55, 0.1); for (let i = 0; i < 3; i++) Q.add(cone, red, 0.17 + i * 0.06, 1.5 - i * 0.02, 0.38 + i * 0.05, 0, i, -0.35, 0.055, 0.32, 0.03); }
      if (role === 'assassin') tatters(T, { top: 1.36, hem: 0.2, r0: 0.27, r1: 0.61, wide: 1.32, seed: 11, tears: { 3: 4, 8: 3, 12: 5 }, holes: ['5,4', '10,4'], cloth: ['#141f49', '#22337a'], lining: '#0f1838' });
      if (wiz) T.add(cyl(1, 1, 24), '#22368a', 0, 0.05, 0, 0, 0, 0, 0.6, 0.012, 0.6); else T.add(cyl(1, 1, 24), '#8f1616', 0, 0.561, 0, 0, 0, 0, 0.455, 0.012, 0.41);      // closes the clothes from below
      H.add(ball, skin, 0, 0.12, 0, 0, 0, 0, 0.27).add(ball, '#ec8d76', 0, 0.08, -0.28, 0, 0, 0, 0.085);
      for (const s of [-1, 1]) {
        H.add(ball, SCLERA, s * 0.1, 0.17, -0.235, 0, 0, 0, 0.05).add(ball, '#22384c', s * 0.1, 0.17, -0.272, 0, 0, 0, 0.026).add(cone, skin, s * 0.31, 0.12, 0.02, 0, 0, -s * 1.3, 0.07, 0.2, 0.04);
      }
      const beard = { wizard: '#f7f7f4', warrior: '#fbe6a4', hunter: '#c8c8c8', assassin: '#85858b' }[role];
      if (role === 'hunter') H.add(ball, skin, 0, -0.055, -0.105, 0, 0, 0, 0.175, 0.1, 0.15);      // clean-shaven: a round chin
      else H.add(ball, beard, 0, -0.03, -0.12, 0, 0, 0, 0.26, 0.13, 0.19)
        .add(ball, beard, 0.1, 0.02, -0.27, 0, 0, -0.35, 0.12, 0.045, 0.05).add(ball, beard, -0.1, 0.02, -0.27, 0, 0, 0.35, 0.12, 0.045, 0.05);
      const hat = wiz ? deep : red, hh = wiz ? 0.95 : 0.78;
      H.add(cyl(0.32, wiz ? 0.52 : 0.36, 12), hat, 0, 0.27, 0, 0, 0, 0, 1, 0.07, 1).add(cone12, hat, 0, 0.27 + hh / 2, 0, 0.05, 0, 0, 0.3, hh, 0.3);
      H.add(cyl(0.29, 0.305, 12), wiz ? red : blue, 0, 0.34, wiz ? -0.02 : 0, wiz ? 0.05 : 0, 0, 0, 1, 0.08, 1);      // leans with the hat
      if (wiz) glow.add(new T3.OctahedronGeometry(1), '#ffe27a', 0, 0.62, -0.212, 0.356, 0, 0, 0.07, 0.1, 0.04);
      AL.add(cyl(0.1, wiz ? 0.17 : 0.12, 8), blue, 0, -0.2, 0, 0, 0, 0, 1, 0.44, 1).add(cyl(wiz ? 0.175 : 0.125, wiz ? 0.175 : 0.125, 8), red, 0, -0.4, 0, 0, 0, 0, 1, 0.07, 1).add(ball, blue, 0, 0.005, 0, 0, 0, 0, 0.125, 0.115, 0.125); fist(AL, { skin }, { at: [0, -0.5, 0], s: 1.12 });      // round shoulders
      LG.add(rod, red, 0, -0.2, 0, 0, 0, 0, 0.13, 0.42, 0.13).add(ball, boot, 0, -0.5, -0.06, 0, 0, 0, 0.14, 0.12, 0.22).add(rod, boot, 0, -0.4, 0, 0, 0, 0, 0.14, 0.18, 0.14);
    } else {
      const robe = '#5e3591', dark = '#38205c', green = '#79d94a';
      T.add(rod, BONE, 0, 1.0, 0.03, 0, 0, 0, 0.05, 0.75, 0.05);
      if (wiz) {
        T.add(cyl(0.26, 0.55, 9), robe, 0, 0.7, 0, 0, 0, 0, 1, 1.05, 1);
        for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; T.add(cone, i % 2 ? robe : dark, Math.sin(a) * 0.5, 0.1, Math.cos(a) * 0.5, Math.PI, a, 0, 0.17, 0.26, 0.05); }
        T.add(cyl(1, 1, 24), '#401c70', 0, 0.165, 0, 0, 0, 0, 0.54, 0.012, 0.54);      // closes the cloak from below
        T.add(ring, green, 0, 0.92, 0, Math.PI / 2, 0, 0, 0.37).add(cyl(0.18, 0.44, 9), dark, 0, 1.27, 0, 0, 0, 0, 1, 0.24, 0.8);
      } else {
        T.add(ball, BONE, 0, 0.72, 0, 0, 0, 0, 0.23, 0.12, 0.15);
        T.add(cyl(0.25, 0.32, 8), robe, 0, 0.64, 0, 0, 0, 0, 1, 0.24, 0.75).add(cyl(0.262, 0.27, 8), green, 0, 0.76, 0, 0, 0, 0, 1, 0.06, 0.78);
        T.add(box, robe, 0, 0.46, -0.2, 0, 0, 0, 0.22, 0.34, 0.03);
      }
      if (!wiz) for (let i = 0; i < 4; i++) T.add(ring, BONE, 0, 0.93 + i * 0.115, 0, Math.PI / 2, 0, 0, 0.2 + i * 0.022, 0.15 + i * 0.012, 0.32);
      T.add(rod, BONE, 0, 1.35, 0, 0, 0, Math.PI / 2, 0.045, 0.72, 0.045);
      if (role === 'warrior') T.add(dome, '#7f8f78', 0.38, 1.33, 0, 0, 0, -0.5, 0.2).add(dome, '#7f8f78', -0.38, 1.33, 0, 0, 0, 0.5, 0.2).add(cone, BONE, 0.45, 1.56, 0, 0, 0, -0.4, 0.05, 0.24).add(cone, BONE, -0.45, 1.56, 0, 0, 0, 0.4, 0.05, 0.24);
      if (role === 'hunter') { T.add(rod, dark, 0.12, 1.15, 0.26, 0, 0, -0.35, 0.09, 0.55, 0.09); for (let i = 0; i < 3; i++) Q.add(cone, green, 0.17 + i * 0.06, 1.55 - i * 0.02, 0.22 + i * 0.05, 0, i, -0.35, 0.055, 0.32, 0.03); }
      if (role === 'hunter') T.add(cone12, dark, 0, 0.92, 0.17, 0.14, 0, 0, 0.4, 1.0, 0.16);
      if (role === 'assassin') tatters(T, { top: 1.4, hem: 0.34, r0: 0.17, r1: 0.42, wide: 1.25, seed: 5, tears: { 7: 3 }, holes: [], cloth: ['#2a1746', '#47296f'], lining: '#1a0f2c' });
      H.add(ball, BONE, 0, 0.2, 0.02, 0, 0, 0, 0.245, 0.25, 0.26).add(box, BONE, 0, 0.0, -0.09, 0, 0, 0, 0.25, 0.12, 0.24).add(box, BONE, 0, -0.105, -0.07, 0.1, 0, 0, 0.22, 0.05, 0.22);
      for (let i = -2; i <= 2; i++) H.add(box, '#fffdf0', i * 0.045, -0.055, -0.206, 0, 0, 0, 0.032, 0.07, 0.022);
      H.add(cone, DARK, 0, 0.1, -0.23, 0.1, 0, 0, 0.035, 0.08, 0.03);
      for (const s of [-1, 1]) { H.add(ball, DARK, s * 0.1, 0.2, -0.195, 0, 0, 0, 0.078, 0.078, 0.05); if (role !== 'assassin' || s < 0) glow.add(ball, '#a6ff66', s * 0.1, 0.2, -0.245, 0, 0, 0, 0.034); }
      if (wiz) {
        // Deep hood, open at the front, lined in shadow and falling onto the shoulders with the cloak
        const gap = 0.78, shell = new T3.SphereGeometry(1, 11, 8, Math.PI * 1.5 + gap, Math.PI * 2 - gap * 2, 0, 2.35);
        H.add(shell, robe, 0, 0.2, 0.03, -0.1, 0, 0, 0.335, 0.4, 0.36).add(shell, '#150d22', 0, 0.2, 0.03, -0.1, 0, 0, -0.315, 0.375, 0.34);
        const hem = []; for (let i = -7; i <= 7; i++) { const t = Math.max(0.02, Math.abs(i) * 0.315), g = gap * Math.min(1, Math.abs(i) / 1.5); hem.push(V(Math.sign(i) * Math.sin(g) * Math.sin(t) * 0.338, 0.2 + Math.cos(t) * 0.402, 0.03 - Math.cos(g) * Math.sin(t) * 0.365 - Math.cos(t) * 0.04)); }
        H.add(new T3.TubeGeometry(new T3.CatmullRomCurve3(hem), 26, 0.024, 5), green, 0, 0, 0);
        H.add(cone, robe, 0, 0.56, 0.2, 0.95, 0, 0, 0.17, 0.42, 0.15).add(cone, robe, 0, 0.6, 0.4, 1.75, 0, 0.1, 0.07, 0.24, 0.07).add(cyl(0.27, 0.43, 11), robe, 0, -0.13, 0.05, 0, 0, 0, 1, 0.2, 0.86).add(cyl(0.435, 0.44, 11), green, 0, -0.225, 0.05, 0, 0, 0, 1, 0.03, 0.86);
      } else if (role === 'warrior') H.add(dome, '#7f8f78', 0, 0.24, 0.02, 0, 0, 0, 0.275, 0.26, 0.285).add(cone, robe, 0, 0.56, 0.04, 0.2, 0, 0, 0.08, 0.24, 0.14);
      else if (role === 'hunter') H.add(ball, robe, 0, 0.2, 0.12, -0.25, 0, 0, 0.31, 0.35, 0.25).add(cone, robe, 0, 0.46, 0.27, 1.0, 0, 0, 0.14, 0.3, 0.14).add(ring, green, 0, -0.1, 0.04, Math.PI / 2, 0, 0, 0.24);
      else { T.add(ring, green, 0, 1.4, 0.02, Math.PI / 2, 0, 0, 0.24); H.add(ball, DARK, 0.1, 0.2, -0.2, 0, 0, 0, 0.085, 0.085, 0.05); }
      if (wiz) AL.add(cyl(0.09, 0.18, 8), robe, 0, -0.18, 0, 0, 0, 0, 1, 0.42, 1).add(ball, robe, 0, 0.0, 0, 0, 0, 0, 0.125, 0.115, 0.125); else AL.add(ball, BONE, 0, 0, 0, 0, 0, 0, 0.075);
      AL.add(rod, BONE, 0, -0.13, 0, 0, 0, 0, 0.042, 0.27, 0.042).add(ball, BONE, 0, -0.27, 0, 0, 0, 0, 0.055).add(rod, BONE, 0, -0.37, 0, 0, 0, 0, 0.036, 0.2, 0.036); fist(AL, { skin: BONE, line: '#cfc6a6' }, { at: [0, -0.5, 0], s: 1.08, bone: true });
      LG.add(rod, BONE, 0, -0.16, 0, 0, 0, 0, 0.055, 0.32, 0.055).add(ball, BONE, 0, -0.32, 0, 0, 0, 0, 0.07).add(rod, BONE, 0, -0.46, 0, 0, 0, 0, 0.045, 0.28, 0.045).add(ball, BONE, 0, -0.62, -0.07, 0, 0, 0, 0.08, 0.05, 0.17);
    }
    const far = { torso: T.geo(), head: H.geo(), arm: AL.geo(), leg: LG.geo() };          // before the finery goes on, for characters far away
    (F ? F.dress : team ? dressBones : dressGnome)(role, { T, H, AL, LG, Q, glow });
    if (!team && role !== 'hunter') drape(B, { wizard: '#f7f7f4', warrior: '#fbe6a4', hunter: '#c8c8c8', assassin: '#85858b' }[role], role, chest(T.geo()));
    const w = weaponKits(role, team), build = F && F.build ? (g) => F.build(role, g) : (g) => g; build(far.torso);
    const size = F ? { ...F.size, ...(F.sizeOf && F.sizeOf[role]) } : { headY: team === 0 ? 1.36 : 1.5, armY: team === 0 ? 1.2 : 1.33, armX: team === 0 ? 0.4 : 0.36, legY: team === 0 ? 0.6 : 0.68, legX: 0.15 };
    const elbow = team === 1 ? 0.27 : (size.reach || 0.5) * 0.52, knee = team === 1 ? 0.32 : size.legY * 0.5, joint = (o, k, to) => { [to[k + 'U'], to[k + 'F']] = halves(o, k === 'arm' ? -elbow : -knee); return to; };
    const grips = wiz || role === 'assassin', bareArm = grips ? joint(handless(AL.geo(), AL.hand), 'arm', {}).armF : null; if (grips) far.armN = joint(handless(far.arm, AL.hand), 'arm', {}).armF;
    far.armE = joint(emptied(far.arm, AL.hand), 'arm', {}).armF; joint(far.arm, 'arm', far); joint(far.leg, 'leg', far); delete far.arm; delete far.leg; const armE = joint(emptied(AL.geo(), AL.hand), 'arm', {}).armF, limbs = joint(LG.geo(), 'leg', joint(AL.geo(), 'arm', { armE })), cloth = (g) => wiz ? robe(g, size.legX, size.legY) : g; far.torso = cloth(far.torso);
    const loose = (l, y) => l.map((c) => { const low = c.at.y < -y - 0.02; return { geo: c.geo, low, at: low ? c.at.clone().setY(c.at.y + y) : c.at }; });
    return (cache[key] = {
      carry: CARRY[team] || CARRY[2], armN: bareArm, grip: grips ? gripOf(team, AL.hand, wiz) : null, elbow, knee, ...limbs, beard: B.pos.length ? B.geo() : null,
      chips: team === 1 ? { torso: T.pieces(), arm: loose(AL.pieces(), elbow), leg: loose(LG.pieces(), knee) } : null,
      far, torso: cloth(build(T.geo())), head: H.geo(), glow: glow.pos.length ? glow.geo() : null, quiver: role === 'hunter' ? once('quiver' + team, () => quiverful(team, RULES.arrows)) : null, spare: role === 'hunter' ? once('spare' + team, () => quiverful(team, 1)) : null,
      weapon: w.k.geo(), orb: w.g.pos.length ? w.g.geo() : null, shield: role === 'warrior' ? shieldKit(team).geo() : null,
      ...size,
    });
  }
  // How a warrior carries his shield at his side: how far out, how far down, and how far he holds his arm away. Gnomes and ghouls have shoulder pads that must not come out at the front
  const CARRY = [[-0.2, -0.37, -0.2], [-0.17, -0.34, -0.12], [-0.14, -0.34, -0.12]];
  // The hand that holds a staff or a dagger, and the same hand empty. up: how far up the handle it sits from the middle
  const GRIP = [0.047, 0.04, 0.04, 0.04, 0.042], gripOf = (team, h, wiz) => { const q = { bone: h.bone, claws: h.claws }; return { s: h.s, up: wiz ? 0 : 0.036, on: fist(new Kit(), h.c, { ...q, hold: (wiz ? GRIP[team] : 0.027) / h.s, over: !wiz }).geo(), off: fist(new Kit(), h.c, { ...q, tight: true }).geo() }; };
  // ---- Elbows and knees. A limb is made in one piece and then cut in two at the joint, with a ball in the gap so that it can bend.
  // Triangles on one side of a height: those that cross it are trimmed. out: positions and colors, edge: where it was cut
  const LANE = 7, lanes = (g) => { const C = g.attributes.color.array, N = g.attributes.normal.data.array, n = C.length / 3, A = new Float32Array(n * LANE); for (let i = 0; i < n; i++) { A[i * 7] = C[i * 3]; A[i * 7 + 1] = C[i * 3 + 1]; A[i * 7 + 2] = C[i * 3 + 2]; A[i * 7 + 3] = N[i * 4] / 32767; A[i * 7 + 4] = N[i * 4 + 1] / 32767; A[i * 7 + 5] = N[i * 4 + 2] / 32767; A[i * 7 + 6] = N[i * 4 + 3]; } return A; };
  function trim(P, C, y, side, out, edge) {
    for (let i = 0; i < P.length; i += 9) {
      const c = i / 3 * LANE, d0 = (P[i + 1] - y) * side, d1 = (P[i + 4] - y) * side, d2 = (P[i + 7] - y) * side; if (d0 < 0 && d1 < 0 && d2 < 0) continue;
      if (d0 >= 0 && d1 >= 0 && d2 >= 0) { for (let k = 0; k < 9; k++) out.p.push(P[i + k]); for (let k = 0; k < LANE * 3; k++) out.c.push(C[c + k]); continue; }
      const n = [], row = (v) => { const q = [P[i + v * 3], P[i + v * 3 + 1], P[i + v * 3 + 2]]; for (let k = 0; k < LANE; k++) q.push(C[c + v * LANE + k]); return q; }; for (let v = 0; v < 3; v++) {
        const A = row(v), B = row((v + 1) % 3), da = (A[1] - y) * side, db = (B[1] - y) * side; if (da >= 0) n.push(A);
        if ((da >= 0) !== (db >= 0)) { const t = da / (da - db), q = A.map((u, k) => (k > 2 && k < 6 || k === 9 ? u : u + (B[k] - u) * t)); q[1] = y; n.push(q); if (edge) edge.push(q); }
      }
      for (let v = 1; v + 1 < n.length; v++) for (const q of [n[0], n[v], n[v + 1]]) { out.p.push(q[0], q[1], q[2]); for (let k = 3; k < 10; k++) out.c.push(q[k]); }
    }
    return out;
  }
  const solid = (o) => { const n = o.p.length / 3, g = new T3.BufferGeometry(), C = new Float32Array(n * 3), N = new Int16Array(n * 4), A = o.c; for (let i = 0; i < n; i++) { const k = i * 7, l = 32767 / (Math.hypot(A[k + 3], A[k + 4], A[k + 5]) || 1); C[i * 3] = A[k]; C[i * 3 + 1] = A[k + 1]; C[i * 3 + 2] = A[k + 2]; N[i * 4] = A[k + 3] * l; N[i * 4 + 1] = A[k + 4] * l; N[i * 4 + 2] = A[k + 5] * l; N[i * 4 + 3] = A[k + 6]; } g.setAttribute('position', new T3.Float32BufferAttribute(o.p, 3)); g.setAttribute('color', new T3.BufferAttribute(C, 3)); faces(g, N); g.computeBoundingSphere(); return g; };
  // [upper, lower], the lower part measured from the joint
  function halves(g, y) {
    const P = g.attributes.position.array, C = lanes(g), edge = [], up = trim(P, C, y, 1, { p: [], c: [] }, edge), low = trim(P, C, y, -1, { p: [], c: [] });
    if (edge.length > 3) {
      let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (const q of edge) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[2]); z1 = Math.max(z1, q[2]); }
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rx = (x1 - x0) / 2 * 0.97, rz = (z1 - z0) / 2 * 0.97, ry = (rx + rz) / 2, tone = new Map(); let best = null;
      for (let i = 0; i + 1 < edge.length; i += 2) { const a = edge[i], b = edge[i + 1], far = Math.hypot((a[0] + b[0]) / 2 - cx, (a[2] + b[2]) / 2 - cz) / ry; if (far < 0.6) continue; const k = a.slice(3, 6).map((v) => Math.round(v * 24)).join() + a[9], t = tone.get(k) || { w: 0, c: a.slice(3) }; t.w += Math.hypot(a[0] - b[0], a[2] - b[2]); tone.set(k, t); if (!best || t.w > best.w) best = t; }
      const { p: B, n: D } = rounded(rawOf(ball), ry, FINE), c = best ? best.c : edge[0].slice(3); for (let i = 0; i < B.length; i += 3) { up.p.push(cx + B[i] * rx, y + B[i + 1] * ry, cz + B[i + 2] * rz); up.c.push(c[0], c[1], c[2], D[i], D[i + 1], D[i + 2], c[6]); }
    }
    for (let i = 1; i < low.p.length; i += 3) low.p[i] -= y; return [solid(up), solid(low)];
  }
  // A robe that knees and heels push out from inside: four shapes to blend toward, right and left knee forward, right and left heel back
  function robe(g, legX, legY) {
    let o = { p: g.attributes.position.array, c: lanes(g) }; for (const y of [0.14, 0.28, 0.42, 0.58]) { const n = { p: [], c: [] }; trim(o.p, o.c, y * legY / 0.6, 1, n); trim(o.p, o.c, y * legY / 0.6, -1, n); o = n; }
    const G = solid(o), P = o.p, ss = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, hill = (t) => Math.exp(-t * t), kn = legY * 0.6; G.morphTargetsRelative = true; G.morphAttributes.position = []; G.morphAttributes.normal = [];
    for (const [side, back] of [[1, 0], [-1, 0], [1, 1], [-1, 1]]) {
      const D = new Float32Array(P.length), M = new Float32Array(P.length), px = side * legX * 1.1;
      for (let i = 0; i < P.length; i += 3) {
        const x = P[i], y = P[i + 1], z = P[i + 2], a = hill((x - px) / 0.2), low = ss((legY * 1.05 - y) / 0.2);
        if (back) D[i + 2] = 0.17 * a * ss((legY * 0.75 - y) / (legY * 0.75)) * ss((z + 0.02) / 0.16); else { const f = ss((0.06 - z) / 0.16) * a * low; D[i + 2] = -f * (0.15 * hill((y - kn) / 0.2) + 0.07 * ss((kn - y) / kn)); D[i + 1] = f * 0.035 * hill((y - kn) / 0.25); }
      }
      for (let i = 0; i < P.length; i += 9) {
        const q = (k) => P[i + k] + D[i + k], ux = q(3) - q(0), uy = q(4) - q(1), uz = q(5) - q(2), vx = q(6) - q(0), vy = q(7) - q(1), vz = q(8) - q(2), nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 1e-9) continue;
        const ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2], rx = ay * bz - az * by, ry = az * bx - ax * bz, rz = ax * by - ay * bx, h = Math.hypot(rx, ry, rz) || 1;          // how the face turns, added to the soft normals
        for (let v = i; v < i + 9; v += 3) { M[v] = nx / l - rx / h; M[v + 1] = ny / l - ry / h; M[v + 2] = nz / l - rz / h; }
      }
      G.morphAttributes.position.push(new T3.BufferAttribute(D, 3)); G.morphAttributes.normal.push(new T3.BufferAttribute(M, 3));
    }
    return G;
  }
  // How a two-part limb bends so that its end is d from its start: the turn at the top, then the turn at the joint
  const bend = (a, b, d) => { d = Math.max(Math.abs(a - b) + 0.02, Math.min(a + b - 0.0005, d)); return [Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)))), Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b))))]; };
  // Cloaked assassins: a hidden depth pass first, so the see-through body reads as one shape
  const veil = new T3.MeshBasicMaterial({ colorWrite: false, transparent: true });
  const GHOST = [0.1, 0.5].map((opacity) => ({ flat: phong({ transparent: true, opacity, depthWrite: false }), lit: new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, depthWrite: false }) }));
  const OWN = { flat, lit, veil, ghost: GHOST }, HELD = { flat: phong({}, { hands: true }), lit: lit.clone(), veil: veil.clone(), ghost: [0.1, 0.5].map((opacity, i) => ({ flat: phong({ transparent: true, opacity, depthWrite: false }, { hands: true }), lit: GHOST[i].lit.clone() })) };      // the hands have their own lights, so they get their own copies
  function prepGhost(root, look) {
    root.userData.look = look || OWN; const all = []; root.traverse((o) => { if (o.isMesh && !o.material.uniforms) all.push(o); });      // leave magic effects alone
    root.userData.ghost = all.map((o) => { const t = new T3.Mesh(o.geometry, root.userData.look.veil); t.renderOrder = 4; t.visible = false; o.add(t); return { o, t, glow: o.material === root.userData.look.lit, shadow: o.castShadow }; });
  }
  function setGhost(root, level) {          // -1 solid, 0 enemies' view, 1 teammates' view
    if (!root.userData.ghost || root.userData.level === level) return; root.userData.level = level; const M = root.userData.look;
    for (const { o, t, glow, shadow } of root.userData.ghost) { const on = level >= 0; t.visible = on; o.material = on ? M.ghost[level][glow ? 'lit' : 'flat'] : glow ? M.lit : M.flat; o.renderOrder = on ? 5 : 0; o.castShadow = shadow && !on; }
  }
  const kept = new Map(), once = (key, make) => { let g = kept.get(key); if (!g) kept.set(key, g = make()); return g; };      // shapes that are the same every time
  // An arrow waiting to be picked up: a faint white glow that swells and fades
  const waiting = () => once('waiting', () => ({ body: new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false }), halo: new T3.MeshBasicMaterial({ map: dotTexture(), color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), pool: new T3.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2) }));
  const mesh = (g, m, shadow) => { const o = new T3.Mesh(g, m || flat); o.castShadow = shadow !== false; return o; };

  // Fire for the fallen, in their team's magic color
  const flameTex = [], FIRE = [['rgba(18,84,190,.75)', 'rgba(50,165,255,.9)', 'rgba(165,226,255,1)', 'rgba(240,252,255,1)'], ['rgba(24,150,30,.75)', 'rgba(70,225,50,.9)', 'rgba(190,255,120,1)', 'rgba(255,255,225,1)']];
  function flameTexture(team) {
    if (flameTex[team]) return flameTex[team];
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const x = cv.getContext('2d');
    for (const [w, h, n] of [[30, 122, 0], [22, 96, 1], [13, 66, 2], [6, 36, 3]]) {
      const c = FIRE[team][n];
      x.fillStyle = c; x.shadowColor = c; x.shadowBlur = 7; x.beginPath(); x.moveTo(32, 126 - h); x.bezierCurveTo(32 + w * 0.35, 126 - h * 0.6, 32 + w, 126 - h * 0.45, 32 + w * 0.85, 126 - h * 0.18); x.quadraticCurveTo(32 + w * 0.6, 125, 32, 125); x.quadraticCurveTo(32 - w * 0.6, 125, 32 - w * 0.85, 126 - h * 0.18); x.bezierCurveTo(32 - w, 126 - h * 0.45, 32 - w * 0.1, 126 - h * 0.6, 32, 126 - h); x.fill();
    }
    const t = flameTex[team] = new T3.CanvasTexture(cv); t.colorSpace = T3.SRGBColorSpace; return t;
  }
  // ---- Ragdoll: ten points held together by springs. Shoulders and hips form the torso;
  // head, hat, hands and feet swing from it on straight limbs. Collides with floors, walls, stairs and tunnels.
  const RAG = { sR: 0, sL: 1, hR: 2, hL: 3, head: 4, hat: 5, aR: 6, aL: 7, fR: 8, fL: 9 };
  const RAG_R = [0.26, 0.26, 0.27, 0.27, 0.27, 0.07, 0.1, 0.1, 0.13, 0.13];
  class Ragdoll {
    constructor(av, p, push, blow, world) {
      const A = av.P, wiz = this.wiz = p.role === 'wizard'; this.world = world; this.acc = 0; this.t = 0; this.still = 0; this.landed = false; this.A = A;
      av.root.updateWorldMatrix(true, true);
      const from = (o, x, y, z) => o.localToWorld(new T3.Vector3(x, y, z)), top = wiz ? 1.12 : 0.92, hip = this.hipY = wiz ? 0.55 : A.legY;
      const foot = (hip, knee) => { const a = from(hip, 0, 0, 0); return from(knee, 0, A.knee - A.legY, 0).sub(a).setLength(0.5).add(a); };
      this.q = [from(av.uR, 0, 0, 0), from(av.uL, 0, 0, 0), from(av.torso, 0.24, hip, 0), from(av.torso, -0.24, hip, 0), from(av.head, 0, 0.13, 0), from(av.head, 0, top, 0), from(av.aR, 0, -(A.reach || 0.5), 0), from(av.aL, 0, -(A.reach || 0.5), 0),
        wiz ? from(av.torso, 0.3, 0.12, 0) : foot(av.lR, av.kR), wiz ? from(av.torso, -0.3, 0.12, 0) : foot(av.lL, av.kL)];
      this.bent = [[av.uR, av.eR, av.aR], [av.uL, av.eL, av.aL]].map(([u, e, a]) => ({ u, e, top: a.quaternion.clone().invert().multiply(u.quaternion), low: e.quaternion.clone() })); this.knees = [av.kR.rotation.x, av.kL.rotation.x];      // how they were bent as he died
      const sy = A.armY, sx = A.armX, len = (a, b, c, d) => Math.hypot(a - c, b - d), P = RAG, C = this.c = [], join = (a, b, l, min) => C.push([a, b, l, !!min]);
      join(P.sR, P.sL, sx * 2); join(P.hR, P.hL, 0.48); join(P.sR, P.hR, len(sx, sy, 0.24, hip)); join(P.sL, P.hL, len(sx, sy, 0.24, hip)); join(P.sR, P.hL, len(sx, sy, -0.24, hip)); join(P.sL, P.hR, len(sx, sy, -0.24, hip));
      const hy = A.headY + 0.13, neck = len(sx, sy, 0, hy), spine = len(0.24, hip, 0, hy); join(P.head, P.sR, neck); join(P.head, P.sL, neck); join(P.head, P.hR, spine * 0.86, true); join(P.head, P.hL, spine * 0.86, true);
      join(P.head, P.hat, top - 0.13); for (const q of [P.sR, P.sL]) join(P.hat, q, len(sx, sy, 0, A.headY + top) * 0.88, true);
      join(P.aR, P.sR, A.reach || 0.5); join(P.aL, P.sL, A.reach || 0.5);
      if (wiz) for (const [f, s] of [[P.fR, 1], [P.fL, -1]]) { join(f, P.hR, len(0.3 * s, 0.12, 0.24, hip)); join(f, P.hL, len(0.3 * s, 0.12, -0.24, hip)); join(f, P.sR, len(0.3 * s, 0.12, sx, sy)); join(f, P.sL, len(0.3 * s, 0.12, -sx, sy)); }
      else { join(P.fR, P.hR, 0.52); join(P.fL, P.hL, 0.52); join(P.fR, P.sR, 0.78, true); join(P.fL, P.sL, 0.78, true); }
      // Thrown by the hit: upper body first, so it topples as it flies
      const h = 1 / 60, lift = [1.15, 1.15, 0.8, 0.8, 1.3, 1.4, 1.25, 1.25, 0.35, 0.35], spin = (Math.random() - 0.5) * 2.4;
      this.o = this.q.map((v, i) => { const side = v.x * push.z - v.z * push.x - (p.x * push.z - p.z * push.x); return new T3.Vector3(v.x - (p.vx * 0.6 + push.x * blow * lift[i] + push.z * side * spin) * h, v.y - (Math.max(-3, p.vy) + (1.2 + blow * 0.3) * lift[i]) * h, v.z - (p.vz * 0.6 + push.z * blow * lift[i] - push.x * side * spin) * h); });
    }
    step(h) {
      const { q, o, c, world } = this; let speed = 0;
      for (let i = 0; i < 10; i++) {
        const a = q[i], b = o[i], x = a.x, y = a.y, z = a.z, k = 0.995; a.x += (x - b.x) * k; a.y += (y - b.y) * k - 17 * h * h; a.z += (z - b.z) * k; b.set(x, y, z);
      }
      for (let n = 0; n < 7; n++) {
        for (const [i, j, l, min] of c) { const a = q[i], b = q[j]; _v.subVectors(b, a); const d = _v.length() || 1e-6; if (min && d >= l) continue; _v.multiplyScalar((d - l) / d * 0.5); a.add(_v); b.sub(_v); }
        if (n % 2 === 0) for (let i = 0; i < 10; i++) this.touch(q[i], o[i], RAG_R[i]);
      }
      for (let i = 0; i < 4; i++) speed += q[i].distanceTo(o[i]) / h / 4;
      this.t += h; const mid = (q[2].y + q[3].y) / 2, low = mid - this.floor(q[2]) < 0.6; if ((q[0].y + q[1].y) / 2 - this.floor(q[0]) < 0.6) this.hit = true;
      this.still = low && speed < 1.1 ? this.still + h : 0; if (this.still > 0.12 || this.t > 1.7) this.landed = true;
    }
    floor(v) { return this.world.support(v.x, v.y, v.z); }
    touch(v, old, r) {
      const w = this.world; v.x = Math.max(-w.w + r, Math.min(w.w - r, v.x)); v.z = Math.max(-w.l + r, Math.min(w.l - r, v.z));
      for (const o of w.near(v.x, v.z)) {
        if (v.y >= o.top - 0.05 || v.y + r <= o.bot) continue;
        if (o.shape === 'cyl') { const dx = v.x - o.x, dz = v.z - o.z, d = Math.hypot(dx, dz), m = o.r + r; if (d < m && d > 1e-6) { v.x = o.x + dx / d * m; v.z = o.z + dz / d * m; } }
        else {
          const px = o.hx + r - Math.abs(v.x - o.x), pz = o.hz + r - Math.abs(v.z - o.z); if (px <= 0 || pz <= 0) continue;
          if (o.top - v.y < Math.min(px, pz) && o.top - v.y < 0.35) continue;          // nearly on top: let it rest there
          if (px < pz) v.x = o.x + Math.sign(v.x - o.x || 1) * (o.hx + r); else v.z = o.z + Math.sign(v.z - o.z || 1) * (o.hz + r);
        }
      }
      const f = w.support(v.x, v.y, v.z) + r;
      if (v.y < f) { v.y = f; old.x += (v.x - old.x) * 0.22; old.z += (v.z - old.z) * 0.22; old.y = Math.max(old.y, v.y - 0.02) + (v.y - old.y) * 0.0; }
      if (w.dug(v.x, v.z) % 2 === 1 && v.y < -1 && v.y > DEEP.roof - r) v.y = DEEP.roof - r;
    }
    update(dt) { this.acc = Math.min(0.1, this.acc + dt); while (this.acc >= 1 / 60) { this.acc -= 1 / 60; this.step(1 / 60); } }
    // Hang the model's parts on the points
    pose(av) {
      const q = this.q, A = this.A, S = q[0].clone().add(q[1]).multiplyScalar(0.5), H = q[2].clone().add(q[3]).multiplyScalar(0.5), up = S.clone().sub(H).normalize(), rt = q[0].clone().sub(q[1]), M = new T3.Matrix4();
      rt.addScaledVector(up, -rt.dot(up)).normalize(); const bk = new T3.Vector3().crossVectors(rt, up), Q = new T3.Quaternion().setFromRotationMatrix(M.makeBasis(rt, up, bk)), inv = Q.clone().invert();
      av.root.position.set(0, 0, 0); av.root.rotation.set(0, 0, 0); av.body.position.set(0, 0, 0); av.body.rotation.set(0, 0, 0);
      av.torso.quaternion.copy(Q); av.torso.position.copy(H).addScaledVector(up, -this.hipY);
      const hu = q[5].clone().sub(q[4]).normalize(), hr = rt.clone().addScaledVector(hu, -rt.dot(hu)); if (hr.lengthSq() < 0.01) hr.copy(bk).addScaledVector(hu, -bk.dot(hu)); hr.normalize();
      av.head.quaternion.setFromRotationMatrix(M.makeBasis(hr, hu, new T3.Vector3().crossVectors(hr, hu))); av.head.position.copy(q[4]).addScaledVector(hu, -0.13);
      const limb = (o, at, to) => { o.position.copy(at); o.quaternion.copy(Q).multiply(_qa.setFromUnitVectors(DOWN, _v.copy(to).sub(at).normalize().applyQuaternion(inv))); };
      limb(av.uR, q[0], q[6]); limb(av.uL, q[1], q[7]); const k = 1 - smooth(this.t / 0.14); for (const b of this.bent) { b.u.quaternion.multiply(_qa.identity().slerp(b.top, k)); b.e.quaternion.identity().slerp(b.low, k); }      // arms and legs straighten at once, and stay straight
      for (const [o, s, f] of [[av.lR, 1, 8], [av.lL, -1, 9]]) limb(o, _u.set(s * A.legX, A.legY, 0).applyQuaternion(Q).add(av.torso.position).clone(), q[f]);
      [av.lR, av.lL].forEach((o, i) => { const a = this.knees[i] * k; o.quaternion.multiply(_qa.setFromAxisAngle(SIDE, -a / 2)); (i ? av.kL : av.kR).rotation.x = a; }); if (av.robes) av.robes.fill(0);
      this.centre = S.add(H).multiplyScalar(0.5);
    }
  }
  const BLOW = { missile: 6, arrow: 4.2, warrior: 5.2, assassin: 3.6, wizard: 4.8, hunter: 4 };

  const GONE = 3;                             // seconds from death until nothing is left

  const LIMP = new T3.Quaternion().setFromUnitVectors(new T3.Vector3(0, 0, 1), new T3.Vector3(0.58, 0.68, 0.45).normalize());      // a shield knocked aside: its back faces up and to the right
  // A quick gleam in the team's magic color that runs from the bottom of a shield or sword to its top
  class Shine {
    constructor(geo, parent, team) {
      geo.computeBoundingBox(); const b = geo.boundingBox; this.t = 1;
      this.o = new T3.Mesh(geo, new T3.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, uniforms: { h: { value: 0 }, w: { value: (b.max.y - b.min.y) * 0.13 }, k: { value: 0 }, c: { value: new T3.Color(MAGIC[team]) } },
        vertexShader: 'varying float y; void main(){ y=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'varying float y; uniform float h, w, k; uniform vec3 c; void main(){ float d=(y-h)/w, a=exp(-d*d); gl_FragColor=vec4(mix(c,vec3(1.),.55+.4*a*a*a*a),min(1.,a*1.25)*k); if(gl_FragColor.a<.01)discard;\n#include <colorspace_fragment>\n}' }));
      this.o.visible = false; this.o.renderOrder = 9; this.lo = b.min.y; this.hi = b.max.y; parent.add(this.o);
    }
    // left: seconds until it is ready. The gleam leaves the top at that very moment
    update(left) { const t = 1 - left / 0.32, on = left > 0 && t > 0, u = this.o.material.uniforms, d = (this.hi - this.lo) * 0.25; this.o.visible = on; if (on) { u.h.value = this.lo - d + (this.hi - this.lo + d * 2) * t; u.k.value = 0.95; } }
  }
  // Gleams for a warrior's shield and sword, just before each is ready again
  class Gleams {
    constructor(shield, onShield, onSword, team) { this.a = new Shine(shield, onShield, team); this.b = new Shine(hotSkin.warrior = hotSkin.warrior || HOT.warrior.skin().geo(), onSword, team);      // along the blade only
      this.x = new Countdown(); this.y = new Countdown(); this.z = new Countdown(); this.t = 1;
      this.o = new T3.Mesh(shield, new T3.MeshBasicMaterial({ color: MAGIC[team], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })); this.o.visible = false; this.o.renderOrder = 8; onShield.add(this.o); }
    // The whole shield lights up for an instant as it throws a shot back
    flash() { this.t = 0; }
    // shove: 1 at a shove, 0 when the next is ready
    update(p, dt, shove) { this.t = Math.min(1, this.t + dt / 0.28); this.o.visible = this.t < 1; this.o.material.opacity = 0.85 * (1 - this.t) ** 1.5;
      const down = this.x.tick(knocked(p) ? p.shieldCd : 0, dt), bash = this.z.tick(p.alive && !p.broken ? shove * RULES.pushRecharge : 0, dt); this.a.update(down || bash); this.b.update(this.y.tick(p.alive ? p.cd : 0, dt)); }
  }
  // A shove: out in a flash, then a steady way back that ends when the next one is ready. left: 1 at the shove, 0 when ready
  const shoving = (left) => { const e = 1 - left; return left <= 0 ? 0 : e < 0.08 ? smooth(e / 0.08) : (1 - e) / 0.92; };
  // A stab with an arrow: as quick as a shove, back sooner, and the arrow is on the string again after half the wait
  const jabbing = (left) => { const e = 1 - left; return left <= 0 ? 0 : e < 0.1 ? smooth(e / 0.1) : 1 - smooth((e - 0.1) / 0.36); }, inHand = (p, left) => p.role === 'hunter' && p.jab && left > 0.5;
  const shoveLeft = (now, p, dt, cd) => (now <= 0 || !p.alive || (p.role === 'hunter' && p.hold > 0) ? 0 : cd > 0 ? cd / RULES.pushRecharge : Math.max(0, now - dt / RULES.pushRecharge));
  // Health coming back: motes in the color of the health bar rise from the ground around someone, and go where they go
  class Rise {
    constructor(scene) {
      this.n = 220; this.l = Array.from({ length: this.n }, () => ({ t: 1, life: 1 })); this.i = 0; const g = this.g = new T3.BufferGeometry(); this.p = new Float32Array(this.n * 3).fill(-99); this.c = new Float32Array(this.n * 4);
      g.setAttribute('position', new T3.BufferAttribute(this.p, 3)); g.setAttribute('color', new T3.BufferAttribute(this.c, 4));
      const o = new T3.Points(g, new T3.PointsMaterial({ size: 0.24, map: moteTexture(), vertexColors: true, transparent: true, depthWrite: false })); o.frustumCulled = false; o.renderOrder = 6; scene.add(o); this.col = new T3.Color();
    }
    go(p, color, mine) {
      this.col.set(color); const { r, g, b } = this.col;
      for (let k = 0; k < 36; k++) { const q = this.l[this.i = (this.i + 1) % this.n], a = mine ? p.yaw + Math.PI + (Math.random() - 0.5) * 2.4 : Math.random() * 6.283; Object.assign(q, { who: p, a, r: mine ? 0.95 + Math.random() * 0.7 : 0.28 + Math.random() * 0.42, y: -0.05 + Math.random() * 0.12, v: 1.7 + Math.random() * 1.3, t: -Math.random() * 0.45, life: 0.75 + Math.random() * 0.35, w: Math.random() * 6, s: (Math.random() - 0.5) * 1.6, c: [r, g, b] }); }
    }
    update(dt, alpha) {
      let any = false; for (let i = 0; i < this.n; i++) {
        const q = this.l[i]; if (!q.who || q.t >= q.life) { if (q.who) { q.who = null; this.p[i * 3 + 1] = -99; any = true; } continue; } any = true; q.t += dt; const p = q.who, t = Math.max(0, q.t), k = t / q.life, a = q.a + q.s * t;
        this.p[i * 3] = p.px + (p.x - p.px) * alpha + Math.sin(a) * q.r; this.p[i * 3 + 1] = p.py + (p.y - p.py) * alpha + q.y + q.v * t; this.p[i * 3 + 2] = p.pz + (p.z - p.pz) * alpha + Math.cos(a) * q.r;
        this.c.set([q.c[0], q.c[1], q.c[2], q.t < 0 || !p.alive ? 0 : Math.min(1, t * 9) * (1 - k * k)], i * 4);
      }
      if (any) this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true;
    }
  }
  let moteTex = null; const moteTexture = () => moteTex || (moteTex = softDisc(64, [[0, 1], [0.42, 1], [0.55, 0.627], [1, 0]], 2, 31));
  const HEALTH = TEAM.map((t) => t.blood), BONUS = '#ffffff';      // as on the health bar
  // The warrior's sword strikes fast, then takes the rest of its recovery to come back up. from: where in the swing the strike ends; speed: up to there
  const swordPace = (s, dt, from, speed) => Math.min(1, s < from ? s + dt * speed : s + dt * (1 - from) / (root.G.ROLES.warrior.cd - from / speed));
  // A wizard's wave: a crescent of light that sweeps round from left to right
  class Wave {
    constructor(scene) {
      const n = 48, pos = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const a = -1.5 + 3 * i / n, w = Math.pow(Math.max(0, Math.cos(a / 1.5 * Math.PI / 2)), 0.55); for (let j = 0; j <= 6; j++) { const v = j / 6, r = 3.2 - 1.75 * w * Math.pow(1 - v, 1.5); pos.push(Math.sin(a) * r, 0.7 + (0.22 * v + 0.62 * v * v * v) * (0.25 + 0.75 * w) - Math.sin(a) * 0.24, -Math.cos(a) * r); uv.push(i / n, v); } }      // a bowl-shaped blade with a raised rim, tilted down to the right
      for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { const a = i * 7 + j; ix.push(a, a + 7, a + 1, a + 1, a + 7, a + 8); }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
      this.o = new T3.Mesh(g, new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, uniforms: { t: { value: 1 }, c: { value: new T3.Color() } }, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 q; uniform float t; uniform vec3 c; void main(){ float h=t*2.5, a=smoothstep(h-1.25,h-.1,q.x)*(1.-smoothstep(h,h+.04,q.x)), rim=smoothstep(.86,.98,q.y), lead=smoothstep(h-.13,h,q.x), f=smoothstep(0.,.75,q.y), s=.8+.2*sin(q.y*21.-q.x*34.+t*20.); a*=1.-smoothstep(.5,1.,t);
          gl_FragColor=vec4(mix(c,vec3(1.),clamp(rim*.75+.55*lead*q.y+.12*s,0.,1.)),a*min(1.,(.2+.8*f)*s+rim*.5+lead*.25));\n#include <colorspace_fragment>\n}` }));
      this.o.visible = false; this.o.renderOrder = 8; this.o.frustumCulled = false; scene.add(this.o); this.t = 1; this.p = null;
    }
    go(p) { this.p = p; this.t = 0; this.o.material.uniforms.c.value.set(MAGIC[p.kind]); }
    update(dt, alpha, yaw) {
      if (this.t >= 1) { this.o.visible = false; return; } const p = this.p; this.t = Math.min(1, this.t + dt / 0.5); this.o.visible = true; this.o.material.uniforms.t.value = this.t;
      this.o.position.set(p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha, p.pz + (p.z - p.pz) * alpha); this.o.rotation.y = yaw;
    }
  }
  // An assassin's right hand without its dagger. loss: 1 as it goes, 0 a second later; shaky if it was thrown away on a miss; rshove: the hand's own shoves
  const emptyHand = (o, p, dt) => {
    if (p.role !== 'assassin' || !p.alive) { o.had = true; o.loss = o.rshove = 0; o.shaky = false; return; }
    if (p.broken && o.had) o.loss = 1; else o.loss = Math.max(0, (o.loss || 0) - dt / RULES.pushRecharge); if (!p.broken) { o.loss = o.rshove = 0; o.shaky = false; } o.had = !p.broken; o.rshove = shoveLeft(o.rshove || 0, p, dt, p.rightCd); if (o.rshove > 0) o.loss = 0;
  };
  // What elves and dwarfs leave behind, and the stone that dwarfs turn into
  const petals = () => once('petals', () => [[0.055, 0.105], [0.05, 0.062]].map(([w, h]) => new Kit().add(leafShape, '#ffffff', 0, 0, 0, 0, 0, 0, w, h, 0.04).geo()));
  const LEAFY = ['#6bb84a', '#4f9a3c', '#a5da7c', '#8fcf5e', '#c9e88a', '#c9742c', '#d9a53a', '#a85a24'].map((c) => new T3.Color(c)), ROSY = ['#ff9ad6', '#ffc9e8', '#ff7fcb'].map((c) => new T3.Color(c)), FLURRY = [122, 38], WITHER = 0.6;      // leaves and petals in one flurry
  const flurryMesh = (i, n) => { const o = new T3.InstancedMesh(petals()[i], flat, n); o.frustumCulled = false; for (let k = 0; k < n; k++) o.setColorAt(k, LEAFY[0]); return o; };
  const rubble = () => once('rubble', () => ['#9a938a', '#7f7870', '#b0a99e', '#8d867c', '#6f6962'].map((c, i) => { const r = rng(40 + i), g = new T3.IcosahedronGeometry(1, 0), P = g.attributes.position, seen = new Map(); for (let n = 0; n < P.count; n++) { const k = [P.getX(n), P.getY(n), P.getZ(n)].map((v) => v.toFixed(2)).join(); if (!seen.has(k)) seen.set(k, 0.72 + r() * 0.5); const q = seen.get(k); P.setXYZ(n, P.getX(n) * q, P.getY(n) * q, P.getZ(n) * q); } return new Kit(0.1).add(g, c, 0, 0, 0, 0, 0, 0, 0.12, 0.09, 0.11).geo(); }));
  const stoneMat = () => { const k = { value: 0 }, m = phong({}, { key: 'petrified' }, (q) => { q.uniforms.stone = k; q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform float stone;').replace('#include <color_fragment>', '#include <color_fragment>\n{ float g=dot(diffuseColor.rgb,vec3(.35,.45,.2)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.57,.52)*(.42+.62*sqrt(g)),stone); }'); }); return { m, k }; };
  // A body that fades from sight, and may lose its color on the way. tint: what it turns into, k: how far that has gone
  const fadeMat = () => { const k = { value: 0 }, tint = { value: new T3.Color('#8c8a88') }, m = phong({ transparent: true }, { key: 'fading' }, (q) => { q.uniforms.ebb = k; q.uniforms.ebbTint = tint; q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform float ebb;uniform vec3 ebbTint;').replace('#include <color_fragment>', '#include <color_fragment>\n{ float g=dot(diffuseColor.rgb,vec3(.33,.45,.22)); diffuseColor.rgb=mix(diffuseColor.rgb,ebbTint*(.3+1.15*sqrt(g)),ebb); }'); }); m.ebb = k; m.ebbTint = tint; return m; };
  // A body turning into pure magic: k lights it up in one color, then g eats it away grain by grain
  const soulMat = () => {
    const u = { k: { value: 0 }, g: { value: 0 }, tint: { value: new T3.Color() } }, m = phong({ side: T3.DoubleSide }, { key: 'unbound' }, (q) => {
      Object.assign(q.uniforms, { uK: u.k, uG: u.g, uTint: u.tint }); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=position;');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uK, uG; uniform vec3 uTint;')
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 gr=floor(vAt*42.); float gn=fract(sin(dot(gr,vec3(12.9898,78.233,37.719)))*43758.5453); if(gn<uG) discard; float hot=uG>0.?1.-smoothstep(uG,uG+.22,gn):0.;')
        .replace('#include <opaque_fragment>', 'float lum=dot(diffuseColor.rgb,vec3(.3,.5,.2)); outgoingLight=mix(outgoingLight,mix(uTint*(.6+.9*sqrt(lum)),vec3(1.),.05*uK+.65*hot),uK);\n#include <opaque_fragment>');
    }); return { m, u };
  };
  class Avatar {
    constructor(scene) {
      this.scene = scene; this.bones = []; this.gear = []; this.sparks = null; this.fire = null; this.fadeMats = null; this.drop = 0;
      this.root = new T3.Group(); this.body = new T3.Group(); this.root.add(this.body); scene.add(this.root);
      this.key = ''; this.walk = 0; this.swing = 1; this.sweep = 1; this.shove = 0; this.wide = false; this.dead = 0; this.flash = 0;
    }
    build(team, role) {
      if (this.key === team + role) return;
      this.key = team + role; this.role = role; this.body.clear(); this.faded = false; this.body.visible = true;
      const P = this.P = bodyParts(team, role), pivot = (x, y, g) => { const o = new T3.Group(); o.position.set(x, y, 0); if (g) o.add(mesh(g)); this.body.add(o); return o; };
      this.torso = pivot(0, 0, P.torso); this.head = pivot(0, P.headY, P.head);
      this.beard = null; if (P.beard) { this.beard = mesh(P.beard); this.beard.position.y = 1.33 - P.headY; this.head.add(this.beard); }
      if (P.glow) this.head.add(mesh(P.glow, lit, false));
      this.plain = false; this.parts = [];
      this.quiver = null; if (P.quiver) { const g = new T3.BufferGeometry(); for (const k in P.quiver.attributes) g.setAttribute(k, P.quiver.attributes[k]); g.boundingSphere = (P.quiver.computeBoundingSphere(), P.quiver.boundingSphere); g.userData.one = P.quiver.userData.one; this.quiver = mesh(g); this.torso.add(this.quiver); }      // shares its shape with every other quiver, but shows its own number of arrows
      const below = (o, y, g) => { const q = new T3.Group(); q.position.y = -y; if (g) q.add(mesh(g)); o.add(q); return q; }, legs = role !== 'wizard';
      this.aR = pivot(P.armX, P.armY); this.aL = pivot(-P.armX, P.armY);      // from shoulder to hand in a straight line: whatever is held hangs here, and the arm bends to reach it
      this.uR = pivot(P.armX, P.armY, P.armU); this.uL = pivot(-P.armX, P.armY, P.armU); const hR = role === 'hunter' ? 'armE' : P.grip ? 'armN' : 'armF', hL = role === 'wizard' || role === 'assassin' ? 'armE' : 'armF'; this.eR = below(this.uR, P.elbow, P[hR]); this.eL = below(this.uL, P.elbow, P[hL]); this.eL.children[0].scale.x = -1;      // the left hand mirrors the right
      this.lR = pivot(P.legX, P.legY, legs && P.legU); this.lL = pivot(-P.legX, P.legY, legs && P.legU); this.kR = below(this.lR, P.knee, legs && P.legF); this.kL = below(this.lL, P.knee, legs && P.legF);
      this.dR = this.dL = 0.85; this.turnR = this.turnL = 0; this.low = this.sag = 0; this.sink = this.crouch = this.airy = this.wetness = this.hips = 0; this.fallen = 0; this.hit = -1; this.robes = legs ? null : this.torso.children[0].morphTargetInfluences;
      for (const [o, k] of [[this.torso, 'torso'], [this.head, 'head'], [this.uR, 'armU'], [this.uL, 'armU'], [this.eR, hR], [this.eL, hL], [this.lR, 'legU'], [this.lL, 'legU'], [this.kR, 'legF'], [this.kL, 'legF']]) { const m = o.children[0]; if (m && m.geometry === P[k]) this.parts.push([m, k]); }
      this.hand = new T3.Group(); this.hand.position.y = -(P.reach || 0.5);
      this.blade = mesh(P.weapon); if (role === 'assassin') this.blade.rotation.z = Math.PI; this.hand.add(this.blade);      // the dagger is held point down, edge outward
      (role === 'hunter' ? this.aL : this.aR).add(this.hand);
      this.grip = null; if (P.grip) { this.grip = { on: mesh(P.grip.on), off: mesh(P.grip.off) }; for (const o of [this.grip.on, this.grip.off]) { o.scale.setScalar(P.grip.s); this.eR.add(o); } this.grip.off.visible = false; }
      this.orb = null; this.shield = null;
      if (P.orb) this.orb = new Gem(P.orb, team, this.hand);
      this.heat = role === 'warrior' || role === 'assassin' ? new Heat(this.blade, role, team) : null; this.aL.position.z = 0;
      if (P.shield) { this.shield = new T3.Group(); this.shield.position.set(0, -0.42, -0.12); this.shield.add(mesh(P.shield)); this.aL.add(this.shield); }
      this.gleam = P.shield ? new Gleams(P.shield, this.shield, this.blade, team) : null;
      this.bow = role === 'hunter' ? new BowRig(this.hand, team, true) : null; if (this.bow) this.heat = new Heat(this.bow.arrow, role, team); this.aim = 0; this.body.rotation.y = 0;
      this.dart = role === 'hunter' ? mesh(nockGeo[team]) : null; if (this.dart) { this.dart.visible = false; this.dart.rotation.x = -Math.PI / 2; this.dart.position.set(0, 0.24 - (P.reach || 0.5), 0.05); this.aR.add(this.dart); }      // the arrow he stabs with
      this.body.userData = {}; if (role === 'assassin') prepGhost(this.body);
      this.form = null;                       // the item being rebuilt by a wizard
      if (role === 'assassin' || role === 'warrior') { this.form = new T3.Mesh(bits(role === 'assassin' ? P.weapon : P.shield), formMat(team)); (role === 'assassin' ? this.aR : this.aL).add(this.form); }
      this.quiverForm = P.quiver ? new T3.Mesh(bits(P.spare), formMat(team)) : null; if (this.quiverForm) this.torso.add(this.quiverForm);
      if (this.topUp) { this.torso.remove(this.topUp.skin, this.topUp.haze); this.topUp = null; } if (P.quiver) this.topUp = new Heat(this.torso, 'quiver' + team, team);
      if (this.ward) this.root.remove(this.ward); this.ward = null;      // or a shield from an earlier life would stay
      if (role === 'wizard') { this.ward = new T3.Mesh(wardGeo, wardMat(team)); this.ward.position.y = 1.05; this.ward.visible = false; this.root.add(this.ward); }
    }
    // Far-off characters wear plain clothes, which draw much faster
    distance(d) {
      const far = [9, 15, 24][SHADE.fine.value], plain = d > (this.plain ? far * 0.88 : far); if (plain === this.plain) return; this.plain = plain;
      for (const [m, k] of this.parts) { const g = plain ? this.P.far[k] : this.P[k]; m.geometry = g; for (const c of m.children) if (c.material === veil) c.geometry = g; }
    }
    // A blow turns the whole body red for a moment
    redden(f) {
      if (f > 0 && !this.red) { this.redMat = this.redMat || phong({}); this.red = []; this.body.traverse((o) => { if (o.isMesh && o.material === flat) { this.red.push(o); o.material = this.redMat; } }); }
      if (f <= 0) { if (this.red) { for (const o of this.red) if (o.material === this.redMat) o.material = flat; this.red = null; } return; }
      const k = Math.min(1, f * 1.5); this.redMat.color.setRGB(1, 1 - 0.85 * k, 1 - 0.85 * k); this.redMat.emissive.setRGB(0.5 * k, 0.005 * k, 0.005 * k);
    }
    // Swap the shared materials for a private see-through pair, and back
    fade(on) {
      if (on === this.faded) return; this.faded = on;
      if (on && !this.fadeMats) this.fadeMats = { flat: fadeMat(), lit: new T3.MeshBasicMaterial({ vertexColors: true, transparent: true }) };
      this.body.traverse((o) => { if (!o.isMesh || o.material.uniforms || o.material === veil) return; if (on) { if (o.material === flat || o.material === lit) { o.userData.was = o.material; o.material = o.material === flat ? this.fadeMats.flat : this.fadeMats.lit; o.castShadow = false; } } else if (o.userData.was) { o.castShadow = o.userData.was === flat; o.material = o.userData.was; o.userData.was = null; } });
    }
    // A skeleton comes apart where it stood, in the pose it was in
    shatter(p, world, push) {
      const C = this.P.chips, M = this.fadeMats, floor = world.support(p.x, p.y, p.z), bit = (geo, mat, from, at) => {
        const o = new T3.Mesh(geo, mat); from.updateWorldMatrix(true, false); o.matrix.copy(from.matrixWorld); if (at) o.matrix.multiply(_m.makeTranslation(at.x, at.y, at.z)); o.matrix.decompose(o.position, o.quaternion, o.scale); this.scene.add(o);
        const dx = o.position.x - p.x, dz = o.position.z - p.z, k = 1.2 + Math.random() * 2.2;
        const q = { o, v: V(dx * 5 + push.x * k + (Math.random() - 0.5) * 2.4, 1.4 + Math.random() * 3.2, dz * 5 + push.z * k + (Math.random() - 0.5) * 2.4), s: V(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7), floor, r: 0.05 };
        this.bones.push(q); return q;
      };
      for (const c of C.torso) bit(c.geo, M.flat, this.torso, c.at);
      for (const [a, b] of [[this.uR, this.eR], [this.uL, this.eL]]) for (const c of C.arm) bit(c.geo, M.flat, c.low ? b : a, c.at);
      if (this.role !== 'wizard') for (const [a, b] of [[this.lR, this.kR], [this.lL, this.kL]]) for (const c of C.leg) bit(c.geo, M.flat, c.low ? b : a, c.at);
      const skull = bit(this.P.head, M.flat, this.head); skull.r = 0.12; if (this.P.glow) { this.eyes = this.eyes || new T3.MeshBasicMaterial({ vertexColors: true, transparent: true }); skull.o.add(new T3.Mesh(this.P.glow, this.eyes)); }
      if (this.hand.visible) { const w = bit(this.P.weapon, M.flat, this.blade); if (this.orb) { this.relic = new Gem(this.P.orb, p.kind, w.o); this.relic.glow = this.orb.glow; } }
      if (this.shield && this.shield.visible) bit(this.P.shield, M.flat, this.shield);
      this.body.visible = false;
    }
    clearDeath() { this.spent = 0; this.puffed = false; if (this.flurry) this.flurry.visible = false; if (this.fadeMats) this.fadeMats.flat.ebb.value = 0; if (this.stony) { for (const [o, m] of this.stony) o.material = m; this.stony = null; if (this.orb) this.orb.g.visible = true; } this.body.position.set(0, 0, 0); this.body.rotation.set(0, 0, 0); this.root.visible = true; for (const q of this.bones) this.scene.remove(q.o); this.bones = []; this.relic = null; for (const g of this.gear) this.scene.remove(g.o); this.gear = []; if (this.orb) this.orb.dim(1); if (this.fire) this.fire.visible = false; if (this.halo) this.halo.visible = false; if (this.magic) this.body.traverse((o) => { if (o.material === this.magic.m) o.material = this.fadeMats.flat; }); this.fade(false); this.body.visible = true; this.drop = 0; if (this.rag) { this.rag = null; this.key = ''; } }
    // Skeletons lie in pieces, then sink into the ground and fade
    dying(p, dt, time, world, push) {
      const t = this.dead, gone = Math.max(0, Math.min(1, (t - 1.2) / (GONE - 1.25))), a = 1 - gone * gone;
      if (!this.faded) { this.fade(true); this.fadeMats.flat.opacity = this.fadeMats.lit.opacity = 1; this.shatter(p, world, push); this.rest = world.support(p.x, p.y, p.z) - p.y; this.fallV = 0; }
      this.fadeMats.flat.opacity = this.fadeMats.lit.opacity = a;
      if (this.eyes) { const e = Math.max(0, 1 - Math.max(0, t - 0.15) / 1.05); this.eyes.opacity = e * e * (3 - 2 * e); }      // the light leaves their eyes before the bones go
      if (this.relic) { this.relic.update(0, dt, time); this.relic.dim(a); }
      if (this.drop > this.rest) { this.fallV += 20 * dt; this.drop = Math.max(this.rest, this.drop - this.fallV * dt); }       // killed in mid-air: come down first
      this.root.position.y += this.drop;
      for (const q of this.bones) {
        if (t < 1.35) {
          q.v.y -= 13 * dt; q.o.position.addScaledVector(q.v, dt); q.o.rotation.x += q.s.x * dt; q.o.rotation.y += q.s.y * dt; q.o.rotation.z += q.s.z * dt;
          if (q.o.position.y < q.floor + q.r) { q.o.position.y = q.floor + q.r; q.v.set(q.v.x * 0.5, Math.abs(q.v.y) > 1.2 ? -q.v.y * 0.35 : 0, q.v.z * 0.5); q.s.multiplyScalar(0.45); }
        } else q.o.position.y -= dt * 0.3;
      }
    }
    // Weapon and shield fly out of a dying gnome's hands. Each is a stick of two points that falls, slides and settles.
    letGo(p, push) {
      const h = 1 / 60, r = Math.random, drop = (from, y0, y1, axis, fill) => {
        from.updateWorldMatrix(true, false); const o = new T3.Group(); from.matrixWorld.decompose(o.position, o.quaternion, o.scale); this.scene.add(o); fill(o);
        const a = from.localToWorld(axis.clone().multiplyScalar(y0)), b = from.localToWorld(axis.clone().multiplyScalar(y1)), kick = V(push.x * 2.4 + p.vx * 0.5 + (r() - 0.5) * 2, 2.4 + r() * 1.4, push.z * 2.4 + p.vz * 0.5 + (r() - 0.5) * 2), twist = V(r() - 0.5, (r() - 0.5) * 0.6, r() - 0.5).multiplyScalar(3.6);
        const dir = b.clone().sub(a).normalize(); this.gear.push({ o, a, b, oa: a.clone().addScaledVector(kick, -h).addScaledVector(twist, h), ob: b.clone().addScaledVector(kick, -h).addScaledVector(twist, -h), len: a.distanceTo(b), dir, q: o.quaternion.clone(), at: o.position.clone().sub(a).applyQuaternion(o.quaternion.clone().invert()), acc: 0 });
      };
      const M = this.fadeMats.flat, copy = (g) => { const m = new T3.Mesh(g, M); m.castShadow = true; return m; };
      if (this.hand.visible) {
        const [y0, y1] = { wizard: [-0.86, 1.15], warrior: [-0.2, 1.5], hunter: [-0.66, 0.66], assassin: [-0.15, 0.58] }[p.role];
        drop(this.blade, y0, y1, V(0, 1, 0), (o) => { o.add(copy(this.P.weapon)); if (this.orb) { this.relic = new Gem(this.P.orb, p.kind, o); this.relic.glow = this.orb.glow; } if (this.bow) { const b = new BowRig(o, p.kind, false); b.set(0, false, 0, 0); for (const m of b.parts) m.material = M; } }); this.hand.visible = false;
      }
      if (this.shield && this.shield.visible) { drop(this.shield, -0.44, 0.44, V(0, 1, 0), (o) => o.add(copy(this.P.shield))); this.shield.visible = false; }
    }
    tumbleGear(dt) {
      for (const g of this.gear) {
        for (g.acc = Math.min(0.1, g.acc + dt); g.acc >= 1 / 60; g.acc -= 1 / 60) {
          for (const [v, old] of [[g.a, g.oa], [g.b, g.ob]]) { const x = v.x, y = v.y, z = v.z; v.x += (x - old.x) * 0.992; v.y += (y - old.y) * 0.992 - 16 / 3600; v.z += (z - old.z) * 0.992; old.set(x, y, z); }
          for (let n = 0; n < 3; n++) { _v.subVectors(g.b, g.a); const d = _v.length() || 1e-6; _v.multiplyScalar((d - g.len) / d / 2); g.a.add(_v); g.b.sub(_v); this.rag.touch(g.a, g.oa, 0.05); this.rag.touch(g.b, g.ob, 0.05); }
        }
        _v.subVectors(g.b, g.a).normalize(); g.o.quaternion.setFromUnitVectors(g.dir, _v).multiply(g.q); g.o.position.copy(g.at).applyQuaternion(g.o.quaternion).add(g.a);
      }
    }
    // Elves are flung like gnomes. Where they come to rest they wither to brown, then burst into leaves and petals that drift down and shrink away. t: time since they came to rest
    scatter(t, dt, time, world, push) {
      const r = Math.random;
      if (!this.flurry) { this.flurry = new T3.Group(); this.flurry.add(...FLURRY.map((n, i) => flurryMesh(i, n))); this.scene.add(this.flurry); }
      if (!this.spent) {
        this.spent = true; this.flurry.visible = true; this.leaves = FLURRY.map((n, i) => Array.from({ length: n }, (_, k) => { const from = WITHER + 0.09 * r(); this.flurry.children[i].setColorAt(k, (i ? ROSY : LEAFY)[Math.floor(r() * (i ? ROSY : LEAFY).length)]); return { from, out: false, end: from + 1.3 + r() * 1.1, size: 0.75 + r() * 0.75, u: r() * 9, at: V(0, 0, 0), v: V(0, 0, 0), turn: new T3.Euler(r() * 6, r() * 6, r() * 6), s: V(r() * 9 - 4.5, r() * 9 - 4.5, r() * 9 - 4.5), floor: 0 }; })); for (const o of this.flurry.children) o.instanceColor.needsUpdate = true;
      }
      const Q = this.rag.q, B = [[4, 5], [0, 1], [0, 2], [1, 3], [2, 3], [0, 3], [1, 2], [0, 6], [1, 7], [2, 8], [3, 9], [4, 0], [4, 1]], drag = Math.pow(0.1, dt), calm = Math.pow(0.6, dt); let live = false;
      this.leaves.forEach((list, n) => {
        const o = this.flurry.children[n]; list.forEach((q, i) => {
          if (t < q.from) { live = true; _m.makeScale(0, 0, 0); o.setMatrixAt(i, _m); return; } const P = q.at;
          if (!q.out) { q.out = true; const [a, b] = B[i % B.length], w = r() * TAU, k = 0.7 + r() * 2.5; P.copy(Q[a]).lerp(Q[b], r()); P.x += (r() - 0.5) * 0.3; P.y += r() * 0.2; P.z += (r() - 0.5) * 0.3; q.v.set(Math.cos(w) * k + push.x * r() * 0.5, 1 + r() * 3.4, Math.sin(w) * k + push.z * r() * 0.5); q.floor = world.support(P.x, P.y + 0.3, P.z); if (this.sparks && i % 3 === 0) this.sparks.burst(P.x, P.y + 0.1, P.z, n ? '#ffb8e0' : '#e8c27a', 2, 1.2, 0.7, 1.4); }
          q.v.x *= drag; q.v.z *= drag; q.v.y += (-0.75 - q.v.y) * Math.min(1, dt * 2.6);
          if (P.y > q.floor + 0.03) { P.addScaledVector(q.v, dt); P.x += Math.sin(time * 3.1 + q.u) * 0.5 * dt; P.z += Math.cos(time * 2.7 + q.u * 2) * 0.5 * dt; q.turn.x += q.s.x * dt; q.turn.y += q.s.y * dt; q.turn.z += q.s.z * dt; q.s.multiplyScalar(calm); }
          if (P.y <= q.floor + 0.03) { P.y = q.floor + 0.03; q.turn.x = -Math.PI / 2; q.turn.y = 0; }
          const size = Math.max(0, Math.min(1, (q.end - t) / 0.5, (t - q.from) * 9 + 0.2)) * q.size; if (size) live = true; o.setMatrixAt(i, _m.compose(P, _qa.setFromEuler(q.turn), _v.setScalar(size)));
        }); o.instanceMatrix.needsUpdate = true;
      }); this.flurry.visible = live;
    }
    // Dwarfs harden as they tip over, stiff as statues, and crumble into rubble where they hit the ground
    petrify(p, dt, world, push) {
      const t = this.dead; if (t >= GONE) { this.root.visible = false; for (const q of this.bones) this.scene.remove(q.o); this.bones = []; return; }
      if (!this.spent) {
        this.spent = 1; this.stone = this.stone || stoneMat(); this.rest = world.support(p.x, p.y, p.z) - p.y; this.fallV = 0; this.drop = 0; this.stony = []; this.redden(0); this.tip = 0; this.tipV = 0.9;
        const l = Math.hypot(push.x, push.z), f = root.G.forward(p.yaw), x = l ? push.x / l : -f.x, z = l ? push.z / l : -f.z, c = Math.cos(p.yaw), n = Math.sin(p.yaw); this.over = V(z * c + x * n, 0, z * n - x * c); this.over.set(this.over.x, 0, -(x * c - z * n)); this.stand = this.body.quaternion.clone();
        this.body.traverse((o) => { if (!o.isMesh || !o.visible || o.material === veil) return; if (o.material === flat || o.material === lit || o.material === this.redMat) { this.stony.push([o, o.material === lit ? lit : flat]); o.material = this.stone.m; } }); if (this.orb) this.orb.g.visible = false; if (this.topUp) this.topUp.off();
      }
      this.stone.k.value = Math.min(1, t / 0.45); if (this.drop > this.rest) { this.fallV += 20 * dt; this.drop = Math.max(this.rest, this.drop - this.fallV * dt); } this.root.position.y += this.drop;
      if (this.spent === 1) {
        this.tipV += Math.sin(this.tip + 0.1) * 13 * dt; this.tip = Math.min(1.5, this.tip + this.tipV * dt); this.body.quaternion.copy(_qa.setFromAxisAngle(this.over, this.tip)).multiply(this.stand); this.body.position.y = Math.sin(this.tip) * 0.3;
        if ((this.tip < 1.5 || this.drop > this.rest) && t < 1.6) return;
        this.spent = 2; const r = Math.random, L = rubble(), y0 = p.y + this.drop, H = this.P.headY + 0.35; this.body.updateWorldMatrix(true, false);
        for (let i = 0; i < 44; i++) {
          const o = new T3.Mesh(L[i % L.length], flat), a = r() * TAU, y = 0.12 + (i / 44) * H, d = Math.sqrt(r()) * (y > this.P.headY ? 0.2 : 0.4), size = 0.6 + r() * 0.75; o.castShadow = true; o.scale.setScalar(size);
          this.body.localToWorld(o.position.set(Math.cos(a) * d, y, Math.sin(a) * d)); o.position.y = Math.max(o.position.y, y0 + 0.08); o.rotation.set(r() * 6, r() * 6, r() * 6); this.scene.add(o); const k = 0.4 + r() * 1.2, low = world.support(o.position.x, o.position.y + 0.3, o.position.z);
          this.bones.push({ o, v: V(Math.cos(a) * k + push.x * 0.9 * r(), 0.8 + r() * 1.9, Math.sin(a) * k + push.z * 0.9 * r()), s: V(r() * 12 - 6, r() * 12 - 6, r() * 12 - 6), floor: low + 0.055 * size + (d < 0.16 ? r() * 0.12 : 0) });
        }
        const c = this.body.localToWorld(V(0, H * 0.5, 0)); this.body.visible = false; if (this.sparks) this.sparks.burst(c.x, y0 + 0.2, c.z, '#c9bfae', 40, 2.4, 0.9, 1); if (this.puff) this.puff(c.x, y0 - 0.35, c.z, ['#a59c8c', '#c4bbaa', '#837a6d'], 0.6);
      }
      const sink = Math.max(0, t - 2.1);
      for (const q of this.bones) {
        const P = q.o.position; if (sink) { P.y -= dt * 0.32; continue; } q.v.y -= 15 * dt; P.addScaledVector(q.v, dt); q.o.rotation.x += q.s.x * dt; q.o.rotation.y += q.s.y * dt; q.o.rotation.z += q.s.z * dt;
        if (P.y < q.floor) { P.y = q.floor; const hard = Math.abs(q.v.y) > 1.3; q.v.set(q.v.x * 0.55, hard ? -q.v.y * 0.25 : 0, q.v.z * 0.55); q.s.multiplyScalar(hard ? 0.5 : 0.1); }
      }
    }
    // A wizard who falls while occupying the enemy Wellspring will be back: he topples, lights up in his team's magic, and comes apart into it
    unbind(p, dt, time, world, push) {
      const M = this.magic = this.magic || soulMat(), col = MAGIC[p.kind];
      if (!this.rag) {
        this.redden(0); this.rag = new Ragdoll(this, p, push, 3, world); this.burn = 0; this.fade(true); this.letGo(p, push); M.u.tint.value.set(col); M.u.k.value = M.u.g.value = 0; const F = this.fadeMats, own = (o) => { if (o.isMesh && (o.material === F.flat || o.material === F.lit)) o.material = M.m; }; this.body.traverse(own); for (const q of this.gear) q.o.traverse(own);
        if (!this.halo) { this.halo = new T3.Sprite(new T3.SpriteMaterial({ map: dotTexture(), blending: T3.AdditiveBlending, transparent: true, depthWrite: false })); this.root.add(this.halo); } this.halo.material.color.set(col); this.halo.visible = true;
      }
      const g = this.rag, U = M.u; if (g.landed) this.burn += dt; const t = this.burn, gone = Math.max(0, Math.min(1, (t - 0.25) / 1.1)), on = gone < 1; this.root.visible = on; for (const q of this.gear) q.o.visible = on; if (this.relic) { this.relic.update(0, dt, time); this.relic.dim(1 - gone); } if (!on) { this.halo.visible = false; return; }
      g.update(dt); this.tumbleGear(dt); g.pose(this); U.k.value = smooth(Math.min(1, this.dead / 0.5)); U.g.value = gone * 1.02;
      const c = g.centre; this.halo.position.copy(this.root.worldToLocal(_v.set(c.x, c.y + 0.1, c.z))); this.halo.scale.setScalar(2.6 + 1.2 * gone + Math.sin(time * 11) * 0.12); this.halo.material.opacity = 0.5 * U.k.value * (1 - gone * gone);
      if (dt && this.sparks) {
        const Q = g.q, w = this.gear[0], n = gone > 0 ? dt * 330 * Math.sin(Math.min(1, gone * 1.15) * Math.PI) : dt * 22 * U.k.value;
        for (let i = Math.floor(n + Math.random()); i > 0; i--) { let A = Q[Math.floor(Math.random() * Q.length)], B = Q[Math.floor(Math.random() * Q.length)]; if (w && i % 6 === 0) { A = w.a; B = w.b; } const k = Math.random(); this.sparks.burst(A.x + (B.x - A.x) * k + (Math.random() - 0.5) * 0.25, A.y + (B.y - A.y) * k + Math.random() * 0.2, A.z + (B.z - A.z) * k + (Math.random() - 0.5) * 0.25, Math.random() < 0.2 ? '#ffffff' : col, 1, 0.7, 1.5, 3.1); }
      }
    }
    // Gnomes are flung by the blow, go limp, and catch blue fire where they come to rest
    tumble(p, dt, time, world, push) {
      if (!this.rag) { this.rag = new Ragdoll(this, p, push, (BLOW[push.how] || 4.5) * (push.full ? 1.3 : 1), world); this.burn = 0; this.fade(true); this.fadeMats.flat.opacity = this.fadeMats.lit.opacity = 1; this.letGo(p, push); }
      const g = this.rag;
      if (this.burn < 1.1) { g.update(dt); this.tumbleGear(dt); } if (g.landed) this.burn += dt; const t = this.burn;
      if (p.kind !== 0) {          // elves wither to brown and burst into leaves and petals. Goblins turn gray and vanish in a puff of red smoke
        const elf = p.kind === 2, F = this.fadeMats, turned = elf ? WITHER : 0.95, on = t < turned + 0.06;
        F.flat.ebb.value = smooth(Math.min(1, t / turned)); F.flat.ebbTint.value.set(elf ? '#b5651f' : '#8c8a88'); this.root.visible = on; for (const q of this.gear) q.o.visible = on; if (on) g.pose(this); if (this.relic) { this.relic.update(0, dt, time); this.relic.dim(on ? 1 : 0); }
        if (elf) { if (t > 0 && (!this.spent || this.flurry.visible)) this.scatter(t, dt, time, world, push); return; }
        if (t > turned && !this.puffed) { this.puffed = true; const { x, y, z } = g.centre; if (this.puff) { this.puff(x, y - 0.5, z, ['#d92f26', '#ff7a5c', '#8f1a18'], 0.7); const a = g.q[8]; this.puff(a.x, a.y - 0.45, a.z, ['#d92f26', '#ff7a5c', '#8f1a18'], 0.35); } if (this.sparks) this.sparks.burst(x, y + 0.2, z, '#ff6a50', 44, 3.4, 0.8, 1.6); } return;
      }
      const gone = Math.max(0, Math.min(1, (t - 1) / 1.6)); this.root.visible = t < 2.65; for (const q of this.gear) q.o.visible = t < 2.65; if (!this.root.visible) { if (this.fire) this.fire.visible = false; return; }
      g.pose(this); const sink = Math.max(0, t - 1) * 0.36; this.body.position.y = -sink; this.fadeMats.flat.opacity = this.fadeMats.lit.opacity = 1 - gone * gone; for (const q of this.gear) if (sink) q.o.position.copy(q.at).applyQuaternion(q.o.quaternion).add(q.a).y -= sink * 0.35; if (this.relic) { this.relic.update(0, dt, time); this.relic.dim(1 - gone * gone); }
      if (t <= 0) return;
      // Flames climb the whole body, then the dropped gear: big ones at the back, small bright ones licking in front
      const w = this.gear, q = [...g.q.slice(0, 10), ...(w[0] ? [w[0].a, w[0].b] : []), ...(w[1] ? [w[1].a, w[1].b] : [])], bone = [[4, 5], [4, 5], [0, 4], [1, 4], [0, 2], [1, 3], [0, 1], [2, 3], [0, 6], [1, 7], [2, 8], [3, 9], [0, 3], [1, 2], [8, 9], [2, 8], [3, 9]], BODY = 60;
      if (!this.fire) {
        this.fire = new T3.Group(); this.root.add(this.fire); this.bed = new T3.Sprite(new T3.SpriteMaterial({ map: dotTexture(), color: 0x2a9dff, blending: T3.AdditiveBlending, transparent: true, depthWrite: false })); this.fire.add(this.bed); this.tongues = [];
        for (let i = 0; i < BODY + 18; i++) { const f = new T3.Sprite(new T3.SpriteMaterial({ map: flameTexture(0), transparent: true, depthWrite: false, blending: i % 3 === 0 ? T3.AdditiveBlending : T3.NormalBlending })), gear = i >= BODY; f.center.set(0.5, 0.08); f.userData = { b: gear ? [10 + (i % 3 === 2 ? 2 : 0), 11 + (i % 3 === 2 ? 2 : 0)] : bone[i % bone.length], u: (i * 0.618) % 1, x: ((i * 0.37) % 1 - 0.5) * (gear ? 0.12 : 0.58), z: ((i * 0.73) % 1 - 0.5) * (gear ? 0.12 : 0.58), k: gear ? 0.6 + ((i * 0.29) % 1) * 0.3 : 0.75 + ((i * 0.29) % 1) * 0.85, p: i * 1.7, late: ((i * 0.41) % 1) * 0.22, near: i % 2 ? 0.34 : 0 }; this.fire.add(f); this.tongues.push(f); }
      }
      this.fire.visible = true; const fall = Math.max(0, 1 - Math.max(0, t - 1.75) / 0.9), mid = g.centre; this.bed.position.set(mid.x, mid.y - sink * 0.6, mid.z); this.bed.scale.setScalar(3.4 + Math.sin(time * 17) * 0.25); this.bed.material.opacity = 0.42 * Math.min(1, t * 3) * fall;
      for (const f of this.tongues) {
        const u = f.userData, A = q[u.b[0]], B = q[u.b[1]]; f.visible = !!A; if (!A) continue; const grow = Math.max(0, Math.min(1, (t - u.late) * 3)) * fall, b = 0.82 + 0.22 * Math.sin(time * 13 + u.p) + 0.15 * Math.sin(time * 29 + u.p * 3), rise = ((time * 1.3 + u.p) % 1) * 0.16;
        f.position.copy(A).lerp(B, u.u); f.position.x += u.x + Math.sin(time * 5 + u.p) * 0.03; f.position.z += u.z; f.position.y += -0.17 - sink * 0.6 + rise; if (u.near && this.eye) { _v.subVectors(this.eye, f.position).setY(0); if (_v.lengthSq() > 1) f.position.addScaledVector(_v.normalize(), u.near); } f.scale.set(0.5 * u.k * grow + 0.001, 1.22 * u.k * b * grow + 0.001, 1); f.material.rotation = Math.sin(time * 7 + u.p) * 0.17; f.material.opacity = 0.9 * Math.min(1, grow * 1.6);
      }
      if (dt && this.sparks && Math.random() < dt * 34 * fall) { const A = q[Math.floor(Math.random() * q.length)]; this.sparks.burst(A.x, A.y + 0.3, A.z, Math.random() < 0.3 ? '#d8f2ff' : '#39b6ff', 1, 0.6, 1.1, 3.4); }      // embers
    }
    update(p, x, y, z, dt, time, ally, world, push) {
      if (p.alive && this.dead) this.clearDeath(); this.build(p.kind, p.role); setGhost(this.body, p.alive && p.cloak > 0 ? (ally ? 1 : 0) : -1);
      this.sweep = Math.min(1, this.sweep + dt * 1.5);
      const sp = p.alive ? Math.hypot(p.vx, p.vz) : 0;
      this.root.position.set(x, y, z); this.root.rotation.y = p.yaw;
      this.dead = p.alive ? 0 : this.dead + dt;
      this.flash = p.alive && p.cloak <= 0 ? Math.max(0, this.flash - dt * 2.6) : 0; this.redden(this.flash);
      if (this.gleam) this.gleam.update(p, dt, this.shove);
      if (this.heat) { if (!p.alive || p.cloak > 0) this.heat.off(); else this.heat.set(p.charge >= 1 || (this.wide && this.swing < 0.4), dt, time); }      // a cloak hides the glow
      if (!p.alive && this.ward) this.ward.visible = false;
      if (!p.alive && p.limbo) { this.unbind(p, dt, time, world, push); return; }
      if (!p.alive && p.kind !== 1) { if (p.kind === 3) this.petrify(p, dt, world, push); else this.tumble(p, dt, time, world, push); return; }
      this.root.visible = this.dead < GONE; if (this.dead >= GONE && this.bones.length) { for (const q of this.bones) this.scene.remove(q.o); this.bones = []; }
      const fall = Math.min(1, this.dead * 2.2);
      this.body.rotation.x = fall * fall * 1.5; this.body.position.z = 0; this.body.position.y = fall * 0.15 - Math.max(0, this.dead - 1.2) * 0.34;
      if (!p.alive && this.dead < GONE) this.dying(p, dt, time, world, push);
      // Which way he moves, seen from where he faces: legs point that way, and step backward when he backs off
      const side = p.vx * Math.cos(p.yaw) - p.vz * Math.sin(p.yaw), ahead = -p.vx * Math.sin(p.yaw) - p.vz * Math.cos(p.yaw), back = ahead < -0.3 * sp - 0.05 ? -1 : 1, wet = p.alive && (p.swim || (world.deep(p.x, p.z) && p.y < -1.1 && !p.grounded));
      this.walk += sp * dt * 2.1 * back; this.swing = p.role === 'warrior' ? (this.wide ? swordPace(this.swing, dt, 0.55, 3.6) : swordPace(this.swing, dt, 0.6, 2.6)) : Math.min(1, this.swing + dt * (p.role === 'assassin' ? 5 : p.role === 'wizard' ? (this.wide ? 1.9 : 2.7) : 3.6));
      const amp = Math.min(1, sp / 5), w = Math.sin(this.walk) * amp; this.legwork(p, dt, amp, sp > 0.3 ? Math.atan2(-side * back, Math.max(0.001, ahead * back)) : 0, wet, time);
      const bob = Math.sin(time * 2 + p.id) * 0.01 - this.sink;
      this.torso.position.y = bob; this.torso.rotation.z = p.role === 'wizard' ? w * 0.07 : 0;
      this.head.position.y = this.P.headY + bob; for (const o of [this.aR, this.aL]) o.position.y = this.P.armY + bob; this.head.rotation.x = p.pitch * 0.6; if (this.beard) { const a = p.pitch * 0.6, q = 1.33 - this.P.headY; this.beard.rotation.x = -a + 0.035 * amp * (1 - Math.cos(this.walk * 2)); this.beard.position.set(0, q * Math.cos(a), -q * Math.sin(a)); }      // hangs down whatever the head does
      let r = 0.75 - w * 0.25, l = w * 0.7 + 0.12, rz = 0, dr = 0.84, dl = 0.96 - 0.17 * amp, tr = 0.3, tl = -0.3;      // dr, dl: how far each hand is from its shoulder, 1 with a straight arm; tr, tl: how far the elbows point outward
      const s = this.swing;
      if (p.role === 'hunter') { l = 1.5 + p.pitch; r = s < 0.35 ? 0.9 : 1.35 + p.pitch; rz = -0.5; }
      else if (s < 1 && !(this.wide && p.role === 'warrior')) r = s < 0.3 ? 0.75 + s / 0.3 * 1.8 : 2.55 - Math.min(1, (s - 0.3) / 0.3) * 2.1;
      if (s < 1 && p.role !== 'hunter' && !(this.wide && p.role === 'warrior')) dr = s < 0.3 ? 0.84 - 0.2 * smooth(s / 0.3) : s < 0.62 ? 0.64 + 0.35 * smooth((s - 0.3) / 0.2) : 0.99 - 0.15 * smooth((s - 0.62) / 0.38);      // cocked, thrown out straight, drawn back in
      const ease = p.role === 'warrior' && s < 1 ? smooth((s - 0.6) / 0.4) : 0; if (ease > 0) { r += (0.75 - w * 0.25 - r) * ease; rz *= 1 - ease; }      // the slow way back up
      if (p.charge > 0 && !(p.cast > 0)) {
        const c = p.charge, shake = c >= 1 ? Math.sin(time * 40) * 0.03 : 0;
        if (p.role === 'wizard') { r = 1.9 + c * 0.3 + shake; dr = 0.84 - 0.14 * c; }
        else if (p.role === 'warrior') r += shake;
        else if (p.role === 'assassin') { r = 0.75 + smooth(c * 1.6) * 1.95 + shake; dr = 0.84 - 0.2 * smooth(c * 1.6); tr = 0.3 + 0.6 * c; }
        else r = 1.35 + p.pitch - c * 0.35;
      }
      emptyHand(this, p, dt); if (this.rshove > 0) { const k = shoving(this.rshove); r += (1.6 - r) * k; rz += (-0.2 - rz) * k; dr = 0.72 + 0.27 * k; } else if (this.loss > 0 && this.shaky) { r += Math.sin(time * 47) * 0.12 * this.loss; rz += Math.sin(time * 61 + 1) * 0.1 * this.loss; }
      this.shove = shoveLeft(this.shove, p, dt, p.pushCd); const thrust = shoving(this.shove); const jab = inHand(p, this.shove) ? jabbing(this.shove) : 0; if (this.shove > 0 && p.role === 'hunter') { if (p.jab) { if (this.shove > 0.5) { r = 0.5 + (1.2 + p.pitch) * jab; rz = -0.12; dr = 0.68 + 0.31 * jab; } } else { r = 0.15 - w * 0.35 + 1.5 * thrust; rz = 0.1; dr = 0.78 + 0.21 * thrust; } }
      if (this.dart) { this.dart.visible = inHand(p, this.shove); this.aR.position.z = -0.12 * jab; }
      const guard = p.role === 'wizard' ? p.cast > 0 : p.shielding;
      if (guard) { l = p.role === 'wizard' ? 1.62 : 1.5; dl = p.role === 'wizard' ? 0.93 : 0.84; tl = -0.7; }
      else if (p.role === 'warrior') { l = 0.12 + w * 0.3; dl = 0.94; }
      const down = knocked(p), jolt = down ? Math.min(1, p.shieldCd) : 0; let lz = p.role === 'warrior' ? (p.shielding ? 0.5 : this.P.carry[2]) : p.role === 'wizard' && !guard ? -0.3 : 0;
      this.sag = (this.sag || 0) + ((down ? 1 : 0) - (this.sag || 0)) * Math.min(1, dt * 12);
      if (p.role === 'wizard' && down) { l = 2.05 + Math.sin(time * 47) * 0.09 * jolt; lz = 0.3 + Math.sin(time * 61 + 1) * 0.1 * jolt; dl = 0.62; }        // clutching a shaking hand
      if (p.role === 'assassin' && thrust > 0) { l += (1.6 - l) * thrust; lz = 0.2 * thrust; dl = 0.74 + 0.25 * thrust; }                      // the free left hand
      if (p.role === 'warrior') { l += (0.02 + Math.sin(time * 43) * 0.05 * jolt - l) * this.sag; lz += (-0.5 + (Math.sin(time * 51) + Math.sin(time * 77)) * 0.035 * jolt - lz) * this.sag;      // shield knocked away: the arm hangs down to the left, trembling
        const low = this.low = (this.low || 0) + ((!guard && (p.charge > 0.02 || (this.wide && s < 0.55)) ? 1 : 0) - (this.low || 0)) * Math.min(1, dt * 10); l += (-0.3 - l) * low; lz += (-0.62 - lz) * low;      // out of the sword's way: down and to the left
        if (p.broken) { l += (1.6 - l) * thrust; lz += (0.2 - lz) * thrust; } this.aL.position.z = p.broken ? 0 : -0.2 * thrust; if (thrust > 0) { dl += (0.99 - dl) * thrust; } else if (this.sag > 0.3) dl = 0.96; }
      if (p.role === 'warrior') { const flat = (this.wide && s < 0.7) || p.charge > 0.05 ? 1 : 0; this.level = (this.level || 0) + (flat - (this.level || 0)) * Math.min(1, dt * 16); this.blade.rotation.y = Math.PI / 2 * (1 - this.level); }      // edge forward, turned level for the swipe
      this.wetness += ((wet ? 1 : 0) - this.wetness) * Math.min(1, dt * 6); const swim = this.wetness > 0.01 ? this.wetness : 0;
      if (swim && p.alive) {                  // a crawl: one arm over and forward while the other pulls back through the water
        const c = time * 5 * (0.45 + 0.55 * amp) + p.id, arm = (a) => [1.75 + 1.25 * Math.sin(a), 0.8 + 0.19 * Math.cos(a - 0.9)], [r1, d1] = arm(c), [l1, d2] = arm(c + Math.PI); r += (r1 - r) * swim; l += (l1 - l) * swim; dr += (d1 - dr) * swim; dl += (d2 - dl) * swim; tr += (0.9 - tr) * swim; tl += (-0.9 - tl) * swim; rz *= 1 - swim; lz *= 1 - swim; this.crawl = [r, l, dr, dl];
        const a = -(0.25 + 0.65 * amp) * swim, h = this.P.headY; this.body.rotation.x = a; this.body.position.set(0, h * (1 - Math.cos(a)) - 0.05 * swim, -h * Math.sin(a) * 0.75); this.head.rotation.x += -a * 0.85;
      }
      { const k = Math.min(1, dt * 30); this.dR += (dr - this.dR) * k; this.dL += (dl - this.dL) * k; this.turnR += (tr - this.turnR) * k; this.turnL += (tl - this.turnL) * k; }
      this.aR.rotation.set(r, 0, rz); this.aL.rotation.set(l, 0, lz); const reach = this.P.reach || 0.5; this.hand.position.y = -reach * (p.role === 'hunter' ? this.dL : this.dR); if (this.dart) this.dart.position.y = 0.24 - reach * this.dR;
      this.hand.rotation.set(0, 0, 0);          // nothing left over from the last swipe
      this.hand.rotation.x = p.role === 'hunter' ? -l : p.role === 'wizard' ? -r + (s < 1 ? -0.75 : p.charge > 0 && !(p.cast > 0) ? -0.5 : -0.1) : p.role === 'assassin' ? -r + (s < 1 ? 0.95 - 0.75 * smooth((s - 0.3) / 0.3) : 0.12 + 0.7 * p.charge) : -0.75;
      if (this.sweep < 1) { const k = Math.sin(this.sweep * Math.PI); const b = -1.1 + 1.5 * smooth(this.sweep * 1.25), L = this.P.reach || 0.5, S = V(-this.P.armX, this.aL.position.y, -0.13 * k), q = this.aL.quaternion.clone(), [d, out] = this.place(this.aL, S, V(Math.sin(b), 0.12, -Math.cos(b)).multiplyScalar(L * 0.95).add(S), V(-0.9, -0.5, -0.1)); this.aL.quaternion.copy(q.slerp(this.aL.quaternion, smooth(k * 1.6))); this.dL += (d - this.dL) * k; this.turnL += (out - this.turnL) * k; this.swept = true; }
      else if (this.swept) { this.swept = false; this.aL.position.z = 0; }
      if (this.shield) {                      // raised in front, or carried flat against the side
        this.shield.visible = !p.broken; const up = this.lift = (this.lift || 0) + ((p.shielding ? 1 : 0) - (this.lift || 0)) * Math.min(1, dt * 14);
        const fr = up, inv = _qa.copy(this.aL.quaternion).invert(); this.shield.quaternion.copy(inv).multiply(_qb.setFromEuler(_e.set(0, (1 - fr) * Math.PI / 2, 0)).slerp(LIMP, this.sag));      // squarely forward however the arm is bent
        this.shield.position.set(this.P.carry[0] * (1 - fr), this.P.carry[1] * (1 - fr) - fr * reach * this.dL, 0).add(_v.set(0.02, 0.02, -0.13).multiplyScalar(fr).applyQuaternion(inv)).add(_v.set(-0.1, -0.09, -0.07).multiplyScalar(this.sag).applyQuaternion(inv));
      }
      if (this.quiver) { const n = Math.max(0, p.arrows - (this.nocked || (this.dart && this.dart.visible) ? 1 : 0)); this.quiver.visible = n > 0; this.quiver.geometry.setDrawRange(0, n * this.quiver.geometry.userData.one); }      // all but the one in his hand or on the string
      this.hand.visible = !(p.role === 'assassin' && p.broken);
      if (this.topUp) this.topUp.set(p.alive && p.arrows > 0 && p.arrows < RULES.arrows && (p.healer >= 0 || p.supply), dt, time);      // arrows coming back: the quiver glows
      if (this.quiverForm) setForm(this.quiverForm, p.alive && p.arrows < 1 && (p.healer >= 0 || p.supply) ? Math.max(0.01, p.refill) : 0, time);
      const shape = () => { if (!this.form) return; const o = p.role === 'assassin' ? this.hand : this.shield; this.form.position.copy(o.position); this.form.quaternion.copy(o.quaternion); if (p.role === 'assassin') this.form.quaternion.multiply(this.blade.quaternion); setForm(this.form, mending(p), time); }
      if (this.bow) this.archer(p, dt, w, time); else if (p.role === 'warrior') this.swordsman(p, s, dt); else if (p.role === 'wizard') this.staffman(p, s, dt, w, time);
      this.elbow(this.aR, this.uR, this.eR, this.dR, this.turnR); this.elbow(this.aL, this.uL, this.eL, this.dL, this.turnL); if (this.grip) this.clasp(); shape();
      if (this.orb) this.orb.update(p.alive ? p.charge : 0, dt, time, p.alive ? p.cd : 0);
      if (this.ward) { const on = p.role === 'wizard' && p.shielding && p.alive; this.ward.visible = on; if (on) this.ward.material.uniforms.t.value = time; }
    }
    // The upper arm and forearm bend so that the hand stays where it belongs. d: 1 for a straight arm; turn: how far the elbow points outward
    elbow(a, u, e, d, turn) {
      const A = this.P, L = A.reach || 0.5, [up, fold] = bend(A.elbow, L - A.elbow, L * d); u.position.copy(a.position); _qc.copy(a.quaternion);
      u.quaternion.copy(_qc).multiply(_qa.setFromAxisAngle(UP, turn)).multiply(_qb.setFromAxisAngle(SIDE, -up)); e.quaternion.setFromAxisAngle(SIDE, fold).multiply(_qa.setFromAxisAngle(UP, -turn));
    }
    // The hand turns at the wrist until its fingers lie square around the staff or dagger, and that is held where the hand then is
    clasp() {
      const P = this.P, { s, up } = P.grip, { on, off } = this.grip, held = this.hand.visible, L = (P.reach || 0.5) - P.elbow; on.visible = held; off.visible = !held;
      if (!held) { off.quaternion.copy(AT_EASE); off.position.set(0, -L, 0); return; }
      const arm = _qa.copy(this.uR.quaternion).multiply(this.eR.quaternion), y = _v.copy(UP).applyQuaternion(this.hand.quaternion).applyQuaternion(this.aR.quaternion), at = _w.copy(y).applyQuaternion(_qb.copy(arm).invert());
      const bend = Math.acos(Math.max(-1, Math.min(1, -at.z))); if (bend > 0.95) {      // as far as a wrist goes: from there on, what he holds turns with the hand
        at.copy(AHEAD).applyQuaternion(new T3.Quaternion().slerp(new T3.Quaternion().setFromUnitVectors(AHEAD, _u.copy(_v).applyQuaternion(_qb)), 0.95 / bend));
        const now = at.clone().applyQuaternion(arm), turn = new T3.Quaternion().setFromUnitVectors(y, now), a = this.aR.quaternion; this.hand.quaternion.copy(a.clone().invert().multiply(turn).multiply(a).multiply(this.hand.quaternion)); y.copy(now);
      }
      on.quaternion.setFromUnitVectors(AHEAD, at).multiply(AT_EASE); on.position.set(0.015 * s, 0.068 * s - L, 0).sub(_u.set(0.015, 0, 0.068).multiplyScalar(s).applyQuaternion(on.quaternion));
      _w.copy(on.position).applyQuaternion(this.eR.quaternion); _w.y -= P.elbow; _w.applyQuaternion(this.uR.quaternion).addScaledVector(y, -up); this.hand.position.copy(_w.applyQuaternion(_qb.copy(this.aR.quaternion).invert()));
    }
    // Hips and knees. The body sinks until a foot is on the ground, so it rises and falls with every step. way: where the feet are headed, seen from the front
    legwork(p, dt, amp, way, wet, time) {
      const P = this.P, air = !p.grounded && !wet && p.alive, e = (k) => Math.min(1, dt * k); if (air) { this.fallen = Math.min(0, p.vy); this.hit = 0; } else { if (this.airy > 0.5 && this.hit === 0 && !wet) this.hit = Math.min(1, -this.fallen / 9); this.fallen = 0; }
      this.airy += ((air ? 1 : 0) - this.airy) * e(air ? 11 : 20); if (this.hit === 0 && !air) this.hit = -1; if (this.hit > 0) { this.crouch += (this.hit - this.crouch) * e(26); if (this.crouch > this.hit * 0.85) this.hit = -1; } else this.crouch *= 1 - e(7);
      this.hips += (Math.max(-1.2, Math.min(1.2, way - this.body.rotation.y * (amp > 0.1 || p.role === 'warrior' ? 1 : 0))) - this.hips) * e(11);
      const ph = this.walk, up = this.airy, tuck = up * (0.45 + 0.55 * smooth(0.5 + p.vy / 6)), c = this.crouch, still = 1 - amp, leg = (s) => {
        const a = ph + (s > 0 ? 0 : Math.PI); let h = amp * (0.72 * Math.sin(a) + 0.16) + still * 0.05, k = amp * (0.22 + 1.2 * Math.pow(Math.max(0, Math.cos(a + 0.3)), 1.4)) + still * 0.1;
        h += ((s > 0 ? 1.15 : 0.55) * tuck + 0.12 - h) * up; k += ((s > 0 ? 1.6 : 1.25) * tuck + 0.3 - k) * up; h += 0.85 * c; k += 1.6 * c; if (this.wetness > 0.01) { const f = Math.sin(time * 9 * (0.5 + 0.5 * amp) + (s > 0 ? 0 : Math.PI)), q = this.wetness; h += (0.12 + 0.36 * f - h) * q; k += (0.35 - 0.3 * f - k) * q; }
        return [h, k];
      }, R = leg(1), L = leg(-1), tall = ([h, k]) => P.knee * Math.cos(h) + (P.legY - P.knee) * Math.cos(h - k);
      this.lR.rotation.set(R[0], this.hips, 0, 'YXZ'); this.lL.rotation.set(L[0], this.hips, 0, 'YXZ'); this.kR.rotation.x = -R[1]; this.kL.rotation.x = -L[1];
      const drop = (P.legY - Math.max(tall(R), tall(L))) * (1 - up) * (1 - this.wetness); this.sink = this.robes ? drop * 0.6 : drop; this.lR.position.y = this.lL.position.y = P.legY - this.sink;
      if (this.robes) { const turned = Math.cos(this.hips), q = this.robes, on = (v, h) => Math.max(0, Math.min(1.25, h / v)) * turned; q[0] = on(0.75, R[0]); q[1] = on(0.75, L[0]); q[2] = on(0.6, -R[0]); q[3] = on(0.6, -L[0]); }
    }
    // Puts a hand at a spot, both measured from the body as it is turned right now, with the elbow toward pole. Returns [how far out the hand is, which way the elbow turns]
    place(a, shoulder, hand, pole) {
      const L = this.P.reach || 0.5, v = _v.copy(hand).sub(shoulder), d = v.length(); a.position.copy(shoulder); a.quaternion.setFromUnitVectors(DOWN, v.divideScalar(d)); _u.copy(pole).applyQuaternion(_qa.copy(a.quaternion).invert());
      return [Math.min(1, d / L), Math.atan2(_u.x, _u.z)];
    }
    // A wizard's staff, always clear of his arm and robe: at his side, held out in front while it charges, thrust at the target for a shot, swept from left to right for a wave
    staffman(p, s, dt, w, time) {
      const L = this.P.reach || 0.5, T = this.staff = this.staff || { o: V(0.18, -0.29, -0.3), y: V(0, 1, 0), turn: 0 }, o = V(0.18, -0.29, -0.3 + w * 0.05), y = V(0.02, 1, -0.02), c = p.charge > 0 && !(p.cast > 0) ? smooth(p.charge * 1.5) : 0, go = s < 1; let turn = 0, fast = 16;
      if (c) { o.lerp(V(0.12, 0.05, -0.45), c); y.lerp(V(-0.03, 1, -0.2), c); if (p.charge >= 1) o.x += Math.sin(time * 40) * 0.006; }
      if (go && this.wide) {
        const u = smooth((s - 0.12) / 0.4), k = 1 - smooth((s - 0.62) / 0.38), b = -0.55 + 1.55 * u; turn = (0.55 - 1 * u) * k; fast = s < 0.12 ? 40 : 60;
        o.lerp(V(Math.sin(b + turn) * 0.47, -0.04, -Math.cos(b + turn) * 0.47), k); const q = b + turn - 0.5 + u, tip = 0.5 - 0.42 * u; y.lerp(V(Math.sin(q) * tip, 1, -Math.cos(q) * tip), k);
      } else if (go) { const k = smooth(s / 0.14) * (1 - smooth((s - 0.4) / 0.6)); fast = 60; o.lerp(V(0.1, 0.02 + p.pitch * 0.25, -0.485), k); y.lerp(V(-0.1, 0.8, -0.62), k); }
      if (this.wetness > 0.01) { o.lerp(V(0.14, 0.02, -0.46), this.wetness); y.lerp(V(-0.05, 0.75, -0.6), this.wetness); }
      const e = Math.min(1, dt * fast); T.o.lerp(o, e); T.y.lerp(y, e); T.turn += (turn - T.turn) * e; this.body.rotation.y = T.turn; this.head.rotation.y = -T.turn;
      const S = V(this.P.armX, this.aR.position.y, 0), out = T.o.clone().multiplyScalar(L / 0.5), [d, bow] = this.place(this.aR, S, out.add(S), V(0.9, -0.3, 0.5)), Y = T.y.clone().normalize(), X = V(1, 0, 0).addScaledVector(Y, -Y.x).normalize(), Z = new T3.Vector3().crossVectors(X, Y);
      this.dR = d; this.turnR = bow; this.hand.position.y = -L * d; this.hand.quaternion.copy(this.aR.quaternion).invert().multiply(_qb.setFromRotationMatrix(_m.makeBasis(X, Y, Z)));
    }
    // A warrior winds up by turning his body to the left with the sword held out across it, blade to the left, then sweeps to the right, body and all
    swordsman(p, s, dt) {
      const swipe = this.wide && s < 1, want = swipe ? 1 - smooth((s - 0.6) / 0.4) : p.cast > 0 ? 0 : smooth(p.charge * 1.15); this.wind = (this.wind || 0) + (want - (this.wind || 0)) * Math.min(1, dt * (swipe ? 60 : 24)); const k = this.wind < 0.004 ? 0 : this.wind;
      if (!swipe) this.arc = (this.arc || 0) * (k ? 1 : 0); else this.arc = smooth((s - 0.05) / 0.4); const u = this.arc, mix = (a, b) => a + (b - a) * u, turn = mix(0.8, -0.5) * k;
      this.body.rotation.y = turn; this.head.rotation.y = -turn; if (!k) return;
      const b = mix(-0.8, 1.1) + turn, e = mix(0.02, -0.06), t = b + mix(-0.65, 0.4), lift = mix(0.42, 0.12) - 0.3 * Math.sin(u * Math.PI), L = this.P.reach || 0.5, S = _w.set(this.P.armX, this.aR.position.y, 0).clone();
      const ang = (x, y) => new T3.Vector3(Math.sin(x) * Math.cos(y), Math.sin(y), -Math.cos(x) * Math.cos(y)), rest = this.aR.quaternion.clone(), held = this.hand.quaternion.clone(), was = this.dR;
      const [d, out] = this.place(this.aR, S, ang(b, e).multiplyScalar(L * 0.97).add(S), _w.set(0.7, -0.75, 0.35).clone()), Y = ang(t, lift), X = new T3.Vector3(-Y.z, 0, Y.x).normalize(), Z = new T3.Vector3().crossVectors(X, Y);
      const blade = new T3.Quaternion().setFromRotationMatrix(_m.makeBasis(X, Y, Z)), whole = rest.clone().multiply(held).slerp(blade, k); this.aR.quaternion.copy(rest.slerp(this.aR.quaternion, k)); this.hand.quaternion.copy(this.aR.quaternion).invert().multiply(whole);
      this.dR = was + (d - was) * k; this.turnR += (out - this.turnR) * k; this.hand.position.y = -L * this.dR;
    }
    // The left arm holds the bow out toward the target and the right hand draws the string back to the cheek, its elbow raised behind. At rest the bow hangs by the side.
    archer(p, dt, w, time) {
      const want = p.alive && (p.hold > 0 || this.swing < 0.45) ? 1 : 0; this.aim += (want - this.aim) * Math.min(1, dt * 11);
      const k = this.aim, A = this.P, L = A.reach || 0.5, turn = -(p.kind === 3 ? 1 : 0.8) * k, c = Math.cos(turn), s = Math.sin(turn), y = this.aR.position.y, up = y - A.armY; this.body.rotation.y = turn; this.head.rotation.y = -turn;
      const local = (v) => new T3.Vector3(v.x * c - v.z * s, v.y, v.x * s + v.z * c), from = (x) => new T3.Vector3(x * c, y, -x * s);                 // front-facing directions to the turned body's, and a shoulder seen from the front
      const N = CHEEK[p.kind], d = new T3.Vector3(0, Math.sin(p.pitch), -Math.cos(p.pitch)), cheek = V(N[0], N[1] + up, N[2]), SL = from(-A.armX).add(_u.set(0.09 * k, 0, -0.07 * k)), SR = from(A.armX).add(_u.set(0.02 * k, 0.02 * k, -0.05 * k));
      const v = cheek.clone().sub(SL), along = v.dot(d), far = -along + Math.sqrt(Math.max(0, along * along - v.lengthSq() + L * L * 0.975)), full = Math.max(0.03, Math.min(0.52, far - STRING)), draw = p.charge * full * k;
      const grip = cheek.clone().addScaledVector(d, far), nock = grip.clone().addScaledVector(d, -STRING - p.charge * full), swim = this.wetness > 0.01 && this.crawl ? this.wetness : 0;
      const restL = V(-0.12 - w * 0.05, -0.93, -0.42 - w * 0.25).normalize().multiplyScalar(L * this.dL).add(SL), restR = V(0.12, -1, -0.15 + w * 0.35).normalize().multiplyScalar(L * (0.95 - 0.12 * Math.min(1, Math.abs(w)))).add(SR), side = Math.sin(k * Math.PI) * 0.12;      // on the way up and down, the hands go round the body
      if (swim) { const [r, l, dr, dl] = this.crawl; restR.lerp(V(0, -Math.cos(r), -Math.sin(r)).multiplyScalar(L * dr).add(SR), swim); restL.lerp(V(0, -Math.cos(l), -Math.sin(l)).multiplyScalar(L * dl).add(SL), swim); }
      const free = this.shove <= 0, hold = _qc.setFromEuler(_e.set(p.pitch * k - 0.75 * (1 - k), 0.25 * (1 - k), 0)).clone();
      [this.dL, this.turnL] = this.place(this.aL, local(SL), local(restL.lerp(grip, k)), local(V(-0.8, -0.6, 0.1 + 0.9 * (1 - k)))); this.hand.position.y = -L * this.dL;
      this.hand.quaternion.copy(this.aL.quaternion).invert().multiply(_qb.setFromAxisAngle(UP, -turn)).multiply(hold);
      if (free) { restR.lerp(nock, k); restR.x += side; [this.dR, this.turnR] = this.place(this.aR, local(SR), local(restR), local(V(0.35 + 0.35 * k, 0.55 * k - 0.1, 1))); }
      this.bow.set(draw, this.nocked = k > 0.4 && p.arrows > 0 && p.cd <= 0.05 && !inHand(p, this.shove), 0, time);
    }
  }
  const CHEEK = [[0.2, 1.36, -0.2], [0.17, 1.5, -0.2], [0.17, 1.5, -0.18], [0.24, 1.18, -0.29], [0.23, 1.1, -0.26]];      // where each people draws the string to: beside the face, clear of the chest

  // Curved magic shield, open at the back
  const wardGeo = new T3.SphereGeometry(1.25, 24, 14, Math.PI * 1.5 - 1.15, 2.3, 0.45, 2.1);
  const wardMats = {};
  function wardMat(team) {
    return wardMats[team] || (wardMats[team] = new T3.ShaderMaterial({
      transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending,
      uniforms: { t: { value: 0 }, c: { value: new T3.Color(TEAM[team].glow) } },
      vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u; uniform float t; uniform vec3 c;
        void main(){ vec2 g=u*vec2(9.,7.); g.x+=step(1.,mod(g.y,2.))*.5; vec2 f=abs(fract(g)-.5);
          float line=smoothstep(.40,.5,max(f.x,f.y)); float e=smoothstep(.34,.5,max(abs(u.x-.5),abs(u.y-.5)));
          float w=.5+.5*sin(u.y*18.-t*5.); gl_FragColor=vec4(c,(.06+line*.28*w+e*.75)); }`,
    }));
  }

  // ---- Nameplates ----------------------------------------------------------
  class Plate {
    constructor(scene) {
      this.cv = document.createElement('canvas'); this.cv.width = 512; this.cv.height = 160;
      this.tex = new T3.CanvasTexture(this.cv); this.tex.colorSpace = T3.SRGBColorSpace;
      this.sp = new T3.Sprite(new T3.SpriteMaterial({ map: this.tex, depthTest: false, depthWrite: false, fog: false, transparent: true }));
      this.sp.renderOrder = 20; scene.add(this.sp); this.key = '';
    }
    // ally: a teammate's wizard also shows the souls gathered so far, as dots over the name
    draw(p, ally) {
      const max = root.G.ROLES[p.role].hp, souls = ally && p.role === 'wizard' ? p.souls : 0, key = [p.name, p.kind, p.role, p.hp, p.aura, p.human, souls].join();
      if (key === this.key) return; this.key = key;
      const c = this.cv.getContext('2d'), tm = TEAM[p.kind];
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 512, 160); c.translate(0, 32);
      for (let i = 0; i < souls; i++) { const x = 256 + (i - (souls - 1) / 2) * 34; c.beginPath(); c.arc(x, -12, 14, 0, 7); c.fillStyle = 'rgba(10,6,20,.85)'; c.fill(); c.beginPath(); c.arc(x, -12, 10, 0, 7); c.fillStyle = p.aura && p.hp >= max ? '#ffffff' : tm.soul; c.fill(); }
      c.font = (p.human ? '' : 'italic ') + '700 46px "Alegreya Sans", sans-serif'; c.textBaseline = 'middle';
      const w = Math.min(380, c.measureText(p.name).width), x0 = 256 - (w + 66) / 2;
      c.save(); c.translate(x0, 14); c.scale(2.2, 2.2);
      const path = new Path2D(ICONS[p.role]);
      c.lineJoin = 'round'; c.lineWidth = 3.4; c.strokeStyle = 'rgba(10,6,20,.85)'; c.stroke(path); c.fillStyle = p.role === 'wizard' ? '#ffffff' : tm.ui; c.fill(path);
      c.restore();
      c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = 'rgba(10,6,20,.85)'; c.strokeText(p.name, x0 + 66, 42, 380);
      c.fillStyle = tm.ui; c.fillText(p.name, x0 + 66, 42, 380);
      const n = max + (p.aura ? 1 : 0), pw = 34;
      for (let i = 0; i < n; i++) {
        const x = 256 - n * pw / 2 + i * pw + 3;
        c.fillStyle = 'rgba(10,6,20,.85)'; c.fillRect(x - 3, 82, pw, 20);
        c.fillStyle = i >= max ? '#ffffff' : i < p.hp ? tm.blood : 'rgba(255,255,255,.18)'; c.fillRect(x, 85, pw - 6, 14);
      }
      this.tex.needsUpdate = true;
    }
  }

  // ---- World art -----------------------------------------------------------
  const biome = (z) => { const k = Math.max(0, Math.min(1, (z + 14) / 28)); return k * k * (3 - 2 * k); };   // 0 gnome .. 1 undead
  const woods = getWorld('forest');
  const terrain = (x, z) => {
    const o = Math.max(0, Math.abs(x) - woods.w, Math.abs(z) - woods.l);
    return woods.ground(x, z) + Math.min(9, o * o * 0.05);
  };
  // Ground without the squares that open into a tunnel
  function punch(g, world) {
    const P = g.attributes.position, I = g.index.array, keep = [];
    for (let i = 0; i < I.length; i += 3) { const x = (P.getX(I[i]) + P.getX(I[i + 1]) + P.getX(I[i + 2])) / 3, z = (P.getZ(I[i]) + P.getZ(I[i + 1]) + P.getZ(I[i + 2])) / 3; if (world.dug(x, z) !== 2) keep.push(I[i], I[i + 1], I[i + 2]); }
    g.setIndex(keep);
  }

  // Torchlight is baked into the colours, blocked by walls, so underground places cost nothing extra to light.
  const GLOW = [new T3.Color('#ffb35c'), new T3.Color('#8dff63')];
  // Does anything stand between a place and a lamp? l: { t: the lamp, block: whatever was in the way last time }
  function occlusion(world) {
    // What could ever stand between a lamp and something within its reach
    const blocks = new Map(), around = (t) => { let q = blocks.get(t); if (!q) blocks.set(t, q = world.list.filter((c) => c.x1 > t.x - 11.1 && c.x0 < t.x + 11.1 && c.z1 > t.z - 11.1 && c.z0 < t.z + 11.1 && c.top > t.y - 11.1 && c.bot < t.y + 11.1)); return q; };
    const earth = !!world.under;
    // Does anything stand between a and b? The same test as world.segHit, but it only has to look at those, and starts with whatever was in the way last time
    const hits = (c, ax, ay, az, bx, by, bz, dx, dy, dz) => {
      if ((ax > bx ? ax : bx) < c.x0 || (ax < bx ? ax : bx) > c.x1 || (az > bz ? az : bz) < c.z0 || (az < bz ? az : bz) > c.z1) return false; let t0 = 0, t1 = 1;
      if (c.shape === 'cyl') { const fx = ax - c.x, fz = az - c.z, A = dx * dx + dz * dz, B = fx * dx + fz * dz, C = fx * fx + fz * fz - c.r * c.r; if (A < 1e-9) { if (C > 0) return false; } else { const D = B * B - A * C; if (D <= 0) return false; const s = Math.sqrt(D); t0 = Math.max(0, (-B - s) / A); t1 = Math.min(1, (-B + s) / A); } }
      else {
        if (Math.abs(dx) < 1e-9) { if (Math.abs(ax - c.x) > c.hx) return false; } else { let a = (c.x - c.hx - ax) / dx, b = (c.x + c.hx - ax) / dx; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
        if (Math.abs(dz) < 1e-9) { if (Math.abs(az - c.z) > c.hz) return false; } else { let a = (c.z - c.hz - az) / dz, b = (c.z + c.hz - az) / dz; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
      }
      if (t0 > t1) return false;
      if (Math.abs(dy) < 1e-9) return ay < c.top && ay > c.bot; let a = (c.bot - ay) / dy, b = (c.top - ay) / dy; if (a > b) { const q = a; a = b; b = q; } return Math.max(t0, a) <= Math.min(t1, b);
    };
    const dark = (l, ax, ay, az) => {
      const t = l.t, bx = t.x, by = t.y, bz = t.z, dx = bx - ax, dy = by - ay, dz = bz - az; if (l.block && hits(l.block, ax, ay, az, bx, by, bz, dx, dy, dz)) return true;
      const near = around(t); for (let i = 0; i < near.length; i++) if (hits(near[i], ax, ay, az, bx, by, bz, dx, dy, dz)) { l.block = near[i]; return true; }
      if (earth && (ay + 0.7) * (by + 0.7) < 0) { const q = (-0.7 - ay) / dy; if (world.dug(ax + dx * q, az + dz * q) !== 2) return true; } return false;
    };
    return dark;
  }
  function bakedLight(world, lamps, day) {
    const byCell = new Map(), REACH = 11, NONE = [], v = [0, 0, 0];
    let room = 1 << 16, used = 0, keys = new Float64Array(room).fill(-1), vals = new Float64Array(room * 3);      // what has been worked out already, in one flat table
    const slot = (key, h) => { let i = h & (room - 1); while (keys[i] !== key && keys[i] !== -1) i = (i + 1) & (room - 1); return i; }, hash = (key) => { const lo = key % 4294967296, h = Math.imul(lo ^ (lo >>> 15), 0x2c1b3c6d) ^ Math.imul((key - lo) / 4294967296 | 0, 0x297a2d39); return h ^ (h >>> 13); };
    const widen = () => { const k = keys, q = vals, n = room; room *= 2; keys = new Float64Array(room).fill(-1); vals = new Float64Array(room * 3); for (let i = 0; i < n; i++) if (k[i] !== -1) { const j = slot(k[i], hash(k[i])); keys[j] = k[i]; vals[j * 3] = q[i * 3]; vals[j * 3 + 1] = q[i * 3 + 1]; vals[j * 3 + 2] = q[i * 3 + 2]; } };
    for (const t of lamps) for (let i = Math.floor((t.x - REACH) / 8); i <= Math.floor((t.x + REACH) / 8); i++) for (let j = Math.floor((t.z - REACH) / 8); j <= Math.floor((t.z + REACH) / 8); j++) { const k = i * 1000 + j; if (!byCell.has(k)) byCell.set(k, []); byCell.get(k).push({ t, block: null }); }
    const dark = occlusion(world), calm = (x, y, z, n) => { const b = biome(z), a = 0.9 + n[1] * 0.18 + (day ? day(x, y, z) : 0); return [(0.4 - 0.1 * b) * a, (0.34 - 0.03 * b) * a, (0.33 + 0.1 * b) * a]; };
    return Object.assign((x, y, z, n) => {
      const key = ((((Math.round(x * 5) + 4096) * 8192 + Math.round(y * 5) + 4096) * 8192 + Math.round(z * 5) + 4096) * 7 + Math.round(n[0] * 3) + 3) * 49 + (Math.round(n[1] * 3) + 3) * 7 + Math.round(n[2] * 3) + 3;
      const at = slot(key, hash(key)); if (keys[at] === key) { const o = at * 3; v[0] = vals[o]; v[1] = vals[o + 1]; v[2] = vals[o + 2]; return v; }
      const b = biome(z), sky = day ? day(x, y, z) : 0, a = 0.9 + n[1] * 0.18 + sky; v[0] = (0.4 - 0.1 * b) * a; v[1] = (0.34 - 0.03 * b) * a; v[2] = (0.33 + 0.1 * b) * a;
      const px = x + n[0] * 0.12, py = y + n[1] * 0.12, pz = z + n[2] * 0.12, list = byCell.get(Math.floor(x / 8) * 1000 + Math.floor(z / 8)) || NONE;
      for (let i = 0; i < list.length; i++) {
        const l = list[i], t = l.t, dx = t.x - px, dy = t.y - py, dz = t.z - pz; if (dx * dx + dy * dy + dz * dz > 121.01) continue; const d = Math.hypot(dx, dy, dz); if (d > REACH) continue;
        const nd = (dx * n[0] + dy * n[1] + dz * n[2]) / (d || 1); if (nd <= -0.05 && d > 0.8) continue;
        if (d > 1 && dark(l, px, py, pz)) continue;
        const k = t.s * (0.3 + 0.7 * Math.max(0, nd)) * Math.pow(1 - d / REACH, 1.7) * 1.5; v[0] += t.c.r * k; v[1] += t.c.g * k; v[2] += t.c.b * k;
      }
      keys[at] = key; vals[at * 3] = v[0]; vals[at * 3 + 1] = v[1]; vals[at * 3 + 2] = v[2]; if (++used > room * 0.6) widen(); return v;
    }, { calm, lamps, form: [1.5, REACH, 1.7] });      // calm: the same without the lamps, which the light map holds. form: how strong the lamps are, how far they reach, how fast they fade
  }
  // What lamps cast on the walls around them. It is fixed when a map is made, so on the far side it is a pale light that suits a lamp of any color
  const CAST = [GLOW[0], new T3.Color('#cdc6f2')];
  const lampOf = (t) => ({ x: t.x + t.nx * 0.45, y: t.y, z: t.z + t.nz * 0.45, c: CAST[t.z < 0 ? 0 : 1], s: 1.5 });
  function lampArt(K, L, t, halo, deep) {          // deep: how far back the wall may be, for rough rock
    const ry = Math.atan2(t.nx, t.nz), g = t.z < 0; K.at(t.x, t.y, t.z, ry); L.at(t.x, t.y, t.z, ry);
    if (deep) K.add(box, g ? WOOD : '#3b3150', 0, g ? 0.42 : -0.22, -deep / 2, 0, 0, 0, 0.09, 0.09, deep); if (g) { K.add(box, WOOD, 0, 0.42, 0.07, 0, 0, 0, 0.08, 0.08, 0.75).add(box, WOOD, 0, 0.2, -0.02, 0, 0, 0, 0.14, 0.62, 0.12).add(rod, '#4a3a2c', 0, 0.33, 0.4, 0, 0, 0, 0.014, 0.16, 0.014).add(box, '#4a3a2c', 0, 0.26, 0.4, 0, 0, 0, 0.3, 0.05, 0.3).add(box, '#4a3a2c', 0, -0.2, 0.4, 0, 0, 0, 0.3, 0.05, 0.3); L.add(box, '#ffd98c', 0, 0.03, 0.4, 0, 0, 0, 0.21, 0.4, 0.21); }
    else { K.add(box, '#3b3150', 0, -0.22, 0.05, 0, 0, 0, 0.07, 0.07, 0.5).add(box, '#4a3f62', 0, -0.2, -0.02, 0, 0, 0, 0.16, 0.5, 0.12).add(cyl(0.07, 0.04, 6), '#3b3150', 0, -0.15, 0.28, 0.5, 0, 0, 1, 0.55, 1).add(cyl(0.15, 0.08, 6), '#3b3150', 0, 0.12, 0.4, 0, 0, 0, 1, 0.14, 1); L.add(cone, '#b7ff8a', 0, 0.36, 0.4, 0, 0, 0, 0.12, 0.4, 0.12).add(cone, '#eaffd6', 0, 0.3, 0.4, 0, 0, 0, 0.07, 0.24, 0.07); }
    halo.push([t.x + t.nx * 0.45, t.y + 0.1, t.z + t.nz * 0.45, GLOW[g ? 0 : 1]]);
  }
  function halos(scene, list) {
    (scene.userData.lamps = scene.userData.lamps || []).push(...list.map((h) => ({ x: h[0], y: h[1], z: h[2], c: h[3], s: h[4] || 1 })));
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(list.flatMap((h) => h.slice(0, 3)), 3)); g.setAttribute('color', new T3.Float32BufferAttribute(list.flatMap((h) => [h[3].r * 0.55, h[3].g * 0.55, h[3].b * 0.55]), 3));
    scene.add(new T3.Points(g, lampLit(new T3.PointsMaterial({ size: 2.6, map: dotTexture(), vertexColors: true, blending: T3.AdditiveBlending, transparent: true, depthWrite: false }), 'lamp-halo')));
  }

  // The level below: floors, ramps, walls and ceilings drawn straight from the tunnel map
  function* buildTunnels(scene, world) {
    const u = world.under, r = rng(23), wide = world.w * 2, long = world.l * 2, F = DEEP.floor, C = DEEP.roof, lamps = [], halo = [];
    yield; for (const t of u.lamps) lamps.push(lampOf(t));
    const day = world.ceil ? null : (x, y) => Math.max(0, 1 + y / 4.5) * 1.3;      // daylight falls down the forest ramps
    const K = new Kit(0.08), M = new Kit(0.1), L = new Kit(), inRamp = (x, z) => { const i = Math.floor(z + world.l) * wide + Math.floor(x + world.w); return u.ramps[u.which[i]]; };
    const glow = bakedLight(world, lamps, () => 0.45); const down = (x, y, z) => (inRamp(x, z) || inRamp(x - 0.5, z) || inRamp(x + 0.5, z) || inRamp(x, z - 0.5) || inRamp(x, z + 0.5) ? day(x, y) * 0.8 : 0), lighter = (from) => (x, y, z, n) => { const v = from(x, y, z, n), d = down(x, y, z); return d ? [v[0] + d, v[1] + d, v[2] + d] : v; }; K.light = day ? Object.assign(lighter(glow), { calm: lighter(glow.calm), lamps: glow.lamps, form: glow.form }) : glow; M.light = K.light;
    const mix = (a, b) => { const A = new T3.Color(a), B = new T3.Color(b); return (c, x, y, z) => c.copy(A).lerp(B, biome(z)); };
    const soil = mix('#a07c58', '#746a90'), rock = mix('#94714f', '#6b6288'), top = mix('#6f563f', '#4d4664'), stone = mix('#c09c75', '#958cae'), wood = mix('#8a5c34', '#5d5474');
    const quad = (a, b, c, d, paint) => { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); K.base = null; K.add(g, paint); };
    const height = (q, x, z) => F * Math.max(0, Math.min(1, ((q.along === 'x' ? x : z) - q.start) * q.s / DEEP.len));
    yield; for (let j = 0; j < long; j++) for (let i = 0; i < wide; i++) { if (i === 0) yield;
      const k = u.map[j * wide + i]; if (!k) continue;
      const x = i - world.w, z = j - world.l, q = k > 1 ? u.ramps[u.which[j * wide + i]] : null, h = (a, b) => (q ? height(q, a, b) : F);
      quad([x, h(x, z), z], [x, h(x, z + 1), z + 1], [x + 1, h(x + 1, z + 1), z + 1], [x + 1, h(x + 1, z), z], soil);
      if (k !== 2) quad([x, C, z], [x + 1, C, z], [x + 1, C, z + 1], [x, C, z + 1], top);
      for (const [dx, dz, ax, az, bx, bz] of [[1, 0, x + 1, z, x + 1, z + 1], [-1, 0, x, z + 1, x, z], [0, 1, x + 1, z + 1, x, z + 1], [0, -1, x, z, x + 1, z]]) {
        const m = u.map[(j + dz) * wide + i + dx], roof = k === 2 ? 0 : C;
        if (!m) {
          const la = h(ax, az), lb = h(bx, bz), ma = (la + roof) / 2, mb = (lb + roof) / 2;
          quad([ax, la, az], [bx, lb, bz], [bx, mb, bz], [ax, ma, az], rock); quad([ax, ma, az], [bx, mb, bz], [bx, roof, bz], [ax, roof, az], rock);
          if (k === 1 && r() < 0.3) K.add(box, stone, x + 0.5 + dx * 0.5, F + 0.4 + r() * 2.8, z + 0.5 + dz * 0.5, 0, 0, 0, dx ? 0.14 : 0.5 + r() * 0.4, 0.3, dz ? 0.14 : 0.5 + r() * 0.4);
        } else if (k === 2 && m !== 2) quad([ax, C, az], [bx, C, bz], [bx, 0, bz], [ax, 0, az], rock);
      }
      if (k === 1 && r() < 0.012) { if (z < 0) L.at(x + 0.5, F, z + 0.5).add(cone, r() < 0.5 ? '#7fd4ff' : '#ff7a6b', 0, 0.2, 0, 0.3, 0, 0.2, 0.09, 0.45, 0.09).add(cone, '#7fd4ff', 0.18, 0.12, 0.1, -0.3, 0, -0.4, 0.07, 0.3, 0.07); else M.at(x + 0.5, F, z + 0.5).add(ball, BONE, 0, 0.13, 0, 0, 0, 0, 0.17).add(rod, BONE, 0.3, 0.05, 0.1, 0, r() * 3, 1.57, 0.035, 0.5, 0.035); }
    }
    K.base = M.base = null;
    // Curbs, a frame over the covered part and a pair of lamps make every mouth easy to spot
    yield; for (const q of u.ramps) {
      const [x0, x1, z0, z1] = q.open, X = q.along === 'x', far = q.s > 0 ? (X ? x1 : z1) : (X ? x0 : z0), near = q.start, mid = X ? (z0 + z1) / 2 : (x0 + x1) / 2, put = (a, b) => (X ? [a, b] : [b, a]);
      for (const s of [-1, 1]) { const [px, pz] = put(near - q.s * 0.05, mid + s * 1.72), y = world.ground(px, pz), g = pz < 0; SURF.K.at(px, y, pz).add(box, g ? WOOD : '#4a4163', 0, 0.8, 0, 0, 0, 0, 0.26, 1.7, 0.26); SURF.L.at(px, y, pz).add(orb, g ? '#ffd98c' : '#b7ff8a', 0, 1.82, 0, 0, 0, 0, 0.17); halo.push([px, y + 1.82, pz, GLOW[g ? 0 : 1]]); }
      for (const s of [-1, 1]) { const [px, pz] = put(far, mid + s * 1.4), low = height(q, px, pz); M.add(box, wood, px, (low + C) / 2, pz, 0, 0, 0, 0.24, C - low, 0.24); }
      const [bx, bz] = put(far, mid); M.add(box, wood, bx, C - 0.1, bz, 0, 0, 0, X ? 0.3 : 3, 0.28, X ? 3 : 0.3);
    }
    yield; for (const c of world.list) if (c.kind === 'curb') { const g = c.z < 0; SURF.K.at(c.x, world.ground(c.x, c.z), c.z).add(box, g ? '#b9a88c' : '#6f6788', 0, 0.4, 0, 0, 0, 0, c.hx * 2 + 0.06, 1.0, c.hz * 2 + 0.06).add(box, g ? '#d8c8a8' : '#8a82a4', 0, 0.96, 0, 0, 0, 0, c.hx * 2 + 0.16, 0.12, c.hz * 2 + 0.16); }
    yield; for (const t of u.lamps) lampArt(M, L, t, halo);
    scene.add(new T3.Mesh(K.geo(), grain(world.id === 'forest' ? 'rock' : 'mason')), new T3.Mesh(M.geo(), built), new T3.Mesh(L.geo(), lit));
    const sm = new T3.Mesh(SURF.K.geo(), built); sm.castShadow = sm.receiveShadow = true; scene.add(sm, new T3.Mesh(SURF.L.geo(), lit));
    SURF.K = new Kit(0.12); SURF.L = new Kit(); halos(scene, halo);
  }
  const SURF = { K: new Kit(0.12), L: new Kit() };
  const lump = new T3.DodecahedronGeometry(1);
  const ART = {
    boulder(K, L, o, r) {
      const b = biome(o.z), c = '#' + new T3.Color('#a3a69c').lerp(new T3.Color('#6a6284'), b).getHexString();
      K.at(o.x, o.y0, o.z, r() * 6).add(lump, c, 0, o.h * 0.42, 0, r() * 0.4, r() * 3, 0, o.r * 1.12, o.h * 0.62, o.r * 1.12).add(lump, c, o.r * 0.5, 0.3, o.r * 0.6, r(), r(), 0, 0.5).add(lump, b < 0.5 ? '#6fae4c' : '#5a4872', 0, o.h * 0.88, 0, 0, r(), 0, o.r * 0.62, 0.28, o.r * 0.62);
    },
    house(K, L, o, r, gnome) {
      const f = o.z < 0 ? 0 : Math.PI;                    // doors face the forest
      K.at(o.x, o.y0, o.z, f); L.at(o.x, o.y0, o.z, f);
      if (gnome) {
        K.add(box, '#f3e4c4', 0, 1.6, 0, 0, 0, 0, 6, 3.2, 6);
        for (const x of [-2.9, 2.9]) for (const z of [-2.9, 2.9]) K.add(box, WOOD, x, 1.6, z, 0, 0, 0, 0.35, 3.2, 0.35);
        K.add(box, WOOD, 0, 3.05, 0, 0, 0, 0, 6.15, 0.25, 6.15).add(box, WOOD, 0, 0.12, 0, 0, 0, 0, 6.15, 0.25, 6.15);
        const cap = new T3.SphereGeometry(1, 14, 7, 0, 6.283, 0, 1.5);
        K.add(cap, '#d63a34', 0, 2.9, 0, 0, 0, 0, 5, 3.7, 5).add(cyl(4.99, 3.3, 14), '#f7ead2', 0, 2.9, 0, 0, 0, 0, 1, 0.62, 1);
        for (let i = 0; i < 11; i++) { const a = i * 2.4, t = 0.35 + (i % 4) * 0.28; K.add(ball, '#fffaf0', Math.sin(a) * Math.sin(t) * 5, 2.9 + Math.cos(t) * 3.7, Math.cos(a) * Math.sin(t) * 5, 0, a, 0, 0.55, 0.3, 0.55); }
        K.add(rod, '#8b8f98', 2, 6, -1, 0, 0, 0, 0.35, 1.8, 0.35);
        K.add(box, '#3f8fc7', 0, 1.1, 3.06, 0, 0, 0, 1.3, 2.2, 0.12).add(ball, GOLD, 0.4, 1.1, 3.16, 0, 0, 0, 0.08);
        for (const x of [-1.9, 1.9]) { L.add(box, '#ffd77a', x, 1.7, 3.02, 0, 0, 0, 0.95, 0.95, 0.08); K.add(box, WOOD, x, 1.7, 3.08, 0, 0, 0, 0.08, 1, 0.08).add(box, WOOD, x, 1.7, 3.08, 0, 0, 0, 1, 0.08, 0.08); }
        for (const x of [-3.02, 3.02]) L.add(box, '#ffd77a', x, 1.7, 0, 0, 0, 0, 0.08, 0.95, 1.2);
      } else {
        K.add(box, '#6d6680', 0, 1.9, 0, 0, 0, 0, 5.7, 3.8, 5.7).add(box, '#565069', 0, 0.2, 0, 0, 0, 0, 6.1, 0.4, 6.1).add(box, '#565069', 0, 3.9, 0, 0, 0, 0, 6.3, 0.35, 6.3);
        K.add(new T3.ConeGeometry(1, 1, 4), '#47316b', 0, 5, 0, 0, Math.PI / 4, 0, 4.5, 2, 4.5).add(box, BONE, 0, 6.5, 0, 0, 0, 0, 0.16, 1.2, 0.16).add(box, BONE, 0, 6.7, 0, 0, 0, 0, 0.7, 0.16, 0.16);
        for (const x of [-2.4, -1.2, 1.2, 2.4]) K.add(rod, '#8d86a0', x, 2, 2.95, 0, 0, 0, 0.22, 3.6, 0.22);
        K.add(box, '#1c132c', 0, 1.3, 2.86, 0, 0, 0, 1.6, 2.6, 0.1); L.add(box, '#4f9a2c', 0, 1.2, 2.9, 0, 0, 0, 1.05, 2.1, 0.06);
        for (const x of [-2.9, 2.9]) L.add(box, '#7de04a', x, 2.1, 0, 0, 0, 0, 0.08, 1.2, 0.5);
        K.add(ball, BONE, 0, 3.2, 3.05, 0, 0, 0, 0.36).add(box, BONE, 0, 2.9, 3.12, 0, 0, 0, 0.36, 0.2, 0.3); for (const s of [-1, 1]) L.add(ball, '#a6ff66', s * 0.14, 3.24, 3.36, 0, 0, 0, 0.08);
      }
    },
    well(K, L, o, r, gnome) {
      K.at(o.x, o.y0, o.z); L.at(o.x, o.y0, o.z);
      if (gnome) {
        K.add(cyl(1.5, 1.5, 10), '#a7adb5', 0, 0.55, 0, 0, 0, 0, 1, 1.1, 1).add(cyl(1.25, 1.25, 10), '#2b6c94', 0, 1.02, 0, 0, 0, 0, 1, 0.2, 1);
        for (const x of [-1.25, 1.25]) K.add(rod, WOOD, x, 1.6, 0, 0, 0, 0, 0.09, 2.2, 0.09);
        K.add(new T3.ConeGeometry(1, 1, 4), '#d63a34', 0, 3.05, 0, 0, Math.PI / 4, 0, 1.9, 1, 1.5);
      } else {
        K.add(new T3.SphereGeometry(1, 10, 6), '#2a2436', 0, 0.6, 0, 0, 0, 0, 1.5, 0.75, 1.5).add(ring, '#443b57', 0, 1.02, 0, Math.PI / 2, 0, 0, 1.3);
        L.add(cyl(1.18, 1.18, 10), '#79e83f', 0, 1.04, 0, 0, 0, 0, 1, 0.08, 1); for (let i = 0; i < 6; i++) L.add(ball, '#b6ff80', Math.sin(i * 2) * 0.7, 1.1, Math.cos(i * 2.6) * 0.7, 0, 0, 0, 0.09 + (i % 3) * 0.05);
      }
    },
    fence(K, L, o, r, gnome) {
      K.at(o.x, o.y0, o.z); const n = Math.round(o.hx * 2 / 0.55);
      for (let i = 0; i <= n; i++) {
        const x = -o.hx + i * (o.hx * 2 / n);
        if (gnome) K.add(box, i % 2 ? '#f7f1e2' : '#9ed6f5', x, 0.5, 0, 0, 0, 0, 0.3, 1.0, 0.08).add(cone, i % 2 ? '#f7f1e2' : '#9ed6f5', x, 1.08, 0, 0, Math.PI / 4, 0, 0.21, 0.18, 0.06);
        else K.add(rod, '#332a45', x, 0.55, 0, 0, 0, (r() - 0.5) * 0.12, 0.045, 1.1, 0.045).add(cone, '#8d86a0', x, 1.17, 0, 0, 0, 0, 0.08, 0.2, 0.08);
      }
      for (const y of [0.35, 0.85]) K.add(box, gnome ? '#e7dcc4' : '#332a45', 0, y, 0.05, 0, 0, 0, o.hx * 2, 0.1, 0.07);
    },
    prop(K, L, o, r, gnome) {
      K.at(o.x, o.y0, o.z, r() * 0.8 - 0.4); L.at(o.x, o.y0, o.z);
      if (gnome) {
        if (r() < 0.55) { K.add(cyl(0.45, 0.45, 9), '#a0693a', 0, 0.52, 0, 0, 0, 0, 1, 1.04, 1).add(cyl(0.56, 0.56, 9), '#a0693a', 0, 0.52, 0, 0, 0, 0, 1, 0.5, 1); for (const y of [0.22, 0.82]) K.add(cyl(0.57, 0.57, 9), '#5d6470', 0, y, 0, 0, 0, 0, 1, 0.08, 1); }
        else { K.add(cyl(0.2, 0.32, 8), '#fbf0da', 0, 0.52, 0, 0, 0, 0, 1, 1.04, 1).add(dome, r() < 0.5 ? '#4aa6dd' : '#d63a34', 0, 0.6, 0, 0, 0, 0, 0.62, 0.5, 0.62).add(cyl(0.623, 0.34, 12), '#efe2c4', 0, 0.575, 0, 0, 0, 0, 1, 0.07, 1); for (let i = 0; i < 5; i++) K.add(ball, '#ffffff', Math.sin(i * 1.3) * 0.38, 0.92, Math.cos(i * 1.3) * 0.38, 0, 0, 0, 0.08); }
      } else {
        const g = r() < 0.5 ? '#857e99' : '#726b88', t = (r() - 0.5) * 0.22;
        K.add(box, g, 0, 0.45, 0, 0, 0, t, 0.95, 0.9, 0.24).add(rod, g, -t * 0.9, 0.88, 0, Math.PI / 2, 0, 0, 0.475, 0.24, 0.3).add(box, '#4b4260', 0, 0.06, -0.3, 0, 0, 0, 1.0, 0.16, 1.1);
        K.add(box, '#4a4360', 0, 0.62, 0.13, 0, 0, t, 0.08, 0.42, 0.02).add(box, '#4a4360', 0, 0.7, 0.13, 0, 0, t, 0.3, 0.08, 0.02);
        if (r() < 0.5) { K.add(cyl(0.07, 0.09, 6), '#efe8d2', 0.62, 0.12, 0.1, 0, 0, 0, 1, 0.24, 1); L.add(cone, '#a6ff66', 0.62, 0.32, 0.1, 0, 0, 0, 0.05, 0.16, 0.05); }
      }
    },
    rock(K, L, o, r) {
      const b = biome(o.z), c = '#' + new T3.Color('#a3a69c').lerp(new T3.Color('#6a6284'), b).getHexString();
      K.at(o.x, o.y0, o.z).add(box, c, 0, o.h / 2 - 0.2, 0, 0, 0, 0, o.hx * 2, o.h + 0.4, o.hz * 2);
      K.add(box, b < 0.5 ? '#7fbf55' : '#63517c', 0, o.h - 0.04, 0, 0, 0, 0, o.hx * 2 + 0.06, 0.1, o.hz * 2 + 0.06);
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(); K.add(new T3.DodecahedronGeometry(1), c, Math.sin(a) * o.hx, 0.2 + r() * 0.5, Math.cos(a) * o.hz, r() * 3, r() * 3, 0, 0.35 + r() * 0.3); }
    },
    log(K, L, o, r, gnome) {
      K.at(o.x, o.y0, o.z).add(cyl(0.9, 1.05, 10), gnome ? '#84603a' : '#463a52', 0, 0.48, 0, 0, 0, 0, 1, 1.0, 1).add(cyl(0.75, 0.75, 10), gnome ? '#e0c08a' : '#8a7c96', 0, 0.99, 0, 0, 0, 0, 1, 0.03, 1);
      for (let i = 0; i < 5; i++) K.add(cone, gnome ? '#6e4e2e' : '#3a3046', Math.sin(i * 1.26) * 1.05, 0.12, Math.cos(i * 1.26) * 1.05, 0, 0, 0, 0.25, 0.5, 0.25);
    },
    tree(K, L, o, r, gnome) {
      const s = 0.85 + r() * 0.4, R = o.r, turned = r() * 6;
      K.at(o.x, o.y0, o.z, turned);
      if (gnome) {
        K.add(cyl(0.3, 0.48, 7), '#7d5636', 0, 1.7, 0, 0, 0, 0, 1, 3.6, 1);
        const h = ['#3f8a3c', '#4c9a42', '#5aa648'][Math.floor(r() * 3)]; for (let i = 0; i < 3; i++) K.add(lump, h, Math.sin(i * 2.1) * R * 0.32, 0.55 + i * 0.75, Math.cos(i * 2.1) * R * 0.32, i, i * 2, 0, R * (1.12 - i * 0.1), 0.85, R * (1.12 - i * 0.1));
        if (r() < 0.55) { const g = r() < 0.5 ? '#4f9a45' : '#64ad4c'; for (let i = 0; i < 3; i++) K.add(cone, g, 0, (3.3 + i * 1.5) * s, 0, 0, i, 0, (2.1 - i * 0.5) * s, 2.5 * s, (2.1 - i * 0.5) * s); }
        else { const g = r() < 0.25 ? '#e8963c' : '#6fb84a'; for (let i = 0; i < 4; i++) K.add(ball, g, Math.sin(i * 2.1) * 0.95 * s, (4 + (i % 3) * 0.75) * s, Math.cos(i * 2.1) * 0.95 * s, i, i, 0, 1.45 * s); }
      } else {
        // Bare and twisted: every limb starts where another one ends, and brambles choke the base
        const bark = ['#54436a', '#4a3b5c', '#5d4b70'][Math.floor(r() * 3)], thorn = '#77658e', far = o.kind !== 'tree', j = (k) => (r() - 0.5) * k, spine = [V(0, -0.15, 0)], tall = (4.1 + r() * 1.5) * s, lean = r() * 6.28, drift = 0.25 + r() * 0.35;
        for (let i = 1; i <= 5; i++) spine.push(V(Math.sin(lean) * drift * (i / 5) ** 1.5 + Math.sin(i * 2.1 + lean) * 0.13 + j(0.1), tall * i / 5, Math.cos(lean) * drift * (i / 5) ** 1.5 + Math.cos(i * 2.1 + lean) * 0.13 + j(0.1)));
        const girth = [0.44, 0.31, 0.25, 0.2, 0.15, 0.09];
        for (let i = 0; i < 5; i++) K.limb(bark, spine[i], spine[i + 1].clone().addScaledVector(spine[i + 1].clone().sub(spine[i]), 0.05), girth[i], girth[i + 1], 6);
        const grow = (from, dir, len, thick, depth) => {              // clawing outward, then up
          const mid = from.clone().addScaledVector(dir, len * 0.5), up = dir.clone().add(V(j(0.7), 0.75 + r() * 0.4, j(0.7))).normalize(), tip = mid.clone().addScaledVector(up, len * 0.55);
          K.limb(bark, from, mid, thick, thick * 0.7, 5).limb(bark, mid, tip, thick * 0.72, thick * (depth ? 0.42 : 0.12), 4);
          if (depth && !far) { grow(tip, up.clone().add(V(j(1.3), 0.1 + j(0.5), j(1.3))).normalize(), len * 0.55, thick * 0.42, 0); grow(mid, dir.clone().add(V(j(1.5), 0.25, j(1.5))).normalize(), len * 0.5, thick * 0.46, 0); }
        };
        for (let i = 0; i < 5; i++) {
          const n = 2 + (i % 4), f = r() * 0.8, at = spine[Math.min(5, n)].clone().lerp(spine[Math.min(5, n + 1)], n >= 5 ? 0 : f), a = i * 2.4 + lean + j(0.6);
          grow(at, V(Math.sin(a), 0.22 + r() * 0.3, Math.cos(a)).normalize(), (1.75 - i * 0.16) * s, 0.13 - i * 0.012, 1);
        }
        if (!far) for (let i = 0; i < 5; i++) { const a = i * 1.257 + lean + j(0.4), k = R * (0.95 + r() * 0.3), knee = V(Math.sin(a) * k * 0.5, 0.2 + r() * 0.14, Math.cos(a) * k * 0.5); K.limb(bark, V(0, 0.5, 0), knee, 0.24, 0.15, 5).limb(bark, knee, V(Math.sin(a) * k, -0.12, Math.cos(a) * k), 0.155, 0.06, 5); }
        const bush = ['#4b3a63', '#43345a', '#54426d'][Math.floor(r() * 3)];
        if (!o.wild) for (let i = 0; i < 3; i++) K.add(lump, bush, Math.sin(i * 2.1 + lean) * R * 0.34, 0.42 + i * 0.52, Math.cos(i * 2.1 + lean) * R * 0.34, i, i * 2, 0, R * (0.92 - i * 0.13), 0.66, R * (0.92 - i * 0.13));
        if (!far) for (let i = 0; i < 7; i++) {                       // low briars looping over each other around the base
          const a = i * 0.9 + lean + j(0.4), turn = (i % 2 ? 1 : -1) * (1.7 + r() * 0.9), top = 0.35 + (i % 4) * 0.3 + r() * 0.25, P = (t) => { const w = a + turn * t, k = R * (0.98 + 0.2 * Math.sin(t * Math.PI) - 0.25 * t * (i % 3 === 0 ? 1 : 0)); return V(Math.sin(w) * k, -0.1 + Math.sin(t * Math.PI) * top + 0.09 * Math.sin(t * 11 + i), Math.cos(w) * k); };
          for (let q = 0; q < 6; q++) { const u = P(q / 6), v = P((q + 1) / 6), m = u.clone().lerp(v, 0.5), out = V(m.x, 0.25 + j(1.3), m.z).normalize(); K.limb(thorn, u, v, 0.042, 0.038, 3).limb('#a897bd', m, m.clone().addScaledVector(out, 0.17 + r() * 0.08), 0.028, 0.002, 3); }
        }
        if (r() < 0.3) { L.at(o.x, o.y0, o.z, turned); const a = r() * 6.28, up = spine[2].y - spine[1].y; for (let i = 0; i < 3; i++) { const t = 0.25 - i * 0.17, n = spine[t > 0 ? 1 : 3].clone().lerp(spine[2], 1 - Math.abs(t) / up), q = girth[2] * 0.9; L.add(ball, '#9bff5a', n.x + Math.sin(a) * q, n.y, n.z + Math.cos(a) * q, 0, a, 0, 0.09 - i * 0.015, 0.035, 0.09 - i * 0.015); } }      // glowing fungus on the trunk
      }
    },
  };


  // The castle: warm stone and blue banners on the gnome side, cold stone and purple on the undead side
  // Everything mapart.js needs to draw more maps; it adds them to MAPART by id
  // Makes the look of a map, a little at a time: first a list of everything it is made of, then piece by piece
  // ---- Things at a base that belong to whoever fights there: cloth, crests and the color of its lamps
  // slot: a color that gnomes and ghouls already have here, and that the others bring themselves
  const slot = (name, gnome, ghoul) => ({ slot: name, own: [gnome, ghoul] });
  // A crest on a wall. was: how it looks for gnomes and ghouls
  function crest(K, x, y, z, s, was, tone) { const e = { was, x, y, z, s, tone, base: K.base && K.base.clone(), light: K.light, up: K.up }; if (Kit.dress) Kit.dress.push(e); else was(K); }
  const HUES = { cloth: [0, 0, '#4f9a3c', '#ee842a', '#8a2320'], trim: [0, 0, '#ff9ad6', '#e0b040', '#d9b45a'], stud: [0, 0, '#ffe3f2', '#ffd84a', '#e9e2c4'] };
  const LAMPS = { on: { value: new T3.Vector2() }, a: { value: new T3.Color() }, b: { value: new T3.Color() } };
  SHADE.lampOn = LAMPS.on; SHADE.lampA = LAMPS.a; SHADE.lampB = LAMPS.b;
  function lampLit(m, key) {
    m.customProgramCacheKey = () => key; m.onBeforeCompile = (q) => {
      q.uniforms.lampOn = LAMPS.on; q.uniforms.lampA = LAMPS.a; q.uniforms.lampB = LAMPS.b;
      q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSide;').replace('#include <project_vertex>', '#include <project_vertex>\nvSide=(modelMatrix*vec4(transformed,1.)).z;');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSide; uniform vec2 lampOn; uniform vec3 lampA, lampB;').replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 q=diffuseColor.rgb; float hi=max(q.r,max(q.g,q.b)), lo=min(q.r,min(q.g,q.b)), sat=hi>0.?clamp((hi-lo)/hi*1.2,0.,1.):0.;
          if(vSide<0.&&lampOn.x>.5&&q.r>=q.g&&q.g>=q.b) diffuseColor.rgb=mix(vec3(1.),lampA,sat)*hi; if(vSide>=0.&&lampOn.y>.5&&q.g>q.r&&q.g>q.b) diffuseColor.rgb=mix(vec3(1.),lampB,sat)*hi; }`);
    }; return m;
  }
  // ---- Lamplight in the air. Once a map is drawn, this works out how much light from its lamps reaches every cubic meter of it, from which side, and how open that spot
  // is to the sky. Walls and roofs are in the way. Whoever walks there is lit accordingly, and so is the map itself. Done a little at a time; the result: { A, B, o, n, ... }
  const LIT_REACH = 9.5;
  function* lightGrid(world, lamps) {
    const deep = world.ceil > 0, x0 = -world.w - 3, z0 = -world.l - 3, y0 = world.under ? -5 : world.abyss || world.id === 'mountain' ? -3 : world.stage ? -2 : -1, y1 = deep ? world.ceil + 0.5 : world.id === 'harbor' || world.id === 'castle' || world.id === 'manor' || world.id === 'mountain' ? 13 : 10, nx = Math.ceil((world.w + 3) * 2), nz = Math.ceil((world.l + 3) * 2), ny = Math.ceil(y1 - y0), N = nx * ny * nz;
    const L = new Float32Array(N * 3), D = new Float32Array(N * 3), W = new Float32Array(N), at = (i, j, k) => (k * ny + j) * nx + i, ray = occlusion(world), solid = new Uint8Array(N), merged = [];
    for (const q of lamps) { const m = merged.find((o) => Math.hypot(o.x - q.x, o.y - q.y, o.z - q.z) < 1); if (m) m.s = Math.min(1.5, m.s + q.s * 0.35); else merged.push({ ...q }); }
    let seen = 0; for (const c of world.list) { if (++seen % 60 === 0) yield; for (let k = Math.max(0, Math.ceil(c.z0 - z0 - 0.5)); k < nz && z0 + k + 0.5 < c.z1; k++) for (let j = Math.max(0, Math.ceil(c.bot - y0 - 0.5)); j < ny && y0 + j + 0.5 < c.top; j++) for (let i = Math.max(0, Math.ceil(c.x0 - x0 - 0.5)); i < nx && x0 + i + 0.5 < c.x1; i++) if (c.shape !== 'cyl' || Math.hypot(x0 + i + 0.5 - c.x, z0 + k + 0.5 - c.z) < c.r) solid[at(i, j, k)] = 1; }
    yield;
    for (const t of merged) {
      const l = { t, block: null }, R = LIT_REACH; for (let k = Math.max(0, Math.floor(t.z - R - z0)); k < nz && z0 + k < t.z + R; k++) { if (k % 3 === 0) yield; for (let j = Math.max(0, Math.floor(t.y - R - y0)); j < ny && y0 + j < t.y + R; j++) for (let i = Math.max(0, Math.floor(t.x - R - x0)); i < nx && x0 + i < t.x + R; i++) {
        const o = at(i, j, k); if (solid[o]) continue; const x = x0 + i + 0.5, y = y0 + j + 0.5, z = z0 + k + 0.5, dx = t.x - x, dy = t.y - y, dz = t.z - z, d = Math.hypot(dx, dy, dz); if (d > R || (d > 1.2 && ray(l, x, y, z))) continue;
        const q = 1 - d / R, v = t.s * q * q / (0.35 + d * 0.3); L[o * 3] += t.c.r * v; L[o * 3 + 1] += t.c.g * v; L[o * 3 + 2] += t.c.b * v; W[o] += v; const u = v / Math.max(d, 1.2); D[o * 3] += dx * u; D[o * 3 + 1] += dy * u; D[o * 3 + 2] += dz * u;
      } }
    }
    // How open each place is to the sky, at every second meter
    const S = new Float32Array(N).fill(1), up = [[0, 1, 0], [0.75, 0.66, 0], [-0.75, 0.66, 0], [0, 0.66, 0.75], [0, 0.66, -0.75], [0.6, 0.5, 0.6], [-0.6, 0.5, -0.6], [0.6, 0.5, -0.6], [-0.6, 0.5, 0.6]];
    if (!deep) { const mx = (nx >> 1) + 1, my = (ny >> 1) + 1, mz = (nz >> 1) + 1, M = new Float32Array(mx * my * mz); for (let k = 0; k < mz; k++) { for (let j = 0; j < my; j++) for (let i = 0; i < mx; i++) { const x = x0 + i * 2 + 0.5, y = y0 + j * 2 + 0.5, z = z0 + k * 2 + 0.5; let n = 0; if (y < -0.4) { M[(k * my + j) * mx + i] = 1; continue; } for (const q of up) if (world.segHit(x, y, z, x + q[0] * 16, y + q[1] * 16, z + q[2] * 16) < 0) n++; M[(k * my + j) * mx + i] = n / up.length; } yield; }
      for (let k = 0; k < nz; k++) { if (k % 8 === 0) yield; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = i >> 1, b = j >> 1, c = k >> 1, u = (i & 1) / 2, v = (j & 1) / 2, w = (k & 1) / 2, g = (p, q, r) => M[((c + r) * my + b + q) * mx + a + p]; S[at(i, j, k)] = ((g(0, 0, 0) * (1 - u) + g(1, 0, 0) * u) * (1 - v) + (g(0, 1, 0) * (1 - u) + g(1, 1, 0) * u) * v) * (1 - w) + ((g(0, 0, 1) * (1 - u) + g(1, 0, 1) * u) * (1 - v) + (g(0, 1, 1) * (1 - u) + g(1, 1, 1) * u) * v) * w; } } }
    yield; const A = new Uint8Array(N * 4), B = new Uint8Array(N * 4).fill(128), near = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (let k = 0; k < nz; k++) { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const o = at(i, j, k); let r = L[o * 3], g = L[o * 3 + 1], b = L[o * 3 + 2], dx = D[o * 3], dy = D[o * 3 + 1], dz = D[o * 3 + 2], w = W[o], s = S[o];
      if (solid[o]) { let n = 0, s2 = 0; for (const [p, q, t] of near) { const I = i + p, J = j + q, K = k + t; if (I < 0 || J < 0 || K < 0 || I >= nx || J >= ny || K >= nz) continue; const m = at(I, J, K); if (solid[m]) continue; n++; r += L[m * 3]; g += L[m * 3 + 1]; b += L[m * 3 + 2]; dx += D[m * 3]; dy += D[m * 3 + 1]; dz += D[m * 3 + 2]; w += W[m]; s2 += S[m]; } if (n) { r /= n; g /= n; b /= n; dx /= n; dy /= n; dz /= n; w /= n; s = s2 / n; } }
      const q = o * 4; A[q] = Math.min(255, Math.sqrt(r / 2) * 255); A[q + 1] = Math.min(255, Math.sqrt(g / 2) * 255); A[q + 2] = Math.min(255, Math.sqrt(b / 2) * 255); A[q + 3] = s * 255; if (w > 1e-4) { B[q] = 128 + dx / w * 126; B[q + 1] = 128 + dy / w * 126; B[q + 2] = 128 + dz / w * 126; }
    } if (k % 8 === 0) yield; }
    const tex = (d) => { const t = new T3.Data3DTexture(d, nx, ny, nz); t.minFilter = t.magFilter = T3.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
    return { A: tex(A), B: tex(B), a: A, b: B, o: new T3.Vector3(x0, y0, z0), n: [nx, ny, nz], s: new T3.Vector3(1 / nx, 1 / ny, 1 / nz) };
  }
  const lampFlame = lampLit(new T3.MeshBasicMaterial({ vertexColors: true, fog: true }), 'lamp-flame');
  function toadstool(K, x, y, z, s, tone) {
    const d = tone ? 0.9 : 0.4; K.add(cyl(0.6, 1, 9), tone || '#fbeed2', x, y - s * 0.4, z, 0, 0, 0, s * 0.36, s * 0.9, s * 0.36 * d).add(dome, tone || '#dc3a32', x, y, z, 0, 0, 0, s, s * 0.85, s * d);
    if (!tone) for (const [a, b, q] of [[0, 0.5, 0.2], [-0.5, 0.25, 0.14], [0.52, 0.28, 0.14], [0.2, 0.15, 0.1], [-0.2, 0.1, 0.09]]) K.add(ball, '#fffaf0', x + a * s, y + b * s, z + s * d * Math.sqrt(Math.max(0, 1 - a * a - b * b * 1.4)), 0, 0, 0, q * s, q * s * 0.9, 0.04 * s);
  }
  const onRoof = (K) => { K.up = true; return K; };          // its pieces belong to the roof, which the watching camera takes off
  function dressing(list, kinds, up) {
    const D = new Kit(0.08, true), part = Kit.part, planes = Kit.planes; Kit.planes = new Map(); Kit.planes.wide = new Map(); const own = (k) => kinds[k] === k;
    for (const e of list) { if (up !== undefined && !e.up !== !up) continue;
      D.base = e.base || null; D.light = e.light || null; Kit.part = !!e.was;          // the plain pieces already had their size set to fit between the others
      if (e.was) { const z = e.base ? new T3.Vector3(e.x, e.y, e.z).applyMatrix4(e.base).z : e.z, side = z < 0 ? 0 : 1, F = root.FOLKART[kinds[side]] || (kinds[side] !== side && { mark: toadstool }); if (F) F.mark(D, e.x, e.y, e.z, e.s, e.tone); else e.was(D); continue; }
      const [a, b] = kinds.map((k, i) => new T3.Color(own(i) ? e.color.own[i] : HUES[e.color.slot][k] || e.color.own[k])); D.add(e.geo, (c, x, y, z) => c.copy(a).lerp(b, biome(z)), e.x, e.y, e.z, e.rx, e.ry, e.rz, e.sx, e.sy, e.sz);
    }
    const g = D.size ? D.geo() : null; Kit.part = part; Kit.planes = planes; return g;
  }
  class MapMaker {
    constructor(world) { this.world = world; this.dress = []; this.g = new T3.Group(); this.list = root.MAPART[world.id](this.g, world); this.jobs = []; this.at = 0; this.planes = new Map(); this.planes.wide = new Map(); }
    // Works until the given time; true once the map is finished
    step(until) {
      const late = () => until !== undefined && performance.now() > until; Kit.part = true; Kit.planes = this.planes; Kit.sand = this.world.id === 'temple';
      try {
        if (this.list) { Kit.later = this.jobs; Kit.dress = this.dress; let n; do n = this.list.next(); while (!n.done && !late()); Kit.later = Kit.dress = null; if (!n.done) return false; this.list = null; }
        const q = this.jobs; while (this.at < q.length) { q[this.at](); q[this.at++] = null; if (late()) break; } if (this.at < q.length) return false;
        if (root.Lightmap && !this.g.userData.lm) { const G = this.wrap || (this.wrap = root.Lightmap.unwrap(this.g, this.world, this.g.userData.lamps || [], root.__bake)); let n; do n = G.next(); while (!n.done && !late()); if (!n.done) return false; this.g.userData.lm = n.value || {}; }
        if (root.Pack && !this.g.userData.blocks) { const G = this.packing || (this.packing = root.Pack.pack(this.g)); let n; do n = G.next(); while (!n.done && !late()); if (!n.done) return false; this.g.userData.blocks = n.value; this.g.userData.sight = new root.Pack.Sight(this.world, n.value); }
        if (!this.g.userData.air) { const G = this.air || (this.air = lightGrid(this.world, this.g.userData.lamps || [])); let n; do n = G.next(); while (!n.done && !late()); if (!n.done) return false; this.g.userData.air = n.value; } return true;
      } finally { Kit.later = Kit.dress = Kit.planes = null; Kit.part = Kit.sand = false; }
    }
  }
  if (root.__manual) root.__bp = bodyParts; root.ViewKit = { hazed, softDisc, onRoof, slot, crest, fist, TEAM, STEEL, tube, coil, band, flatShape, moon, prism, thinRing, wrapRing, buckleRing, engrave, stitch, peaks, buckle, pouch, vial, tome, scroll, knives, strap, ringOf, tatters, GEM, orbKit: gemKit, MapMaker, WOOD, BONE, DARK, GOLD, SCLERA, lump, ring, terrain, diamond, grain, T3, V, Kit, box, ball, bead, orb, cyl, rod, cone, cone12, dome, star, leafShape, flat: built, phong, SHADE, PASSING, lit, biome, bakedLight, lampOf, lampArt, halos, buildTunnels, punch, ART, GLOW, taper, spire, rng };
  // One tier of a fir with snow on it. The snow has the shape of the branches beneath, a little smaller and a little above them, so that it stays on them however they move
  ART.snowy = (K, skirt, green, snow, Y, turn, q, H, much) => K.add(skirt, green, 0, Y, 0, 0, turn, 0, q, H, q).add(skirt, snow, 0, Y + H * 0.5 * (1 - much) + 0.055, 0, 0, turn, 0, q * much + 0.05, H * much, q * much + 0.05);
  { const grow = ART.tree; ART.tree = (K, L, o, r, gnome) => K.sway(o.y0 || 0, 8, 1, () => grow.call(ART, K, L, o, r, gnome)); }
  root.MAPART = {};

  const SKY = new T3.ShaderMaterial({
    uniforms: { f: SHADE.hazeF, sea: { value: 0 } },          // f: 0 day all round, 1 night all round, -1 day on one side and night on the other. sea: open water to the east and west, where no mountains stand
    side: T3.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d; uniform float f,sea;
      float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(vec3(i,1.)),h(vec3(i+vec2(1,0),1.)),f.x),mix(h(vec3(i+vec2(0,1),1.)),h(vec3(i+vec2(1,1),1.)),f.x),f.y);}
      float h1(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
      float zig(float x){float i=floor(x);return mix(h1(i),h1(i+1.),x-i)-.5;}          // a jagged line
      // One range of N mountains round the horizon, each with a sunny and a shaded face and snow on top. a: direction, y: height in the sky, far: how much haze lies before it. out: color, and how solid
      vec4 range(vec2 a,float y,float N,float s,float low,float tall,float far,float u){
        float at=(atan(a.x,a.y)/6.28318+.5)*N,I=floor(at),e=max(fwidth(y),.0005),best=-1.,cover=0.;vec3 day=vec3(0.),nig=day;float deep=0.;
        for(int k=-2;k<3;k++){ float i=mod(I+float(k),N)+s*61.,c=I+float(k)+.5+(h1(i)-.5)*.8,front=h1(i+17.3),dx=(at-c)*6.28318/N,side=sign(dx),w=6.28318*(c/N-.5);vec2 o=vec2(sin(w),cos(w));
          float top=(low+tall*(.3+.7*h1(i+5.1)))*(sea>0.?1.-smoothstep(.45,.74,abs(o.x)):1.);if(top<.012||front<best||abs(dx)*.56>top)continue;
          float q=abs(dx)/top,steep=mix(.62,.95,h1(i+29.*side)),H=top*(1.-q*steep)+top*min(q*5.,1.)*(.11*zig(q*7.+i*3.+side*50.)+.05*zig(q*19.+i+side*9.));if(y>H+e)continue;
          float solid=smoothstep(H+e,H-e,y),down=clamp(1.-y/top,0.,1.),fold=dx/top-down*(.5*zig(down*5.+i)+.22*zig(down*13.+i*2.)),sun=dot(vec2(o.y,-o.x),vec2(.49,-.87))<0.?-1.:1.;
          float lit=smoothstep(-.02,.02,fold*sun),rib=zig(abs(fold)*9.+down*3.+i*7.);lit=clamp(mix(.12,.92,lit)+rib*.5,0.,1.);
          float snow=smoothstep(-.03,.03,.4-down+.34*zig(dx/top*6.+i*5.)+.2*zig(dx/top*17.+i)+(lit-.5)*.1);
          vec3 A=mix(mix(vec3(.5,.55,.68),vec3(.71,.7,.74),lit),mix(vec3(.73,.82,.95),vec3(1.,.985,.96),lit),snow),B=mix(mix(vec3(.2,.16,.34),vec3(.31,.26,.46),lit),mix(vec3(.4,.37,.6),vec3(.7,.68,.9),lit),snow);
          best=front;if(solid<.99&&cover>0.){day=mix(day,A,solid);nig=mix(nig,B,solid);}else{day=A;nig=B;}deep=mix(deep,mix(far,1.,pow(1.-min(y/(low+tall*.6),1.),2.2)),cover>0.?solid:1.);cover=max(cover,solid); }
        return vec4(mix(mix(day,nig,u),mix(vec3(1.,.86,.66),vec3(.42,.36,.55),u),deep),cover); }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.), u=f<0.?smoothstep(-.55,.55,v.z):f;
        vec3 day=mix(vec3(1.,.86,.66),vec3(.36,.68,.93),pow(y,.45)), nig=mix(vec3(.42,.36,.55),vec3(.11,.06,.22),pow(y,.5));
        vec3 c=mix(day,nig,u);
        vec2 q=v.xz/(y+.22)*1.6; float cl=smoothstep(.52,.85,n(q)*.6+n(q*2.3)*.4)*smoothstep(.02,.2,y);
        c=mix(c,mix(vec3(1.,.95,.88),vec3(.35,.24,.5),u),cl*.28);
        float s=dot(v,normalize(vec3(.45,.42,-.8))); c+=vec3(1.,.8,.45)*(smoothstep(.9965,.998,s)+pow(max(s,0.),40.)*.35);
        float m=dot(v,normalize(vec3(-.35,.5,.8))); c=mix(c,vec3(.86,1.,.74),smoothstep(.9945,.9955,m)); c+=vec3(.3,.6,.2)*pow(max(m,0.),30.)*.4;
        float hid=0.; if(y<.285){ vec2 a=normalize(v.xz);vec4 r=range(a,y,17.,1.,.08,.185,.48,u);c=mix(c,r.rgb,r.a);hid=r.a;if(y<.175){r=range(a,y,23.,2.,.04,.12,.28,u);c=mix(c,r.rgb,r.a);hid=max(hid,r.a);}
          float low=1.-smoothstep(-.005,.085,v.y);c=mix(c,mix(vec3(1.,.86,.66),vec3(.42,.36,.55),u),low*low*(3.-2.*low)); }          // mist along the horizon
        c+=u*step(.9985,h(floor(v*140.)))*smoothstep(.1,.4,y)*(1.-cl)*(1.-hid);
        gl_FragColor=vec4(c,1.); }`,
  });

  root.ViewKit.SKY = SKY;

  // ---- Particles -----------------------------------------------------------
  // Soft pictures are worked out here instead of painted on a canvas: some browsers sprinkle noise over whatever a page reads back from one, which shows as specks in every glow
  function pixels(n, q, colors) { const t = new T3.DataTexture(q, n, n); t.magFilter = T3.LinearFilter; t.minFilter = T3.LinearMipmapLinearFilter; t.generateMipmaps = true; if (colors) t.colorSpace = T3.SRGBColorSpace; t.needsUpdate = true; return t; }
  // A white disc that fades outward. stops: [how far out, how solid], from the middle to the edge; from: where the fading starts, in pixels
  function softDisc(n, stops, from = 0, to = n / 2) {
    const q = new Uint8Array(n * n * 4).fill(255); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const d = Math.max(0, Math.min(1, (Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) - from) / (to - from))); let i = 1; while (i < stops.length - 1 && stops[i][0] < d) i++; const [a, u] = stops[i - 1], [b, v] = stops[i]; q[(y * n + x) * 4 + 3] = Math.round(255 * (u + (v - u) * Math.max(0, Math.min(1, (d - a) / (b - a)))));
    } return pixels(n, q);
  }
  function dotTexture() { return softDisc(32, [[0, 1], [0.35, 0.8], [1, 0]]); }
  class Sparks {
    constructor(scene, n) {
      this.n = n; this.i = 0; this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1);
      this.base = new Float32Array(n * 3); this.g = new T3.BufferGeometry();
      this.p = new Float32Array(n * 3).fill(-99); this.c = new Float32Array(n * 3);
      this.g.setAttribute('position', new T3.BufferAttribute(this.p, 3)); this.g.setAttribute('color', new T3.BufferAttribute(this.c, 3));
      this.tex = dotTexture();
      const o = new T3.Points(this.g, new T3.PointsMaterial({ size: 0.3, map: this.tex, vertexColors: true, blending: T3.AdditiveBlending, transparent: true, depthWrite: false }));
      o.frustumCulled = false; scene.add(o); this.col = new T3.Color();
    }
    burst(x, y, z, color, n, sp, life, up) {
      this.col.set(color);
      for (let k = 0; k < n; k++) {
        const i = this.i = (this.i + 1) % this.n, a = Math.random() * 6.283, u = Math.random() * 2 - 1, s = sp * (0.4 + Math.random() * 0.6), h = Math.sqrt(1 - u * u);
        this.p.set([x, y, z], i * 3); this.v.set([Math.cos(a) * h * s, u * s + (up || 0), Math.sin(a) * h * s], i * 3);
        this.life[i] = this.max[i] = life * (0.5 + Math.random() * 0.5); this.base.set([this.col.r, this.col.g, this.col.b], i * 3);
      }
    }
    update(dt) {
      for (let i = 0; i < this.n; i++) {
        if (this.life[i] <= 0) continue;
        this.life[i] -= dt; const k = Math.max(0, this.life[i] / this.max[i]), j = i * 3;
        this.v[j + 1] -= 4 * dt;
        for (let a = 0; a < 3; a++) { this.p[j + a] += this.v[j + a] * dt; this.c[j + a] = this.base[j + a] * k; }
        if (this.life[i] <= 0) this.p[j + 1] = -99;
      }
      this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true;
    }
  }

  // ---- First-person hands --------------------------------------------------
  // Skin and sleeves as their owner sees them
  const HAND = [
    { skin: '#f2b78f', pale: '#f6c6a4', nail: '#ffe3cf', line: '#e9a27c', sleeve: '#7cc6f0', cuff: '#dd3f38', trim: GOLD, dia: '#fff1cf', fold: '#5fb0de', star: '#ffe27a', metal: STEEL, stud: GOLD, gem: '#e2443c', hide: '#a9713d', lace: '#fff1cf', wrap: ['#2c4f7c', '#3b6596'] },
    { skin: BONE, trim: '#c6f59a', dia: '#5e3591', fold: '#4a2a72', star: '#c6f59a', metal: '#7f8f78', stud: '#d9b45a', gem: '#86ec52', hide: '#2a1a3f', lace: '#c6f59a', wrap: ['#38205c', '#9a6bd0'] },
    { skin: '#c6f6d5', pale: '#dcfbe5', nail: '#f4fff7', line: '#9adcb2', sleeve: '#5a9f43', cuff: '#8a6238', trim: '#ffb3dc', dia: '#a5da7c', fold: '#3f7f36', star: '#ff9ad6', metal: '#8a6238', stud: '#a5da7c', gem: '#ff7fcb', hide: '#7a5836', lace: '#d9f5c0', wrap: ['#26502c', '#3f7a3c'] },
    { skin: '#f3dccb', pale: '#fbeadd', nail: '#fff4ea', line: '#dcb9a2', sleeve: '#e2711a', cuff: '#7a6048', trim: '#d9a93c', dia: '#d9a93c', fold: '#a94c0e', star: '#ffd84a', metal: '#8f979f', stud: '#d9a93c', gem: '#ffd21c', hide: '#5a3a24', lace: '#e8d6b4', wrap: ['#3a2a22', '#b5530f'] },
    { skin: '#8f9843', pale: '#adb660', nail: '#d9d2b0', line: '#626a29', sleeve: '#7d1f1c', cuff: '#571614', trim: '#b9a88c', dia: '#a07a4c', fold: '#5e1513', star: '#ff6a58', metal: '#77675a', stud: '#b58a5a', gem: '#c42a22', hide: '#4e3826', lace: '#cbb48a', wrap: ['#5a1c19', '#8b7353'] },
  ];
  // Left hand with the palm pushed forward and fingers spread, arm reaching back to the shoulder
  // In first person an arm hangs from the hand: hand, then a forearm that points at the elbow, then the upper arm to the shoulder. Hands stay where they are; elbows follow
  const FORE = 0.5, UPPER = 0.42, upperArm = (team) => once('upperArm' + team, () => { const k = nearKit(), c = team === 1 ? '#5e3591' : HAND[team].sleeve, t = HAND[team].trim; return k.add(orb, c, 0, 0, 0, 0, 0, 0, 0.128).add(cyl(0.165, 0.127, 12), c, 0, UPPER / 2, 0, 0, 0, 0, 1, UPPER, 1).add(new T3.TorusGeometry(0.142, 0.006, 5, 18), t, 0, UPPER * 0.4, 0, Math.PI / 2, 0, 0).geo(); });
  const jointed = (hand, fore, team, side, e, open) => {
    const g = new T3.Group(), f = mesh(fore, flat, false), u = mesh(upperArm(team), flat, false), q = new T3.Quaternion().setFromEuler(e); if (hand) g.add(mesh(hand, flat, false)); g.add(f, u); f.quaternion.copy(q); g.userData.open = !!open; g.userData.arm = { f, u, q, d: DOWN.clone().applyQuaternion(q), side }; return g;
  };
  const _qid = new T3.Quaternion(), _M = new T3.Matrix4(), _sh = new T3.Vector3(), _h = new T3.Vector3(), _e1 = new T3.Vector3(), _n1 = new T3.Vector3();
  const follow = (g) => {
    const { f, u, q, d, side } = g.userData.arm; g.updateWorldMatrix(true, false); _h.setFromMatrixPosition(g.matrixWorld); const high = smooth((_h.y + 0.14) / 0.3); _sh.set(side * (0.25 + 0.3 * high), -0.47 - 0.08 * high, 0.1 - 0.42 * high).sub(_h); let l = _sh.length(); const most = (FORE + UPPER) * 0.985; if (l > most) { _sh.multiplyScalar(most / l); l = most; }      // a raised arm swings its elbow out of the way
    const a = (FORE * FORE + l * l - UPPER * UPPER) / (2 * l), h = Math.sqrt(Math.max(0, FORE * FORE - a * a)); _n1.copy(_sh).divideScalar(l); _e1.set(side * 0.4, -1, 0.15).addScaledVector(_n1, -_n1.dot(_e1)).normalize().multiplyScalar(h).addScaledVector(_n1, a);
    _sh.add(_h); _e1.add(_h); _M.copy(g.matrixWorld).invert(); _sh.applyMatrix4(_M); _e1.applyMatrix4(_M); u.position.copy(_e1); u.quaternion.setFromUnitVectors(UP, _sh.sub(_e1).normalize()); f.quaternion.setFromUnitVectors(d, _e1.normalize()).multiply(q);
  };
  const openHand = (team) => jointed(...once('openHand' + team, () => {
    let k = nearKit(); const u = team === 1, S = HAND[team], c = S.skin, f = u ? 0.012 : team === 4 ? 0.0165 : 0.018;
    if (u) for (let i = 0; i < 4; i++) k.add(rod, c, -0.036 + i * 0.024, -0.005, 0, 0, 0, (1.5 - i) * -0.1, 0.01, 0.09, 0.01); else k.add(ball, c, 0, 0, 0, 0, 0, 0, 0.066, 0.068, 0.034);
    for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.36; k.add(rod, c, -Math.sin(a) * 0.105, Math.cos(a) * 0.1, -0.008, -0.12, 0, a, f, 0.1, f).add(ball, c, -Math.sin(a) * 0.155, Math.cos(a) * 0.15, -0.014, 0, 0, 0, f * 1.15); }
    k.add(rod, c, 0.078, 0.025, -0.005, 0, 0, -0.95, f, 0.09, f).add(ball, c, 0.113, 0.05, -0.008, 0, 0, 0, f * 1.15);
    const palm = k.geo(); k = nearKit();
    if (u) { k.add(ball, c, 0, -0.06, 0, 0, 0, 0, 0.034).add(rod, c, 0.018, -0.2, 0, 0, 0, 0, 0.018, 0.3, 0.018).add(rod, c, -0.018, -0.2, 0, 0, 0, 0, 0.014, 0.3, 0.014).add(cyl(0.075, 0.15, 9), '#5e3591', 0, -0.42, 0, 0, 0, 0, 1, 0.4, 1).add(cyl(0.08, 0.083, 9), '#79d94a', 0, -0.23, 0, 0, 0, 0, 1, 0.03, 1); sleeve(k, S, 'wizard', -0.215, 0.081, 0.15); }
    else k.add(rod, c, 0, -0.08, 0, 0, 0, 0, 0.044, 0.12, 0.044).add(cyl(0.08, 0.16, 10), S.sleeve, 0, -0.36, 0, 0, 0, 0, 1, 0.46, 1).add(cyl(0.09, 0.094, 10), S.cuff, 0, -0.14, 0, 0, 0, 0, 1, 0.06, 1); if (!u) { sleeve(k, S, 'wizard', -0.115, 0.095, 0.155); k.add(ball, S.line, 0.012, -0.012, u ? 0 : 0.0, 0, 0, 0, 0.01); }
    return [palm, k.geo()];
  }), team, -1, new T3.Euler(-1.12, -0.28, 0), true);      // forearm runs back toward the viewer
  // A hand closed round whatever is held. side: -1 for the left hand
  const fingers = (team, side) => { const m = mesh(once('fingers' + team, () => { const k = nearKit(), S = HAND[team]; fist(k, { skin: S.skin, line: '#dcd3b4', nail: S.nail }, { bone: team === 1, claws: team === 4, tight: true }); return k.geo(); }), flat, false); m.scale.x = side < 0 ? -1 : 1; m.userData.side = side < 0 ? -1 : 1; return m; };
  // Turns a closed hand so that it holds along the handle (way: 1 with the thumb toward the far end, -1 the other way round) while its wrist meets the forearm
  const grasp = (m, handle, way, fore) => { const Y = _e1.set(0, way, 0).applyQuaternion(handle), Z = _n1.copy(fore); Z.addScaledVector(Y, -Z.dot(Y)); if (Z.lengthSq() < 1e-4) return; Z.normalize(); m.quaternion.setFromRotationMatrix(_M.makeBasis(_h.crossVectors(Y, Z), Y, Z)); };
  // Trimmings for a sleeve that runs down from y, r wide at the cuff and R further up
  function sleeve(k, S, role, y, r, R) {
    const at = (t) => r + (R - r) * t, line = (t, color, w) => k.add(new T3.TorusGeometry(at(t) + 0.003, w || 0.005, 5, 18), color, 0, y - t * 0.4, 0, Math.PI / 2, 0, 0), trim = S.trim;
    line(-0.01, trim); line(0.1, trim); k.pin = true; ringOf(k, 12, y - 0.018, at(0.05) + 0.004, at(0.05) + 0.004, (x, yy, z, a) => k.add(diamond, S.dia, x, yy, z, 0, a, 0, 0.009, 0.012, 0.03)); k.pin = false; line(0.34, S.fold, 0.009); line(0.62, S.fold, 0.01);
    if (role === 'wizard') { k.pin = true; [[0.5, 0.26, star], [-0.7, 0.46, moon], [1.6, 0.44, star], [3.0, 0.24, moon], [-1.9, 0.26, star]].forEach(([a, t, g]) => k.add(g, S.star, Math.sin(a) * (at(t) + 0.002), y - t * 0.4, Math.cos(a) * (at(t) + 0.002), 0, a, 0, 0.019, 0.019, 0.03)); k.pin = false; }
    if (role === 'warrior') { const m = S.metal, g = S.stud; k.add(cyl(at(0.18) + 0.012, at(0.52) + 0.014, 12), m, 0, y - 0.14, 0, 0, 0, 0, 1, 0.15, 1).add(new T3.TorusGeometry(at(0.18) + 0.014, 0.006, 5, 18), g, 0, y - 0.068, 0, Math.PI / 2, 0, 0).add(new T3.TorusGeometry(at(0.52) + 0.016, 0.006, 5, 18), g, 0, y - 0.212, 0, Math.PI / 2, 0, 0); ringOf(k, 8, y - 0.14, at(0.35) + 0.016, at(0.35) + 0.016, (x, yy, z, a, i) => k.add(i % 2 ? diamond : ball, i % 2 ? S.gem : g, x, yy, z, 0, a, 0, i % 2 ? 0.014 : 0.009, i % 2 ? 0.02 : 0.009, i % 2 ? 0.04 : 0.009)); }
    if (role === 'hunter') { k.add(cyl(at(0.18) + 0.008, at(0.56) + 0.009, 12), S.hide, 0, y - 0.146, 0, 0, 0, 0, 1, 0.155, 1); for (const a of [2.6, 3.7]) for (let i = 0; i < 4; i++) k.add(box, S.lace, Math.sin(a) * (at(0.36) + 0.012), y - 0.09 - i * 0.036, Math.cos(a) * (at(0.36) + 0.012), 0, a, i % 2 ? 0.6 : -0.6, 0.05, 0.005, 0.006); }
    if (role === 'assassin') for (let i = 0; i < 6; i++) k.add(cyl(at(0.18 + i * 0.06) + 0.006, at(0.24 + i * 0.06) + 0.008, 12), S.wrap[i % 2], 0, y - 0.084 - i * 0.025, 0, 0.1 * (i % 2 ? 1 : -1), 0, 0, 1, 0.027, 1);
  }
  const shardGeo = ['#f0bf4c', '#5d3a86', '#8fd06a', '#d9a93c', '#9a5a38', '#e3ecf3'].map((c) => new Kit().add(new T3.TetrahedronGeometry(1), c, 0, 0, 0, 0, 0, 0, 0.07, 0.12, 0.02).geo());
  const CLEAR = phong({ transparent: true, opacity: 0.3, depthWrite: false }, { hands: true });
  // Left hand turned to its owner: palm this way, fingers curled in
  const clawHand = (team) => jointed(...once('clawHand' + team, () => {
    let k = nearKit(); const u = team === 1, S = HAND[team], c = S.skin, f = u ? 0.012 : 0.019;
    if (u) for (let i = 0; i < 4; i++) k.add(rod, c, -0.036 + i * 0.024, -0.005, 0, 0, 0, (i - 1.5) * -0.1, 0.01, 0.09, 0.01); else k.add(ball, c, 0, 0, 0, 0, 0, 0, 0.066, 0.068, 0.036).add(ball, S.pale, 0, -0.012, 0.022, 0, 0, 0, 0.044, 0.044, 0.02);
    for (let i = 0; i < 4; i++) {            // two joints each, bending toward the viewer
      const x = -0.045 + i * 0.03, a = (i - 1.5) * -0.13, y = 0.058 + (i === 1 || i === 2 ? 0.008 : 0);
      k.add(rod, c, x, y + 0.028, 0.016, 0.55, 0, a, f, 0.062, f).add(ball, c, x - a * 0.03, y + 0.056, 0.034, 0, 0, 0, f * 1.18).add(rod, c, x - a * 0.035, y + 0.052, 0.063, 1.75, 0, a, f * 0.94, 0.058, f * 0.94).add(ball, c, x - a * 0.04, y + 0.046, 0.092, 0, 0, 0, f * 1.05);
    }
    k.add(rod, c, -0.074, 0.016, 0.02, 0.5, 0, 0.95, f, 0.066, f).add(ball, c, -0.1, 0.034, 0.036, 0, 0, 0, f * 1.18).add(rod, c, -0.094, 0.048, 0.06, 1.3, 0, 0.2, f * 0.94, 0.05, f * 0.94);
    const palm = k.geo(); k = nearKit();
    if (u) k.add(ball, c, 0, -0.06, 0, 0, 0, 0, 0.034).add(rod, c, 0.018, -0.2, 0, 0, 0, 0, 0.018, 0.3, 0.018).add(rod, c, -0.018, -0.2, 0, 0, 0, 0, 0.014, 0.3, 0.014).add(cyl(0.075, 0.13, 9), '#5e3591', 0, -0.4, 0, 0, 0, 0, 1, 0.36, 1).add(cyl(0.08, 0.083, 9), '#79d94a', 0, -0.23, 0, 0, 0, 0, 1, 0.03, 1);
    else k.add(rod, c, 0, -0.08, 0, 0, 0, 0, 0.044, 0.12, 0.044).add(cyl(0.08, 0.14, 10), S.sleeve, 0, -0.34, 0, 0, 0, 0, 1, 0.42, 1).add(cyl(0.09, 0.094, 10), S.cuff, 0, -0.14, 0, 0, 0, 0, 1, 0.06, 1); if (!u) { sleeve(k, S, 'wizard', -0.115, 0.095, 0.155); k.add(ball, S.line, 0.012, -0.012, u ? 0 : 0.0, 0, 0, 0, 0.01); }
    return [palm, k.geo()];
  }), team, -1, new T3.Euler(-0.5, 0, 0.12));
  // The sword in first person, as a few poses: where the hand is, where the blade points, which way its edge faces, and how the arm turns
  const pose = (x, y, z, d, e, arm) => {
    const Y = V(...d).normalize(), X = V(...e); X.addScaledVector(Y, -X.dot(Y)).normalize(); const Z = new T3.Vector3().crossVectors(X, Y);
    return { p: V(x, y, z), q: new T3.Quaternion().setFromRotationMatrix(new T3.Matrix4().makeBasis(X, Y, Z)), arm };
  };
  const SWORD = {
    rest: pose(0.35, -0.34, -0.66, [-0.1, 0.95, -0.28], [-0.1, 0, -1], 0.15),
    over: pose(0.04, -0.12, -0.7, [-0.42, 0.9, -0.12], [-0.5, 0, -1], 0.5), left: pose(-0.28, -0.29, -0.66, [-0.8, 0.3, -0.56], [0.55, 0, -0.8], 1.05),      // winding up
    back: pose(0.27, -0.12, -0.56, [-0.06, 0.86, 0.5], [-0.05, 0.5, -0.86], 0.15), high: pose(0.2, -0.12, -0.68, [-0.14, 0.8, -0.6], [0, -0.6, -0.8], 0.2), low: pose(0.1, -0.36, -0.76, [-0.24, -0.12, -0.96], [0, -1, 0.1], 0.35),      // the chop
    mid: pose(0.08, -0.23, -0.8, [0, 0.42, -0.9], [1, 0, 0], 0.55), right: pose(0.5, -0.26, -0.62, [0.86, 0.26, -0.46], [0.46, 0, 0.88], -0.1),      // the swipe
  };
  // The dagger, point down with its edge turned away: blade direction, then where the edge faces
  const knife = (x, y, z, d, e, arm) => { const Y = V(...d).normalize(), Z = V(...e).negate(); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); const X = new T3.Vector3().crossVectors(Y, Z); return { p: V(x, y, z), q: new T3.Quaternion().setFromRotationMatrix(new T3.Matrix4().makeBasis(X, Y, Z)), arm }; };
  const KNIFE = {
    rest: knife(0.27, -0.12, -0.64, [-0.34, -0.84, -0.32], [-0.35, 0.15, -1], 0.3), up: knife(0.27, 0.21, -0.66, [-0.3, -0.8, -0.5], [-0.3, 0.5, -0.9], 0.15), lift: knife(0.27, 0.08, -0.64, [-0.3, -0.8, -0.48], [-0.3, 0.5, -0.9], 0.2),
    hit: knife(0.06, -0.2, -0.86, [-0.2, -0.74, -0.62], [-0.2, 0.5, -0.9], 0.5), low: knife(0.02, -0.34, -0.8, [-0.2, -0.96, -0.1], [-0.2, 0, -1], 0.55),
  };
  const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const between = (o, a, b, t) => { o.p.lerpVectors(a.p, b.p, t); o.q.slerpQuaternions(a.q, b.q, t); o.arm = a.arm + (b.arm - a.arm) * t; return o; };
  const blank = () => ({ p: V(0, 0, 0), q: new T3.Quaternion(), arm: 0 });
  class Hands {
    constructor() {
      this.scene = new T3.Scene(); this.cam = new T3.PerspectiveCamera(62, 1, 0.01, 10);
      this.sky = new T3.HemisphereLight(0xffffff, 0x77668a, 2); this.day = new T3.DirectionalLight(0xfff0d8, 2); this.day.position.set(-1, 2, 1.5); this.fire = new T3.DirectionalLight(0xffffff, 0); this.fire.position.set(0, 1, 0.3); this.scene.add(this.sky, this.day, this.fire);
      this.lamp = new T3.PointLight(0xffffff, 0, 1.6, 1.4); this.R = new T3.Group(); this.L = new T3.Group(); this.scene.add(this.R, this.L, this.lamp); this.key = ''; this.swing = 1; this.sweep = 1; this.kick = 0; this.block = 0; this.up = 0;
    }
    build(team, role) {
      if (this.key === team + role) return; this.key = team + role; this.role = role; this.R.clear(); this.L.clear();
      const P = bodyParts(team, role), u = team === 1, S = HAND[team];
      const arm = (side) => jointed(null, once('arm' + team + role, () => {
        const k = nearKit();
        if (u) { k.add(rod, BONE, 0.02, -0.26, 0, 0, 0, 0, 0.022, 0.38, 0.022).add(rod, BONE, -0.02, -0.26, 0, 0, 0, 0, 0.018, 0.38, 0.018).add(cyl(0.07, 0.12, 9), '#5e3591', 0, -0.38, 0, 0, 0, 0, 1, 0.34, 1).add(cyl(0.073, 0.075, 9), '#79d94a', 0, -0.22, 0, 0, 0, 0, 1, 0.03, 1); sleeve(k, S, role, -0.205, 0.074, 0.128); k.add(ball, '#cfc6a6', 0.016, -0.085, 0.0, 0, 0, 0, 0.026).add(ball, '#cfc6a6', -0.018, -0.085, 0, 0, 0, 0, 0.024); }
        else { k.add(rod, S.skin, 0, -0.085, 0, 0, 0, 0, 0.04, 0.1, 0.04); k.add(cyl(0.085, 0.13, 10), S.sleeve, 0, -0.3, 0, 0, 0, 0, 1, 0.45, 1).add(cyl(0.095, 0.095, 10), S.cuff, 0, -0.09, 0, 0, 0, 0, 1, 0.07, 1); sleeve(k, S, role, -0.06, 0.096, 0.13); }
        return k.geo();
      }), team, side, new T3.Euler(-0.95, side * 0.25, 0));
      this.R.add(arm(1)); this.w = new T3.Group(); this.w.add(mesh(P.weapon, flat, false)); this.orb = null; this.shield = null; this.arrow = null; this.ward = null;
      this.w.rotation.set(0, 0, 0); if (P.orb) { this.orb = new Gem(P.orb, team, this.w); this.orb.light = this.lamp; this.lamp.position.set(0, 0, 0); this.lamp.color.set(TEAM[team].glow); this.orb.g.add(this.lamp); this.w.rotation.y = u ? 2.75 : 0.4; } else { this.lamp.intensity = 0; this.scene.add(this.lamp); }
      if (role === 'hunter') {
        const grip = arm(-1); grip.position.y = -0.062; this.L.add(grip, this.w); this.w.scale.setScalar(0.52); this.w.rotation.set(0, 0, 0); this.w.position.set(0, 0, 0); this.bow = new BowRig(this.w, team, false);
      } else { this.R.add(this.w); this.w.scale.setScalar(role === 'wizard' ? 0.46 : role === 'assassin' ? 0.8 : 0.7); }
      if (P.shield) { this.shield = mesh(P.shield, flat, false); this.shield.position.set(0, 0.05, -0.1); this.shield.scale.setScalar(0.86); this.grip = arm(-1); this.L.add(this.grip, this.shield); }
      if (role === 'wizard') {
        if (this.oldWard) this.scene.remove(this.oldWard);
        this.ward = this.oldWard = new T3.Mesh(wardGeo, wardMat(team)); this.scene.add(this.ward); this.ward.position.set(0, -0.1, 0.1);
        this.open = openHand(team); this.claw = clawHand(team); this.L.add(this.open, this.claw); this.cast = new T3.Sprite(new T3.SpriteMaterial({ map: dotTexture(), color: TEAM[team].glow, blending: T3.AdditiveBlending, depthWrite: false })); this.cast.position.set(0, 0.03, -0.1); this.L.add(this.cast);
      } else if (this.oldWard) { this.scene.remove(this.oldWard); this.oldWard = null; }
      this.heat = null; if (role !== 'wizard') { this.heat = new Heat(role === 'hunter' ? this.bow.arrow : this.w.children[0], role, team); this.heat.light = this.lamp; this.lamp.color.set(MAGIC[team]); }
      if (role === 'warrior') { this.open = openHand(team); this.L.add(this.open); this.back = new T3.Mesh(P.shield, veil); this.back.renderOrder = 4; this.shield.add(this.back); }
      this.fist = this.fistL = this.fistS = null; if (role === 'hunter') { const a = this.fistL = fingers(team, -1), b = this.fistS = fingers(team); a.position.y = -0.045; this.L.add(a); this.R.add(b); } else { this.fist = fingers(team); this.R.add(this.fist); } if (this.grip && role === 'warrior') this.grip.add(this.fistL = fingers(team, -1));
      this.palm = null; if (role === 'hunter') { this.palm = openHand(team); this.palm.scale.x = -1; this.R.add(this.palm); this.dart = mesh(nockGeo[team], flat, false); this.dart.visible = false; this.dart.scale.setScalar(0.8); this.dart.position.set(-0.035, -0.05, 0.13); this.dart.rotation.set(0.42, 0.3, 0); this.R.add(this.dart); } else this.dart = null; if (role === 'assassin') { this.palm = openHand(team); this.L.add(this.palm); this.palmR = openHand(team); this.palmR.scale.x = -1; this.palmR.visible = false; this.R.add(this.palmR); } if (this.palm) this.palm.visible = false;      // the open hand that shoves
      this.gleam = role === 'warrior' ? new Gleams(P.shield, this.shield, this.w.children[0], team) : null;
      this.form = null;
      if (role === 'assassin') { const l = arm(-1); l.add(this.fistL = fingers(team, -1)); this.L.add(l); this.form = new T3.Mesh(bits(P.weapon), formMat(team)); this.R.add(this.form); }
      if (role === 'warrior') { this.form = new T3.Mesh(bits(P.shield), formMat(team)); this.L.add(this.form); }
      for (const g of [this.R, this.L]) { g.traverse((o) => { if (o.material === flat) o.material = HELD.flat; else if (o.material === lit) o.material = HELD.lit; else if (o.material === veil) o.material = HELD.veil; }); g.userData = {}; if (role === 'assassin') prepGhost(g, HELD); }
      this.arms = []; for (const g of [this.R, this.L]) g.traverse((o) => { if (o.userData.arm) this.arms.push(o); });
    }
    // Charging lifts the dagger overhead; every stab drives it down and forward
    dagger(p, s, dt, bx, by) {
      const S = KNIFE, N = this.nowK = this.nowK || between(blank(), S.rest, S.rest, 0), a = this.aimK = this.aimK || blank();
      if (s < 1) {
        if (s < this.wasK) this.fromK = between(blank(), N, N, 0); const high = this.wide ? S.up : S.lift;
        if (s < 0.2) between(a, this.fromK, high, smooth(s / 0.2)); else if (s < 0.4) between(a, high, S.hit, Math.pow((s - 0.2) / 0.2, 1.6)); else if (s < 0.52) between(a, S.hit, S.low, 1 - Math.pow(1 - (s - 0.4) / 0.12, 2)); else between(a, S.low, S.rest, smooth((s - 0.52) / 0.48));
        between(N, a, a, 0);
      } else between(N, N, between(a, S.rest, S.up, smooth(p.charge * 1.5)), Math.min(1, dt * 14));
      this.wasK = s; const j = p.charge >= 1 ? 0.004 : 0, R = this.R;
      R.position.set(N.p.x + bx + (Math.random() - 0.5) * j, N.p.y + by + (Math.random() - 0.5) * j, N.p.z + this.kick * 0.03); const lift = smooth((N.p.y + 0.24) / 0.36); R.rotation.set(-0.12 + lift * 0.62, N.arm, 0.3 + lift * 0.3); this.w.quaternion.copy(R.quaternion).invert().multiply(N.q);
    }
    // Charging carries the sword up, over and down to the left; releasing it cuts left to right. A quick attack chops straight down.
    sword(p, s, dt, bx, by) {
      const S = SWORD, N = this.now = this.now || between(blank(), S.rest, S.rest, 0), a = this.aimed = this.aimed || blank();
      if (s < 1) {
        if (s < this.wasS) this.from = between(blank(), N, N, 0);
        if (this.wide) { if (s < 0.05) between(a, this.from, S.left, s / 0.05); else if (s < 0.24) between(a, S.left, S.mid, Math.pow((s - 0.05) / 0.19, 1.6)); else if (s < 0.46) between(a, S.mid, S.right, 1 - Math.pow(1 - (s - 0.24) / 0.22, 1.7)); else if (s < 0.6) between(a, S.right, S.right, 0); else between(a, S.right, S.rest, smooth((s - 0.6) / 0.4)); }
        else if (s < 0.24) between(a, this.from, S.back, smooth(s / 0.24)); else if (s < 0.38) between(a, S.back, S.high, Math.pow((s - 0.24) / 0.14, 1.5)); else if (s < 0.5) between(a, S.high, S.low, 1 - Math.pow(1 - (s - 0.38) / 0.12, 1.5)); else if (s < 0.62) between(a, S.low, S.low, 0); else between(a, S.low, S.rest, smooth((s - 0.62) / 0.38));
        between(N, a, a, 0);
      } else {
        const c = smooth(p.charge), t = c < 0.5 ? between(a, S.rest, S.over, c * 2) : between(a, S.over, S.left, c * 2 - 1); between(N, N, t, Math.min(1, dt * 15));
      }
      this.wasS = s; const j = p.charge >= 1 ? 0.004 : 0, R = this.R;
      R.position.set(N.p.x + bx + (Math.random() - 0.5) * j, N.p.y + by - this.up * 0.12 + (Math.random() - 0.5) * j, N.p.z + this.kick * 0.04); R.rotation.set(-0.5, N.arm, 0.1); this.w.quaternion.copy(R.quaternion).invert().multiply(N.q);
    }
    update(p, dt, bob, sway, time) { this.move(p, dt, bob, sway, time); for (const g of this.arms) if (g.visible && g.parent.visible) follow(g); this.close(); }
    // Closed hands stay on what they hold and in line with their arms
    close() {
      for (const m of [this.fist, this.fistL, this.fistS]) { if (!m) continue; const H = m === this.fistL ? this.L : this.R, arm = this.arms.find((g) => g.parent === H && g.userData.arm.side === (m === this.fistL ? -1 : 1) && !g.userData.open) ; if (!arm) continue; const A = arm.userData.arm, fore = _u.copy(DOWN).applyQuaternion(A.f.quaternion); grasp(m, m === this.fist || (m === this.fistL && this.bow && this.w.parent === this.L) ? this.w.quaternion : _qid, this.role === 'assassin' && m === this.fist ? -1 : 1, fore); }
    }
    move(p, dt, bob, sway, time) {
      this.build(p.kind, p.role);
      if (p.role === 'warrior') { this.swing = this.wide ? swordPace(this.swing, dt, 0.6, 2.2) : swordPace(this.swing, dt, 0.62, 2.45); if (p.charge > 0 && this.swing > 0.6) this.swing = 1; }
      else this.swing = Math.min(1, this.swing + dt * (this.wide ? (p.role === 'assassin' ? 3.4 : 2.7) : p.role === 'assassin' ? 4.5 : 3.4)); this.sweep = Math.min(1, this.sweep + dt * 1.45);
      const gh = p.role === 'assassin' && p.cloak > 0 ? 1 : -1; setGhost(this.R, gh); setGhost(this.L, gh); this.kick = Math.max(0, this.kick - dt * 4); this.block = Math.max(0, this.block - dt * 5);
      this.up += (((p.role === 'wizard' ? p.cast > 0 : p.shielding) ? 1 : 0) - this.up) * Math.min(1, dt * 16); this.shove = shoveLeft(this.shove || 0, p, dt, p.pushCd); emptyHand(this, p, dt);
      const s = this.swing, bx = Math.sin(bob) * 0.014 + sway.x, by = -Math.abs(Math.cos(bob)) * 0.014 + sway.y;
      const R = this.R, L = this.L, role = p.role;
      R.position.set(0.34 + bx, -0.33 + by - this.up * (role === 'wizard' ? 0.05 : 0.12), -0.62 + this.kick * 0.12); R.rotation.set(0, 0, 0);
      if (role === 'wizard') {
        const ch = this.lifted = (this.lifted || 0) + ((p.cast > 0 ? 0 : p.charge) - (this.lifted || 0)) * Math.min(1, dt * 20);      // behind the shield the staff stays low while it charges
        R.rotation.set(-0.3 + ch * 0.25, 0, 0.06 + ch * 0.12); R.position.x += 0.08; R.position.y -= 0.03;
        if (ch > 0.01) { const k = ch * 0.004 * (ch >= 0.99 ? 2 : 1); R.position.x += (Math.random() - 0.5) * k; R.position.y += ch * 0.012; }
        if (s < 1 && this.wide) {             // the wave: the staff swings across, left to right, and comes back
          const a = smooth(s / 0.14), e = smooth((s - 0.1) / 0.42), k = a * (1 - smooth((s - 0.62) / 0.38)); R.position.x += (-0.62 + e * 0.92 - 0.0) * k; R.position.y += 0.06 * k; R.position.z -= 0.16 * Math.sin(e * Math.PI) * k; R.rotation.x += -0.55 * k; R.rotation.z += (0.75 - e * 1.7) * k;
        }
        this.orb.update(p.charge, dt, time, p.cd);
        this.ward.visible = p.shielding; this.ward.material.uniforms.t.value = time;
      } else if (this.ward) this.ward.visible = false;
      if (this.heat) this.heat.set(p.charge >= 1 || (this.wide && s < 0.4), dt, time); if (role === 'hunter' && p.arrows <= 0) this.lamp.intensity = 0;
      if (role === 'warrior') this.sword(p, s, dt, bx, by); if (role === 'assassin') this.dagger(p, s, dt, bx, by);
      this.w.visible = !(role === 'assassin' && p.broken);
      if (this.form && role === 'assassin') { this.form.position.copy(this.w.position); this.form.quaternion.copy(this.w.quaternion); this.form.scale.copy(this.w.scale); }
      if (this.form) setForm(this.form, mending(p), time);
      L.visible = role === 'hunter' || role === 'warrior' || (role === 'wizard' && this.up > 0.02) || (role === 'assassin' && (this.sweep < 1 || this.shove > 0)); R.visible = role !== 'hunter' || this.shove > 0;
      const bare = role === 'assassin' && p.broken, fix = bare && mending(p) > 0;      // no dagger: an open hand that sinks out of sight, and comes back to shove or to take a new dagger
      if (role === 'assassin') { const palm = this.rshove > 0 || this.loss > 0; R.visible = !bare || palm || fix; for (const o of R.children) if (o !== this.form && o !== this.w) o.visible = palm === (o === this.palmR); }
      if (role === 'wizard') {               // casting: the hand thrusts forward and holds
        const u = this.up, e = u * u * (3 - 2 * u); L.position.set(-0.36 + e * 0.13 + bx, -0.55 + e * 0.43 + by, -0.38 - e * 0.3 + this.block * 0.12); L.rotation.set(0.5 * (1 - e), 0.05, 0.1);
        this.cast.scale.setScalar(e * (0.25 + 0.75 * Math.min(1, p.cast / RULES.wizardShieldTime)) * (0.42 + Math.sin(time * 9) * 0.04)); this.cast.material.opacity = 0.55;
        const hurt = knocked(p); this.numb = (this.numb || 0) + ((hurt ? 1 : 0) - (this.numb || 0)) * Math.min(1, dt * 13); this.claw.visible = this.numb > 0.04; this.open.visible = !this.claw.visible;
        if (this.claw.visible) {              // shield shattered: the hand trembles until it can cast again
          const n = this.numb, j = 0.35 + 0.65 * Math.min(1, p.shieldCd / 1.5), sh = (a, b) => (Math.sin(time * a) * 0.6 + Math.sin(time * b + 1.3) * 0.4) * j;
          L.visible = true; L.position.set(-0.25 + bx + sh(53, 81) * 0.011, -0.5 + n * 0.33 + by + sh(67, 97) * 0.009, -0.56 + sh(43, 71) * 0.006); L.rotation.set(-0.12 + sh(59, 89) * 0.07, 0.3 + sh(47, 73) * 0.06, 0.06 + sh(61, 101) * 0.09);
          this.cast.scale.setScalar(Math.random() < 0.3 ? 0.1 + Math.random() * 0.16 * (2 - j) : 0.05); this.cast.material.opacity = 0.7;       // sputtering magic
        }
      }
      const dart = inHand(p, this.shove); if (this.palm) { const on = this.shove > 0 && !(role === 'hunter' && p.jab), H = role === 'hunter' ? R : L; for (const o of H.children) if (o !== this.form && !(o.material && o.material === veil)) o.visible = on === (o === this.palm); if (this.dart) this.dart.visible = dart; }
      const open = (H, m, left) => { const k = shoving(left === undefined ? this.shove : left); H.position.set(m * (0.36 - k * 0.15) + bx, -0.6 + k * 0.44 + by, -0.4 - k * 0.42); H.rotation.set(0.4 * (1 - k), -m * 0.05, -m * 0.1); };      // an open-handed shove, as the warrior does without his shield
      if (role === 'assassin' && this.sweep < 1) {   // pulling the cloak across the body, left to right
        const t = this.sweep, e = t * t * (3 - 2 * t), a = Math.sin(t * Math.PI); L.position.set(-0.52 + e * 0.86, -0.5 + a * 0.38, -0.5 - a * 0.14); L.rotation.set(0.1, -0.5 + e * 0.9, 0.75 - e * 1.7);
      }
      if (role === 'assassin' && this.shove > 0) open(L, -1);
      if (bare && this.rshove > 0) open(R, 1, this.rshove);
      else if (bare && this.loss > 0) { const e = 1 - this.loss, k = smooth(e / 0.3), j = this.shaky ? this.loss : 0; R.position.x += 0.08 * k + (Math.sin(time * 53) * 0.6 + Math.sin(time * 81 + 1.3) * 0.4) * 0.02 * j; R.position.y += -0.62 * e * e + (Math.sin(time * 67) * 0.6 + Math.sin(time * 97) * 0.4) * 0.018 * j; R.position.z += 0.12 * e; R.rotation.set(R.rotation.x * (1 - k) + 0.1 * k, R.rotation.y * (1 - k), R.rotation.z * (1 - k) + Math.sin(time * 61) * 0.09 * j); }
      if (this.gleam) this.gleam.update(p, dt, this.shove);
      if (role === 'hunter') {              // left hand holds the bow up, right hand draws the string to the cheek
        const g = this.draw = (this.draw || 0) + ((p.hold > 0 ? 1 : 0) - (this.draw || 0)) * Math.min(1, dt * 12), pull = p.charge * 0.42, jit = p.charge >= 1 ? 0.003 : 0, has = p.arrows > 0 && p.cd < 0.12 && !dart;
        L.position.set(0.13 - g * 0.03 + bx + (Math.random() - 0.5) * jit, -0.29 + g * 0.12 + by, -0.95 + this.kick * 0.06); L.rotation.set(0.07 + g * 0.03, 0.12, -0.42 + g * 0.14);
        this.bow.set(pull, has, p.arrows < 1 && (p.healer >= 0 || p.supply) ? Math.max(0.01, p.refill) : 0, time, g * 0.17);      // the arrow rests on top of the fist, so its tip stays in sight
        _v.set(0.01, -0.02, (STRING + pull) * 0.52 + 0.03).applyQuaternion(_qa.setFromEuler(L.rotation)).add(L.position); R.position.copy(_v); R.rotation.set(0.25, 0.25, 0.2); R.visible = has || (this.shove > 0 && !p.jab) || p.hold > 0;
        if (dart) { const k = jabbing(this.shove); R.position.lerpVectors(_u.set(0.3 + bx, -0.34 + by, -0.46), _w.set(0.13 + bx, -0.27 + by, -0.92), k); R.rotation.set(0.1 + 0.12 * k, 0.12 + 0.1 * k, 0.15); R.visible = true; L.position.y -= k * 0.14; L.position.x -= k * 0.2; }
        else if (this.shove > 0 && !p.jab) { const k = shoving(this.shove); open(R, 1); R.position.lerpVectors(_v, _u.set(0.21 + bx, -0.16 + by, -0.82), k); R.rotation.set(0.25 * (1 - k), 0.25 * (1 - k), 0.2 * (1 - k)); L.position.y -= k * 0.16; L.position.x -= k * 0.16; }
      }
      if (role === 'warrior') {
        // Carried edge-on at the left side; raised, it fills the view but you can see through it
        const u = this.up; L.position.set(-0.72 + u * 0.6 + bx, -0.42 + u * 0.22 + by, -0.66 - u * 0.08 + this.block * 0.15); L.rotation.set(0.1 * (1 - u), 1.35 * (1 - u), 0.1 * (1 - u));
        const g = this.sag = (this.sag || 0) + ((knocked(p) ? 1 : 0) - (this.sag || 0)) * Math.min(1, dt * 11);
        if (g > 0.01) {                       // forced down: the arm drops to the lower left and trembles until he can lift the shield again
          const j = g * (0.35 + 0.65 * Math.min(1, p.shieldCd / 1.5)), sh = (a, b) => (Math.sin(time * a) * 0.6 + Math.sin(time * b + 1.3) * 0.4) * j;
          L.position.lerp(_v.set(-0.58 + bx, -0.52 + by, -0.72), g); L.position.x += sh(53, 81) * 0.012; L.position.y += sh(67, 97) * 0.011; L.rotation.set(L.rotation.x + (-0.2 - L.rotation.x) * g + sh(59, 89) * 0.035, L.rotation.y + (0.8 - L.rotation.y) * g + sh(47, 73) * 0.03, L.rotation.z + (0.42 - L.rotation.z) * g + sh(61, 101) * 0.045);
        }
        const sh2 = (a) => Math.sin(time * a) * 0.6 + Math.sin(time * a * 1.6 + 1.3) * 0.4;
        this.shield.quaternion.identity(); if (g > 0.01) this.shield.quaternion.slerp(_qa.copy(L.quaternion).invert().multiply(_qb.copy(LIMP).premultiply(_qc.setFromEuler(_e.set(sh2(59) * 0.04 * g, 0, sh2(61) * 0.05 * g)))), g);
        const low = this.low = (this.low || 0) + ((!p.shielding && (p.charge > 0.02 || (this.wide && s < 0.55)) ? 1 : 0) - (this.low || 0)) * Math.min(1, dt * 9) * (1 - g); L.position.x -= low * 0.17; L.position.y -= low * 0.24; L.rotation.z += low * 0.3;      // winding up: the shield arm drops down and to the left
        const push = shoving(this.shove), bare = p.broken && this.shove > 0; this.open.visible = bare; this.grip.visible = !bare;
        if (bare) { L.position.set(-0.36 + push * 0.15 + bx, -0.6 + push * 0.44 + by, -0.4 - push * 0.42); L.rotation.set(0.4 * (1 - push), 0.05, 0.1); } else { L.position.z -= push * 0.34; L.position.y += push * 0.05; }      // a shove with the free hand, or a bash with the shield
        this.shield.visible = !p.broken; this.shield.material = u > 0.3 ? CLEAR : HELD.flat; this.shield.renderOrder = u > 0.3 ? 5 : 0; this.back.visible = u > 0.3;      // see-through, but only its near side: the planks and straps
        this.form.position.copy(this.shield.position); this.form.scale.copy(this.shield.scale);
      }
    }
  }

  // ---- Signs burning on the ground: a toadstool for the gnomes, a skull for the undead. White, to be tinted.
  const signs = [], signOf = (k) => signs[k] || (signs[k] = signTexture(k));
  function signTexture(team) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x = cv.getContext('2d'); x.translate(256, 256); x.lineCap = x.lineJoin = 'round';
    const ink = (blur, draw) => { x.shadowColor = '#fff'; x.shadowBlur = blur; x.strokeStyle = x.fillStyle = '#fff'; draw(); };
    if (root.FOLKART[team]) root.FOLKART[team].sign(x, ink); else if (!team) {
      const cap = new Path2D('M-164 6 C-164 -104 -88 -176 0 -176 C88 -176 164 -104 164 6 C164 32 142 38 114 34 C70 27 -70 27 -114 34 C-142 38 -164 32 -164 6 Z'), stem = new Path2D('M-42 46 C-15 42 15 42 42 46 C39 82 46 110 62 138 C72 158 46 166 0 166 C-46 166 -72 158 -62 138 C-46 110 -39 82 -42 46 Z');
      const both = () => { x.fill(cap); x.fill(stem); }; ink(36, both); ink(8, both); x.shadowBlur = 0; x.globalCompositeOperation = 'destination-out'; x.fillStyle = x.strokeStyle = '#000';      // the spots are left open
      for (const [a, b, q, w] of [[4, -98, 35, 32], [-86, -58, 25, 27], [92, -64, 25, 27], [-26, -20, 17, 15], [46, -14, 15, 13], [-128, -4, 13, 15], [130, -4, 13, 15], [-46, -142, 14, 11], [58, -134, 13, 11]]) { x.beginPath(); x.ellipse(a, b, q, w, 0, 0, TAU); x.fill(); }
      x.globalCompositeOperation = 'source-over'; ink(8, () => { x.lineWidth = 9; x.beginPath(); x.arc(0, 0, 222, 0, TAU); x.stroke(); });
    } else {
      const skull = new Path2D('M0 -178 C96 -178 146 -112 146 -34 C146 14 128 44 100 62 C92 68 90 80 90 94 L90 132 C90 146 82 152 70 152 L-70 152 C-82 152 -90 146 -90 132 L-90 94 C-90 80 -92 68 -100 62 C-128 44 -146 14 -146 -34 C-146 -112 -96 -178 0 -178 Z');
      ink(36, () => x.fill(skull)); ink(8, () => x.fill(skull)); x.shadowBlur = 0; x.globalCompositeOperation = 'destination-out'; x.fillStyle = x.strokeStyle = '#000';
      for (const q of [-1, 1]) { x.beginPath(); x.ellipse(q * 62, -18, 42, 46, q * 0.22, 0, TAU); x.fill(); }
      x.beginPath(); x.moveTo(0, 28); x.lineTo(22, 74); x.lineTo(0, 64); x.lineTo(-22, 74); x.closePath(); x.fill(); x.lineWidth = 9; for (const q of [-50, -17, 17, 50]) { x.beginPath(); x.moveTo(q, 104); x.lineTo(q, 150); x.stroke(); }
      x.globalCompositeOperation = 'source-over'; ink(10, () => { for (const q of [-1, 1]) { x.beginPath(); x.arc(q * 62, -14, 11, 0, TAU); x.fill(); } x.lineWidth = 9; x.beginPath(); x.arc(0, 0, 222, 0, TAU); x.stroke(); });
    }
    const t = new T3.CanvasTexture(cv); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 8; return t;
  }

  // ---- Smoke for a vanishing assassin
  let smokeTex = null;
  function smokeTexture() {
    if (smokeTex) return smokeTex; const n = 128, r = rng(21), C = new Float32Array(n * n), A = new Float32Array(n * n), out = new Uint8Array(n * n * 4);
    for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 30, q = 14 + r() * 18, px = 64 + Math.cos(a) * d, py = 64 + Math.sin(a) * d, v = 150 + Math.floor(r() * 105); for (let y = Math.max(0, Math.floor(py - q)); y < Math.min(n, py + q); y++) for (let x = Math.max(0, Math.floor(px - q)); x < Math.min(n, px + q); x++) { const k = 0.34 * (1 - Math.hypot(x + 0.5 - px, y + 0.5 - py) / q); if (k > 0) { const o = y * n + x; C[o] = v * k + C[o] * (1 - k); A[o] = k + A[o] * (1 - k); } } }
    for (let o = 0; o < n * n; o++) { const v = A[o] > 0.002 ? Math.round(C[o] / A[o]) : 200; out[o * 4] = out[o * 4 + 1] = out[o * 4 + 2] = v; out[o * 4 + 3] = Math.round(A[o] * 255); }
    return (smokeTex = pixels(n, out, true));
  }
  class Smoke {
    // near: seen through the assassin's own eyes, so it parts around the view instead of filling it
    // where(): the assassin's place right now. The cloud drifts along with him, trailing a little.
    constructor(scene, x, y, z, where, near, colors, size) {
      this.g = new T3.Group(); scene.add(this.g); this.from = V(x, y, z); this.where = where; this.t = 0; const r = Math.random, n = near ? 22 : 34;
      this.puffs = Array.from({ length: n }, (_, i) => {
        const a = i * 2.4 + r() * 0.8, low = i < n * (near ? 0.25 : 0.4), d = near ? 1.15 + r() * 0.5 : 0.15 + r() * 0.35, o = new T3.Sprite(new T3.SpriteMaterial({ map: smokeTexture(), color: (colors || ['#6a6184', '#8d84a8', '#4b4364'])[i % 3], transparent: true, depthWrite: false, opacity: 0, rotation: r() * TAU }));
        o.position.set(x + Math.cos(a) * d, y + (low ? 0.15 + r() * 0.25 : near ? 0.95 + r() * 0.85 : 0.5 + r() * 1.2), z + Math.sin(a) * d); this.g.add(o);
        return { o, wait: r() * 0.14, life: 1 + r() * 0.9, t: 0, big: (size || 1) * (low ? 1.5 : near ? 1.3 : 1.55) * (0.75 + r() * 0.5), turn: (r() - 0.5) * 1.8, max: near ? 0.62 : 0.95, v: V(Math.cos(a) * (low ? 2.1 : 0.9) , low ? 0.25 + r() * 0.3 : 0.7 + r() * 0.9, Math.sin(a) * (low ? 2.1 : 0.9)) };
      });
    }
    update(dt) {
      let live = false; this.t += dt; const at = this.where(); if (at) this.g.position.lerp(_v.set(at.x, at.y, at.z).sub(this.from), Math.min(1, dt * 14));
      for (const q of this.puffs) {
        if (this.t < q.wait) { live = true; continue; } q.t += dt; const u = q.t / q.life; if (u >= 1) { q.o.visible = false; continue; } live = true;
        const drag = Math.pow(0.12, dt); q.v.x *= drag; q.v.z *= drag; q.v.y += (0.45 - q.v.y) * Math.min(1, dt * 2); q.o.position.addScaledVector(q.v, dt); q.o.material.rotation += q.turn * dt; q.o.scale.setScalar(q.big * (0.35 + 1.15 * Math.sqrt(u))); q.o.material.opacity = q.max * Math.min(1, u * 9) * Math.pow(1 - u, 1.35);
      }
      return live;
    }
    remove(scene) { scene.remove(this.g); for (const q of this.puffs) q.o.material.dispose(); }
  }

  // ---- A full-charge missile bursting: flash, fireball, shock rings, streaks and smoke. Looks only.
  const fireMat = (c, hot) => new T3.ShaderMaterial({ transparent: true, depthWrite: false, blending: T3.AdditiveBlending, uniforms: { k: { value: 0 }, a: { value: 1 }, c: { value: new T3.Color(c) }, h: { value: hot } },
    vertexShader: 'varying vec3 n, p, w; uniform float k; void main(){ n=normalize(normalMatrix*normal); w=position; vec3 q=position*(1.+.16*sin(position.x*7.+k*9.)*sin(position.y*8.-k*7.)*sin(position.z*7.5+k*5.)); vec4 v=modelViewMatrix*vec4(q,1.); p=-normalize(v.xyz); gl_Position=projectionMatrix*v; }',
    fragmentShader: `varying vec3 n, p, w; uniform float k, a, h; uniform vec3 c; float g(vec3 x){return sin(x.x)*sin(x.y)*sin(x.z);}
      void main(){ float f=max(dot(normalize(n),p),0.); float s=.5+.5*g(w*9.+k*4.)+.35*g(w*19.-k*7.); float edge=smoothstep(k*1.25-.35,k*1.25+.15,s+.15); vec3 col=mix(c,vec3(1.),h*pow(f,2.5)*(1.-k)); gl_FragColor=vec4(col*(.45+.55*f+.35*s),a*edge*(.3+.5*f)); }` });
  const blast = new T3.IcosahedronGeometry(1, 3), hoop = new T3.RingGeometry(0.82, 1, 44);
  class Boom {
    constructor(scene, e, cam, floor, self) {
      const c = MAGIC[KD[e.team]], F = TEAM[KD[e.team]], glow = F.boom, near = Math.hypot(e.x - cam.x, e.y - cam.y, e.z - cam.z); this.self = self; this.soft = self ? 0.13 : Math.min(1, 0.3 + near / 7); this.t = 0; this.g = new T3.Group(); this.g.position.set(e.x, e.y, e.z); scene.add(this.g); const r = Math.random;
      this.balls = [[c, 1.9, 0.12, 0.6], [glow, 1.2, 0.6, 0.4]].map(([col, size, hot, life]) => { const o = new T3.Mesh(blast, fireMat(col, hot)); o.rotation.set(r() * 6, r() * 6, 0); this.g.add(o); return { o, size, life }; });
      const spr = (color, tex, add) => { const o = new T3.Sprite(new T3.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, opacity: 0, blending: add ? T3.AdditiveBlending : T3.NormalBlending, rotation: r() * 6 })); this.g.add(o); return o; };
      this.flash = spr('#ffffff', gemDot || (gemDot = dotTexture()), true); this.aura = spr(glow, gemDot, true);
      this.hoops = [0, 1].map((i) => { const o = new T3.Mesh(hoop, new T3.MeshBasicMaterial({ color: i ? glow : c, transparent: true, depthWrite: false, side: T3.DoubleSide, forceSinglePass: true, blending: T3.AdditiveBlending })); if (i) o.lookAt(cam.x - e.x, cam.y - e.y, cam.z - e.z); else { o.rotation.x = -Math.PI / 2; o.position.y = Math.max(-1.6, Math.min(0, floor + 0.08 - e.y)); } this.g.add(o); return o; });
      this.rays = Array.from({ length: 16 }, (_, i) => { const u = r() * 1.7 - 0.7, a = i * 2.4 + r(), h = Math.sqrt(Math.max(0, 1 - u * u)), d = V(Math.cos(a) * h, u, Math.sin(a) * h), o = new T3.Mesh(spire, new T3.MeshBasicMaterial({ color: i % 3 ? glow : '#ffffff', transparent: true, depthWrite: false, blending: T3.AdditiveBlending })); o.quaternion.setFromUnitVectors(UP, d); this.g.add(o); return { o, d, far: 1.7 + r() * 1.5, long: 0.5 + r() * 0.5 }; });
      this.fog = Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, o = spr(F.fog[i % 3], smokeTexture(), false); return { o, d: V(Math.cos(a) * (0.5 + r() * 0.6), 0.15 + r() * 0.8, Math.sin(a) * (0.5 + r() * 0.6)), size: 1 + r() * 0.8 }; });
      this.update(0);
    }
    update(dt) {
      const t = this.t += dt, S = this.soft, out = (x) => 1 - Math.pow(1 - Math.min(1, x), 3);
      for (const b of this.balls) { const u = Math.min(1, t / b.life); b.o.visible = u < 1; b.o.scale.setScalar(b.size * (0.25 + 0.75 * out(u * 1.3))); b.o.material.uniforms.k.value = u; b.o.material.uniforms.a.value = S * (1 - u * u); }
      const f = Math.max(0, 1 - t / 0.13); this.flash.material.opacity = this.self ? 0 : f * S * 0.9; this.flash.scale.setScalar(1.6 + t * 10); const h = Math.max(0, 1 - t / 0.6); this.aura.material.opacity = h * h * 0.6 * S; this.aura.scale.setScalar(5 + t * 3);
      this.hoops.forEach((o, i) => { const u = Math.min(1, t / (i ? 0.32 : 0.55)); o.visible = u < 1; o.scale.setScalar(0.3 + out(u) * (i ? 2.1 : 3.3)); o.material.opacity = (1 - u) * (i ? 0.5 : 0.85) * S; });
      for (const q of this.rays) { const u = Math.min(1, t / 0.42), l = q.long * (1 - u) + 0.02; q.o.visible = u < 1; q.o.position.copy(q.d).multiplyScalar(0.3 + out(u) * q.far); q.o.scale.set(0.035, l, 0.035); q.o.material.opacity = (1 - u) * S; }
      for (const q of this.fog) { const u = Math.min(1, Math.max(0, t - 0.1) / 1.15); q.o.position.copy(q.d).multiplyScalar(0.5 + 1.2 * out(u)); q.o.position.y += u * 0.7; q.o.scale.setScalar(q.size * (0.6 + 1.3 * out(u))); q.o.material.opacity = 0.62 * S * Math.min(1, u * 8) * Math.pow(1 - u, 1.4); }
      return t < 1.3;
    }
    remove(scene) { scene.remove(this.g); this.g.traverse((o) => { if (o.material) o.material.dispose(); }); }
  }

  // ---- A warrior's shield breaking into splintered boards, with bits of rim and painted emblem
  const shieldBits = (u) => once('shieldBits' + u, () => {
    const r = rng(83 + u), { field, deep, metal, gold, mark, dot } = SHIELD[u], out = [];
    const cell = (a0, a1, r0, r1, rim) => {
      const at = (a, q) => [Math.cos(a) * q, Math.sin(a) * q], m = (a0 + a1) / 2, pts = r0 ? [at(a0, r0), at(a0, r1), at(m, r1 * 1.01), at(a1, r1), at(a1, r0), at(m, r0 * 1.12)] : [[0, 0], at(a0, r1), at(m, r1 * 1.12), at(a1, r1)];
      const cx = pts.reduce((n, p) => n + p[0], 0) / pts.length, cy = pts.reduce((n, p) => n + p[1], 0) / pts.length, S = flatShape(pts.map(([x, y]) => [(x - cx) * 0.97, (y - cy) * 0.97]), 0.034), k = new Kit(0.08);
      k.add(S, r0 ? (Math.floor(m / (TAU / 4)) % 2 ? deep : field) : mark, 0, 0, -0.018).add(S, '#7a4e2b', 0, 0, 0.018);
      for (let i = 0; i < 3; i++) k.add(spire, '#a9713d', (r() - 0.5) * 0.12, (r() - 0.5) * 0.12, 0.02, r() - 0.5, 0, r() * 6, 0.012, 0.11 + r() * 0.07, 0.012);      // splinters
      if (!r0) k.add(ball, dot, at(m, r1 * 0.55)[0] - cx, at(m, r1 * 0.55)[1] - cy, -0.037, 0, 0, 0, 0.034, 0.034, 0.01);
      if (rim) { const q = at(m, r1 + 0.012); k.add(new T3.TorusGeometry(0.45, 0.034, 6, 4, (a1 - a0) * 0.94).rotateZ(a0 + (a1 - a0) * 0.03), metal, -cx, -cy, -0.012).add(ball, gold, q[0] - cx, q[1] - cy, -0.05, 0, 0, 0, 0.0185); }
      out.push({ geo: k.geo(), x: cx, y: cy });
    };
    let a = 0; const cuts = [0]; while (a < TAU - 0.75) cuts.push(a += 0.5 + r() * 0.3); cuts.push(TAU); for (let i = 1; i < cuts.length; i++) cell(cuts[i - 1], cuts[i], 0.17 + r() * 0.03, 0.44, true); for (let i = 0; i < 5; i++) cell(i * TAU / 5 + 0.2, (i + 1) * TAU / 5 + 0.2, 0, 0.17, false);
    return out;
  });
  class ShieldBreak {
    constructor(scene, team, x, y, z, yaw, from, world) {
      this.g = new T3.Group(); scene.add(this.g); this.t = 0; this.world = world; const r = Math.random, f = root.G.forward(yaw), rx = -f.z, rz = f.x;
      this.bits = shieldBits(team).map((b) => {
        const o = mesh(b.geo, flat); o.position.set(x + rx * b.x, y + b.y, z + rz * b.x); o.rotation.set(0, yaw, 0); this.g.add(o); const k = 1.2 + r() * 2, back = -0.6 - r() * 1.4;
        return { o, v: V((rx * b.x * 6 + f.x * back) + (r() - 0.5) * k, 1.3 + b.y * 4 + r() * 2, (rz * b.x * 6 + f.z * back) + (r() - 0.5) * k), s: V(r() * 14 - 7, r() * 10 - 5, r() * 14 - 7), f: null };
      });
    }
    update(dt) {
      this.t += dt; const end = Math.max(0.01, Math.min(1, (3.2 - this.t) / 0.5));
      for (const b of this.bits) {
        b.v.y -= 11 * dt; b.o.position.addScaledVector(b.v, dt); b.o.rotation.x += b.s.x * dt; b.o.rotation.y += b.s.y * dt; b.o.rotation.z += b.s.z * dt; b.o.scale.setScalar(end);
        if (b.f === null || !(b.n = (b.n || 0) + 1) || b.n % 8 === 0) b.f = this.world.support(b.o.position.x, b.o.position.y + 0.1, b.o.position.z) + 0.04;
        if (b.o.position.y < b.f) { b.o.position.y = b.f; const rest = Math.abs(b.v.y) < 1.3; b.v.set(b.v.x * 0.5, rest ? 0 : -b.v.y * 0.36, b.v.z * 0.5); if (rest) { b.s.set(0, 0, 0); b.v.set(0, 0, 0); b.o.rotation.x += (Math.round(b.o.rotation.x / Math.PI - 0.5) * Math.PI + Math.PI / 2 - b.o.rotation.x) * Math.min(1, dt * 14); b.o.rotation.y *= 1 - Math.min(1, dt * 14); } else b.s.multiplyScalar(0.55); }
      }
      return this.t < 3.2;
    }
    remove(scene) { scene.remove(this.g); }
  }

  // ---- Objective zones: a ring, a wall of light and a marker you can see from anywhere
  class ZoneArt {
    constructor(scene, team) {
      this.team = team; this.kind = team; this.g = new T3.Group(); scene.add(this.g); this.show = 1; const c = this.c = new T3.Color(TEAM[team].well);
      const add = (geo, opacity, y, rx) => { const m = new T3.Mesh(geo, new T3.MeshBasicMaterial({ color: c, transparent: true, opacity, depthWrite: false, side: T3.DoubleSide, forceSinglePass: true, blending: T3.AdditiveBlending })); m.position.y = y; m.rotation.x = rx || 0; m.userData.o = opacity; this.g.add(m); return m; };
      const R = root.G.ZONE.radius; this.disc = add(new T3.CircleGeometry(R, 40), 0.13, 0.05, -Math.PI / 2); this.rim = add(new T3.RingGeometry(R - 0.22, R, 48), 0.9, 0.06, -Math.PI / 2); this.pulse = add(new T3.RingGeometry(0.94, 1, 40), 0.6, 0.07, -Math.PI / 2);
      const mark = signOf(team), plane = new T3.PlaneGeometry(R * 0.95, R * 0.95);      // about half the width of the zone
      this.under = new T3.Mesh(plane, new T3.MeshBasicMaterial({ map: mark, color: 0x07040d, transparent: true, depthWrite: false })); this.sign = new T3.Mesh(plane, new T3.MeshBasicMaterial({ map: mark, color: c, transparent: true, depthWrite: false })); this.shine = new T3.Mesh(plane, new T3.MeshBasicMaterial({ map: mark, color: c, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }));
      [this.under, this.sign, this.shine].forEach((m, i) => { m.rotation.set(-Math.PI / 2, 0, team ? Math.PI : 0); m.position.y = 0.08 + i * 0.012; m.renderOrder = 1 + i; this.g.add(m); }); this.under.scale.setScalar(1.045);
      this.wall = new T3.Mesh(new T3.CylinderGeometry(R, R, 2.6, 48, 1, true), new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending, uniforms: { c: { value: c }, a: { value: 1 } }, vertexShader: 'varying float h; void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h; uniform vec3 c; uniform float a; void main(){gl_FragColor=vec4(c,a*.4*pow(1.-h,2.2));}' }));
      this.wall.position.y = 1.32; this.g.add(this.wall);
      this.cv = document.createElement('canvas'); this.cv.width = 256; this.cv.height = 144; this.tex = new T3.CanvasTexture(this.cv); this.tex.colorSpace = T3.SRGBColorSpace;
      this.mark = new T3.Sprite(new T3.SpriteMaterial({ map: this.tex, depthTest: false, depthWrite: false, fog: false, transparent: true })); this.mark.renderOrder = 18; scene.add(this.mark); this.key = '';
    }
    label(text, hot) {
      const key = text + hot + this.kind; if (key === this.key) return; this.key = key;
      const x = this.cv.getContext('2d'); x.clearRect(0, 0, 256, 144); x.lineJoin = 'round'; x.strokeStyle = 'rgba(10,6,20,.85)'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const col = hot ? '#ffffff' : TEAM[this.kind].ui;
      x.beginPath(); x.moveTo(114, 86); x.lineTo(114, 12); x.lineTo(162, 28); x.lineTo(121, 46); x.lineTo(121, 86); x.closePath(); x.lineWidth = 9; x.stroke(); x.fillStyle = col; x.fill();
      x.font = '800 38px "Alegreya Sans", sans-serif'; x.lineWidth = 9; x.strokeText(text, 128, 116, 246); x.fillStyle = col; x.fillText(text, 128, 116, 246); this.tex.needsUpdate = true;
    }
    update(sim, viewer, cam, dt, time) {
      if (this.kind !== KD[this.team]) { this.kind = KD[this.team]; for (const m of [this.under, this.sign, this.shine]) m.material.map = signOf(this.kind); }
      const z = sim.world.zones[this.team], o = sim.occ, held = o && o.team !== this.team, gone = o && !held;
      this.show += ((gone ? 0 : 1) - this.show) * Math.min(1, dt * 5); const k = this.show;
      this.g.visible = k > 0.02; this.g.position.set(z.x, sim.world.ground(z.x, z.z), z.z);
      // Steady white while it is being captured, with only the ring closing in; the winners' color once the time has run out
      const won = sim.over && sim.how === 'zone' && sim.winner !== this.team, hot = held || won, own = KD[won ? sim.winner : this.team], pale = own === 0;
      const day = this.team === 0; this.c.set(held && !won ? (day ? '#a4a9ba' : '#b2b6c6') : TEAM[own].well);
      for (const m of [this.disc, this.rim, this.pulse]) { m.material.color.copy(this.c); m.material.opacity = m.userData.o * k * (hot && m === this.disc ? (won ? 2.2 : day ? 0.8 : 1.2) : 1); }
      const beat = hot ? 0.6 : 0.5 + 0.5 * Math.sin(time * 1.7); this.sign.material.color.copy(this.c); this.shine.material.color.copy(this.c); if (pale && (won || !held)) { this.sign.material.color.set('#1fa8f5'); this.shine.material.color.set('#2a8fe0'); }      // deeper blue, to stand out on pale ground
      this.under.material.opacity = (this.kind ? 0.42 : 0.75) * k; this.sign.material.opacity = 0.95 * k; this.shine.material.opacity = (this.kind ? 0.2 + 0.55 * beat : 0.1 + 0.45 * beat) * k;
      const t = (time * (held ? 0.9 : 0.35)) % 1; this.pulse.scale.setScalar(won ? z.r : Math.max(0.05, (held ? 1 - t : t) * z.r)); this.wall.material.uniforms.a.value = k * (won ? 1.8 : held ? (day ? 1 : 1.2) : 1);
      const d = Math.hypot(cam.x - z.x, cam.z - z.z), tall = sim.world.ceil ? 3.9 : 5.2;
      this.mark.visible = k > 0.3 && !sim.over && (d > z.r || held);
      this.label(held ? Math.ceil(o.left) + ' s' : viewer === undefined ? 'Wellspring' : viewer === this.team ? 'Defend' : 'Capture', held);
      const q = Math.max(1.6, d * 0.085); this.mark.scale.set(q * 1.78, q, 1); this.mark.position.set(z.x, tall + q * 0.3, z.z); this.mark.material.opacity = k * (d < 9 ? Math.max(0.25, d / 9) : held ? 1 : 0.75);
    }
  }

  // ---- A magic shield breaking: curved panes of coloured glass with bright edges
  const paneGeo = Array.from({ length: 9 }, (_, i) => {
    const r = rng(60 + i), n = 3 + (i % 3), pts = []; for (let k = 0; k < n; k++) { const a = (k + r() * 0.6) / n * 6.283, d = 0.6 + r() * 0.55; pts.push(new T3.Vector3(Math.cos(a) * d, Math.sin(a) * d, 0)); }
    const v = []; for (let k = 1; k < n - 1; k++) v.push(pts[0], pts[k], pts[k + 1]); return { face: new T3.BufferGeometry().setFromPoints(v), rim: new T3.BufferGeometry().setFromPoints(pts) };
  });
  class Glass {
    constructor(scene, team, x, y, z, yaw, from, world, near) {
      this.g = new T3.Group(); scene.add(this.g); this.t = 0; const r = Math.random;
      this.face = new T3.MeshBasicMaterial({ color: MAGIC[team], transparent: true, opacity: 0.5, side: T3.DoubleSide, forceSinglePass: true, depthWrite: false }); this.rim = new T3.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95 });
      this.bits = Array.from({ length: 64 }, (_, i) => {
        const a = (r() - 0.5) * 2.3, h = Math.acos(Math.cos(0.45) - r() * (Math.cos(0.45) - Math.cos(2.55))), d = new T3.Vector3(-Math.sin(yaw + a) * Math.sin(h), Math.cos(h), -Math.cos(yaw + a) * Math.sin(h)), o = new T3.Mesh(paneGeo[i % 9].face, this.face);
        o.add(new T3.LineLoop(paneGeo[i % 9].rim, this.rim)); o.position.set(x + d.x * 1.25, y + 1.05 + d.y * 1.25, z + d.z * 1.25); o.lookAt(o.position.x + d.x, o.position.y + d.y, o.position.z + d.z); o.rotateZ(r() * 6); o.scale.setScalar((near ? 0.11 : 0.14) * (0.5 + r())); this.g.add(o);
        const close = Math.max(0, 1 - Math.hypot(o.position.x - from.x, o.position.y - from.y, o.position.z - from.z) / 1.3), k = 0.6 + r() * 1.3 + close * 2.4;
        return { o, wait: (1 - close) * 0.09, v: V(d.x * k + (r() - 0.5), d.y * k * 0.7 + 0.9 + r() * 1.5, d.z * k + (r() - 0.5)), s: V(r() * 12 - 6, r() * 12 - 6, r() * 12 - 6), f: null };
      });
      this.world = world;
    }
    update(dt) {
      this.t += dt; const a = this.t < 1 ? 1 : Math.max(0, 1 - (this.t - 1) / 0.9); this.face.opacity = 0.5 * a; this.rim.opacity = 0.95 * a;
      for (const b of this.bits) {
        if ((b.wait -= dt) > 0) continue; b.v.y -= 11 * dt; b.o.position.addScaledVector(b.v, dt); b.o.rotation.x += b.s.x * dt; b.o.rotation.y += b.s.y * dt; b.o.rotation.z += b.s.z * dt;
        if (b.f === null) b.f = this.world.support(b.o.position.x, b.o.position.y, b.o.position.z) + 0.03;
        if (b.o.position.y < b.f) { b.o.position.y = b.f; b.v.set(b.v.x * 0.45, Math.abs(b.v.y) > 1.4 ? -b.v.y * 0.32 : 0, b.v.z * 0.45); b.s.multiplyScalar(0.35); }
      }
      return this.t < 1.9;
    }
    remove(scene) { scene.remove(this.g); this.face.dispose(); this.rim.dispose(); }
  }

  // ---- Restoring magic: a ribbon of light from the wizard's staff to the soldier
  const beamGeo = new T3.CylinderGeometry(1, 1, 1, 7, 26, true); beamGeo.rotateX(Math.PI / 2);
  class Beam {
    constructor(scene) {
      this.k = 0; this.g = new T3.Group(); this.g.visible = false; scene.add(this.g);
      this.u = [[0.02, 1], [0.07, 0.5]].map(([r, a], i) => {
        const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, uniforms: { t: { value: 0 }, r: { value: r }, w: { value: i ? 0.12 : 0.75 }, a: { value: 0 }, c: { value: new T3.Color() } },
          vertexShader: 'varying float v; uniform float t, r; void main(){ v=position.z+.5; float e=sin(v*3.14159); vec3 p=position; p.xy=p.xy*r*(1.+.5*sin(v*30.-t*14.))+vec2(sin(v*7.-t*5.),cos(v*6.-t*4.)+.8)*.13*e; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
          fragmentShader: 'varying float v; uniform float t, a, w; uniform vec3 c; void main(){ float f=.6+.4*sin(v*26.-t*16.); gl_FragColor=vec4(mix(c,vec3(1.),f*w),a*f*smoothstep(0.,.06,v)*smoothstep(1.,.94,v)); }' });
        const o = new T3.Mesh(beamGeo, m); o.frustumCulled = false; this.g.add(o); m.userData = { a }; return m;
      });
    }
    update(on, from, to, color, dt, time) {
      this.k += ((on ? 1 : 0) - this.k) * Math.min(1, dt * 9); this.g.visible = this.k > 0.03; if (!on) { for (const m of this.u) m.uniforms.a.value = this.k * m.userData.a; return; }
      const d = from.distanceTo(to); this.g.position.copy(from).lerp(to, 0.5); this.g.lookAt(to); this.g.scale.set(1, 1, Math.max(0.1, d));
      for (const m of this.u) { m.uniforms.t.value = time; m.uniforms.a.value = this.k * m.userData.a; m.uniforms.c.value.set(color); }
    }
  }

  // ---- View ----------------------------------------------------------------
  class View {
    constructor(canvas) {
      const R = this.gl = new T3.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      R.shadowMap.enabled = true; R.shadowMap.type = T3.BasicShadowMap; R.autoClear = false;          // (the shadows are softened in our own shader, see SUNF)
      R.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id);          // what is near comes first, so that the costly shading of whatever it hides is skipped
      this.ratio = Math.min(window.devicePixelRatio || 1, 1.75);
      this.scene = new T3.Scene(); this.cam = new T3.PerspectiveCamera(78, 1, 0.085, 420); this.cam.rotation.order = 'YXZ';
      this.scene.fog = new T3.Fog(0xffffff, 38, 135);
      this.hemi = new T3.HemisphereLight(0xcfeaff, 0x8a7a5a, 1.7); this.scene.add(this.hemi);
      const s = this.sun = new T3.DirectionalLight(0xffe2b0, 2.4); s.castShadow = true; s.shadow.mapSize.set(2048, 2048);
      Object.assign(s.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 130 }); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.05;
      this.scene.add(s, s.target);
      this.sky = new T3.Mesh(new T3.SphereGeometry(300, 32, 20), SKY); this.scene.add(this.sky); this.weather = root.Weather ? new root.Weather(this.scene) : null;
      this.maps = {};
      this.sparks = new Sparks(this.scene, 1400); this.hands = new Hands();
      this.av = []; this.plates = []; this.waves = [0, 1, 2, 3].map(() => new Wave(this.scene)); this.rise = new Rise(this.scene);
      for (let i = 0; i < 12; i++) { const a = new Avatar(this.scene); a.sparks = this.sparks; a.puff = (x, y, z, colors, size) => this.smoke.push(new Smoke(this.scene, x, y, z, () => null, false, colors, size)); a.eye = this.cam.position; this.av.push(a); this.plates.push(new Plate(this.scene)); }
      this.push = Array.from({ length: 12 }, () => ({ x: 0, z: 0 })); this.wisps = new Map();
      this.beams = Array.from({ length: 12 }, () => new Beam(this.scene)); this.debris = []; this.glass = []; this.smoke = []; this.onLand = null;
      this.zones = [new ZoneArt(this.scene, 0), new ZoneArt(this.scene, 1)];
      this.shotMesh = new Map(); this.seen = new Array(12).fill(false); this.scan = 0;
      this.scene.matrixAutoUpdate = this.hands.scene.matrixAutoUpdate = false;                              // so parts that stand still really are left alone
      this.tasks = []; this.coming = null; this.setUpShadows(); this.steps = []; for (let q = this.ratio, on = true; ; q = Math.max(0.6, q * 0.8)) { if (!this.steps.length) this.steps.push([q, on, 2]); this.steps.push([q, on, 1]); if (on && q < 0.9) { this.steps.push([q, on, 0]); this.steps.push([q, on = false, 0]); } else if (!on) this.steps[this.steps.length - 1][2] = 0; if (q <= 0.6) break; }          // sharpness, shadows, surface detail this.step = 0; this.hold = this.good = 0; this.wait = 15; this.usual = 0; try { this.usual = Math.max(0, Math.min(this.steps.length - 3, (localStorage.getItem('last-wizard-pace') | 0) - 1)); } catch (e) { /* none kept */ } this.raised = 99;
      this.arrowGeo = [0, 1, 2, 3, 4].map(flyGeo); this.tips = [0, 1, 2, 3, 4].map(() => []); this.shake = 0; this.resize();
      window.addEventListener('resize', () => this.resize());
    }
    // Who is fighting. Their banners and lamps go up at both bases
    cast(sim) { KD = sim.kinds; for (const k of KD) this.outfit(k); const map = this.maps[sim.world.id]; if (map) this.dress(map, KD); }
    dress(map, kinds) {
      const U = map.userData, key = kinds.join(); for (const i of [0, 1]) { LAMPS.on.value.setComponent(i, kinds[i] === 0 && !i ? 0 : 1); LAMPS[i ? 'b' : 'a'].value.set(TEAM[kinds[i]].lamp); } if (!U.dress || U.worn === key) return; U.worn = key;
      for (const o of U.cloth || []) { o.parent.remove(o); o.geometry.dispose(); U.cast = U.cast.filter((c) => c !== o); } U.cloth = [];
      for (const up of U.roof ? [false, true] : [undefined]) { const g = dressing(U.dress, kinds, up); if (!g) continue; const o = new T3.Mesh(g, built); U.cloth.push(o); o.receiveShadow = true; (up ? U.roof : map).add(o);      // what hangs on a roof goes out of sight with it
        o.updateMatrixWorld(true); o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; U.cast.push(o); }
      this.stillKey = '';
    }
    setWorld(world) {
      this.world = world; for (const q of this.debris) this.scene.remove(q.o); this.debris = []; for (const q of [...this.glass, ...this.smoke]) q.remove(this.scene); this.glass = []; this.smoke = []; for (const a of this.av) if (a.dead) { a.clearDeath(); a.dead = 0; }
      if (!this.maps[world.id]) { const c = this.coming, q = c && c.maker && c.world === world ? c.maker : new MapMaker(world); if (c && c.id === world.id) this.coming = null; q.step(); this.adopt(q); }
      for (const k in this.maps) this.maps[k].visible = k === world.id;
      const deep = this.deep = world.ceil > 0, mine = world.id === 'mine', high = world.id === 'mountain', wide = high || ['castle', 'village', 'manor', 'harbor', 'temple'].includes(world.id); this.sky.visible = !deep; this.roof = this.maps[world.id].userData.roof || null;
      this.gl.setClearColor(deep ? 0x120e18 : 0x000000); this.look = deep ? { fog: ['#4a3626', '#262a3c'], hemi: ['#ffe9cf', '#c9d2ff'], sun: ['#ffe2bd', '#cfe8d0'], near: 12, far: 66 } : { fog: ['#f1d9b4', '#6b5b8a'], hemi: ['#d6eeff', '#a99ae0'], sun: ['#ffe0a8', '#c9b8ff'], near: wide ? 50 : 38, far: wide ? 170 : 135 };
      if (high) Object.assign(this.look, { fog: ['#dbe6f4', '#4c4060'], hemi: ['#e2efff', '#a99ac6'], sun: ['#fff0d6', '#bfb2e6'], near: 46, far: 190 });
      if (world.id === 'harbor') Object.assign(this.look, { fog: ['#d6e6ee', '#51527a'], hemi: ['#d8f0ff', '#9f9ede'], near: 52, far: 185 });
      if (world.id === 'temple') Object.assign(this.look, { fog: ['#f3dcae', '#4a4a7c'], hemi: ['#fff1d2', '#98a0e2'], sun: ['#fff0c4', '#b4c0ff'], near: 56, far: 200 });
      if (mine) Object.assign(this.look, { fog: ['#33261d', '#1c2130'], hemi: ['#fff0dc', '#dde4ff'], near: 20, far: 96 });
      const air = this.maps[world.id].userData.air, baked = { mine: 0.45, catacombs: 0.45, mountain: 0.28, temple: 0.5, manor: 0.6 }[world.id]; SHADE.gridA.value = air.A; SHADE.gridB.value = air.B; SHADE.gridO.value.copy(air.o); SHADE.gridS.value.copy(air.s); SHADE.gridK.value.set(1, baked || 1, 1.55, 0.6); this.air = air; this.flashes = []; this.lightmap(); if (this.weather) this.weather.setWorld(world);
      SKY.uniforms.f.value = world.mood === undefined ? -1 : world.mood; SKY.uniforms.sea.value = world.id === 'harbor' ? 1 : 0; SHADE.haze.value.set(world.w + 2, world.l + 2, 50, world.ceil || world.stage !== undefined ? 0 : 0.94); if (world.look) Object.assign(this.look, world.look);
      for (const k of ['fog', 'hemi', 'sun']) this.look[k] = this.look[k].map((c) => new T3.Color(c));
      this.under = this.under || { fog: ['#3a2b20', '#1f2233'], hemi: ['#ffe9cf', '#c9d2ff'], sun: ['#ffe2bd', '#cfe8d0'] };
      for (const k of ['fog', 'hemi', 'sun']) this.under[k] = this.under[k].map((c) => new T3.Color(c));
    }
    // The baked light of this map, as soon as it has arrived
    lightmap() { const L = this.maps[this.world.id].userData.lm, t = L && L.hash && root.Lightmap ? root.Lightmap.picture(this.world.id) : null; SHADE.lmap.value = t; SHADE.lmK.value = t && t.ready ? 1 : 0; if (t && !t.ready && !t.failed) { const w = this.world; t.coming.then(() => { if (this.world === w) this.lightmap(); }); } }
    // ---- Getting things ready before they are needed, a little each frame
    prepare(id, kinds) { if (root.Lightmap && root.Lightmap.DATA[id]) root.Lightmap.picture(id); for (const k of kinds || []) this.outfit(k); if (!this.maps[id] && !(this.coming && this.coming.id === id)) this.coming = { id, world: null, maker: null }; }
    ready(id) { return !!this.maps[id] && !this.tasks.some((t) => t.map === id); }
    tend(ms) {
      const until = performance.now() + ms; const q = this.coming;
      if (q) { if (!q.world) q.world = getWorld(q.id); else if (!q.maker) q.maker = new MapMaker(q.world); else if (q.maker.step(until)) { this.coming = null; this.adopt(q.maker); } return; }
      while (this.tasks.length && performance.now() < until) { if (this.tasks[0]() === false) return; this.tasks.shift(); if (ms < 4) return; }
    }
    // A finished map joins the scene. What stands still is left alone from now on, and its shadows are drawn once instead of every frame.
    adopt(q) {
      const g = q.g, id = q.world.id, all = []; g.userData.dress = q.dress; g.traverse((o) => { if (o.material === lit) o.material = lampFlame; }); g.userData.cast = []; g.userData.move = []; this.maps[id] = g; g.visible = false; this.scene.add(g); g.updateMatrixWorld(true);
      const walk = (o, free) => {
        if (o.userData.moves) { free = true; g.userData.move.push(o); } if (o.isMesh || o.isPoints || o.isSprite) all.push(o); let still = !free; if (still && o.castShadow) { g.userData.cast.push(o); o.castShadow = false; }
        for (const c of o.children) if (!walk(c, free)) still = false; if (!free) o.matrixAutoUpdate = false; if (still) o.matrixWorldAutoUpdate = false; return still;
      };
      walk(g, false); this.dress(g, KD); const add = (f) => { f.map = id; this.tasks.push(f); }; let since = 0; if (g.userData.lm && g.userData.lm.hash && root.Lightmap) add(() => { const t = root.Lightmap.picture(id); since = since || performance.now(); if (t.ready) this.gl.initTexture(t); else if (!t.failed && performance.now() - since < 8000) return false; }); add(() => { this.gl.compile(g, this.cam, this.scene); }); add(this.compiled());
      for (let i = 0, list = [], n = 0; i < all.length; i++) { const A = all[i].geometry.attributes; list.push(all[i]); for (const k in A) n += (A[k].data || A[k]).array.byteLength; if (n > 2.5e6 || list.length > 30 || i === all.length - 1) { const l = list; add(() => this.glimpse(l)); list = []; n = 0; } }
    }
    // Before the very first picture: the menu can already be used while the graphics driver gets going
    awake(sim) { if (!this.waking) { this.cast(sim); sim.players.forEach((p, i) => this.av[i].build(p.kind, p.role)); this.gl.compile(this.scene, this.cam); this.waking = this.compiled(); } return this.waking(); }
    // Waits, without holding anything up, until the graphics driver has finished what it was given
    compiled() { let t = 0; return () => { t = t || performance.now(); return performance.now() - t > 6000 || this.gl.info.programs.every((p) => p.isReady()); }; }
    // Draws things once in a corner of a picture that is wiped before anyone sees it, so that they are on the graphics chip when they are needed
    glimpse(list, scene, cam) {
      const R = this.gl, was = list.map((o) => [o, o.visible, o.frustumCulled]), up = new Set(), box = R.getViewport(new T3.Vector4());
      for (const o of list) { for (let q = o.parent; q; q = q.parent) if (!q.visible) up.add(q); o.visible = true; o.frustumCulled = false; o.layers.enable(5); } for (const q of up) q.visible = true;
      R.shadowMap.autoUpdate = false; R.setViewport(0, 0, 4, 4); try { R.render(scene || this.scene, cam || this.peep); } finally { R.setViewport(box); R.shadowMap.autoUpdate = true; for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; o.layers.disable(5); } for (const q of up) q.visible = false; }
    }
    // Everything that can turn up in the middle of a battle: every pair of hands, every effect, the way each fighter falls
    stock() {
      const things = (root) => { const l = []; root.traverse((o) => { if (o.isMesh || o.isLine || o.isPoints || o.isSprite) l.push(o); }); return l; }, H = this.spare = new Hands(), E = this.larder = new T3.Group(), T = this.tasks; E.visible = E.matrixWorldAutoUpdate = false; E.position.y = -400; this.scene.add(E);
this.clothes = this.clothes || [];
      const at = { x: 0, y: 0, z: 0, team: 0 }, put = (geo, mat) => { const o = new T3.Mesh(geo, mat); o.castShadow = true; E.add(o); }, spr = (map, o) => E.add(new T3.Sprite(new T3.SpriteMaterial({ map, depthWrite: false, ...o })));
      T.push(() => { const F = this.fades = { flat: fadeMat(), lit: new T3.MeshBasicMaterial({ vertexColors: true, transparent: true }) }; put(box, F.flat); put(box, F.lit); for (const m of [veil, ...GHOST.flatMap((g) => [g.flat, g.lit])]) put(box, m); put(orb, new T3.MeshBasicMaterial({ color: 0xffffff }));
        spr(this.sparks.tex, { blending: T3.AdditiveBlending }); spr(flameTexture(0), { transparent: true }); spr(flameTexture(0), { transparent: true, blending: T3.AdditiveBlending }); for (const g of [...this.arrowGeo, ...shardGeo, ...rubble()]) put(g, flat); E.add(...FLURRY.map((n, i) => flurryMesh(i, 2))); put(box, stoneMat().m); put(box, soulMat().m); put(box, waiting().body); put(waiting().pool, waiting().halo); });
      T.push(() => { new Smoke(E, 0, 0, 0, () => null, false); new Boom(E, at, { x: 0, y: 3, z: 0 }, 0, false); }, () => { new Glass(E, 0, 0, 0, 0, 0, at, null, false); });
      this.stocked = true; const early = this.clothes.splice(0); for (const k of early) this.outfit(k);
      T.push(() => { this.gl.compile(this.scene, this.cam); }, this.compiled(), () => {
        const own = new Set(Object.values(this.maps)), l = []; for (const c of this.scene.children) if (!own.has(c) && !c.isLight) l.push(...things(c)); const next = []; for (let i = 0; i < l.length; i += 60) { const part = l.slice(i, i + 60); next.push(() => this.glimpse(part.filter((o) => { let q = o; while (q.parent) q = q.parent; return q === this.scene; }))); } T.splice(1, 0, ...next);
      });
    }
    // Makes everything one people can wear, hold and leave behind, a little each frame, before a match needs it
    outfit(kind) {
      const L = this.clothes = this.clothes || []; if (L.includes(kind)) return; L.push(kind); if (!this.stocked) return;
      const T = this.tasks, H = this.spare, E = this.larder, things = (root) => { const l = []; root.traverse((o) => { if (o.isMesh || o.isLine || o.isPoints || o.isSprite) l.push(o); }); return l; }, roles = ['warrior', 'wizard', 'hunter', 'assassin'];
      for (const role of roles) T.push(() => { H.build(kind, role); this.gl.compile(H.scene, H.cam); }, this.compiled(), () => { H.build(kind, role); H.scene.updateMatrixWorld(); const l = things(H.scene); this.glimpse(l, H.scene, H.cam); if (role === 'assassin') { for (const g of [H.R, H.L]) setGhost(g, 1); this.glimpse(things(H.scene), H.scene, H.cam); for (const g of [H.R, H.L]) setGhost(g, -1); } });
      const box = new T3.Group(); E.add(box); T.push(() => new ShieldBreak(box, kind, 0, 0, 0, 0, null, null), () => signOf(kind));
      for (const role of roles) T.push(() => { const P = bodyParts(kind, role), F = this.fades, put = (geo, mat) => { const o = new T3.Mesh(geo, mat); o.castShadow = true; box.add(o); }; for (const k of ['torso', 'head', 'armU', 'armF', 'legU', 'legF', 'beard', 'weapon', 'shield', 'quiver', 'orb']) if (P[k]) put(P[k], flat); if (role === 'wizard' && F) { put(P.torso, soulMat().m); put(P.torso, F.flat); if (kind === 3) put(P.torso, stoneMat().m); } for (const k in P.far) if (P.far[k]) put(P.far[k], flat); if (P.chips) for (const k in P.chips) for (const c of P.chips[k]) put(c.geo, F ? F.flat : flat); });
      T.push(() => { box.updateMatrixWorld(true); const l = things(box), next = []; for (let i = 0; i < l.length; i += 60) next.push(() => this.glimpse(l.slice(i, i + 60))); T.splice(1, 0, ...next); });
    }
    // ---- Shadows. Those of the map itself are baked into one sharp picture of the whole map when it is entered, and after that only looked up.
    // Each frame then draws nothing but the things that move.
    setUpShadows() {
      const R = this.gl, S = this.sun.shadow, most = Math.min(4096, R.capabilities.maxTextureSize); this.peep = new T3.PerspectiveCamera(); this.peep.layers.set(5); for (const o of [this.hemi, this.sun]) o.layers.enable(5);
      Kit.small = true; this.stillKey = ''; R.domElement.addEventListener('webglcontextrestored', () => { this.stillKey = ''; });
      const sheet = (w, h) => { const t = new T3.WebGLRenderTarget(w, h, { minFilter: T3.NearestFilter, magFilter: T3.NearestFilter, format: T3.RedFormat, generateMipmaps: false }), d = t.depthTexture = new T3.DepthTexture(w, h, T3.UnsignedShortType); d.minFilter = d.magFilter = T3.LinearFilter; d.compareFunction = T3.LessEqualCompare; return t; };
      const far = this.far = new T3.DirectionalLight(); far.castShadow = true; far.shadow.mapSize.set(most, Math.round(most * 0.69)); far.shadow.map = sheet(most, Math.round(most * 0.69)); S.map = sheet(S.mapSize.x, S.mapSize.y);
      SHADE.still.value = far.shadow.map.depthTexture; SHADE.live.value = S.map.depthTexture; SHADE.stillM.value = far.shadow.matrix; SHADE.liveM.value = S.matrix; SHADE.sunT.value.set(1 / most, 1 / Math.round(most * 0.69), 1 / S.mapSize.x, 1 / S.mapSize.y);
      const draw = R.shadowMap.render; R.shadowMap.render = (lights, scene, cam) => {
        const map = scene === this.scene && R.shadowMap.autoUpdate && this.world && this.maps[this.world.id]; if (map && this.sunway) {
          const key = [this.world.id, this.sunway, this.roof ? this.roof.visible : ''].join(); if (key !== this.stillKey) {
            this.stillKey = key; this.aim(this.world, this.sunway); const sight = map.userData.sight; if (sight) sight.show(null); const hid = []; for (const l of [scene.children, map.userData.move]) for (const o of l) if (o !== map && !o.isLight && o.visible) { o.visible = false; hid.push(o); } for (const o of map.userData.cast) o.castShadow = true;
            draw.call(R.shadowMap, [far], scene, cam); for (const o of map.userData.cast) o.castShadow = false; for (const o of hid) o.visible = true; if (sight) sight.show(this.from, this.end);
          }
        }
        draw.call(R.shadowMap, lights, scene, cam);
      };
    }
    // Points the light that bakes the shadows, so that its picture just holds the map, with the map's length along its longer side. way: where the sun stands
    aim(world, way) {
      const far = this.far, C = far.shadow.camera, d = V(...way).normalize(), up = Math.abs(d.x) > 0.99 ? V(0, 0, 1) : V(1, 0, 0), x = up.clone().cross(d).normalize(), y = d.clone().cross(x), lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9), p = V(0, 0, 0), PAD = world.stage === undefined ? 14 : 2;
      for (const a of [-1, 1]) for (const b of [-4, 15]) for (const c of [-1, 1]) { p.set(a * (world.w + PAD), b, c * (world.l + PAD)); const q = V(p.dot(x), p.dot(y), p.dot(d)); lo.min(q); hi.max(q); }
      const w = hi.x - lo.x, h = hi.y - lo.y, k = 0.69, W = Math.max(w, h / k), H = W * k, mx = (lo.x + hi.x) / 2, my = (lo.y + hi.y) / 2; C.up.copy(up); far.position.copy(d).multiplyScalar(100); far.updateMatrixWorld(); far.target.updateMatrixWorld();
      Object.assign(C, { left: mx - W / 2, right: mx + W / 2, bottom: my - H / 2, top: my + H / 2, near: 100 - hi.z - 45, far: 100 - lo.z + 4 }); C.updateProjectionMatrix();
    }
    resize() {
      const w = window.innerWidth, h = window.innerHeight; this.gl.setPixelRatio(this.ratio); this.gl.setSize(w, h, false);
      for (const c of [this.cam, this.hands.cam]) { c.aspect = w / h; c.updateProjectionMatrix(); }
      // On tall, narrow screens widen the view so the weapon stays in sight at the side
      const a = w / h, fit = (deg, need) => 2 * Math.atan(Math.tan(deg * Math.PI / 360) * Math.max(1, need / a)) * 180 / Math.PI;
      this.cam.fov = Math.min(96, fit(78, 0.9)); this.hands.cam.fov = fit(62, 1.12); this.cam.updateProjectionMatrix(); this.hands.cam.updateProjectionMatrix();
    }
    event(e, sim, me) {
      KD = sim.kinds;
      const p = e.id !== undefined ? sim.players[e.id] : null;
      if (e.t === 'pick') this.sparks.burst(e.x, e.y + 0.2, e.z, '#ffffff', 8, 1.2, 0.45, 1.6);
      if (e.t === 'swing' && e.jab) { this.av[e.id].shove = 1; if (e.id === me) this.hands.shove = 1; }
      else if (e.t === 'swing' || (e.t === 'shoot' && e.kind === 'arrow')) { this.av[e.id].swing = 0; this.av[e.id].wide = (p.role === 'warrior' || p.role === 'wizard') && !!e.strong; if (e.id === me) { this.hands.swing = 0; this.hands.kick = 1; this.hands.wide = !!e.strong; } }
      if (e.t === 'shoot' && e.kind === 'missile' && e.id === me) this.hands.kick = 1.4;
      const seen = p && !(p.cloak > 0 && me >= 0 && sim.players[me].team !== p.team);      // nothing gives a cloaked enemy away
      if ((e.t === 'hit' && e.dmg !== 0) || e.t === 'drain') this.av[e.id].flash = 1;
      if (((e.t === 'heal' && (e.step === 'health' || e.step === 'bonus')) || e.t === 'soulheal') && seen) this.rise.go(p, e.step === 'bonus' || e.extra ? BONUS : HEALTH[p.kind], e.id === me);
      if (e.t === 'hit') { if (e.id !== me) this.sparks.burst(e.x, e.y, e.z, TEAM[p.kind].hit, 14, 4, 0.5, 1); else this.shake = 0.5; }
      if (e.t === 'reflect') for (const o of [this.av[e.id], e.id === me && this.hands]) if (o && o.gleam) o.gleam.flash();
      if (e.t === 'block' || e.t === 'reflect') { this.sparks.burst(e.x, e.y, e.z, e.t === 'block' ? TEAM[p.kind].glow : '#fff3c4', e.t === 'block' ? 16 : 26, e.t === 'block' ? 5 : 7, 0.4); if (e.id === me) { this.hands.block = 1; this.shake = 0.2; } }
      if (e.t === 'swing' && e.strong && p.role === 'wizard') { const w = this.waves.find((w) => w.t >= 1) || this.waves[0]; w.go(p); const f = root.G.forward(p.yaw); for (let i = -4; i <= 4; i++) { const a = i * 0.34, q = Math.cos(a), k = Math.sin(a); this.sparks.burst(p.x + (f.x * q - f.z * k) * 2.7, p.y + 1.3, p.z + (f.z * q + f.x * k) * 2.7, MAGIC[p.kind], 5, 1.6, 0.45); } }
      if (e.t === 'swing' && e.strong && p.role === 'warrior') { const f = root.G.forward(p.yaw); for (let i = -4; i <= 4; i++) { const a = i * 0.33, q = Math.cos(a), k = Math.sin(a); this.sparks.burst(p.x + (f.x * q - f.z * k) * 2.3, p.y + 1.15, p.z + (f.z * q + f.x * k) * 2.3, '#fff1c4', 3, 1.2, 0.35); } }
      if (e.t === 'shatter') { for (const c of ['#c9d3dc', TEAM[p.kind].glow, '#ffd968']) this.sparks.burst(e.x, e.y, e.z, c, e.id === me ? 5 : 20, 7, e.id === me ? 0.5 : 0.8, 1); if (e.id === me) this.shake = 0.7;
        const f = root.G.forward(e.yaw), k = e.id === me ? 0.8 : 0.62; this.glass.push(new ShieldBreak(this.scene, p.kind, p.x + f.x * k - f.z * -0.12, p.y + (e.id === me ? 1.42 : 1.12), p.z + f.z * k + f.x * -0.12, e.yaw, e, sim.world)); }
      if (e.t === 'fizzle') { for (const tm of KD) this.sparks.burst(e.x, e.y, e.z, TEAM[tm].glow, 16, 4.5, 0.45); this.sparks.burst(e.x, e.y, e.z, '#ffffff', 10, 2, 0.3); }
      if (e.t === 'drop') { this.av[e.id].shaky = true; if (e.id === me) this.hands.shaky = true;
        const f = root.G.forward(p.yaw), k = e.id === me ? 0.95 : 0.55, o = mesh(bodyParts(p.kind, 'assassin').weapon); o.position.set(p.x + f.x * k - f.z * 0.25, p.y + 1.25, p.z + f.z * k + f.x * 0.25); o.rotation.set(-0.6, p.yaw, 0); this.scene.add(o);
        this.debris.push({ o, whole: true, team: p.team, v: V(f.x * 1.1, 1.3, f.z * 1.1), s: V(-7, 0, 3), life: 4, floor: p.grounded ? p.y : sim.world.floorAt(p.x, p.y, p.z) });
      }
      if (e.t === 'arrow' && e.id !== me) this.sparks.burst(p.x, p.y + 1.4, p.z, TEAM[p.kind].glow, 10, 1.6, 0.5, 1);
      if (e.t === 'heal' && e.step !== 'health' && e.step !== 'bonus') { const f = root.G.forward(p.yaw), k = e.id === me ? 1.6 : 0.4; this.sparks.burst(p.x + f.x * k, p.y + 1.15, p.z + f.z * k, TEAM[p.kind].glow, e.id === me ? 16 : 34, 3, 0.7, 0.6); }
      if (e.t === 'snap') { const f = root.G.forward(p.yaw), k = e.id === me ? 2.4 : 0.9; for (const c of ['#e8f1f8', TEAM[p.kind].glow]) this.sparks.burst(p.x + f.x * k, p.y + 1.2, p.z + f.z * k, c, e.id === me ? 9 : 16, 4, 0.6, 1); }
      if (e.t === 'splash') { this.sparks.burst(e.x, -1.35, e.z, '#e6f8ff', 46, 3.6, 0.8, 4.2); this.sparks.burst(e.x, -1.4, e.z, '#8fd0ea', 26, 4.6, 0.6, 1.6); }
      if (e.t === 'drain' && e.id !== me) this.sparks.burst(p.x, p.y + 1.2, p.z, '#9a7bd0', 18, 1.1, 1.1, 1.4);
      if (e.t === 'lapse' && e.id !== me) this.sparks.burst(p.x, p.y + 1.1, p.z, '#ffffff', 6, 0.7, 0.8, 0.4);
      if (e.t === 'push') { for (const o of e.id === me ? [this.av[e.id], this.hands] : [this.av[e.id]]) if (e.right) o.rshove = 1; else o.shove = o.sweep = 1; const f = root.G.forward(p.yaw); for (let i = e.id === me ? 3 : 1; i < 5; i++) this.sparks.burst(p.x + f.x * i * 0.7, p.y + 1.1, p.z + f.z * i * 0.7, '#dff3ff', 7, 2.4, 0.35); }
      if (e.t === 'glass') { this.glass.push(new Glass(this.scene, p.kind, p.x, p.y, p.z, e.yaw, e, sim.world, e.id === me)); this.sparks.burst(e.x, e.y, e.z, '#ffffff', e.id === me ? 8 : 20, 5, 0.4); if (e.id === me) this.shake = 0.6; }
      if (e.t === 'break') this.sparks.burst(e.x, e.y, e.z, '#ffd968', 20, 5, 0.6);
      if (e.t === 'thud' && !(e.kind === 'missile' && e.full)) this.sparks.burst(e.x, e.y, e.z, e.kind === 'missile' ? TEAM[KD[e.team]].glow : '#c8b48a', e.kind === 'missile' ? (e.full ? 26 : 10) : 5, e.kind === 'missile' ? (e.full ? 6 : 3.5) : 2, 0.5);
      if (e.t === 'fade') this.sparks.burst(e.x, e.y, e.z, TEAM[KD[e.team]].glow, e.kind === 'missile' ? 14 : 5, 1.2, 0.6);
      if (e.t === 'kill') {
        const k = sim.players[e.by], dx = p.x - k.x, dz = p.z - k.z, d = Math.hypot(dx, dz) || 1; this.push[e.id] = { x: dx / d, z: dz / d, how: e.how, full: e.full }; this.sparks.burst(e.x, e.y + 1, e.z, e.wizard ? '#ffd968' : TEAM[p.kind].glow, e.wizard ? 130 : 34, e.wizard ? 9 : 5, e.wizard ? 1.5 : 0.8, 2); }
      if (e.t === 'spawn' && e.id !== me) this.sparks.burst(p.x, p.y + 0.8, p.z, TEAM[p.kind].glow, 26, 3, 0.8, 2);
      if (e.t === 'zone') { const z = sim.world.zones[1 - e.team]; for (let i = 0; i < 12; i++) this.sparks.burst(z.x + Math.sin(i * 0.52) * z.r, 0.4, z.z + Math.cos(i * 0.52) * z.r, '#ffffff', 5, 3, 1, 3); }
      if (e.t === 'cloak') { this.av[e.id].sweep = this.av[e.id].shove = 0; if (e.id === me) this.hands.sweep = this.hands.shove = 0; }
      if (e.t === 'boom') this.flash(e.x, e.y + 0.3, e.z, MAGIC[KD[e.team]], e.on === me && me >= 0 ? 3 : 6, 13, 0.65);
      if (e.t === 'thud' && e.kind === 'missile' && !e.full) this.flash(e.x, e.y, e.z, MAGIC[KD[e.team]], 2.6, 5.5, 0.35);
      if (e.t === 'swing' && e.strong && p.role === 'wizard') this.flash(p.x, p.y + 1.2, p.z, MAGIC[p.kind], 4.5, 8, 0.55, p);
      if (e.t === 'spawn' && e.id !== me) this.flash(p.x, p.y + 1, p.z, MAGIC[p.kind], 3, 6, 0.8);
      if (e.t === 'kill') this.flash(e.x, e.y + 1, e.z, MAGIC[p.kind], e.wizard ? 7 : 2.4, e.wizard ? 13 : 6, e.wizard ? 1.3 : 0.5);
      if (e.t === 'boom') { const hit = e.on === me && me >= 0, c = this.cam.position, d = Math.hypot(e.x - c.x, e.y - c.y, e.z - c.z); this.smoke.push(new Boom(this.scene, e, c, sim.world.floorAt(e.x, e.y, e.z), hit)); this.sparks.burst(e.x, e.y, e.z, TEAM[KD[e.team]].glow, hit ? 0 : 46, 8, 0.8, 1.5); this.sparks.burst(e.x, e.y, e.z, '#ffffff', hit ? 0 : 12, 5, 0.5, 1); if (d < 11) this.shake = Math.max(this.shake, 0.75 * (1 - d / 11)); }
      if (e.t === 'bump') { this.sparks.burst(e.x, e.y, e.z, '#ffe3b0', 14, 4, 0.4, 1); if (e.id === me) this.shake = 0.6; }
      if (e.t === 'bounce' && !e.soft) this.sparks.burst(e.x, e.y, e.z, e.hard ? '#ffe9a8' : '#e8d9b8', e.hard ? 12 : 7, 3, 0.35, 0.6);
      if (e.t === 'cloak') { const born = sim; this.smoke.push(new Smoke(this.scene, p.x, p.y, p.z, () => (p.alive && this.sim === born ? { x: p.px + (p.x - p.px) * this.alpha, y: p.py + (p.y - p.py) * this.alpha, z: p.pz + (p.z - p.pz) * this.alpha } : null), e.id === me)); }
    }
    // A burst of light that fades: power in the middle, how far it reaches, how long it lasts
    flash(x, y, z, color, power, reach, life, who) { if (this.flashes.length > 24) this.flashes.shift(); this.flashes.push({ x, y, z, c: new T3.Color(color), power, reach, life, t: 0, who }); }
    // Everything magic that shines right now, and the eight that matter most from here
    shine(sim, alpha, dt, cam, time) {
      const all = this.glows = this.glows || [], put = (x, y, z, c, power, reach) => { if (power > 0.02 && Number.isFinite(x + y + z)) { const d = Math.hypot(x - cam.x, y - cam.y, z - cam.z); all.push({ x, y, z, c, power, reach, w: power * reach / (4 + Math.max(0, d - reach * 0.5)) }); } }; all.length = 0;
      const tone = this.tones || (this.tones = MAGIC.map((m) => new T3.Color(m))), wells = this.wells || (this.wells = TEAM.map((t) => new T3.Color(t.well)));
      for (const f of this.flashes) { f.t += dt; const k = 1 - f.t / f.life; if (k <= 0) continue; if (f.who) { f.x = f.who.x; f.y = f.who.y + 1.2; f.z = f.who.z; } put(f.x, f.y, f.z, f.c, f.power * k * k, f.reach); } this.flashes = this.flashes.filter((f) => f.t < f.life);
      for (const s of sim.shots) if (s.kind === 'missile' && !s.dead) put(s.x + (s.vx || 0) * alpha / 60, s.y + (s.vy || 0) * alpha / 60, s.z + (s.vz || 0) * alpha / 60, tone[KD[s.team]], s.full ? 3.6 : 1.9, s.full ? 8.5 : 5.5);
      for (const p of sim.players) { if (!p.alive || p.away) continue; const k = p.charge || 0; if (k > 0.05 || p.role === 'wizard') { const f = root.G.forward(p.yaw); put(p.x + f.x * 0.7, p.y + 1.45, p.z + f.z * 0.7, tone[p.kind], (p.role === 'wizard' ? 0.35 : 0) + k * k * (1.5 + (k >= 1 ? 0.25 * Math.sin(time * 9) : 0)), 4.6); } }
      if (!cam.stage) sim.world.zones.forEach((z, i) => { const held = sim.zone && sim.zone[i] && sim.zone[i].hold > 0 ? 1 : 0, q = this.zones[i]; put(z.x, 1.1, z.z, wells[q.kind], 1.15 + 0.3 * Math.sin(time * 2.2 + i) + held * 0.5, 9.5); });
      all.sort((a, b) => b.w - a.w); const n = Math.min(SHADE.fine.value > 0 ? MANY : 4, all.length); SHADE.glowN.value = n; for (let i = 0; i < n; i++) { const g = all[i]; SHADE.glowP.value[i].set(g.x, g.y, g.z, g.reach); SHADE.glowC.value[i].set(g.c.r * g.power, g.c.g * g.power, g.c.b * g.power); }
    }
    // The light where you stand, for your own hands: they hang in front of the picture, outside the map
    feel(sim, dt, cam) {
      const H = this.hands, G = this.air, [nx, ny, nz] = G.n, f = (v, n) => Math.max(0, Math.min(n - 1.001, v - 0.5)), X = f(cam.x - G.o.x, nx), Y = f(cam.y - 0.3 - G.o.y, ny), Z = f(cam.z - G.o.z, nz), i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z), u = X - i, v = Y - j, w = Z - k, O = this.felt || (this.felt = { sun: 1, sky: 1, c: new T3.Color(), d: new T3.Vector3(0, 1, 0) }), q = [0, 0, 0, 0, 0, 0, 0];
      for (let c = 0; c < 8; c++) { const a = c & 1, b = c >> 1 & 1, e = c >> 2, m = (a ? u : 1 - u) * (b ? v : 1 - v) * (e ? w : 1 - w), o = (((k + e) * ny + j + b) * nx + i + a) * 4; for (let n = 0; n < 3; n++) { const s = G.a[o + n] / 255; q[n] += s * s * 2 * m * (this.hemi.intensity > 0 ? 1.6 : 1); q[n + 4] += (G.b[o + n] - 128) / 126 * m; } q[3] += G.a[o + 3] / 255 * m; }
      const side = cam.z < 0 ? 0 : 1, hi = Math.max(q[0], q[1], q[2]), lo = Math.min(q[0], q[1], q[2]), sat = hi ? Math.min(1, (hi - lo) / hi * 1.2) : 0; if (side ? LAMPS.on.value.y : LAMPS.on.value.x) { const L = side ? LAMPS.b.value : LAMPS.a.value; q[0] = hi * (1 - sat + L.r * sat); q[1] = hi * (1 - sat + L.g * sat); q[2] = hi * (1 - sat + L.b * sat); }
      let r = q[0], g = q[1], b = q[2], dx = q[4] * hi, dy = q[5] * hi, dz = q[6] * hi; for (const o of this.glows) { const x = o.x - cam.x, y = o.y - cam.y, z = o.z - cam.z, d = Math.hypot(x, y, z), a = 1 - d / o.reach; if (a <= 0 || d < 0.9) continue; const p = a * a * o.power; r += o.c.r * p; g += o.c.g * p; b += o.c.b * p; dx += x / d * p; dy += y / d * p; dz += z / d * p; }
      const s = this.sun.position, t = this.sun.target.position, sx = s.x - t.x, sy = s.y - t.y, sz = s.z - t.z, l = 40 / Math.hypot(sx, sy, sz), open = cam.y < -0.5 || this.deep ? 0.35 : this.world.segHit(cam.x, cam.y, cam.z, cam.x + sx * l, cam.y + sy * l, cam.z + sz * l) < 0 ? 1 : 0.12, ease = Math.min(1, dt * 7), turn = _q.copy(this.cam.quaternion).invert();
      O.sun += (open - O.sun) * ease; O.sky += (0.45 + 0.55 * q[3] - O.sky) * ease; O.c.r += (r - O.c.r) * ease; O.c.g += (g - O.c.g) * ease; O.c.b += (b - O.c.b) * ease; O.d.lerp(_p.set(dx, dy + 0.15, dz), ease);
      H.sky.color.copy(this.hemi.color); H.sky.groundColor.copy(this.hemi.groundColor); H.sky.intensity = this.hemi.intensity * O.sky * 1.08; H.sky.position.set(0, 1, 0).applyQuaternion(turn); H.day.color.copy(this.sun.color); H.day.intensity = this.sun.intensity * O.sun * 0.8 * (1 - passing(cam.x, cam.y, cam.z)); H.day.position.set(sx, sy, sz).normalize().applyQuaternion(turn); H.fire.color.copy(O.c); H.fire.intensity = 1.7; H.fire.position.copy(O.d).normalize().applyQuaternion(turn);
    }
    // cam: { x, y, z, yaw, pitch, me } - me is the id seen through its own eyes, or -1
    draw(sim, alpha, dt, cam) {
      if (KD !== sim.kinds) KD = sim.kinds;
      this.pace();                                // before drawing: changing the sharpness wipes the picture
      this.sim = sim; this.alpha = alpha;
      const time = this.time = (this.time || 0) + dt, C = this.cam, me = cam.me;
      this.shake = Math.max(0, this.shake - dt * 2);
      C.position.set(cam.x, cam.y, cam.z);
      const wet = me >= 0 && sim.players[me].swim; if (wet) C.position.y += Math.sin(time * 2.3) * 0.055;
      C.rotation.set(cam.pitch + (Math.random() - 0.5) * this.shake * 0.05, cam.yaw + (Math.random() - 0.5) * this.shake * 0.05, 0);
      const b = biome(cam.z), K = this.look, F = this.scene.fog, above = this.deep && cam.y > this.world.ceil;
      // Ease into torchlight on the way down a ramp
      const u = this.dim = !this.world.under ? 0 : Math.max(0, Math.min(1, (0.2 - cam.y) / 1.8)), U = this.under, tint = (t, k) => t.copy(K[k][0]).lerp(K[k][1], b).lerp(_c.copy(U[k][0]).lerp(U[k][1], b), u), go = (p, q) => p + (q - p) * u;
      tint(F.color, 'fog'); F.near = go(above ? 70 : K.near, 9); F.far = go(above ? 260 : K.far, 46); if (this.roof) this.roof.visible = this.deep ? !above : me >= 0 || cam.y < 8;
      tint(this.hemi.color, 'hemi'); tint(this.sun.color, 'sun');
      this.sun.intensity = go(this.deep ? 0.8 : 3.05 - b * 0.75, 0.8); this.hemi.intensity = go(this.deep ? 1.75 : 1.4 + b * 0.5, 1.75);
      const sx = Math.round(cam.x / 2) * 2, sz = Math.round(cam.z / 2) * 2, q = this.deep ? [7, 50, -9] : this.world.sun || [26, 46, -34];
      this.sun.position.set(sx + q[0], q[1], sz + q[2]); this.sun.target.position.set(sx, 0, sz); this.sunway = q; SHADE.sunD.value.set(...q).normalize(); SHADE.sunK.value.set(this.sun.castShadow ? 1 : 0, 1, SHADE.fine.value > 0 ? 1 : 0, 0); this.sky.position.copy(C.position);

      this.shine(sim, alpha, dt, cam, time);
      const viewer = cam.team;
      const scan = (this.scan -= dt) <= 0; if (scan) this.scan = 0.15;
      for (const q of this.zones) { q.update(sim, viewer, cam, dt, time); if (cam.stage) q.mark.visible = false; q.wall.visible = !cam.stage; }
      const count = [sim.wizardsLeft(0), sim.wizardsLeft(1)];
      sim.players.forEach((p, i) => {
        const x = p.px + (p.x - p.px) * alpha, y = p.py + (p.y - p.py) * alpha, z = p.pz + (p.z - p.pz) * alpha, A = this.av[i], S = this.plates[i].sp;
        if (p.away) { if (A.dead) { A.clearDeath(); A.dead = 0; } A.root.visible = S.visible = false; return; }          // takes no part in this scene
        const ally = viewer === undefined || viewer === p.team;
        A.update(p, x, y, z, dt, time, ally, sim.world, this.push[i]);
        if (i === me) { A.root.visible = false; S.visible = false; return; }
        const d = Math.hypot(x - cam.x, y + 1.5 - cam.y, z - cam.z); A.distance(d);
        if (scan) this.seen[i] = sim.world.segHit(cam.x, cam.y, cam.z, x, y + 1.7, z) < 0;
        // Enemy wizards always show, unless their side has fewer wizards left than ours
        const marked = !ally && p.role === 'wizard' && count[p.team] >= count[viewer];
        S.visible = !cam.stage && p.alive && (ally || marked || (this.seen[i] && p.cloak <= 0));
        if (S.visible) {
          this.plates[i].draw(p, ally);
          const k = Math.max(1.15, d * 0.105) ; S.scale.set(k * 2, k * 0.625, 1);
          S.position.set(x, y + TEAM[p.kind].tall[p.role === 'wizard' ? 0 : 1] + k * 0.12, z); S.center.set(0.5, 0.4); S.material.opacity = p.cloak > 0 ? 0.5 : this.seen[i] ? 1 : 0.55;
        }
        if (p.alive && p.protect > 0 && Math.random() < 0.3) this.sparks.burst(x, y + 0.2, z, TEAM[p.kind].glow, 1, 0.8, 0.6, 2);
      });

      // Wizards healing soldiers and rebuilding gear nearby
      const spot = (p, wiz) => {               // where the light leaves a staff or arrives at a soldier
        const f = root.G.forward(p.id === me ? cam.yaw : p.yaw), rx = -f.z, rz = f.x, own = p.id === me, x = p.px + (p.x - p.px) * alpha, y = p.py + (p.y - p.py) * alpha, z = p.pz + (p.z - p.pz) * alpha;
        const body = !wiz && !p.broken && !(p.role === 'hunter' && p.arrows < RULES.arrows), side = body ? 0 : wiz ? 0.42 : p.role === 'warrior' ? -0.35 : 0.3, up = wiz ? (own ? 1.72 : 2.05) : own ? (body ? 1.05 : 1.18) : body ? 1.1 : p.role === 'hunter' ? 1.35 : 1, fwd = own ? 0.75 : wiz ? 0.3 : body ? 0.28 : p.role === 'hunter' ? -0.3 : 0.25;
        return V(x + rx * side + f.x * fwd, y + up, z + rz * side + f.z * fwd);
      };
      sim.players.forEach((p, i) => {
        const on = p.alive && (p.supply || (p.healer >= 0 && sim.players[p.healer].alive)) && (p.broken || (p.role === 'hunter' && p.arrows < RULES.arrows) || (p.healer >= 0 && sim.careStep(p) !== null)), B = this.beams[i];
        if (!on && B.k < 0.03) { B.g.visible = false; return; }
        if (on) { const to = spot(p, false); const z = sim.world.zones[p.team]; B.update(true, p.supply ? V(z.x, sim.world.ground(z.x, z.z) + 0.15, z.z) : spot(sim.players[p.healer], true), to, MAGIC[p.kind], dt, time); if (dt && i !== me && Math.random() < 0.3) this.sparks.burst(to.x, to.y, to.z, TEAM[p.kind].glow, 1, 0.9, 0.5, 1.2); } else B.update(false, null, null, null, dt, time);
      });
      for (const w of this.waves) w.update(dt, alpha, w.p && w.p.id === me ? cam.yaw : w.p ? w.p.yaw : 0);
      // Souls on their way to a wizard
      const flying = new Set();
      for (const q of sim.souls) {
        flying.add(q.id); const w = sim.players[q.to]; let o = this.wisps.get(q.id);
        if (!o) { o = new T3.Group(); for (const [c, k] of [[TEAM[KD[w.team]].glow, 0.85], ['#ffffff', 0.3]]) { const h = new T3.Sprite(new T3.SpriteMaterial({ map: this.sparks.tex, color: c, blending: T3.AdditiveBlending, depthWrite: false })); h.scale.setScalar(k); o.add(h); } this.scene.add(o); this.wisps.set(q.id, o); }
        const u = Math.min(1, q.t / RULES.soulTime), e = u * u * (3 - 2 * u), to = spot(w, false), a = time * 9 + q.id, r = 0.35 * Math.sin(u * Math.PI);
        o.position.set(q.x + (to.x - q.x) * e + Math.cos(a) * r, q.y + (to.y + (w.id === me ? -0.15 : 0.2) - q.y) * e + Math.sin(u * Math.PI) * 1.5, q.z + (to.z - q.z) * e + Math.sin(a) * r); o.scale.setScalar(w.id === me ? 1 - 0.65 * e : 1);
        if (dt) this.sparks.burst(o.position.x, o.position.y, o.position.z, TEAM[KD[w.team]].glow, w.id === me && u > 0.7 ? 0 : 2, 0.5, 0.55, 0.9);
      }
      for (const [id, o] of this.wisps) if (!flying.has(id)) { this.scene.remove(o); this.wisps.delete(id); }
      this.smoke = this.smoke.filter((q) => q.update(dt) || (q.remove(this.scene), false));
      this.glass = this.glass.filter((q) => q.update(dt) || (q.remove(this.scene), false));
      // Dropped daggers and their pieces
      this.debris = this.debris.filter((q) => {
        q.v.y -= 11 * dt; q.o.position.addScaledVector(q.v, dt); q.o.rotation.x += q.s.x * dt; q.o.rotation.z += q.s.z * dt; q.life -= dt;
        if (q.o.position.y < q.floor + 0.05) {
          q.o.position.y = q.floor + 0.05;
          if (q.whole) {
            const at = q.o.position; this.sparks.burst(at.x, at.y + 0.05, at.z, '#e8f1f8', 14, 3.2, 0.5, 1.5); this.sparks.burst(at.x, at.y + 0.05, at.z, TEAM[KD[q.team]].glow, 10, 2.4, 0.7, 1.5);
            for (let i = 0; i < 7; i++) { const o = mesh(shardGeo[i % 2 ? KD[q.team] : 5], flat); o.position.set(at.x, at.y + 0.05, at.z); o.scale.setScalar(0.6 + Math.random() * 0.7); this.scene.add(o); const a = Math.random() * 6.28, k = 0.8 + Math.random() * 1.6; this.debris.push({ o, v: V(Math.cos(a) * k, 1.6 + Math.random() * 1.8, Math.sin(a) * k), s: V(Math.random() * 20 - 10, 0, Math.random() * 20 - 10), life: 1.8, floor: q.floor }); }
            if (this.onLand) this.onLand({ x: at.x, z: at.z }); this.scene.remove(q.o); return false;
          }
          q.v.set(q.v.x * 0.35, Math.abs(q.v.y) > 1 ? -q.v.y * 0.3 : 0, q.v.z * 0.35); q.s.multiplyScalar(0.4);
        }
        if (q.life < 0.4) q.o.scale.multiplyScalar(Math.max(0, 1 - dt * 6));
        if (q.life <= 0) { this.scene.remove(q.o); return false; }
        return true;
      });

      if (sim.carts.length && !this.carts) this.carts = new root.MineCarts(this.scene); if (this.carts) this.carts.update(sim.carts, alpha, dt, time, this.sparks);
      if (this.weather) this.weather.update(time, dt, cam, SHADE.fine.value);
      const tick = this.maps[this.world.id].userData.tick; if (tick) tick(time, cam, sim, dt, alpha);
      const W = waiting(), beat = 0.5 + 0.5 * Math.sin(time * 4.2); W.body.opacity = 0.1 + 0.32 * beat; W.halo.opacity = 0.2 + 0.45 * beat;
      const live = new Set();
      for (const s of sim.shots) {
        live.add(s.id); let o = this.shotMesh.get(s.id);
        if (!o) {
          if (s.kind === 'arrow') {
            o = mesh(this.arrowGeo[KD[s.team]]);
            if (s.full) { const t = this.tips[KD[s.team]].pop() || this.tip(KD[s.team]); o.add(t); o.tip = t; t.heat.k = 1; }      // a charged arrow's point keeps glowing until it hits something
          }
          else {
            o = new T3.Group(); o.add(new T3.Mesh(orb, new T3.MeshBasicMaterial({ color: 0xffffff }))); o.children[0].scale.setScalar(0.15);
            const h = new T3.Sprite(new T3.SpriteMaterial({ map: this.sparks.tex, color: TEAM[KD[s.team]].glow, blending: T3.AdditiveBlending, depthWrite: false })); h.scale.setScalar(1.7); o.add(h); o.scale.setScalar(s.full ? 1 : 0.5);
          }
          this.shotMesh.set(s.id, o); this.scene.add(o); o.born = 0;
        }
        o.born += dt; if (o.tip) o.tip.heat.set(s.full && !s.spent && !s.rest, dt, time); const back = s.rest || s.net ? 0 : (1 - alpha) / 60;
        o.position.set(s.x - s.vx * back, s.y - s.vy * back, s.z - s.vz * back);
        if (s.owner === me && !s.spent && !s.back) { const k = Math.max(0, 1 - o.born * 6); o.position.x += Math.cos(cam.yaw) * 0.32 * k; o.position.z -= Math.sin(cam.yaw) * 0.32 * k; o.position.y -= 0.12 * k; }
        if (s.kind === 'arrow' && s.spent) {        // cartwheels away, then lies flat, or stands where it struck the ground
          if (!s.rest) { if (!o.spin) { o.spin = V(Math.random() - 0.5, Math.random() - 0.5, 0).normalize(); o.rate = 15 + Math.random() * 9; } o.rotateOnAxis(o.spin, o.rate * dt); }
          else if (!o.lain) { o.lain = true; if (s.stuck) { const l = Math.hypot(s.vx, s.vy, s.vz) || 1; o.lookAt(o.position.x - s.vx, o.position.y - Math.min(s.vy, -0.35 * l), o.position.z - s.vz); o.up3 = V(-s.vx / l, 0.35, -s.vz / l).multiplyScalar(0.36); } else { o.rotation.set(0, Math.atan2(s.vx, s.vz) + 0.7, 0); o.up3 = V(0, 0.02, 0); } }
          if (o.up3) o.position.add(o.up3); if (!s.rest) o.scale.setScalar(Math.max(0.01, Math.min(1, s.life / 0.35)));
          else {
            if (!o.wait) { o.wait = new T3.Group(); const b = new T3.Mesh(o.geometry, W.body), h = new T3.Mesh(W.pool, W.halo); b.scale.set(1.5, 1.5, 1.02); o.updateMatrixWorld(); h.position.copy(o.worldToLocal(_u.set(s.x, s.y + 0.02, s.z))); h.quaternion.copy(o.quaternion).invert(); o.wait.add(b, h); o.add(o.wait); }      // light on the ground around it
            if (s.sink) { if (!o.gone) { o.gone = 0.001; o.wait.visible = false; o.material = flat.clone(); o.material.transparent = true; o.castShadow = false; } o.gone = Math.min(1, o.gone + dt); o.position.y -= 0.5 * o.gone; o.material.opacity = 1 - o.gone; }
          }
        } else if (s.kind === 'missile' && !s.full && o.scale.x > 0.5) o.scale.setScalar(Math.max(0.5, o.scale.x - dt * 5));      // lost its charge on the way
        else if (s.kind === 'arrow') o.lookAt(o.position.x - s.vx, o.position.y - s.vy, o.position.z - s.vz);
        if (s.kind === 'missile') this.sparks.burst(o.position.x, o.position.y, o.position.z, TEAM[KD[s.team]].glow, s.full ? 2 : 1, s.full ? 0.7 : 0.3, s.full ? 0.5 : 0.3);
      }
      for (const [id, o] of this.shotMesh) if (!live.has(id)) { if (o.tip) { o.remove(o.tip); this.tips[o.tip.team].push(o.tip); } this.scene.remove(o); if (o.gone) o.material.dispose(); this.shotMesh.delete(id); }
      this.sparks.update(dt); this.rise.update(dt, alpha);
      const sight = this.maps[this.world.id].userData.sight; this.from = me >= 0 ? C.position : null; this.end = this.deep ? F.far + 1 : 0; if (sight) sight.show(this.from, this.end);
      const R = this.gl; R.clear(); R.render(this.scene, C);
      if (sim.world.water) for (const p of sim.players) if (p.alive && p.swim && Math.random() < dt * (3 + Math.hypot(p.vx, p.vz) * 5)) this.sparks.burst(p.x + (Math.random() - 0.5) * 0.7, -1.38, p.z + (Math.random() - 0.5) * 0.7, '#d9f4ff', 2, 1.1, 0.45, 1.2);
      if (me >= 0 && !wet) { this.feel(sim, dt, cam); this.hands.update(sim.players[me], dt, cam.bob, cam.sway, time); R.clearDepth(); R.render(this.hands.scene, this.hands.cam); }
    }
    // The glow for a flying arrow's point, which is bigger than the one on the bow
    tip(team) { const g = new T3.Group(); g.scale.setScalar(1.4); g.position.z = 0.742; g.heat = new Heat(g, 'hunter', team); g.team = team; return g; }
    // On a machine that can't keep up, lowers sharpness first and then shadows. Once it has run well for a while they come back one step at a time.
    pace() {
      if (this.usual) { const n = this.usual; this.usual = 0; const k = this.steps[n]; if (k[1]) this.quality(n); }          // start about where this device settled last time
      const now = performance.now(), dt = (now - (this.last || now)) / 1000; this.last = now; const stop = dt > 0.25, twice = this.stopped; this.stopped = stop; if (dt <= 0 || (stop && !twice)) return;      // a single stop, or a hidden tab, says nothing about drawing speed
      const k = Math.min(0.1, dt * 1.8); this.avg = (this.avg || 0.016) * (1 - k) + Math.min(dt, 0.05) * k; this.hold += dt; this.raised += dt; this.good = this.avg < 0.0195 ? this.good + dt : 0;
      const slow = this.avg > 0.036; if (this.avg > 0.026 && this.hold > (slow ? 1.6 : 3) && this.step < this.steps.length - 1) { if (this.quality(Math.min(this.steps.length - 1, this.step + (slow ? 2 : 1))) && this.raised < 20) { this.wait = Math.min(480, this.wait * 2); this.raised = 99; } }      // that was too much: wait longer before the next try
      else if (this.step > 0 && this.good > this.wait && this.hold > 5 && this.quality(this.step - 1)) this.raised = 0;
    }
    // One step more or less: first the finest detail on characters farther away goes, then sharpness, then fabric, grain and relief, then shadows
    quality(n) {
      const [ratio, shade, fine] = this.steps[n]; if (shade !== this.sun.castShadow && !this.lit(shade)) return false;
      SHADE.fine.value = fine; this.step = n; try { localStorage.setItem('last-wizard-pace', n); } catch (e) { /* not kept */ } this.hold = this.good = 0; this.avg = 0.016; if (shade !== this.sun.castShadow) { this.sun.castShadow = shade; this.stillKey = ''; } if (ratio !== this.ratio) { this.ratio = ratio; this.resize(); } return true;
    }
    // Shaders with and without shadows differ, so the other kind is made in the background before the switch
    lit(shade) {
      const key = shade + this.world.id; if (this.litKey !== key) { this.litKey = key; this.sun.castShadow = shade; this.gl.compile(this.scene, this.cam); this.sun.castShadow = !shade; this.litDone = this.compiled(); return false; }
      if (!this.litDone()) return false; this.litKey = ''; return true;
    }
  }
  root.View = View; root.TEAM = TEAM; root.ICONS = ICONS;
})(window);
