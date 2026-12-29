import { clamp, turn } from '../../kit/math.ts';
import { H, W, type BlockView, type ShellKind } from './rules.ts';
import { cellKey, isSolidToShell, isSolidToTank, type GridMap } from './levels.ts';

export const TANK_R = 0.4;
export const SHELL_R = 0.14;
export const MINE_R = 0.28;
export const MINE_BLAST_R = 2.65;
export const MINE_REACT_R = 2.0;
export const MINE_FUSE = 10.0;
export const MINE_FLASH = 2.2;
export const MINE_REACT_FUSE = 0.55;
export const BARREL_LEN = 0.62;
export const TP_COOLDOWN = 2.6;

/** Player tank default specs (faithful to Tanks Rebirth PlayerTank). */
export const PLAYER_SPEED = 3.5;
export const PLAYER_SHELL_SPEED = 7.6;
export const PLAYER_RICOCHETS = 1;
export const PLAYER_SHELL_LIMIT = 5;
export const PLAYER_MINE_LIMIT = 2;
export const PLAYER_SHELL_CD = 0.14;
export const PLAYER_MINE_CD = 0.22;
export const PLAYER_SHOOT_STUN = 0.08;
export const PLAYER_MINE_STUN = 0.06;

export type TankBody = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  body: number;
  turret: number;
  stun: number;
  tpCd: number;
};

/**
 * Steps a tank's chassis movement in the style of Wii Play Tanks / Tanks Rebirth:
 * Smoothly rotates chassis toward desired direction (reversing if >95 deg away),
 * applies acceleration/deceleration, and resolves circle-vs-AABB collisions with grid blocks.
 */
export function moveTank(
  t: TankBody,
  dx: number,
  dy: number,
  maxSpeed: number,
  grid: GridMap,
  dt: number,
  turnRate = 6.2,
) {
  if (t.tpCd > 0) t.tpCd = Math.max(0, t.tpCd - dt);
  if (t.stun > 0) {
    t.stun = Math.max(0, t.stun - dt);
    t.vx *= Math.max(0, 1 - 14 * dt);
    t.vy *= Math.max(0, 1 - 14 * dt);
  } else {
    const mag = Math.hypot(dx, dy);
    if (mag > 0.08 && maxSpeed > 0) {
      const want = Math.atan2(dy, dx);
      const speed = Math.min(1, mag) * maxSpeed;
      let diff = turn(want - t.body);
      let dir = 1;
      if (Math.abs(diff) > Math.PI * 0.54) {
        diff = turn(want + Math.PI - t.body);
        dir = -1;
      }
      const step = clamp(diff, -turnRate * dt, turnRate * dt);
      t.body = turn(t.body + step);
      const align = Math.max(0.25, Math.cos(diff));
      const tvx = Math.cos(t.body) * speed * dir * align;
      const tvy = Math.sin(t.body) * speed * dir * align;
      const accel = Math.min(1, 16 * dt);
      t.vx += (tvx - t.vx) * accel;
      t.vy += (tvy - t.vy) * accel;
    } else {
      const decel = Math.max(0, 1 - 16 * dt);
      t.vx *= decel;
      t.vy *= decel;
      if (Math.hypot(t.vx, t.vy) < 0.04) { t.vx = 0; t.vy = 0; }
    }
  }

  t.x += t.vx * dt;
  t.y += t.vy * dt;
  resolveTankWalls(t, grid);
}

/** Pushes a tank circle out of board boundaries and solid cells (wood, cork, hole). */
export function resolveTankWalls(t: TankBody, grid: GridMap) {
  t.x = clamp(t.x, TANK_R, W - TANK_R);
  t.y = clamp(t.y, TANK_R, H - TANK_R);

  const minC = Math.max(0, Math.floor(t.x - TANK_R - 0.1));
  const maxC = Math.min(W - 1, Math.floor(t.x + TANK_R + 0.1));
  const minR = Math.max(0, Math.floor(t.y - TANK_R - 0.1));
  const maxR = Math.min(H - 1, Math.floor(t.y + TANK_R + 0.1));

  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const b = grid.get(cellKey(c, r));
      if (!b || !isSolidToTank(b.t)) continue;
      const nx = clamp(t.x, c, c + 1);
      const ny = clamp(t.y, r, r + 1);
      const ox = t.x - nx;
      const oy = t.y - ny;
      const d2 = ox * ox + oy * oy;
      if (d2 >= TANK_R * TANK_R) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        const push = TANK_R - d;
        t.x += (ox / d) * push;
        t.y += (oy / d) * push;
      } else {
        const left = t.x - c, right = c + 1 - t.x, top = t.y - r, bot = r + 1 - t.y;
        const m = Math.min(left, right, top, bot);
        if (m === left) t.x = c - TANK_R;
        else if (m === right) t.x = c + 1 + TANK_R;
        else if (m === top) t.y = r - TANK_R;
        else t.y = r + 1 + TANK_R;
      }
    }
  }
  t.x = clamp(t.x, TANK_R, W - TANK_R);
  t.y = clamp(t.y, TANK_R, H - TANK_R);
}

