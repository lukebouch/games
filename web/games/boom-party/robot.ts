// Robots. They press the same buttons as people, through the same rules, and see nothing a person couldn't.
import {
  BOMB_RADIUS,
  BOX,
  DIG,
  FLAME,
  FLOOR,
  LOB_BLAST,
  LOB_CHARGE,
  LOB_FUSE,
  SHOT_ARM,
  SHOT_RADIUS,
  SHOT_SPEED,
  SLOW_DOWN,
  SPEED_UP,
  TANK_RADIUS,
  type Control,
  type Life,
  type Vec,
} from './rules.ts';
import type { BoomMatch } from './match.ts';
import { TICK } from '../../shared/protocol.ts';

/**
 * By the host's setting. Times are in seconds and angles in radians. `notice` is how long a shot has to be on before
 * they take it, and `rest` about how long until the next.
 */
const SKILLS = [
  { react: 0.3, pause: 2.5, slip: 0.35, turn: 4, notice: 0.9, rest: 5, angles: 0, dodge: false, lob: 0.2 },
  { react: 0.15, pause: 1, slip: 0.2, turn: 7, notice: 0.5, rest: 2.5, angles: 12, dodge: true, lob: 0.08 },
  { react: 0.06, pause: 0.3, slip: 0.05, turn: 14, notice: 0.2, rest: 0.6, angles: 32, dodge: true, lob: 0.02 },
];
const MARGIN = 0.12; // the room left either side of a blast
const BRICK = 5; // a brick in the way is worth this many squares of driving
const TRIES = 6; // places considered for a bomb each time
const SIGHT = 45; // ticks ahead a shot is worked out

type Player = BoomMatch['players']['list'][number];
type Bomb = { cell: number; range: number; fuse: number; owner: number; ghost: boolean };
/** When a square will burn, and whose doing it is. */
type Burn = { t: number; for: number; owner: number };
type Burns = Map<number, Burn[]>;
type Route = { cells: Map<number, number>; back: Map<number, number> }; // seconds until each, and the square before it
/** What a robot has to go on when it decides where to drive. */
type Outlook = {
  here: number;
  routes: Route;
  /** The squares it can get to and stay on, and the seconds until each. */
  open: [cell: number, seconds: number][];
  /** Whether it could drop a bomb right now. */
  ready: boolean;
};
type Brain = {
  wait: number;
  path: number[];
  pause: number;
  a: boolean;
  shot: number | null;
  slip: number;
  aim: number;
  seen: number;
  rest: number;
  spot: number;
  lob: number;
  life: Life;
  doing: Doing;
  after: number[];
};
/** What a robot last decided to be about, for the journal. Nothing reads it back. */
type Doing = 'start' | 'flee' | 'cornered' | 'idle' | 'bomb' | 'roam' | 'chase' | 'dig' | 'brick' | 'wait' | 'haunt';

const IDLE: Control = { dx: 0, dy: 0, a: false, f: false, aim: null };
const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const newBrain = (p: Player, react: number): Brain => ({
  wait: Math.random() * react,
  path: [],
  pause: 0.5 + Math.random(),
  a: false,
  shot: null,
  slip: 0,
  aim: p.aim,
  seen: 0,
  rest: 0,
  spot: -1,
  lob: 0,
  life: p.life,
  doing: 'start',
  after: [],
});

export class Crew {
  private m: BoomMatch;
  private skill: (typeof SKILLS)[number];
  private brains = new Map<number, Brain>();
  constructor(m: BoomMatch) {
    this.m = m;
    this.skill = SKILLS[m.settings.skill] ?? SKILLS[1];
  }

