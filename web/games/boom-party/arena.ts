// The board as it is played on. What moves is drawn over again every frame, on top of what stands still (ground.ts).
import { INK, paintBadge, paintBlast, paintBomb, paintGhost, paintGhostBomb, paintTank } from './board.ts';
import type { Field, Seen, SeenPlayer } from './field.ts';
import { Ground } from './ground.ts';
import type { OwnTank } from './own-tank.ts';
import {
  BLINK,
  LOB_FLIGHT,
  LOB_FUSE,
  SHOT_RADIUS,
  SHOT_RELOAD,
  type Flight,
  type Input,
  type LobView,
  type PlayerView,
  type Settings,
  type Vec,
} from './rules.ts';
import { DELAY, Shots } from './shots.ts';
import { COLORS } from '../../shared/protocol.ts';
import { pen, shade } from '../../shared/client/draw.ts';
import { replaying } from '../../shared/client/replay.ts';
import { Timeline } from '../../shared/client/timeline.ts';
import { Particles, Shake } from '../../kit/canvas/fx.ts';
import { still } from '../../kit/canvas/motion.ts';
import { glideAngle, mixAngle, mixPoint } from '../../kit/canvas/smooth.ts';
import { Stage } from '../../kit/canvas/stage.ts';
import { labelAt } from '../../kit/canvas/text.ts';
import { View, fitWorld, scaled, within } from '../../kit/canvas/view.ts';
import type { Context } from '../../kit/game.ts';
import { aimAngle, type Aim } from '../../kit/input/actions.ts';
import { device } from '../../kit/input/device.ts';
import { pointIn } from '../../kit/input/pointer.ts';
import { el } from '../../kit/ui/dom.ts';

const TOUCH_CELL = 14; // page pixels a square keeps on a touch screen; if the map won't fit, the view follows the tank
const EDGE = 2.2; // squares kept around the map, for the rim
const AHEAD = 0.1; // how long other tanks keep going past the newest view, when the next is later still
const TURNING = 1 / 0.035; // how quickly a hull turns to where it is heading
const AWAY = 1; // seconds without a frame after which the page must have been out of sight
const BLAST_FADE = 0.4; // seconds a blast takes to fade out
const NAME = 0.48; // a name's height in squares

const RED = '#e2402b';
const BRICK_DUST = '#a97a3e';
const SHIELD = '#8fe3ff';
const TARGET = '#ff4d3d';

/** Someone's tank or ghost as it is to be drawn. */
type Pose = { x: number; y: number; angle: number; aim: number };
type Frame = { now: number; dt: number; part: number; own: Vec | null; color: number | undefined };

export class Arena {
  readonly canvas: HTMLCanvasElement;
  readonly shots: Shots;
  /** Where the gun is pointed. Kept in page pixels, so the turret stays on the cursor while the tank drives. */
  pointing: Aim = { cursor: null, way: null, released: false };
  private latest: Seen | null = null;
  /** Where the board is drawn, without the shake. */
  private eye = new View(1, 0, 0);
  /** Which way each hull was last drawn facing, and when. */
  private readonly hulls = new Map<number, { angle: number; at: number }>();
  private booms: { cells: number[]; at: number }[] = [];
  private readonly shake = new Shake();
  private readonly bits = new Particles({ max: 400, calm: 3 });
  private readonly timeline = new Timeline<Seen>();
  private readonly stage: Stage;
  private readonly ground = new Ground();
  /** When the last frame was drawn. */
  private last = 0;
  private readonly pen: ReturnType<typeof pen>;
  private readonly ctx: Context<Settings, Input>;
  private readonly settings: Settings;
  private readonly field: Field;
  private readonly own: OwnTank;