/** Separates overlapping alive tanks gently so they don't stack. */
export function separateTanks(tanks: (TankBody & { alive: boolean })[]) {
  const minD = TANK_R * 2.02;
  for (let i = 0; i < tanks.length; i++) {
    const a = tanks[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < tanks.length; j++) {
      const b = tanks[j];
      if (!b.alive) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minD * minD || d2 < 1e-8) continue;
      const d = Math.sqrt(d2);
      const push = (minD - d) * 0.5;
      const nx = dx / d;
      const ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
    }
  }
}

/** Checks if a tank stepped onto a teleporter pad and returns the destination coordinates if warped. */
export function checkTeleporter(t: TankBody, grid: GridMap): [number, number] | null {
  if (t.tpCd > 0) return null;
  const c = Math.floor(t.x), r = Math.floor(t.y);
  const b = grid.get(cellKey(c, r));
  if (!b || b.t !== 'tp' || !b.tp) return null;
  if (Math.hypot(t.x - (c + 0.5), t.y - (r + 0.5)) > 0.34) return null;
  for (const other of grid.values()) {
    if (other.t === 'tp' && other.tp === b.tp && (other.c !== c || other.r !== r)) {
      t.x = other.c + 0.5;
      t.y = other.r + 0.5;
      t.tpCd = TP_COOLDOWN;
      return [t.x, t.y];
    }
  }
  return null;
}

export type ShellBody = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: ShellKind;
  bounces: number;
  homing?: boolean;
  owner: number;
  age: number;
  alive: boolean;
};

/** Curves a homing shell toward the nearest target within seeking range. */
export function steerHomingShell(
  s: ShellBody,
  targets: { id: number; x: number; y: number; alive: boolean }[],
  dt: number,
  radius = 8.5,
  turnRate = 2.6,
) {
  if (!s.homing || !s.alive || s.age < 0.12) return;
  let best: { x: number; y: number } | null = null;
  let bestD = radius;
  for (const t of targets) {
    if (!t.alive || t.id === s.owner) continue;
    const d = Math.hypot(t.x - s.x, t.y - s.y);
    if (d < bestD) { bestD = d; best = t; }
  }
  if (!best) return;
  const speed = Math.hypot(s.vx, s.vy);
  if (speed < 0.1) return;
  const cur = Math.atan2(s.vy, s.vx);
  const want = Math.atan2(best.y - s.y, best.x - s.x);
  const diff = turn(want - cur);
  const next = cur + clamp(diff, -turnRate * dt, turnRate * dt);
  s.vx = Math.cos(next) * speed;
  s.vy = Math.sin(next) * speed;
}

/**
 * Advances a shell by dt with sub-stepping so fast rockets never tunnel through walls.
 * Returns `'bounce'` if it ricocheted, `'wall'` if it expired on a wall, or `null`.
 */
export function stepShell(s: ShellBody, grid: GridMap, dt: number): 'bounce' | 'wall' | null {
  const speed = Math.hypot(s.vx, s.vy);
  const steps = Math.max(1, Math.ceil((speed * dt) / 0.12));
  const h = dt / steps;
  let result: 'bounce' | 'wall' | null = null;
  s.age += dt;

  for (let i = 0; i < steps; i++) {
    const nx = s.x + s.vx * h;
    const ny = s.y + s.vy * h;
    let hitX = false;
    let hitY = false;

    if (nx - SHELL_R < 0 || nx + SHELL_R > W) hitX = true;
    if (ny - SHELL_R < 0 || ny + SHELL_R > H) hitY = true;

    if (!hitX && hitsShellBlock(nx, s.y, grid)) hitX = true;
    if (!hitY && hitsShellBlock(s.x, ny, grid)) hitY = true;
    if (!hitX && !hitY && hitsShellBlock(nx, ny, grid)) {
      hitX = true;
      hitY = true;
    }

    if (hitX || hitY) {
      if (s.bounces > 0) {
        s.bounces--;
        if (hitX) s.vx = -s.vx;
        if (hitY) s.vy = -s.vy;
        result = 'bounce';
      } else {
        s.alive = false;
        return 'wall';
      }
    } else {
      s.x = nx;
      s.y = ny;
    }
  }
  return result;
}