  /** What a robot holds this tick. */
  control(p: Player): Control {
    let b = this.brains.get(p.id);
    if (!b) this.brains.set(p.id, (b = newBrain(p, this.skill.react)));
    if (b.life !== p.life) Object.assign(b, { life: p.life, wait: 0, path: [], shot: null, seen: 0, spot: -1 });
    if (p.life === 'ghost') return this.haunt(p, b);
    if (p.life !== 'alive') return IDLE;
    b.pause -= TICK;
    b.rest -= TICK;
    b.wait -= TICK;
    b.a = false;
    if (b.wait <= 0) {
      b.wait = this.skill.react * (0.8 + Math.random() * 0.4);
      this.think(p, b);
    }
    const f = this.point(p, b);
    let way = this.steer(p, b);
    if (b.a) {
      // Tanks move before they drop, and its way out is only good from the square it is on.
      const { grid, map, bombs, settings } = this.m;
      const next = { x: p.x, y: p.y, angle: p.angle, go: p.go };
      const here = grid.cellOf(p.x, p.y);
      way = { dx: 0, dy: 0 };
      grid.moveTank(next, way, p.id, map, bombs, settings.speed);
      if (grid.cellOf(next.x, next.y) !== here) {
        b.a = false;
        b.pause = b.wait = 0;
        b.path = [here];
      }
    }
    return { ...way, a: b.a, f, aim: this.m.settings.turrets ? b.aim : null };
  }

  /**
   * What a robot is about: what it last decided, the square it is heading for, who it means to bomb and whether it has
   * a shot lined up.
   */
  about(p: Player) {
    const b = this.brains.get(p.id);
    if (!b) return;
    const to = b.path.at(-1);
    return {
      doing: b.doing,
      ...(to !== undefined && { to }),
      ...(b.after.length && { after: b.after }),
      ...(b.shot !== null && { aiming: true }),
    };
  }

  private enemies(p: Player) {
    return this.m.players.list.filter(q => q.life === 'alive' && !this.m.allied(q.id, p.id));
  }

