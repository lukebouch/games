// What is counted of each game's matches: rates, which are either so or not, metrics, and what became of each robot.
import type { Settings } from '../../shared/protocol.ts';
import type { Journal } from './journal.ts';

/** Somebody it happened to, for comparing those it did with the rest. */
export type Sample = { label: string; value: number; id: number };
export type Measures = { rates: Record<string, boolean>; metrics: Record<string, number>; samples?: Sample[] };
/** What a measure goes by. `stuck` is how many may have been. */
export type Played = { journal: Journal; settings: Settings; seconds: number; stuck: number };

const SURVIVAL = 'mean observed survival (s)';

export const MEASURES: Record<string, (p: Played) => Measures> = {
  'button-bonk'({ journal }) {
    const { rates, metrics, winner } = standings(journal);
    const shots = journal.of('score').flatMap(line => line.players);
    metrics.bullseyes = shots.filter(p => p.gain === 5).length;
    metrics.misses = shots.filter(p => p.gain === 0).length;
    const samples = journal.seats.map(({ id, at }) => ({
      id,
      label: 'start ' + at!.join(','),
      value: Number(id === winner),
    }));
    return { rates, metrics, samples };
  },

  'moon-market'({ journal }) {
    const { rates, metrics } = standings(journal);
    const sales = journal.of('sold').flatMap(line => line.players.map(p => p.sale));
    const paid = sales.filter(s => s?.result === 'win');
    metrics['canceled bids'] = sales.filter(s => s?.result === 'tie').length;
    metrics['fruit sold'] = paid.length;
    metrics['coins spent'] = paid.reduce((sum, s) => sum + (s?.bid?.coins ?? 0), 0);
    if (journal.end) metrics['complete sets'] = journal.end.players.reduce((sum, p) => sum + Math.min(...p.basket), 0);
    return { rates, metrics };
  },

  'moving-day'({ journal }) {
    const bill = journal.end?.invoice;
    const rates: Measures['rates'] = {};
    const metrics: Measures['metrics'] = {};
    if (bill) {
      metrics.stars = bill.stars;
      metrics['pay ($)'] = bill.total;
      metrics['left behind'] = bill.leftBehind.length;
      rates['everyone aboard'] = !bill.leftBehind.length;
    }
    return { rates, metrics };
  },

  paintball({ journal, stuck }) {
    const { first, end } = journal;
    const rates: Measures['rates'] = {};
    if (first.teams && end) {
      for (const side of ['Red', 'Blue']) rates[`${side} win`] = end.won.length === 1 && end.won[0] === side;
      rates.draw = end.won.length !== 1;
    }
    rates['possible stuck robot'] = stuck > 0;
    return { rates, metrics: { eliminations: journal.of('out').length } };
  },

  splashdown({ journal, seconds }) {
    const { seats, end } = journal;
    const outs = journal.of('out');
    const metrics: Measures['metrics'] = { [SURVIVAL]: 0, drivers: 0, landings: journal.of('land').length };
    const samples = seats.flatMap(({ id }) => {
      const value = outs.find(l => l.on === id)?.t ?? end?.t ?? seconds;
      const labels = exposures(journal, id);
      metrics[SURVIVAL] += value / seats.length;
      if (labels.some(label => label.startsWith('travel · driving a '))) metrics.drivers++;
      return labels.map(label => ({ label, id, value }));
    });
    return { rates: {}, metrics, samples };
  },

  'boom-party'({ journal }) {
    const { seats, end } = journal;
    const samples = seats.map(({ id, at }) => ({
      label: `start ${at!.join(',')}`,
      id,
      value: Number(id === end?.winner),
    }));
    return { rates: { draw: !end?.winner }, metrics: {}, samples };
  },

  'night-shift': ({ journal }) => ({
    rates: { 'guard win': journal.end?.winner === 'guard' },
    metrics: { delivered: journal.of('delivered').length, catches: journal.of('caught').length },
  }),

  'hung-out-to-dry'({ journal, settings }) {
    const { first, seats } = journal;
    const teams = first.teams || settings.mode;
    const { changes, deficit } = raceOf(journal, id => (teams ? seats.find(p => p.id === id)!.team : id));
    const metrics: Measures['metrics'] = { 'lead changes': changes };
    const rates: Measures['rates'] = {};
    if (deficit !== null) {
      metrics['winner deficit overcome'] = deficit;
      rates.comeback = deficit > 0;
    }
    return { rates, metrics };
  },

  jailbreak({ journal, seconds }) {
    const { level, progress, cash, metrics } = cardsOf(journal);
    const deals = journal.of('deal').filter(l => l.ok);
    metrics.harvests = journal.of('harvest').length;
    metrics['successful deals'] = deals.length;
    metrics['peak individual cash'] = cash;
    metrics.busts = journal.of('busted').length;
    for (const k of ['harvest', 'deal', 'mined', 'boss', 'key', 'won']) {
      const event = (k === 'deal' ? deals : journal.of(k)).at(0);
      if (event) metrics[`first ${k} (s)`] = event.t;
    }
    const rates: Measures['rates'] = {};
    for (let card = 1; card <= 4; card++) rates[`reached card ${card}`] = level >= card;
    rates.escaped = journal.of('won').length > 0;
    metrics.deaths = journal.of('dead').length;
    metrics['seconds since card progress'] = Math.round(seconds - progress);
    return { rates, metrics };
  },
};

