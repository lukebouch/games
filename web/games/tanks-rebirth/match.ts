import './music.ts';
import * as G from './rules.ts';
import * as P from './physics.ts';
import { ARENAS, CAMPAIGN, cellKey, flipLevel, makeGrid, type GridMap, type LevelData } from './levels.ts';
import { newEnemyAI, thinkEnemy, thinkPlayerRobot, type EnemyAIState, type TankTarget } from './ai.ts';
import { read } from './input.ts';
import { COLORS, TICK } from '../../shared/protocol.ts';
import { plural } from '../../kit/format.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { round, turn } from '../../kit/math.ts';
import { Events } from '../../kit/match/events.ts';
import type { Journal } from '../../kit/match/journal.ts';
import { comings, journalOf, who, xy } from '../../kit/match/diary.ts';
import { endMusic } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { leaders, outcome, ranked } from '../../kit/match/standings.ts';
import { Inbox } from '../../kit/net/inbox.ts';
import { byId } from '../../kit/robots.ts';

const LEGEND = {
  about: 'One Tanks Rebirth match. Positions are cells on the 22x17 tabletop. Robots have negative ids.',
  match: 'This line: settings and players.',
  mission: 'A mission or versus round started.',
  kill: 'A tank was destroyed.',
  clear: 'A mission or round ended.',
  ...comings({ remove: 'A person left for good. A robot may take their seat.' }),
};

type Seat = P.TankBody & {
  id: number;
  color: number;
  alive: boolean;
  kills: number;
  wins: number;
  armor: number;
  shellCd: number;
  mineCd: number;
  recoil: number;
  inbox: Inbox<G.Control>;
  k: G.Control;
  ai: EnemyAIState;
};

type Enemy = P.TankBody & {
  id: number;
  tier: G.TankTier;
  alive: boolean;
  armor: number;
  shellCd: number;
  mineCd: number;
  recoil: number;
  reveal: number;
  ai: EnemyAIState;
};

type Mine = {
  id: number;
  x: number;
  y: number;
  timer: number;
  max: number;
  owner: number;
  ownerIsEnemy: boolean;
  hot: boolean;
  tripped: boolean;
  alive: boolean;
};

const mergeControl = (next: G.Control, skipped: G.Control): G.Control => ({
  ...next,
  fire: next.fire || skipped.fire,
  mine: next.mine || skipped.mine,
});

export class TanksRebirthMatch implements GameMatch<G.View, G.Own, G.Input> {
  seats: Seats<Seat>;
  enemies: Enemy[] = [];
  shells: P.ShellBody[] = [];
  mines: Mine[] = [];
  marks: G.MarkView[] = [];
  grid: GridMap = new Map();
  phase = new Phases<G.Phase>('intro', G.INTRO_TIME);
  time = 0;
  result: string | null = null;

  mission = 1;
  lives: number;
  title = '';
  won = false;
  winner = 0;

  private nextId = 1;
  private events = new Events<G.Event>();
  private ctx: ServerContext<G.Settings>;
  private diary: Journal;

  constructor(ctx: ServerContext<G.Settings>) {
    this.ctx = ctx;
    this.lives = ctx.settings.lives;
    this.seats = new Seats(
      ctx,
      (id, color): Seat => ({
        id,
        color,
        x: 2.5,
        y: 8.5,
        vx: 0,
        vy: 0,
        body: 0,
        turret: 0,
        stun: 0,
        tpCd: 0,
        alive: true,
        kills: 0,
        wins: 0,
        armor: 0,
        shellCd: 0,
        mineCd: 0,
        recoil: 0,
        inbox: new Inbox(G.IDLE, mergeControl),
        k: G.IDLE,
        ai: newEnemyAI(Math.random),
      }),
      G.NAMES,
    );
    this.seats.addPeople();
    this.seats.staff(ctx.settings.robots);
    if (this.isVersus() && this.seats.list.length < 2) {
      this.seats.addRobot();
    }
    this.loadStage();
    ctx.music.cue('tanks');
    this.diary = journalOf(LEGEND, this, {
      settings: ctx.settings,
      players: this.seats.list.map(s => this.who(s)),
    });
  }