  // ---- what will burn ----
  /**
   * When each square burns, for someone who is hurt by what `id` is. `extra` is a bomb they are thinking of dropping.
   */
  private burns(id: number, extra?: Bomb, shots = this.skill.dodge): Burns {
    const { grid, map, settings, bombs, lobs, flames } = this.m;
    const hurts = (owner: number) => settings.friendly > 0 || !this.m.allied(owner, id);
    const out: Burns = new Map();
    const add = (c: number, t: number, length: number, owner: number) => {
      if (!hurts(owner)) return;
      const list = out.get(c);
      const x = { t, for: length, owner };
      if (list) list.push(x);
      else out.set(c, [x]);
    };
    for (const f of flames) {
      for (const c of f.cells) add(c, 0, f.ttl, f.owner);
    }
    const all: Bomb[] = [
      ...bombs,
      ...lobs.map(l => ({ cell: l.cell, range: LOB_BLAST, fuse: l.left + LOB_FUSE, owner: l.owner, ghost: true })),
      ...(extra ? [extra] : []),
    ];
    const left = new Set(all.sort((a, b) => a.fuse - b.fuse));
    let floor = map;
    for (const first of all) {
      if (!left.delete(first)) continue;
      // Everything this one sets off goes with it, and sees the same bricks.
      const chain = [first];
      const broken: number[] = [];
      for (const b of chain) {
        const hit = grid.blast(floor, b.cell, b.range);
        for (const c of hit.cells) add(c, first.fuse, FLAME, b.owner);
        if (!b.ghost) broken.push(...hit.boxes);
        for (const o of left) {
          if (hit.cells.includes(o.cell)) {
            left.delete(o);
            chain.push(o);
          }
        }
      }
      if (broken.length) {
        floor = [...floor];
        for (const c of broken) floor[c] = FLOOR;
      }
    }
    if (shots) {
      for (const s of this.m.shots) {
        if (s.owner === id && !s.armed) continue;
        const at = { ...s };
        for (let k = 1; k <= 36 && at.bounces >= 0; k++) {
          grid.moveShot(at, TICK, map);
          add(grid.cellOf(at.x, at.y), k * TICK, TICK, s.owner);
        }
      }
    }
    return out;
  }
  private solid(id: number, also = -1) {
    const { map, bombs } = this.m;
    const shut = new Set(bombs.filter(b => !b.pass.includes(id)).map(b => b.cell));
    return (c: number) => map[c] !== FLOOR || shut.has(c) || c === also;
  }
  /** Everywhere a tank could drive without being burned on the way. */
  private routes(from: number, burns: Burns, solid: (c: number) => boolean): Route {
    const { grid, settings } = this.m;
    const step = 1 / settings.speed;
    const cells = new Map([[from, 0]]);
    const back = new Map<number, number>();
    for (const c of cells.keys()) {
      const t = cells.get(c)! + step + (c === from ? SPEED_UP / 2 : 0);
      for (const n of grid.neighbors(c)) {
        if (cells.has(n) || solid(n)) continue;
        if (burns.get(n)?.some(x => t + step + MARGIN > x.t && t - step - MARGIN < x.t + x.for)) continue;
        // Neither square may burn while it drives from one to the other.
        if (c !== from && burns.get(c)?.some(x => t + MARGIN > x.t && t - step < x.t + x.for)) continue;
        if (c === from && burns.get(c)?.some(x => x.t > 0 && t > x.t)) continue;
        cells.set(n, t);
        back.set(n, c);
      }
    }
    return { cells, back };
  }
  private follow(r: Route, to: number) {
    const path = [to];
    for (let c = r.back.get(to); c !== undefined; c = r.back.get(c)) path.unshift(c);
    return path;
  }
  /** Where to be so as not to burn, or nothing if it can't be helped. */
  private refuge(r: Route, burns: Burns) {
    let best = -1;
    let bestT = Infinity;
    for (const [c, t] of r.cells) {
      if (burns.get(c)?.some(x => x.t + x.for >= t)) continue;
      if (t < bestT) {
        best = c;
        bestT = t;
      }
    }
    return best;
  }
  /** The way out after dropping a bomb at `cell`, if there is one. */
  private escape(p: Player, cell: number): number[] | null {
    const { settings } = this.m;
    const burns = this.burns(p.id, { cell, range: settings.blast, fuse: settings.fuse, owner: p.id, ghost: false });
    const r = this.routes(cell, burns, this.solid(p.id));
    const to = this.refuge(r, burns);
    return to < 0 ? null : this.follow(r, to);
  }
  /** Squares to the nearest of `from`, with bricks costing `brick` each. */
  private distances(from: number[], brick: number): Map<number, number> {
    const { grid, map } = this.m;
    const dist = new Map<number, number>();
    const ring: number[][] = [[...from]];
    for (const c of from) dist.set(c, 0);
    for (let d = 0; d < ring.length; d++) {
      for (const c of ring[d] ?? []) {
        if (dist.get(c) !== d) continue;
        for (const n of grid.neighbors(c)) {
          // The price is for leaving toward `from`, so a brick's own distance includes breaking it.
          const e = d + (map[n] === FLOOR ? 1 : map[n] === BOX ? brick : Infinity);
          if (e < (dist.get(n) ?? Infinity)) {
            dist.set(n, e);
            (ring[e] ??= []).push(n);
          }
        }
      }
    }
    return dist;
  }

  // ---- deciding ----
  private think(p: Player, b: Brain) {
    const { m } = this;
    const { grid, map, settings } = m;
    const here = grid.cellOf(p.x, p.y);
    const burns = this.burns(p.id);
    const r = this.routes(here, burns, this.solid(p.id));
    const foes = this.enemies(p);
    const safe = (c: number, t: number) => !burns.get(c)?.some(x => x.t + x.for >= t);
    this.look(p, b, foes);
    b.after = [];
    if (!safe(here, 0)) {
      const to = this.refuge(r, burns);
      b.doing = to >= 0 ? 'flee' : 'cornered';
      if (to >= 0) {
        b.path = this.follow(r, to);
        return;
      }
      // Nowhere is safe, so put it off for as long as it can.
      const soon = (c: number) => Math.min(...(burns.get(c) ?? []).map(x => x.t));
      const last = [...r.cells.keys()].reduce((x, c) => (soon(c) > soon(x) ? c : x), here);
      b.path = this.follow(r, last);
      return;
    }
    const goals = foes.map(f => grid.cellOf(f.x, f.y));
    if (!goals.length) {
      b.path = [];
      b.doing = 'idle';
      return;
    }
    const ready =
      settings.bombs > m.bombs.filter(x => x.owner === p.id && !x.ghost).length &&
      b.pause <= 0 &&
      !m.bombs.some(x => x.cell === here);
    if (ready && this.attack(p, b, here, foes)) return;

    // Nothing but squares that stay safe are worth stopping on.
    const open = [...r.cells].filter(([c, t]) => safe(c, t));
    const outlook = { here, routes: r, open, ready };
    const floor = this.distances(goals, Infinity);
    if (floor.has(here) || (!settings.boxes && map[goals[0]] === FLOOR)) this.chase(b, outlook, floor);
    else this.dig(p, b, outlook, this.distances(goals, BRICK));
  }

