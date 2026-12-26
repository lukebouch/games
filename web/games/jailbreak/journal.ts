// Everything that happens in a match, written down as it goes, to work out afterwards how it went and above all how
// robots played.
import * as G from './rules.ts';
import * as I from './items.ts';
import * as L from './level.ts';
import * as P from './physics.ts';
import { plan } from './robot.ts';
import { TICK } from '../../shared/protocol.ts';
import { r1, type Journal } from '../../kit/match/journal.ts';
import { Latest, Tallies, journalOf, who, xy as at } from '../../kit/match/diary.ts';
import { Events } from '../../kit/match/events.ts';
import { isRobot } from '../../kit/robots.ts';
import type { JailbreakMatch } from './match.ts';

/** Ticks between lines of where everyone is, and between looks at whether a robot has changed its mind. */
const EVERY = Math.round(1 / TICK);
const MIND = 6;

const LEGEND = {
  about:
    'One JailBreak match: inmates farm, trade, mine and fight their way out of prison, and the first to drive off in the getaway car wins. There is no clock: it goes on until someone escapes. Positions are metres, [x, y] seen from above: x across (0 to 60), y down the map. The prison is y 0 to 50, the Hall at the bottom; the way out is in its top wall, and past it (y below 0) are the road and the town, up to y -62. Robots have negative ids; guards and police have their own small ids.',
  match:
    'This line: the settings, who played (robot: a robot inmate), the guards (warden: the Warden) with their health and posts, and the police with their rounds.',
  at: 'Every second. inmates: where, room, hp (out of 20, two to a heart), held (the item in hand), level (best keycard, 4 the escape key), money ($), armor (bits: 1 chest, 2 legs, 4 boots, 8 disguise), dead (with seconds until back in the Hall), mining (seconds into an ore block), smelt (iron ore in a furnace), bot (a person whose connection is down, played by a robot meanwhile). guards: state (post, chase or down), hp, where (left out while one stands unhurt at its post). cops: state (patrol or chase), who they chase, where. ripe: crops ready to harvest, of 48. ores: ore blocks with ore in them.',
  has: 'What someone carries changed (looked at every second): item names and how many, and armor worn as on `at`. Only a new kind of item, one gone, or armor put on or off makes a line, not more or fewer of the same.',
  mind: "A robot (or someone played by one while their connection is down) changed what it is about. doing: sell (wheat or seeds to the Trader, once it has 48 wheat or 64 seeds), harvest (the nearest ripe crop, numbered 0 to 47 from the farm's top left, row by row), or wait (by the farm for wheat to ripen). wheat and seeds are what it carries then.",
  harvest: 'Someone harvested a crop with the hoe.',
  mined: 'Someone mined an ore block: coal, or iron ore.',
  smelt: "Iron ore went into a furnace (n), or someone's iron ingots are ready.",
  deal: 'A shop or inventory message to someone: a trade, a purchase, putting armor on or eating; ok false is a refusal (a refusal the same as their last is left out).',
  hit: "An inmate hit a guard: with what, how hard (n), and the guard's health left.",
  slam: 'A guard swung (whether or not it hit anyone).',
  hurt: "A guard's swing hurt an inmate: n is the health taken, after armor; hp what is left.",
  dead: 'An inmate was knocked out. They wake up in the Hall a few seconds later, keeping what they carry.',
  back: 'An inmate woke up in the Hall.',
  fell: 'A guard went down for good, and who did it. When the Warden does, everyone gets the escape key.',
  boss: "Someone came into the Warden's room for the first time, and the fight with him began.",
  key: 'Someone got the escape key.',
  spotted: 'A police officer saw someone out in town without a disguise and gave chase.',
  lost: 'A police officer lost whoever they were chasing.',
  busted: 'The police caught someone and sent them back to the Hall.',
  won: 'Someone drove off in the getaway car.',
  join: 'A person joined or came back. from: the robot whose seat they took over.',
  leave: "A person's connection dropped. A robot plays for them until they are back.",
  remove: 'A person left for good. to: the robot that took their seat, if any. Their totals so far.',
  end: "The result, who escaped, and everyone's totals: money, level, kills (guards downed), deaths, busts, harvests, ores mined.",
};

