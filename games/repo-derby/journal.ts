// Everything that happens in a match, written down as it goes, to work out afterwards how it went and above all how robots drove.
// The shared Journal does the writing; this says what is worth writing in Repo Derby.
import * as G from './rules.ts';
import * as P from './physics.ts';
import { tracks } from './tracks/index.ts';
import { Journal, r1, r2 } from '../../kit/match/journal.ts';
import { TICK } from '../../shared/protocol.ts';
import { isRobot } from '../../kit/robots.ts';
import type { DerbyMatch, Player } from './match.ts';

/** Ticks between lines of where everyone is, and between looks at whether a robot has changed its mind. */
const EVERY = Math.round(0.5 / TICK), MIND = Math.round(0.25 / TICK);
/** Happenings too common to write down one by one: they are only counted, in `at` lines. */
const COUNTED = { bump: 'bumps', scrape: 'scrapes', burn: 'burns', strip: 'strips' } as const;
/** Happenings each written as a line, and what they mean. */
const HAPPENINGS = {
  fire: 'id fired its hook. far is metres from them to the wreck.',
  miss: 'id\'s hook missed, or its line was let go of.',
  line: 'id\'s hook caught the wreck while by had it, and is prising it off them.',
  snap: 'id\'s line snapped before it prised the wreck off.',
  hook: 'id hooked the loose wreck.',
  steal: 'id prised the wreck off by.',
  loose: 'id lost the wreck: it came loose (robbed of it, a post, a magnet, or they left). Their lap so far is cut to what they keep.',
  lap: 'id towed the wreck a whole lap.',
  wham: 'The wreck, swung by by, flattened id.',
  post: 'id hit a post hard. If they were towing, the wreck came loose.',
  magnet: 'A crane\'s magnet took the wreck off id, or knocked id about.',
  drop: 'The wreck landed hard. by 1: nobody was near it, so it was lifted to where someone would be.',
  rescue: 'id was stuck too long and was put back on the road.',
} as const;
type Happening = keyof typeof HAPPENINGS;

const LEGEND = {
  about: 'One Repo Derby match: tow trucks fight over one wreck, and only laps towed with it count. Ground positions are metres, x and y, with z up. Along the road, s is metres round the lap from the start line, and off is metres right of the middle of the road. Speeds are metres a second. Robots have negative ids.',
  match: 'This line: the track, its length and half-width, the settings, and who drove. color is the truck\'s colour number.',
  phase: 'The match moved on: grid (lined up, counting down), race, or over (the standings are up). left is seconds of it.',
  last: 'Time ran out with holder towing the wreck: they may finish this lap, for at most 30 seconds, as long as they hold on.',
  at: 'Every half second: the wreck (where, who has it, seconds it can\'t be taken, seconds lying loose) and every truck: where (x, y), speed, laps, tow (metres towed of this lap), and only when so: hook (in flight), tug (prising the wreck off someone), stun, drift, air, stuck, ghost (touching nobody), cool (seconds until it can fire again), parked (off the road, its person gone), and for robots what they are about. bumps, scrapes, burns (drift boosts) and strips (gas strips) are counts since the last such line. left is seconds of the phase.',
  mind: 'A robot changed what it is about. doing: tow (has the wreck), chase (the wreck is within 45 m ahead), yield (it is coming up behind: let it by, then go after it), reverse (backing off to line up with a loose wreck), unstick (backing out of being stuck) or drive (none of those). ahead is metres along the road to the wreck.',
  ...HAPPENINGS,
  join: 'Someone came in or back. robot: a robot took a seat. gone: the robot whose seat a person took.',
  leave: 'A person\'s connection dropped. They may come back; their truck is parked meanwhile, unless they are on the last haul.',
  remove: 'Someone left for good, or a robot gave up its seat.',
  end: 'The result, and everyone in standings order: laps, tow (of the next lap), hauled (metres towed in all), steals, whams (trucks flattened with the wreck), fires, misses, snaps, hooks (of the loose wreck), lost (times it came loose from them) and held (seconds towing it).',
};

type Tally = { fires: number; misses: number; snaps: number; hooks: number; lost: number; held: number };

export class DerbyJournal {
  private m: DerbyMatch;
  private log: Journal;
  /** Ticks since the match began. */
  private ticks = 0;
  /** Those written down as in the match. */
  private known = new Set<number>();
  /** What each robot was last written down as about. */
  private minds = new Map<number, string>();
  private counts = new Map<number, Partial<Record<(typeof COUNTED)[keyof typeof COUNTED], number>>>();
  private tallies = new Map<number, Tally>();
  private phase: G.Phase;
  private last = false;

  constructor(m: DerbyMatch) {
    this.m = m; this.phase = m.phase.name;
    const s = m.settings;
    this.log = new Journal(LEGEND, () => this.ticks, {
      track: tracks[m.index].name, length: r1(m.track.length), half: m.track.half,
      laps: s.laps, minutes: s.time, robots: s.bots, skill: ['Rusty', 'Decent', 'Ruthless'][s.skill], wreck: ['Light', 'Heavy', 'Enormous'][s.weight],
      keep: m.rules.keep, grip: s.grip, catchUp: m.rules.catchUp,
      players: m.players.list.map(p => this.who(p)),
    });
    for (const p of m.players.list) this.known.add(p.id);
  }

