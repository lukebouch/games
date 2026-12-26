// Players for tests and trying things out. Never part of a real match.
import { BEHIND, SOLO, specOf } from './rules.ts';
import { FIRE, IDLE, RELOAD, pack, tidy, type Control } from './protocol.ts';
import { eyeOf, type Body } from '../../engine/body.ts';
import { sees } from '../../engine/world.ts';
import { nodeAt, Walker, type Nav } from '../../engine/nav.ts';
import type { PaintballMatch, Player } from './match.ts';

/** Call tick() once before each tick of the match. */
export class Bot {
  readonly id: number;
  seq = 0;
  /** Ticks an enemy has been in view, and how many have been in all. */
  aware = 0;
  sightings = 0;
  private readonly walker: Walker;
  private life = -1;
  private foe = 0;
  /** How far off they aim, across and up, and which way they step while they fight. */
  private wild = 0;
  private tall = 0;
  private strafe = 0;
  /** Ticks until they look about again, and until they go somewhere else. */
  private think = 0;
  private until = 0;
  private readonly match: PaintballMatch;
  private readonly rnd: () => number;
  private readonly skill: number;
  constructor(match: PaintballMatch, id: number, nav: Nav, rnd: () => number = Math.random, skill = 0.5) {
    this.match = match;
    this.id = id;
    this.walker = new Walker(nav);
    this.rnd = rnd;
    this.skill = skill;
  }
  tick() {
    const k = this.decide();
    this.match.input(this.id, { a: 'run', k: [pack(++this.seq, k)] });
  }
  /** A new connection. */
  restart() {
    this.seq = 0;
  }

  private enemies(me: Player) {
    return this.match.players.filter(p => p.alive && p !== me && (p.team !== me.team || p.team === SOLO));
  }
  private sees(me: Player, o: Player) {
    return sees(this.match.world, me.body.x, eyeOf(me.body), me.body.z, o.body.x, o.body.y + 1, o.body.z);
  }
  decide(): Control {
    const m = this.match;
    const me = m.find(this.id);
    if (!me?.alive || !m.phase.is('play')) return IDLE;
    if (me.life !== this.life) {
      this.life = me.life;
      this.foe = this.aware = this.until = 0;
      this.walker.ways = [];
    }
    if (--this.think <= 0) this.look(me);
    const foe = m.players.find(p => p.id === this.foe && p.alive);
    return foe ? this.fight(me, foe.body) : this.wander(me);
  }
  /** Picks whoever is nearest of those in view, and how badly to aim at them. */
  private look(me: Player) {
    this.think = 10;
    const off = ({ body }: Player) => Math.hypot(body.x - me.body.x, body.z - me.body.z);
    const was = this.foe;
    const seen = this.enemies(me)
      .filter(o => this.sees(me, o))
      .sort((a, b) => off(a) - off(b))[0];
    this.foe = seen?.id ?? 0;
    if (this.foe && this.foe !== was) {
      this.sightings++;
      this.aware = 0;
    }
    const error = 0.09 * (1 - this.skill);
    this.wild = (this.rnd() - 0.5) * 2 * error;
    this.tall = (this.rnd() - 0.5) * 2 * error;
    this.strafe = Math.floor(this.rnd() * 3) - 1;
  }
  /** Leads them, and allows for the drop and for being tested against where they were. */
  private fight({ body, weapon }: Player, foe: Body): Control {
    const { speed, gravity } = specOf(weapon.gun);
    const x = foe.x - body.x;
    const z = foe.z - body.z;
    const t = Math.hypot(x, z) / speed;
    const lead = t - BEHIND;
    const dx = x + foe.vx * lead;
    const dz = z + foe.vz * lead;
    const dy = foe.y + 1 - eyeOf(body) + (gravity * t * t) / 2;
    const isReady = ++this.aware > 12;
    return tidy({
      b: isReady ? FIRE : 0,
      side: this.strafe,
      fwd: 0,
      yaw: Math.atan2(-dx, -dz) + this.wild,
      pitch: Math.atan2(dy, Math.hypot(dx, dz)) + this.tall,
    });
  }
  /** Goes to where an enemy is, or the hill. */
  private wander(me: Player): Control {
    const { walker } = this;
    if (walker.arrived || !walker.ways.length || --this.until <= 0) {
      this.until = 180;
      const enemies = this.enemies(me);
      const enemy = enemies[Math.floor(this.rnd() * enemies.length)];
      const { x, y, z } = this.match.onHill ? this.match.world.zone : (enemy?.body ?? { x: 0, y: 0, z: 0 });
      if (!walker.goTo(me.body, nodeAt(walker.nav, x, y, z))) walker.go(me.body, 0, 0, 0);
    }
    const k = walker.control(me.body);
    return this.rnd() < 0.01 && me.weapon.ammo < 8 ? { ...k, b: k.b | RELOAD } : k;
  }
}
