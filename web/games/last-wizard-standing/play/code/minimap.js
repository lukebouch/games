/* The round map in the corner: walls and floors within 25 m, teammates, and the enemies whose names are on the screen.
 * Wellsprings and wizards farther away sit just outside its edge, in the direction they are.
 * Players on a higher floor are drawn bigger, and those on a lower one smaller.
 * It only draws what the player could already know; it never changes the rules. */
(function (root) {
  'use strict';
  const RANGE = 25, PX = 6, FADE = 0.6, FLAG = 'M5.5 22.5 V1.5 L19.5 6.2 L8 11.6 V22.5 Z', FULL = 18, PAD = 18, INK = '#0d0718';      // PX: how finely a floor is drawn, in dots per metre
  let TEAMS = ['#8ed2f7', '#c79bf5'];           // set for each match
  const TONE = { solid: '#1a1129', floor: '#4a3f66', wall: '#c4b9db', low: '#85789f', stair: '#a98f55', ramp: '#7a6538', water: '#2f6d96', hole: '#08050f', below: '#291f3d' };
  // Which floor someone is on: the tunnels, the ground, or a storey above it
  const storey = (w, x, y, z) => (w.level(x, y, z) === 1 ? -1 : y < 2.2 ? 0 : y < 6.2 ? 4.2 : 8.4);
  function paint(w, floor) {
    const cv = document.createElement('canvas'); cv.width = w.w * 2 * PX; cv.height = w.l * 2 * PX; const c = cv.getContext('2d'); c.fillStyle = TONE.floor; c.fillRect(0, 0, cv.width, cv.height);
    for (let j = 0; j < w.l * 2; j++) for (let i = 0; i < w.w * 2; i++) {
      const x = i - w.w + 0.5, z = j - w.l + 0.5, d = w.dug(x, z); let t = null;
      if (floor < 0) t = d === 0 ? 'solid' : d === 2 ? 'ramp' : null;
      else if (floor) { const h = w.raised(x, z); t = Math.abs(h - floor) < 0.35 ? null : h && Math.abs(h - floor) < 1.7 ? 'stair' : 'below'; }
      else t = d === 2 ? 'ramp' : w.abyss && w.abyss(x, z) ? 'hole' : w.deep(x, z) ? 'water' : null;
      if (t) { c.fillStyle = TONE[t]; c.fillRect(i * PX, j * PX, PX, PX); }
    }
    if (floor >= 0) {
      // Whatever would stop someone walking here: low things first, so that walls lie on top
      const all = []; for (const o of w.list) { if (o.kind === 'earth') continue; const step = o.kind === 'step' || o.kind === 'pstep'; if (step ? !floor && o.top > 0.2 : o.bot < floor + 1.4 && o.top > floor + 0.7) all.push([step ? 'stair' : o.top > floor + 1.7 ? 'wall' : 'low', o]); }
      const order = ['stair', 'low', 'wall']; all.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
      for (const [t, o] of all) { c.fillStyle = TONE[t]; const x = (o.x + w.w) * PX, z = (o.z + w.l) * PX; if (o.shape === 'cyl') { c.beginPath(); c.arc(x, z, o.r * PX, 0, 7); c.fill(); } else c.fillRect(x - o.hx * PX, z - o.hz * PX, o.hx * 2 * PX, o.hz * 2 * PX); }
    }
    return cv;
  }
  class MiniMap {
    constructor(canvas) { this.cv = canvas; this.c = canvas.getContext('2d'); this.world = null; this.floors = new Map(); this.icons = {}; this.size = 0; this.key = ''; this.last = []; this.eyes = null; }
    floor(w, f) { if (this.world !== w) { this.world = w; this.floors.clear(); } let q = this.floors.get(f); if (!q) this.floors.set(f, q = paint(w, f)); return q; }
    // Is this enemy's name on the screen right now?
    static named(view, i) {
      const s = view.plates[i].sp; if (!s.visible) return false; const v = (MiniMap.v = MiniMap.v || new THREE.Vector3()).copy(s.position).project(view.cam); return v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02;
    }
    // Symbols that would cover each other on the rim move apart, as little as possible and around their shared middle
    static spread(l, gap) {
      const n = l.length, T = Math.PI * 2; if (n < 2) return; l.sort((p, q) => p.a - q.a); let cut = 0, most = -1;
      for (let i = 0; i < n; i++) { const g = i ? l[i].a - l[i - 1].a : l[0].a + T - l[n - 1].a; if (g > most) { most = g; cut = i; } }      // start after the widest gap
      const o = l.map((_, i) => l[(cut + i) % n]), g = []; o.forEach((m, i) => { const at = m.a + (cut + i >= n ? T : 0) - i * gap; g.push([at, 1]); while (g.length > 1 && g[g.length - 2][0] > g[g.length - 1][0]) { const [y, b] = g.pop(), [x, a] = g.pop(); g.push([(x * a + y * b) / (a + b), a + b]); } });
      let i = 0; for (const [at, c] of g) for (let j = 0; j < c; j++, i++) { const m = o[i], to = at + i * gap; m.a += (to - m.a - (cut + i >= n ? T : 0)) * m.t; }
    }
    // id: whose eyes we look through; a: how far between two steps of the match
    // dt: time since the last picture. An enemy who drops out of sight fades away where he was last seen
    draw(sim, view, id, yaw, a, dt) {
      const p = id >= 0 ? sim.players[id] : null, on = !!p && p.alive; if (this.cv.hidden === on) this.cv.hidden = !on; if (!on) { this.last = []; return; } if (this.eyes !== id || this.sim !== sim) { this.eyes = id; this.sim = sim; this.last = []; }
      const key = innerWidth + 'x' + innerHeight; if (key !== this.key) { this.key = key; this.css = this.cv.clientWidth; this.size = this.cv.width = this.cv.height = Math.round(this.css * Math.min(2, window.devicePixelRatio || 1)); }
      const c = this.c, S = this.size, u = S / this.css, mid = S / 2, R = mid - PAD * u, k = R / RANGE, w = sim.world, at = (q) => [q.px + (q.x - q.px) * a, q.pz + (q.z - q.pz) * a], [x, z] = at(p), here = storey(w, p.x, p.y, p.z);
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S); c.save(); c.beginPath(); c.arc(mid, mid, R - 1.5 * u, 0, 7); c.clip(); c.fillStyle = TONE.solid; c.fillRect(0, 0, S, S);
      c.translate(mid, mid); c.rotate(yaw); c.scale(k / PX, k / PX); c.drawImage(this.floor(w, here), -(x + w.w) * PX, -(z + w.l) * PX);
      if (root.TEAM) TEAMS = sim.kinds.map((q) => root.TEAM[q].ui);
      if (!here) w.zones.forEach((q, t) => { c.beginPath(); c.arc((q.x - x) * PX, (q.z - z) * PX, q.r * PX, 0, 7); c.globalAlpha = 0.28; c.fillStyle = c.strokeStyle = TEAMS[t]; c.fill(); c.globalAlpha = 1; c.lineWidth = 3; c.stroke(); });
      if (sim.occ && !here) { const q = w.zones[1 - sim.occ.team]; c.beginPath(); c.arc((q.x - x) * PX, (q.z - z) * PX, q.r * PX, 0, 7); c.fillStyle = c.strokeStyle = '#ffffff'; c.globalAlpha = 0.5; c.fill(); c.globalAlpha = 1; c.lineWidth = 6; c.stroke(); }      // being captured
      c.restore();
      c.globalCompositeOperation = 'destination-in'; c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(0, 0, S, S); c.globalCompositeOperation = 'source-over';      // the game shows through the map, but not through the symbols on it
      const s = Math.sin(yaw), q = Math.cos(yaw), rim = R - 9 * u, out = R + 8 * u;
      c.beginPath(); c.arc(mid, mid, R - 1.5 * u, 0, 7); c.lineWidth = 3 * u; c.strokeStyle = '#1d1430'; c.stroke();
      // A symbol at (dx, dz) metres from here. Past the edge it steps outside the map, and slides along it
      const marks = [], put = (path, color, dx, dz, alpha, far, lift) => { const px = (dx * q - dz * s) * k, py = (dx * s + dz * q) * k, d = Math.hypot(px, py); marks.push({ path, color, alpha, d, lift: lift || 1, a: Math.atan2(py, px), t: far ? Math.min(1, Math.max(0, d - rim) / (R - rim)) : 0 }); };
      const flag = this.flag || (this.flag = new Path2D(FLAG)); w.zones.forEach((z0, t) => put(flag, sim.occ && sim.occ.team !== t ? '#ffffff' : TEAMS[t], z0.x - x, z0.z - z, 1, true));
      for (const o of sim.players) {
        if (o === p) continue; const foe = o.team !== p.team; let [ox, oz] = at(o), up = storey(w, o.x, o.y, o.z), role = o.role, seen = o.alive && !(foe && (o.cloak > 0 || !MiniMap.named(view, o.id))) && (role === 'wizard' || Math.hypot(ox - x, oz - z) <= RANGE - 1.4), show = 1;
        if (foe) { if (seen) this.last[o.id] = { ox, oz, up, role, left: 1 }; else { const q = this.last[o.id]; if (!q || (q.left -= (dt || 0) / FADE) <= 0) { this.last[o.id] = null; continue; } ({ ox, oz, up, role } = q); show = q.left; } } else if (!seen) continue;
        const dx = ox - x, dz = oz - z; if (role !== 'wizard' && Math.hypot(dx, dz) > RANGE - 1) continue;
        const icon = this.icons[role] || (this.icons[role] = new Path2D(ICONS[role]));
        put(icon, TEAMS[o.team], dx, dz, (up === here ? 1 : 0.6) * show, role === 'wizard', up > here ? 1.3 : up < here ? 0.74 : 1);      // fainter on another floor, bigger above and smaller below
      }
      MiniMap.spread(marks.filter((m) => m.t > 0), 16 * u / out);
      for (const m of marks) {
        const d = Math.min(m.d, rim) + (out - rim) * m.t, size = FULL * m.lift * u; c.save(); c.translate(mid + Math.cos(m.a) * d, mid + Math.sin(m.a) * d); c.scale(size / 24, size / 24); c.translate(-12, -12); c.globalAlpha = m.alpha;
        c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = INK; c.stroke(m.path); c.fillStyle = m.color; c.fill(m.path); c.restore();
      }
      c.save(); c.translate(mid, mid); c.scale(u, u); c.beginPath(); c.moveTo(0, -9); c.lineTo(6.5, 7); c.lineTo(0, 3.5); c.lineTo(-6.5, 7); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#fff'; c.fill(); c.restore();
    }
  }
  root.MiniMap = MiniMap;
})(window);