  constructor(ctx: Context<Settings, Input>, settings: Settings, field: Field, own: OwnTank) {
    this.ctx = ctx;
    this.settings = settings;
    this.field = field;
    this.own = own;
    this.shots = new Shots(field, this.timeline);
    const board = el('div', 'board');
    this.stage = new Stage(board, 'Game board');
    this.canvas = this.stage.cv;
    this.pen = pen(this.stage.g);
    if (settings.turrets && !ctx.spectating) this.canvas.style.cursor = 'crosshair';
    ctx.stage.append(board);
    ctx.signal.addEventListener('abort', () => this.ground.close());
  }

  show(seen: Seen, now: number) {
    this.latest = seen;
    this.timeline.push(seen, now);
  }

  boom(cells: number[], bricks: number[], now: number) {
    if (!replaying()) this.booms.push({ cells, at: now });
    this.shake.hit(0.25);
    for (const c of bricks)
      this.bits.burst(this.field.grid.center(c), 6, [BRICK_DUST], { speed: 4, r: 0.15, life: 0.75 });
  }

  /** The angle from a spot on the map to where the gun is pointed, if it is pointed anywhere. */
  aimFrom(from: Vec) {
    const { canvas, eye } = this;
    return aimAngle(this.pointing, from, p => eye.world(pointIn(canvas, { clientX: p.x, clientY: p.y })));
  }

  frame(now: number, dt: number, part: number) {
    const { latest, stage, ground } = this;
    if (!stage.begin() || !latest || !this.field.map.length) return;
    const color = this.ctx.players().find(p => p.id === this.ctx.myId)?.color;
    const frame: Frame = { now, dt, part, own: this.own.drawnAt(part), color };
    this.eye = this.camera(frame.own);
    const shake = this.shake.step(dt, this.eye.k * 0.8);
    const off = { x: Math.round(shake.x), y: Math.round(shake.y) };
    this.eye.apply(stage.g, off);

    // Not every browser says so when it has thrown away what was on a canvas of a page out of sight.
    if (now - this.last > AWAY) ground.forget();
    this.last = now;
    const { grid, map } = this.field;
    ground.drawFloor(stage.g, this.eye, off, grid);
    this.drawDanger(latest, frame);
    ground.drawWalls(stage.g, this.eye, off, grid, map);
    this.drawBooms(now);
    this.drawBits(dt);
    this.drawBombs(latest);
    this.drawShots(frame);
    this.drawTanks(latest, frame);
    for (const l of latest.lobs) this.drawLob(l, now);
    this.drawLobTarget(latest);
  }

  /** All of the map, or on a touch screen it won't fit, the part around your tank. */
  private camera(own: Vec | null) {
    const { stage } = this;
    const { W, H } = this.field.grid;
    const px = scaled(this.ctx.covered(this.canvas), stage.dpr);
    const whole = fitWorld(stage, { x: 0, y: 0, w: W, h: H }, { room: EDGE, px });
    // Ghosts and onlookers always see the whole map: lobs can land anywhere on it.
    const focus = own && this.own.life === 'alive' ? own : null;
    if (!focus || device() !== 'touch') return whole;
    const k = Math.max(whole.k, TOUCH_CELL * stage.dpr);
    const mid = within(focus, stage, k, { x: -EDGE, y: -EDGE, w: W + EDGE * 2, h: H + EDGE * 2 });
    // In whole pixels, so that the ground can be moved about without being painted again.
    return new View(k, Math.round(stage.w / 2 - mid.x * k), Math.round(stage.h / 2 - mid.y * k));
  }