  private isCampaign() { return this.ctx.settings.mode === 0; }
  private isVersus() { return this.ctx.settings.mode === 1; }
  private mod() { return this.ctx.settings.modifier; }
  private mineBlastR() { return this.mod() === 4 ? P.MINE_BLAST_R * 2 : P.MINE_BLAST_R; }
  private ricochetMult() { return this.mod() === 5 ? 3 : 1; }
  private isMachineGuns() { return this.mod() === 6; }
  private isShotguns() { return this.mod() === 7; }
  private totalStages() { return this.isCampaign() ? CAMPAIGN.length : this.ctx.settings.rounds; }

  private currentLevel(): LevelData {
    if (this.isCampaign()) {
      const base = CAMPAIGN[Math.min(this.mission - 1, CAMPAIGN.length - 1)];
      return flipLevel(base, this.ctx.settings.flip);
    }
    const arena = this.ctx.settings.arena;
    if (arena > 0 && arena <= ARENAS.length) return ARENAS[arena - 1];
    return ARENAS[(this.mission - 1) % ARENAS.length];
  }

  private loadStage() {
    const level = this.currentLevel();
    this.title = this.isCampaign() ? level.name : `Round ${this.mission}: ${level.name}`;
    this.grid = makeGrid(level.blocks);
    this.shells = [];
    this.mines = [];
    this.marks = [];
    this.enemies = [];

    const spawns = level.playerSpawns.length ? level.playerSpawns : [[2.5, 8.5]];
    const list = this.seats.list;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const [sx, sy] = spawns[i % spawns.length];
      const ring = Math.floor(i / spawns.length);
      s.x = sx + (ring > 0 ? (ring % 2 ? 0.9 : -0.9) : 0);
      s.y = sy + (ring > 0 ? (ring > 1 ? 0.9 : -0.9) : 0);
      P.resolveTankWalls(s, this.grid);
      s.vx = 0; s.vy = 0;
      const face = Math.atan2(G.H / 2 - s.y, G.W / 2 - s.x);
      s.body = face;
      s.turret = face;
      s.stun = 0;
      s.tpCd = 0;
      s.armor = 0;
      s.shellCd = 0;
      s.mineCd = 0;
      s.recoil = 0;
      s.alive = true;
      s.ai = newEnemyAI(Math.random);
    }

    if (this.isCampaign()) {
      const master = this.ctx.settings.master === 1;
      const armorMod = this.mod() === 1 ? 3 : 0;
      for (const sp of level.enemySpawns) {
        const tier = master ? G.VANILLA_TO_MASTER[sp.tier] : sp.tier;
        const ex = sp.c + 0.5;
        const ey = sp.r + 0.5;
        const face = Math.atan2(G.H / 2 - ey, G.W / 2 - ex);
        this.enemies.push({
          id: 1000 + this.nextId++,
          tier,
          x: ex,
          y: ey,
          vx: 0,
          vy: 0,
          body: face,
          turret: face,
          stun: 0,
          tpCd: 0,
          alive: true,
          armor: armorMod,
          shellCd: 0.5 + Math.random() * 0.8,
          mineCd: 1.5 + Math.random() * 1.5,
          recoil: 0,
          reveal: 0,
          ai: newEnemyAI(Math.random),
        });
      }
    }

