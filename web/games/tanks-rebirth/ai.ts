import { clamp, turn } from '../../kit/math.ts';
import { H, TIERS, W, type Control, type TankTier } from './rules.ts';
import { cellKey, isSolidToTank, type GridMap } from './levels.ts';
import {
  BARREL_LEN,
  MINE_BLAST_R,
  TANK_R,
  corksInBlast,
  hasLineOfSight,
  muzzlePoint,
  traceShot,
  type ShellBody,
} from './physics.ts';

export type TankTarget = { id: number; x: number; y: number; vx: number; vy: number; alive: boolean; friendly: boolean };
export type MineHazard = { id: number; x: number; y: number; timer: number; owner: number };

export type EnemyAIState = {
  moveTimer: number;
  moveAngle: number;
  shootTimer: number;
  mineTimer: number;
  aimAngle: number;
  aimTimer: number;
};

export function newEnemyAI(rng: () => number): EnemyAIState {
  return {
    moveTimer: 0.4 + rng() * 1.0,
    moveAngle: rng() * Math.PI * 2 - Math.PI,
    shootTimer: 0.6 + rng() * 1.2,
    mineTimer: 2.0 + rng() * 2.5,
    aimAngle: rng() * Math.PI * 2 - Math.PI,
    aimTimer: 0.25 + rng() * 0.4,
  };
}

function blockedAhead(x: number, y: number, angle: number, dist: number, grid: GridMap): boolean {
  const nx = x + Math.cos(angle) * dist;
  const ny = y + Math.sin(angle) * dist;
  if (nx < TANK_R + 0.15 || nx > W - TANK_R - 0.15 || ny < TANK_R + 0.15 || ny > H - TANK_R - 0.15) return true;
  const c = Math.floor(nx), r = Math.floor(ny);
  const b = grid.get(cellKey(c, r));
  return !!b && isSolidToTank(b.t);
}