  private drop(b: Brain, path: number[]) {
    b.a = true;
    b.path = path;
    b.spot = -1;
    b.pause = this.skill.pause * (0.7 + Math.random() * 0.6);
  }

  /** Bombs anyone close enough to be caught, or who would have no way out. */
  private attack(p: Player, b: Brain, here: number, foes: Player[]) {
    const { grid, map, settings } = this.m;
    const hit = grid.flood(here, c => map[c] === FLOOR, settings.blast);
    const near = foes.filter(f => hit.has(grid.cellOf(f.x, f.y)));
    if (!near.length) return false;
    const way = this.escape(p, here);
    if (!way) return false;
    const bomb = { cell: here, range: settings.blast, fuse: settings.fuse, owner: p.id, ghost: false };
    const good = near.some(f => {
      const c = grid.cellOf(f.x, f.y);
      if (hit.get(c)! <= Math.max(1, settings.blast - 1)) return true;
      const burns = this.burns(f.id, bomb, false);
      return this.refuge(this.routes(c, burns, this.solid(f.id, here)), burns) < 0;
    });
    if (good) {
      this.drop(b, way);
      b.doing = 'bomb';
      b.after = near.map(f => f.id);
    }
    return good;
  }

  private chase(b: Brain, { here, routes, open }: Outlook, floor: Map<number, number>) {
    const pick = () => {
      const o = open[Math.floor(Math.random() * open.length)];
      return o ? o[0] : here;
    };
    // Going somewhere for a while keeps it from sitting beside someone it can't bomb.
    if (b.spot === here || !open.some(([c]) => c === b.spot)) b.spot = -1;
    const gap = floor.get(here) ?? Infinity;
    if (b.spot < 0 && (!this.m.settings.bombs ? gap < 7 : gap < 2 && Math.random() < 0.5)) b.spot = pick();
    if (b.spot >= 0) {
      b.path = this.follow(routes, b.spot);
      b.doing = 'roam';
      return;
    }
    let best = here;
    let bestD = floor.get(here) ?? Infinity;
    for (const [c] of open) {
      const d = floor.get(c) ?? Infinity;
      if (d < bestD) {
        best = c;
        bestD = d;
      }
    }
    b.path = this.follow(routes, best);
    b.doing = 'chase';
  }