/** Everything a robot landed at, took and rode in, once each. All of them survive for some time. */
function exposures({ lines }: Journal, id: number) {
  const labels = new Set(['survival (s)']);
  for (const l of lines) {
    if (l.id !== id) continue;
    if (l.k === 'land') labels.add(`land · ${l.place}`);
    if (l.k === 'take') labels.add(`gear · ${l.what}`);
    if (l.k === 'move') labels.add(`travel · ${l.way}`);
  }
  return [...labels];
}

/** How often the lead changed, and how far behind whoever won had been, or null if nobody did. */
function raceOf(journal: Journal, side: (id: number) => number) {
  const scores = new Map(journal.seats.map(p => [side(p.id), 0]));
  const deficits = new Map<number, number>();
  let leader: number | undefined;
  let changes = 0;
  const banks = journal.of('bank');
  for (const [i, { id, n, t }] of banks.entries()) {
    scores.set(side(id), scores.get(side(id))! + n);
    if (banks[i + 1]?.t === t) continue; // what is banked at the same moment counts together
    const high = Math.max(...scores.values());
    for (const [k, score] of scores) deficits.set(k, Math.max(deficits.get(k) ?? 0, high - score));
    const top = [...scores.keys()].filter(k => scores.get(k) === high);
    if (top.length > 1 || leader === top[0]) continue;
    if (leader !== undefined) changes++;
    leader = top[0];
  }
  const [[winner, best], [, second]] = [...scores].sort((a, b) => b[1] - a[1]);
  return { changes, deficit: best > second ? (deficits.get(winner) ?? 0) : null };
}

/** The best keycard anyone had, when each was first had and the last of those, and the most money. */
export function cardsOf(journal: Journal) {
  let level = 0;
  let progress = 0;
  let cash = 0;
  const metrics: Measures['metrics'] = {};
  for (const frame of journal.of('at')) {
    for (const p of frame.inmates ?? []) {
      cash = Math.max(cash, p.money ?? 0);
      if (!(p.level > level)) continue;
      while (level < p.level) metrics[`first card ${++level} (s)`] = frame.t;
      progress = frame.t;
    }
  }
  return { level, progress, cash, metrics };
}

/** Only a sole leader wins. Leave partial matches out of the standings. */
function standings(journal: Journal) {
  const rates: Measures['rates'] = {};
  const metrics: Measures['metrics'] = {};
  const players = journal.end?.players;
  if (!players) return { rates, metrics, winner: undefined };
  const [first, second] = players.toSorted((a, b) => b.score - a.score);
  const margin = first.score - second.score;
  rates.draw = margin === 0;
  metrics['top score'] = first.score;
  metrics['winning margin'] = margin;
  return { rates, metrics, winner: margin ? first.id : undefined };
}