/** The match's events, each also told to whoever listens, those that would be dropped too. */
export class Told<E> extends Events<E> {
  hear: ((e: E) => void) | null = null;
  add(e: E) {
    this.hear?.(e);
    super.add(e);
  }
  must(...e: E[]) {
    for (const x of e) this.hear?.(x);
    super.must(...e);
  }
}

type Tally = { deaths: number; busts: number; harvests: number; mined: number };
const item = (n: number) => (n >= 0 ? I.ITEMS[n].name : '');

export class Diary {
  private j: Journal;
  private m: JailbreakMatch;
  private tallies = new Tallies<Tally>(() => ({ deaths: 0, busts: 0, harvests: 0, mined: 0 }));
  /** What each was last written down as carrying, doing, and refused. */
  private kept = new Latest();
  private minds = new Latest();
  private refused = new Map<number, string>();
  /** Everyone's name, as people who have left can't be asked theirs. */
  private names = new Map<number, string>();

  constructor(m: JailbreakMatch) {
    this.m = m;
    const s = m.settings;
    const label = (k: keyof typeof G.SETTINGS) => G.SETTINGS[k].options.find(([v]) => v === s[k])?.[1] ?? s[k];
    this.j = journalOf(LEGEND, m, {
      settings: { money: label('pay'), guards: label('guards'), robots: label('robots') },
      players: m.seats.list.map(p => this.who(p.id)),
      guards: m.guards.map(g => ({ id: g.id, ...(g.warden && { warden: true }), hp: g.max, at: at(g) })),
      cops: m.cops.map(c => ({ id: c.id, route: c.route.map(at) })),
    });
  }
  text() {
    return this.j.text();
  }
  page(from?: number) {
    return this.j.page(from);
  }
  private who(id: number) {
    const name = this.m.seats.name(id) || (this.names.get(id) ?? '');
    this.names.set(id, name);
    return who(id, name);
  }
  /** `seat` is whose seat it is now, if it has changed hands. */
  private totals(id: number, seat = id) {
    const s = this.m.seats.find(seat);
    return { ...this.who(id), ...(s && { money: s.money, level: s.level, kills: s.kills }), ...this.tallies.of(id) };
  }
  /** A seat changed hands, so what it did goes with it. */
  private moved(from: number, to: number) {
    for (const map of [this.tallies, this.kept, this.minds, this.refused] as Map<number, unknown>[]) {
      if (map.has(from)) {
        map.set(to, map.get(from));
        map.delete(from);
      }
    }
  }

  event(e: G.Event) {
    switch (e.e) {
      case 'swing':
      case 'hit':
        return;
      case 'harvest':
        this.tallies.of(e.id).harvests++;
        return this.j.write('harvest', { id: e.id, at: at(e) });
      case 'mined':
        this.tallies.of(e.id).mined++;
        return this.j.write('mined', { id: e.id, ore: e.text.includes('iron') ? 'iron' : 'coal', at: at(e) });
      case 'smelted':
        return this.j.write('smelt', { id: e.id, text: e.text });
      case 'deal': {
        if (!e.ok && this.refused.get(e.id) === e.text) return;
        this.refused.set(e.id, e.ok ? '' : e.text);
        return this.j.write('deal', { id: e.id, ok: e.ok, text: e.text });
      }
      case 'slam':
        return this.j.write('slam', { guard: e.id, at: at(e) });
      case 'hurt':
        return this.j.write('hurt', { id: e.id, n: e.n, hp: this.m.seats.find(e.id)?.hp ?? 0, at: at(e) });
      case 'dead':
        this.tallies.of(e.id).deaths++;
        return this.j.write('dead', { id: e.id, at: at(e), room: L.roomAt(e) });
      case 'back':
        return this.j.write('back', { id: e.id });
      case 'busted': {
        this.tallies.of(e.id).busts++;
        const s = this.m.seats.find(e.id);
        return this.j.write('busted', { id: e.id, at: at(e), ...(s && { disguise: !!(s.worn & 8) }) });
      }
      case 'spotted':
        return this.j.write('spotted', { id: e.id, at: at(e) });
      case 'lost':
        return this.j.write('lost', { at: at(e) });
      case 'boss':
        return this.j.write('boss', {});
      case 'key':
        return this.j.write('key', { id: e.id });
      case 'won':
        return this.j.write('won', { id: e.id });
      // `hit` writes `fell`, as it knows who did it.
      case 'fell':
      case 'drive':
        return;
    }
  }
  /** An inmate's swing landed on a guard. */
  hit(by: number, guard: number, n: number, held: number) {
    const g = this.m.guards.find(q => q.id === guard);
    if (!g) return;
    this.j.write('hit', { by, guard, with: item(held) || 'fist', n, hp: r1(Math.max(0, g.hp)) });
    if (g.state === 'down') this.j.write('fell', { guard, by, ...(g.warden && { warden: true }) });
  }
  note(k: 'join' | 'leave' | 'remove', id: number, from?: number) {
    if (k === 'join') {
      if (from !== undefined) this.moved(from, id);
      return this.j.write('join', { ...this.who(id), ...(from !== undefined && { from }) });
    }
    if (k === 'leave') return this.j.write('leave', { id });
    // `id` is who left, `from` the robot now in their seat, if any.
    this.j.write('remove', { ...this.totals(id, from), ...(from !== undefined && { to: from }) });
    if (from !== undefined) this.moved(id, from);
  }