  /** Bombs through whatever bricks are on the cheapest way there. */
  private dig(p: Player, b: Brain, { here, routes, open, ready }: Outlook, far: Map<number, number>) {
    const { grid, map, settings, bombs } = this.m;
    const step = 1 / settings.speed;
    if (!settings.bombs) {
      b.doing = 'wait';
      return;
    }
    const going = new Set(bombs.filter(x => !x.ghost).flatMap(x => grid.blast(map, x.cell, x.range).boxes));
    const spots: { c: number; cost: number }[] = [];
    const cells = open.some(([c]) => c === here) ? open : [[here, 0] as [number, number], ...open];
    for (const [c, t] of cells) {
      if (bombs.some(x => x.cell === c)) continue;
      const near = Math.min(
        ...grid
          .blast(map, c, Math.min(settings.blast, DIG - 1))
          .boxes.filter(x => !going.has(x))
          .map(x => far.get(x) ?? Infinity),
      );
      if (Number.isFinite(near)) spots.push({ c, cost: near + t / step });
    }
    spots.sort((x, y) => x.cost - y.cost);
    const asked = spots.slice(0, TRIES);
    // Any square it could get out of is better than none at all, so some others are tried at random.
    for (let k = 0; k < 3 && spots.length > TRIES; k++)
      asked.push(spots[TRIES + Math.floor(Math.random() * (spots.length - TRIES))]);
    for (const { c } of asked) {
      const way = this.escape(p, c);
      if (!way) continue;
      if (c !== here) {
        b.path = this.follow(routes, c);
        b.doing = 'dig';
      } else if (ready) {
        this.drop(b, way);
        b.doing = 'brick';
      } else {
        b.path = [here];
        b.doing = 'wait';
      }
      return;
    }
    // Waiting for a bomb to go off.
    b.path = [here];
    b.doing = 'wait';
  }

  // ---- driving ----
  private steer(p: Player, b: Brain): { dx: number; dy: number } {
    const { grid, settings } = this.m;
    const here = grid.cellOf(p.x, p.y);
    const i = b.path.indexOf(here);
    // Shoved off its path by something, such as coming back to life: it holds still until it thinks again.
    const next = i < 0 ? here : (b.path[i + 1] ?? here);
    const at = grid.center(next);
    const mid = grid.center(here);
    const x = at.x - p.x;
    const y = at.y - p.y;
    const roll = (settings.speed * p.go * p.go * SLOW_DOWN) / 2;
    if (next === here) {
      const rest = (v: number, way: number) =>
        Math.abs(v) < (Math.sign(way) === Math.sign(v) ? Math.max(0.12, roll) : 0.12) ? 0 : Math.sign(v);
      const dx = rest(x, Math.cos(p.angle));
      const dy = dx ? 0 : rest(y, Math.sin(p.angle));
      return { dx, dy };
    }
    const across = next % grid.W !== here % grid.W;
    const off = across ? mid.y - p.y : mid.x - p.x;
    // Into its lane first, or it would catch on the corner.
    if (Math.abs(off) > 0.12) return across ? { dx: 0, dy: Math.sign(off) } : { dx: Math.sign(off), dy: 0 };
    return across ? { dx: Math.sign(x), dy: 0 } : { dx: 0, dy: Math.sign(y) };
  }