  /** Squares about to be blasted get red stripes that darken as the fuse runs down. */
  private drawDanger(seen: Seen, { now, color }: Frame) {
    const { g } = this.stage;
    const { grid, map } = this.field;
    const team = this.settings.teams ? seen.players.find(p => p.id === this.ctx.myId)?.team : undefined;
    const slide = still() ? 0 : (now * 0.3) % 0.25;
    for (const b of seen.bombs) {
      const harmless = !this.settings.friendly && (b.team ? team === b.team : b.color === color);
      for (const c of grid.blast(map, b.cell, b.range).cells) {
        const x = c % grid.W;
        const y = Math.floor(c / grid.W);
        g.save();
        g.beginPath();
        g.rect(x, y, 1, 1);
        g.clip();
        g.globalAlpha = 0.35 + (1 - b.fuse / this.settings.fuse) * 0.6;
        g.fillStyle = RED;
        if (harmless) {
          g.globalAlpha *= 0.4;
          g.fillStyle = COLORS[b.color];
        }
        for (let i = -6; i < 6; i++) {
          const left = x + i * 0.25 + slide;
          g.beginPath();
          g.moveTo(left, y);
          g.lineTo(left + 0.12, y);
          g.lineTo(left + 1.12, y + 1);
          g.lineTo(left + 1, y + 1);
          g.fill();
        }
        g.restore();
      }
    }
  }

  private drawBooms(now: number) {
    this.booms = this.booms.filter(b => now - b.at < BLAST_FADE);
    for (const b of this.booms) {
      const strength = 1 - (now - b.at) / BLAST_FADE;
      for (const c of b.cells) paintBlast(this.pen, this.field.grid.center(c), 0.5 * (0.6 + strength * 0.4), strength);
    }
  }

  private drawBits(dt: number) {
    const { g } = this.stage;
    this.bits.step(dt);
    for (const b of this.bits.bits) {
      g.globalAlpha = Particles.look(b).a;
      this.pen.box(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2, b.c);
    }
    g.globalAlpha = 1;
  }

  private drawBombs(seen: Seen) {
    const { g } = this.stage;
    for (const b of seen.bombs) {
      const p = this.field.grid.center(b.cell);
      if (b.ghost) paintGhostBomb(g, p, b.fuse, b.color);
      else paintBomb(g, p, b.fuse, this.settings.fuse, b.color);
    }
  }

  private drawShots({ now, dt, part, own, color }: Frame) {
    const from = own && this.own.life === 'alive' ? own : null;
    this.shots.draw({ time: this.timeline.time(now), dt, part, from, color: color ?? 0 }, this.paintShot);
  }

  private readonly paintShot = (s: Flight, color: number) => {
    const { line, disc } = this.pen;
    line(s.x - s.vx * 0.02, s.y - s.vy * 0.02, s.x, s.y, COLORS[color] + '88', 0.1);
    disc(s.x, s.y, SHOT_RADIUS + 0.04, INK);
    disc(s.x, s.y, SHOT_RADIUS, shade(COLORS[color], 0.4));
  };

  /** Others are drawn as they were a moment ago, including when they die, so a shot reaches them before they go. */
  private drawTanks(seen: Seen, frame: Frame) {
    const { now, dt } = frame;
    const past = this.timeline.at(now, DELAY, AHEAD);
    const t = this.timeline.time(now) - DELAY;
    this.own.off.fade(dt);
    for (const p of seen.players) {
      if (p.id === this.ctx.myId) {
        this.drawOwn(p, frame);
        continue;
      }
      const a = past.a.players.find(q => q.id === p.id) ?? p;
      const b = past.b.players.find(q => q.id === p.id) ?? a;
      if (a.life === 'spectator' || a.life === 'dying') continue;
      const jumped = a.life !== b.life || Math.hypot(a.x - b.x, a.y - b.y) > 2;
      const f = jumped ? 0 : past.f;
      const at = mixPoint(a, b, f);
      const reload = reloadAt(a.reload - (t - past.a.time), b.reload + past.b.time - t);
      const angle = this.hull(p.id, (jumped ? a : b).angle, a.life === 'alive', frame);
      const aim = mixAngle(a.aim, b.aim, f);
      this.drawPlayer({ ...p, life: a.life, reload }, { x: at.x, y: at.y, angle, aim }, now);
    }
  }

  private drawOwn(p: SeenPlayer, frame: Frame) {
    const { own } = frame;
    const { body, reload } = this.own;
    if (!own || !body) return;
    const alive = p.life === 'alive';
    const angle = this.hull(p.id, body.angle, alive, frame);
    const aim = (alive ? this.aimFrom(body) : null) ?? body.angle;
    this.drawPlayer({ ...p, reload }, { x: own.x, y: own.y, angle, aim }, frame.now);
  }