  /** Once a match tick, after everything in it. */
  tick(ticks: number) {
    if (this.j.ended) return;
    if (ticks % MIND === 0) {
      for (const s of this.m.seats.list) this.mind(s.id);
    }
    if (ticks % EVERY === 0) this.where();
  }
  private mind(id: number) {
    const m = this.m;
    const s = m.seats.find(id)!;
    if (s.dead || m.seats.connected(id)) {
      this.minds.delete(id);
      return;
    }
    const p = plan(s, { inv: s.inv, crops: m.crops });
    // Only what it is doing, not which crop, or every harvest would be a line.
    if (!this.minds.changed(id, p.doing)) return;
    this.j.write('mind', { id, ...p, at: at(s), wheat: I.count(s.inv, 'wheat'), seeds: I.count(s.inv, 'seeds') });
  }
  private where() {
    const m = this.m;
    const inmates = m.seats.list.map(s => {
      const items: Record<string, number> = {};
      for (const x of s.inv) {
        if (x) items[I.ITEMS[x[0]].name] = (items[I.ITEMS[x[0]].name] ?? 0) + x[1];
      }
      const carry = JSON.stringify([Object.keys(items).sort(), s.worn]);
      if (this.kept.changed(s.id, carry)) {
        this.j.write('has', { id: s.id, items, armor: s.worn });
      }
      return {
        id: s.id,
        at: at(s),
        room: L.roomAt(s),
        hp: s.hp,
        held: item(s.held),
        level: s.level,
        money: s.money,
        ...(s.worn && { armor: s.worn }),
        ...(s.dead && { dead: r1(s.wait) }),
        ...(s.mineAt >= 0 && { mining: r1(s.mineT) }),
        ...(s.smelt && { smelt: s.smelt }),
        ...(!isRobot(s.id) && !m.seats.connected(s.id) && { bot: true }),
      };
    });
    this.j.write('at', {
      phase: m.phase.name,
      inmates,
      guards: m.guards.map(g =>
        g.state === 'down' || (g.state === 'post' && g.hp === g.max && P.apart(g, g.post) < 0.3)
          ? { id: g.id, state: g.state }
          : { id: g.id, state: g.state, hp: r1(g.hp), at: at(g) },
      ),
      cops: m.cops.map(c => ({
        id: c.id,
        state: c.state,
        ...(c.state === 'chase' && { chasing: c.target }),
        at: at(c),
      })),
      ripe: m.crops.filter(c => c >= 1).length,
      ores: m.ores.filter(t => t === 0).length,
    });
  }
  end(result: string, by: number) {
    this.j.end({ result, escaped: by, players: this.m.seats.list.map(s => this.totals(s.id)) });
  }
}