  // ---- shooting ----
  /** Whether a shot fired this way gets someone else before it can come back. */
  private hits(p: Player, aim: number, foes: Player[]) {
    const { grid, map, bombs, settings } = this.m;
    const s = grid.fire(p, aim, map);
    // Only opponents are targets. A teammate may be in the way, even after a bounce.
    const line = settings.friendly && p.team ? this.m.players.list : foes;
    const cell = grid.cellOf(p.x, p.y);
    let armed = false;
    for (let k = 1; k <= SIGHT; k++) {
      if (s.bounces < 0) return false;
      for (const f of line) {
        if (f === p || f.life !== 'alive') continue;
        const v = settings.speed * f.go * Math.min(k, 20) * TICK; // nobody drives straight for long
        const x = f.x + Math.cos(f.angle) * v;
        const y = f.y + Math.sin(f.angle) * v;
        const ok = map[grid.cellOf(x, y)] === FLOOR;
        if (Math.hypot((ok ? x : f.x) - s.x, (ok ? y : f.y) - s.y) < TANK_RADIUS)
          return !f.shield && (!p.team || f.team !== p.team);
      }
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d > SHOT_ARM) armed = true;
      if (armed && settings.friendly && d < TANK_RADIUS + SHOT_RADIUS * 2) return false;
      const bomb = bombs.find(b => {
        const c = grid.center(b.cell);
        return (
          Math.hypot(c.x - s.x, c.y - s.y) < BOMB_RADIUS + SHOT_RADIUS && (c.x - s.x) * s.vx + (c.y - s.y) * s.vy > 0
        );
      });
      if (bomb) {
        const burned = this.burned(bomb);
        return !burned.has(cell) && foes.some(f => !f.shield && burned.has(grid.cellOf(f.x, f.y)));
      }
      grid.moveShot(s, TICK, map);
    }
    return false;
  }
  /** Everything that goes with a bomb that is shot. */
  private burned(bomb: { cell: number; range: number }) {
    const { grid, map, bombs } = this.m;
    const chain = [bomb];
    const out = new Set<number>();
    for (const b of chain) {
      for (const c of grid.blast(map, b.cell, b.range).cells) out.add(c);
      chain.push(...bombs.filter(o => !chain.includes(o) && out.has(o.cell)));
    }
    return out;
  }
  /** Chooses where to point the gun. */
  private look(p: Player, b: Brain, foes: Player[]) {
    b.shot = null;
    if (!this.m.settings.turrets || p.reload > 0.4 || b.rest > 0 || !foes.length) {
      b.seen = 0;
      return;
    }
    b.slip = (Math.random() * 2 - 1) * this.skill.slip;
    const near = [...foes].sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y));
    const ways: number[] = [];
    for (const f of near.slice(0, 3)) {
      const t = Math.hypot(f.x - p.x, f.y - p.y) / SHOT_SPEED;
      const v = this.m.settings.speed * f.go * t;
      ways.push(
        Math.atan2(f.y - p.y, f.x - p.x),
        Math.atan2(f.y + Math.sin(f.angle) * v - p.y, f.x + Math.cos(f.angle) * v - p.x),
      );
    }
    for (let k = 0; k < this.skill.angles; k++) ways.push(Math.random() * 2 * Math.PI);
    b.shot = ways.find(w => this.hits(p, w, foes)) ?? null;
    b.seen = b.shot === null ? 0 : b.seen + this.skill.react;
  }
  /** Turns the gun, and says whether to fire. */
  private point(p: Player, b: Brain) {
    const want = b.shot === null ? p.angle : b.shot + b.slip;
    const d = turn(b.aim, want);
    const most = this.skill.turn * TICK;
    b.aim = turn(0, b.aim + Math.max(-most, Math.min(most, d)));
    if (b.shot === null || p.reload > 0 || Math.abs(d) > most || b.seen < this.skill.notice) return false;
    const go = this.hits(p, b.shot, this.enemies(p));
    b.shot = null;
    if (go) {
      b.seen = 0;
      b.rest = this.skill.rest * (0.5 + Math.random());
    }
    return go;
  }

  // ---- haunting ----
  /** Rides the rim until it is level with someone, then lobs a bomb at them. */
  private haunt(p: Player, b: Brain): Control {
    const { grid, map } = this.m;
    const dir = grid.inward(p);
    const foes = this.enemies(p);
    const along = (q: Vec) => (dir.x ? q.y - p.y : q.x - p.x);
    const f = foes.sort((x, y) => Math.abs(along(x)) - Math.abs(along(y)))[0];
    b.doing = 'haunt';
    b.after = f ? [f.id] : [];
    if (!f) return IDLE;
    if (p.holding) return { ...IDLE, a: p.holding < b.lob };
    const gap = along(f);
    const d = Math.abs(gap) > 0.3 ? Math.sign(gap) : 0;
    const move = dir.x ? { dx: 0, dy: d } : { dx: d, dy: 0 };
    if (p.cooldown > 0 || d || p.held) return { ...IDLE, ...move };
    const depth = dir.x ? (dir.x > 0 ? f.x : grid.W - f.x) : dir.y > 0 ? f.y : grid.H - f.y;
    const len = dir.x ? grid.W : grid.H;
    const share = (depth - 0.5) / (len - 1) + (Math.random() * 2 - 1) * this.skill.lob;
    b.lob = Math.max(TICK * 2, Math.min(1, share) * LOB_CHARGE);
    return { ...IDLE, a: grid.lobTarget(p, b.lob, map) >= 0 };
  }
}
