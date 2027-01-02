/* Bot players. A bot only reads the match state and writes one command per tick,
 * exactly like a human client does. */
(function (root) {
  'use strict';
  const { ROLES, RULES, EYE, DEEP, arrowFlight } = root.G;

  const SKILL = {
    easy:   { err: 0.085, react: 0.65, block: 0.2, wall: 0.4, turn: 4.5 },
    normal: { err: 0.045, react: 0.35, block: 0.45, wall: 0.8, turn: 7 },
    hard:   { err: 0.018, react: 0.16, block: 0.75, wall: 0.97, turn: 11 },
  };

  // ---- Pathfinding: A* over three 1 m grids (ground, tunnels, ramparts) joined at ramp mouths and stairs
  function makeNav(world) {
    const W = world.w * 2, L = world.l * 2, FLAT = W * L, ALL = FLAT * 3, wall = new Uint8Array(ALL), link = new Int32Array(ALL).fill(-1), wet = new Uint8Array(ALL);
    for (let j = 0; j < L; j++) for (let i = 0; i < W; i++) {
      const x = i - world.w + 0.5, z = j - world.l + 0.5, d = world.dug(x, z), n = j * W + i; if (world.deep(x, z)) wet[n] = 1;
      if (d === 2 || (world.abyss && (world.abyss(x, z) || world.abyss(x + 0.7, z) || world.abyss(x - 0.7, z)))) wall[n] = 1;
      if (!d) wall[n + FLAT] = 1;
      const h = world.raised(x, z); if (!h) wall[n + FLAT * 2] = 1;
      for (const c of world.near(x, z)) {
        if (c.top < 0.1 && c.kind !== 'earth' && (world.abyss || (world.water && !wet[n]))) continue;
        const g = c.shape === 'cyl' ? Math.hypot(x - c.x, z - c.z) - c.r
          : Math.hypot(Math.max(0, Math.abs(x - c.x) - c.hx), Math.max(0, Math.abs(z - c.z) - c.hz));
        if (h && g < 0.45 && c.top > h + 0.75 && c.bot < h + 1.5) wall[n + FLAT * 2] = 1;
        if (g < 0.55 && !(c.bot > 1)) wall[c.kind === 'earth' ? n + FLAT : n] = 1;
      }
    }
    for (const q of world.under ? world.under.ramps : []) {
      const mid = q.along === 'x' ? (q.all[2] + q.all[3]) / 2 : (q.all[0] + q.all[1]) / 2;
      const cell = (o) => { const u = q.start + q.s * o, x = q.along === 'x' ? u : mid, z = q.along === 'x' ? mid : u; return Math.floor(z + world.l) * W + Math.floor(x + world.w); };
      const top = cell(-0.5), foot = cell(0.5) + FLAT; link[top] = foot; link[foot] = top; wall[top] = wall[foot] = 0;
    }
    for (const q of world.stairs || []) {
      const cell = (o) => (q.along === 'z' ? Math.floor(q.z + q.dir * o + world.l) * W + Math.floor(q.x + world.w) : Math.floor(q.z + world.l) * W + Math.floor(q.x + q.dir * o + world.w)), a = cell(-0.8), b = cell(0.5) + FLAT * 2;
      link[a] = b; link[b] = a; wall[a] = wall[b] = 0;
    }
    // Ladders lead out of the water, never in
    for (const q of world.ladders || []) { const cell = (o) => Math.floor(q.z + q.nz * o + world.l) * W + Math.floor(q.x + q.nx * o + world.w), a = cell(0.5), b = cell(-0.5); link[a] = b; wall[a] = wall[b] = 0; }
    // For every stretch of water, the nearest dry spot
    const dry = world.water ? new Int32Array(FLAT).fill(-1) : null;
    if (dry) { const q = []; for (let n = 0; n < FLAT; n++) if (!wet[n] && !wall[n]) { dry[n] = n; q.push(n); } for (let k = 0; k < q.length; k++) { const n = q[k], i = n % W, j = (n / W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, m = v * W + u; if (u >= 0 && v >= 0 && u < W && v < L && dry[m] < 0) { dry[m] = dry[n]; q.push(m); } } } }
    const cellOf = (x, z, low) => {
      const o = (low || 0) * FLAT, i = Math.max(0, Math.min(W - 1, Math.floor(x + world.w))), j = Math.max(0, Math.min(L - 1, Math.floor(z + world.l)));
      if (!wall[o + j * W + i]) return o + j * W + i;
      for (let r = 1; r < 9; r++) {
       if (r === 3 && world.abyss && !o && !wall[FLAT * 2 + j * W + i]) return FLAT * 2 + j * W + i;         // deep inside the mountain: they must mean the top of it
       for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
        if (Math.max(Math.abs(a), Math.abs(b)) < r) continue;
        const u = i + a, v = j + (z < 0 ? b : -b);                    // each side looks toward its own home first, so neither gains
        if (u >= 0 && v >= 0 && u < W && v < L && !wall[o + v * W + u]) return o + v * W + u;
       }
      }
      return o + j * W + i;
    };
    // Flat typed arrays and an early-exit octile heuristic: no garbage, few cells visited
    const gs = new Float32Array(ALL), from = new Int32Array(ALL), seen = new Int32Array(ALL), done = new Int32Array(ALL);
    const hf = new Float32Array(ALL * 4), hn = new Int32Array(ALL * 4);
    let stamp = 0, size = 0;
    const push = (f, n) => {
      if (size >= hf.length) return;
      let k = size++;
      while (k) { const q = (k - 1) >> 1; if (hf[q] <= f) break; hf[k] = hf[q]; hn[k] = hn[q]; k = q; }
      hf[k] = f; hn[k] = n;
    };
    const pop = () => {
      const top = hn[0], f = hf[--size], n = hn[size];
      let k = 0;
      for (;;) {
        let m = 2 * k + 1; if (m >= size) break;
        if (m + 1 < size && hf[m + 1] < hf[m]) m++;
        if (f <= hf[m]) break;
        hf[k] = hf[m]; hn[k] = hn[m]; k = m;
      }
      hf[k] = f; hn[k] = n;
      return top;
    };
    // cheap < 1 makes tunnels attractive, so some bots prefer to go under
    function path(ax, az, alow, bx, bz, blow, cheap, high) {
      high = high || 1;
      const s = cellOf(ax, az, alow), e = cellOf(bx, bz, blow), ei = e % W, ej = ((e % FLAT) / W) | 0, hk = Math.min(1, cheap, high) * 1.01;
      stamp++; size = 0; gs[s] = 0; from[s] = -1; seen[s] = stamp; push(0, s);
      const reach = (n, m, g, u, v) => {
        if (wall[m] || done[m] === stamp || (seen[m] === stamp && gs[m] <= g)) return;
        seen[m] = stamp; gs[m] = g; from[m] = n;
        const dx = Math.abs(u - ei), dy = Math.abs(v - ej);
        push(g + (Math.max(dx, dy) + 0.414 * Math.min(dx, dy)) * hk, m);
      };
      let ok = false;
      while (size) {
        const n = pop();
        if (n === e) { ok = true; break; }
        if (done[n] === stamp) continue; done[n] = stamp;
        const lay = (n / FLAT) | 0, o = lay * FLAT, q = n - o, i = q % W, j = (q / W) | 0, k = lay === 1 ? cheap : lay === 2 ? high : 1;
        if (link[n] >= 0) { const m = link[n] % FLAT; reach(n, link[n], gs[n] + 1, m % W, (m / W) | 0); }
        const g0 = gs[n], g1 = g0 + k, g2 = g0 + 1.414 * k;
        for (let b = -1; b <= 1; b++) {
          const v = j + b; if (v < 0 || v >= L) continue; const row = v * W, dy = v > ej ? v - ej : ej - v;
          for (let a = -1; a <= 1; a++) {
            const u = i + a, m = o + row + u; if (u < 0 || u >= W || wall[m] || done[m] === stamp || (!a && !b)) continue;
            const g = a && b ? g2 : g1; if (seen[m] === stamp && gs[m] <= g) continue;
            if (a && b && (wall[o + j * W + u] || wall[o + row + i])) continue;
            if (!lay && wet[n] !== wet[row + u]) continue;                    // the water's edge: only ladders cross it
            if (lay === 2 && Math.abs(world.up[row + u] - world.up[q]) > 0.65) continue;      // up only by the stairs
            seen[m] = stamp; gs[m] = g; from[m] = n; const dx = u > ei ? u - ei : ei - u; push(g + ((dx > dy ? dx : dy) + 0.414 * (dx > dy ? dy : dx)) * hk, m);
          }
        }
        if (lay === 2) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {      // or hop off an open edge
          const u = i + a * 2, v = j + b * 2, m = v * W + u;
          if (u >= 0 && v >= 0 && u < W && v < L && world.up[q] < 6 && !wet[m] && !wet[(j + b) * W + i + a] && !world.up[(j + b) * W + i + a] && !world.up[m] && !(world.abyss && wall[(j + b) * W + i + a] && world.ground(u - world.w + 0.5 - a, v - world.l + 0.5 - b) < -1)) reach(n, m, gs[n] + 3, u, v);
        }
      }
      if (!ok) return [];
      const out = [];
      for (let n = e; n !== -1; n = from[n]) { const q = n % FLAT; out.push([q % W - world.w + 0.5, ((q / W) | 0) - world.l + 0.5, (n / FLAT) | 0]); }
      return out.reverse();
    }
    const walkable = (ax, az, alow, bx, bz, blow) => {
      if ((alow || 0) !== (blow || 0)) return false;
      if (alow === 2) {                      // stay on the walkway the whole way
        const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2); let h = world.raised(ax, az);
        for (let i = 1; i <= n; i++) { const q = world.raised(ax + (bx - ax) * i / n, az + (bz - az) * i / n); if (!q || Math.abs(q - h) > 0.65) return false; h = q; }
        return h < 4 || world.segHit(ax, world.abyss ? h + 0.4 : 4.6, az, bx, world.abyss ? h + 0.4 : 4.6, bz, world.abyss ? 0.42 : 0.5) < 0;
      }
      if (world.abyss) {                     // no shortcuts across thin air
        const D = Math.hypot(bx - ax, bz - az) || 1, n = Math.ceil(D * 2), ox = (bz - az) / D * 0.5, oz = -(bx - ax) / D * 0.5;
        for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (world.abyss(x + ox, z + oz) || world.abyss(x - ox, z - oz)) return false; }
      }
      if (world.water && !alow) {             // stay dry, or stay in the water
        const D = Math.hypot(bx - ax, bz - az) || 1, n = Math.ceil(D * 2), ox = (bz - az) / D * 0.45, oz = -(bx - ax) / D * 0.45, w = world.deep(ax, az);
        for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (world.deep(x, z) !== w || (!w && (world.deep(x + ox, z + oz) || world.deep(x - ox, z - oz)))) return false; }
      }
      const y = alow ? DEEP.floor + 1 : Math.max(world.ground(ax, az), world.ground(bx, bz)) + 0.35;
      return world.segHit(ax, y, az, bx, y, bz, 0.5) < 0;
    };
    const open = (x, z, low) => { let n = cellOf(x, z, low); if (dry && n < FLAT && wet[n] && dry[n] >= 0) n = dry[n]; const q = n % FLAT; return wall[n] || Math.floor(x + world.w) !== q % W || Math.floor(z + world.l) !== ((q / W) | 0) ? { x: q % W - world.w + 0.5, z: ((q / W) | 0) - world.l + 0.5, low: world.abyss ? (n / FLAT) | 0 : low } : { x, z, low: world.abyss ? (n / FLAT) | 0 : low }; };
    path(0.5 - world.w / 2, 1.5 - world.l, 0, world.w / 2, world.l - 1.5, 0, 1);      // a first walk across the map, so that the first real one isn't slow
    return { path, walkable, open };
  }
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  const WARY = { far: 24, archer: 11, bolt: 0.2, melee: 4.2 };        // when a warrior bot walks behind his shield: archers and wizards taking aim, and swords close by
  // What a bot can take in: the same picture a player has on a 16 by 9 screen, and who it notices without looking
  const VIEW = { side: Math.atan(Math.tan(39 * Math.PI / 180) * 16 / 9), up: 39 * Math.PI / 180, range: 44, near: 1, cloak: 9, recall: 3, trail: 6 };
  class Bot {
    // The ways through a map, worked out once
    static learn(world) { return world.nav || (world.nav = makeNav(world)); }
    constructor(sim, id, level) {
      this.sim = sim; this.id = id; this.world = sim.world; this.nav = Bot.learn(sim.world); this.k = SKILL[level] || SKILL.normal;
      this.r = () => sim.rand();
      this.raidAt = 55 + this.r() * 120;       // when a wizard stops holding back and goes for the enemy zone
      this.next = this.r() * 0.2; this.reset();
    }
    reset() {
      const slot = this.id % 6;
      this.target = null; this.seenFor = 0; this.route = []; this.routeAt = -9; this.goal = null;
      this.strafe = this.r() < 0.5 ? 1 : -1; this.strafeT = 0; this.errA = this.errB = 0;
      this.guardT = 0; this.rolled = new Map(); this.stuck = 0; this.tap = 0; this.jump = 0; this.idle = 0; this.heavy = this.r() < 0.5;
      this.flank = (this.r() < 0.5 ? -1 : 1) * (0.55 + this.r() * 0.33) * this.world.w;
      this.flanked = false; this.cheap = this.r() < 0.45 ? 0.55 : 1; this.high = this.world.upstairs && this.r() < 0.5 ? 0.45 : 1; if (this.high < 1) this.cheap = 1;        // some like the tunnels, some the upper floor
      this.lane = [-11, 0, 11][slot % 3] * this.world.w / 36 + (this.r() - 0.5) * 6;
      this.defend = this.r() < 0.34; this.dead = false;
      this.wander = { x: 0, z: 0 };
      this.T = { care: 90, lure: 6, finish: 10, focus: 7, weak: 2, reach: 28, more: 24, guard: 12, near: 18, mid: 35, slack: 14, come: 45, bow: 9, lead: 9, ahead: 5 };      // playing for souls: distances in meters, or weight when choosing a target
      this.trail = this.watch = null; this.peek = false; this.known = new Map(); this.struck = -1; this.glance = this.r() * 6;      // enemies it has noticed: when to give up on them, and where they were last
      this.aimNew();
    }
    // Is this spot inside the bot's screen?
    onScreen(p, x, y, z) {
      const dx = x - p.x, dz = z - p.z, dy = y - (p.y + EYE), d = Math.hypot(dx, dz), c = this.sim.cmd[this.id];
      return Math.abs(wrap(Math.atan2(-dx, -dz) - c.yaw)) < VIEW.side && Math.abs(Math.atan2(dy, d || 0.01) - c.pitch) < VIEW.up;
    }
    // Keep track of enemies: anyone whose name would show on screen however far off, right beside it, or striking it. Returns those it can go for now.
    notice(p, foes) {
      const now = this.sim.time, out = [], hit = p.struckAt > this.struck ? p.struckBy : -1; if (hit >= 0) this.struck = p.struckAt;
      for (const e of foes) {
        const d = Math.hypot(e.x - p.x, e.z - p.z), old = this.known.get(e.id), mark = () => this.known.set(e.id, { until: now + VIEW.recall, x: e.x, y: e.y, z: e.z });
        if (e.id === hit) mark();
        const sees = (h) => this.world.segHit(p.x, p.y + EYE, p.z, e.x, e.y + h, e.z) < 0, near = d < VIEW.near && Math.abs(e.y - p.y) < 2.5;
        const hidden = e.cloak > 0 && d >= VIEW.cloak && e.id !== hit, shown = !hidden && (near || this.named(p, e)), aware = !hidden && this.known.has(e.id) && this.known.get(e.id).until > now;
        const clear = (shown || aware) && this.sight(p, e, sees), spotted = clear && shown;
        if (spotted) mark();
        if (spotted || (clear && aware)) out.push(e);      // still turning toward one it knows about
        else if (old && old.until <= now) this.known.delete(e.id);
      }
      for (const k of this.known.keys()) if (!foes.some((e) => e.id === k)) this.known.delete(k);
      return out;
    }
    // The freshest place it lost someone
    // Whether two players have a clear line between them; both sides share the answer for a moment
    sight(p, e, sees) {
      const all = this.sim.sights || (this.sim.sights = new Map()), k = Math.min(p.id, e.id) * 64 + Math.max(p.id, e.id), old = all.get(k); if (old && old.until > this.sim.time) return old.clear;
      const clear = sees(1.7) || sees(1.3); all.set(k, { clear, until: this.sim.time + 0.12 }); return clear;
    }
    named(p, e) { return this.onScreen(p, e.x, e.y + 1.1, e.z) || this.onScreen(p, e.x, e.y + 2.5, e.z); }
    // Enemy wizards' names show through walls, unless their side has fewer wizards left. Returns the nearest one on screen, or the last one followed for a few seconds.
    marked(p, foes) {
      const sim = this.sim, now = sim.time, l = sim.wizardsLeft(1 - p.team) >= sim.wizardsLeft(p.team) ? foes.filter((e) => e.role === 'wizard') : [], far = (e) => Math.hypot(e.x - p.x, e.z - p.z);
      const on = l.filter((e) => this.named(p, e)).sort((a, b) => far(a) - far(b))[0]; if (on) this.trail = { id: on.id, x: on.x, y: on.y, z: on.z, until: now + VIEW.trail };
      return this.trail && this.trail.until > now && l.some((e) => e.id === this.trail.id) ? this.trail : null;
    }
    lost(p) { let best = null; for (const q of this.known.values()) if (q.until > this.sim.time && (!best || q.until > best.until) && Math.hypot(q.x - p.x, q.z - p.z) > 1.5) best = q; return best; }
    aimNew() { this.errA = (this.r() + this.r() - 1) * 2 * this.k.err; this.errB = (this.r() + this.r() - 1) * this.k.err; }

    // How badly a wizard could use a soul: a little at full health, more with every point lost
    need(w) { return w.aura ? 0.1 : w.hp <= 2 ? 1 : Math.min(0.95, (w.hp >= 6 ? 0.3 : w.hp >= 4 ? 0.5 : 0.8) + (w.souls > 1 ? 0.15 : 0)); }

    // A charged shot about to land: sometimes the answer comes just in time to send it back
    incoming(p) {
      for (const q of this.sim.shots) if (q.full && !q.spent && q.team !== p.team) {
        const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), v = Math.hypot(q.vx, q.vz) || 1; if (d / v > 0.13 || (dx * q.vx + dz * q.vz) / (d * v || 1) < 0.9) continue;
        const key = 'b' + q.id; if (!this.rolled.has(key)) this.rolled.set(key, this.r() < this.k.block * 0.4); if (this.rolled.get(key)) return true;
      }
      return false;
    }
    think() {
      const sim = this.sim, p = sim.players[this.id], P = sim.players;
      const foes = P.filter((e) => e.team !== p.team && e.alive);
      const pals = P.filter((e) => e.team === p.team && e.alive && e.role === 'wizard' && e !== p);
      const home = p.team === 0 ? -1 : 1, W = this.world, low = W.level(p.x, p.y, p.z);
      const mine = W.zones[p.team], theirs = W.zones[1 - p.team], occ = sim.occ;
      const holder = occ && occ.team !== p.team ? foes.find((e) => e.role === 'wizard' && sim.inZone(e, p.team)) : null;
      const at = (e, dx, dz) => ({ x: e.x + (dx || 0), z: e.z + (dz || 0), low: W.level(e.x, e.y, e.z) });
      // Souls: a kill only frees one if whoever makes it is near a wizard. Soldiers pick the wizard who needs them most, weighed against the walk.
      const gap = (e, o) => Math.hypot(e.x - o.x, e.z - o.z), wiz = p.role === 'wizard', T = this.T;
      let ward = null, urge = wiz ? this.need(p) : 0; if (!wiz) { let top = -1e9; for (const w of pals) { const v = this.need(w) * T.care - gap(w, p); if (v > top) { top = v; ward = w; } } if (ward) urge = this.need(ward); }
      const press = new Map(); for (const m of P) if (m.team === p.team && m !== p && m.alive) for (const e of foes) if (gap(e, m) < (m.role === 'hunter' ? 24 : m.role === 'wizard' ? 18 : 6) && (m.x - e.x) * Math.sin(m.yaw) + (m.z - e.z) * Math.cos(m.yaw) > gap(e, m) * 0.95) press.set(e.id, (press.get(e.id) || 0) + 1);      // whom are teammates fighting?
      let best = null, bs = 1e9;
      for (const e of this.notice(p, foes)) {
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        let s = d - (e.role === 'wizard' ? 9 : 0) - (e === this.target ? 4 : 0) - (e.protect > 0 ? -20 : 0);
        if (p.role === 'assassin' && e.role !== 'wizard') s += 8;
        if (e === holder) s -= 25;
        if (press.has(e.id)) s -= T.focus * (0.4 + urge) * Math.min(2, press.get(e.id));      // gang up: a hurt enemy can't be healed while under attack
        if (wiz) s -= urge * (e.hp + (e.aura ? 1 : 0) <= 1 ? T.finish : e.hp + (e.aura ? 1 : 0) === 2 ? T.finish / 2 : 0);      // an easy kill is a soul
        else if (ward) s += urge * Math.min(T.lure, Math.max(0, gap(e, ward) - RULES.auraRadius) * 0.4);                             // fights near the wizard come first
        if (s < bs) { bs = s; best = e; }
      }
      if (best !== this.target) { this.seenFor = 0; this.aimNew(); }
      this.target = best; this.peek = !!best && W.segHit(p.x, p.y + EYE, p.z, best.x, best.y + 1, best.z) >= 0;      // only the head shows
      const mark = best ? null : this.marked(p, foes); this.watch = null;
      if (this.r() < 0.12) this.wander = { x: (this.r() - 0.5) * 7, z: (this.r() - 0.5) * 7 };

      // Where to go
      const seek = this.seek = best ? null : this.lost(p);
      const t = best, d = t ? Math.hypot(t.x - p.x, t.z - p.z) : 0;
      let g;
      if (p.role === 'wizard') {
        // Wizards hold the back line and drift forward, until each decides to go for the enemy zone.
        const k = W.l / 62, front = k * (38 - Math.min(80, sim.time * 0.13 + (this.id % 3) * 4));
        const raid = (occ ? occ.team === p.team : sim.time > this.raidAt) && (p.hp > 2 || gap(p, theirs) < 14 || !P.some((e) => e.team === p.team && e.alive && e.role !== 'wizard'));
        // Souls: close in behind a soldier whose enemy is nearly dead; once fading, behind any fight
        let mate = null, foe = null, ms = T.reach + urge * T.more; for (const m of P) { if (m.team !== p.team || !m.alive || m.role === 'wizard' || m.cloak > 0) continue; let f = null, fd = 13; for (const e of foes) if (e.cloak <= 0 && Math.abs(e.y - m.y) < 3 && gap(e, m) < fd) { fd = gap(e, m); f = e; } const v = gap(m, p) - (f ? 10 : 0) + (Math.abs(m.y - p.y) > 2.5 ? 12 : 0); if (v < ms && f && (f.hp + (f.aura ? 1 : 0) <= T.weak || urge >= 1)) { ms = v; mate = m; foe = f; } }
        g = { x: this.lane + this.wander.x, z: home * Math.max(-44 * k, front) + this.wander.z };
        if (sim.inZone(p, 1 - p.team)) {                    // stay inside, keep moving
          g = { x: theirs.x + this.strafe * 1.8 + this.wander.x * 0.25, z: theirs.z + this.wander.z * 0.4 };
        } else if (t && d < 7) g = this.away(p, t, 7, home);
        else if (holder) g = t && d < 22 ? this.side(p, t, d, 12) : at(holder);
        else if (mate && !raid && !(t && gap(mate, p) < 8.5)) { const u = foe ? mate.x - foe.x : 0, v = foe ? mate.z - foe.z : home, l = Math.hypot(u, v) || 1, q = 7 - urge * 1.5; g = at(mate, u / l * q + this.strafe * 1.2, v / l * q); g.low = W.level(mate.x, mate.y, mate.z); }
        else if (t && d < (raid ? 15 : 30)) g = this.side(p, t, d, raid ? 9 : 16);
        else if (raid) g = { x: theirs.x, z: theirs.z };
        else if (urge >= 1 && this.hunt(p, foes, gap)) g = this.hunt(p, foes, gap);
        else if (t || (mark && gap(mark, p) > 16)) {      // someone too far off for a good shot, or a wizard's name through a wall: move up, but only with a soldier in front
          const e = t || mark; if (P.some((m) => m.team === p.team && m.alive && m.role !== 'wizard' && gap(m, p) < T.lead && gap(m, e) < gap(p, e) - T.ahead)) g = at(e); else this.watch = e;
        }
      } else if (seek && p.role !== 'wizard' && !(p.role === 'assassin' && p.broken) && !(p.role === 'hunter' && p.arrows < 1) && !holder && !(ward && urge >= 1 && gap(seek, ward) > T.near + 8)) {
        g = { x: seek.x, z: seek.z, low: W.level(seek.x, seek.y, seek.z) };                       // go and look where it last saw them
      } else {
        const w = pals.length ? pals[this.id % pals.length] : null, far = (e, o) => Math.hypot(e.x - o.x, e.z - o.z);
        const wizards = foes.filter((e) => e.role === 'wizard').sort((a, b) => far(a, p) - far(b, p));
        let prey = holder || wizards.find((e) => far(e, mine) < 26) || (mark && wizards.find((e) => e.id === mark.id)) || wizards[0];      // threats to our own zone first
        const ours = occ && occ.team === p.team;
        // How far from that wizard this soldier will fight: loosely while they are healthy, close by once they are fading. A cloaked assassin hunts alone unless one is dying.
        const alone = p.role === 'assassin' && (p.cloak > 0 || !this.flanked) && urge < 1, tie = ward && !holder && !ours && !alone && gap(ward, p) < T.come, rope = urge >= 1 ? T.near : urge >= 0.8 ? T.mid : 99;
        const game = tie && urge >= 0.8 ? foes.filter((e) => e.cloak <= 0).sort((a, b) => far(a, ward) - far(b, ward))[0] : null;      // any kill will do, so go for the nearest enemy
        if (game && !wizards.some((e) => far(e, mine) < 26)) prey = game;
        // Hurt, shieldless or out of arrows: go back to a wizard
        const doc = pals.slice().sort((a, b) => far(a, p) - far(b, p))[0], needs = p.hp < ROLES[p.role].hp || p.broken || (p.role === 'hunter' && p.arrows < (this.restock ? RULES.arrows : 1));
        this.restock = p.role === 'hunter' && needs && p.arrows < RULES.arrows;
        const unarmed = p.role === 'assassin' && p.broken;
        let lying = null; const bare = p.broken || (p.role === 'hunter' && p.arrows < 1), depot = bare && !holder && sim.safeZone(p.team) && (!doc || far(mine, p) * 1.3 + 8 < far(doc, p)) && (unarmed || far(mine, p) < 40 || !doc) && (!t || d > 10 || unarmed);
        if (depot || (p.supply && needs && !t && (p.broken || p.arrows < RULES.arrows) && !(doc && far(doc, p) < 14))) g = { x: mine.x + this.wander.x * 0.3, z: mine.z + this.wander.z * 0.3 };
        else if (p.role === 'hunter' && p.arrows < RULES.arrows && !holder && (lying = this.arrowNear(p, t ? (p.arrows < 1 ? 16 : p.arrows < 3 && d > 14 ? 7 : 0) : p.arrows < 1 ? 26 : 12)) && !(doc && far(doc, p) < far(lying, p))) g = { x: lying.x, z: lying.z, low: W.level(lying.x, lying.y, lying.z) };
        else if (doc && unarmed) g = far(doc, p) < 4 ? { x: p.x + this.wander.x * 0.3, z: p.z + this.wander.z * 0.3, low } : at(doc);
        else if (doc && !holder && needs && far(doc, p) < 45 && (!t || (p.role === 'hunter' && p.arrows < 1) || d > (far(doc, p) < 12 ? 14 : 30))) g = far(doc, p) < 4 ? { x: p.x + this.wander.x * 0.3, z: p.z + this.wander.z * 0.3, low } : at(doc);
        else if (tie && t && p.role === 'hunter' && d > 10 && far(ward, p) > (urge >= 0.8 ? 7 : T.bow - urge * 6)) g = at(ward, this.wander.x * 0.5, this.wander.z * 0.5);      // shoots from beside the wizard
        else if (t && p.role === 'hunter') g = d < 9 ? this.away(p, t, 9, home) : d > 30 ? at(t) : this.side(p, t, d, 20);
        else if (t && !(this.defend && !holder && w && d > 7 && far(t, w) > 17) && !(ours && far(t, theirs) > 16) && !(tie && d > 6 && far(t, ward) > rope + T.slack)) {
          g = at(t);
          if (t.shielding && d < 7) {                      // walk around a raised shield
            const f = root.G.forward(t.yaw);
            g = at(t, -f.x * 1.5 + f.z * this.strafe, -f.z * 1.5 - f.x * this.strafe);
          }
        } else if (ours) { const a = this.id * 1.05; g = { x: theirs.x + Math.sin(a) * 7, z: theirs.z + Math.cos(a) * 7 }; }   // guard our wizard in there
        else if (tie && far(ward, p) > rope) g = at(ward, this.wander.x * 0.5, this.wander.z * 0.5 - home * 3);                                             // wait for the wizard, or go and guard them
        else if (this.defend && w && !holder) g = at(w, this.wander.x, this.wander.z - home * 4);
        else if (p.role === 'hunter' && W.perches && this.cheap === 1 && !holder && !mark && prey && far(prey, p) > 18) {      // watch from a rampart
          const q = W.perches[(this.id + (this.flank > 0 ? 1 : 0)) % W.perches.length]; g = { x: q[0], z: q[1] * home, low: 2 };
        } else if (prey) {
          g = at(prey, this.wander.x * 0.6, this.wander.z * 0.6);
          if (p.role === 'assassin' && !this.flanked && !holder) {
            const wz = prey.z + home * 6;
            if (Math.abs(p.z - wz) < 7 || Math.hypot(prey.x - p.x, prey.z - p.z) < 14) this.flanked = true;
            else g = { x: this.flank, z: wz };
          }
        } else g = { x: 0, z: 0 };
      }
      if (p.swim && W.ladders) {                // in the water: pick the nearest ladder and stick with it
        const far = (q) => Math.hypot(q.x - p.x, q.z - p.z), q = this.exit = this.exit || W.ladders.reduce((a, b) => (far(b) < far(a) ? b : a)); g = { x: q.x - q.nx * 0.9, z: q.z - q.nz * 0.9 };
      } else this.exit = null;
      g.x = Math.max(2 - this.world.w, Math.min(this.world.w - 2, g.x)); g.z = Math.max(2 - this.world.l, Math.min(this.world.l - 2, g.z));
      g = this.nav.open(g.x, g.z, g.low || 0);
      this.goal = g;
      if (!this.nav.walkable(p.x, p.z, low, g.x, g.z, g.low)) {
        const moved = !this.routeTo || this.routeTo.low !== g.low || Math.hypot(this.routeTo.x - g.x, this.routeTo.z - g.z) > 3;
        if ((sim.time - this.routeAt > 0.9 && moved) || sim.time - this.routeAt > 3.5 || !this.route.length) {
          this.routeTo = g; this.route = this.nav.path(p.x, p.z, low, g.x, g.z, g.low, this.cheap, this.high); this.routeAt = sim.time; }
      } else this.route = [];
    }
    // A fading wizard looks for a kill, but never alone: first to the nearest soldier, then toward the nearest enemy with that soldier in front
    hunt(p, foes, gap) {
      const near = (l) => l.sort((a, b) => gap(a, p) - gap(b, p))[0], at = (e) => ({ x: e.x, z: e.z, low: this.world.level(e.x, e.y, e.z) }), guard = near(this.sim.players.filter((m) => m.team === p.team && m.alive && m.role !== 'wizard')), prey = near(foes.filter((e) => e.cloak <= 0));
      if (!guard || !prey) return null; if (gap(guard, p) > this.T.guard) return at(guard);
      return gap(prey, p) > gap(prey, guard) + 3 ? at(prey) : { x: p.x + this.wander.x * 0.3, z: p.z + this.wander.z * 0.3, low: this.world.level(p.x, p.y, p.z) };
    }
    // The closest arrow on the ground, on his own level and within reach
    arrowNear(p, max) { let best = null, m = max; for (const s of this.sim.shots) { if (!s.rest || s.sink || Math.abs(s.y - p.y) > 2) continue; const q = Math.hypot(s.x - p.x, s.z - p.z); if (q < m) { m = q; best = s; } } return best; }
    away(p, t, r, home) {
      const dx = p.x - t.x, dz = p.z - t.z + home * 3, d = Math.hypot(dx, dz) || 1;
      return { low: this.world.level(p.x, p.y, p.z), x: p.x + dx / d * r, z: p.z + dz / d * r };
    }
    side(p, t, d, want) {
      const dx = (t.x - p.x) / d, dz = (t.z - p.z) / d, a = Math.max(-1, Math.min(1, (d - want) / 8));
      return { low: this.world.level(p.x, p.y, p.z), x: p.x + dx * a * 4 - dz * this.strafe * 4, z: p.z + dz * a * 4 + dx * this.strafe * 4 };
    }

    // Warriors walk in behind their shield: up while someone could hit them on the way, down to strike. Returns the way to face, or null.
    advance(p, t, d) {
      if (p.role !== 'warrior' || p.broken || p.shieldCd > 0) return null;
      const T = WARY, now = this.sim.time, disciplined = (key) => { const k = 'w' + key; if (!this.rolled.has(k)) this.rolled.set(k, this.r() < this.k.wall); return this.rolled.get(k); };
      if (t && d < 3.1 && p.cd <= 0.12) return null;                   // in reach: strike
      if (p.charge > 0.35) return null;                                // committed to a swipe
      let best = null, score = 0;
      for (const e of this.sim.players) {
        if (e.team === p.team || !e.alive) continue; const q = this.known.get(e.id); if (!q || q.until < now || (e.cloak > 0 && e !== t)) continue;
        const dx = p.x - e.x, dz = p.z - e.z, l = Math.hypot(dx, dz) || 1, f = root.G.forward(e.yaw), aims = (dx * f.x + dz * f.z) / l; if (Math.abs(e.y - p.y) > 6) continue;
        let w = 0;
        if (e.role === 'hunter') w = aims > 0.9 && (e.hold > 0 ? l < T.far : l < T.archer) ? 3 - l / 30 : 0;
        else if (e.role === 'wizard') w = l < T.far && aims > 0.93 && e.charge > T.bolt ? 2.6 + e.charge - l / 30 : l < 3.4 ? 1 : 0;
        else if (e.role === 'warrior') w = l < T.melee && aims > 0.5 ? 2 : 0;
        else w = !e.broken && l < T.melee + 1 && aims > 0.5 ? 2 : 0;
        if (w > score && disciplined(e.id + '_' + Math.floor(now * 0.5))) { score = w; best = e; }
      }
      return best ? Math.atan2(p.x - best.x, p.z - best.z) : null;
    }

    // Which way should a shield face right now, if at all?
    danger(p) {
      const wiz = p.role === 'wizard', luck = (key, chance) => { if (!this.rolled.has(key)) this.rolled.set(key, this.r() < chance); return this.rolled.get(key); };
      const face = (e) => Math.atan2(p.x - e.x, p.z - e.z), beat = Math.floor(this.sim.time * 0.7);
      if (!wiz) for (const s of this.sim.shots) {
        if (s.team === p.team) continue;
        const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), v = Math.hypot(s.vx, s.vz); if (!this.onScreen(p, s.x, s.y, s.z)) continue;
        if (d > 15 || (dx * s.vx + dz * s.vz) / (d * v) < 0.985) continue;
        if (luck(s.id, this.k.block)) return Math.atan2(dx, dz);   // yaw that faces the shot
      }
      for (const e of this.sim.players) {
        if (e.team === p.team || !e.alive || Math.abs(e.y - p.y) > 3) continue;
        const d = Math.hypot(e.x - p.x, e.z - p.z); const q = this.known.get(e.id); if (!q || q.until < this.sim.time || (e.cloak > 0 && d >= VIEW.cloak)) continue;
        // A magic shield takes a moment to form, so wizards read the enemy's wind-up instead of the shot
        if (wiz && d < 26 && e.charge > 0.25 && !(e.cast > 0) && ROLES[e.role].range !== 1.8 && (e.role === 'wizard' || e.role === 'hunter')) {
          const f = root.G.forward(e.yaw); if (((p.x - e.x) * f.x + (p.z - e.z) * f.z) / (d || 1) > 0.97 && luck('c' + e.id + '_' + beat, this.k.block * 0.55)) return face(e);
        }
        if (e.role === 'hunter') continue;
        if (d < ROLES[e.role].range + (wiz ? 3.5 : 0.8) && luck('m' + e.id + '_' + (wiz ? beat : Math.floor(this.sim.time * 1.4)), this.k.block * (wiz ? 0.55 : 0.7))) return face(e);
      }
      return null;
    }

    update(dt) {
      const sim = this.sim, p = sim.players[this.id], c = sim.cmd[this.id];
      if (!p.alive) { this.dead = true; return; }
      if (this.dead) this.reset();
      if ((this.next -= dt) <= 0) { this.next = 0.13 + this.r() * 0.07; this.think(); if (this.rolled.size > 60) this.rolled.clear(); }
      if ((this.strafeT -= dt) <= 0) { this.strafeT = 0.8 + this.r() * 1.6; this.strafe *= -1; }
      const t = this.target && this.target.alive ? this.target : null;
      if (t) this.seenFor += dt;

      // Steering
      let wx = 0, wz = 0;
      if (this.goal) {
        let gx = this.goal.x, gz = this.goal.z; const low = this.world.level(p.x, p.y, p.z);
        while (this.route.length > 1 && Math.hypot(this.route[0][0] - p.x, this.route[0][1] - p.z) < 0.9) this.route.shift();
        if (this.route.length) {
          let i = Math.min(this.route.length - 1, 6);
          while (i > 0 && !this.nav.walkable(p.x, p.z, low, ...this.route[i])) i--;
          gx = this.route[i][0]; gz = this.route[i][1];
        }
        const dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz);
        if (d > 0.5) { wx = dx / d; wz = dz / d; }
      }
      if (this.world.ladders && p.y < -0.05 && this.world.deep(p.x, p.z)) for (const q of this.world.ladders) {      // at a ladder: straight up it
        const u = p.x - q.x, v = p.z - q.z, out = u * q.nx + v * q.nz, side = u * q.nz - v * q.nx; if (out < -0.3 || out > 1.1 || Math.abs(side) > 0.75) continue;
        wx = -q.nx - q.nz * side; wz = -q.nz + q.nx * side; const l = Math.hypot(wx, wz); wx /= l; wz /= l; break;
      }
      const d = t ? Math.hypot(t.x - p.x, t.z - p.z) : 99, R = ROLES[p.role];
      if (t && R.range && p.role !== 'wizard' && d < 1.2) { wx = wz = 0; }

      // Aiming
      let yaw = p.yaw, pitch = 0;
      if (t) {
        const ranged = p.role === 'hunter' || p.role === 'wizard';
        const need = Math.max(0.35, Math.min(1, d / 30)), fl = arrowFlight(Math.max(need, p.charge)), v = p.role === 'hunter' ? fl.speed : RULES.missileSpeed, tt = ranged ? d / v : 0;
        const ax = t.x + t.vx * tt - p.x, az = t.z + t.vz * tt - p.z, ad = Math.hypot(ax, az) || 1;
        const ay = t.y + (this.peek ? 1.6 : 1) + (p.role === 'hunter' ? 0.5 * fl.drop * tt * tt : 0) - (p.y + EYE);
        yaw = Math.atan2(-ax, -az) + (ranged ? this.errA : 0);
        pitch = Math.atan2(ay, ad) + (ranged ? this.errB : 0);
      } else if (this.seek && this.seek.until > sim.time && Math.hypot(this.seek.x - p.x, this.seek.z - p.z) > 1) yaw = Math.atan2(-(this.seek.x - p.x), -(this.seek.z - p.z));
      else if (this.watch) { this.glance += dt; yaw = Math.atan2(-(this.watch.x - p.x), -(this.watch.z - p.z)) + 0.7 * Math.sin(this.glance * 0.9); }      // holding the line: keep an eye on that side
      else if (wx || wz) { this.glance += dt; yaw = Math.atan2(-wx, -wz) + 0.5 * Math.sin(this.glance * 1.1) * Math.sin(this.glance * 0.43 + 1); }      // look about while walking
      else { this.glance += dt; yaw = c.yaw + dt * 5 * Math.sin(this.glance * 0.7); }                                                                        // and when standing still

      // Blocking
      const canBlock = (p.role === 'wizard' && p.shieldCd <= 0) || (p.role === 'warrior' && p.shieldCd <= 0 && !p.broken);
      if (canBlock && p.charge < 0.9 && this.guardT <= 0) {
        const a = this.danger(p);
        if (a !== null) { this.guardT = p.role === 'wizard' ? 1.2 + this.r() * 1.1 : 0.45 + this.r() * 0.3; this.guardYaw = a; }
      }
      if (this.guardT <= 0.05 && p.role === 'warrior') { const a = this.advance(p, t, d); if (a !== null) { this.guardT = 0.4; this.guardYaw = a; } }
      else if (p.role === 'warrior' && t && d < 2.9 && p.cd <= 0 && this.guardT <= 0.4) this.guardT = 0;
      this.guardT -= dt;
      const guard = this.guardT > 0 && canBlock;
      if (guard) yaw = this.guardYaw;

      const turn = this.k.turn * dt, dy = wrap(yaw - c.yaw);
      c.yaw += Math.max(-turn, Math.min(turn, dy * Math.min(1, dt * 14)));
      c.pitch += (pitch - c.pitch) * Math.min(1, dt * 10);
      const off = Math.abs(wrap(yaw - c.yaw));

      const s = Math.sin(c.yaw), k = Math.cos(c.yaw);
      for (const t of sim.carts) {              // step off the rails when a cart is coming
        const q = sim.inCart(t, p.x, p.z); if (p.y > 1 || p.y < -1 || q.u < 0 || q.u > 7 || Math.abs(q.v) > 1.7) continue;
        const side = Math.abs(q.v) > 0.25 ? Math.sign(q.v) : this.strafe, far = this.world.segHit(p.x, p.y + 0.6, p.z, p.x - q.f.z * side * 1.6, p.y + 0.6, p.z + q.f.x * side * 1.6) >= 0 ? -side : side; wx = wx * 0.3 - q.f.z * far; wz = wz * 0.3 + q.f.x * far;
      }
      if (this.world.water && !p.swim) {        // keep out of the water, and off steep edges above it
        const drop = (x, z) => this.world.deep(x, z) && this.world.support(x, p.y, z) < -1, bad = (a, b) => (a || b) && (drop(p.x + a * 0.6, p.z + b * 0.6) || drop(p.x + a * 1.1 + p.vx * 0.1, p.z + b * 1.1 + p.vz * 0.1));
        if (bad(wx, wz)) { const ux = Math.sign(wx), uz = Math.sign(wz); if (Math.abs(wx) > 0.2 && !bad(ux, 0)) { wx = ux; wz = 0; } else if (Math.abs(wz) > 0.2 && !bad(0, uz)) { wz = uz; wx = 0; } else wx = wz = 0; if (Math.hypot(p.vx, p.vz) > 1) { if (drop(p.x + p.vx * 0.3, p.z + p.vz * 0.3)) { wx -= p.vx * 0.15; wz -= p.vz * 0.15; } } }
      }
      if (this.world.abyss) {                   // mind the edge: never walk off into the chasm or down a long drop
        const deadly = (x, z) => p.y - this.world.support(x, p.y, z) > RULES.fallHurt - 0.2, bad = (a, b) => (a || b) && (deadly(p.x + a * 0.55, p.z + b * 0.55) || deadly(p.x + a * 1.15 + p.vx * 0.12, p.z + b * 1.15 + p.vz * 0.12));
        if (!p.grounded && p.safe && deadly(p.x, p.z)) { const u = p.safe.x - p.x, v = p.safe.z - p.z, q = Math.hypot(u, v) || 1; wx = u / q; wz = v / q; }      // scramble back
        else if (bad(wx, wz)) { const ux = Math.sign(wx), uz = Math.sign(wz); if (Math.abs(wx) > 0.2 && !bad(ux, 0)) { wx = ux * Math.min(1, Math.abs(wx) + 0.2); wz = 0; } else if (Math.abs(wz) > 0.2 && !bad(0, uz)) { wz = uz * Math.min(1, Math.abs(wz) + 0.2); wx = 0; } else { wx = wz = 0; } if (Math.hypot(p.vx, p.vz) > 1 && deadly(p.x + p.vx * 0.3, p.z + p.vz * 0.3)) { wx -= p.vx * 0.15; wz -= p.vz * 0.15; } this.edge = true; }
        else this.edge = false;
      }
      c.fwd = -s * wx - k * wz; c.right = k * wx - s * wz;

      // Unstick
      const speed = Math.hypot(p.x - p.px, p.z - p.pz) / dt;
      this.stuck = (wx || wz) && speed < 0.8 && !guard ? this.stuck + dt : 0;
      c.jump = false;
      if (this.stuck > 0.6) { c.jump = true; this.stuck = 0; this.strafe *= -1; this.routeAt = -9; }
      if (t && d < 12 && p.role !== 'warrior' && this.r() < 0.0025) c.jump = true;
      if (c.jump && this.world.water && (p.y > 3 || [[1.8, 0], [-1.8, 0], [0, 1.8], [0, -1.8]].some(([a, b]) => this.world.deep(p.x + a, p.z + b)))) c.jump = false;
      if (c.jump && this.world.abyss && (Math.abs(p.z) < (this.world.under ? 7 : 13) || p.y > 3)) c.jump = false;         // no hopping about on ledges and bridges

      // Attacking
      const ready = t && this.seenFor > this.k.react && !guard && t.protect <= 0;
      this.idle = t ? 0 : this.idle + dt;
      c.primary = false; c.secondary = guard;
      if (guard) {                              // behind the shield, a bash throws back anyone winding up or pressing in
        this.tap = 0;
        if (p.role === 'wizard' && p.shielding) {      // the staff has been charging: wave at anyone in reach, or hold on a little for someone coming
          const close = (r) => sim.inFront(p, r, 0.3).some((h) => h.e.protect <= 0 && (this.known.get(h.e.id) || { until: -1 }).until > sim.time);
          if (p.charge >= 1 && !p.lock && this.incoming(p)) { c.primary = true; return; }      // or send a shot back with it
          if (p.charge >= 1 && close(RULES.swipeRange - 0.25)) c.primary = !p.lock; else if (this.guardT < 0.2 && p.charge > 0.35 && close(6)) this.guardT = 0.2;
          return;
        }
        if (p.role !== 'warrior' || !p.shielding || p.lock || p.pushCd > 0) return;
        if (this.incoming(p)) { c.primary = true; return; }
        const e = sim.inFront(p, 2.7, RULES.pushCos).map((h) => h.e).find((e) => e.protect <= 0 && (this.known.get(e.id) || { until: -1 }).until > sim.time && (e.role === 'warrior' || e.role === 'assassin' || e.charge > 0.5));
        c.primary = !!e && this.r() < this.k.block * 0.14; return;
      }
      if (this.tap > 0) { this.tap--; c.primary = this.tap > 0; return; }        // finish a quick click
      const click = () => { if (p.hold > 0) return; this.tap = 4; c.primary = true; };
      const wall = t && t.role === 'warrior' && t.shielding && ((p.x - t.x) * -Math.sin(t.yaw) + (p.z - t.z) * -Math.cos(t.yaw)) / (d || 1) > RULES.blockCos;      // a raised shield throws weak shots back
      if (p.role === 'wizard') {
        if (t && !wall && p.hold <= 0 && (d < 4.5 || (d < 16 && t.hp + (t.aura ? 1 : 0) <= 1))) { if (ready && p.cd <= 0 && off < Math.min(0.4, 0.3 / d)) { click(); this.aimNew(); } }      // no time or no need to charge
        else if (p.hold > 0) {
          // Loose a full missile when lined up, or a small one if that finishes the job or time is short
          const aimed = ready && off < 0.035 && d < VIEW.range, small = !wall && p.charge > 0.12 && ((t && t.hp + (t.aura ? 1 : 0) <= 1) || d < 5);
          c.primary = !(aimed && (p.charge >= 1 || small)) && this.idle < 1.5;
          if (!c.primary) this.aimNew();
        } else c.primary = !!t && p.cd <= 0;
      } else if (p.role === 'hunter') {
        const near = t && (p.arrows > 0 ? d < 1.7 && off < 0.7 && Math.abs(t.y - p.y) < 1.5 : d < 2.9 && off < 0.9);      // a stab reaches less far than a shove
        if (near && p.pushCd <= 0 && ready) { c.secondary = !p.secWas; return; }
        if (p.arrows > 0) {
          const need = wall ? 1 : Math.max(0.35, Math.min(1, d / 30));
          c.primary = p.hold > 0 || !!t;
          if (p.hold > 0 && ready && p.charge >= need && off < 0.03 && d < VIEW.range) { c.primary = false; this.aimNew(); }
        }
      } else {
        const wild = p.role === 'assassin', inReach = ready && d < R.range - 0.1 && off < 0.7 && p.cd <= 0;
        if (wild && p.broken) { if (t && ready && d < 2.9 && off < 0.9) { const v = sim.veiled(p); if ((v ? p.pushCd : p.rightCd) <= 0) click(); else if (v && p.rightCd <= 0) c.secondary = !p.secWas; } return; }
        if (wild && p.charge <= 0 && p.cloak <= 0 && p.cloakCd <= 0 && (this.flanked || (t && d < 30))) { c.secondary = !p.secWas; if (p.hold <= 0) return; }      // cloak first: right click would cancel a stab
        if (wild && sim.veiled(p) && ready && p.hold <= 0 && p.cd > 0.1 && p.pushCd <= 0 && d < 2.9 && off < 0.9 && (t.role === 'warrior' || t.charge > 0.5)) { c.secondary = !p.secWas; return; }      // can't cloak: shove a dangerous one off between stabs
        if (!wild && p.broken && ready && p.hold <= 0 && p.cd > 0.2 && p.pushCd <= 0 && d < 2.9 && off < 0.9 && t.role !== 'wizard') { c.secondary = !p.secWas; return; }      // shieldless: shove while the sword recovers
        // Wind up a killing stab or a wide swipe on the approach, and settle for a quick hit when cornered
        const plan = wild ? (t ? d < 26 && (t.role === 'wizard' || this.heavy) : this.flanked && p.cloak > 0) : t && d < 9 && (this.heavy || t.role === 'warrior');
        if (p.hold > 0) {
          const patient = p.charge > (wild ? 0.6 : 0.5);
          c.primary = !(inReach && (p.charge >= 1 || !patient));
          if (!c.primary) this.heavy = this.r() < 0.5;
        } else if (plan && !inReach) c.primary = true;
        else if (inReach && this.r() < 0.25) click();
      }
    }
  }
  root.Bot = Bot;
  root.BOT_LEVELS = Object.keys(SKILL);
})(typeof window !== 'undefined' ? window : globalThis);
