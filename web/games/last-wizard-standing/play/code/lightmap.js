// Baked lamplight. Every wall, floor and larger thing on a map has a place in one big picture (a light map) that holds the light of all lamps on it, shadows included.
// The pictures are worked out ahead of time (see bake/) and only looked up here. Which spot of which wall belongs where is worked out again when a map is built;
// it always comes out the same, and if it ever should not, the coarser light in the air (lightGrid in view.js) is used instead.
(function (root) {
  'use strict';
  const { T3, SHADE } = root.ViewKit, DENSE = 8, WIDE = 4096, REACH = 11.0371, SMALL = 0.2987;       // DENSE: dots per meter. SMALL: nothing smaller than this gets a place
  const DATA = root.LIGHTS || {}, round = Math.round, floor = Math.floor, ceil = Math.ceil;
  // Which pieces belong to the picture: what stands still, is solid, and doesn't sway
  const takes = (o) => o.isMesh && !o.isInstancedMesh && o.material.userData && o.material.userData.still && o.geometry.attributes.mat && o.geometry.attributes.normal;

  // Lays out a finished map. out: what the baker needs, if it asks
  function* unwrap(g, world, lamps, out) {
    const D = DATA[world.id], dead = D && D.dead && !out ? Uint8Array.from(atob(D.dead), (c) => c.charCodeAt(0)) : null, list = [], charts = [];
    g.updateMatrixWorld(true); g.traverse((o) => { if (takes(o)) list.push(o); });
    const L0 = [1e9, 1e9, 1e9], L1 = [-1e9, -1e9, -1e9]; for (const l of lamps) for (const [k, v] of [l.x, l.y, l.z].entries()) { L0[k] = Math.min(L0[k], v - REACH - 3); L1[k] = Math.max(L1[k], v + REACH + 3); }
    for (const o of list) {
      yield; const G = o.geometry, P = G.attributes.position.array, ix = G.index ? G.index.array : null, n = (ix ? ix.length : P.length / 3) / 3, Ma = G.attributes.mat, mat = Ma.data ? Ma.data.array : Ma.array, ms = Ma.data ? Ma.data.stride : 1, mo = Ma.data ? Ma.offset : 0;
      const side = new Uint8Array(n).fill(9), at = new Int32Array(n * 3), up = new Int32Array(n); let size = 1; while (size < n * 6) size *= 2; const slots = new Int32Array(size).fill(-1), where = new Int32Array(n * 9); let many = 0;
      const find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, first = new Int32Array(n * 3 * 1).fill(-1);
      for (let t = 0; t < n; t++) {
        up[t] = t; const a = (ix ? ix[t * 3] : t * 3) * 3, b = (ix ? ix[t * 3 + 1] : t * 3 + 1) * 3, c = (ix ? ix[t * 3 + 2] : t * 3 + 2) * 3, m = mat[a / 3 * ms + mo]; if ((m & 15) === 10 || m > 63) continue;
        const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, X = Math.abs(x) * 1.0007, Y = Math.abs(y) * 1.0013, Z = Math.abs(z); if (X + Y + Z < 1e-9) continue;
        let s = ix ? 2 : Y >= X && Y >= Z ? (y > 0 ? 2 : 3) : X >= Z ? (x > 0 ? 0 : 1) : (z > 0 ? 4 : 5); side[t] = s;
        // Only within a block of space, so that nothing in a group lies behind something else of it
        if (!ix) { const w = s >> 1, e = (k) => (P[a + k] + P[b + k] + P[c + k]) / 3, D = w === 1 ? 3 : 4, T = w === 1 ? 32 : 16; s += 8 * ((floor(e(w) / D + 64.013) & 127) * 1024 + (floor(e(w === 0 ? 2 : 0) / T + 16.007) & 31) * 32 + (floor(e(w === 2 ? 1 : w === 1 ? 2 : 1) / T + 16.007) & 31)); }
        for (let k = 0; k < 3; k++) {          // triangles that share a corner and face the same way belong together
          const i = k === 0 ? a : k === 1 ? b : c, qx = round(P[i] * 256 + 0.37), qy = round(P[i + 1] * 256 + 0.37), qz = round(P[i + 2] * 256 + 0.37); let h = (Math.imul(qx, 73856093) ^ Math.imul(qy, 19349663) ^ Math.imul(qz, 83492791) ^ Math.imul(s, 2654435)) & (size - 1);
          for (;;) { const w = slots[h]; if (w < 0) { slots[h] = many; where[many * 3] = qx; where[many * 3 + 1] = qy; where[many * 3 + 2] = qz; at[many] = s; first[many++] = t; break; } if (where[w * 3] === qx && where[w * 3 + 1] === qy && where[w * 3 + 2] === qz && at[w] === s) { const p = find(first[w]), q = find(t); if (p < q) up[q] = p; else up[p] = q; break; } h = (h + 1) & (size - 1); }
        }
        if ((t & 8191) === 8191) yield;
      }
      const mine = new Map(); for (let t = 0; t < n; t++) { if (side[t] === 9) continue; const r = find(t); let q = mine.get(r); if (!q) { mine.set(r, q = { s: side[t], tris: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], o }); } q.tris.push(t); for (let k = 0; k < 3; k++) { const i = (ix ? ix[t * 3 + k] : t * 3 + k) * 3; for (let w = 0; w < 3; w++) { const v = P[i + w]; if (v < q.lo[w]) q.lo[w] = v; if (v > q.hi[w]) q.hi[w] = v; } } }
      for (const q of mine.values()) {
        if (ix) for (let k = 0; k < 3; k++) { q.lo[k] = Math.max(q.lo[k], L0[k]); q.hi[k] = Math.min(q.hi[k], L1[k]); }         // the ground goes on and on, but the lamplight doesn't
        const long = Math.max(q.hi[0] - q.lo[0], q.hi[1] - q.lo[1], q.hi[2] - q.lo[2]); if (long < SMALL) continue;
        let near = false; for (const l of lamps) { const dx = Math.max(q.lo[0] - l.x, 0, l.x - q.hi[0]), dy = Math.max(q.lo[1] - l.y, 0, l.y - q.hi[1]), dz = Math.max(q.lo[2] - l.z, 0, l.z - q.hi[2]); if (dx * dx + dy * dy + dz * dz > REACH * REACH) continue; const s = q.s, v = s < 2 ? l.x : s < 4 ? l.y : l.z, a = s >> 1; if (s & 1 ? v < q.hi[a] + 0.3013 : v > q.lo[a] - 0.3013) { near = true; break; } } if (!near) continue;
        const a = q.s < 2 ? 2 : 0, b = q.s < 4 && q.s > 1 ? 2 : 1, u0 = floor(q.lo[a] * DENSE + 0.002), v0 = floor(q.lo[b] * DENSE + 0.002); q.a = a; q.b = b; q.u0 = u0; q.v0 = v0; q.w = ceil(q.hi[a] * DENSE - 0.002) - u0 + 2; q.h = ceil(q.hi[b] * DENSE - 0.002) - v0 + 2; q.id = charts.length; charts.push(q);
      }
    }
    yield; let hash = charts.length; for (const q of charts) hash = (Math.imul(hash, 31) + q.w * 7919 + q.h * 104729 + q.u0 * 13 + q.v0 * 17 + q.s) | 0;
    if (!out && (!D || D.hash !== hash)) { if (D) console.warn('light map of ' + world.id + ' does not fit'); return null; }
    // Places: rows of charts of much the same height
    const live = charts.filter((q) => !(dead && dead[q.id >> 3] >> (q.id & 7) & 1)).sort((p, q) => q.h - p.h || q.w - p.w || p.id - q.id); let x = 0, y = 0, row = 0; for (const q of live) { if (x + q.w > WIDE) { x = 0; y += row; row = 0; } q.x = x; q.y = y; x += q.w; if (q.h > row) row = q.h; } const H = Math.max(4, ceil((y + row) / 4) * 4);
    const black = new Set(charts.filter((q) => q.x === undefined)), by = new Map(); for (const q of charts) { if (!by.has(q.o)) by.set(q.o, []); by.get(q.o).push(q); }
    for (const [o, all] of by) {
      yield; const G = o.geometry, P = G.attributes.position.array, ix = G.index ? G.index.array : null, A = new Uint16Array(P.length / 3 * 2), light = G.userData.light, C = G.attributes.color, half = C.data && C.data.isFloat16BufferAttribute, from = half ? T3.DataUtils.fromHalfFloat : (v) => v, to = half ? T3.DataUtils.toHalfFloat : (v) => v, ca = C.data ? C.data.array : C.array, cs = C.data ? C.data.stride : 3, N = G.attributes.normal, na = N.data ? N.data.array : N.array, ns = N.data ? N.data.stride : 3, calm = out && light ? new Float32Array(P.length) : null, nn = [0, 0, 0]; let count = 0;
      for (const q of all) for (const t of q.tris) for (let k = 0; k < 3; k++) {
        const v = ix ? ix[t * 3 + k] : t * 3 + k; if (black.has(q)) A[v * 2] = A[v * 2 + 1] = 65535; else { A[v * 2] = round((Math.max(q.lo[q.a], Math.min(q.hi[q.a], P[v * 3 + q.a])) * DENSE - q.u0 + 1 + q.x) / WIDE * 65535); A[v * 2 + 1] = round((Math.max(q.lo[q.b], Math.min(q.hi[q.b], P[v * 3 + q.b])) * DENSE - q.v0 + 1 + q.y) / H * 65535); }
        if (light) {         // the lamps are taken out of the colors again, since they are in the picture now
          nn[0] = na[v * ns] / 32767; nn[1] = na[v * ns + 1] / 32767; nn[2] = na[v * ns + 2] / 32767; const L = light(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], nn), l0 = L[0], l1 = L[1], l2 = L[2], K = light.calm(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], nn); if (calm) { calm[v * 3] = K[0]; calm[v * 3 + 1] = K[1]; calm[v * 3 + 2] = K[2]; }
          ca[v * cs] = to(from(ca[v * cs]) * K[0] / l0); ca[v * cs + 1] = to(from(ca[v * cs + 1]) * K[1] / l1); ca[v * cs + 2] = to(from(ca[v * cs + 2]) * K[2] / l2); if ((++count & 16383) === 0) yield;
        }
      }
      G.setAttribute('lm', new T3.BufferAttribute(A, 2, true)); if (out) out(o, all, calm, light);
    }
    return { W: WIDE, H, hash, n: charts.length, charts: out ? charts : null };
  }

  // The picture itself. It may come after the map is already in use
  const pictures = {}, KEEP = 3;       // one takes 8 to 40 MB, so only the last few are kept
  function picture(id) {
    if (pictures[id]) return pictures[id]; const old = Object.keys(pictures); if (old.length >= KEEP) for (const k of old.filter((k) => pictures[k] !== SHADE.lmap.value).slice(0, old.length - KEEP + 1)) { const q = pictures[k]; q.dispose(); if (q.image && q.image.close) q.image.close(); delete pictures[k]; }
    const t = pictures[id] = new T3.Texture(); t.flipY = false; t.minFilter = t.magFilter = T3.LinearFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.ready = false;
    t.coming = (async () => { const r = await fetch((root.ASSETS||((p)=>p))('light/' + id + '.webp')); if (!r.ok) throw new Error(id); const b = await r.blob(); t.image = root.createImageBitmap ? await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }) : await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(b); }); t.needsUpdate = true; t.ready = true; })().catch(() => { t.failed = true; });          // without it, the coarser light in the air will do
    return t;
  }
  root.Lightmap = { unwrap, picture, DATA, DENSE, WIDE };
})(window);