  /** Hull angles turn quickly rather than snap. Ghosts and tanks that just showed up snap. */
  private hull(id: number, angle: number, smooth: boolean, { now, dt }: Frame) {
    const last = this.hulls.get(id);
    const shown = smooth && last && now - last.at < 0.2 ? glideAngle(last.angle, angle, TURNING, dt) : angle;
    this.hulls.set(id, { angle: shown, at: now });
    return shown;
  }

  private drawPlayer(p: SeenPlayer, { x, y, angle, aim }: Pose, now: number) {
    const { stage, eye } = this;
    const { g, dpr } = stage;
    const { disc, ring } = this.pen;
    const ghost = p.life === 'ghost';
    g.save();
    g.translate(x, y + (ghost ? Math.sin(now * 3 + p.id) * 0.08 : 0));
    if (ghost) paintGhost(g, p, angle, now);
    else paintTank(g, p, angle, this.settings.turrets ? aim : null, p.id === this.ctx.myId);
    g.globalAlpha = p.connected ? 1 : 0.5;
    if (p.shield > 0) {
      const blinking = p.shield < BLINK && Math.floor(now * 8) % 2;
      disc(0, 0, 0.6, SHIELD + '33');
      ring(0, 0, 0.6, blinking ? SHIELD + '44' : SHIELD, 0.06);
    }
    const min = device() === 'touch' ? 9 * dpr : 12;
    const em = Math.max(NAME, min / eye.k);
    if (p.team) {
      // Centre the symbol over the name so a long name cannot push it off the edge.
      paintBadge(g, p.team, 0, -0.55 - 1.39 * em, em);
    }
    labelAt(g, p.name, 0, -0.55, NAME, {
      font: 'Courier Prime',
      edge: INK,
      thick: 4 / Math.max(min, eye.k * NAME),
      min,
      base: 'alphabetic',
    });
    g.restore();
  }

  /** A lob on its way, and the square it will land on. */
  private drawLob(l: LobView, now: number) {
    const { g } = this.stage;
    const to = this.field.grid.center(l.cell);
    const along = 1 - l.left / LOB_FLIGHT;
    const height = Math.sin(along * Math.PI);
    g.save();
    g.shadowColor = TARGET;
    g.shadowBlur = 0.14 * this.eye.k;
    g.setLineDash([0.16, 0.1]);
    g.lineDashOffset = still() ? 0 : -now * 0.5;
    this.pen.ring(to.x, to.y, 0.36, TARGET, 0.05);
    this.pen.disc(to.x, to.y, 0.05, TARGET);
    g.restore();
    const at = {
      x: l.from.x + (to.x - l.from.x) * along,
      y: l.from.y + (to.y - l.from.y) * along - height * 2,
    };
    paintGhostBomb(g, at, LOB_FUSE, l.color, 1 + height * 0.5);
  }

  /** Where the lob you are charging would land. */
  private drawLobTarget(seen: Seen) {
    const { g } = this.stage;
    const { grid, map } = this.field;
    const { body } = this.own;
    const me: PlayerView | undefined = seen.players.find(p => p.id === this.ctx.myId);
    if (me?.life !== 'ghost' || !me.charge || !body) return;
    const cell = grid.lobTarget(body, me.charge, map);
    if (cell < 0) return;
    const p = grid.center(cell);
    g.setLineDash([0.1, 0.08]);
    this.pen.ring(p.x, p.y, 0.38, '#fff', 0.06);
    g.setLineDash([]);
    this.pen.disc(p.x, p.y, 0.05, '#fff');
  }
}

/**
 * Reload runs down steadily except when it fires, so it can be worked out for any moment between two views: from the
 * one after it, or if it fired in between, from the one before.
 */
function reloadAt(before: number, after: number) {
  return Math.max(0, after > SHOT_RELOAD ? before : after);
}
