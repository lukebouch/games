/* What travels between server and browsers. Shared by both, so they can never disagree.
 * Each update lists only the values that changed since the last one; WebSocket messages arrive in order, so nothing is missed. */
(function (root) {
  'use strict';
  // [name, decimals]. No number: sent as it is.
  const PLAYER = [['x', 3], ['y', 3], ['z', 3], ['yaw', 3], ['pitch', 2], ['vx', 2], ['vy', 2], ['vz', 2], ['grounded'], ['alive'], ['role'], ['hp'], ['charge', 2], ['hold', 1], ['cast', 1], ['shielding'],
    ['shieldCd', 1], ['shieldMax', 1], ['broken'], ['cloak', 1], ['aura'], ['arrows'], ['refill', 1], ['care', 1], ['healer'], ['supply'], ['nearWizard'], ['protect', 1], ['cd', 1], ['kills'], ['wizardKills'], ['deaths'], ['respawn', 1], ['souls'], ['fell'], ['limbo'], ['jab'], ['nextRole'], ['name'], ['human'], ['drain', 0], ['swim']];
  const SHOT = [['kind'], ['owner'], ['team'], ['full'], ['drop', 2], ['x', 3], ['y', 3], ['z', 3], ['vx', 2], ['vy', 2], ['vz', 2], ['spent'], ['rest'], ['stuck'], ['sink'], ['life', 1], ['back']];
  const SOUL = [['to'], ['x', 2], ['y', 2], ['z', 2], ['t', 2]];
  // Never sent to the player they belong to: known already, or only used for drawing
  const PRIVATE = new Set(['px', 'py', 'pz', 'pyaw', 'id', 'team', 'kind', 'name', 'human']);

  const trim = (v, d) => { if (typeof v !== 'number') return v === undefined ? null : v; if (d === undefined) return v; const k = 10 ** d; return Math.round(v * k) / k; };
  // Compares things with ids against what was last sent. Returns { set: [[id, field, value, field, value...]], gone: [ids] }
  class Tracker {
    constructor(fields) { this.fields = fields; this.was = new Map(); }
    diff(list) {
      const set = [], gone = [], here = new Set();
      for (const o of list) {
        here.add(o.id); let w = this.was.get(o.id); if (!w) this.was.set(o.id, (w = [])); const row = [o.id];
        this.fields.forEach(([k, d], i) => { const v = trim(o[k], d); if (v !== w[i]) { w[i] = v; row.push(i, v); } });
        if (row.length > 1) set.push(row);
      }
      for (const id of this.was.keys()) if (!here.has(id)) { this.was.delete(id); gone.push(id); }
      return { set, gone };
    }
    // Everything, for someone who has just arrived
    whole() { return [...this.was].map(([id, w]) => [id, ...w.flatMap((v, i) => [i, v])]); }
  }
  const apply = (map, fields, set, gone) => {
    for (const row of set || []) { let o = map.get(row[0]); if (!o) map.set(row[0], (o = { id: row[0] })); for (let i = 1; i < row.length; i += 2) o[fields[row[i]][0]] = row[i + 1]; }
    for (const id of gone || []) map.delete(id);
  };
  // A player's own full state, exact enough to carry on from
  class Self {
    constructor() { this.was = {}; }
    diff(p) {
      const out = {}; let any = false;
      for (const k in p) { if (PRIVATE.has(k)) continue; let v = p[k]; if (typeof v === 'number') v = Math.round(v * 1e5) / 1e5; else if (v === undefined) v = null; const key = v && typeof v === 'object' ? JSON.stringify(v) : v; if (this.was[k] !== key) { this.was[k] = key; out[k] = v; any = true; } }
      return any ? out : null;
    }
  }
  // One tick of input as a whole number, and back. Directions keep fifteen steps each way, enough for a thumbstick.
  const stick = (v) => Math.round(Math.max(-1, Math.min(1, v || 0)) * 15) + 15, lean = (n) => (Math.min(30, n) - 15) / 15;
  const pack = (c) => stick(c.fwd) | (stick(c.right) << 5) | (c.jump ? 1024 : 0) | (c.primary ? 2048 : 0) | (c.secondary ? 4096 : 0);
  const unpack = (b, yaw, pitch) => ({ fwd: lean(b & 31), right: lean((b >> 5) & 31), jump: !!(b & 1024), primary: !!(b & 2048), secondary: !!(b & 4096), yaw, pitch });
  root.Wire = { VERSION: 22, PLAYER, SHOT, SOUL, Tracker, Self, apply, pack, unpack, EVERY: 2 };      // EVERY: send an update each this many ticks
})(typeof window !== 'undefined' ? window : globalThis);
