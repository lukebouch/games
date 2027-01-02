// The last step of making a map. Its pieces are sorted into blocks of much the same size, and corners that several triangles share are kept only once, so the graphics chip has
// far less to do. And it is known ahead of time which blocks can be seen from where (see bake/), so whatever is hidden behind walls or trees isn't drawn at all.
(function (root) {
  'use strict';
  const { T3 } = root.ViewKit, BLOCK = 14, CELL = 4, LEVEL = 3, floor = Math.floor;
  const fit = (o) => o.isMesh && !o.isInstancedMesh && o.material.userData && o.material.userData.still && !o.userData.moves && o.geometry.attributes.color;

  function* pack(g) {
    const groups = new Map(), old = []; g.updateMatrixWorld(true);
    const walk = (o, free) => { if (o.userData.moves) free = true; if (!free && fit(o) && o.parent) { const k = [o.material.uuid, o.castShadow, o.receiveShadow, o.parent.uuid].join(); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o); old.push(o); } for (const c of o.children) walk(c, free); };
    walk(g, false); const blocks = [];
    for (const list of groups.values()) {
      const cells = new Map(), srcs = [];          // which triangles lie in which block
      for (const o of list) {
        yield; const G = o.geometry, A = G.attributes, ix = G.index ? G.index.array : null, P = A.position.array, n = (ix ? ix.length : P.length / 3) / 3, view = (a) => (a ? { a: a.data ? a.data.array : a.array, s: a.data ? a.data.stride : a.itemSize, o: a.data ? a.offset : 0 } : null), still = o.matrixWorld.elements.every((v, i) => v === (i % 5 === 0 ? 1 : 0));
        const s = { P, ix, N: view(A.normal), M: view(A.mat), C: view(A.color), half: !!(A.color.data && A.color.data.isFloat16BufferAttribute), L: A.lm ? A.lm.array : null, m: still ? null : o.matrixWorld.elements, r: still ? null : new T3.Matrix3().getNormalMatrix(o.matrixWorld).elements }; const id = srcs.push(s) - 1;
        for (let t = 0; t < n; t++) {
          const a = (ix ? ix[t * 3] : t * 3) * 3, b = (ix ? ix[t * 3 + 1] : t * 3 + 1) * 3, c = (ix ? ix[t * 3 + 2] : t * 3 + 2) * 3; let x = (P[a] + P[b] + P[c]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3; if (s.m) { const y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, e = s.m, X = e[0] * x + e[4] * y + e[8] * z + e[12]; z = e[2] * x + e[6] * y + e[10] * z + e[14]; x = X; }
          const k = (floor(x / BLOCK + 64.017) & 127) * 128 + (floor(z / BLOCK + 64.017) & 127); let q = cells.get(k); if (!q) cells.set(k, q = { k, ids: [], tris: [] }); q.ids.push(id); q.tris.push(t); if ((t & 16383) === 16383) yield;
        }
      }
      const W = new Float32Array(3), WU = new Uint32Array(W.buffer), { toHalfFloat } = T3.DataUtils;
      for (const q of [...cells.values()].sort((a, b) => a.k - b.k)) {
        const n = q.tris.length, room = n * 3, P2 = new Uint32Array(room * 3), N2 = new Int16Array(room * 4), C2 = new Uint16Array(room * 4), lm = srcs.some((s) => s.L), L2 = lm ? new Uint16Array(room * 2) : null, index = new Uint32Array(room); let size = 64; while (size < room * 1.5) size *= 2; const slots = new Int32Array(size).fill(-1); let many = 0;
        for (let i = 0; i < n; i++) {
          const s = srcs[q.ids[i]], t = q.tris[i]; for (let k = 0; k < 3; k++) {
            const v = s.ix ? s.ix[t * 3 + k] : t * 3 + k, p = v * 3; let x = s.P[p], y = s.P[p + 1], z = s.P[p + 2]; if (s.m) { const e = s.m, X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13]; z = e[2] * x + e[6] * y + e[10] * z + e[14]; x = X; y = Y; } W[0] = x + 0; W[1] = y + 0; W[2] = z + 0;
            let n0, n1, n2; { const N = s.N, w = v * N.s + N.o; n0 = N.a[w]; n1 = N.a[w + 1]; n2 = N.a[w + 2]; if (N.a instanceof Float32Array) { n0 = Math.round(n0 * 32767); n1 = Math.round(n1 * 32767); n2 = Math.round(n2 * 32767); } if (s.r) { const e = s.r, X = e[0] * n0 + e[3] * n1 + e[6] * n2, Y = e[1] * n0 + e[4] * n1 + e[7] * n2, Z = e[2] * n0 + e[5] * n1 + e[8] * n2, l = 32767 / (Math.hypot(X, Y, Z) || 1); n0 = Math.round(X * l); n1 = Math.round(Y * l); n2 = Math.round(Z * l); } }
            const m = s.M ? s.M.a[v * s.M.s + s.M.o] : 0, cw = v * s.C.s + s.C.o; let c0 = s.C.a[cw], c1 = s.C.a[cw + 1], c2 = s.C.a[cw + 2]; if (!s.half) { c0 = toHalfFloat(c0); c1 = toHalfFloat(c1); c2 = toHalfFloat(c2); } const l0 = s.L ? s.L[v * 2] : 0, l1 = s.L ? s.L[v * 2 + 1] : 0;
            let h = Math.imul(WU[0], 73856093) ^ Math.imul(WU[1], 19349663) ^ Math.imul(WU[2], 83492791) ^ Math.imul((n0 & 65535) | (n1 << 16), 2654435761) ^ Math.imul((n2 & 65535) | (m << 16), 1540483477) ^ Math.imul(c0 | (c1 << 16), 374761393) ^ Math.imul(c2 | (l0 << 16), 668265263) ^ Math.imul(l1, 2246822519); h ^= h >>> 15; h = Math.imul(h, 2246822519); h = (h ^ (h >>> 13)) & (size - 1); let at;
            for (;;) { at = slots[h]; if (at < 0) { at = slots[h] = many++; const a3 = at * 3, a4 = at * 4; P2[a3] = WU[0]; P2[a3 + 1] = WU[1]; P2[a3 + 2] = WU[2]; N2[a4] = n0; N2[a4 + 1] = n1; N2[a4 + 2] = n2; N2[a4 + 3] = m; C2[a4] = c0; C2[a4 + 1] = c1; C2[a4 + 2] = c2; if (lm) { L2[at * 2] = l0; L2[at * 2 + 1] = l1; } break; }
              const a3 = at * 3, a4 = at * 4; if (P2[a3] === WU[0] && P2[a3 + 1] === WU[1] && P2[a3 + 2] === WU[2] && N2[a4] === n0 && N2[a4 + 1] === n1 && N2[a4 + 2] === n2 && N2[a4 + 3] === m && C2[a4] === c0 && C2[a4 + 1] === c1 && C2[a4 + 2] === c2 && (!lm || (L2[at * 2] === l0 && L2[at * 2 + 1] === l1))) break; h = (h + 1) & (size - 1); }
            index[i * 3 + k] = at;
          }
          if ((i & 4095) === 4095) yield;
        }
        const G = new T3.BufferGeometry(), nb = new T3.InterleavedBuffer(N2.slice(0, many * 4), 4), cb = new T3.InterleavedBuffer(C2.slice(0, many * 4), 4); cb.isFloat16BufferAttribute = true;
        G.setAttribute('position', new T3.BufferAttribute(new Float32Array(P2.buffer.slice(0, many * 12)), 3)); G.setAttribute('normal', new T3.InterleavedBufferAttribute(nb, 3, 0, true)); G.setAttribute('mat', new T3.InterleavedBufferAttribute(nb, 1, 3)); G.setAttribute('color', new T3.InterleavedBufferAttribute(cb, 3, 0)); if (lm) G.setAttribute('lm', new T3.BufferAttribute(L2.slice(0, many * 2), 2, true));
        G.setIndex(new T3.BufferAttribute(many < 65536 ? new Uint16Array(index) : index, 1)); G.computeBoundingSphere(); G.computeBoundingBox(); const o = list[0], M = new T3.Mesh(G, o.material); M.castShadow = o.castShadow; M.receiveShadow = o.receiveShadow; M.userData.block = blocks.length; o.parent.add(M); blocks.push(M); yield;
      }
    }
    for (const o of old) { o.parent.remove(o); o.geometry.dispose(); }
    return blocks;
  }

  // ---- Which blocks can be seen from a place: for every stretch of 4 by 4 by 3 meters where someone can stand, a row of bits. Unknown places see everything
  class Sight {
    constructor(world, blocks) {
      this.blocks = blocks; this.world = world; this.rows = null; this.last = null; if (world.stage !== undefined || root.__bake || !root.fetch) return;
      fetch((root.ASSETS||((p)=>p))('light/' + world.id + '.json')).then((r) => (r.ok ? r.json() : null)).then((D) => { if (!D) return; if (D.n !== blocks.length) { console.warn('sight lines of ' + world.id + ' do not fit'); return; }
        const B = Uint8Array.from(atob(D.rows), (c) => c.charCodeAt(0)), w = (D.n + 7) >> 3; this.rows = new Map(D.cells.map((c, i) => [c, B.subarray(D.row[i] * w, (D.row[i] + 1) * w)])); }).catch(() => { /* then everything is drawn */ });
    }
    static key(x, y, z) { return (floor(x / CELL + 32) * 64 + floor(z / CELL + 32)) * 16 + Math.max(0, Math.min(15, floor((y + 6) / LEVEL))); }
    // cam: where the eye is, or null to show everything
    // far: nothing is visible beyond this distance
    show(cam, far) {
      if (far && cam) { this.last = undefined; const row = this.rows ? this.rows.get(Sight.key(cam.x, cam.y, cam.z)) || null : null, B = this.blocks; for (let i = 0; i < B.length; i++) { const s = B[i].geometry.boundingSphere, c = s.center; B[i].visible = (!row || (row[i >> 3] >> (i & 7) & 1) === 1) && Math.hypot(c.x - cam.x, c.y - cam.y, c.z - cam.z) - s.radius < far; } return; }
      const row = cam && this.rows ? this.rows.get(Sight.key(cam.x, cam.y, cam.z)) || null : null; if (row === this.last) return; this.last = row; const B = this.blocks; for (let i = 0; i < B.length; i++) B[i].visible = !row || (row[i >> 3] >> (i & 7) & 1) === 1;
    }
  }
  root.Pack = { pack, Sight, CELL, LEVEL, BLOCK };
})(window);