function incomingThreatShell(x: number, y: number, range: number, shells: ShellBody[], selfId: number): ShellBody | null {
  let best: ShellBody | null = null;
  let bestD = range;
  for (const s of shells) {
    if (!s.alive || s.owner === selfId) continue;
    const dx = x - s.x, dy = y - s.y;
    const d = Math.hypot(dx, dy);
    if (d >= bestD || d < 0.2) continue;
    const sp = Math.hypot(s.vx, s.vy);
    if (sp < 0.1) continue;
    const dot = (dx * s.vx + dy * s.vy) / (d * sp);
    if (dot > 0.72) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

function dangerAway(
  x: number,
  y: number,
  dodgeDist: number,
  shells: ShellBody[],
  mines: MineHazard[],
  mineBlastR: number,
): [number, number] | null {
  if (dodgeDist <= 0) return null;
  let bestD = dodgeDist;
  let awayX = 0;
  let awayY = 0;
  let found = false;

  for (const s of shells) {
    if (!s.alive) continue;
    const dx = x - s.x, dy = y - s.y;
    const d = Math.hypot(dx, dy);
    if (d >= bestD || d < 0.05) continue;
    const sp = Math.hypot(s.vx, s.vy);
    if (sp < 0.1) continue;
    const dot = (dx * s.vx + dy * s.vy) / (d * sp);
    if (dot < 0.35) continue;
    const px = -s.vy / sp, py = s.vx / sp;
    const side = dx * px + dy * py >= 0 ? 1 : -1;
    bestD = d;
    awayX = px * side + (dx / d) * 0.35;
    awayY = py * side + (dy / d) * 0.35;
    found = true;
  }

  for (const m of mines) {
    const dx = x - m.x, dy = y - m.y;
    const d = Math.hypot(dx, dy);
    const radius = Math.max(dodgeDist, mineBlastR + 0.5);
    if (d < radius && d > 0.05 && (!found || d < bestD)) {
      bestD = d;
      awayX = dx / d;
      awayY = dy / d;
      found = true;
    }
  }

  if (!found) return null;
  const len = Math.hypot(awayX, awayY) || 1;
  return [awayX / len, awayY / len];
}

function shotHitsTarget(
  x: number,
  y: number,
  angle: number,
  bounces: number,
  grid: GridMap,
  targets: TankTarget[],
  selfId: number,
): 'hostile' | 'friendly' | null {
  const m = muzzlePoint(x, y, angle, grid);
  if (!m) return null;
  const pts = traceShot(m[0], m[1], angle, bounces, grid, 20, 0.25);
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const segLen = Math.hypot(bx - ax, by - ay);
    if (segLen < 0.01) continue;
    const steps = Math.max(1, Math.ceil(segLen / 0.35));
    for (let s = 1; s <= steps; s++) {
      const px = ax + ((bx - ax) * s) / steps;
      const py = ay + ((by - ay) * s) / steps;
      for (const t of targets) {
        if (!t.alive) continue;
        if (t.id === selfId && i === 1 && s <= 2) continue;
        if (Math.hypot(px - t.x, py - t.y) < TANK_R + 0.22) {
          return t.friendly ? 'friendly' : 'hostile';
        }
      }
    }
  }
  return null;
}

export type AIModifierFlags = {
  deflect: boolean;
  stationary: boolean;
  mineBlastR: number;
  ricochetMult: number;
  machineGuns: boolean;
};

/** Computes AI control for any of the 18 Vanilla & Master Mod enemy tank tiers. */
export function thinkEnemy(
  self: { id: number; x: number; y: number; turret: number; tier: TankTier; shellCd: number; mineCd: number; activeShells: number; activeMines: number },
  ai: EnemyAIState,
  targets: TankTarget[],
  shells: ShellBody[],
  mines: MineHazard[],
  grid: GridMap,
  dt: number,
  mods: AIModifierFlags,
  rng: () => number,
): Control {
  const spec = TIERS[self.tier];
  const shellLimit = mods.machineGuns ? 16 : spec.shellLimit;
  const ricochets = spec.ricochets * mods.ricochetMult;

  ai.moveTimer -= dt;
  ai.shootTimer -= dt;
  ai.mineTimer -= dt;
  ai.aimTimer -= dt;

  const hostiles = targets.filter(t => t.alive && !t.friendly);
  if (!hostiles.length) return { dx: 0, dy: 0, aim: self.turret, fire: false, mine: false };

  let target = hostiles[0];
  let bestDist = Math.hypot(target.x - self.x, target.y - self.y);
  for (let i = 1; i < hostiles.length; i++) {
    const d = Math.hypot(hostiles[i].x - self.x, hostiles[i].y - self.y);
    if (d < bestDist) { bestDist = d; target = hostiles[i]; }
  }

  // Movement
  let dx = 0, dy = 0;
  let fleeing = false;
  if (!spec.stationary && !mods.stationary) {
    const away = dangerAway(self.x, self.y, spec.dodgeDist, shells, mines, mods.mineBlastR);
    if (away) {
      dx = away[0]; dy = away[1];
      fleeing = true;
    } else {
      if (ai.moveTimer <= 0 || blockedAhead(self.x, self.y, ai.moveAngle, 0.95, grid)) {
        ai.moveTimer = 0.8 + rng() * 1.6;
        const toTarget = Math.atan2(target.y - self.y, target.x - self.x);
        let picked = ai.moveAngle;
        for (let tries = 0; tries < 8; tries++) {
          const cand = tries < 3
            ? turn(toTarget + (rng() - 0.5) * 2.2)
            : turn(rng() * Math.PI * 2 - Math.PI);
          if (!blockedAhead(self.x, self.y, cand, 1.1, grid)) {
            picked = cand;
            break;
          }
        }
        ai.moveAngle = picked;
      }
      dx = Math.cos(ai.moveAngle);
      dy = Math.sin(ai.moveAngle);
    }
  }

  // Bullet Blocking / Deflection (VanillaAISystem DoDeflection)
  if ((spec.deflects || mods.deflect) && self.shellCd <= 0 && self.activeShells < shellLimit) {
    const threat = incomingThreatShell(self.x, self.y, 5.2, shells, self.id);
    if (threat) {
      const ang = Math.atan2(threat.y - self.y, threat.x - self.x);
      return { dx, dy, aim: ang, fire: true, mine: false };
    }
  }

  // Predictive aiming for high-tier tanks
  let aimX = target.x;
  let aimY = target.y;
  if (spec.predicts) {
    const leadT = Math.min(0.65, bestDist / Math.max(4, spec.shellSpeed));
    aimX += target.vx * leadT;
    aimY += target.vy * leadT;
  }

  const directAngle = Math.atan2(aimY - self.y, aimX - self.x);
  const directLOS = hasLineOfSight(self.x, self.y, target.x, target.y, grid);
  if (ai.aimTimer <= 0) {
    ai.aimTimer = 0.2 + rng() * 0.24;
    if (directLOS) {
      ai.aimAngle = turn(directAngle + (rng() - 0.5) * spec.aimError * 2);
    } else if (spec.smartRicochet) {
      let foundBank: number | null = null;
      for (let i = 0; i < 14; i++) {
        const probe = turn(directAngle + ((i % 2 ? 1 : -1) * Math.ceil((i + 1) / 2)) * 0.25);
        if (shotHitsTarget(self.x, self.y, probe, Math.max(1, ricochets), grid, targets, self.id) === 'hostile') {
          foundBank = probe;
          break;
        }
      }
      ai.aimAngle = foundBank ?? turn(directAngle + (rng() - 0.5) * 0.9);
    } else {
      ai.aimAngle = turn(directAngle + (rng() - 0.5) * 1.1);
    }
  }

  const tDiff = turn(ai.aimAngle - self.turret);
  const nextTurret = turn(self.turret + clamp(tDiff, -spec.turretSpeed * dt, spec.turretSpeed * dt));

  let fire = false;
  const canFire = self.shellCd <= 0 && self.activeShells < shellLimit && (mods.machineGuns || ai.shootTimer <= 0) && (!fleeing || spec.invisible);
  if (canFire && Math.abs(tDiff) < 0.22) {
    const hit = shotHitsTarget(self.x, self.y, nextTurret, ricochets, grid, targets, self.id);
    if (hit === 'hostile') {
      fire = true;
      ai.shootTimer = mods.machineGuns ? 0.14 : spec.shellCooldown * (0.75 + rng() * 0.5);
    }
  }

  let mine = false;
  if (spec.mineLimit > 0 && self.mineCd <= 0 && self.activeMines < spec.mineLimit && ai.mineTimer <= 0) {
    ai.mineTimer = 2.0 + rng() * 2.5;
    const nearCork = corksInBlast(self.x, self.y, mods.mineBlastR * 0.85, grid).length > 0;
    const nearFriend = targets.some(t => t.alive && t.friendly && t.id !== self.id && Math.hypot(t.x - self.x, t.y - self.y) < mods.mineBlastR + 0.5);
    const nearHostile = bestDist < 3.6;
    if (!nearFriend && (nearCork || nearHostile) && rng() < spec.mineChance) {
      mine = true;
    }
  }

  return { dx, dy, aim: nextTurret, fire, mine };
}

/** Computes AI control for a robot-driven player seat (works in both Campaign and Versus). */
export function thinkPlayerRobot(
  self: { id: number; x: number; y: number; turret: number; shellCd: number; mineCd: number; activeShells: number; activeMines: number },
  ai: EnemyAIState,
  targets: TankTarget[],
  shells: ShellBody[],
  mines: MineHazard[],
  grid: GridMap,
  dt: number,
  rng: () => number,
): Control {
  ai.moveTimer -= dt;
  ai.shootTimer -= dt;
  ai.mineTimer -= dt;
  ai.aimTimer -= dt;

  const hostiles = targets.filter(t => t.alive && !t.friendly && t.id !== self.id);
  if (!hostiles.length) return { dx: 0, dy: 0, aim: self.turret, fire: false, mine: false };

  let target = hostiles[0];
  let bestDist = Math.hypot(target.x - self.x, target.y - self.y);
  for (let i = 1; i < hostiles.length; i++) {
    const d = Math.hypot(hostiles[i].x - self.x, hostiles[i].y - self.y);
    if (d < bestDist) { bestDist = d; target = hostiles[i]; }
  }

  let dx = 0, dy = 0;
  const away = dangerAway(self.x, self.y, 3.4, shells, mines, MINE_BLAST_R);
  if (away) {
    dx = away[0]; dy = away[1];
  } else {
    if (ai.moveTimer <= 0 || blockedAhead(self.x, self.y, ai.moveAngle, 0.95, grid)) {
      ai.moveTimer = 0.7 + rng() * 1.1;
      const toTarget = Math.atan2(target.y - self.y, target.x - self.x);
      let picked = ai.moveAngle;
      for (let tries = 0; tries < 8; tries++) {
        const cand = tries < 4
          ? turn(toTarget + (rng() - 0.5) * 1.8)
          : turn(rng() * Math.PI * 2 - Math.PI);
        if (!blockedAhead(self.x, self.y, cand, 1.0, grid)) { picked = cand; break; }
      }
      ai.moveAngle = picked;
    }
    dx = Math.cos(ai.moveAngle);
    dy = Math.sin(ai.moveAngle);
  }

  const directAngle = Math.atan2(target.y - self.y, target.x - self.x);
  if (ai.aimTimer <= 0) {
    ai.aimTimer = 0.2;
    if (hasLineOfSight(self.x, self.y, target.x, target.y, grid)) {
      ai.aimAngle = turn(directAngle + (rng() - 0.5) * 0.14);
    } else {
      let bank: number | null = null;
      for (let i = 0; i < 10; i++) {
        const probe = turn(directAngle + ((i % 2 ? 1 : -1) * Math.ceil((i + 1) / 2)) * 0.3);
        if (shotHitsTarget(self.x, self.y, probe, 1, grid, targets, self.id) === 'hostile') { bank = probe; break; }
      }
      ai.aimAngle = bank ?? directAngle;
    }
  }
  const tDiff = turn(ai.aimAngle - self.turret);
  const nextTurret = turn(self.turret + clamp(tDiff, -3.4 * dt, 3.4 * dt));

  let fire = false;
  if (self.shellCd <= 0 && self.activeShells < 4 && ai.shootTimer <= 0 && Math.abs(tDiff) < 0.24) {
    const hit = shotHitsTarget(self.x, self.y, nextTurret, 1, grid, targets, self.id);
    if (hit === 'hostile') {
      fire = true;
      ai.shootTimer = 0.5 + rng() * 0.35;
    }
  }

  let mine = false;
  if (self.mineCd <= 0 && self.activeMines < 2 && ai.mineTimer <= 0) {
    ai.mineTimer = 3.0 + rng() * 2.5;
    if (corksInBlast(self.x, self.y, MINE_BLAST_R * 0.8, grid).length > 0 && rng() < 0.35) {
      if (!blockedAhead(self.x, self.y, turn(ai.moveAngle + Math.PI), BARREL_LEN + 0.4, grid)) mine = true;
    }
  }

  return { dx, dy, aim: nextTurret, fire, mine };
}