export function hitsShellBlock(x: number, y: number, grid: GridMap): boolean {
  const minC = Math.max(0, Math.floor(x - SHELL_R));
  const maxC = Math.min(W - 1, Math.floor(x + SHELL_R));
  const minR = Math.max(0, Math.floor(y - SHELL_R));
  const maxR = Math.min(H - 1, Math.floor(y + SHELL_R));
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const b = grid.get(cellKey(c, r));
      if (!b || !isSolidToShell(b.t)) continue;
      const cx = clamp(x, c, c + 1);
      const cy = clamp(y, r, r + 1);
      if ((x - cx) ** 2 + (y - cy) ** 2 < SHELL_R * SHELL_R) return true;
    }
  }
  return false;
}

/** Computes a shell spawn point at the tip of the barrel; returns null if blocked inside a wall. */
export function muzzlePoint(x: number, y: number, angle: number, grid: GridMap): [number, number] | null {
  const mx = x + Math.cos(angle) * BARREL_LEN;
  const my = y + Math.sin(angle) * BARREL_LEN;
  if (mx <= SHELL_R || mx >= W - SHELL_R || my <= SHELL_R || my >= H - SHELL_R) return null;
  if (hitsShellBlock(mx, my, grid)) return null;
  return [mx, my];
}

/**
 * Traces a shell trajectory with up to `bounces` reflections.
 * Used for both AI ricochet aiming and the client's dotted Wii Play aim guide.
 */
export function traceShot(
  x: number,
  y: number,
  angle: number,
  bounces: number,
  grid: GridMap,
  maxDist = 18,
  step = 0.14,
): [number, number][] {
  const pts: [number, number][] = [[x, y]];
  let cx = x, cy = y;
  let vx = Math.cos(angle) * step;
  let vy = Math.sin(angle) * step;
  let rem = bounces;
  let dist = 0;

  while (dist < maxDist) {
    const nx = cx + vx;
    const ny = cy + vy;
    let hitX = nx - SHELL_R < 0 || nx + SHELL_R > W || hitsShellBlock(nx, cy, grid);
    let hitY = ny - SHELL_R < 0 || ny + SHELL_R > H || hitsShellBlock(cx, ny, grid);
    if (!hitX && !hitY && hitsShellBlock(nx, ny, grid)) { hitX = true; hitY = true; }
    if (hitX || hitY) {
      pts.push([cx, cy]);
      if (rem <= 0) break;
      rem--;
      if (hitX) vx = -vx;
      if (hitY) vy = -vy;
    } else {
      cx = nx;
      cy = ny;
      dist += step;
    }
  }
  pts.push([cx, cy]);
  return pts;
}

/** Checks unobstructed line of sight for shells between two points. */
export function hasLineOfSight(ax: number, ay: number, bx: number, by: number, grid: GridMap): boolean {
  const dx = bx - ax, dy = by - ay;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.2) return true;
  const steps = Math.ceil(dist / 0.2);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (hitsShellBlock(ax + dx * t, ay + dy * t, grid)) return false;
  }
  return true;
}

/** Returns all destructible cork blocks within blast radius of (x, y). */
export function corksInBlast(x: number, y: number, radius: number, grid: GridMap): BlockView[] {
  const out: BlockView[] = [];
  const minC = Math.max(0, Math.floor(x - radius));
  const maxC = Math.min(W - 1, Math.floor(x + radius));
  const minR = Math.max(0, Math.floor(y - radius));
  const maxR = Math.min(H - 1, Math.floor(y + radius));
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const b = grid.get(cellKey(c, r));
      if (!b || b.t !== 'cork') continue;
      if (Math.hypot(c + 0.5 - x, r + 0.5 - y) <= radius + 0.45) out.push(b);
    }
  }
  return out;
}