  private who(p: Player) { return { id: p.id, name: p.name || this.m.players.name(p.id), color: p.color, ...(p.bot && { robot: true }) }; }
  private tally(id: number) {
    let t = this.tallies.get(id);
    if (!t) this.tallies.set(id, t = { fires: 0, misses: 0, snaps: 0, hooks: 0, lost: 0, held: 0 });
    return t;
  }

  /** Something that happened on the road. */
  event(h: P.Hit) {
    if (h.e in COUNTED) {
      const k = COUNTED[h.e as keyof typeof COUNTED], c = this.counts.get(h.id) ?? {};
      c[k] = (c[k] ?? 0) + 1; this.counts.set(h.id, c);
      return;
    }
    if (!(h.e in HAPPENINGS)) return;
    const o = this.m.world.wreck, t = h.id ? this.tally(h.id) : null;
    if (t && h.e === 'fire') t.fires++;
    else if (t && h.e === 'miss') t.misses++;
    else if (t && h.e === 'snap') t.snaps++;
    else if (t && h.e === 'hook') t.hooks++;
    else if (t && h.e === 'loose') t.lost++;
    const b = this.m.players.find(h.id)?.truck;
    this.log.write(h.e as Happening, {
      id: h.id, ...(h.by !== undefined && { by: h.by }), at: [r1(h.x), r1(h.y)],
      ...(h.e === 'fire' && b && { far: r1(Math.hypot(o.x - b.x, o.y - b.y)) }),
      ...((h.e === 'lap' || h.e === 'loose') && b && { laps: b.laps, tow: r1(b.tow) }),
    });
  }

  /** Once a match tick, before anything in it. */
  tick() {
    const m = this.m, o = m.world.wreck;
    this.ticks++;
    if (this.log.ended) return;
    if (o.by) this.tally(o.by).held++;
    if (m.phase.name !== this.phase) { this.phase = m.phase.name; this.log.write('phase', { phase: this.phase, left: r1(m.phase.left) }); }
    if (m.last && !this.last) { this.last = true; this.log.write('last', { holder: o.by }); }
    if (this.ticks % MIND === 0) for (const p of m.players.robots) this.mind(p);
    if (this.ticks % EVERY === 0) this.where();
  }
  private mind(p: Player) {
    if (!p.bot || !p.truck.on || !this.m.phase.is('race')) return;
    const doing = p.bot.doing;
    if (this.minds.get(p.id) === doing) return;
    this.minds.set(p.id, doing);
    const b = p.truck, c = this.m.track;
    this.log.write('mind', { id: p.id, doing, ahead: r1(c.wrap(this.m.world.wreck.s - b.s)), s: r1(b.s), off: r1(b.off), v: r1(P.speed(b)), laps: b.laps });
  }
  private where() {
    const m = this.m, o = m.world.wreck;
    const trucks = m.players.list.map(({ id, truck: b, bot }) => {
      const counts = this.counts.get(id);
      if (!b.on) return { id, parked: true, laps: b.laps, tow: r1(b.tow) };
      return {
        id, at: [r1(b.x), r1(b.y)], s: r1(b.s), off: r1(b.off), v: r1(P.speed(b)), laps: b.laps, tow: r1(b.tow),
        ...(b.hook && { hook: true }), ...(b.tug && { tug: r2(b.tug) }), ...(b.stun > 0 && { stun: r2(b.stun) }), ...(b.drift && { drift: true }), ...(b.air && { air: true }),
        ...(b.stuck > 0 && { stuck: r2(b.stuck) }), ...(b.ghost && { ghost: true }), ...(b.cool && { cool: r2(b.cool) }),
        ...(bot && m.phase.is('race') && { doing: bot.doing }), ...counts,
      };
    });
    this.counts.clear();
    this.log.write('at', {
      phase: m.phase.name, left: r1(m.phase.left),
      wreck: { at: [r1(o.x), r1(o.y), r1(o.z)], s: r1(o.s), off: r1(o.off), v: r1(P.speed(o)), by: o.by, ...(o.grip > 0 && { grip: r1(o.grip) }), ...(!o.by && o.loose > 0 && { loose: r1(o.loose) }) },
      trucks,
    });
  }

  /** Someone came, went or came back. Robots that take seats are noticed by `seated`. */
  note(k: 'join' | 'leave' | 'remove', p: Player, gone?: Player) {
    if (k === 'join') this.known.add(p.id);
    if (k === 'remove') this.known.delete(p.id);
    this.log.write(k, { ...this.who(p), ...(gone && { gone: gone.id }) });
  }
  /** After robots have been seated: any new ones. */
  seated() { for (const p of this.m.players.list) if (isRobot(p.id) && !this.known.has(p.id)) this.note('join', p); }

  end(result: string) {
    if (this.log.ended) return;
    this.where();
    this.log.end({
      result,
      players: this.m.standings().map(p => {
        const { held, ...t } = this.tally(p.id), b = p.truck;
        return { ...this.who(p), laps: b.laps, tow: r1(b.tow), hauled: r1(b.hauled), steals: p.steals, whams: p.whams, ...t, held: r1(held * TICK) };
      }),
    });
  }

  text() { return this.log.text(); }
}