    this.phase.enter('intro', G.INTRO_TIME);
    if (this.diary) {
      this.diary.write('mission', { mission: this.mission, title: this.title, enemies: this.enemies.length });
    }
  }

  input(id: number, { seq, ...k }: G.Input) {
    this.seats.find(id)?.inbox.push(seq, k);
  }

  join(id: number, color: number) {
    const existing = this.seats.find(id);
    if (existing) {
      existing.inbox.reset();
      this.diary.write('join', this.who(existing));
      return;
    }
    const s = this.seats.newcomer(id, color, robots => ranked(robots, r => -r.kills, r => -r.wins)[0]);
    s.inbox.reset();
    if (!this.seats.list.some(other => other === s && other.x > 0 && other.y > 0)) {
      const sp = this.currentLevel().playerSpawns[0] ?? [2.5, 8.5];
      s.x = sp[0]; s.y = sp[1];
      P.resolveTankWalls(s, this.grid);
    }
    this.diary.write('join', this.who(s));
  }

  leave(id: number) {
    const s = this.seats.find(id);
    if (s) this.diary.write('leave', this.who(s));
  }

  remove(id: number) {
    const s = this.seats.find(id);
    if (!s) return;
    this.diary.write('remove', this.who(s));
    if (this.ctx.settings.robots || (this.isVersus() && this.seats.list.length <= 2)) {
      this.seats.vacate(s);
    } else {
      this.seats.drop(s);
    }
  }

  tick() {
    const { phase } = this;
    const up = phase.tick();
    this.time += TICK;

    for (const s of this.seats.list) {
      const k = s.inbox.next();
      if (this.seats.connected(s.id)) s.k = k;
    }

    if (phase.is('intro')) {
      if (up) phase.enter('play');
      return;
    }
    if (phase.is('clear')) {
      if (up) {
        if (this.isCampaign()) {
          if (this.mission >= CAMPAIGN.length) {
            this.won = true;
            phase.enter('over', G.OVER_TIME);
            this.lobbyMusicNext();
          } else {
            this.mission++;
            if (this.mission % 5 === 1 && this.lives < 99) {
              this.lives++;
              this.events.must({ e: 'life' });
            }
            this.loadStage();
          }
        } else {
          const champ = this.seats.list.find(s => s.wins >= this.ctx.settings.rounds);
          if (champ) {
            this.winner = champ.id;
            this.won = true;
            phase.enter('over', G.OVER_TIME);
            this.lobbyMusicNext();
          } else {
            this.mission++;
            this.loadStage();
          }
        }
      }
      return;
    }
    if (phase.is('retry')) {
      if (up) {
        if (this.lives <= 0) {
          this.won = false;
          phase.enter('over', G.OVER_TIME);
          this.lobbyMusicNext();
        } else {
          this.loadStage();
        }
      }
      return;
    }
    if (phase.is('over')) {
      if (up) this.end();
      return;
    }

    this.play();
  }

  private play() {
    const dt = TICK;
    const players = this.seats.list;
    const m = this.mod();
    const machineGuns = this.isMachineGuns();
    const shotguns = this.isShotguns();
    const homingMod = m === 2;
    const allInvis = m === 8;
    const allStationary = m === 9;
    const ricMult = this.ricochetMult();
    const blastR = this.mineBlastR();

    const allTargetsForEnemies: TankTarget[] = [
      ...players.map(p => ({ id: p.id, x: p.x, y: p.y, vx: p.vx, vy: p.vy, alive: p.alive, friendly: false })),
      ...this.enemies.map(e => ({ id: e.id, x: e.x, y: e.y, vx: e.vx, vy: e.vy, alive: e.alive, friendly: true })),
    ];
    const allTargetsForPlayerBots = (selfId: number): TankTarget[] => [
      ...players.map(p => ({
        id: p.id, x: p.x, y: p.y, vx: p.vx, vy: p.vy, alive: p.alive,
        friendly: this.isCampaign() ? true : p.id === selfId,
      })),
      ...this.enemies.map(e => ({ id: e.id, x: e.x, y: e.y, vx: e.vx, vy: e.vy, alive: e.alive, friendly: false })),
    ];

    // Step players
    const playerShellLimit = machineGuns ? 25 : P.PLAYER_SHELL_LIMIT;
    const playerShellCd = machineGuns ? 0.06 : P.PLAYER_SHELL_CD;

    for (const p of players) {
      if (p.shellCd > 0) p.shellCd = Math.max(0, p.shellCd - dt);
      if (p.mineCd > 0) p.mineCd = Math.max(0, p.mineCd - dt);
      if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 6);
      if (!p.alive) continue;

      if (!this.seats.connected(p.id)) {
        p.k = thinkPlayerRobot(
          {
            id: p.id, x: p.x, y: p.y, turret: p.turret,
            shellCd: p.shellCd, mineCd: p.mineCd,
            activeShells: this.countShells(p.id),
            activeMines: this.countMines(p.id),
          },
          p.ai,
          allTargetsForPlayerBots(p.id),
          this.shells,
          this.mines,
          this.grid,
          dt,
          Math.random,
        );
      }

      const k = p.k;
      P.moveTank(p, k.dx, k.dy, P.PLAYER_SPEED, this.grid, dt);
      if (k.aim !== null) p.turret = turn(k.aim);
      else if (Math.hypot(k.dx, k.dy) > 0.2) p.turret = turn(Math.atan2(k.dy, k.dx));

      const warp = P.checkTeleporter(p, this.grid);
      if (warp) this.events.add({ e: 'warp', x: p.x, y: p.y, toX: warp[0], toY: warp[1] });

      if (k.fire && p.shellCd <= 0 && this.countShells(p.id) < playerShellLimit) {
        this.fireVolley(p.id, p.x, p.y, p.turret, P.PLAYER_SHELL_SPEED, 'player', P.PLAYER_RICOCHETS * ricMult, false, shotguns);
        p.shellCd = playerShellCd;
        p.stun = Math.max(p.stun, machineGuns ? 0 : P.PLAYER_SHOOT_STUN);
        p.recoil = 1;
      }
      if (k.mine && p.mineCd <= 0 && this.countMines(p.id) < P.PLAYER_MINE_LIMIT) {
        this.placeMine(p.id, false, p.x, p.y);
        p.mineCd = P.PLAYER_MINE_CD;
        p.stun = Math.max(p.stun, P.PLAYER_MINE_STUN);
      }
    }

    // Step enemy tanks
    const aiMods = {
      deflect: m === 3,
      stationary: allStationary,
      mineBlastR: blastR,
      ricochetMult: ricMult,
      machineGuns,
    };
    for (const e of this.enemies) {
      if (e.shellCd > 0) e.shellCd = Math.max(0, e.shellCd - dt);
      if (e.mineCd > 0) e.mineCd = Math.max(0, e.mineCd - dt);
      if (e.recoil > 0) e.recoil = Math.max(0, e.recoil - dt * 6);
      if (e.reveal > 0) e.reveal = Math.max(0, e.reveal - dt);
      if (!e.alive) continue;

      const spec = G.TIERS[e.tier];
      const k = thinkEnemy(
        {
          id: e.id, x: e.x, y: e.y, turret: e.turret, tier: e.tier,
          shellCd: e.shellCd, mineCd: e.mineCd,
          activeShells: this.countShells(e.id),
          activeMines: this.countMines(e.id),
        },
        e.ai,
        allTargetsForEnemies,
        this.shells,
        this.mines,
        this.grid,
        dt,
        aiMods,
        Math.random,
      );

      if (!spec.stationary && !allStationary) {
        P.moveTank(e, k.dx, k.dy, spec.speed, this.grid, dt);
        const warp = P.checkTeleporter(e, this.grid);
        if (warp) this.events.add({ e: 'warp', x: e.x, y: e.y, toX: warp[0], toY: warp[1] });
      }
      if (k.aim !== null) e.turret = turn(k.aim);

      const eLimit = machineGuns ? 16 : spec.shellLimit;
      if (k.fire && e.shellCd <= 0 && this.countShells(e.id) < eLimit) {
        this.fireVolley(e.id, e.x, e.y, e.turret, spec.shellSpeed, spec.shellKind, spec.ricochets * ricMult, homingMod, shotguns);
        e.shellCd = machineGuns ? 0.14 : spec.shellCooldown;
        e.stun = Math.max(e.stun, machineGuns ? 0 : 0.1);
        e.recoil = 1;
        if (spec.invisible || allInvis) e.reveal = 0.7;
      }
      if (k.mine && e.mineCd <= 0 && this.countMines(e.id) < spec.mineLimit) {
        this.placeMine(e.id, true, e.x, e.y);
        e.mineCd = 0.8;
        if (spec.invisible || allInvis) e.reveal = 0.7;
      }
    }

    P.separateTanks([...players, ...this.enemies]);
    for (const p of players) if (p.alive) P.resolveTankWalls(p, this.grid);
    for (const e of this.enemies) if (e.alive) P.resolveTankWalls(e, this.grid);

    // Step shells & homing
    for (const s of this.shells) {
      if (!s.alive) continue;
      if (s.homing) {
        const prey = this.isEnemyId(s.owner) ? players : this.enemies;
        P.steerHomingShell(s, prey, dt);
      }
      const res = P.stepShell(s, this.grid, dt);
      if (res === 'bounce') this.events.add({ e: 'bounce', x: s.x, y: s.y });
      else if (res === 'wall') this.events.add({ e: 'clink', x: s.x, y: s.y });
    }

    // Shell vs Shell
    for (let i = 0; i < this.shells.length; i++) {
      const a = this.shells[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.shells.length; j++) {
        const b = this.shells[j];
        if (!b.alive) continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) < P.SHELL_R * 2.2) {
          a.alive = false;
          b.alive = false;
          this.events.add({ e: 'clink', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        }
      }
    }

    // Shell vs Mine
    for (const s of this.shells) {
      if (!s.alive) continue;
      for (const mn of this.mines) {
        if (!mn.alive) continue;
        if (Math.hypot(s.x - mn.x, s.y - mn.y) < P.SHELL_R + P.MINE_R + 0.08) {
          s.alive = false;
          this.detonateMine(mn, blastR);
          break;
        }
      }
    }

    // Shell vs Tank
    for (const s of this.shells) {
      if (!s.alive) continue;
      const hitDist = P.TANK_R + P.SHELL_R;
      for (const p of players) {
        if (!p.alive) continue;
        if (s.owner === p.id && s.age < 0.22) continue;
        if (this.isCampaign() && s.owner !== p.id && !this.isEnemyId(s.owner)) continue;
        if (Math.hypot(s.x - p.x, s.y - p.y) < hitDist) {
          s.alive = false;
          this.hitPlayer(p, s.owner);
          break;
        }
      }
      if (!s.alive) continue;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (s.owner === e.id && s.age < 0.22) continue;
        if (Math.hypot(s.x - e.x, s.y - e.y) < hitDist) {
          s.alive = false;
          this.hitEnemy(e, s.owner);
          break;
        }
      }
    }

    // Step mines & proximity triggers
    for (const mn of this.mines) {
      if (!mn.alive) continue;
      mn.timer -= dt;
      if (mn.timer > P.MINE_REACT_FUSE) {
        let triggered = false;
        for (const p of players) {
          if (!p.alive || p.id === mn.owner) continue;
          if (this.isCampaign() && !mn.ownerIsEnemy) continue;
          if (Math.hypot(p.x - mn.x, p.y - mn.y) < P.MINE_REACT_R) { triggered = true; break; }
        }
        if (!triggered) {
          for (const e of this.enemies) {
            if (!e.alive || e.id === mn.owner) continue;
            if (mn.ownerIsEnemy) continue;
            if (Math.hypot(e.x - mn.x, e.y - mn.y) < P.MINE_REACT_R) { triggered = true; break; }
          }
        }
        if (triggered) {
          mn.timer = P.MINE_REACT_FUSE;
          if (!mn.tripped) {
            mn.tripped = true;
            this.events.add({ e: 'trip', x: mn.x, y: mn.y });
          }
        }
      }
      mn.hot = mn.timer <= P.MINE_FLASH;
      if (mn.timer <= 0) this.detonateMine(mn, blastR);
    }

    this.shells = this.shells.filter(s => s.alive);
    this.mines = this.mines.filter(mn => mn.alive);

    this.checkOutcome();
  }

  private isEnemyId(id: number) { return id >= 1000; }
  private countShells(owner: number) { return this.shells.filter(s => s.alive && s.owner === owner).length; }
  private countMines(owner: number) { return this.mines.filter(m => m.alive && m.owner === owner).length; }

  private fireVolley(
    owner: number, x: number, y: number, angle: number, speed: number,
    kind: G.ShellKind, bounces: number, homing: boolean, shotgun: boolean,
  ) {
    const angles = shotgun ? [angle - 0.18, angle, angle + 0.18] : [angle];
    for (let i = 0; i < angles.length; i++) {
      const a = angles[i];
      const pt = P.muzzlePoint(x, y, a, this.grid);
      if (!pt) continue;
      this.shells.push({
        id: this.nextId++,
        x: pt[0],
        y: pt[1],
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        kind,
        bounces,
        homing,
        owner,
        age: 0,
        alive: true,
      });
      if (i === 0) this.events.add({ e: 'shoot', x: pt[0], y: pt[1], angle, kind, owner });
    }
  }

  private placeMine(owner: number, ownerIsEnemy: boolean, x: number, y: number) {
    this.mines.push({
      id: this.nextId++,
      x,
      y,
      timer: P.MINE_FUSE,
      max: P.MINE_FUSE,
      owner,
      ownerIsEnemy,
      hot: false,
      tripped: false,
      alive: true,
    });
    this.events.add({ e: 'mine', x, y, owner });
  }

  private detonateMine(mn: Mine, radius: number) {
    if (!mn.alive) return;
    mn.alive = false;
    this.events.must({ e: 'explode', x: mn.x, y: mn.y, r: radius });

    for (const cork of P.corksInBlast(mn.x, mn.y, radius, this.grid)) {
      this.grid.delete(cellKey(cork.c, cork.r));
      this.events.add({ e: 'cork', x: cork.c + 0.5, y: cork.r + 0.5 });
    }

    for (const p of this.seats.list) {
      if (!p.alive) continue;
      if (Math.hypot(p.x - mn.x, p.y - mn.y) <= radius) this.hitPlayer(p, mn.owner, true);
    }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.x - mn.x, e.y - mn.y) <= radius) this.hitEnemy(e, mn.owner, true);
    }

    for (const other of this.mines) {
      if (!other.alive) continue;
      if (Math.hypot(other.x - mn.x, other.y - mn.y) <= radius) {
        this.detonateMine(other, radius);
      }
    }
  }

  private hitPlayer(p: Seat, by: number, lethal = false) {
    if (!p.alive) return;
    if (!lethal && p.armor > 0) {
      p.armor--;
      this.events.add({ e: 'armor', x: p.x, y: p.y });
      return;
    }
    p.alive = false;
    p.vx = 0; p.vy = 0;
    const color = COLORS[p.color] ?? '#3fa7e0';
    this.marks.push({ x: p.x, y: p.y, color });
    if (by !== p.id && !this.isEnemyId(by)) {
      const killer = this.seats.find(by);
      if (killer) killer.kills++;
    }
    this.events.must({ e: 'kill', x: p.x, y: p.y, color, by, enemy: false });
    this.diary.write('kill', { id: p.id, by, at: xy(p), enemy: false });
  }

  private hitEnemy(e: Enemy, by: number, lethal = false) {
    if (!e.alive) return;
    if (!lethal && e.armor > 0) {
      e.armor--;
      this.events.add({ e: 'armor', x: e.x, y: e.y });
      return;
    }
    e.alive = false;
    e.vx = 0; e.vy = 0;
    const color = G.TIERS[e.tier].color;
    this.marks.push({ x: e.x, y: e.y, color });
    if (!this.isEnemyId(by)) {
      const killer = this.seats.find(by);
      if (killer) killer.kills++;
    }
    this.events.must({ e: 'kill', x: e.x, y: e.y, color, by, enemy: true });
    this.diary.write('kill', { id: e.id, tier: e.tier, by, at: xy(e), enemy: true });
  }

  private checkOutcome() {
    const alivePlayers = this.seats.list.filter(p => p.alive);
    if (this.isCampaign()) {
      const aliveEnemies = this.enemies.filter(e => e.alive);
      if (aliveEnemies.length === 0) {
        this.phase.enter('clear', G.CLEAR_TIME);
        this.events.must({ e: 'clear' });
        this.diary.write('clear', { mission: this.mission, won: true });
        return;
      }
      if (alivePlayers.length === 0) {
        if (this.lives < 99) this.lives = Math.max(0, this.lives - 1);
        this.phase.enter('retry', G.RETRY_TIME);
        this.events.must({ e: 'fail' });
        this.diary.write('clear', { mission: this.mission, won: false, lives: this.lives });
      }
    } else {
      if (alivePlayers.length <= 1) {
        if (alivePlayers.length === 1) alivePlayers[0].wins++;
        this.phase.enter('clear', G.CLEAR_TIME);
        this.events.must({ e: 'clear' });
        this.diary.write('clear', { round: this.mission, winner: alivePlayers[0]?.id ?? 0 });
      }
    }
  }

  /** The recordings keep the result to themselves, then the lobby has its music back. */
  private lobbyMusicNext() { endMusic(this.ctx, 'tanks', { fanfare: G.OVER_TIME }); }

  private who(s: Seat) { return who(s.id, this.seats.name(s.id)); }

  private end() {
    this.result = this.headline();
    this.diary.end({
      result: this.result,
      mission: this.mission,
      won: this.won,
      players: this.seats.list.map(s => ({ ...this.who(s), kills: s.kills, wins: s.wins })),
    });
  }

  journal() { return this.diary.text(); }

  private headline(): string {
    if (this.isCampaign()) {
      const totalKills = this.seats.list.reduce((sum, s) => sum + s.kills, 0);
      if (this.won) return `Campaign cleared! ${plural(totalKills, 'tank')} destroyed.`;
      return `Reached Mission ${this.mission} (${plural(totalKills, 'tank')} destroyed)`;
    }
    const top = leaders(this.seats.list, s => s.wins, s => s.kills);
    if (!top.length || (top[0].wins === 0 && top[0].kills === 0)) return 'Draw!';
    return outcome(top.map(s => this.seats.name(s.id)));
  }

  view(): G.View {
    const allInvis = this.mod() === 8;
    const blocks: G.BlockView[] = [];
    for (const b of this.grid.values()) blocks.push(b.tp ? { c: b.c, r: b.r, t: b.t, h: b.h, tp: b.tp } : { c: b.c, r: b.r, t: b.t, h: b.h });
    const players: G.PlayerView[] = [...this.seats.list].sort(byId).map(p => ({
      id: p.id,
      color: p.color,
      x: round(p.x, 100),
      y: round(p.y, 100),
      body: round(p.body, 100),
      turret: round(p.turret, 100),
      vx: round(p.vx, 100),
      vy: round(p.vy, 100),
      alive: p.alive,
      kills: p.kills,
      wins: p.wins,
      shells: this.countShells(p.id),
      mines: this.countMines(p.id),
      armor: p.armor,
      recoil: round(p.recoil, 100),
    }));
    const enemies: G.EnemyView[] = this.enemies.map(e => ({
      id: e.id,
      tier: e.tier,
      x: round(e.x, 100),
      y: round(e.y, 100),
      body: round(e.body, 100),
      turret: round(e.turret, 100),
      alive: e.alive,
      invisible: allInvis || G.TIERS[e.tier].invisible,
      canLayTread: !allInvis && G.TIERS[e.tier].canLayTread,
      reveal: round(e.reveal, 100),
      armor: e.armor,
      recoil: round(e.recoil, 100),
    }));
    const shells: G.ShellView[] = this.shells.map(s => ({
      id: s.id,
      x: round(s.x, 100),
      y: round(s.y, 100),
      vx: round(s.vx, 100),
      vy: round(s.vy, 100),
      kind: s.kind,
      bounces: s.bounces,
      homing: !!s.homing,
      owner: s.owner,
    }));
    const mines: G.MineView[] = this.mines.map(m => ({
      id: m.id,
      x: round(m.x, 100),
      y: round(m.y, 100),
      timer: round(m.timer, 100),
      max: m.max,
      hot: m.hot,
      owner: m.owner,
    }));
    const marks: G.MarkView[] = this.marks.map(mk => ({ x: round(mk.x, 100), y: round(mk.y, 100), color: mk.color }));

    return {
      time: round(this.time),
      clock: round(this.ctx.music.now()),
      phase: this.phase.name,
      left: round(this.phase.left, 100),
      mode: this.ctx.settings.mode,
      mission: this.mission,
      total: this.totalStages(),
      title: this.title,
      lives: this.lives,
      enemiesLeft: this.enemies.filter(e => e.alive).length,
      won: this.won,
      winner: this.winner,
      blocks,
      players,
      enemies,
      shells,
      mines,
      marks,
      events: this.events.take(),
    };
  }

  viewFor(id: number): G.Own {
    return { ack: this.seats.find(id)?.inbox.ack ?? 0 };
  }
}

export const tanksRebirth = G.GAME.server({ input: read, start: ctx => new TanksRebirthMatch(ctx) });
