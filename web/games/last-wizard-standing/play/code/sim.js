/* The rules of the game. No rendering, no input devices, no bots in here.
 *
 * Every player, human or bot, is driven the same way: something writes a
 * command into sim.cmd[id], and sim.step() advances the match by one fixed tick.
 * To go online, run this file on a server, feed it commands from the network,
 * and send sim.snapshot() plus sim.events back to the clients.
 */
(function (root) {
  'use strict';

  const TICK = 1 / 60;
  const GRAVITY = 20, RADIUS = 0.45, HEIGHT = 1.8, EYE = 1.6;

  // ---- Balance -------------------------------------------------------------
  const ROLES = {
    wizard:   { hp: 7, speed: 5.4, jump: 7.1, range: 0,   cd: 0.60, dmg: 1 },
    warrior:  { hp: 4, speed: 4.8, jump: 7.1, range: 2.7, cd: 1.10, dmg: 2, windup: 0.18 },
    hunter:   { hp: 1, speed: 5.4, jump: 7.1, range: 0,   cd: 0.30, dmg: 1 },
    assassin: { hp: 3, speed: 7.4, jump: 9.7, range: 1.8, cd: 0.33, dmg: 1, windup: 0.09 },
  };
  const RULES = {
    tap: 0.22,                // release sooner than this = quick attack
    full: { wizard: 1.25, warrior: 1.5, hunter: 1, assassin: 3 },      // seconds held for a full charge
    missileDmg: 2, smallDmg: 1, missileSpeed: 27, chargeSpeed: 0.55,    // wizards and hunters slow down while charging, assassins once the stab is ready
    wizardShieldSpeed: 0.3, wizardShieldTime: 0.5, shieldCharge: 0.75,   // shieldCharge: how fast the staff charges behind the shield                        // the shield takes this long to appear
    warriorShieldSpeed: 0.75, warriorFree: 5.4,                           // a warrior whose shield has shattered keeps up with wizards and hunters
    reflectSpeed: 28, reflectDrop: 10,                                    // an uncharged shot thrown back by a warrior's shield
    bashReflect: 0.25,                                                    // a charged shot goes back too if the shield is bashed no longer than this before it hits; a magic wave throws any shot back for as long
    warriorKnock: 2, wizardKnock: 2,                                   // a blocked full charge forces the shield down this long
    swordPush: [6.9, 2.2, 0.16], swipePush: [11.2, 3.6, 0.4],           // how hard a sword hit throws people back: speed, lift, slide
    fallHurt: 7, fallDmg: 1, fallDeath: -14, fallCredit: 6,              // a drop this long hurts; past this depth you are gone; a push this recent gets the credit
    blastRadius: 3, blastDmg: 1,                                         // two full missiles meeting in the air
    swipeRange: 3.2, swipeCos: Math.cos(1.5), waveDmg: 1,                       // a warrior's swipe; a wizard's magic wave is the same but for the damage
    arrows: 6, arrowRefill: 0.35,                                          // arrows a second beside a wizard
    pushRange: 3.2, pushCos: Math.cos(1.05), pushPower: 13, pushRecharge: 1, pushNotice: 9,
    cloakTime: 20, cloakRecharge: 10, cloakNear: 2, cloakFill: 10,                        // near a friendly wizard: recharges twice as fast, or, while cloaked, refills from nothing in 10 s
    arrowLies: 10, arrowReach: 1.1,                                       // seconds a spent arrow can be picked up, and from how far
    auraRadius: 9, healTime: 2, daggerTime: 3, bonusTime: 30, bonusFill: 2, drainTime: 30,      // each step of care: mend shield or dagger, then health, then the bonus point
                                        // bonusFill: a wizard tops fading bonus health back up in this long. drainTime: how often wizards lose a health
    swimSpeed: 2.6, climbSpeed: 3.2,                                     // in deep water: slow, and no fighting until up a ladder
    zoneCare: 0.5,                      // on their own zone soldiers get gear back at this share of a wizard's pace
    souls: 3, soulTime: 0.8,            // kills near a wizard: this many win back 1 health, or a bonus point at full health
    respawnFirst: 5, respawnGrow: 3, respawnMax: 26,
    spawnProtect: 2, windup: 0.13,
    cartSpeed: 5.2, cartShove: 9, cartTop: 1.12,                          // mine carts: how fast, how hard they push, how high to climb aboard
    blockCos: Math.cos(1.25), meleeCos: Math.cos(0.95),
  };
  // A barely drawn bow lobs its arrow a few steps; a full draw crosses the map
  const arrowFlight = (c) => ({ speed: 20 + 28 * c, drop: 5 + 24 * (1 - c) });
  // Objective zones: a wizard holding the enemy zone this long wins. Longer for each wizard their team is ahead, shorter for each it is behind
  const ZONE = { radius: 4.5, even: 90, step: 30 };
  // Tunnels: floor depth, tunnel ceiling, ramp size, how much of the ramp is open to the sky
  const DEEP = { floor: -5.2, roof: -1.4, len: 9, open: 6, wide: 3 };
  const SOLDIERS = ['warrior', 'hunter', 'assassin'];

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---- Worlds --------------------------------------------------------------
  // A world is data plus a few questions about it. w and l are half extents.
  // Every world is mirrored across z = 0, so neither side has an advantage.
  class World {
    constructor(d) {
      Object.assign(this, d);
      this.zones = [-1, 1].map((s) => ({ x: 0, z: s * this.spawnZ, r: ZONE.radius }));      // by home team
      this.cells = new Map();
      for (const c of this.list) {
        if (c.bot === undefined) c.bot = -1.3;
        const a = c.shape === 'cyl' ? c.r : c.hx, b = c.shape === 'cyl' ? c.r : c.hz;
        c.x0 = c.x - a; c.x1 = c.x + a; c.z0 = c.z - b; c.z1 = c.z + b;
        for (let i = Math.floor((c.x0 - 1) / 4); i <= Math.floor((c.x1 + 1) / 4); i++) for (let j = Math.floor((c.z0 - 1) / 4); j <= Math.floor((c.z1 + 1) / 4); j++) {
          const k = i * 1000 + j; if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(c);
        }
      }
    }
    near(x, z) { return this.cells.get(Math.floor(x / 4) * 1000 + Math.floor(z / 4)) || []; }
    // Tunnel map: 0 solid earth, 1 tunnel, 2 ramp under open sky, 3 covered foot of a ramp
    dug(x, z) {
      const u = this.under; if (!u) return 0;
      const i = Math.floor(x + this.w), j = Math.floor(z + this.l);
      return i < 0 || j < 0 || i >= this.w * 2 || j >= this.l * 2 ? 0 : u.map[j * this.w * 2 + i];
    }
    rampY(x, z) {
      const u = this.under, q = u.ramps[u.which[Math.floor(z + this.l) * this.w * 2 + Math.floor(x + this.w)]];
      const t = ((q.along === 'x' ? x : z) - q.start) * q.s / DEEP.len;
      return DEEP.floor * Math.max(0, Math.min(1, t));
    }
    // Is something at this spot in the tunnels (or on a ramp) rather than on the surface?
    below(x, y, z) { const d = this.dug(x, z); return d === 2 || (d > 0 && y < this.ground(x, z) - 1); }
    // Height of the raised walkway or stair here, or 0
    raised(x, z) {
      const u = this.up; if (!u) return 0;
      const i = Math.floor(x + this.w), j = Math.floor(z + this.l);
      return i < 0 || j < 0 || i >= this.w * 2 || j >= this.l * 2 ? 0 : u[j * this.w * 2 + i];
    }
    // 0 on the ground, 1 underground, 2 on a rampart or its stairs
    // Deep water: swimmers float with their feet this far down
    deep(x, z) { return !!this.water && this.water(x, z); }
    level(x, y, z) { if (this.below(x, y, z)) return 1; const h = this.raised(x, z); return h && y > h - 0.6 ? 2 : 0; }
    floorAt(x, y, z) {
      if (this.abyss && y < -0.6 && (this.abyss(x, z) || !this.under)) return -60;                    // past the lip of a chasm there is nothing to land on
      if (!this.below(x, y, z)) return this.ground(x, z);
      return this.dug(x, z) === 1 ? DEEP.floor : this.rampY(x, z);
    }
    // The surface under a point: ground, tunnel floor, or the top of something you could be standing on
    support(x, y, z) {
      let f = this.floorAt(x, y, z);
      for (const o of this.near(x, z)) if (o.top > f && o.top <= y + 0.4 && (o.shape === 'cyl' ? Math.hypot(x - o.x, z - o.z) < o.r + 0.3 : Math.abs(x - o.x) < o.hx + 0.3 && Math.abs(z - o.z) < o.hz + 0.3)) f = o.top;
      return f;
    }
    // The outline of everything in the list, packed tight: most of a sight test is finding out that things are nowhere near
    measure() { const E = this.edges = new Float64Array(this.list.length * 4); this.list.forEach((c, i) => { E[i * 4] = c.x0; E[i * 4 + 1] = c.x1; E[i * 4 + 2] = c.z0; E[i * 4 + 3] = c.z1; }); return E; }
    // First hit along a segment, as 0..1, or -1. pad grows every obstacle.
    // Which way the surface faces at a point just inside something, coming from (ax, ay, az)
    faceAt(ax, ay, az, x, y, z) {
      for (const c of this.near(x, z)) {
        if (y >= c.top || y <= c.bot) continue;
        if (ay >= c.top) { if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) return { x: 0, y: 1, z: 0 }; continue; }
        if (c.shape === 'cyl') { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || 1; if (d <= c.r + 0.01) return ay <= c.bot ? { x: 0, y: -1, z: 0 } : { x: dx / d, y: 0, z: dz / d }; continue; }
        if (x < c.x0 - 0.01 || x > c.x1 + 0.01 || z < c.z0 - 0.01 || z > c.z1 + 0.01) continue;
        const px = Math.min(Math.abs(x - c.x0), Math.abs(x - c.x1)), pz = Math.min(Math.abs(z - c.z0), Math.abs(z - c.z1));
        if (ay <= c.bot) return { x: 0, y: -1, z: 0 };
        return px < pz ? { x: ax < c.x ? -1 : 1, y: 0, z: 0 } : { x: 0, y: 0, z: az < c.z ? -1 : 1 };
      }
      return null;
    }
    segHit(ax, ay, az, bx, by, bz, pad) {
      pad = pad || 0;
      const dx = bx - ax, dy = by - ay, dz = bz - az, hiX = Math.max(ax, bx) + pad, loX = Math.min(ax, bx) - pad, hiZ = Math.max(az, bz) + pad, loZ = Math.min(az, bz) - pad, upX = Math.abs(dx) < 1e-9, upZ = Math.abs(dz) < 1e-9, list = this.list, E = this.edges && this.edges.length === list.length * 4 ? this.edges : this.measure();
      let best = -1;
      for (let i = 0; i < list.length; i++) {
        const k = i * 4; if (hiX < E[k] || loX > E[k + 1] || hiZ < E[k + 2] || loZ > E[k + 3]) continue; const c = list[i];
        let t0 = 0, t1 = 1;
        if (c.shape === 'cyl') {
          const fx = ax - c.x, fz = az - c.z, rr = c.r + pad;
          const A = dx * dx + dz * dz, B = fx * dx + fz * dz, C = fx * fx + fz * fz - rr * rr;
          if (A < 1e-9) { if (C > 0) continue; }
          else {
            const D = B * B - A * C;
            if (D <= 0) continue;
            const s = Math.sqrt(D);
            t0 = Math.max(0, (-B - s) / A); t1 = Math.min(1, (-B + s) / A);
          }
        } else {
          const hx = c.hx + pad, hz = c.hz + pad;
          if (upX) { if (Math.abs(ax - c.x) > hx) continue; }
          else { let a = (c.x - hx - ax) / dx, b = (c.x + hx - ax) / dx; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
          if (upZ) { if (Math.abs(az - c.z) > hz) continue; }
          else { let a = (c.z - hz - az) / dz, b = (c.z + hz - az) / dz; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
        }
        if (t0 > t1) continue;
        if (Math.abs(dy) < 1e-9) { if (ay >= c.top || ay <= c.bot) continue; }
        else { let a = (c.bot - ay) / dy, b = (c.top - ay) / dy; if (a > b) { const q = a; a = b; b = q; } t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) continue; }
        if (best < 0 || t0 < best) best = t0;
      }
      if (this.under && (ay + 0.7) * (by + 0.7) < 0) {            // the earth between the two levels
        const t = (-0.7 - ay) / dy;
        const X = ax + dx * t, Z = az + dz * t; if (this.dug(X, Z) !== 2 && !(this.abyss && this.abyss(X, Z)) && !this.deep(X, Z) && (best < 0 || t < best)) best = t;
      }
      return best;
    }
  }

  // Digs a mirrored tunnel network: straight galleries first, then ramps placed at the free spot
  // nearest each wanted entrance, kept only if nobody above ground gets cut off.
  function dig(w, l, list, spawnZ, lines, hubs, wanted) {
    const W = w * 2, L = l * 2, map = new Uint8Array(W * L), which = new Int16Array(W * L).fill(-1), ramps = [];
    const at = (x, z) => (Math.floor(z + l)) * W + Math.floor(x + w), ok = (x, z) => x > -w + 1 && x < w - 1 && z > -l + 1 && z < l - 1;
    const strip = (ax, az, bx, bz, h, fn) => { for (let x = Math.min(ax, bx) - h + 0.5; x < Math.max(ax, bx) + h; x++) for (let z = Math.min(az, bz) - h + 0.5; z < Math.max(az, bz) + h; z++) if (fn(x, z) === false) return false; return true; };
    const carve = (ax, az, bx, bz, h) => { for (const s of [1, -1]) strip(ax, az * s, bx, bz * s, h, (x, z) => { if (ok(x, z) && !map[at(x, z)]) map[at(x, z)] = 1; }); };
    for (const q of lines) carve(...q);

    const gap = (c, x0, x1, z0, z1) => c.shape === 'cyl' ? Math.hypot(Math.max(x0 - c.x, 0, c.x - x1), Math.max(z0 - c.z, 0, c.z - z1)) - c.r
      : Math.hypot(Math.max(x0 - c.x - c.hx, 0, c.x - c.hx - x1), Math.max(z0 - c.z - c.hz, 0, c.z - c.hz - z1));
    const soft = (c) => c.kind === 'prop' || c.kind === 'log' || c.kind === 'rubble' || c.kind === 'rock';
    // How much ground can be walked from a spawn, given extra blocked areas
    const flood = (extra) => {
      const no = new Uint8Array(W * L);
      const block = (x0, x1, z0, z1, m) => { for (let x = Math.floor(x0 - m) + 0.5; x < x1 + m; x++) for (let z = Math.floor(z0 - m) + 0.5; z < z1 + m; z++) if (ok(x, z) && Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) < m) no[at(x, z)] = 1; };
      for (const c of list) { if (c.bot > 1) continue; if (c.shape === 'box') block(c.x - c.hx, c.x + c.hx, c.z - c.hz, c.z + c.hz, 0.6); else for (let x = Math.floor(c.x - c.r - 1) + 0.5; x < c.x + c.r + 1; x++) for (let z = Math.floor(c.z - c.r - 1) + 0.5; z < c.z + c.r + 1; z++) if (ok(x, z) && Math.hypot(x - c.x, z - c.z) < c.r + 0.6) no[at(x, z)] = 1; }
      for (const q of extra) block(...q, 0.75);
      let open = 0; for (let k = 0; k < no.length; k++) if (!no[k]) open++;
      const st = [at(6.5, spawnZ + 5.5)]; no[st[0]] = 1; let got = 0;
      while (st.length) { const k = st.pop(), a = k % W, b = (k / W) | 0; got++; for (const [u, v] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (u > 0 && v > 0 && u < W - 1 && v < L - 1 && !no[v * W + u]) { no[v * W + u] = 1; st.push(v * W + u); } }
      return got / open;
    };
    const base = flood([]), holes = [];
    for (const [wx, wz, way, sign] of wanted) {      // way and sign, if given: which way it must lead down
      const tries = [];
      for (let x = Math.round(wx) - 12; x <= wx + 12; x++) for (let z = Math.round(wz) - 10; z <= wz + 10; z++) for (const along of ['x', 'z']) for (const sg of [1, -1]) if (!way || (way === along && sign === sg)) tries.push([Math.hypot(x - wx, z - wz), x, z, along, sg]);
      tries.sort((a, b) => a[0] - b[0]);
      for (const [, x, z, along, sg] of tries) {
        // (x, z) is a corner of the ramp; it descends along +/- its axis from start
        const ex = along === 'x' ? DEEP.len : DEEP.wide, ez = along === 'z' ? DEEP.len : DEEP.wide, R = [x, x + ex, z, z + ez];
        if (R[2] < 5 || R[3] > l - 4 || R[0] < -w + 3 || R[1] > w - 3) continue;
        if (Math.hypot(Math.max(R[0], 0, -R[1]), Math.max(R[2] - spawnZ, 0, spawnZ - R[3])) < ZONE.radius + 4) continue;
        const start = along === 'x' ? (sg > 0 ? R[0] : R[1]) : (sg > 0 ? R[2] : R[3]);
        const O = R.slice(), F = R.slice(), k = along === 'x' ? 0 : 2;      // O: open part, F: with standing room in front
        if (sg > 0) { O[k + 1] = R[k] + DEEP.open; F[k] -= 2.6; F[k + 1] = O[k + 1]; } else { O[k] = R[k + 1] - DEEP.open; F[k + 1] += 2.6; F[k] = O[k]; }
        if (list.some((c) => !(c.bot > 1) && !soft(c) && gap(c, ...F) < 0.42)) continue;
        if (!strip(R[0] + 1.5, R[2] + 1.5, R[1] - 1.5, R[3] - 1.5, 4.5, (a, b) => !(ok(a, b) && map[at(a, b)]))) continue;
        // Path from the foot of the ramp to the nearest gallery corner that misses every ramp
        const foot = along === 'x' ? [start + sg * (DEEP.len + 4), z + 1.5] : [x + 1.5, start + sg * (DEEP.len + 4)];
        const toe = along === 'x' ? [foot[0] - sg * 2, foot[1]] : [foot[0], foot[1] - sg * 2];
        const clear = (a, b, c, d) => strip(a, b, c, d, 3, (u, v) => ok(u, v) && map[at(u, v)] < 2 && !(u > R[0] - 1 && u < R[1] + 1 && v > R[2] - 1 && v < R[3] + 1));
        let link = null;
        for (const [hx, hz] of hubs.slice().sort((a, b) => Math.hypot(a[0] - foot[0], a[1] - foot[1]) - Math.hypot(b[0] - foot[0], b[1] - foot[1])).slice(0, 4)) {
          for (const [mx, mz] of [[hx, foot[1]], [foot[0], hz]]) if (!link && clear(foot[0], foot[1], mx, mz) && clear(mx, mz, hx, hz)) link = [[foot[0], foot[1], mx, mz], [mx, mz, hx, hz]];
        }
        if (!link) continue;
        if (flood([...holes, O, [O[0], O[1], -O[3], -O[2]]]) < base - 0.02) continue;
        holes.push(O, [O[0], O[1], -O[3], -O[2]]);
        for (let i = list.length - 1; i >= 0; i--) if (soft(list[i]) && (gap(list[i], ...F) < 0.5 || gap(list[i], F[0], F[1], -F[3], -F[2]) < 0.5)) list.splice(i, 1);
        for (const m of [1, -1]) {
          const r = { along, s: along === 'z' ? sg * m : sg, start: along === 'z' ? start * m : start, open: m > 0 ? O.slice() : [O[0], O[1], -O[3], -O[2]], all: m > 0 ? R : [R[0], R[1], -R[3], -R[2]] };
          const id = ramps.push(r) - 1;
          for (let a = r.all[0] + 0.5; a < r.all[1]; a++) for (let b = r.all[2] + 0.5; b < r.all[3]; b++) { const q = at(a, b); which[q] = id; map[q] = a > r.open[0] && a < r.open[1] && b > r.open[2] && b < r.open[3] ? 2 : 3; }
          const [x0, x1, z0, z1] = r.open, curb = (cx, cz, hx, hz) => list.push({ kind: 'curb', shape: 'box', x: cx, z: cz, hx, hz, h: 1, y0: 0, top: 1, bot: -0.5, side: m });
          if (along === 'x') { curb((x0 + x1) / 2, z0 - 0.15, (x1 - x0) / 2, 0.15); curb((x0 + x1) / 2, z1 + 0.15, (x1 - x0) / 2, 0.15); curb(r.s > 0 ? x1 + 0.15 : x0 - 0.15, (z0 + z1) / 2, 0.15, 1.8); }
          else { curb(x0 - 0.15, (z0 + z1) / 2, 0.15, (z1 - z0) / 2); curb(x1 + 0.15, (z0 + z1) / 2, 0.15, (z1 - z0) / 2); curb((x0 + x1) / 2, r.s > 0 ? z1 + 0.15 : z0 - 0.15, 1.8, 0.15); }
        }
        for (const q of [[...toe, ...foot], ...link]) carve(...q, 2);
        break;
      }
    }
    // Earth around every tunnel, merged into long boxes
    const edge = new Uint8Array(W * L);
    for (let b = 1; b < L - 1; b++) for (let a = 1; a < W - 1; a++) if (map[b * W + a]) for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (!map[(b + v) * W + a + u]) edge[(b + v) * W + a + u] = 1;
    for (let b = 0; b < L; b++) for (let a = 0; a < W; a++) {
      if (!edge[b * W + a]) continue;
      let n = 1, m = 1; while (a + n < W && edge[b * W + a + n]) n++;
      if (n === 1) while (b + m < L && edge[(b + m) * W + a] && !edge[(b + m) * W + a + 1]) m++;
      for (let v = 0; v < m; v++) for (let u = 0; u < n; u++) edge[(b + v) * W + a + u] = 0;
      list.push({ kind: 'earth', shape: 'box', x: a - w + n / 2, z: b - l + m / 2, hx: n / 2, hz: m / 2, h: 6, y0: -6, top: -0.05, bot: -6.2, side: 0 });
    }
    // Lamps along the tunnel walls
    const lamps = [], r = rng(31);
    for (let b = l + 1; b < L - 1; b++) for (let a = 1; a < W - 1; a++) {
      if (map[b * W + a] !== 1) continue;
      for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (map[(b + v) * W + a + u] || r() < 0.4) continue;
        const x = a - w + 0.5 + u * 0.5, z = b - l + 0.5 + v * 0.5;
        if (lamps.some((t) => Math.hypot(t.x - x, t.z - z) < 8.5)) continue;
        for (const m of [1, -1]) { const at = (k) => map[Math.floor((z - v * k) * m + l) * W + Math.floor(x - u * k + w)]; if (at(0.5) === 1 && !at(-0.5)) lamps.push({ x, y: -3.1, z: z * m, nx: -u, nz: -v * m }); }          // only where there is a wall to hang it on
      }
    }
    return { map, which, ramps, lamps };
  }

  const DI = [1, 0, -1, 0], DJ = [0, 1, 0, -1];
  // Shared maze carver: a random tree of passages, then dead ends and some walls opened into loops.
  // Only the far half is carved; the near half mirrors it.
  function carveMaze(r, C, N, rooms, cuts, loops, middle) {
    const H = N / 2, E = [], D = [];              // wall to the east of / beyond each cell
    for (let i = 0; i < C; i++) { E.push(new Array(N).fill(true)); D.push(new Array(N).fill(true)); }
    const inside = (i, j) => i >= 0 && i < C && j >= H && j < N;
    const get = (i, j, d) => d === 0 ? E[i][j] : d === 1 ? D[i][j] : d === 2 ? E[i - 1][j] : D[i][j - 1];
    const cut = (i, j, d) => { if (d === 0) E[i][j] = false; else if (d === 1) D[i][j] = false; else if (d === 2) E[i - 1][j] = false; else D[i][j - 1] = false; };
    const seen = new Set(['5,' + H]), stack = [[5, H]];
    while (stack.length) {
      const [i, j] = stack[stack.length - 1];
      const o = [0, 1, 2, 3].filter((d) => inside(i + DI[d], j + DJ[d]) && !seen.has((i + DI[d]) + ',' + (j + DJ[d])));
      if (!o.length) { stack.pop(); continue; }
      const d = o[Math.floor(r() * o.length)];
      cut(i, j, d); seen.add((i + DI[d]) + ',' + (j + DJ[d])); stack.push([i + DI[d], j + DJ[d]]);
    }
    for (const q of rooms) for (let i = q[0]; i <= q[1]; i++) for (let j = q[2]; j <= q[3]; j++) { if (i < q[1]) E[i][j] = false; if (j < q[3]) D[i][j] = false; }
    for (const q of cuts) cut(...q);
    for (let i = 0; i < C; i++) for (let j = H; j < N; j++) {
      const ways = [0, 1, 2, 3].filter((d) => inside(i + DI[d], j + DJ[d]));
      const shut = ways.filter((d) => get(i, j, d));
      if (ways.length - shut.length <= 1 || (shut.length && r() < loops)) cut(i, j, shut[Math.floor(r() * shut.length)]);
    }
    for (let i = 0; i < C; i++) for (let j = 0; j < H; j++) { E[i][j] = E[i][N - 1 - j]; if (j < H - 1) D[i][j] = D[i][N - 2 - j]; }
    for (let i = 0; i < C; i++) D[i][H - 1] = !middle(i);
    return { E, D };
  }

  function forestGround(x, z) {
    const m = Math.max(0, 1 - Math.pow(Math.abs(z) / 41, 4));
    return 0.6 * m * (0.75 * Math.sin(x * 0.17 + 0.6) * Math.cos(z * 0.16) + 0.45 * Math.cos(x * 0.09) * Math.cos(z * 0.31));
  }

  // Forest: winding paths between thickets of trees and boulders, with a base at each end
  function buildForest() {
    const list = [], r = rng(77), w = 40, l = 68, spawnZ = 56, C = 10, N = 10, S = 8;
    const add = (o) => { for (const s of o.z === 0 ? [1] : [1, -1]) list.push(Object.assign({}, o, { z: o.z * s, side: o.z === 0 ? 0 : s })); };
    const box = (kind, x, z, hx, hz, h) => add({ kind, shape: 'box', x, z, hx, hz, h });
    const cyl = (kind, x, z, rad, h) => add({ kind, shape: 'cyl', x, z, r: rad, h });
    const { E, D } = carveMaze(r, C, N, [[4, 5, 5, 5], [1, 1, 7, 8], [8, 8, 7, 8]], [[4, 5, 2], [5, 5, 0]], 0.2, (i) => i === 1 || i === 8 || i === 4 || i === 5);
    for (const i of [1, 4, 5, 8]) D[i][N - 1] = D[i][0] = false;       // ways out toward the bases

    // Corners wander off the grid, so the walls between them curve like real undergrowth
    const nodes = {}, node = (i, j) => nodes[i + ',' + j] || (nodes[i + ',' + j] = [-w + i * S + (i > 0 && i < C ? (r() - 0.5) * 2.6 : 0), (j - N / 2) * S + (j === N / 2 ? 0 : (r() - 0.5) * 2.4)]);
    const thicket = (a, b, flat) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(len / 1.45), bow = flat ? 0 : (r() - 0.5) * 1.5, nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
      for (let k = 0; k <= n; k++) {
        const t = k / n, o = Math.sin(t * Math.PI) * bow, x = a[0] + (b[0] - a[0]) * t + nx * o, z = Math.max(0, a[1] + (b[1] - a[1]) * t + nz * o);
        if (list.some((c) => (c.kind === 'tree' || c.kind === 'boulder') && Math.hypot(c.x - x, c.z - z) < 0.9)) continue;
        if (r() < 0.3) cyl('boulder', x, flat ? 0 : z, 0.95 + r() * 0.3, 2.9 + r() * 0.7); else cyl('tree', x, flat ? 0 : z, 0.85 + r() * 0.15, 9);
      }
    };
    for (let i = 0; i < C; i++) for (let j = N / 2; j < N; j++) {
      if (i < C - 1 && E[i][j]) thicket(node(i + 1, j), node(i + 1, j + 1));
      if ((j === N - 1 || D[i][j]) && (j < N - 1 || D[i][j])) thicket(node(i, j + 1), node(i + 1, j + 1));
      if (j === N / 2 && D[i][j - 1]) thicket(node(i, j), node(i + 1, j), true);
    }
    box('house', -25, 50, 3, 3, 6); box('house', 25, 50, 3, 3, 6);
    box('house', -12, 62, 3, 3, 6); box('house', 12, 62, 3, 3, 6);
    cyl('well', 0, 47, 1.5, 1.1);
    box('fence', -13, 44.5, 4, 0.2, 1.15); box('fence', 13, 44.5, 4, 0.2, 1.15);
    for (const [x, z] of [[-7, 45], [7, 45], [-18, 48], [18, 48], [-32, 46], [32, 46], [-32, 58], [32, 58], [-18, 56], [18, 56], [-12, 52], [12, 52], [-24, 60], [24, 60]]) cyl('prop', x, z, 0.6, 1.05);
    // Boulders an assassin can climb
    box('rock', -5, 0, 1.4, 1.7, 1.9); box('rock', 5, 0, 1.4, 1.7, 1.9);
    for (let i = 0; i < C; i++) for (let j = N / 2; j < N; j++) {
      if (r() < 0.6) continue;
      const x = -w + i * S + 4 + (r() - 0.5) * 2.4, z = (j - N / 2) * S + 4 + (r() - 0.5) * 2.4;
      if (list.some((c) => (c.shape === 'cyl' ? Math.hypot(c.x - x, c.z - z) - c.r : Math.max(Math.abs(c.x - x) - c.hx, Math.abs(c.z - z) - c.hz)) < 2.4)) continue;
      if (r() < 0.4) box('rock', x, z, 0.95, 0.95, 1.9); else cyl('log', x, z, 0.8, 1.0);
    }
    const under = dig(w, l, list, spawnZ, [[-9, 0, 9, 0, 4], [-24, 0, 24, 0, 2], [-24, 0, -24, 24, 2], [24, 0, 24, 24, 2], [-24, 24, 24, 24, 2]], [[0, 0], [-24, 0], [24, 0], [-24, 24], [24, 24], [0, 24], [-12, 24], [12, 24]], [[-30, 44], [10, 32], [-12, 12], [30, 14]]);

    // Ground heights on a 1 m grid, levelled off around the tunnel mouths
    const W = w * 2 + 1, L = l * 2 + 1, hs = new Float32Array(W * L);
    for (let j = 0; j < L; j++) for (let i = 0; i < W; i++) {
      const x = i - w, z = j - l; let k = 1;
      for (const q of under.ramps) k = Math.min(k, Math.max(0, Math.min(1, (Math.hypot(Math.max(q.all[0] - x, 0, x - q.all[1]), Math.max(q.all[2] - z, 0, z - q.all[3])) - 1.5) / 4)));
      hs[j * W + i] = forestGround(x, z) * k;
    }
    const ground = (x, z) => {
      const a = Math.max(0, Math.min(W - 1.001, x + w)), b = Math.max(0, Math.min(L - 1.001, z + l)), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * W + i;
      return (hs[k] * (1 - u) + hs[k + 1] * u) * (1 - v) + (hs[k + W] * (1 - u) + hs[k + W + 1] * u) * v;
    };
    for (const c of list) if (c.y0 === undefined) { c.y0 = ground(c.x, c.z); c.top = c.y0 + c.h; }
    // The earth around the tunnels stays under the ground, even where the ground dips: it used to stick up there as a wall nobody could see
    for (const c of list) if (c.kind === 'earth') for (let x = c.x - c.hx - 1; x <= c.x + c.hx + 1; x += 0.5) for (let z = c.z - c.hz - 1; z <= c.z + c.hz + 1; z += 0.5) c.top = Math.min(c.top, ground(x, z) - 0.05);
    return new World({ id: 'forest', w, l, spawnZ, ceil: 0, ground, list, under });
  }

  // A maze of 8 m cells. One half is carved, dead ends are opened into loops,
  // rooms are knocked out, and the result is mirrored.
  function buildCatacombs() {
    const r = rng(4242), C = 12, N = 20, H = N / 2, S = 8, T = 0.8, CEIL = 5.6, w = C * S / 2, l = N * S / 2;
    const rooms = [[4, 7, 17, 19], [4, 7, 10, 10], [1, 2, 13, 14], [9, 10, 14, 15]];
    const roomOf = (i, j) => rooms.findIndex((q) => i >= q[0] && i <= q[1] && j >= q[2] && j <= q[3]);
    const { E, D } = carveMaze(r, C, N, rooms, [[4, 17, 2], [7, 17, 0], [5, 17, 3], [6, 17, 3], [4, 10, 2], [7, 10, 0]], 0.16, (i) => i === 1 || i === 10 || (i >= 4 && i <= 7));

    const list = [], torches = [], beams = [];
    const X = (i) => -w + i * S, Z = (j) => -l + j * S;
    const wall = (x, z, hx, hz, h) => list.push({ kind: 'wall', shape: 'box', x, z, hx, hz, h, y0: 0, top: h, side: Math.sign(z) });
    // Straight runs become one long wall
    for (let i = -1; i < C; i++) for (let j = 0, a = -1; j <= N; j++) {
      const on = j < N && (i < 0 || i === C - 1 || E[i][j]);
      if (on && a < 0) a = j;
      if (!on && a >= 0) { wall(X(i + 1), (Z(a) + Z(j)) / 2, T, (j - a) * S / 2 + T, CEIL); a = -1; }
    }
    for (let j = -1; j < N; j++) for (let i = 0, a = -1; i <= C; i++) {
      const on = i < C && (j < 0 || j === N - 1 || D[i][j]);
      if (on && a < 0) a = i;
      if (!on && a >= 0) { wall((X(a) + X(i)) / 2, Z(j + 1), (i - a) * S / 2 + T, T, CEIL - 0.02); a = -1; }
    }
    const both = (o) => { for (const s of o.z === 0 ? [1] : [1, -1]) list.push(Object.assign({}, o, { z: o.z * s, side: o.z === 0 ? 0 : s, y0: 0, top: o.h })); };
    const cyl = (kind, x, z, rad, h) => both({ kind, shape: 'cyl', x, z, r: rad, h });
    const box = (kind, x, z, hx, hz, h) => both({ kind, shape: 'box', x, z, hx, hz, h });
    cyl('crystal', 0, 0, 1.6, 3.2);
    for (const x of [-11, 11]) { cyl('pillar', x, 4.2, 0.9, CEIL); cyl('pillar', x, 61, 0.9, CEIL); cyl('pillar', x, 74, 0.9, CEIL); box('rubble', x * 0.55, 0, 1.3, 1.2, 1.9); cyl('prop', x * 1.2, 67, 0.6, 1.05); cyl('prop', x * 0.4, 60, 0.6, 1.05); }
    for (const [x, z] of [[-32, 32], [32, 40]]) { cyl('pillar', x, z, 0.9, CEIL); box('rubble', x + 4, z - 4, 1.3, 1.1, 1.9); cyl('prop', x - 4.5, z - 3.5, 0.6, 1.05); cyl('prop', x + 3.5, z + 4.5, 0.6, 1.05); }
    for (let i = 0; i < C; i++) for (let j = H; j < N; j++) {
      const cx = X(i) + S / 2, cz = Z(j) + S / 2, room = roomOf(i, j) >= 0;
      if (!room && r() < 0.42) {
        const x = cx + (r() < 0.5 ? -1 : 1) * 2, z = cz + (r() < 0.5 ? -1 : 1) * 2;
        if (r() < 0.3) box('rubble', x, z, 0.95, 0.95, 1.9); else cyl('prop', x, z, 0.6, 1.05);
      }
      // Lights sit on a wall of the cell, when it has one
      const at = (d) => (d === 0 ? i === C - 1 || E[i][j] : d === 1 ? j === N - 1 || D[i][j] : d === 2 ? i === 0 || E[i - 1][j] : D[i][j - 1]);
      const sides = [0, 1, 2, 3].filter(at);
      if (sides.length && ((i + j) % 2 === 0 || room)) {
        const d = sides[Math.floor(r() * sides.length)], k = S / 2 - T;
        for (const s of [1, -1]) torches.push({ x: cx + DI[d] * k, y: 2.7, z: (cz + DJ[d] * k) * s, nx: -DI[d], nz: -DJ[d] * s });
      }
    }
    for (let i = 0; i < C; i++) for (let j = 0; j < N; j++) {
      if (i < C - 1 && !E[i][j]) beams.push({ x: X(i + 1), z: Z(j) + S / 2, along: 'z' });
      if (j < N - 1 && !D[i][j]) beams.push({ x: X(i) + S / 2, z: Z(j + 1), along: 'x' });
    }
    const under = dig(w, l, list, 68, [[-9, 0, 9, 0, 5], [-28, 0, 28, 0, 2], [-28, 0, -28, 34, 2], [28, 0, 28, 34, 2], [-28, 34, 28, 34, 2], [0, 0, 0, 34, 2]], [[0, 0], [-28, 0], [28, 0], [-28, 34], [28, 34], [0, 34], [-14, 34], [14, 34], [-28, 17], [28, 17], [0, 17]], [[-36, 58], [30, 52], [-12, 24], [38, 14], [-40, 10]]);
    return new World({ id: 'catacombs', w, l, spawnZ: 68, ceil: CEIL, ground: () => 0, list, torches, beams, under });
  }

  // One castle, two wings. A shared courtyard ringed by ramparts, a roofed hall on each side,
  // a strip of corridors, then each team's bailey behind its own gatehouse.
  function buildCastle() {
    const w = 40, l = 66, spawnZ = 55, TOP = 4.2, r = rng(1207), list = [], up = new Float32Array(w * 2 * l * 2), stairs = [];
    // Everything is given by its extents on the far half and mirrored
    const box = (kind, x0, x1, z0, z1, h, base) => {
      for (const m of z0 + z1 === 0 ? [1] : [1, -1]) list.push({ kind, shape: 'box', x: (x0 + x1) / 2, z: (z0 + z1) / 2 * m, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, h, y0: base || 0, top: (base || 0) + h, bot: base || -1.3, side: z0 + z1 === 0 ? 0 : m });
    };
    const cyl = (kind, x, z, rad, h) => { for (const m of z === 0 ? [1] : [1, -1]) list.push({ kind, shape: 'cyl', x, z: z * m, r: rad, h, y0: 0, top: h, side: z === 0 ? 0 : m }); };
    const raise = (x0, x1, z0, z1, h) => { for (let x = x0 + 0.5; x < x1; x++) for (let z = z0 + 0.5; z < z1; z++) for (const m of [1, -1]) up[Math.floor(z * m + l) * w * 2 + Math.floor(x + w)] = typeof h === 'function' ? h(x) : h; };
    // Fourteen low steps along x, then a landing level with the rampart beside it
    const stair = (x, dir, z0, z1, lane) => {
      for (let i = 0; i < 14; i++) { const a = x + dir * i * 0.5, b = a + dir * 0.5; box('step', Math.min(a, b), Math.max(a, b), z0, z1, 0.3 * (i + 1)); }
      const a = x + dir * 7, b = x + dir * 9; box('rampart', Math.min(a, b), Math.max(a, b), z0, z1, TOP);
      raise(Math.min(x, b), Math.max(x, b), z0, z1, (q) => { const t = (q - x) * dir; return t > 7 ? TOP : 0.3 * (Math.floor(t) * 2 + 1.5); });
      for (const m of [1, -1]) stairs.push({ x, dir, z: lane * m });
    };

    // Ring around the courtyard
    for (const s of [1, -1]) {
      const X = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
      box('rampart', ...X(3, 19), 14, 17, TOP); box('rampart', ...X(16, 19), 2.5, 14, TOP);
      box('bridge', ...X(16, 19), -2.5, 2.5, 0.6, TOP - 0.6); box('battlement', ...X(16, 16.3), -14, 14, 1, TOP);
      raise(...X(16, 19), 0, 14, TOP);
      stair(6 * s, s, 17, 19, 18.5);
      // Halls: open to the ring through a balcony, doors to the corridors at both ends
      box('hallwall', ...X(19, 26), 16.75, 17.25, 5.6); box('hallwall', ...X(30, 40), 16.75, 17.25, 5.6); box('lintel', ...X(26, 30), 16.75, 17.25, 2.2, 3.4);
      box('roof', ...X(19, 40), -17, 17, 0.5, 5.6);
      // Whoever jumps onto the roof stands on its slope, chimneys and gables instead of inside it
      for (let i = 0; i < 5; i++) box('cap', ...X(20.2 + i * 2, 38.8 - i * 2), -17, 17, 0.9, 6.1 + i * 0.9); for (const z of [4, 12]) box('cap', ...X(23.6, 26.2), z - 0.9, z + 0.9, 3.8, 6.1); box('cap', ...X(33.8, 35.2), 8.3, 9.7, 5.7, 6.1); cyl('cap', 41.5 * s, 67.5, 4.1, 11);
      for (const [x, z] of [[25, 6], [34, 6]]) cyl('pillar', x * s, z, 0.7, 5.6);
      box('table', ...X(28.7, 30.3), 8.5, 12.5, 1); box('hearth', ...X(38.4, 40), -1.6, 1.6, 3);
      cyl('prop', 22 * s, 14.5, 0.6, 1.05); cyl('prop', 38 * s, 13, 0.6, 1.05);
      // Gatehouse of the bailey
      box('rampart', ...X(3, 20), 41, 44, TOP); stair(5 * s, s, 44, 46, 45.5);
      box('cwall', ...X(20, 26), 41, 41.6, 3.8); box('cwall', ...X(30, 40), 41, 41.6, 3.8);
      // Bailey
      cyl('tower', 33 * s, 60, 3.2, 9); box('hut', ...X(17, 23), 58.5, 63.5, 4);
      for (const [x, z] of [[12, 50], [25, 49], [36, 47], [13, 62], [27, 56]]) cyl('prop', x * s, z, 0.6, 1.05);
      // Courtyard cover
      box('crate', ...X(8.4, 10.4), 5.4, 7, 1.9); cyl('prop', 5.5 * s, 9.5, 0.6, 1.05); cyl('prop', 13.5 * s, 11.5, 0.6, 1.05);
    }
    box('bridge', -3, 3, 14, 17, 0.6, TOP - 0.6); box('battlement', -16, 16, 14, 14.3, 1, TOP); raise(-19, 19, 14, 17, TOP);
    box('bridge', -3, 3, 41, 44, 0.6, TOP - 0.6); box('battlement', -20, 20, 41, 41.3, 1, TOP); raise(-20, 20, 41, 44, TOP);
    cyl('fountain', 0, 0, 2.2, 1.05); cyl('statue', 0, 0, 0.7, 3.8);

    // Corridors
    const C = 10, S = 8, { E, D } = carveMaze(r, C, 6, [], [[5, 3, 0], [3, 3, 0], [4, 3, 0]], 0.28, () => true), X = (i) => -w + i * S, Z = (j) => 17 + (j - 3) * S, T = 0.3;
    for (let i = 0; i < C - 1; i++) for (let j = 3, a = -1; j <= 6; j++) { const on = j < 6 && E[i][j]; if (on && a < 0) a = j; if (!on && a >= 0) { box('cwall', X(i + 1) - T, X(i + 1) + T, Z(a), Z(j) + (j < 6 ? T : 0), 3.8); a = -1; } }
    for (let j = 3; j < 5; j++) for (let i = 0, a = -1; i <= C; i++) { const on = i < C && D[i][j]; if (on && a < 0) a = i; if (!on && a >= 0) { box('cwall', X(a) - T, X(i) + T, Z(j + 1) - T, Z(j + 1) + T, 3.78); a = -1; } }
    for (let i = 0; i < C; i++) for (let j = 3; j < 6; j++) if (r() < 0.35 && !(j === 3 && i > 1 && i < 8)) { const x = X(i) + 4 + (r() < 0.5 ? -2.1 : 2.1), z = Z(j) + 4 + (r() < 0.5 ? -2 : 1.4); if (r() < 0.3) box('rock', x - 0.9, x + 0.9, z - 0.9, z + 0.9, 1.9); else cyl('prop', x, z, 0.6, 1.05); }

    const under = dig(w, l, list, spawnZ, [[-7, 0, 7, 0, 4], [-28, 0, 28, 0, 2], [-28, 0, -28, 30, 2], [28, 0, 28, 30, 2], [-28, 30, 28, 30, 2]], [[0, 0], [-28, 0], [28, 0], [-28, 30], [28, 30], [0, 30], [-14, 30], [14, 30], [-28, 15], [28, 15]], [[-34, 47], [35, 6], [6, 34], [-12, 24]]);
    return new World({ id: 'castle', w, l, spawnZ, ceil: 0, ground: () => 0, list, under, up, stairs, perches: [[10, 15.6], [-10, 15.6], [17.6, 8], [-17.6, 8], [12, 42.6], [-12, 42.6]] });
  }

  const BUILD = { forest: buildForest, catacombs: buildCatacombs, castle: buildCastle }, built = {};      // more maps join this list in maps.js
  const getWorld = (id) => built[id] || (built[id] = (BUILD[id] || buildForest)());

  const forward = (yaw) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
  const emptyCmd = () => ({ fwd: 0, right: 0, yaw: 0, pitch: 0, jump: false, primary: false, secondary: false });

  const STILL = emptyCmd();

  // ---- The five peoples. A match draws two of them; that changes looks and names, never the rules.
  const FOLK = [
    { name: 'Gnomes', one: 'gnome', bots: ['Bramblewick', 'Tinkertoes', 'xX_Beardo_Xx', 'Fizzlecap', 'MossyPete', 'NobbinTheBold', 'PintSized', 'Toadstool_Tim', 'GardenVariety', 'SirDigsalot', 'Hatrick'] },
    { name: 'Ghouls', one: 'ghoul', bots: ['Rattlebones', 'GraveMistake', 'NoBodyHome', 'Marrowgeddon', 'SkullDuggery', 'Tibia_Honest', 'CryptKeeper99', 'LichPlease', 'BoneAppetit', 'Femurlicious', 'DeadlyDave'] },
    { name: 'Elves', one: 'elf', bots: ['Leaf_Erikson', 'BranchManager', 'BarkingMad', 'SapHappens', 'OakleyDokely', 'Ferntastic', 'PetalToMetal', 'ThistleDo', 'xX_Willow_Xx', 'RootAwakening', 'Elderberry'] },
    { name: 'Dwarfs', one: 'dwarf', bots: ['ShortFuse', 'NorseCode', 'OreElse', 'Beardthony', 'MinorThreat', 'Mjolnope', 'Grumbold', 'RuneAttic', 'AxelRod', 'IronicAnvil', 'LowGravity'] },
    { name: 'Goblins', one: 'goblin', bots: ['Snikkit', 'GobSmacked', 'NotAGoblin', 'Hobgobbled', 'Grubnub', 'Lunatick', 'MudButler', 'RagsToRiches', 'Moonpie', 'EarlyEars', 'StickyFingers'] },
  ];
  // Two different peoples. The one with the higher number here always gets the sunny half of the map: ghouls, goblins, dwarfs, gnomes, elves.
  const SUN = [5, 1, 4, 3, 2], drawFolk = (rand) => { rand = rand || Math.random; const a = Math.floor(rand() * 5), b = (a + 1 + Math.floor(rand() * 4)) % 5; return SUN[a] > SUN[b] ? [a, b] : [b, a]; };

  // ---- Match ---------------------------------------------------------------
  class Sim {
    // roster: 12 entries of { name, team: 0|1, role, human }
    // kinds: which people each side is, by its place in FOLK
    constructor(roster, seed, map, kinds) {
      this.kinds = kinds || [0, 1];
      this.world = getWorld(map);
      this.rand = rng(seed || 1);
      this.time = 0; this.over = false; this.winner = -1;
      this.events = []; this.shots = []; this.nextShot = 1; this.souls = [];
      this.players = roster.map((r, id) => ({
        id, name: r.name, team: r.team, kind: this.kinds[r.team], role: r.role, human: !!r.human, nextRole: null,
        kills: 0, wizardKills: 0, deaths: 0, falls: 0, limbo: false, within: false, entry: 0, jab: false, alive: false, respawn: 0,
        x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, px: 0, py: 0, pz: 0, yaw: 0, pitch: 0,
      }));
      this.occ = null;                            // { team, left, full } while a wizard holds the enemy zone
      // Mine carts, spread evenly along their tracks
      this.carts = (this.world.tracks || []).flatMap((t, k) => [0, 1].map((i) => ({ id: k * 2 + i, track: k, at: (i * 0.5 + 0.12) * t.length, x: 0, z: 0, px: 0, pz: 0, yaw: 0, pyaw: 0 })));
      for (const c of this.carts) { this.roll(c, 0); c.px = c.x; c.pz = c.z; c.pyaw = c.yaw; }
      this.cmd = this.players.map(emptyCmd);
      this.players.forEach((p) => this.spawn(p));
    }

    emit(t, data) { this.events.push(Object.assign({ t }, data)); }
    // A wizard who fell while occupying the enemy Wellspring is in limbo: down for now, but not lost
    wizardsLeft(team) { return this.players.filter((p) => p.team === team && p.role === 'wizard' && (p.alive || p.limbo)).length; }

    spawn(p) {
      // Defenders of an occupied base come back at the occupiers' base instead
      const home = this.occ && this.occ.team !== p.team ? 1 - p.team : p.team;
      const side = home === 0 ? -1 : 1, slot = p.id % 6;
      p.x = -7.5 + slot * 3; p.z = side * this.world.spawnZ; p.y = this.world.ground(p.x, p.z);
      p.px = p.x; p.py = p.y; p.pz = p.z;
      p.vx = p.vy = p.vz = 0;
      p.yaw = side > 0 ? 0 : Math.PI; p.pitch = 0;
      p.hp = ROLES[p.role].hp; p.alive = true; p.limbo = p.within = false; p.entry = p.hp; p.grounded = true; p.peak = p.y; p.safe = null; p.fell = false; p.swim = false;
      p.cd = 0; p.hold = 0; p.charge = 0; p.queued = 0; p.lock = true; p.windup = 0;
      p.shielding = false; p.shieldCd = 0; p.cloak = 0; p.cloakCd = 0; p.secWas = true;
      this.kit(p); p.nearWizard = false;
      p.protect = this.time > 0 ? RULES.spawnProtect : 0;
      p.nextRole = null;
      this.cmd[p.id].yaw = p.yaw; this.cmd[p.id].pitch = 0;
      this.emit('spawn', { id: p.id });
    }

    // Fresh gear for a new life or a new class
    kit(p) {
      p.arrows = RULES.arrows; p.refill = 0; p.shieldMax = 1; p.pushCd = p.rightCd = 0; p.bashAt = p.waveAt = -9; p.slide = 0; p.broken = false; p.cast = 0; p.strong = p.waved = p.behind = p.jab = false;
      p.aura = false; p.auraT = RULES.bonusTime; p.drain = RULES.drainTime; p.nearWizard = false; p.care = 0; p.healer = -1; p.supply = false; p.souls = 0; p.struckBy = p.struckAt = p.shovedBy = p.shovedAt = -1; p.struckWith = p.shovedWith = '';
    }

    // ---- Soldier classes. After every fall a soldier may return as another class, as long as his old one is not lost to the team:
    // a living teammate or a player about to return has it, or a bot about to return can take it over. A fallen wizard, who has no class yet, picks freely.
    free(p, role) {
      const c = this.claim(p); return !c || c === role || this.players.some((o) => o !== p && o.team === p.team && this.claim(o) === c && (o.alive || o.human)) || !!this.stand(p, c, role);
    }
    // The bot that takes over class c when p leaves it for another: one that has it already, or one whose own class won't be missed
    stand(p, c, role) {
      const n = this.tally(p.team, p), bots = this.players.filter((o) => o !== p && o.team === p.team && !o.alive && !o.human && !o.limbo); n[role]++;
      return bots.find((o) => this.claim(o) === c) || bots.find((o) => { const d = this.claim(o); return !d || n[d] > 1; });
    }
    claim(p) { return p.nextRole || (p.role === 'wizard' ? null : p.role); }                     // what someone is, or will come back as
    tally(team, but) { const n = { warrior: 0, hunter: 0, assassin: 0 }; for (const o of this.players) if (o !== but && o.team === team && this.claim(o)) n[this.claim(o)]++; return n; }
    rarest(p) { const n = this.tally(p.team, p), low = Math.min(...SOLDIERS.map((r) => n[r])), open = SOLDIERS.filter((r) => n[r] === low); return open[Math.floor(this.rand() * open.length)]; }
    // Pick the soldier class for the next life. Wizards never come back as wizards, but for those who fell while occupying the enemy Wellspring.
    choose(id, role) {
      const p = this.players[id];
      if (p.alive || p.limbo || !SOLDIERS.includes(role) || !this.free(p, role)) return false;
      const c = this.claim(p); if (c && c !== role && !this.tally(p.team, p)[c]) this.stand(p, c, role).nextRole = c;
      p.nextRole = role; return true;
    }
    respawn(p) {
      if (p.limbo) { const hp = p.entry; this.spawn(p); p.hp = p.entry = hp; return; }      // still a wizard, with the health he walked in with
      let role = this.claim(p);
      if (!role) role = this.rarest(p);
      else if (!p.human && !p.nextRole) {      // bots change class only when that evens the team out
        const n = this.tally(p.team, p), r = this.rarest(p); if (n[role] + 1 - n[r] >= 2) role = r;
      }
      p.role = role; this.spawn(p);
    }

    // ---- Objective zones
    inZone(p, k) { const z = this.world.zones[k]; return p.alive && Math.hypot(p.x - z.x, p.z - z.z) < z.r && p.y > -1 && p.y < 3.5; }
    holdTime(team) { return Math.max(ZONE.step, ZONE.even + ZONE.step * (this.wizardsLeft(team) - this.wizardsLeft(1 - team))); }
    zoneStep(dt) {
      if (this.over) return;
      for (const p of this.players) if (p.role === 'wizard' && p.alive) { const q = this.inZone(p, 1 - p.team); if (q && !p.within) p.entry = p.hp; p.within = q; }
      const held = (team) => this.players.some((p) => p.team === team && p.role === 'wizard' && this.inZone(p, 1 - team));
      if (this.occ) {
        const o = this.occ;
        if (!held(o.team)) { this.occ = null; this.emit('zoneclear', { team: o.team }); return; }
        o.full = this.holdTime(o.team);
        o.left = Math.min(o.left, o.full) - dt;
        if (o.left <= 0) { o.left = 0; this.win(o.team, 'zone'); }
        return;
      }
      const a = this.rand() < 0.5 ? 0 : 1;          // only one zone can be held at a time
      for (const team of [a, 1 - a]) if (held(team)) {
        const full = this.holdTime(team);
        this.occ = { team, left: full, full }; this.emit('zone', { team }); break;
      }
    }
    win(team, how) {
      // It's decided: drop every charge, lower every shield, stop in place
      for (const p of this.players) { p.hold = p.charge = p.queued = p.windup = p.cast = 0; p.strong = p.shielding = false; p.lock = true; p.slide = 0; p.vx = p.vz = 0; }
      for (const s of this.shots) this.emit('fade', { x: s.x, y: s.y, z: s.z, team: s.team, kind: s.kind });
      this.shots = []; this.souls = [];
      this.over = true; this.winner = team; this.how = how; this.emit('over', { winner: team, how });
    }

    // ---- Mine carts: they never stop, push aside whoever is in the way, and can be ridden
    roll(c, dt) {
      const t = this.world.tracks[c.track], n = t.length, way = c.track ? -1 : 1; c.at = (c.at + way * RULES.cartSpeed * dt * 4 + n) % n;
      const i = Math.floor(c.at), f = c.at - i, a = t[i], b = t[(i + 1) % n], g = t[(i + 3) % n], h = t[(i - 3 + n) % n];
      c.x = a[0] + (b[0] - a[0]) * f; c.z = a[1] + (b[1] - a[1]) * f; c.yaw = Math.atan2(-(g[0] - h[0]) * way, -(g[1] - h[1]) * way);
    }
    // Where a point is in the cart's own frame: along its length, then to its right
    inCart(c, x, z) { const f = forward(c.yaw), dx = x - c.x, dz = z - c.z; return { u: dx * f.x + dz * f.z, v: -dx * f.z + dz * f.x, f }; }
    cartStep(dt) {
      const LONG = 1.15, WIDE = 0.78;
      for (const c of this.carts) {
        c.px = c.x; c.pz = c.z; c.pyaw = c.yaw; if (this.over) continue; const old = { x: c.x, z: c.z }; this.roll(c, dt); const mx = c.x - old.x, mz = c.z - old.z;
        for (const p of this.players) {
          if (!p.alive || p.y > 3 || p.y < -1) continue; const q = this.inCart(c, p.x, p.z), over = Math.abs(q.u) < LONG + 0.15 && Math.abs(q.v) < WIDE + 0.15;
          if (over && p.y >= RULES.cartTop - 0.3 && p.vy <= 0.01) { p.x += mx; p.z += mz; if (p.y <= RULES.cartTop + 0.02) { p.y = RULES.cartTop; p.vy = 0; p.grounded = true; } this.collide(p); continue; }
          if (p.y >= RULES.cartTop - 0.3) continue; const gu = LONG + RADIUS - Math.abs(q.u), gv = WIDE + RADIUS - Math.abs(q.v); if (gu <= 0 || gv <= 0) continue;
          const side = q.v >= 0 ? 1 : -1, rx = -q.f.z, rz = q.f.x;
          if (q.u > 0 && gu < gv + 0.5 && !(p.bumped > this.time)) {        // run into from the front
            const k = RULES.cartShove; p.vx = q.f.x * k * 0.75 + rx * side * k * 0.6; p.vz = q.f.z * k * 0.75 + rz * side * k * 0.6; p.vy = 3.4; p.grounded = false; p.slide = 0.4; p.bumped = this.time + 0.7; this.emit('bump', { id: p.id, x: p.x, y: p.y + 0.8, z: p.z });
          }
          if (gu < gv) { const s = q.u >= 0 ? gu : -gu; p.x += q.f.x * s; p.z += q.f.z * s; } else { p.x += rx * side * gv; p.z += rz * side * gv; }
          this.collide(p); const again = this.inCart(c, p.x, p.z), left = WIDE + RADIUS - Math.abs(again.v);      // squeezed against a wall: slide out to the side
          if (left > 0 && Math.abs(again.u) < LONG + RADIUS) { p.x -= rx * side * left * 0.5; p.z -= rz * side * left * 0.5; p.y = Math.min(RULES.cartTop, p.y + 0.35); this.collide(p); }
        }
      }
    }
    // Does this shot hit a cart here? Returns the side it struck.
    cartFace(x, y, z) {
      if (y > 1.25 || y < 0.1) return null;
      for (const c of this.carts) { const q = this.inCart(c, x, z); if (Math.abs(q.u) > 1.15 || Math.abs(q.v) > 0.78) continue; const s = q.v >= 0 ? 1 : -1; return 1.15 - Math.abs(q.u) < 0.78 - Math.abs(q.v) ? { x: q.f.x * Math.sign(q.u), y: 0, z: q.f.z * Math.sign(q.u) } : { x: -q.f.z * s, y: 0, z: q.f.x * s }; }
      return null;
    }

    step() {
      const dt = TICK;
      this.time += dt;
      // Take turns going first, so neither team always wins a simultaneous exchange
      this.flip = !this.flip;
      for (const p of this.flip ? this.players : this.players.slice().reverse()) {
        p.px = p.x; p.py = p.y; p.pz = p.z;
        if (!p.alive) {
          if (this.over) continue;
          p.respawn = Math.max(0, p.respawn - dt);
          // Nobody returns to a team whose wizard is holding the enemy zone
          if (p.respawn <= 0 && !(this.occ && this.occ.team === p.team)) this.respawn(p);
          continue;
        }
        this.turn(p, dt);
      }
      this.separate();
      if (this.carts.length) this.cartStep(dt);
      if (this.world.movers) this.moverStep(dt);
      this.auras(dt);
      this.fade(dt);
      this.zoneStep(dt);
      this.fly(dt); this.gather();
      if (this.souls.length) this.carrySouls(dt);
    }

    // One player's share of a tick, driven by their command
    turn(p, dt) {
      this.timers(p, dt);
      if (!this.over) this.actions(p, this.cmd[p.id], dt);
      this.move(p, this.cmd[p.id], dt);
    }

    timers(p, dt) {
      p.cd = Math.max(0, p.cd - dt);
      p.protect = Math.max(0, p.protect - dt);
      p.slide = Math.max(0, p.slide - dt);
      if (p.pushCd > 0) { p.pushCd = Math.max(0, p.pushCd - dt); if (!p.pushCd && (p.role === 'hunter' || ((p.role === 'assassin' || p.role === 'warrior') && p.broken) || (p.role === 'assassin' && this.veiled(p)))) this.emit('ready', { id: p.id }); }
      if (p.rightCd > 0) { p.rightCd = Math.max(0, p.rightCd - dt); if (!p.rightCd && p.broken) this.emit('ready', { id: p.id }); }
      if (p.shieldCd > 0) { p.shieldCd = Math.max(0, p.shieldCd - dt); if (!p.shieldCd) this.emit('ready', { id: p.id }); }
      if (p.cloak > 0) {
        if (p.nearWizard) p.cloak = Math.min(RULES.cloakTime, p.cloak + dt * RULES.cloakTime / RULES.cloakFill); else p.cloak -= dt;
        if (p.cloak <= 0) { p.cloak = 0; p.cloakCd = RULES.cloakRecharge; this.emit('uncloak', { id: p.id }); }
      } else if (p.cloakCd > 0) { p.cloakCd = Math.max(0, p.cloakCd - dt * this.cloakPace(p)); if (!p.cloakCd) this.emit('ready', { id: p.id }); }
    }

    // Beside a friendly wizard the cloak recharges twice as fast
    cloakPace(p) { return p.nearWizard ? RULES.cloakNear : 1; }
    // An assassin who can't cloak right now, because he already is or has to wait. His left hand is then free to shove
    veiled(p) { return p.cloak > 0 || p.cloakCd > 0; }
    actions(p, c, dt) {
      p.yaw = c.yaw; p.pitch = Math.max(-1.5, Math.min(1.5, c.pitch));
      const R = ROLES[p.role];
      if (p.swim) {                             // both arms are busy
        if (p.charge > 0 || p.shielding) this.emit('cancel', { id: p.id });
        p.hold = p.charge = p.queued = p.windup = p.cast = 0; p.strong = p.shielding = false; p.lock = true; p.secWas = c.secondary; return;
      }
      if (p.windup > 0) { p.windup -= dt; if (p.windup <= 0) this.strike(p); }

      const press = c.secondary && !p.secWas; p.secWas = c.secondary;

      // Right button
      let busy = false;                       // busy hands can't charge or attack
      if (p.role === 'wizard') {
        const was = p.shielding;
        if (!c.secondary) p.waved = false;
        const swat = p.shielding && c.primary && !p.lock;       // a click from behind the shield
        if (swat && p.charge >= 1 && p.windup <= 0) {      // lets a full charge go as a wave, dropping the shield, which waits for the next press
          p.hold = p.charge = p.queued = 0; p.behind = false; p.lock = c.primary; p.waved = p.strong = true; p.waveAt = this.time; p.cd = R.cd; p.windup = RULES.windup; this.emit('swing', { id: p.id, strong: true });
        }
        p.cast = c.secondary && !p.waved && p.windup <= 0 && p.shieldCd <= 0 ? p.cast + dt : 0;
        p.shielding = p.cast >= RULES.wizardShieldTime; busy = p.cast > 0;
        if (p.shielding && !was) this.emit('raise', { id: p.id });
        if (busy) {                             // the staff charges a wave from the moment he raises his hand, and goes on from whatever a missile had gathered
          p.behind = true; p.queued = 0; p.lock = c.primary; this.wind(p, dt * RULES.shieldCharge); return;
        }
        if (p.behind) { p.behind = false; p.hold = p.charge = 0; p.lock = c.primary; }      // shield down: that charge is gone
      } else if (p.role === 'warrior') {
        const up = c.secondary && !p.broken && p.shieldCd <= 0 && p.windup <= 0;
        if (up && !p.shielding) this.emit('raise', { id: p.id });
        else if (up && c.primary && !p.lock && p.pushCd <= 0) this.push(p, true);                 // a bash with the raised shield; it keeps blocking
        p.shielding = busy = up;
        if (press && p.broken && p.pushCd <= 0 && p.windup <= 0) { if (p.hold > 0) this.emit('cancel', { id: p.id }); p.hold = p.charge = p.queued = 0; p.lock = c.primary; this.push(p); }      // no shield, so he shoves with his free hand
      } else if (p.role === 'assassin') {
        if (press && p.charge > 0) {          // backs out of a stab, keeps the cloak. Unable to cloak and with someone he can see close ahead, he shoves as well
          p.hold = p.charge = 0; p.lock = c.primary;
          if (this.veiled(p) && p.pushCd <= 0 && this.inFront(p, RULES.pushNotice, RULES.pushCos, 3).some((h) => h.e.cloak <= 0)) this.push(p); else this.emit('cancel', { id: p.id });
        } else if (press && this.veiled(p)) {      // nothing to cloak: a shove with the left hand, or with the right one if that has lost its dagger too
          if ((p.broken ? p.rightCd : p.pushCd) <= 0 && p.windup <= 0) { p.hold = p.queued = 0; p.lock = c.primary; this.push(p, false, p.broken); }
        } else if (press) { p.cloak = RULES.cloakTime; this.emit('cloak', { id: p.id }); }
      } else if (press) {                     // hunters stab with an arrow in the hand, or shove if they have none. Easing off a drawn arrow does either only if someone is close ahead.
        const eased = p.hold > 0; p.hold = p.charge = 0; p.lock = c.primary;
        if (p.pushCd <= 0 && (!eased || this.inFront(p, RULES.pushNotice, RULES.pushCos, 3).length)) { if (p.arrows > 0) this.stab(p); else this.push(p); }
        else if (eased) this.emit('cancel', { id: p.id });
      }
      if (busy) { p.hold = p.charge = p.queued = 0; p.lock = c.primary; }

      // Left button: hold to charge, release to attack
      const bow = p.role === 'hunter';
      if (!busy && c.primary && !p.lock) {
        if (bow && (p.cd > 0 || p.windup > 0)) { /* still nocking */ }
        else if (p.role === 'assassin' && p.broken) { const right = !this.veiled(p); p.lock = true; if ((right ? p.rightCd : p.pushCd) <= 0) this.push(p, false, right); }      // no dagger: a shove with the empty right hand, or the left one while right click has the right
        else {
          this.wind(p, dt);
        }
      } else if (!c.primary) {
        p.lock = false;
        if (p.hold > 0) {
          if (bow && p.arrows <= 0) { this.emit('empty', { id: p.id }); p.cd = R.cd; }                 // an empty bow only twangs
          else if (bow) { this.shoot(p, 'arrow', p.charge); p.arrows--; p.refill = 0; p.cd = R.cd; }
          else if (p.role === 'wizard' && p.cd <= 0) { this.shoot(p, 'missile', p.charge); p.cd = R.cd; }
          else { p.queued = 0.3; p.strong = p.charge >= 1; }
        }
        p.hold = p.charge = 0;
      }
      if (p.queued > 0) {
        p.queued -= dt;
        if (p.cd <= 0 && !busy) { p.queued = 0; if (p.role === 'wizard') { this.shoot(p, 'missile', 0); p.cd = R.cd; p.strong = false; } else this.swing(p); }
      }
    }

    // Time spent charging
    wind(p, dt) {
      const tap = p.role === 'hunter' ? 0 : RULES.tap, was = p.charge; p.hold += dt;
      p.charge = Math.max(0, Math.min(1, (p.hold - tap) / (RULES.full[p.role] - tap)));
      if (was === 0 && p.charge > 0) this.emit('charge', { id: p.id });
      if (was < 1 && p.charge >= 1 && !(p.role === 'hunter' && p.arrows <= 0)) this.emit('charged', { id: p.id });
    }

    swing(p) {
      p.cd = ROLES[p.role].cd; p.windup = (!p.strong && ROLES[p.role].windup) || RULES.windup;
      this.emit('swing', { id: p.id, strong: p.strong });
    }

    // A hunter's stab with the arrow in his hand: the assassin's quick stab, with the wait of a shove
    stab(p) { p.jab = true; p.pushCd = RULES.pushRecharge; p.windup = ROLES.assassin.windup; this.emit('swing', { id: p.id, jab: true }); }

    // Enemies in front of a player, nearest first
    inFront(p, range, cos, tall) {
      const f = forward(p.yaw), out = [];
      for (const e of this.players) {
        if (e.team === p.team || !e.alive) continue;
        const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
        if (d > range || Math.abs(e.y - p.y) > (tall || 1.7)) continue;
        if (d > 0.01 && (dx * f.x + dz * f.z) / d < cos) continue;
        if (this.world.segHit(p.x, p.y + 1.2, p.z, e.x, e.y + 1.2, e.z) >= 0) continue;
        out.push({ e, d, dx, dz });
      }
      return out.sort((a, b) => a.d - b.d);
    }

    strike(p) {
      const R = ROLES[p.role], wave = p.strong && p.role === 'wizard' && ((p.waveAt = this.time), true), swipe = wave || (p.strong && p.role === 'warrior'), kill = p.strong && p.role === 'assassin';
      p.strong = false; const jab = p.role === 'hunter', B = jab ? ROLES.assassin : R; if (jab && p.arrows < 1) return;
      let hits = this.inFront(p, swipe ? RULES.swipeRange : B.range, swipe ? RULES.swipeCos : RULES.meleeCos);
      if (!swipe) hits = hits.slice(0, 1);        // only the swipe reaches several
      for (const h of hits) {
        const safe = h.e.protect > 0, move = wave ? 'wave' : swipe ? 'swipe' : kill ? 'kill' : p.role === 'warrior' ? 'sword' : jab ? 'jab' : 'stab', stopped = this.hurt(h.e, wave ? RULES.waveDmg : B.dmg, p, -h.dx, -h.dz, p.role, null, { shatter: kill, kill, full: swipe || kill, move });
        if (jab && !stopped) { p.arrows--; p.refill = 0; this.emit('spend', { id: p.id }); }      // the arrow is lost only if it goes in
        if ((wave || p.role === 'warrior') && h.e.alive && !safe && (swipe || !stopped)) this.knock(h.e, p, h.d, h.dx, h.dz, swipe ? RULES.swipePush : RULES.swordPush, move);      // a shield holds against a quick swing, not a swipe
      }
      if (kill) { p.broken = true; p.care = 0; p.rightCd = RULES.pushRecharge; this.emit(hits.length ? 'snap' : 'drop', { id: p.id }); }        // one killing stab per dagger: it shatters in the hand, or is dropped on a miss
    }

    // Throw someone away from p
    knock(e, p, d, dx, dz, [power, lift, slide], move) {
      const f = forward(p.yaw), k = d > 0.3 ? 1 / d : 0;
      e.vx = (k ? dx * k : f.x) * power; e.vz = (k ? dz * k : f.z) * power; e.vy = Math.max(e.vy, lift); e.grounded = false; e.slide = slide;
      e.struckBy = e.shovedBy = p.id; e.struckAt = e.shovedAt = this.time; e.struckWith = e.shovedWith = move;
      this.emit('pushed', { id: e.id, by: p.id });
    }

    // right: with the assassin's right hand, which has a wait of its own
    push(p, bash, right) {
      p.jab = false; if (right) p.rightCd = RULES.pushRecharge; else p.pushCd = RULES.pushRecharge; if (bash) p.bashAt = this.time;
      this.emit('push', bash ? { id: p.id, bash: true } : right ? { id: p.id, right: true } : { id: p.id });
      for (const { e, d, dx, dz } of this.inFront(p, RULES.pushRange, RULES.pushCos)) {
        if (e.protect > 0) continue;
        if (e.role === 'warrior' && e.shielding) {      // a shove against the front of a raised shield forces it down
          const f = forward(e.yaw); if ((-dx * f.x - dz * f.z) / (d || 1) > RULES.blockCos) { e.shielding = false; e.shieldCd = e.shieldMax = RULES.warriorKnock; this.emit('break', { id: e.id, by: p.id, how: 'shove', x: e.x + f.x * 0.6, y: e.y + 1.2, z: e.z + f.z * 0.6 }); }
        }
        this.knock(e, p, d, dx, dz, [RULES.pushPower, 4, 0.45], bash ? 'bash' : 'shove');
      }
    }

    shoot(p, kind, charge) {
      const cp = Math.cos(p.pitch), f = forward(p.yaw);
      const dir = { x: f.x * cp, y: Math.sin(p.pitch), z: f.z * cp };
      const full = charge >= 1, fl = arrowFlight(charge), sp = kind === 'missile' ? RULES.missileSpeed : fl.speed;
      const s = {
        id: this.nextShot++, kind, owner: p.id, team: p.team, life: 2.6, full, drop: kind === 'arrow' ? fl.drop : 0,
        dmg: kind === 'arrow' ? ROLES.hunter.dmg : full ? RULES.missileDmg : RULES.smallDmg,
        x: p.x, y: p.y + EYE - 0.05, z: p.z,
        vx: dir.x * sp, vy: dir.y * sp, vz: dir.z * sp,
      };
      this.shots.push(s);
      this.emit('shoot', { id: p.id, kind, shot: s.id, full });
    }

    // A spent arrow glances off, tumbles and comes to rest. It can't hurt anyone any more.
    glance(s, n, hard) {
      const d = s.vx * n.x + s.vy * n.y + s.vz * n.z, k = n.y > 0.5 ? 0.55 : 0.46;
      if (d < 0) { s.vx = (s.vx - 1.5 * d * n.x) * k; s.vy = (s.vy - 1.5 * d * n.y) * k; s.vz = (s.vz - 1.5 * d * n.z) * k; }
      if (!s.spent) { s.spent = true; s.life = 4; s.drop = 17; if (n.y < 0.5) s.vy += 2.2; }
      const f = Math.hypot(s.vx, s.vz); if (f > 11) { s.vx *= 11 / f; s.vz *= 11 / f; }
      if (n.y > 0.5 && Math.abs(s.vy) < 1.3) this.settle(s);
      this.emit('bounce', { shot: s.id, hard: !!hard, x: s.x, y: s.y, z: s.z, soft: n.y > 0.5 });
    }
    // Lies there for a while, for any hunter to pick up, then sinks away. In deep water it is gone at once
    settle(s) { s.rest = true; s.life = 1; s.left = (this.world.deep(s.x, s.z) ? 0.5 : RULES.arrowLies) + 1; }
    gather() {
      for (const p of this.players) if (p.alive && p.role === 'hunter' && p.arrows < RULES.arrows) for (const s of this.shots) {
        if (!s.rest || s.sink || s.dead || Math.abs(s.y - p.y) > 1.3 || (s.x - p.x) ** 2 + (s.z - p.z) ** 2 > RULES.arrowReach ** 2) continue;
        s.dead = true; p.arrows++; this.emit('pick', { id: p.id, x: s.x, y: s.y, z: s.z }); if (p.arrows >= RULES.arrows) { p.refill = 0; break; }
      }
      if (this.shots.some((s) => s.dead)) this.shots = this.shots.filter((s) => !s.dead);
    }
    // Missiles from opposite sides that cross in the air
    meet(dt) {
      const M = this.shots.filter((s) => s.kind === 'missile' && !s.dead);
      for (const a of M) for (const b of M) {
        if (a.team !== 0 || b.team !== 1 || a.dead || b.dead) continue;
        const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, vx = b.vx - a.vx, vy = b.vy - a.vy, vz = b.vz - a.vz, vv = vx * vx + vy * vy + vz * vz;
        const t = vv > 0 ? Math.max(0, Math.min(dt, -(x * vx + y * vy + z * vz) / vv)) : 0, reach = (a.full ? 0.42 : 0.27) + (b.full ? 0.42 : 0.27);
        if ((x + vx * t) ** 2 + (y + vy * t) ** 2 + (z + vz * t) ** 2 > reach * reach) continue;
        const ax = a.x + a.vx * t, ay = a.y + a.vy * t, az = a.z + a.vz * t, bx = b.x + b.vx * t, by = b.y + b.vy * t, bz = b.z + b.vz * t;
        if (this.world.segHit(a.x, a.y, a.z, ax, ay, az) >= 0 || this.world.segHit(b.x, b.y, b.z, bx, by, bz) >= 0 || this.world.segHit(ax, ay, az, bx, by, bz) >= 0) continue;
        const at = { x: (ax + bx) / 2, y: (ay + by) / 2, z: (az + bz) / 2 };
        if (a.full === b.full) { a.dead = b.dead = true; if (a.full) this.blast(at, a, b); else this.emit('fizzle', at); }
        else { const big = a.full ? a : b, small = a.full ? b : a; small.dead = true; big.full = false; big.dmg = RULES.smallDmg; this.emit('fizzle', at); }      // the big one loses its charge and flies on
      }
      this.shots = this.shots.filter((s) => !s.dead);
    }
    blast(at, a, b) {
      this.emit('boom', { team: 0, ...at }); this.emit('boom', { team: 1, ...at, second: true });
      const near = [];
      for (const e of this.players) {
        if (!e.alive) continue;
        const y = Math.max(e.y, Math.min(e.y + HEIGHT, at.y)), d = Math.hypot(e.x - at.x, y - at.y, e.z - at.z);
        if (d > RULES.blastRadius || this.world.segHit(at.x, at.y, at.z, e.x, e.y + 1.1, e.z) >= 0) continue;
        near.push({ e, d });
      }
      for (const { e } of near.sort((p, q) => p.d - q.d)) this.hurt(e, RULES.blastDmg, this.players[(e.team ? a : b).owner], at.x - e.x, at.z - e.z, 'blast', null, { move: 'blast' });      // friend or foe
    }

    fly(dt) {
      this.meet(dt);
      for (const s of this.shots) {
        if (s.rest) { s.left -= dt; if (s.left <= 1) s.sink = true; if (s.left <= 0) s.dead = true; continue; }
        const n = 2, h = dt / n, pad = s.kind === 'missile' ? (s.full ? 0.28 : 0.16) : 0.1;
        if (s.wait > 0) { const e = this.players[s.on]; if ((s.wait -= dt) > 0 && e.alive && (e.shielding || this.waving(e))) { if (!this.reflect(s, e)) continue; } else s.wait = 0; }      // held at a shield, see reflect
        s.life -= dt;
        for (let i = 0; i < n && !s.dead && !(s.wait > 0); i++) {
          s.vy -= s.drop * h;
          const nx = s.x + s.vx * h, ny = s.y + s.vy * h, nz = s.z + s.vz * h;
          const wall = this.world.segHit(s.x, s.y, s.z, nx, ny, nz), cart = s.spent || wall >= 0 ? null : this.carts.length ? this.cartFace(nx, ny, nz) : this.world.movers ? this.moverFace(nx, ny, nz) : null;
          if (cart) {
            if (s.kind === 'arrow') { s.x += cart.x * 0.1; s.z += cart.z * 0.1; this.glance(s, cart, false); } else { s.dead = true; this.emit('thud', { kind: s.kind, full: s.full, team: s.team, x: nx, y: ny, z: nz }); if (s.full) this.emit('boom', { team: s.team, x: nx, y: ny, z: nz }); }
            break;
          }
          s.x = nx; s.y = ny; s.z = nz;
          const low = this.world.below(nx, ny, nz);
          if (wall >= 0 || (this.world.ceil && ny > this.world.ceil) || ny < this.world.floorAt(nx, ny, nz) || (low && ny > DEEP.roof && this.world.dug(nx, nz) !== 2)) {
            const ox = nx - s.vx * h, oy = ny - s.vy * h, oz = nz - s.vz * h, u = wall >= 0 ? wall : 1, hx = ox + s.vx * h * u, hy = oy + s.vy * h * u, hz = oz + s.vz * h * u;      // where it struck
            if (s.kind === 'arrow') {
              const e = 0.03 / (Math.hypot(s.vx, s.vy, s.vz) * h || 1), face = (wall >= 0 && this.world.faceAt(ox, oy, oz, hx + s.vx * h * e, hy + s.vy * h * e, hz + s.vz * h * e)) || (s.vy > 0 && !(wall >= 0) ? { x: 0, y: -1, z: 0 } : { x: 0, y: 1, z: 0 });
              s.x = hx + face.x * 0.07; s.z = hz + face.z * 0.07; s.y = face.y > 0.5 && wall < 0 ? this.world.floorAt(ox, oy, oz) + 0.04 : hy + face.y * 0.07;
              if (face.y > 0.5 && !s.spent) { s.spent = s.stuck = true; this.settle(s); this.emit('thud', { kind: s.kind, full: s.full, team: s.team, x: s.x, y: s.y, z: s.z }); }      // stands in the ground
              else this.glance(s, face, false);
              break;
            }
            s.dead = true; this.emit('thud', { kind: s.kind, full: s.full, team: s.team, x: hx, y: hy, z: hz }); if (s.full) this.emit('boom', { team: s.team, x: hx, y: hy, z: hz }); break;
          }
          if (s.spent) continue;
          for (const e of this.players) {
            if (e.team === s.team || !e.alive) continue;
            const reach = RADIUS + pad + (e.shielding ? 0.35 : 0);
            if (ny < e.y - 0.1 || ny > e.y + HEIGHT + 0.15 + pad) continue;
            if ((e.x - nx) ** 2 + (e.z - nz) ** 2 > reach * reach) continue;
            if (this.reflect(s, e)) break;
            if (s.kind === 'missile' && s.full) this.emit('boom', { team: s.team, x: nx, y: ny, z: nz, on: e.id });
            const stopped = this.hurt(e, s.dmg, this.players[s.owner], -s.vx, -s.vz, s.kind, s, { shatter: s.kind === 'missile' && s.full, full: s.full, move: this.moveOf(s), own: s.back && s.first === e.id });
            if (stopped && s.kind === 'arrow') { const ax = s.x - e.x, az = s.z - e.z, q = Math.hypot(ax, az) || 1, out = reach + 0.08; s.x = e.x + ax / q * out; s.z = e.z + az / q * out; this.glance(s, { x: ax / q, y: 0, z: az / q }, true); } else s.dead = true;
            break;
          }
        }
        if (s.life <= 0) s.dead = true;
      }
      this.shots = this.shots.filter((s) => !s.dead);
    }

    // Which attack a shot belongs to, for the kill messages
    moveOf(s) { return s.back ? 'reflect' : s.kind === 'arrow' ? (s.full ? 'longbow' : 'arrow') : s.full ? 'missile' : 'bolt'; }

    // How much longer to wait for a bash that is still on its way from a player's machine. Online play fills this in
    grace() { return 0; }
    // A warrior's raised shield throws an uncharged arrow or missile back, toward wherever he is looking. It is his shot from then on.
    // A charged one goes back only if he bashes just as it hits.
    // A shot turns at most twice: a charged one stays charged the first time and comes back quick the second. A quick one can be turned once.
    // A wizard whose magic wave has just gone out turns any shot from the front, as a bash does.
    waving(e) { return e.role === 'wizard' && this.time - e.waveAt <= RULES.bashReflect; }
    reflect(s, e) {
      const wave = this.waving(e), wiz = e.role === 'wizard'; if (this.over || !(wave || (e.shielding && (e.role === 'warrior' || (wiz && e.charge >= 1)))) || (!s.full && s.turned)) return false;
      const f = forward(e.yaw), d = Math.hypot(s.vx, s.vz) || 1; if ((-s.vx * f.x - s.vz * f.z) / d <= RULES.blockCos) return false;
      if (wiz ? !wave : s.full && this.time - e.bashAt > RULES.bashReflect) { const w = s.wait === undefined ? this.grace(e) : 0; if (w > 0 && (wiz || e.pushCd <= w)) { s.wait = w; s.on = e.id; return true; } return false; }
      e.struckBy = s.owner; e.struckAt = this.time; e.struckWith = this.moveOf(s); const full = s.full && !s.turned;
      const by = s.owner, c = Math.cos(e.pitch), y = Math.max(e.y + 0.7, Math.min(e.y + EYE, s.y)), far = 14;      // from the shield to the point 14 m along his gaze
      const dx = e.x + f.x * c * far - s.x, dy = e.y + EYE + Math.sin(e.pitch) * far - y + (s.kind === 'arrow' ? RULES.reflectDrop * 0.5 * (far / RULES.reflectSpeed) ** 2 : 0), dz = e.z + f.z * c * far - s.z, k = RULES.reflectSpeed / Math.hypot(dx, dy, dz);
      Object.assign(s, { id: this.nextShot++, owner: e.id, team: e.team, y, vx: dx * k, vy: dy * k, vz: dz * k, life: 2.6, drop: s.kind === 'arrow' ? RULES.reflectDrop : 0, back: true, first: s.back ? s.first : by, full, turned: s.full === full, wait: undefined, dmg: s.kind === 'arrow' || full ? s.dmg : RULES.smallDmg });
      this.emit('reflect', { id: e.id, by, kind: s.kind, x: s.x, y: s.y, z: s.z });
      return true;
    }

    // (tx, tz) points from the victim toward where the attack came from.
    // Returns true if a shield stopped it.
    // opt.full marks a fully charged attack; opt.shatter breaks a raised warrior shield for good; opt.kill is the assassin's charged stab
    hurt(e, dmg, by, tx, tz, how, at, opt) {
      if (this.over || !e.alive) return;
      const pos = at ? { x: at.x, y: at.y, z: at.z } : { x: e.x, y: e.y + 1.2, z: e.z };
      const info = Object.assign({ id: e.id, by: by.id, how }, pos);
      e.struckBy = by.id; e.struckAt = this.time; e.struckWith = opt && opt.move;                 // even a blocked blow tells you where it came from
      if (e.protect > 0) { this.emit('block', info); return true; }
      if (e.shielding) {
        const f = forward(e.yaw), d = Math.hypot(tx, tz) || 1;
        if ((tx * f.x + tz * f.z) / d > RULES.blockCos) {
          this.emit('block', info);
          const full = !!(opt && opt.full);
          if (e.role === 'wizard') {
            if (full) { e.shielding = false; e.cast = 0; e.shieldCd = e.shieldMax = RULES.wizardKnock; this.emit('glass', Object.assign(info, { yaw: e.yaw })); }
          } else if (full) {                  // ordinary blows don't move a warrior's shield; charged ones force it down or break it
            e.shielding = false; e.shieldCd = e.shieldMax = RULES.warriorKnock;
            if (opt.shatter) { e.broken = true; e.care = 0; e.shieldCd = 0; this.emit('shatter', Object.assign(info, { yaw: e.yaw })); } else this.emit('break', info);
          }
          return true;
        }
      }
      e.care = 0;                             // being hit restarts the current step of healing
      let left = dmg;
      if (opt && opt.kill) { left = e.hp; e.aura = false; }
      else if (e.aura) { e.aura = false; left--; }
      e.hp -= left;
      info.dmg = dmg;
      this.emit('hit', info);
      e.drain = RULES.drainTime;
      if (e.hp <= 0) this.kill(e, by, how, !!(opt && opt.full), opt && opt.move, !!(opt && opt.own));
    }

    // own: brought down by a shot of his own, thrown back at him
    kill(e, by, how, full, move, own) {
      const wasWizard = e.role === 'wizard', limbo = wasWizard && !!this.occ && this.occ.team === e.team && this.inZone(e, 1 - e.team);
      e.limbo = limbo; e.hp = 0; e.alive = false; e.shielding = false; e.hold = e.charge = e.cast = 0; e.cloak = 0; e.souls = 0; e.falls++; if (!limbo) e.deaths++;
      e.respawn = Math.min(RULES.respawnMax, RULES.respawnFirst + RULES.respawnGrow * (e.falls - 1));
      e.respawnTotal = e.respawn;
      if (by) { by.kills++; if (wasWizard && !limbo) by.wizardKills++; }          // nobody gets the credit for a misstep
      this.emit('kill', { id: e.id, by: (by || e).id, alone: !by, how, move: how === 'fall' && by ? this.pushed(e).move : move, full, own: !!own, wizard: wasWizard && !limbo, limbo, x: e.x, y: e.y, z: e.z });
      if (limbo) return;                      // not lost, so no soul either
      if (wasWizard && this.wizardsLeft(e.team) === 0) {
        this.win(1 - e.team, 'wizards');
      } else if (by) this.freeSoul(e, by);
    }

    // What a nearby wizard would do next for a soldier: mend the shield, then heal, then add the bonus point
    careStep(p) { return p.broken ? (p.role === 'assassin' ? 'dagger' : 'shield') : p.hp < ROLES[p.role].hp ? 'health' : !p.aura ? 'bonus' : null; }
    // A kill by a wizard, or by a teammate near one, frees a soul for the nearest wizard who can use it. Hurt wizards come first, then those without bonus health.
    // The wizard who would get the soul from a kill made here: someone hurt first, then the nearest
    soulFor(by) {
      let to = null, best = 1e9;
      for (const w of this.players) {
        if (!w.alive || w.team !== by.team || w.role !== 'wizard' || Math.abs(w.y - by.y) >= 3) continue;
        const d = (w.x - by.x) ** 2 + (w.z - by.z) ** 2, rank = d + (w.hp < ROLES.wizard.hp ? 0 : w.aura ? 2e4 : 1e4); if (d <= RULES.auraRadius ** 2 && rank < best) { best = rank; to = w; }
      }
      return to;
    }
    freeSoul(e, by) {
      const to = this.soulFor(by); if (to) this.souls.push({ id: this.nextShot++, to: to.id, x: e.x, y: e.y + 0.9, z: e.z, t: 0 });
    }
    carrySouls(dt) {
      this.souls = this.souls.filter((q) => {
        const w = this.players[q.to]; if (!w.alive || w.role !== 'wizard') return false;
        if ((q.t += dt) < RULES.soulTime) return true;
        if (++w.souls < RULES.souls) { this.emit('soul', { id: w.id }); return false; }
        const extra = w.hp >= ROLES.wizard.hp, again = extra && w.aura; w.souls = 0;          // health first, then the bonus point, then a fresh timer for the bonus point
        if (extra) { w.aura = true; w.auraT = RULES.bonusTime; } else w.hp++;
        w.drain = RULES.drainTime;
        this.emit('soulheal', { id: w.id, extra, again });
        return false;
      });
    }
    safeZone(team) { return !this.players.some((w) => w.team !== team && w.role === 'wizard' && this.inZone(w, team)); }
    // Wizards slowly fade: one health every half minute. Bonus health or standing in the enemy wellspring stops it.
    // The clock starts over after that, and whenever the wizard is hurt or gains health.
    fade(dt) {
      if (this.over) return; const due = [];
      for (const p of this.players) if (p.alive && p.role === 'wizard') { if (p.aura || this.inZone(p, 1 - p.team)) p.drain = RULES.drainTime; else if ((p.drain -= dt) <= 0) { p.drain = RULES.drainTime; due.push(p); } }
      if (due.length > 1 && this.rand() < 0.5) due.reverse();          // if both sides would lose their last wizard at once, chance decides
      for (const p of due) { if (this.over) return; p.hp--; this.emit('drain', { id: p.id }); if (p.hp <= 0) this.kill(p, null, 'drain'); }
    }
    auras(dt) {
      for (const p of this.players) {
        // Bonus health fades. Beside a wizard a soldier's timer winds back up instead.
        if (!p.aura) p.auraT = RULES.bonusTime;
        else if (p.role !== 'wizard' && p.nearWizard) p.auraT = Math.min(RULES.bonusTime, p.auraT + dt * RULES.bonusTime / RULES.bonusFill);
        else if ((p.auraT -= dt) <= 0) { p.aura = false; p.auraT = RULES.bonusTime; this.emit('lapse', { id: p.id }); }
        if (!p.alive || p.role === 'wizard') continue;
        let best = RULES.auraRadius ** 2; p.healer = -1;
        for (const w of this.players) {
          if (!w.alive || w.team !== p.team || w.role !== 'wizard' || Math.abs(w.y - p.y) >= 3) continue;
          const d = (w.x - p.x) ** 2 + (w.z - p.z) ** 2; if (d < best) { best = d; p.healer = w.id; }
        }
        p.nearWizard = p.healer >= 0;
        p.supply = !p.nearWizard && this.safeZone(p.team) && this.inZone(p, p.team);
        if (!p.nearWizard && !p.supply) { p.care = 0; p.refill = 0; continue; }
        const pace = p.supply ? RULES.zoneCare : 1, step = p.supply && !p.broken ? null : this.careStep(p);      // a zone returns gear, but only a wizard heals
        if (!step) p.care = 0;
        else if ((p.care += dt * pace) >= (step === 'dagger' ? RULES.daggerTime : RULES.healTime)) {
          p.care = 0;
          if (step === 'shield' || step === 'dagger') { p.broken = false; p.shieldCd = p.rightCd = 0; } else if (step === 'health') p.hp++; else p.aura = true;
          this.emit('heal', { id: p.id, step });
        }
        if (p.role === 'hunter' && p.arrows < RULES.arrows) { p.refill += dt * RULES.arrowRefill * pace; if (p.refill >= 1) { p.refill = 0; p.arrows++; this.emit('arrow', { id: p.id }); } } else p.refill = 0;
      }
    }

    move(p, c, dt) {
      if (this.over) { c = STILL; p.vx = p.vz = 0; }
      const R = ROLES[p.role];
      let fw = Math.max(-1, Math.min(1, c.fwd)), rt = Math.max(-1, Math.min(1, c.right));
      const len = Math.hypot(fw, rt); if (len > 1) { fw /= len; rt /= len; }
      let sp = p.role === 'warrior' && p.broken ? RULES.warriorFree : R.speed;
      if (p.role === 'wizard' ? p.cast > 0 : p.shielding) sp *= p.role === 'wizard' ? RULES.wizardShieldSpeed : RULES.warriorShieldSpeed;
      else if ((p.role === 'wizard' || p.role === 'hunter' ? p.charge > 0 : p.role === 'assassin' && p.charge >= 1)) sp *= RULES.chargeSpeed;
      const W = this.world, was = p.swim; p.swim = W.deep(p.x, p.z) && p.y < -1.1; if (p.swim) { sp = RULES.swimSpeed; if (!was) this.emit('splash', { id: p.id, x: p.x, z: p.z }); }
      const s = Math.sin(p.yaw), k = Math.cos(p.yaw);
      const wx = (-s * fw + k * rt) * sp, wz = (-k * fw - s * rt) * sp;
      const acc = Math.min(1, dt * (p.slide > 0 ? 1.2 : p.swim ? 4 : p.grounded ? 14 : 5));
      p.vx += (wx - p.vx) * acc; p.vz += (wz - p.vz) * acc;
      const rung = p.swim || (W.ladders && p.y < 0 && W.deep(p.x, p.z)) ? this.ladder(p, wx, wz) : null;
      if (rung) { p.vy = RULES.climbSpeed; p.vx = -rung.nx * 1.4; p.vz = -rung.nz * 1.4; p.grounded = false; }
      else if (c.jump && p.grounded && !p.swim) { p.vy = R.jump; p.grounded = false; this.emit('jump', { id: p.id }); }
      if (!rung) p.vy -= GRAVITY * dt * (p.swim ? 0.35 : 1); if (p.swim && p.vy < -3) p.vy = -3;
      p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt;
      this.collide(p);
      if (this.world.ceil && p.y + HEIGHT + 0.15 > this.world.ceil) { p.y = this.world.ceil - HEIGHT - 0.15; p.vy = Math.min(0, p.vy); }
      for (const o of this.world.near(p.x, p.z)) {          // bump your head on a bridge or a roof
        if (o.bot > 1 && p.y < o.bot - 1 && p.y + HEIGHT + 0.05 > o.bot && Math.abs(p.x - o.x) < o.hx + 0.3 && Math.abs(p.z - o.z) < o.hz + 0.3) { p.y = o.bot - HEIGHT - 0.05; p.vy = Math.min(0, p.vy); }
      }
      const low = this.world.below(p.x, p.y, p.z);
      if (low && this.world.dug(p.x, p.z) !== 2 && p.y + HEIGHT + 0.1 > DEEP.roof) { p.y = DEEP.roof - HEIGHT - 0.1; p.vy = Math.min(0, p.vy); }
      let floor = this.world.floorAt(p.x, p.y, p.z);
      for (const o of this.world.near(p.x, p.z)) {
        if (p.y < o.top - 0.35 || o.top <= floor) continue;
        const over = o.shape === 'cyl' ? Math.hypot(p.x - o.x, p.z - o.z) < o.r + 0.3
          : Math.abs(p.x - o.x) < o.hx + 0.3 && Math.abs(p.z - o.z) < o.hz + 0.3;
        if (over) floor = o.top;
      }
      if (p.y <= floor || (p.grounded && p.vy <= 0 && p.y - floor < 0.25)) {
        if (W.deep(p.x, p.z) && floor < -1) p.peak = floor;          // water breaks any fall
        else if (!p.grounded && p.vy < -5) this.emit('land', { id: p.id });
        p.y = floor; p.vy = 0; p.grounded = true;
        if (p.peak - floor >= RULES.fallHurt && !this.over) this.bruise(p);
        p.peak = floor; if (p.alive && (!p.safe || Math.hypot(p.safe.x - p.x, p.safe.z - p.z) > 0.2 || p.safe.y !== p.y)) p.safe = { x: p.x, y: p.y, z: p.z };
      } else { p.grounded = false; p.peak = Math.max(p.peak, p.y); }
      if (this.world.abyss && p.y < RULES.fallDeath && p.alive) { if (this.over) { p.y = RULES.fallDeath; p.vy = 0; } else { p.fell = true; this.kill(p, this.pusher(p), 'fall'); } }
    }
    // The ladder this swimmer is at and heading for, if any
    ladder(p, wx, wz) {
      for (const q of this.world.ladders || []) { const dx = p.x - q.x, dz = p.z - q.z, out = dx * q.nx + dz * q.nz; if (out > -0.3 && out < 1.1 && Math.abs(dx * q.nz - dz * q.nx) < 0.8 && wx * q.nx + wz * q.nz < -0.4) return q; }
      return null;
    }
    // Things that move by the clock alone: a ferry to ride and a load on a crane. Everyone can work out where they are from the time.
    moverStep(dt) {
      if (this.over) return; const now = this.world.movers(this.time), old = this.world.movers(this.time - dt);
      now.forEach((m, i) => {
        const mx = m.x - old[i].x, mz = m.z - old[i].z;
        for (const p of this.players) {
          if (!p.alive || p.y > m.top + 0.1 || p.y + HEIGHT < m.bot) continue;
          const u = p.x - old[i].x, v = p.z - old[i].z;
          if (Math.abs(u) < m.hx + 0.2 && Math.abs(v) < m.hz + 0.2 && p.y >= m.top - 0.35) {         // aboard
            if (p.vy > 0.01) continue; if (!p.grounded && p.vy < -5) this.emit('land', { id: p.id }); p.x += mx; p.z += mz; p.y = m.top; p.vy = 0; p.grounded = true; p.swim = false; if (p.peak - m.top >= RULES.fallHurt) this.bruise(p); p.peak = m.top; if (p.alive) this.collide(p); continue;
          }
          const du = p.x - m.x, dv = p.z - m.z, gu = m.hx + RADIUS - Math.abs(du), gv = m.hz + RADIUS - Math.abs(dv); if (gu <= 0 || gv <= 0 || p.y >= m.top - 0.35) continue;
          if (m.knock && !(p.bumped > this.time)) {          // the swinging load bowls people over
            const q = Math.hypot(mx, mz) / dt; if (q > 1.2) { const a = Math.hypot(du, dv) || 1, k = RULES.cartShove; p.vx = mx / dt / q * k * 0.8 + du / a * k * 0.45; p.vz = mz / dt / q * k * 0.8 + dv / a * k * 0.45; p.vy = 3.6; p.grounded = false; p.slide = 0.4; p.bumped = this.time + 0.7; this.emit('bump', { id: p.id, x: p.x, y: p.y + 0.8, z: p.z }); }
          }
          if (gu < gv) p.x += (du >= 0 ? 1 : -1) * gu; else p.z += (dv >= 0 ? 1 : -1) * gv; this.collide(p);
          const left = m.hx + RADIUS - Math.abs(p.x - m.x); if (left > 0.01 && Math.abs(p.z - m.z) < m.hz + RADIUS - 0.01) { p.x += (p.x >= m.x ? 1 : -1) * Math.min(left, 0.2); this.collide(p); }          // squeezed against the quay: slip out to the side
        }
      });
    }
    moverFace(x, y, z) {
      for (const m of this.world.movers(this.time)) { const u = x - m.x, v = z - m.z; if (y > m.top || y < m.bot || Math.abs(u) > m.hx || Math.abs(v) > m.hz) continue; return m.hx - Math.abs(u) < m.hz - Math.abs(v) ? { x: Math.sign(u), y: 0, z: 0 } : { x: 0, y: 0, z: Math.sign(v) }; }
      return null;
    }
    // Who sent this player over the edge, if anyone did just now
// Who to credit for a fall, and for which attack: whoever last threw them, or failing that whoever last hit them
    pushed(p) {
      for (const [by, at, move] of [[p.shovedBy, p.shovedAt, p.shovedWith], [p.struckBy, p.struckAt, p.struckWith]]) if (by >= 0 && at >= 0 && this.time - at < RULES.fallCredit && this.players[by].team !== p.team) return { by: this.players[by], move };
      return { by: null };
    }
    pusher(p) { return this.pushed(p).by; }
    bruise(p) {
      if (p.protect > 0) return; const by = this.pusher(p); p.care = 0;
      if (p.aura) p.aura = false; else p.hp -= RULES.fallDmg; p.drain = RULES.drainTime;
      this.emit('hit', { id: p.id, by: (by || p).id, how: 'fall', dmg: RULES.fallDmg, x: p.x, y: p.y + 0.5, z: p.z });
      if (p.hp <= 0) this.kill(p, by, 'fall');
    }

    collide(p) {
      for (const o of this.world.near(p.x, p.z)) {
        if (p.y >= o.top - 0.35 || p.y + HEIGHT <= o.bot || (o.bot > 1 && p.y < o.bot - 1)) continue;
        if (o.shape === 'cyl') {
          const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + RADIUS;
          if (d < m && d > 1e-6) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; }
        } else {
          const qx = Math.max(o.x - o.hx, Math.min(p.x, o.x + o.hx)), qz = Math.max(o.z - o.hz, Math.min(p.z, o.z + o.hz));
          const dx = p.x - qx, dz = p.z - qz, d = Math.hypot(dx, dz);
          if (d > 1e-6) { if (d < RADIUS) { p.x = qx + dx / d * RADIUS; p.z = qz + dz / d * RADIUS; } }
          else if (o.hx - Math.abs(p.x - o.x) < o.hz - Math.abs(p.z - o.z)) p.x = o.x + Math.sign(p.x - o.x || 1) * (o.hx + RADIUS);
          else p.z = o.z + Math.sign(p.z - o.z || 1) * (o.hz + RADIUS);
        }
      }
      p.x = Math.max(-this.world.w + 0.5, Math.min(this.world.w - 0.5, p.x));
      p.z = Math.max(-this.world.l + 0.5, Math.min(this.world.l - 0.5, p.z));
    }

    separate() {
      const P = this.players;
      for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) {
        const a = P[i], b = P[j];
        if (!a.alive || !b.alive || Math.abs(a.y - b.y) > 1.6) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = RADIUS * 2;
        if (d >= m || d < 1e-6) continue;
        const q = (m - d) / 2 / d;
        a.x -= dx * q; a.z -= dz * q; b.x += dx * q; b.z += dz * q;
        this.collide(a); this.collide(b);
      }
    }

    // Everything a remote client would need to draw this moment.
    snapshot() {
      return JSON.parse(JSON.stringify({ map: this.world.id, time: this.time, over: this.over, winner: this.winner, occ: this.occ, players: this.players, shots: this.shots, souls: this.souls, carts: this.carts }));
    }
  }

  root.Sim = Sim;
  root.G = { FOLK, drawFolk, World, dig, BUILD, TICK, ROLES, RULES, ZONE, DEEP, arrowFlight, SOLDIERS, EYE, HEIGHT, RADIUS, getWorld, forward, rng };
})(typeof window !== 'undefined' ? window : globalThis);
