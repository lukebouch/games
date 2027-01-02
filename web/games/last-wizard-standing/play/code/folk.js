/* Elves, dwarfs and goblins: their bodies, clothes, weapons and emblems.
 * Gnomes and ghouls are in view.js. All of them share the same skeleton of moving parts, so every pose works for everyone. */
(function (root) {
  'use strict';
  const K0 = root.ViewKit, { T3, V, Kit, fist, box, ball, bead, orb, cyl, rod, cone, cone12, dome, star, leafShape, diamond, ring, taper, spire, prism, moon, tube, coil, band, flatShape, thinRing, wrapRing, buckle, pouch, vial, tome, knives, strap, ringOf, stitch, peaks, tatters, STEEL, SCLERA } = K0;
  const TAU = Math.PI * 2, DARK = '#191320', A = root.FOLKART;
  // Colors that go from one to another with height
  const fade = (lo, hi, y0, y1) => { const a = new T3.Color(lo), b = new T3.Color(hi); return (c, x, y) => c.copy(a).lerp(b, Math.max(0, Math.min(1, (y - y0) / (y1 - y0)))); };
  // A row of leaves round the body, tips down and a little outward. rx, rz: the body's shape at that height
  function leaves(k, colors, n, y, rx, rz, w, h, tilt, a0) { ringOf(k, n, y, rx, rz, (x, yy, z, a, i) => k.add(leafShape, colors[i % colors.length], x, yy - h * 0.8, z, -tilt, a, Math.PI + ((i * 7) % 5 - 2) * 0.05, w, h, 0.09), a0); }
  const bloom = (k, x, y, z, s, ry, c, rx) => { for (let i = 0; i < 5; i++) { const a = i * TAU / 5; const M = new T3.Euler(rx || 0, ry || 0, 0), p = V(Math.sin(a) * s * 0.62, Math.cos(a) * s * 0.62, 0).applyEuler(M); k.add(ball, i % 2 ? c : '#ffc2e4', x + p.x, y + p.y, z + p.z, rx || 0, ry || 0, -a, s * 0.36, s * 0.52, s * 0.16); } const q = V(0, 0, s * 0.14).applyEuler(new T3.Euler(rx || 0, ry || 0, 0)); k.add(ball, '#ffe58a', x + q.x, y + q.y, z + q.z, 0, 0, 0, s * 0.24); };

  // An eyepatch: a stitched leather lozenge with straps. at: its middle, turn: which way it faces, straps: where they run
  function eyepatch(k, x, y, z, ry, s, straps, stud) {
    const M = new T3.Euler(0, ry, 0), on = (a, b, c) => { const p = V(a * s, b * s, c * s).applyEuler(M); return [x + p.x, y + p.y, z + p.z]; };
    for (const l of straps) k.add(tube(l, s * 0.17, 14, 5), '#1b1210', 0, 0, 0);
    const disc = (r, h) => new T3.CylinderGeometry(r * 0.84, r, h, 10).rotateX(-Math.PI / 2).rotateZ(-0.3).scale(1, 1.06, 1);
    k.add(disc(s, s * 0.42), '#2b1c17', x, y, z, 0, ry, 0).add(disc(s * 0.72, s * 0.2), '#4a3024', ...on(0, 0, -s * 0 - 0.24), 0, ry, 0);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; k.add(ball, stud, ...on(Math.sin(a) * 0.86, Math.cos(a) * 0.9, -0.19), 0, 0, 0, s * 0.085); }
  }

  // ==== ELVES ================================================================
  const E = { skin: '#c6f6d5', shade: '#a6e4bb', dark: '#2f6b34', leaf: ['#4f9a3c', '#6bb84a', '#5ba643'], pale: '#a5da7c', bark: '#7a5836', barkD: '#5c4027', pink: '#ff7fcb', cream: '#f2f7d8' };
  const lathe = (pts, n) => new T3.LatheGeometry(pts.map(([r, y]) => new T3.Vector2(r, y)), n || 16), eFace = lathe([[0.0001, -0.106], [0.034, -0.103], [0.066, -0.093], [0.094, -0.074], [0.12, -0.045], [0.143, -0.006], [0.161, 0.04], [0.175, 0.095], [0.183, 0.15], [0.186, 0.2], [0.181, 0.25], [0.163, 0.297], [0.126, 0.338], [0.07, 0.364], [0.0001, 0.372]]), eJaw = lathe([[0.0001, -0.116], [0.042, -0.113], [0.08, -0.102], [0.112, -0.08], [0.138, -0.046], [0.158, -0.002], [0.172, 0.05], [0.182, 0.11], [0.187, 0.17], [0.187, 0.21], [0.181, 0.25], [0.163, 0.297], [0.126, 0.338], [0.07, 0.364], [0.0001, 0.372]]), eMask = lathe([[0.0001, -0.117], [0.036, -0.113], [0.072, -0.102], [0.102, -0.081], [0.128, -0.05], [0.151, -0.008], [0.169, 0.04], [0.181, 0.085], [0.184, 0.1]]);
  const eHair = { wizard: ['#f4f6ee', '#dfe8dc'], warrior: ['#e9c65a', '#d3a93f'], hunter: ['#a4522a', '#88401f'], assassin: ['#24382c', '#1a2a21'] };
  // A bare tree in winter: every limb as [from x, y, to x, y, thickness at each end], in a square from -1 to 1
  const BARE = (() => {
    const out = [[0, -0.92, 0.015, -0.42, 0.13, 0.1], [0.015, -0.42, 0, -0.05, 0.1, 0.078], [-0.03, -0.8, -0.34, -0.97, 0.075, 0.018], [0.03, -0.8, 0.36, -0.96, 0.075, 0.018], [0, -0.86, 0.09, -1, 0.06, 0.02]];
    const grow = (x, y, a, l, w, n) => {      // each limb bends once on its way and forks at its end
      const b = a + (n % 2 ? 0.14 : -0.14), mx = x + Math.sin(a) * l * 0.52, my = y + Math.cos(a) * l * 0.52, ex = mx + Math.sin(b) * l * 0.48, ey = my + Math.cos(b) * l * 0.48; out.push([x, y, mx, my, w, w * 0.84], [mx, my, ex, ey, w * 0.84, n ? w * 0.66 : w * 0.3]);
      if (n) { grow(ex, ey, b - 0.42, l * 0.72, w * 0.62, n - 1); grow(ex, ey, b + 0.4, l * 0.66, w * 0.6, n - 1); if (n > 1) grow(mx, my, a + (a > 0 ? 0.85 : -0.85), l * 0.55, w * 0.46, 0); }
    };
    grow(0, -0.05, 0.03, 0.42, 0.07, 2); grow(0.01, -0.22, -0.82, 0.48, 0.062, 2); grow(0.01, -0.14, 0.86, 0.46, 0.06, 2); return out;
  })();
  const bare = (k, color, x, y, z, s, thick, deep) => { for (const [a, b, c, d, p, q] of BARE) { const l = Math.hypot(c - a, d - b); k.add(cyl(q * thick, p * thick, 6), color, x + (a + c) / 2 * s, y + (b + d) / 2 * s, z, 0, 0, -Math.atan2(c - a, d - b), s, (l + 0.02) * s, s * deep); if (q > 0.03) k.add(ball, color, x + c * s, y + d * s, z, 0, 0, 0, q * thick * s, q * thick * s, q * thick * s * deep); } };
  A[2] = {
    size: { headY: 1.5, armY: 1.35, armX: 0.27, legY: 0.76, legX: 0.115, reach: 0.56 }, sizeOf: { warrior: { armX: 0.345, legX: 0.125 }, hunter: { armX: 0.33, legX: 0.125 } },
    // Warriors and hunters are broad in the chest and shoulders and straight at the waist
    build(role, g) {
      if (role !== 'warrior' && role !== 'hunter') return g; const p = g.attributes.position, top = role === 'warrior' ? 0.27 : 0.24;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), u = Math.max(0, Math.min(1, (y - 0.95) / 0.3)), k = u * u * (3 - 2 * u); const x = p.getX(i); p.setX(i, x + Math.sign(x) * Math.min(Math.abs(x), 0.25) * (0.13 + top * k * (y > 1.44 ? 0.75 : 1))); p.setZ(i, p.getZ(i) * (1.06 + 0.12 * k)); }
      p.needsUpdate = true; g.computeBoundingSphere(); if (g.boundingBox) g.computeBoundingBox(); return g;
    },
    sword: { steel: '#c3dccb', bright: '#f3fff5', deep: '#86a892', gold: '#7a5836', dark: '#4f9a3c', rune: '#ff7fcb', gem: '#ff7fcb', grip: '#5c4027', wire: '#a5da7c' },
    bow: { wood: '#8f6b42', pale: '#c39a62', wrap: '#5ba643', wrapD: '#3f7f36', gold: '#a5da7c', gem: '#ff7fcb', vine: '#4f9a34', leaf: '#6cc24a', bud: '#ff9ad6' },
    body(role, { T, H, AL, LG, Q }) {
      const wiz = role === 'wizard', kill = role === 'assassin', hair = eHair[role], cloth = kill ? '#2c5733' : role === 'warrior' ? E.bark : '#5a9f43';
      if (wiz) T.add(cyl(0.17, 0.5, 14), fade('#2f6b34', '#6bb84a', 0.1, 1.35), 0, 0.72, 0, 0, 0, 0, 1, 1.26, 0.92).add(cyl(1, 1, 20), '#234f28', 0, 0.09, 0, 0, 0, 0, 0.5, 0.012, 0.46).add(ball, '#6bb84a', 0, 1.27, 0, 0, 0, 0, 0.27, 0.15, 0.19);
      else {
        T.add(cyl(0.235, 0.155, 12), cloth, 0, 1.17, 0, 0, 0, 0, 1, 0.36, 0.72).add(ball, cloth, 0, 1.31, 0, 0, 0, 0, 0.26, 0.12, 0.175).add(cyl(0.155, 0.235, 12), cloth, 0, 0.86, 0, 0, 0, 0, 1, 0.28, 0.76).add(cyl(1, 1, 20), '#234f28', 0, 0.715, 0, 0, 0, 0, 0.23, 0.012, 0.176);
      }
      T.add(cyl(0.06, 0.075, 9), E.skin, 0, 1.42, 0, 0, 0, 0, 1, 0.16, 1);
      if (role === 'hunter') { T.add(rod, E.barkD, 0.1, 1.22, 0.27, 0, 0, -0.35, 0.084, 0.52, 0.084); for (let i = 0; i < 3; i++) Q.add(cone, i % 2 ? '#6bb84a' : '#ff8fd0', 0.15 + i * 0.055, 1.6 - i * 0.02, 0.24 + i * 0.045, 0, i, -0.35, 0.05, 0.3, 0.03); }
      if (kill) tatters(T, { top: 1.44, hem: 0.34, r0: 0.17, r1: 0.42, wide: 1.25, seed: 8, tears: { 5: 3, 11: 4 }, holes: [], cloth: ['#1f4027', '#3a7038'], lining: '#142a1a' });
      // a narrow face with a pointed chin, and long ears
      H.add(role === 'warrior' || role === 'hunter' ? eJaw : eFace, E.skin, 0, 0, -0.012, 0.06, 0, 0, 1, 1, 1.05).add(cone, E.skin, 0, 0.115, -0.193, -0.32, 0, 0, 0.028, 0.095, 0.045);
      for (const s of [-1, 1]) {
        H.add(taper([V(s * 0.165, 0.12, 0.02), V(s * 0.26, 0.17, 0.05), V(s * 0.37, 0.25, 0.09), V(s * 0.46, 0.35, 0.12)], 0.052, 0.006, 10, 7), E.skin, 0, 0, 0);
        H.add(ball, SCLERA, s * 0.078, 0.165, -0.17, 0, s * 0.22, s * 0.22, 0.042, 0.03, 0.024).add(ball, '#c23a86', s * 0.076, 0.165, -0.188, 0, 0, 0, 0.019, 0.024, 0.012);
      }
      // hair, swept back and long
      H.add(orb, hair[0], 0, 0.215, 0.03, -0.12, 0, 0, 0.206, 0.196, 0.2); if (!kill) for (let i = -4; i <= 4; i++) { const a = i * 0.27; H.add(leafShape, hair[i & 1], Math.sin(a) * 0.182, 0.318 - Math.abs(i) * 0.012, -Math.cos(a) * 0.176, 0.55, -a, i * 0.13, 0.034, 0.062, 0.12); }
      if (!kill) for (let i = -2; i <= 2; i++) H.add(taper([V(i * 0.066, 0.3, 0.12), V(i * 0.086, 0.12, 0.2), V(i * 0.09, -0.14, 0.215), V(i * 0.07, wiz ? -0.42 : -0.3, 0.2)], 0.088, 0.02, 9, 6), hair[i & 1], 0, 0, 0);
      if (wiz) {      // a tall hood grown like a flower bud
        H.add(cone12, fade('#3f7f36', '#8fcf5e', 0.3, 1.1), 0, 0.7, 0.05, 0.1, 0, 0, 0.225, 0.86, 0.225).add(cyl(0.235, 0.265, 14), E.bark, 0, 0.3, 0.012, 0, 0, 0, 1, 0.07, 1); ringOf(H, 13, 0.27, 0.262, 0.262, (x, y, z, a, i) => { if (Math.cos(a) > -0.72) H.add(leafShape, i % 2 ? '#7cc653' : '#5ba643', x, y - 0.02, z + 0.012, 0.45, a, Math.PI, 0.055, 0.1, 0.09); });
      } else if (role === 'warrior') H.add(dome, '#8a6238', 0, 0.22, 0.02, 0, 0, 0, 0.232, 0.2, 0.232).add(cyl(0.02, 0.028, 6), E.barkD, 0.01, 0.46, 0.02, 0, 0, -0.15, 1, 0.12, 1);
      else if (role === 'hunter') { T.add(cone12, '#3f7f36', 0, 0.98, 0.13, 0.12, 0, 0, 0.3, 0.98, 0.13); }
      else H.add(ball, '#2c5733', 0, 0.2, 0.055, -0.2, 0, 0, 0.235, 0.255, 0.215).add(cone, '#2c5733', 0, 0.4, 0.17, 0.95, 0, 0, 0.12, 0.32, 0.12);
      // arms and legs
      AL.add(ball, cloth === E.bark || wiz ? '#5a9f43' : cloth, 0, 0.0, 0, 0, 0, 0, 0.078, 0.07, 0.078).add(cyl(0.062, wiz ? 0.115 : 0.066, 8), wiz ? '#5a9f43' : role === 'warrior' ? '#5a9f43' : cloth, 0, -0.19, 0, 0, 0, 0, 1, 0.42, 1).add(rod, E.skin, 0, -0.42, 0, 0, 0, 0, 0.038, 0.2, 0.038); fist(AL, { skin: E.skin }, { at: [0, -0.56, 0], s: 0.84 });
      LG.add(rod, kill ? '#24452b' : '#4b7f3a', 0, -0.2, 0, 0, 0, 0, 0.082, 0.42, 0.082).add(cyl(0.075, 0.062, 8), E.barkD, 0, -0.52, 0, 0, 0, 0, 1, 0.34, 1).add(ball, E.barkD, 0, -0.69, -0.055, 0, 0, 0, 0.078, 0.07, 0.155);
    },
    dress(role, { T, H, AL, LG, Q }) {
      const wiz = role === 'wizard', kill = role === 'assassin', war = role === 'warrior', hunt = role === 'hunter', man = war || hunt, hair = eHair[role], L = kill ? ['#26502c', '#3a7038', '#2f6034'] : E.leaf, brow = hair[1];
      for (const s of [-1, 1]) {
        H.add(man ? taper([V(s * 0.022, 0.2, -0.198), V(s * 0.08, 0.212, -0.19), V(s * 0.15, 0.208, -0.142)], 0.0195, 0.011, 6, 5) : taper(wiz ? [V(s * 0.03, 0.222, -0.192), V(s * 0.085, 0.231, -0.185), V(s * 0.145, 0.222, -0.143)] : [V(s * 0.03, 0.212, -0.19), V(s * 0.085, 0.234, -0.182), V(s * 0.145, 0.232, -0.14)], 0.011, 0.005, 6, 4), brow, 0, 0, 0).add(ball, DARK, s * 0.074, 0.166, -0.198, 0, 0, 0, 0.0085, 0.013, 0.006).add(ball, SCLERA, s * 0.07, 0.175, -0.202, 0, 0, 0, 0.0055);
        if (!man) H.add(taper([V(s * 0.038, 0.165, -0.19), V(s * 0.08, 0.193, -0.19), V(s * 0.124, 0.178, -0.164)], 0.0065, 0.0045, 6, 4), '#2c4a38', 0, 0, 0); else H.add(ball, E.skin, s * 0.08, 0.192, -0.17, 0.25, s * 0.22, 0, 0.05, 0.017, 0.032);
        if (wiz) H.add(orb, '#e3cfd1', s * 0.116, 0.08, -0.146, 0, s * -0.75, 0, 0.034, 0.021, 0.012); H.add(taper([V(s * 0.2, 0.135, 0.022), V(s * 0.28, 0.185, 0.046), V(s * 0.4, 0.285, 0.092)], 0.026, 0.004, 8, 4), '#8fd0a6', 0, 0.002, -0.022);
        if (wiz) H.add(ring, '#ff9ad6', s * 0.225, 0.085, 0.03, 0, 0.5, 0, 0.02, 0.026, 0.1);
      }
      if (wiz) H.add(tube([V(-0.036, 0.024, -0.173), V(-0.018, 0.024, -0.1785), V(0, 0.024, -0.18), V(0.018, 0.024, -0.1785), V(0.036, 0.024, -0.173)], 0.0095, 12, 7), '#d77fa6', 0, 0, 0).add(ball, '#d77fa6', -0.036, 0.024, -0.173, 0, 0, 0, 0.0095).add(ball, '#d77fa6', 0.036, 0.024, -0.173, 0, 0, 0, 0.0095);
      if (man) {      // a square jaw and chin, and a straight mouth
        H.add(ball, E.skin, 0, -0.06, -0.116, 0, 0, 0, 0.058, 0.038, 0.046).add(ball, E.shade, 0, -0.016, -0.174, 0, 0, 0, 0.036, 0.007, 0.01);
        H.add(tube([V(-0.062, 0.016, -0.172), V(0, 0.018, -0.189), V(0.062, 0.016, -0.172)], 0.0085, 8, 5), '#6f9f80', 0, 0, 0).add(cone, E.skin, 0, 0.125, -0.198, -0.28, 0, 0, 0.034, 0.1, 0.05);
      }
      // hands with fingers, and leaves at the wrist
      
      if (wiz) { leaves(AL, L, 9, -0.3, 0.098, 0.098, 0.05, 0.1, -0.25); AL.add(new T3.TorusGeometry(0.095, 0.009, 5, 14), E.pink, 0, -0.29, 0, Math.PI / 2, 0, 0); leaves(AL, [E.pale, '#8fcf5e'], 7, -0.08, 0.084, 0.084, 0.05, 0.11, -0.3); }
      else { leaves(AL, L, 6, 0.0, 0.082, 0.082, 0.06, 0.12, -0.45); AL.add(cyl(0.056, 0.05, 9), war ? '#8a6238' : E.bark, 0, -0.42, 0, 0, 0, 0, 1, 0.15, 1); for (const y of [-0.36, -0.48]) AL.add(new T3.TorusGeometry(y < -0.4 ? 0.053 : 0.059, 0.008, 4, 12), E.pale, 0, y, 0, Math.PI / 2, 0, 0); if (kill) for (let i = 0; i < 4; i++) AL.add(cyl(0.057, 0.058, 8), i % 2 ? '#3a7038' : '#1f4027', 0, -0.38 - i * 0.03, 0, 0.15 * (i % 2 ? 1 : -1), 0, 0, 1, 0.032, 1); }
      // boots of bark with a turned-down leaf cuff
      if (!wiz) { leaves(LG, L, 8, -0.33, 0.078, 0.078, 0.045, 0.085, -0.4); for (let i = 0; i < 4; i++) LG.add(new T3.TorusGeometry(0.069 - i * 0.002, 0.006, 4, 10), i % 2 ? E.bark : E.pale, 0, -0.44 - i * 0.055, 0, Math.PI / 2 + (i % 2 ? 0.25 : -0.25), 0, 0); LG.add(taper([V(0, -0.7, -0.17), V(0, -0.69, -0.23), V(0, -0.65, -0.255)], 0.035, 0.008, 6, 5), E.barkD, 0, 0, 0); }
      if (wiz) {
        // a robe of leaves, row over row, with blossoms along the front
        const wall = (y) => 0.17 + (1.35 - y) / 1.26 * 0.33; [[1.14, 13, 0.1, 0.19], [0.94, 15, 0.115, 0.21], [0.73, 17, 0.125, 0.22], [0.51, 19, 0.13, 0.22], [0.3, 21, 0.135, 0.2]].forEach(([y, n, w, h], i) => leaves(T, [E.leaf, ['#6bb84a', '#86c95a', '#79c04f']][i % 2], n, y, wall(y) + 0.012, (wall(y) + 0.012) * 0.92, w * 0.62, h * 0.66, -0.3, i * 0.17));
        T.add(taper([V(0, 1.3, -0.2), V(0.03, 1.0, -0.29), V(-0.03, 0.7, -0.36), V(0.03, 0.4, -0.44), V(0, 0.16, -0.49)], 0.014, 0.01, 20, 5), E.bark, 0, 0, 0); for (const [x, y, z] of [[0.02, 1.08, -0.275], [-0.02, 0.84, -0.335], [0.02, 0.6, -0.4], [-0.01, 0.35, -0.462]]) bloom(T, x, y, z, 0.05, Math.PI, E.pink, 0.25);
        T.add(new T3.TorusGeometry(0.29, 0.022, 6, 22), E.bark, 0, 0.92, 0, Math.PI / 2, 0, 0, 1, 0.92, 1); vial(T, 0.27, 0.8, -0.16, '#ff8fd0', 1.05); vial(T, 0.31, 0.81, -0.06, '#b8ff9a', 0.95); pouch(T, -0.29, 0.86, -0.12, 4.0, 0.95, E.bark, E.barkD, E.pale);
        leaves(T, [E.pale, '#c4e88f'], 14, 1.42, 0.13, 0.12, 0.07, 0.13, -0.85); for (const s of [-1, 1]) bloom(T, s * 0.2, 1.36, -0.1, 0.055, Math.PI - s * 0.6, E.pink, 0.4);
        for (let i = 0; i < 4; i++) { const a = i * 1.7, y = 0.44 + i * 0.13, r = 0.226 * (1 - (y - 0.27) / 0.86) + 0.012; H.add(leafShape, i % 2 ? '#a5da7c' : '#5ba643', Math.sin(a) * r, y, 0.05 + Math.cos(a) * r, -0.2, a, 0.2, 0.05, 0.14, 0.06); }
        H.add(taper([V(0, 1.08, 0.09), V(0.01, 1.17, 0.12), V(0.05, 1.21, 0.17), V(0.09, 1.18, 0.2)], 0.024, 0.008, 8, 5), '#8fcf5e', 0, 0, 0); bloom(H, 0.0, 0.345, -0.262, 0.07, Math.PI, E.pink); bloom(H, 0.105, 0.33, -0.235, 0.045, Math.PI - 0.45, '#ffb8e0'); H.add(ball, '#e2443c', -0.09, 0.325, -0.245, 0, 0, 0, 0.018).add(ball, '#e2443c', -0.125, 0.335, -0.228, 0, 0, 0, 0.016);
      } else {
        leaves(T, L, 12, 0.82, 0.21, 0.165, 0.075, 0.15, -0.35, 0.13); leaves(T, kill ? ['#3a7038', '#1f4027'] : ['#86c95a', '#6bb84a'], 12, 0.93, 0.18, 0.14, 0.07, 0.13, -0.42);
        T.add(new T3.TorusGeometry(0.168, 0.02, 6, 20), E.barkD, 0, 0.98, 0, Math.PI / 2, 0, 0, 1, 0.74, 1).add(ball, E.pink, 0, 0.98, -0.142, 0, 0, 0, 0.028).add(ring, E.pale, 0, 0.98, -0.14, 0, 0, 0, 0.036); pouch(T, 0.17, 0.94, -0.08, 2.1, 0.8, E.bark, E.barkD, E.pale);
        if (!war) { leaves(T, L, 9, 1.4, 0.16, 0.12, 0.07, 0.13, -0.75); }
      }
      if (war) {      // armour grown from bark, and an acorn for a helmet
        T.add(cyl(0.245, 0.175, 10), '#8a6238', 0, 1.18, -0.012, 0, 0, 0, 1, 0.3, 0.76); for (let i = -2; i <= 2; i++) T.add(taper([V(i * 0.05, 1.32, -0.185 + Math.abs(i) * 0.012), V(i * 0.045 + 0.008, 1.18, -0.172 + Math.abs(i) * 0.013), V(i * 0.034, 1.04, -0.15 + Math.abs(i) * 0.01)], 0.011, 0.008, 8, 4), i % 2 ? E.barkD : '#a47a48', 0, 0, 0);
        T.add(leafShape, '#7cc653', 0, 1.2, -0.196, 0.1, 0, 0, 0.062, 0.1, 0.09).add(box, '#4f9a3c', 0, 1.2, -0.208, 0.1, 0, 0, 0.007, 0.16, 0.012); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) T.add(leafShape, E.leaf[i], s * (0.27 + i * 0.05), 1.42 - i * 0.045, 0, 0, Math.PI / 2, s * (2.0 + i * 0.28), 0.14 - i * 0.012, 0.15, 0.16); T.add(ball, '#8a6238', s * 0.25, 1.41, 0, 0, 0, 0, 0.05); }
        for (let r = 0; r < 3; r++) ringOf(H, 13 - r * 3, 0.26 + r * 0.062, 0.226 - r * 0.034, 0.226 - r * 0.034, (x, y, z, a) => H.add(ball, r % 2 ? '#a47a48' : '#75502c', x, y, z + 0.02, 0, 0, 0, 0.036, 0.03, 0.03), r * 0.2); H.add(new T3.TorusGeometry(0.236, 0.019, 6, 20), E.barkD, 0, 0.222, 0.02, Math.PI / 2, 0, 0);
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) H.add(leafShape, i % 2 ? '#a5da7c' : '#6bb84a', s * (0.232 + i * 0.016), 0.33 + i * 0.045, 0.05 + i * 0.04, -0.55, 0, s * (-0.5 - i * 0.22), 0.035, 0.1, 0.07); H.add(leafShape, '#c4e88f', 0, 0.28, -0.222, -0.15, 0, 0, 0.03, 0.05, 0.08); LG.add(cyl(0.083, 0.075, 8), '#8a6238', 0, -0.47, -0.006, 0, 0, 0, 1, 0.17, 1).add(leafShape, '#7cc653', 0, -0.44, -0.082, 0, 0, 0, 0.034, 0.075, 0.1);
      }
      if (hunt) {      // a circlet, a cape and a braid with a feather
        H.add(new T3.TorusGeometry(0.2, 0.012, 5, 20), E.bark, 0, 0.27, 0.01, Math.PI / 2 - 0.12, 0, 0); for (let i = -3; i <= 3; i++) if (i) H.add(leafShape, i % 2 ? '#7cc653' : '#5ba643', Math.sin(i * 0.38) * 0.206, 0.28, 0.01 - Math.cos(i * 0.38) * 0.206, 0, Math.PI - i * 0.38, i * -0.32, 0.024, 0.05, 0.05); H.add(leafShape, '#a5da7c', 0, 0.29, -0.208, 0, 0, 0, 0.032, 0.06, 0.08);
        H.add(leafShape, '#ffffff', 0.2, 0.36, 0.09, -0.6, 0.3, -0.5, 0.035, 0.15, 0.05).add(leafShape, '#5ba643', 0.23, 0.42, 0.13, -0.6, 0.3, -0.5, 0.02, 0.07, 0.09);
        leaves(T, ['#3f7f36', '#4f9a3c'], 9, 1.32, 0.26, 0.24, 0.1, 0.17, -0.12, 1.57); strap(T, [V(-0.18, 1.38, -0.02), V(-0.12, 1.28, -0.18), V(0.06, 1.1, -0.17), V(0.18, 0.99, -0.08)], E.barkD, 0.018, 20); T.add(ring, E.pale, 0.18, 1.43, 0.27, Math.PI / 2, -0.35, 0, 0.085).add(ring, E.pale, 0.02, 1.0, 0.27, Math.PI / 2, -0.35, 0, 0.085); for (let i = 0; i < 3; i++) Q.add(rod, '#8f6b42', 0.12 + i * 0.055, 1.47 - i * 0.02, 0.24 + i * 0.045, 0, i, -0.35, 0.011, 0.2, 0.011);
      }
      if (kill) {      // hood and mask: only the eyes show
        H.add(eMask, '#24502e', 0, 0, -0.012, 0.06, 0, 0, 1.02, 1, 1.09); for (const [y, r] of [[0.09, 0.19], [0.025, 0.17]]) H.add(new T3.TorusGeometry(r, 0.006, 4, 22), '#3f7f46', 0, y, -0.012 - y * 0.06, Math.PI / 2 + 0.06, 0, 0, 1, 1.08, 1); H.add(cone, '#24502e', 0, 0.1, -0.2, -0.32, 0, 0, 0.034, 0.08, 0.05); H.add(leafShape, E.pale, 0, 0.36, -0.105, -0.95, 0, Math.PI, 0.05, 0.09, 0.07);
        const rim = []; for (let i = -6; i <= 6; i++) { const a = i / 6 * 2.1; rim.push(V(Math.sin(a) * 0.196, 0.2 + Math.cos(a) * 0.212, -0.105 - Math.cos(a) * 0.01)); } H.add(new T3.TubeGeometry(new T3.CatmullRomCurve3(rim), 24, 0.021, 5), '#3a7038', 0, 0, 0); T.add(ball, E.pink, 0, 1.4, -0.16, 0, 0, 0, 0.026).add(ring, E.pale, 0, 1.4, -0.155, 0, 0, 0, 0.035); strap(T, [V(0.2, 1.36, -0.02), V(0.1, 1.24, -0.18), V(-0.08, 1.08, -0.17), V(-0.17, 1.0, -0.07)], '#1a2a21', 0.018, 18); knives(T, [V(0.2, 1.36, -0.02), V(0.1, 1.24, -0.18), V(-0.08, 1.08, -0.17), V(-0.17, 1.0, -0.07)], 3, 0.018, '#e3ffe9', null, 0.68);
      }
    },
    // A slim living branch; petals open round the gem
    staff(k) {
      const mid = '#9a7448', pale = '#c9a873'; k.add(tube([V(0, -0.84, 0), V(0.016, -0.45, 0.01), V(-0.012, 0, -0.006), V(0.014, 0.5, 0.006), V(0, 0.95, 0)], 0.024, 16, 6), mid, 0, 0, 0).add(tube(coil(-0.8, 0.95, 2.2, 0.024, 0.5, 26), 0.0115, 44, 5), pale, 0, 0, 0).add(tube(coil(0.12, 0.95, -1.8, 0.033, 2, 20), 0.007, 34, 4), '#4f9a34', 0, 0, 0);
      for (let i = 0; i < 11; i++) { const y = 0.2 + i * 0.066, a = 2 - (y - 0.12) / 0.83 * 1.8 * TAU; k.add(leafShape, E.leaf[i % 3], Math.cos(a) * 0.066, y, Math.sin(a) * 0.066, 0.4, -a + Math.PI / 2, 0.9, 0.022, 0.045, 0.03); } bloom(k, 0.05, 0.42, 0.045, 0.04, 0.8, E.pink); bloom(k, -0.045, 0.68, -0.04, 0.036, 3.9, '#ffb8e0');
      for (let i = 0; i < 8; i++) k.add(cyl(0.041, 0.041, 9), i % 2 ? '#3f7f36' : '#5ba643', 0, -0.12 + i * 0.032, 0, 0.09, 0, 0.05, 1, 0.032, 1); k.add(cone12, pale, 0, -0.88, 0, Math.PI, 0, 0, 0.028, 0.12, 0.028);
      k.add(ball, '#5ba643', 0, 0.965, 0, 0, 0, 0, 0.052, 0.04, 0.052);
      for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.3, c = Math.cos(a), n = Math.sin(a), at = (r, y) => V(c * r, y, n * r); k.add(taper([at(0.03, 0.95), at(0.1, 0.99), at(0.145, 1.08), at(0.15, 1.17), at(0.185, 1.25)], 0.016, 0.005, 10, 5), pale, 0, 0, 0).add(leafShape, i % 2 ? '#ff9ad6' : E.pink, c * 0.158, 1.09, n * 0.158, 0.16, Math.PI / 2 - a, 0, 0.055, 0.12, 0.035); const b = a + TAU / 10; k.add(leafShape, '#6bb84a', Math.cos(b) * 0.115, 0.985, Math.sin(b) * 0.115, 0.95, Math.PI / 2 - b, 0, 0.034, 0.075, 0.04); }
    },
    crest(k, z) {      // a leafless tree
      bare(k, '#4c321d', 0, 0.018, z + 0.004, 0.335, 1.35, 0.5); bare(k, '#f1efd2', 0, 0.018, z - 0.012, 0.335, 0.92, 0.6);
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + 0.26; k.add(leafShape, i % 2 ? '#6bb84a' : '#8fcf5e', Math.cos(a) * 0.45, Math.sin(a) * 0.45, -0.048, 0, 0, a, 0.03, 0.075, 0.07); }
    },
    mark(K, x, y, z, s, tone) { bare(K, tone || '#f1efd2', x, y, z, s * 1.02, tone ? 1.35 : 1.1, tone ? 1 : 0.6); },
    sign(x, ink) {
      const Q = 172, all = (w) => () => { for (const [a, b, c, d, p, q] of BARE) { const n = 5; for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n; x.lineWidth = (p + (q - p) * (t + u) / 2) * 2 * Q * 1.05 + w; x.beginPath(); x.moveTo((a + (c - a) * t) * Q, -(b + (d - b) * t) * Q + 4); x.lineTo((a + (c - a) * u) * Q, -(b + (d - b) * u) * Q + 4); x.stroke(); } } };
      ink(26, all(0)); ink(5, all(3)); x.shadowBlur = 0; ink(8, () => { x.lineWidth = 9; x.beginPath(); x.arc(0, 0, 222, 0, TAU); x.stroke(); });
    },
  };

  // ==== DWARFS ==============================================================
  const W = { skin: '#f3dccb', blush: '#eaa891', red: '#e2711a', redD: '#a94c0e', fur: '#9a7f60', furL: '#c2a784', hide: '#5a3a24', gold: '#d9a93c', iron: '#8f979f', ironD: '#5d646c' };
  const wBeard = { wizard: ['#e4e0d8', '#cbc6bb'], warrior: ['#c4672a', '#a65220'], hunter: ['#7a4a2a', '#623a20'], assassin: ['#2e2624', '#211b1a'] };
  // Tufts of fur round a neck, a hem or a boot
  const fur = (k, n, y, rx, rz, s, c, open) => { const C = c || [W.fur, W.furL]; for (const q of [0, 1]) ringOf(k, n * 2, y - q * s * 0.55, rx + q * s * 0.22, rz + q * s * 0.22, (x, yy, z, a, i) => { if (open && Math.cos(a) < open) return; k.add(spire, C[(i + q) % 2], x, yy, z, Math.PI - 0.28, a, ((i * 5) % 3 - 1) * 0.16, s * 0.62, s * (1.75 + ((i * 7) % 4) * 0.16), s * 0.4); }); };
  const plait = (k, x, y, z, n, r, c, bead2) => { for (let i = 0; i < n; i++) k.add(ball, c[i % 2], x + (i % 2 ? 0.007 : -0.007), y - i * r * 1.05, z, 0, 0, i % 2 ? 0.5 : -0.5, r * (1 - i * 0.045), r * 0.78, r * 0.85); if (bead2) k.add(cyl(r * 0.82, r * 0.82, 8), W.gold, x, y - n * r * 1.05, z, 0, 0, 0, 1, r * 0.9, 1).add(cone, c[0], x, y - (n + 1.1) * r * 1.05, z, Math.PI, 0, 0, r * 0.62, r * 1.7, r * 0.55); };
  // Straight strokes, like letters cut in stone
  const RUNES = [[[0, -1, 0, 1], [0, 1, 0.6, 0.4], [0, 0.4, 0.6, -0.2]], [[-0.4, -1, -0.4, 1], [0.4, -1, 0.4, 1], [-0.4, 0.3, 0.4, -0.3]], [[0, -1, 0, 1], [-0.5, 0.5, 0, 1], [0.5, 0.5, 0, 1]], [[-0.4, -1, 0.4, 1], [0.4, -1, -0.4, 1]], [[0, -1, 0, 1], [0, 0.2, 0.6, 0.8]]];
  const rune = (k, i, x, y, z, s, ry, c) => { for (const [a, b, d, e] of RUNES[i % 5]) { const l = Math.hypot(d - a, e - b), r = Math.atan2(d - a, e - b), m = (a + d) / 2 * s; k.add(box, c || W.gold, x + Math.cos(ry || 0) * m, y + (b + e) / 2 * s, z - Math.sin(ry || 0) * m, 0, ry || 0, -r, s * 0.22, l * s, 0.012); } };
  A[3] = {
    size: { headY: 1.14, armY: 1.06, armX: 0.47, legY: 0.44, legX: 0.19, reach: 0.5 },
    sword: { steel: '#aeb6be', bright: '#eef2f5', deep: '#6c757e', gold: '#d9a93c', dark: '#b9560f', rune: '#ffd21c', gem: '#c42a22', grip: '#4a2c1a', wire: '#d9a93c' },
    bow: { wood: '#5d4632', pale: '#94714a', wrap: '#e2711a', wrapD: '#a94c0e', gold: '#d9a93c', gem: '#ffd84a' },
    body(role, { T, H, AL, LG, Q }) {
      const wiz = role === 'wizard', kill = role === 'assassin', war = role === 'warrior', cloth = kill ? '#ab4e11' : W.red, C = wBeard[role];
      if (wiz) T.add(cyl(0.4, 0.62, 14), fade('#c45a10', '#ee842a', 0.05, 1.1), 0, 0.56, 0, 0, 0, 0, 1, 1.0, 0.92).add(cyl(1, 1, 22), '#6b300c', 0, 0.065, 0, 0, 0, 0, 0.6, 0.012, 0.56).add(ball, W.red, 0, 1.0, 0, 0, 0, 0, 0.44, 0.2, 0.36);
      else T.add(ball, cloth, 0, 0.84, 0, 0, 0, 0, 0.47, 0.4, 0.4).add(cyl(0.45, 0.5, 12), cloth, 0, 0.55, 0, 0, 0, 0, 1, 0.26, 0.88).add(cyl(1, 1, 22), '#6b300c', 0, 0.425, 0, 0, 0, 0, 0.495, 0.012, 0.435);
      const sx = wiz ? 1.06 : 1, sz = wiz ? 0.985 : 0.88; T.add(cyl(0.468, wiz ? 0.486 : 0.478, 14), W.hide, 0, 0.69, 0, 0, 0, 0, sx, 0.12, sz).add(box, W.gold, 0, 0.69, wiz ? -0.478 : -0.424, 0, 0, 0, 0.19, 0.16, 0.05);
      if (role === 'hunter') { T.add(rod, W.hide, 0.12, 0.96, 0.47, 0, 0, -0.35, 0.104, 0.52, 0.104); for (let i = 0; i < 3; i++) Q.add(cone, i % 2 ? '#ffd84a' : W.red, 0.17 + i * 0.06, 1.34 - i * 0.02, 0.43 + i * 0.05, 0, i, -0.35, 0.055, 0.3, 0.03); }
      if (kill) tatters(T, { top: 1.2, hem: 0.16, r0: 0.33, r1: 0.68, wide: 1.32, seed: 14, tears: { 4: 3, 9: 4 }, holes: ['6,4'], cloth: ['#7a3810', '#b05212'], lining: '#1c100a' });
      // broad face, big nose, and a great deal of beard
      H.add(ball, W.skin, 0, 0.14, 0, 0, 0, 0, 0.27, 0.23, 0.25).add(orb, '#efbda6', 0, 0.105, -0.27, 0, 0, 0, 0.078, 0.066, 0.07); for (const s of [-1, 1]) H.add(ball, SCLERA, s * 0.105, 0.19 - (war ? 0.022 : 0), -0.215, 0, 0, 0, 0.044).add(ball, '#3f5566', s * 0.103, 0.19 - (war ? 0.022 : 0), -0.247, 0, 0, 0, 0.023).add(ball, W.skin, s * 0.268, 0.13, 0.01, 0, 0, 0, 0.035, 0.06, 0.045);
      H.add(ball, C[0], 0, -0.045, -0.17, 0.35, 0, 0, 0.27, 0.15, 0.21).add(cone12, C[0], 0, -0.26, -0.375, Math.PI + 0.1, 0, 0, 0.235, 0.46, 0.105); for (const s of [-1, 1]) H.add(taper([V(s * 0.02, 0.055, -0.27), V(s * 0.13, 0.03, -0.28), V(s * 0.23, -0.05, -0.23), V(s * 0.27, -0.13, -0.2)], 0.045, 0.016, 9, 6), C[1], 0, 0, 0);
      if (wiz) H.add(cyl(0.3, 0.56, 16), '#a84e12', 0, 0.3, 0.0, 0.05, 0, 0, 1, 0.05, 1).add(cyl(0.2, 0.3, 14), '#d0651a', 0, 0.44, 0.0, 0, 0, 0, 1, 0.26, 1).add(taper([V(0, 0.5, 0), V(0, 0.72, 0.03), V(0.05, 0.87, 0.14), V(0.1, 0.88, 0.29)], 0.216, 0.03, 12, 12), '#d0651a', 0, 0, 0).add(ball, W.gold, 0.1, 0.88, 0.295, 0, 0, 0, 0.042);
      else if (war) H.add(dome, W.iron, 0, 0.21, 0.01, 0, 0, 0, 0.292, 0.27, 0.282).add(cyl(0.294, 0.3, 14), W.gold, 0, 0.225, 0.01, 0, 0, 0, 1, 0.055, 0.96);
      else if (role === 'hunter') H.add(ball, '#7d7468', 0, 0.26, 0.06, -0.2, 0, 0, 0.305, 0.24, 0.28).add(ball, '#7d7468', 0, 0.38, -0.17, 0.35, 0, 0, 0.13, 0.095, 0.17);
      else H.add(ball, '#9f4910', 0, 0.2, 0.05, -0.15, 0, 0, 0.312, 0.29, 0.28).add(cone12, '#9f4910', 0, 0.43, 0.13, 0.55, 0, 0, 0.2, 0.36, 0.2);
      AL.add(ball, cloth, 0, 0.01, 0, 0, 0, 0, 0.142, 0.13, 0.142).add(cyl(0.125, wiz ? 0.19 : 0.125, 9), cloth, 0, -0.18, 0, 0, 0, 0, 1, 0.42, 1).add(cyl(wiz ? 0.196 : 0.13, wiz ? 0.196 : 0.13, 9), W.hide, 0, -0.38, 0, 0, 0, 0, 1, 0.08, 1); fist(AL, { skin: W.skin }, { at: [0, -0.5, 0], s: 1.16 });
      LG.add(rod, '#4a3a30', 0, -0.1, 0, 0, 0, 0, 0.142, 0.26, 0.142).add(rod, W.hide, 0, -0.27, 0, 0, 0, 0, 0.146, 0.2, 0.146).add(ball, W.hide, 0, -0.35, -0.065, 0, 0, 0, 0.145, 0.1, 0.225);
    },
    dress(role, { T, H, AL, LG, Q }) {
      const wiz = role === 'wizard', kill = role === 'assassin', war = role === 'warrior', hunt = role === 'hunter', C = wBeard[role];
      const low = war ? 0.022 : 0; for (const s of [-1, 1]) (war ? H : H.add(taper([V(s * 0.03, 0.25, -0.245), V(s * 0.11, 0.268, -0.24), V(s * 0.2, 0.232, -0.18)], 0.03, 0.013, 7, 5), C[1], 0, 0, 0)).add(ball, SCLERA, s * 0.103 - 0.008, 0.2 - low, -0.267, 0, 0, 0, 0.0075).add(ball, W.blush, s * 0.17, 0.095, -0.19, 0, s * -0.6, 0, 0.05, 0.036, 0.024).add(ball, W.skin, s * 0.105, 0.222 - low, -0.214, 0.3, 0, 0, 0.05, 0.026, 0.046);
      H.add(ball, '#ffd6c4', 0.022, 0.13, -0.333, 0, 0, 0, 0.018, 0.013, 0.01);
      // the beard: locks, two plaits with gold beads, and a knot in the middle
      for (let i = -3; i <= 3; i++) H.add(taper([V(i * 0.066, -0.01, -0.27 + Math.abs(i) * 0.028), V(i * 0.074, -0.14, -0.405 + Math.abs(i) * 0.026), V(i * 0.052, -0.33 + Math.abs(i) * 0.03, -0.47 + Math.abs(i) * 0.02), V(i * 0.026, -0.46 + Math.abs(i) * 0.05, -0.455 + Math.abs(i) * 0.008)], 0.056, 0.012, 12, 6), C[Math.abs(i) % 2], 0, 0, 0);
      for (const s of [-1, 1]) { plait(H, s * 0.235, -0.12, -0.395, 5, 0.042, C, true); H.add(ball, C[1], s * 0.2, -0.075, -0.3, 0, 0, 0, 0.08, 0.07, 0.11); } H.add(cyl(0.056, 0.046, 9), W.gold, 0, -0.41, -0.462, -0.05, 0, 0, 1, 0.06, 1).add(ball, '#c42a22', 0, -0.41, -0.512, 0, 0, 0, 0.016);
      // sleeves, bracers and fists
      const cuff = wiz ? 0.2 : 0.134; for (const y of [-0.345, -0.415]) AL.add(new T3.TorusGeometry(cuff, 0.012, 5, 14), W.gold, 0, y, 0, Math.PI / 2, 0, 0); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.5; AL.add(diamond, W.gold, Math.sin(a) * cuff, -0.38, Math.cos(a) * cuff, 0, a, 0, 0.014, 0.022, 0.04); }
      
      if (!wiz) { fur(LG, 10, -0.2, 0.15, 0.15, 0.05); for (let i = 0; i < 2; i++) LG.add(box, W.furL, 0, -0.265 - i * 0.04, -0.158 - i * 0.02, 0.4, 0, i ? 0.45 : -0.45, 0.13, 0.016, 0.016); LG.add(ball, '#33200f', 0, -0.42, -0.06, 0, 0, 0, 0.15, 0.024, 0.23); }
      const bx = wiz ? 1.055 : 1, bz = wiz ? 0.98 : 0.88, front = wiz ? -0.508 : -0.454; T.add(new T3.TorusGeometry(0.478, 0.012, 5, 24), W.gold, 0, 0.745, 0, Math.PI / 2, 0, 0, bx, bz, 1).add(new T3.TorusGeometry(wiz ? 0.494 : 0.484, 0.012, 5, 24), W.gold, 0, 0.635, 0, Math.PI / 2, 0, 0, bx, bz, 1); rune(T, 0, -0.045, 0.69, front, 0.045, 0, W.redD); rune(T, 2, 0.045, 0.69, front, 0.045, 0, W.redD); pouch(T, 0.39, 0.6, -0.24, 2.3, 1.2, W.hide, '#432a18', W.gold);
      if (wiz) {
        for (const [y, r] of [[0.13, 0.602], [0.27, 0.57]]) T.add(new T3.TorusGeometry(r, 0.014, 5, 28), W.gold, 0, y, 0, Math.PI / 2, 0, 0, 1, 0.92, 1); for (let i = 0; i < 15; i++) { const a = i * TAU / 15, r = 0.592; rune(T, i, Math.sin(a) * r, 0.2, Math.cos(a) * r * 0.92, 0.05, a); }
        for (const s of [-1, 1]) T.limb(W.gold, V(s * 0.09, 1.0, -0.36), V(s * 0.12, 0.29, -0.53), 0.011, 0.011, 4); fur(T, 17, 1.16, 0.37, 0.32, 0.085, ['#ece2d0', '#cdbd9f'], -0.72); fur(T, 17, 1.08, 0.43, 0.38, 0.08, ['#cdbd9f', '#ece2d0'], -0.72);
        tome(T, 0.52, 0.48, 0.12, '#3b2a50', '#efe3c4', null, '', '#432a18'); T.seat(0.52, 0.48, 0.12, 0.004); rune(T, 3, 0, 0, 0, 0.045, 0, W.gold); T.base = null; vial(T, -0.44, 0.53, -0.26, '#ffd84a', 1.25); vial(T, -0.5, 0.54, -0.12, '#ff6a4a', 1.1);
        // a wide-brimmed traveller's hat with a rune band
        H.add(new T3.TorusGeometry(0.555, 0.018, 5, 28), W.gold, 0, 0.277, 0, Math.PI / 2 + 0.05, 0, 0).add(cyl(0.262, 0.284, 16), W.gold, 0, 0.385, 0, 0, 0, 0, 1, 0.085, 1).add(cyl(0.268, 0.29, 16), '#5c2a0e', 0, 0.385, 0, 0, 0, 0, 1, 0.055, 1); for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + Math.PI; rune(H, i + 1, Math.sin(a) * 0.286, 0.385, Math.cos(a) * 0.286, 0.024, a, '#ffd84a'); } H.add(leafShape, '#2e2a33', 0.24, 0.56, 0.09, -0.4, 0.3, -0.45, 0.05, 0.19, 0.05).add(leafShape, '#4b4653', 0.27, 0.53, 0.05, -0.4, 0.3, -0.7, 0.04, 0.15, 0.05).add(ring, W.gold, 0.012, 0.69, 0.028, Math.PI / 2 + 0.3, 0, 0, 0.18, 0.18, 0.09);
      }
      if (war) {      // ring mail, fur on the shoulders, and a horned helmet with cheek guards
        T.add(ball, '#7d858d', 0, 0.85, 0, 0, 0, 0, 0.482, 0.385, 0.412); for (let r = 0; r < 6; r++) { const y = 0.79 + r * 0.055, q = Math.sqrt(Math.max(0, 1 - ((y - 0.85) / 0.385) ** 2)), n = 26 - r * 2; ringOf(T, n, y, 0.484 * q, 0.414 * q, (x, yy, z, a) => T.add(bead, r % 2 ? '#a7afb6' : '#5f676f', x, yy, z, 0, a, 0, 0.026, 0.02, 0.014), r * 0.12); }
        ringOf(T, 24, 0.47, 0.497, 0.44, (x, y, z, a, i) => T.add(diamond, i % 2 ? W.gold : W.redD, x, y, z, 0, a, 0, 0.035, 0.04, 0.05)); 
        for (const s of [-1, 1]) { T.add(ball, W.fur, s * 0.37, 1.1, 0, 0, 0, 0, 0.17, 0.1, 0.18); for (const [y, r, n] of [[1.2, 0.07, 8], [1.16, 0.13, 13], [1.1, 0.175, 17]]) ringOf(T, n, y, r, r * 1.05, (x, yy, z, a, i) => T.add(spire, i % 2 ? W.furL : W.fur, s * 0.38 + x, yy - 0.04, z, Math.PI - 0.75, a, 0, 0.038, 0.15, 0.03), y); strap(T, [V(s * 0.33, 1.14, -0.12), V(s * 0.33, 0.98, -0.33), V(s * 0.27, 0.78, -0.4)], W.hide, 0.026); T.add(ball, W.gold, s * 0.33, 0.98, -0.345, 0, 0, 0, 0.03); }
        
        H.add(box, W.gold, 0, 0.36, -0.2, 0.75, 0, 0, 0.05, 0.27, 0.03).add(box, W.gold, 0, 0.44, 0.09, -0.2, 0, 0, 0.05, 0.03, 0.36).add(box, W.iron, 0, 0.165, -0.302, -0.06, 0, 0, 0.055, 0.16, 0.035).add(cone, W.gold, 0, 0.52, 0.01, 0, 0, 0, 0.035, 0.12, 0.035);
        for (const s of [-1, 1]) { H.add(box, W.iron, s * 0.258, 0.08, -0.09, 0, s * -0.25, s * -0.1, 0.03, 0.22, 0.15).add(ball, W.gold, s * 0.28, 0.12, -0.09, 0, 0, 0, 0.018); H.add(taper([V(s * 0.22, 0.32, 0.01), V(s * 0.36, 0.345, 0), V(s * 0.46, 0.43, -0.02), V(s * 0.48, 0.55, -0.05), V(s * 0.44, 0.66, -0.09)], 0.066, 0.006, 16, 8), '#efe4c6', 0, 0, 0).add(cyl(0.074, 0.08, 10), W.gold, s * 0.285, 0.33, 0.005, 0, 0, s * -1.4, 1, 0.05, 1).add(cyl(0.057, 0.06, 10), W.gold, s * 0.388, 0.362, -0.004, 0, 0, s * -1.05, 1, 0.025, 1); } ringOf(H, 12, 0.225, 0.302, 0.292, (x, y, z) => H.add(ball, W.iron, x, y, z + 0.01, 0, 0, 0, 0.015), 0.26);
        AL.add(cyl(0.128, 0.135, 10), W.iron, 0, -0.28, 0, 0, 0, 0, 1, 0.12, 1); LG.add(box, W.iron, 0, -0.13, -0.145, 0, 0, 0, 0.18, 0.14, 0.035).add(diamond, W.gold, 0, -0.13, -0.168, 0, 0, 0, 0.03, 0.045, 0.05);
      }
      if (hunt) {      // a wolf's pelt for a hood
        for (const s of [-1, 1]) H.add(cone, '#6b6358', s * 0.17, 0.52, 0.03, 0.1, 0, -s * 0.25, 0.07, 0.17, 0.045).add(cone, '#d8a99a', s * 0.168, 0.51, 0.004, 0.1, 0, -s * 0.25, 0.04, 0.11, 0.03).add(ball, DARK, s * 0.075, 0.425, -0.285, 0, 0, 0, 0.017).add(cone, '#fff8e8', s * 0.075, 0.31, -0.295, Math.PI, 0, 0, 0.014, 0.06, 0.014).add(taper([V(s * 0.24, 0.2, -0.1), V(s * 0.29, 0.02, -0.12), V(s * 0.3, -0.16, -0.16), V(s * 0.27, -0.27, -0.22)], 0.055, 0.025, 8, 6), '#6b6358', 0, 0, 0); H.add(ball, DARK, 0, 0.395, -0.345, 0, 0, 0, 0.03, 0.022, 0.022);
        fur(H, 13, 0.24, 0.3, 0.29, 0.055, ['#8f8577', '#5f574c'], -0.55); fur(T, 17, 1.16, 0.37, 0.32, 0.09, ['#8f8577', '#6b6358'], -0.78); fur(T, 17, 1.07, 0.44, 0.38, 0.085, ['#6b6358', '#8f8577'], -0.72);
        strap(T, [V(-0.3, 1.14, 0.02), V(-0.24, 1.02, -0.34), V(0.08, 0.86, -0.425), V(0.38, 0.72, -0.27), V(0.42, 0.82, 0.12), V(0.13, 1.0, 0.41), V(-0.18, 1.14, 0.25), V(-0.3, 1.14, 0.02)], '#432a18', 0.026, 34); T.add(ring, W.gold, 0.205, 1.2, 0.47, Math.PI / 2, -0.35, 0, 0.105).add(ring, W.gold, 0.035, 0.73, 0.47, Math.PI / 2, -0.35, 0, 0.105); for (let i = 0; i < 3; i++) { Q.add(rod, '#5d4632', 0.13 + i * 0.06, 1.21 - i * 0.02, 0.43 + i * 0.05, 0, i, -0.35, 0.013, 0.2, 0.013); }
        AL.add(cyl(0.13, 0.134, 10), '#432a18', 0, -0.27, 0, 0, 0, 0, 1, 0.13, 1); for (let i = 0; i < 3; i++) AL.add(box, W.furL, 0, -0.23 - i * 0.04, -0.135, 0, 0, i % 2 ? 0.5 : -0.5, 0.09, 0.011, 0.01);
      }
      if (kill) {
        const rim = []; for (let i = -6; i <= 6; i++) { const a = i / 6 * 2.0; rim.push(V(Math.sin(a) * 0.262, 0.19 + Math.cos(a) * 0.235, -0.135 - Math.cos(a) * 0.012)); } H.add(new T3.TubeGeometry(new T3.CatmullRomCurve3(rim), 24, 0.028, 6), W.redD, 0, 0, 0); for (let i = -2; i <= 2; i++) rune(H, i + 2, Math.sin(i * 0.42) * 0.262, 0.19 + Math.cos(i * 0.42) * 0.245, -0.172, 0.02, 0, W.gold);
        eyepatch(H, 0.112, 0.192, -0.256, -0.34, 0.066, [[V(0.15, 0.225, -0.25), V(0.21, 0.255, -0.2), V(0.262, 0.28, -0.12)], [V(0.07, 0.225, -0.268), V(0, 0.27, -0.256), V(-0.1, 0.33, -0.215), V(-0.17, 0.38, -0.15)]], W.gold);
        for (const s of [-1, 1]) T.add(ball, W.gold, s * 0.27, 1.09, -0.24, 0, 0, 0, 0.036); strap(T, [V(0.3, 1.1, 0), V(0.27, 1.0, -0.33), V(-0.05, 0.86, -0.425), V(-0.36, 0.73, -0.27)], '#241614', 0.028, 20); knives(T, [V(0.3, 1.1, 0), V(0.27, 1.0, -0.33), V(-0.05, 0.86, -0.425), V(-0.36, 0.73, -0.27)], 4, 0.028, '#dfe5ea', W.gold, 1);
        for (let i = 0; i < 4; i++) AL.add(cyl(0.128 + i * 0.002, 0.13 + i * 0.002, 10), i % 2 ? '#b5530f' : '#241614', 0, -0.2 - i * 0.036, 0, 0.12 * (i % 2 ? 1 : -1), 0, 0, 1, 0.038, 1);
      }
    },
    // Forged iron, square and heavy, with runes down the shaft
    staff(k) {
      const iron = '#6b737b', edge = '#aab2b9'; k.add(cyl(0.028, 0.031, 8), '#5d4632', 0, 0.04, 0, 0, 0, 0, 1, 1.72, 1); for (const y of [-0.62, -0.36, 0.3, 0.56, 0.8]) band(k, y, 0.038, 0.05, W.gold); k.add(prism, iron, 0, -0.78, 0, 0, 0.785, 0, 0.05, 0.16, 0.05).add(cone12, edge, 0, -0.9, 0, Math.PI, 0, 0, 0.034, 0.1, 0.034);
      for (let i = 0; i < 3; i++) for (const f of [0, Math.PI]) rune(k, i, Math.sin(f) * 0.031, 0.43 + i * 0.125 + (i ? 0.005 : 0), Math.cos(f) * 0.031, 0.03, f, '#ffd21c');
      for (let i = 0; i < 9; i++) k.add(cyl(0.042, 0.042, 9), i % 2 ? '#a94c0e' : W.red, 0, -0.13 + i * 0.03, 0, 0.09, 0, 0.05, i % 2 ? 0.95 : 1, 0.031, i % 2 ? 0.95 : 1);
      k.add(cyl(0.075, 0.045, 8), iron, 0, 0.92, 0, 0, 0, 0, 1, 0.09, 1).add(cyl(0.09, 0.09, 8), W.gold, 0, 0.97, 0, 0, 0, 0, 1, 0.03, 1);
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8, c = Math.cos(a), n = Math.sin(a); k.add(box, iron, c * 0.145, 1.1, n * 0.145, 0, -a, 0, 0.03, 0.28, 0.05).add(box, edge, c * 0.163, 1.1, n * 0.163, 0, -a, 0, 0.012, 0.2, 0.028).add(box, iron, c * 0.108, 0.975, n * 0.108, 0, -a, 0, 0.1, 0.035, 0.05).add(spire, W.gold, c * 0.137, 1.275, n * 0.137, 0, -a + 0.785, c * 0.0, 0.028, 0.09, 0.028).add(ball, '#c42a22', c * 0.17, 1.0, n * 0.17, 0, 0, 0, 0.016); }
      k.add(new T3.TorusGeometry(0.158, 0.012, 5, 20), W.gold, 0, 1.06, 0, Math.PI / 2, 0, 0);
    },
    crest(k, z) {      // a hammer over crossed bands of iron
      const base = k.base, small = new T3.Matrix4().makeScale(0.84, 0.84, 1); k.base = base ? base.clone().multiply(small) : small;      // clear of the runes around it
      k.add(rod, '#6b4a2e', 0, -0.06, z - 0.012, 0, 0, 0, 0.032, 0.42, 0.024); for (let i = 0; i < 5; i++) k.add(box, i % 2 ? '#e2711a' : W.gold, 0, -0.23 + i * 0.045, z - 0.014, 0, 0, 0.2, 0.072, 0.02, 0.052);
      k.add(box, '#c3cad0', 0, 0.19, z - 0.02, 0, 0, 0, 0.36, 0.17, 0.07).add(box, '#e9edf0', 0, 0.19, z - 0.05, 0, 0, 0, 0.2, 0.17, 0.03); for (const s of [-1, 1]) k.add(box, W.gold, s * 0.175, 0.19, z - 0.024, 0, 0, 0, 0.05, 0.21, 0.09).add(box, W.gold, s * 0.105, 0.19, z - 0.026, 0, 0, 0, 0.018, 0.18, 0.085); rune(k, 2, 0, 0.19, z - 0.068, 0.055, 0, '#e2711a'); k.add(ball, W.gold, 0, -0.28, z - 0.014, 0, 0, 0, 0.036, 0.036, 0.03).add(ball, W.gold, 0, 0.295, z - 0.02, 0, 0, 0, 0.03, 0.02, 0.03); k.base = base;
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + TAU / 16; if (i % 4 === 1 || i % 4 === 2) rune(k, i, Math.cos(a) * 0.315, Math.sin(a) * 0.315, z - 0.004, 0.045, 0, '#e8c25a'); else rune(k, i + 2, Math.cos(a) * 0.315, Math.sin(a) * 0.315, z - 0.004, 0.045, 0, '#e8c25a'); }
    },
    mark(K, x, y, z, s, tone) { const m = tone || '#e9edf0', g = tone || '#f0c04a', d = tone ? 0.5 : 0.22; y += s * 0.13; K.add(box, tone || '#6b4a2e', x, y - s * 0.3, z, 0, 0, 0, s * 0.2, s * 1.15, s * d * 0.7).add(box, m, x, y + s * 0.42, z, 0, 0, 0, s * 1.25, s * 0.58, s * d); for (const q of [-1, 1]) K.add(box, g, x + q * s * 0.58, y + s * 0.42, z, 0, 0, 0, s * 0.18, s * 0.72, s * d * 1.25); K.add(ball, g, x, y - s * 0.9, z, 0, 0, 0, s * 0.15); },
    sign(x, ink) {      // well inside its circle
      x.save(); x.scale(0.84, 0.84); x.translate(0, 12); const all = () => { x.beginPath(); x.roundRect(-150, -150, 300, 132, 14); x.fill(); x.fillRect(-24, -30, 48, 178); x.beginPath(); x.roundRect(-38, 138, 76, 34, 10); x.fill(); x.fillRect(-20, -178, 40, 34); }; ink(36, all); ink(6, all); x.shadowBlur = 0; x.globalCompositeOperation = 'destination-out'; x.fillStyle = x.strokeStyle = '#000'; x.lineWidth = 9; for (const q of [-104, 104]) { x.beginPath(); x.moveTo(q, -150); x.lineTo(q, -18); x.stroke(); }
      x.lineWidth = 11; x.beginPath(); x.moveTo(0, -124); x.lineTo(0, -46); x.moveTo(-30, -94); x.lineTo(0, -124); x.lineTo(30, -94); x.stroke(); x.lineWidth = 8; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(-26, 22 + i * 28); x.lineTo(26, 8 + i * 28); x.stroke(); } x.globalCompositeOperation = 'source-over'; x.restore(); ink(8, () => { x.lineWidth = 9; x.beginPath(); x.arc(0, 0, 222, 0, TAU); x.stroke(); });
    },
  };

  // ==== GOBLINS ==============================================================
  const B = { skin: '#8f9843', shade: '#6c752e', light: '#adb660', rag: ['#7d1f1c', '#942f29', '#621714'], ragD: '#4a3120', rope: '#b99b68', rust: '#94603c', iron: '#77706a', bone: '#e9e2c4' };
  // The moon in profile, looking right: brow, a long pointed nose, grinning lips and a chin that juts. The horns are its forehead and its beard
  const FACE = (() => {
    const o = [], a0 = Math.atan2(0.93, 0.36), a1 = Math.atan2(-0.9, 0.44) + TAU; for (let i = 0; i <= 26; i++) { const a = a0 + (a1 - a0) * i / 26; o.push([Math.cos(a), Math.sin(a)]); }
    const bow = (P, n) => { const c = new T3.CatmullRomCurve3(P.map(([x, y]) => V(x, y, 0))); for (let i = 1; i <= n; i++) { const p = c.getPoint(i / n); o.push([p.x, p.y]); } };
    bow([[0.44, -0.9], [0.3, -0.76], [0.26, -0.62], [0.16, -0.51]], 6); bow([[0.16, -0.51], [0.02, -0.48], [-0.04, -0.41], [0.04, -0.33]], 5); o.push([-0.06, -0.265]); bow([[-0.06, -0.265], [0.07, -0.2], [0.03, -0.12], [-0.03, -0.09]], 4);
    o.push([0.22, -0.05], [0.74, -0.09], [0.29, 0.11]); bow([[0.29, 0.11], [0.08, 0.22], [-0.1, 0.32], [-0.13, 0.4]], 5); bow([[-0.13, 0.4], [-0.05, 0.47], [-0.06, 0.6], [0.05, 0.77], [0.36, 0.93]], 9); o.pop(); return o;
  })(), GRIN = [[-0.05, -0.268], [-0.17, -0.31], [-0.3, -0.27], [-0.41, -0.15]];
  // The moon leans back by about 30 degrees. thin: its face pulled in toward its back, so that it is a slim crescent
  const TILT = 0.52, thin = ([x, y]) => [x - 0.27 * Math.max(0, 1 - (y / 0.93) ** 2), y], lean = ([x, y]) => [x * Math.cos(TILT) - y * Math.sin(TILT), x * Math.sin(TILT) + y * Math.cos(TILT)], spot = (a, b) => lean(thin([a, b]));
  const MOON = FACE.map((p, i) => lean(i <= 26 ? p : thin(p))), MID = [0, 1].map((k) => (Math.min(...MOON.map((p) => p[k])) + Math.max(...MOON.map((p) => p[k]))) / 2), FAR = Math.max(...MOON.map((p) => Math.hypot(p[0] - MID[0], p[1] - MID[1]))), crescent = flatShape(MOON);
  // Eye, brow, nostril and grin. f: which way the face looks, 1 or -1 along z
  function features(k, x, y, z, s, f, eye) {
    const at = (a, b, d) => { const [u, v] = spot(a, b); return [x + u * s, y + v * s, z + f * (d || 0) * s]; }; k.add(ball, DARK, ...at(-0.3, 0.22), 0, 0, TILT - 0.35, s * 0.105, s * 0.075, s * 0.05).add(ball, eye || '#ff4a38', ...at(-0.27, 0.215, 0.045), 0, 0, 0, s * 0.038).add(box, '#8f8763', ...at(-0.3, 0.36), 0, 0, TILT - 0.4, s * 0.27, s * 0.045, s * 0.07).add(ball, DARK, ...at(0.12, -0.02), 0, 0, TILT - 0.2, s * 0.045, s * 0.025, s * 0.03);
    const C = new T3.CatmullRomCurve3(GRIN.map(([a, b]) => V(...at(a, b)))), up = V(-Math.sin(TILT), Math.cos(TILT), 0); k.add(new T3.TubeGeometry(C, 12, s * 0.05, 5), DARK, 0, 0, 0); for (let i = 0; i < 5; i++) { const p = C.getPoint(0.1 + i * 0.18), u = i % 2 ? 1 : -1; k.add(cone, '#fffbe8', p.x + up.x * u * s * 0.03, p.y + up.y * u * s * 0.03, p.z + f * s * 0.045, 0, 0, TILT + (u > 0 ? Math.PI : 0), s * 0.03, s * 0.08, s * 0.03); }
  }
  const patch = (k, x, y, z, rx, ry, rz, w, h, c) => { k.add(box, c, x, y, z, rx, ry, rz, w, h, 0.014); const M = new T3.Euler(rx, ry, rz); for (const [a, b, r] of [[-0.5, 0.2, 1.57], [0.5, -0.2, 1.57], [-0.2, 0.5, 0], [0.25, -0.5, 0]]) { const p = V(a * w, b * h, z < 0 ? -0.009 : 0.009).applyEuler(M); k.add(box, '#d9c08a', x + p.x, y + p.y, z + p.z, rx, ry, rz + r, 0.007, 0.034, 0.008); } };
  // Torn strips hanging in a row
  const rags = (k, n, y, rx, rz, w, h, colors, a0) => ringOf(k, n, y, rx, rz, (x, yy, z, a, i) => { const l = h * (0.72 + ((i * 37) % 10) * 0.055); k.add(spire, colors[i % colors.length], x, yy - l / 2, z, Math.PI, 0.785 + a, 0, w, l, w * 0.62); }, a0);
  const ON = (x, y) => -0.12 - 0.255 * Math.sqrt(Math.max(0, 1 - (x / 0.262) ** 2 - ((y - 0.15) / 0.262) ** 2));      // how far forward a goblin's face is at (x, y)
  A[4] = {
    size: { headY: 1.06, armY: 1.05, armX: 0.33, legY: 0.5, legX: 0.15, reach: 0.62 },
    sword: { steel: '#8d857a', bright: '#d8d0c0', deep: '#7a4a2c', gold: '#77706a', dark: '#4a3120', rune: '#94603c', gem: '#e9e2c4', grip: '#4a3120', wire: '#b99b68', barbs: true },
    bow: { wood: '#6b4a2e', pale: '#8f6a42', wrap: '#b99b68', wrapD: '#8f7446', gold: '#77706a', gem: '#ff5a42', thorns: '#e9e2c4' },
    body(role, { T, H, AL, LG, Q }) {
      const wiz = role === 'wizard', kill = role === 'assassin', c = kill ? '#561917' : '#7d1f1c';
      if (wiz) T.add(cyl(0.24, 0.47, 11), fade('#5e1513', '#8e2b25', 0.15, 1.05), 0, 0.62, 0.015, 0.05, 0, 0, 1, 0.86, 0.95).add(cyl(1, 1, 18), '#3a0f0e', 0, 0.2, 0.0, 0, 0, 0, 0.45, 0.012, 0.43);
      else T.add(cyl(0.27, 0.33, 10), c, 0, 0.6, 0.0, 0, 0, 0, 1, 0.3, 0.86).add(cyl(1, 1, 18), '#3a0f0e', 0, 0.455, 0, 0, 0, 0, 0.32, 0.012, 0.275);
      T.add(ball, c, 0, 0.86, 0.02, 0.2, 0, 0, 0.32, 0.27, 0.27).add(ball, c, 0, 1.0, 0.13, 0.5, 0, 0, 0.27, 0.19, 0.2).add(rod, B.skin, 0, 1.05, -0.04, 0.75, 0, 0, 0.085, 0.24, 0.085);      // a crooked back
      if (role === 'hunter') { T.add(rod, B.ragD, 0.12, 0.98, 0.42, 0, 0, -0.35, 0.09, 0.5, 0.09); for (let i = 0; i < 3; i++) Q.add(cone, i % 2 ? '#942f29' : '#6d9be0', 0.17 + i * 0.06, 1.35 - i * 0.02, 0.38 + i * 0.05, 0, i, -0.35, 0.052, 0.3, 0.03); }
      if (kill) tatters(T, { top: 1.14, hem: 0.24, r0: 0.23, r1: 0.44, wide: 1.3, seed: 23, tears: { 2: 3, 6: 5, 9: 3, 13: 4 }, holes: ['4,4', '8,3', '11,5'], cloth: ['#421311', '#6e2320'], lining: '#210b0a' });
      // a round head like a ball, eyes and grin on its front
      H.add(ball, B.skin, 0, 0.15, -0.12, 0, 0, 0, 0.262, 0.262, 0.255).add(ball, B.skin, 0, 0.005, -0.2, 0, 0, 0, 0.17, 0.115, 0.155).add(ball, B.shade, 0, 0.205, -0.393, 0.2, 0, 0, 0.045, 0.05, 0.058);
      for (const s of [-1, 1]) H.add(ball, '#0c0a10', s * 0.092, 0.272, ON(0.092, 0.272) - 0.004, 0, 0, 0, 0.031, 0.034, 0.02).add(flatShape([[0, -0.055], [0.16, -0.05], [0.4, 0.1], [0.2, 0.1], [0.02, 0.075]], 0.03), B.skin, s * 0.225, 0.15, -0.1, 0, s > 0 ? -0.35 : Math.PI + 0.35, 0.12, 1, 1, 1);
      if (wiz) {      // a deep hood, open at the front, with a point that has long since flopped over
        const shell = new T3.SphereGeometry(1, 13, 9, Math.PI * 1.5 + 0.86, TAU - 1.72, 0, 2.3); H.add(shell, '#701b18', 0, 0.17, -0.11, -0.12, 0, 0, 0.305, 0.36, 0.325).add(shell, '#260d0c', 0, 0.17, -0.11, -0.12, 0, 0, -0.288, 0.342, 0.308);
        H.add(taper([V(0, 0.4, 0.02), V(0.02, 0.5, 0.13), V(0.05, 0.47, 0.27), V(0.08, 0.32, 0.36)], 0.17, 0.022, 10, 8), '#701b18', 0, 0, 0); tatters(T, { top: 1.13, hem: 0.12, r0: 0.27, r1: 0.56, wide: 1.55, seed: 31, tears: { 1: 3, 5: 4, 8: 2, 12: 4, 15: 3 }, holes: ['3,4', '7,5', '10,3', '13,4'], cloth: ['#701b18', '#4c1311'], lining: '#260d0c' });
      }
      else if (role === 'warrior') H.add(dome, B.iron, 0, 0.35, -0.12, 0, 0, 0, 0.206, 0.175, 0.202).add(cyl(0.209, 0.212, 18), '#5c5650', 0, 0.352, -0.12, 0, 0, 0, 1, 0.042, 0.98);
      else if (role === 'hunter') H.add(ball, '#7d1f1c', 0, 0.27, -0.03, -0.25, 0, 0, 0.245, 0.22, 0.2).add(cone, '#7d1f1c', 0, 0.42, 0.13, 1.05, 0, 0, 0.13, 0.32, 0.12);
      AL.add(rod, B.skin, 0, -0.16, 0, 0, 0, 0, 0.055, 0.34, 0.055).add(ball, B.shade, 0, -0.31, 0, 0, 0, 0, 0.056).add(cyl(0.05, 0.064, 8), B.skin, 0, -0.45, 0, 0, 0, 0, 1, 0.28, 1); fist(AL, { skin: B.skin, nail: B.bone }, { at: [0, -0.62, 0], s: 0.98, claws: true });
      if (wiz) AL.add(ball, '#7d1f1c', 0, 0.0, 0, 0, 0, 0, 0.098, 0.085, 0.098).add(cyl(0.085, 0.14, 8), '#7d1f1c', 0, -0.18, 0, 0, 0, 0, 1, 0.36, 1); else AL.add(ball, c, 0, 0.02, 0, 0, 0, 0, 0.1, 0.085, 0.1).add(cyl(0.09, 0.1, 8), c, 0, -0.05, 0, 0, 0, 0, 1, 0.16, 1);
      LG.add(rod, kill ? '#421311' : '#621714', 0, -0.13, 0, 0, 0, 0, 0.09, 0.26, 0.09).add(rod, B.skin, 0, -0.32, 0, 0, 0, 0, 0.052, 0.22, 0.052).add(ball, B.skin, 0, -0.445, -0.075, 0, 0, 0, 0.088, 0.058, 0.175);
    },
    dress(role, { T, H, AL, LG, Q }) {
      const wiz = role === 'wizard', kill = role === 'assassin', war = role === 'warrior', hunt = role === 'hunter', R = kill ? ['#561917', '#6c2420', '#3b1110'] : B.rag;
      // brow, warts, a wide crooked grin and ears with an inside
      for (const s of [-1, 1]) {
        H.add(taper([V(s * 0.028, 0.306, ON(0.028, 0.306) - 0.004), V(s * 0.095, 0.325, ON(0.095, 0.325) - 0.006), V(s * 0.168, 0.294, ON(0.168, 0.294))], 0.024, 0.012, 7, 5), B.shade, 0, 0, 0).add(ball, '#dfe9ff', s * 0.085, 0.282, ON(0.085, 0.282) - 0.021, 0, 0, 0, 0.0068).add(ball, '#0c0a10', s * 0.021, 0.186, -0.437, 0, 0, 0, 0.0095, 0.012, 0.01);
        H.add(flatShape([[0.03, -0.03], [0.15, -0.025], [0.33, 0.085], [0.19, 0.075], [0.04, 0.045]], 0.012), '#c0c27e', s * 0.225, 0.15, -0.121, 0, s > 0 ? -0.35 : Math.PI + 0.35, 0.12, 1, 1, 1);
      }
      H.add(new T3.TorusGeometry(0.046, 0.0085, 7, 22), '#f0bf4c', 0.443, 0.147, -0.0205, 0, 0.5, 0).add(ball, B.light, -0.13, 0.06, ON(0.13, 0.06), 0, 0, 0, 0.017).add(ball, B.light, 0.17, 0.05, ON(0.17, 0.05), 0, 0, 0, 0.02).add(ball, B.light, 0.045, -0.012, -0.345, 0, 0, 0, 0.012);
      { const g = [], at = (u, d) => V(u * 0.168, 0.092 + u * u * 0.062, Math.min(ON(u * 0.168, 0.092 + u * u * 0.062), -0.2 - 0.155 * Math.sqrt(Math.max(0, 1 - (u * 0.168 / 0.17) ** 2 - ((0.087 + u * u * 0.062) / 0.115) ** 2))) - d); for (let i = -5; i <= 5; i++) g.push(at(i / 5, 0)); H.add(new T3.TubeGeometry(new T3.CatmullRomCurve3(g), 18, 0.021, 6), '#2a1420', 0, 0, 0); for (const [u, b] of [[-0.75, 1], [-0.45, 1], [-0.12, 1], [0.3, 1], [0.62, 1], [-0.6, 0], [0.48, 0]]) { const p = at(u, 0.019); H.add(cone, B.bone, p.x, p.y + (b ? 0.007 : 0.003), p.z, b ? Math.PI : 0, 0, 0, b ? 0.012 : 0.014, b ? 0.034 : 0.05, 0.011); } }
      // long fingers with claws, rag cuffs, bare toes
      
      if (wiz) rags(AL, 9, -0.33, 0.13, 0.13, 0.045, 0.12, R); else rags(AL, 7, -0.09, 0.092, 0.092, 0.042, 0.11, R); for (let i = 0; i < 3; i++) AL.add(cyl(0.06, 0.063, 8), i % 2 ? '#a58a5c' : B.rope, 0, -0.46 - i * 0.033, 0, 0.16 * (i % 2 ? 1 : -1), 0, 0, 1, 0.034, 1);
      if (!wiz) { rags(LG, 8, -0.22, 0.088, 0.088, 0.042, 0.1, R); for (const i of [-1, 0, 1]) LG.add(ball, B.skin, i * 0.052, -0.455, -0.235, 0, 0, 0, 0.032, 0.03, 0.05).add(cone, B.bone, i * 0.054, -0.45, -0.29, -1.4, 0, 0, 0.014, 0.036, 0.01); LG.add(cyl(0.058, 0.06, 8), B.rope, 0, -0.36, 0, 0.12, 0, 0, 1, 0.035, 1); }
      // rope belt, patches and torn hems
      const by = wiz ? 0.72 : 0.7, br = wiz ? 0.35 : 0.312; T.add(new T3.TorusGeometry(br, 0.02, 6, 20), B.rope, 0, by, 0, Math.PI / 2 + 0.06, 0, 0, 1, 0.9, 1).add(new T3.TorusGeometry(br + 0.004, 0.016, 5, 20), '#96794a', 0, by - 0.028, 0, Math.PI / 2 - 0.05, 0, 0, 1, 0.9, 1).add(ball, B.rope, 0.06, by - 0.01, -br * 0.92, 0, 0, 0, 0.038); for (const s of [0, 1]) T.add(taper([V(0.06, by - 0.02, -br * 0.94), V(0.08 + s * 0.04, by - 0.11, -br * 1.02), V(0.05 + s * 0.07, by - 0.2 - s * 0.03, -br * 1.04)], 0.014, 0.009, 7, 5), B.rope, 0, 0, 0);
      if (wiz) {
        rags(T, 17, 0.25, 0.445, 0.425, 0.085, 0.24, R); rags(T, 15, 0.47, 0.41, 0.385, 0.075, 0.2, [R[1], R[0]], 0.2); rags(T, 11, 1.08, 0.26, 0.25, 0.075, 0.2, [R[2], R[1]]); patch(T, 0.12, 0.6, -0.368, 0.24, -0.25, 0.15, 0.14, 0.13, '#a2784a'); patch(T, -0.17, 0.42, -0.392, 0.24, 0.35, -0.2, 0.12, 0.15, '#4a1412');
        for (let i = -3; i <= 3; i++) { const a = i * 0.34; T.add(i % 2 ? cone : ball, B.bone, Math.sin(a) * 0.245, 0.985 - Math.cos(a) * 0.09, -0.03 - Math.cos(a) * 0.29, i % 2 ? Math.PI : 0, 0, 0, i % 2 ? 0.016 : 0.022, i % 2 ? 0.07 : 0.022, i % 2 ? 0.016 : 0.022); } strap(T, [V(-0.25, 1.0, -0.12), V(-0.15, 0.92, -0.29), V(0, 0.9, -0.335), V(0.15, 0.92, -0.29), V(0.25, 1.0, -0.12)], '#38251a', 0.007, 20);
        vial(T, -0.3, 0.64, -0.2, '#ff5a42', 1.15); vial(T, -0.35, 0.64, -0.08, '#7fb0ff', 1.0); pouch(T, 0.33, 0.66, -0.14, 2.0, 1.1, B.ragD, B.rust, B.bone); T.add(rod, B.bone, 0.36, 0.62, 0.06, 0.3, 0, 0.2, 0.014, 0.2, 0.014).add(ball, B.bone, 0.38, 0.52, 0.03, 0, 0, 0, 0.022).add(ball, B.bone, 0.34, 0.72, 0.09, 0, 0, 0, 0.022);
        { const N = 15, at = (i) => { const t = i / (N - 1) * 2 - 1, a = t * 2.05, w = Math.sin(Math.min(1, Math.abs(t) * 2.2) * Math.PI / 2) * 0.72 + 0.02; return V(Math.sin(a) * 0.262, 0.17 + Math.cos(a) * 0.35, -0.11 - 0.25 * Math.cos(w) - 0.02 + Math.cos(a) * 0.02); }, rim = Array.from({ length: N }, (_, i) => at(i)); H.add(new T3.TubeGeometry(new T3.CatmullRomCurve3(rim), 30, 0.021, 5), '#942f29', 0, 0, 0);
          rim.forEach((p, i) => { if (i % 2) return; const l = 0.05 + (i * 7 % 5) * 0.011; H.add(spire, B.rag[i / 2 % 3], p.x * 1.03, p.y - l * 0.45, p.z - 0.012, Math.PI, 0.785, p.x * 0.7, 0.03, l, 0.014); }); }
        patch(H, 0.17, 0.42, -0.04, -0.75, 0.75, 0.2, 0.1, 0.09, '#a2784a'); patch(H, -0.2, 0.33, 0.05, -0.3, -1.1, -0.2, 0.09, 0.11, '#4a1412'); H.add(ball, B.bone, 0.085, 0.3, 0.375, 0, 0, 0, 0.03);
        rags(T, 13, 1.15, 0.27, 0.27, 0.085, 0.24, R); rags(T, 15, 1.03, 0.31, 0.3, 0.08, 0.22, [R[1], R[2], R[0]], 0.2); T.add(rod, B.bone, 0, 0.93, -0.33, 0, 0, 1.45, 0.013, 0.17, 0.013).add(ball, B.bone, -0.085, 0.94, -0.33, 0, 0, 0, 0.021).add(ball, B.bone, 0.085, 0.92, -0.33, 0, 0, 0, 0.021);
      } else { rags(T, 15, 0.52, 0.322, 0.278, 0.075, 0.2, R); rags(T, 12, 0.62, 0.305, 0.262, 0.065, 0.15, [R[1], R[2]], 0.2); patch(T, -0.13, 0.86, -0.262, -0.05, 0.42, 0.2, 0.12, 0.13, kill ? '#6b5138' : '#a2784a'); pouch(T, 0.28, 0.64, -0.14, 2.1, 1.0, B.ragD, B.rust, B.bone); }
      if (war) {      // a dented cooking pot for a helmet, and whatever plate could be found
        T.add(box, B.iron, 0.02, 0.88, -0.262, -0.1, 0.05, 0.08, 0.34, 0.27, 0.04).add(box, B.rust, 0.1, 0.92, -0.287, -0.1, 0.05, -0.15, 0.13, 0.11, 0.015); for (const [x, y] of [[-0.12, 0.99], [0.15, 0.99], [-0.12, 0.78], [0.16, 0.77]]) T.add(ball, '#a8a096', x, y, -0.292, 0, 0, 0, 0.018); for (const s of [-1, 1]) strap(T, [V(s * 0.13, 0.99, -0.27), V(s * 0.2, 1.1, -0.1), V(s * 0.19, 1.12, 0.12), V(s * 0.16, 0.92, 0.28)], '#38251a', 0.02, 16);
        T.add(dome, B.iron, -0.28, 1.06, 0, 0, 0, 0.5, 0.17).add(dome, B.rust, 0.28, 1.06, 0, 0, 0, -0.5, 0.145); for (const [x, y, z, r] of [[-0.35, 1.2, 0, 0.45], [-0.29, 1.22, -0.08, 0.2], [-0.29, 1.22, 0.08, 0.2], [0.35, 1.18, 0, -0.5]]) T.add(cone, B.bone, x, y, z, 0, 0, r, 0.028, 0.13, 0.028);
        H.add(ball, '#5c5650', 0.08, 0.476, -0.226, 0.5, 0, -0.35, 0.046, 0.02, 0.046).add(ball, B.rust, -0.076, 0.506, -0.1, 0.1, 0, 0.35, 0.056, 0.016, 0.06).add(taper([V(-0.165, 0.42, -0.15), V(-0.24, 0.445, -0.165), V(-0.275, 0.5, -0.175), V(-0.262, 0.56, -0.18)], 0.026, 0.008, 10, 7), '#5c5650', 0, 0, 0); ringOf(H, 10, 0.352, 0.213, 0.209, (x, y, z) => H.add(ball, '#a8a096', x, y, z - 0.12, 0, 0, 0, 0.013), 0.31); H.add(spire, B.iron, 0, 0.58, -0.12, 0, 0, 0, 0.03, 0.15, 0.03);
        AL.add(cyl(0.075, 0.07, 9), B.iron, 0, -0.4, 0, 0, 0, 0, 1, 0.13, 1).add(cone, B.bone, 0, -0.38, -0.095, -Math.PI / 2, 0, 0, 0.018, 0.07, 0.018); LG.add(box, B.rust, 0, -0.24, -0.09, 0, 0, 0.08, 0.13, 0.13, 0.03);
      }
      if (hunt) {
        const rim = []; for (let i = -6; i <= 6; i++) { const a = i / 6 * 1.75; rim.push(V(Math.sin(a) * 0.215, 0.26 + Math.cos(a) * 0.168, -0.2 - Math.cos(a) * 0.05)); } H.add(new T3.TubeGeometry(new T3.CatmullRomCurve3(rim), 22, 0.023, 5), B.rag[1], 0, 0, 0); H.add(leafShape, '#6d9be0', 0.2, 0.44, 0.02, -0.5, 0.3, -0.6, 0.035, 0.15, 0.05).add(leafShape, '#e9e2c4', 0.225, 0.4, -0.02, -0.5, 0.3, -0.9, 0.03, 0.12, 0.05); patch(H, -0.06, 0.45, -0.05, -0.9, 0.2, 0.3, 0.09, 0.09, '#a2784a');
        rags(T, 13, 1.12, 0.25, 0.24, 0.08, 0.2, R); strap(T, [V(-0.24, 1.08, 0.04), V(-0.18, 1.0, -0.2), V(0.06, 0.88, -0.29), V(0.27, 0.74, -0.17), V(0.31, 0.82, 0.12), V(0.12, 1.0, 0.36), V(-0.14, 1.1, 0.24), V(-0.24, 1.08, 0.04)], '#38251a', 0.021, 34); T.add(ring, B.rope, 0.205, 1.2, 0.42, Math.PI / 2, -0.35, 0, 0.092).add(ring, B.rope, 0.04, 0.76, 0.42, Math.PI / 2, -0.35, 0, 0.092); for (let i = 0; i < 3; i++) Q.add(rod, '#6b4a2e', 0.13 + i * 0.06, 1.22 - i * 0.02, 0.38 + i * 0.05, 0, i, -0.35, 0.012, 0.2, 0.012); T.add(ball, B.bone, -0.27, 0.6, -0.17, 0, 0, 0, 0.055, 0.05, 0.055); for (const s of [-1, 1]) T.add(ball, DARK, -0.27 + s * 0.02 - 0.012, 0.605, -0.22, 0, 0, 0, 0.014);
      }
      if (kill) {
        const loop = [[21, 0.285], [45, 0.3], [72, 0.285], [100, 0.268], [135, 0.275], [180, 0.305], [225, 0.34], [262, 0.368], [290, 0.382], [318, 0.383], [340, 0.368], [354, 0.342], [8, 0.308]].map(([d, y]) => { const a = d / 57.296, h = (y - 0.15) / 0.262, q = Math.sqrt(1 - h * h) * 1.018; return V(Math.sin(a) * 0.262 * q, y, -0.12 - Math.cos(a) * 0.255 * q); }), c = new T3.CatmullRomCurve3(loop, true);
        eyepatch(H, 0.096, 0.272, ON(0.096, 0.272) - 0.012, -0.34, 0.06, [], B.bone); H.add(new T3.TubeGeometry(c, 56, 0.0095, 5, true), '#1b1210', 0, 0, 0);
        T.add(rod, B.bone, 0, 1.03, -0.26, 0, 0, 1.4, 0.014, 0.14, 0.014); strap(T, [V(0.23, 1.06, 0), V(0.17, 0.98, -0.22), V(-0.05, 0.84, -0.295), V(-0.26, 0.72, -0.18)], '#241a12', 0.021, 18); knives(T, [V(0.23, 1.06, 0), V(0.17, 0.98, -0.22), V(-0.05, 0.84, -0.295), V(-0.26, 0.72, -0.18)], 3, 0.021, '#cfc6b4', null, 0.82);
      }
    },
    // A crooked stick with a crescent lashed to the top
    staff(k) {
      const wood = '#6b4a2e', pale = '#8f6a42'; k.add(taper([V(0.02, -0.86, 0), V(-0.03, -0.5, 0.015), V(0, 0, 0), V(0.035, 0.35, -0.012), V(-0.02, 0.7, 0.01), V(0, 0.95, 0)], 0.029, 0.026, 24, 6), wood, 0, 0, 0); for (const [x, y, s] of [[0.045, 0.36, 1], [-0.045, 0.68, -1], [-0.045, -0.46, -1]]) k.add(taper([V(x * 0.5, y, 0), V(x + s * 0.03, y + 0.05, 0.01), V(x + s * 0.05, y + 0.11, 0)], 0.016, 0.004, 5, 5), pale, 0, 0, 0);
      for (const [y, x] of [[0.24, 0.02], [0.86, -0.008]]) for (let i = 0; i < 4; i++) k.add(cyl(0.042, 0.042, 8), i % 2 ? '#96794a' : B.rope, x, y + i * 0.022, 0, 0.14 * (i % 2 ? 1 : -1), 0, 0.1, 1, 0.024, 1); for (let i = 0; i < 9; i++) k.add(cyl(0.042, 0.042, 8), i % 2 ? '#634227' : '#7a5433', 0, -0.13 + i * 0.03, 0, i % 3 * 0.1, 0, 0.1, 1, 0.032, 1);
      for (const [a, l] of [[0.4, 0.17], [2.4, 0.22], [4.3, 0.15]]) k.add(spire, a > 4 ? '#942f29' : '#7d1f1c', Math.cos(a) * 0.05, 0.86 - l / 2, Math.sin(a) * 0.05, Math.PI, a, 0, 0.03, l, 0.014); k.add(rod, B.bone, 0.07, 0.7, 0.04, 0.1, 0, 0.12, 0.009, 0.13, 0.009).add(ball, B.bone, 0.063, 0.77, 0.04, 0, 0, 0, 0.016).add(ball, B.bone, 0.078, 0.63, 0.04, 0, 0, 0, 0.016);
      const h = []; for (let i = 0; i <= 12; i++) { const a = -1.1 - (TAU - 2.2) * i / 12; h.push(V(Math.cos(a + Math.PI / 2) * 0.176, 1.15 + Math.sin(a + Math.PI / 2) * 0.176, 0)); } h.reverse(); const C = new T3.CatmullRomCurve3(h), g = tube(h, 1, 28, 7), P = g.attributes.position, o = new T3.Vector3(); for (let i = 0; i <= 28; i++) { C.getPointAt(i / 28, o); const r = 0.006 + 0.034 * Math.sin(i / 28 * Math.PI); for (let j = 0; j < 8; j++) { const q = i * 8 + j; P.setXYZ(q, o.x + (P.getX(q) - o.x) * r, o.y + (P.getY(q) - o.y) * r, o.z + (P.getZ(q) - o.z) * r); } } k.add(g, '#a8a096', 0, 0, 0);
      for (const s of [-1, 1]) k.add(taper([V(0, 0.97, s * 0.03), V(0, 1.03, s * 0.11), V(0, 1.13, s * 0.14)], 0.013, 0.005, 6, 5), B.rust, 0, 0, 0);
    },
    crest(k, z) {      // the moon has seen something funny
      const q = 0.22, x = -MID[0] * q, y = -MID[1] * q; k.add(crescent, '#d8c070', x, y - 0.004, z - 0.002, 0, 0, 0, q + 0.016, q + 0.016, 0.12).add(crescent, '#fbeb9c', x, y, z - 0.012, 0, 0, 0, q, q, 0.22); features(k, x, y, z - 0.036, q, -1);
      for (const [x, y, r, w, h] of [[0.285, 0.2, 0.6, 0.1, 0.09], [0.29, -0.17, 0.2, 0.08, 0.1]]) { k.add(box, B.rust, x, y, z - 0.004, 0, 0, r, w, h, 0.016); for (const q of [-1, 1]) k.add(ball, '#a8a096', x + q * w * 0.33, y + q * h * 0.3, z - 0.016, 0, 0, 0, 0.011); }
    },
    mark(K, x, y, z, s, tone) { x -= s * 0.98 * MID[0]; y -= s * 0.98 * MID[1]; K.add(crescent, tone || B.bone, x, y, z, 0, Math.PI, 0, -s * 0.98, s * 0.98, s * (tone ? 1.6 : 0.8)); if (!tone) features(K, x, y, z + s * 0.09, s * 0.98, 1); },
    sign(x, ink) {
      const Q = 172 / FAR, X = (a) => (a - MID[0]) * Q, Y = (b) => (MID[1] - b) * Q, at = (a, b) => { const [u, v] = spot(a, b); return [X(u), Y(v)]; }, C = new Path2D(); MOON.forEach(([a, b], i) => C[i ? 'lineTo' : 'moveTo'](X(a), Y(b))); C.closePath(); ink(36, () => x.fill(C)); ink(6, () => x.fill(C)); x.shadowBlur = 0; x.globalCompositeOperation = 'destination-out'; x.fillStyle = x.strokeStyle = '#000';
      x.beginPath(); x.ellipse(...at(-0.3, 0.2), 21, 13, 0.35 - TILT, 0, TAU); x.fill(); x.lineWidth = 8; x.beginPath(); x.moveTo(...at(-0.46, 0.44)); x.lineTo(...at(-0.17, 0.32)); x.stroke(); x.beginPath(); x.ellipse(...at(0.13, -0.02), 8, 5, 0.2 - TILT, 0, TAU); x.fill();
      const G = GRIN.map(([a, b]) => at(a, b)); x.lineWidth = 21; x.lineCap = 'butt'; x.beginPath(); x.moveTo(...at(0.06, -0.262)); x.lineTo(...G[0]); x.bezierCurveTo(...G[1], ...G[2], ...G[3]); x.stroke(); x.lineCap = 'round'; x.globalCompositeOperation = 'source-over';
      ink(2, () => { const c = new T3.CubicBezierCurve(...G.map(([a, b]) => new T3.Vector2(a, b))); for (let i = 0; i < 5; i++) { const u = i % 2 ? 1 : -1, p = c.getPoint(0.06 + i * 0.19), t = c.getTangent(0.06 + i * 0.19), nx = -t.y * u, ny = t.x * u; x.beginPath(); x.moveTo(p.x - nx * 11 + t.x * 8, p.y - ny * 11 + t.y * 8); x.lineTo(p.x - nx * 11 - t.x * 8, p.y - ny * 11 - t.y * 8); x.lineTo(p.x + nx * 5, p.y + ny * 5); x.closePath(); x.fill(); } });
      ink(8, () => { x.beginPath(); x.arc(...at(-0.28, 0.2), 5, 0, TAU); x.fill(); x.lineWidth = 9; x.beginPath(); x.arc(0, 0, 222, 0, TAU); x.stroke(); });
    },
  };
})(window);
