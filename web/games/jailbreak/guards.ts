import { sees } from './aim.ts';
import { GUARD_POSTS, WARDEN_AT, blocks, inArena, pastLine, type Spot } from './level.ts';
import { toward, turn, type Paths, type Walker } from './paths.ts';
import { RADIUS, apart, giveWay, push } from './physics.ts';
import { GUARD, WARDEN, type Guard as SeenGuard, type Settings } from './rules.ts';
import { hurt, type Happenings, type Seat } from './seat.ts';
import { TICK } from '../../shared/protocol.ts';
import type { ServerContext } from '../../kit/game.ts';
import { shift } from '../../kit/match/music.ts';

/** `rest` is how long until the next swing, `wind` how much is left of winding this one up, out of `windOf`. */
type Guard = SeenGuard & Walker & { post: Spot; rest: number; windOf: number };
type Prison = { ctx: ServerContext<Settings>; events: Happenings; paths: Paths };

const kindOf = (g: Guard) => (g.warden ? WARDEN : GUARD);
/** Down to a third of his health, the Warden is quicker. */
const furious = (g: Guard) => g.warden && g.hp < g.max / 3;
/** What every guard faces at his post: down the way inmates come. */
const POST_FACE = -Math.PI / 2;

/** The guards past the red line, and the Warden in his room. */
export class Guards {
  list: Guard[];
  /** The fight with the Warden has begun. */
  boss = false;
  /** The Warden has been beaten, so everyone gets an escape key. */
  freed = false;
  private prison: Prison;

  /** `people` make the Warden tougher. */
  constructor(prison: Prison, people: number) {
    this.prison = prison;
    const { guards } = prison.ctx.settings;
    const hp = Math.round(GUARD.hp * guards);
    const wardenHp = Math.round(WARDEN.hp * guards * (1 + 0.5 * (Math.max(1, people) - 1)));
    this.list = [
      ...GUARD_POSTS.map((post, i) => newGuard(i + 1, false, post, hp)),
      newGuard(GUARD_POSTS.length + 1, true, WARDEN_AT, wardenHp),
    ];
  }

  /** An inmate's swing landed on a guard. */
  struck(g: Guard, by: Seat, n: number) {
    g.hp -= n;
    if (g.state === 'post') g.state = 'chase';
    const d = apart(g, by) || 1;
    const knock = g.warden ? 0.15 : 0.5;
    g.x += ((g.x - by.x) / d) * knock;
    g.y += ((g.y - by.y) / d) * knock;
    this.prison.events.add({ e: 'hit', id: g.id, x: g.x, y: g.y, n });
    if (g.hp <= 0) this.fell(g, by);
  }
  /** Down for good. */
  fell(g: Guard, by: Seat) {
    Object.assign(g, { hp: 0, state: 'down', wind: 0, moving: false });
    by.kills++;
    this.prison.events.must({ e: 'fell', id: g.id, x: g.x, y: g.y, warden: g.warden });
    if (g.warden) this.freed = true;
  }

  /** `up` is every inmate on their feet. */
  move(up: readonly Seat[]) {
    const walls = blocks(4);
    for (const g of this.list) {
      g.moving = false;
      if (g.state === 'down') continue;
      this.act(g, up);
      push(g, kindOf(g).r, walls);
    }
    this.spread(up);
  }
  private act(g: Guard, up: readonly Seat[]) {
    const target = nearest(g, up);
    g.rest -= TICK;
    if (g.warden && target && !this.boss) this.startFight(g);
    if (g.wind > 0) {
      if (target) g.face = turn(g.face, toward(g, target), TICK * (g.warden ? 2 : 4));
      if ((g.wind -= TICK) <= 0) this.slam(g, up);
    } else if (target) {
      this.chase(g, target);
    } else {
      this.goHome(g);
    }
  }
  private startFight(warden: Guard) {
    this.boss = true;
    this.prison.events.must({ e: 'boss', x: warden.x, y: warden.y });
    shift(this.prison.ctx, 'hurry', ['battle']);
  }
  private chase(g: Guard, target: Spot) {
    const { reach, speed, wind } = kindOf(g);
    g.state = 'chase';
    if (apart(g, target) > reach * 0.85 + RADIUS) {
      this.prison.paths.walk(g, target, speed * (furious(g) ? 1.35 : 1));
      return;
    }
    g.face = toward(g, target);
    if (g.rest <= 0) g.wind = g.windOf = wind;
  }
  private goHome(g: Guard) {
    g.state = 'post';
    if (apart(g, g.post) > 0.3) this.prison.paths.walk(g, g.post, kindOf(g).speed * 0.6);
    else g.face = turn(g.face, POST_FACE, TICK * 4);
  }
  /** The swing comes down on everyone near enough: all round the Warden, but only in front of a guard. */
  private slam(g: Guard, up: readonly Seat[]) {
    const { rest, reach, hit } = kindOf(g);
    const { ctx, events } = this.prison;
    g.wind = 0;
    g.rest = rest * (furious(g) ? 0.65 : 1);
    events.add({ e: 'slam', id: g.id, x: g.x, y: g.y, warden: g.warden });
    const facing = { x: Math.sin(g.face), y: Math.cos(g.face) };
    for (const s of up) {
      const dx = s.x - g.x;
      const dy = s.y - g.y;
      const d = Math.hypot(dx, dy);
      if (d > reach + RADIUS + 0.2) continue;
      if (!g.warden && d > 0.3 && (dx * facing.x + dy * facing.y) / d < 0.2) continue;
      if (sees(g, s)) hurt(s, { n: hit * ctx.settings.guards, from: g, knock: g.warden ? 9 : 5 }, events);
    }
  }
  /** Guards keep out of each other and of inmates. */
  private spread(up: readonly Seat[]) {
    const walls = blocks(4);
    const standing = this.list.filter(g => g.state !== 'down');
    for (let i = 0; i < standing.length; i++) {
      const g = standing[i];
      const { r } = kindOf(g);
      for (let j = i + 1; j < standing.length; j++) giveWay(g, standing[j], r + kindOf(standing[j]).r);
      for (const s of up) backOff(g, s, r + RADIUS);
      push(g, r, walls);
    }
  }
}

function newGuard(id: number, warden: boolean, post: Spot, hp: number): Guard {
  return {
    id,
    warden,
    ...post,
    face: POST_FACE,
    state: 'post',
    hp,
    max: hp,
    wind: 0,
    moving: false,
    post,
    rest: 0,
    windOf: 0,
    way: null,
    wayAt: 0,
  };
}
/**
 * Guards come for anyone past the red line, and stay out of the Warden's room: he fights without them, against however
 * many come.
 */
function nearest(g: Guard, up: readonly Seat[]) {
  const near = up.filter(g.warden ? inArena : pastLine);
  return near.length ? near.reduce((a, b) => (apart(g, b) < apart(g, a) ? b : a)) : null;
}
/** Moves a guard, and only him, until he is `least` from an inmate. */
function backOff(g: Guard, s: Spot, least: number) {
  const d = apart(g, s);
  if (d >= least) return;
  const nx = d ? (g.x - s.x) / d : 1;
  const ny = d ? (g.y - s.y) / d : 0;
  g.x += nx * (least - d);
  g.y += ny * (least - d);
}
