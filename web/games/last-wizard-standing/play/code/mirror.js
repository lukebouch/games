/* A player's own copy of an online match.
 * You: moved at once by the same rules the server runs, then checked against its answer; small differences are eased away.
 * Everyone else: shown a moment in the past, gliding between two updates, so a late one goes unseen. */
(function (root) {
  'use strict';
  const { TICK } = root.G, { PLAYER, SHOT, SOUL, apply, pack, unpack, EVERY } = root.Wire, MS = TICK * 1000;
  const GLIDE = ['x', 'y', 'z', 'pitch', 'vx', 'vy', 'vz', 'charge', 'cast', 'refill', 'care'], TURN = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  // What a player does is seen the moment they do it, so the server's word of it is not played again
  const MINE = new Set(['jump', 'land', 'swing', 'shoot', 'charge', 'charged', 'cancel', 'empty', 'raise', 'cloak', 'uncloak', 'push', 'ready', 'splash']);

  // The rules, with everything left out that only the server may decide
  class Guess extends root.Sim {
    constructor(...a) { super(...a); this.hush = false; this.ghosts = []; this.made = 0; this.events.length = 0; }
    emit(t, d) { if (!this.hush) super.emit(t, d); }
    strike(p) { if (p.strong && p.role === 'assassin') { p.broken = true; p.rightCd = root.G.RULES.pushRecharge; } p.strong = false; }      // what a stab does to anyone, and whether it costs an arrow, is for the server to say
    hurt() { return false; } reflect() { return false; } knock() {} kill() {} bruise() {} win() {}
    push(p, bash, right) { p.jab = false; p[right ? 'rightCd' : 'pushCd'] = root.G.RULES.pushRecharge; this.emit('push', bash ? { id: p.id, bash } : right ? { id: p.id, right } : { id: p.id }); }
    shoot(p, kind, charge) { const kept = this.shots; this.shots = []; super.shoot(p, kind, charge); const s = this.shots[0]; this.shots = kept; if (this.hush) return; s.id = 'mine' + ++this.made; s.age = 0; this.ghosts.push(s); }
    flyGhosts() { const kept = this.shots; this.hush = true; this.shots = this.ghosts; this.fly(TICK); this.ghosts = this.shots.filter((s) => !s.spent && (s.link || (s.age += TICK) < 1)); this.shots = kept; this.hush = false; }
  }

  class Mirror {
    constructor(m, send, clock) {
      this.send = send; this.clock = clock || (() => performance.now()); this.sim = new Guess(m.roster.map((r) => ({ ...r })), 1, m.map, m.kinds); this.me = m.me; this.live = m.phase !== 'intro'; this.phase = m.phase;
      this.P = new Map(); this.S = new Map(); this.Q = new Map(); apply(this.P, PLAYER, m.p); apply(this.S, SHOT, m.s); apply(this.Q, SOUL, m.q); this.occ = m.o; this.end = m.end; this.next = m.next; this.vote = null; this.nextAt = this.clock() + (m.wait === null ? Infinity : m.wait || 0) * 1000;
      this.frames = [this.keep(m.tick)]; this.latest = m.tick; this.due = []; this.now = []; this.gone = new Map(); this.links = [];
      this.base = this.clock() - m.tick * MS; this.jitter = 4; this.delay = 5 * MS; this.shown = m.tick; this.pace = 1; this.backlog = 2; this.fresh = true;
      this.mine = {}; this.ahead = m.tick * TICK; this.waiting = []; this.off = { x: 0, y: 0, z: 0 }; this.carts = m.c || []; this.stats = { fixes: 0, worst: 0, sum: 0, n: 0 };
      if (m.own) Object.assign(this.mine, m.own); this.place(this.frames[0], this.frames[0], 0); this.settle(0); if (this.sim.carts.length) this.setCarts(); if (m.end) this.finish(m.end);
    }
    // Who is ready for the next match, and how long the others are given
    poll(m) { this.vote = { of: m.of, ids: m.ids }; this.nextAt = m.left === null ? Infinity : this.clock() + m.left * 1000; }
    keep(tick) { const c = (M) => { const o = new Map(); for (const [k, v] of M) o.set(k, { ...v }); return o; }; return { tick, P: c(this.P), S: c(this.S), Q: c(this.Q), occ: this.occ, end: this.end }; }
    get self() { return this.me >= 0 ? this.sim.players[this.me] : null; }

    // ---- From the server
    go(tick) { this.live = true; this.phase = 'play'; this.base = this.clock() - tick * MS; this.fresh = true; }
    update(m) {
      const at = this.clock(); apply(this.P, PLAYER, m.p); apply(this.S, SHOT, m.s, m.g); apply(this.Q, SOUL, m.q, m.h); if (m.o !== undefined) this.occ = m.o; if (m.c) this.carts = m.c;
      if (m.w) { this.end = m.w; this.next = m.w[2]; this.nextAt = m.w[3] === null ? Infinity : at + m.w[3] * 1000; } for (const id of m.g || []) this.gone.set(id, m.n);
      this.latest = m.n; this.frames.push(this.keep(m.n)); while (this.frames.length > 60) this.frames.shift();
      // When does the server's clock tick, as heard from here? The quickest messages tell it best.
      const heard = at - m.n * MS, late = heard - this.base; if (this.fresh || Math.abs(late) > 1500) { this.base = heard; this.fresh = false; } else this.base += late < 0 ? late * 0.4 : late * 0.01;
      this.jitter += (Math.abs(late) - this.jitter) * 0.06; const want = Math.max(EVERY * 1.6 * MS + 8, Math.min(260, EVERY * MS + 12 + this.jitter * 3)); this.delay += (want - this.delay) * (want > this.delay ? 0.12 : 0.02);
      for (const e of m.e || []) {
        if (e.id === this.me && this.me >= 0) { if (e.t === 'shoot') this.links.push(e.shot); if (MINE.has(e.t)) continue; this.now.push(e); } else if (e.by === this.me && this.me >= 0 && (e.t === 'hit' || e.t === 'block')) this.now.push(e); else this.due.push([m.n, e]);
      }
      for (const g of this.sim.ghosts) if (!g.link && this.links.length) g.link = this.links.shift(); if (!this.sim.ghosts.some((g) => !g.link) && this.links.length > 3) this.links.shift();
      if (this.me >= 0 && m.a !== undefined) { if (m.y) Object.assign(this.mine, m.y); this.backlog += (m.b - this.backlog) * 0.08; this.pace = this.backlog > 3.2 ? 0.985 : this.backlog < 1 ? 1.02 : 1; this.settle(m.a); }
    }
    // Take the server's word for where I was, then replay what I have done since
    settle(ack) {
      const p = this.self; if (!p) return; const was = { x: p.x, y: p.y, z: p.z, alive: p.alive }; while (this.waiting.length && this.waiting[0].seq <= ack) this.waiting.shift();
      Object.assign(p, this.mine); p.px = p.x; p.py = p.y; p.pz = p.z; const S = this.sim; S.hush = true; const over = S.over, time = S.time; S.over = !!this.end; this.ahead = this.latest * TICK; if (S.carts.length) this.setCarts(); for (const c of this.waiting) this.run(c); S.time = time; S.moverTime = this.ahead; S.over = over; S.hush = false;
      const d = Math.hypot(was.x - p.x, was.y - p.y, was.z - p.z); if (was.alive && p.alive && d < 2.5) { this.stats.n++; this.stats.sum += d; if (d > 0.02) this.stats.fixes++; this.stats.worst = Math.max(this.stats.worst, d); }
      if (was.alive && p.alive && d < 2.5) { this.off.x += was.x - p.x; this.off.y += was.y - p.y; this.off.z += was.z - p.z; } else this.off.x = this.off.y = this.off.z = 0;
    }
    setCarts() { this.sim.carts.forEach((c, i) => { if (this.carts[i] === undefined) return; c.at = this.carts[i]; this.sim.roll(c, 0); c.px = c.x; c.pz = c.z; c.pyaw = c.yaw; }); }
    run(c) {
      const S = this.sim, p = this.self; S.cmd[this.me] = c; p.px = p.x; p.py = p.y; p.pz = p.z; const shown = S.time; this.ahead += TICK; S.time = this.ahead; if (p.alive) S.turn(p, TICK);
      if (S.carts.length || S.world.movers) { const all = S.players; S.players = p.alive ? [p] : []; if (S.carts.length) S.cartStep(TICK); if (S.world.movers) S.moverStep(TICK); S.players = all; } S.moverTime = this.ahead; S.time = shown;
    }

    // ---- From me: one tick of input
    tick(c) {
      if (!this.live || this.me < 0) return; root.Mirror.seq = (root.Mirror.seq || 0) + 1; const cmd = unpack(pack(c), Math.round(Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw)) * 1e4) / 1e4, Math.round(Math.max(-1.5, Math.min(1.5, c.pitch)) * 1e4) / 1e4); cmd.seq = root.Mirror.seq;
      this.send(`["c",${cmd.seq},${pack(cmd)},${cmd.yaw},${cmd.pitch},${Math.round(this.shown)}]`); this.waiting.push(cmd); if (this.waiting.length > 150) this.waiting.shift(); this.run(cmd); const shown = this.sim.time; this.sim.time = this.ahead; this.sim.flyGhosts(); this.sim.time = shown;
    }

    // ---- Before each picture: put everyone where they were a moment ago, and hand over what happened since the last one
    frame(dt) {
      const at = this.clock(), F = this.frames, want = (at - this.base - this.delay) / MS; this.shown = this.live ? Math.max(this.shown, Math.min(want, this.latest + 6)) : this.shown;
      while (F.length > 2 && F[1].tick <= this.shown) F.shift(); const a = F[0], b = F[1] || a, k = b.tick > a.tick ? Math.max(0, Math.min(1, (this.shown - a.tick) / (b.tick - a.tick))) : 0; this.place(a, b, k); this.sim.time = this.shown * TICK;
      const fade = Math.exp(-dt * 11); this.off.x *= fade; this.off.y *= fade; this.off.z *= fade;
      const out = this.sim.events.splice(0).concat(this.now.splice(0)); while (this.due.length && this.due[0][0] <= this.shown + 0.01) out.push(this.due.shift()[1]);
      if (a.end && !this.sim.over) this.finish(a.end); return out;
    }
    finish(w) { this.sim.over = true; this.sim.winner = w[0]; this.sim.how = w[1]; }
    place(a, b, k) {
      const S = this.sim;
      for (const p of S.players) {
        const u = a.P.get(p.id), v = b.P.get(p.id) || u; if (!u) continue; if (p.id === this.me) { p.name = u.name; p.human = u.human; continue; }
        Object.assign(p, u); if (u.alive && v.alive && Math.hypot(v.x - u.x, v.y - u.y, v.z - u.z) < 5) { for (const f of GLIDE) p[f] = u[f] + (v[f] - u[f]) * k; if (v.charge < u.charge) p.charge = u.charge; p.yaw = TURN(u.yaw, v.yaw, k); }
        p.px = p.x; p.py = p.y; p.pz = p.z;
      }
      S.occ = a.occ; S.souls = [...a.Q.values()].map((q) => { const n = b.Q.get(q.id); return n ? { ...q, t: q.t + (n.t - q.t) * k, x: q.x + (n.x - q.x) * k, y: q.y + (n.y - q.y) * k, z: q.z + (n.z - q.z) * k } : { ...q }; });
      // Other people's shots glide the same way. My own are flown here; the server's version only shows once it has bounced off something.
      const out = []; for (const s of a.S.values()) { if (s.owner === this.me && this.me >= 0 && !s.spent && !s.back) continue; const n = b.S.get(s.id) || s, o = { ...s, net: true }; o.x = s.x + (n.x - s.x) * k; o.y = s.y + (n.y - s.y) * k; o.z = s.z + (n.z - s.z) * k; out.push(o); }
      for (const g of S.ghosts) if (g.link) { const s = a.S.get(g.link); if (s && !s.full && g.full) g.full = false; if (!s && this.gone.has(g.link) && this.gone.get(g.link) <= this.shown) g.dead = true; } S.ghosts = S.ghosts.filter((g) => !g.dead); if (this.gone.size > 60) this.gone.delete(this.gone.keys().next().value);
      S.shots = out.concat(S.ghosts);
    }
    // While drawing, my own place includes whatever correction is still being eased away
    ease(way) { const p = this.self; if (!p || !p.alive) return; for (const [a, b] of [['x', 'px'], ['y', 'py'], ['z', 'pz']]) { p[a] += this.off[a] * way; p[b] += this.off[a] * way; } }
  }
  Mirror.seq = 0; root.Mirror = Mirror;
})(typeof window !== 'undefined' ? window : globalThis);
