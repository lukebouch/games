import { HOUSE_NAMES } from '../../games/moving-day/houses/names.ts';
import type { Invoice } from '../../games/moving-day/rules.ts';
import type { play, Scenario } from './play.ts';

type Point = [number, number];
type Seat = { id: number; at?: number[]; team: number; level: number; money: number };
type Line = { k: string; t: number; players: Seat[]; inmates?: Seat[]; raccoons?: Seat[];
  crew?: Seat[]; movers?: Seat[]; house: number; note: string | null; invoice?: Invoice;
  id: number; n: number; far?: number; won: string[]; winner: number | string; map: string;
  museum: string; teams: boolean; what: string; way: string; place: string; on: number;
  weather: string; surprise: string; ok: boolean };
type Sample = { label: string; value: number; id: number };
export type Row = ReturnType<typeof analyze>;

export function analyze(s: Scenario, run: Awaited<ReturnType<typeof play>>) {
  const { journal, ...meta } = run;
  const lines: Line[] = journal.trim().split('\n').map(l => JSON.parse(l));
  const first = lines[0], end = lines.find(l => l.k === 'end');
  const seats = first.players ?? first.crew ?? first.raccoons!;
  if (seats.length + Number(s.game === 'night-shift') !== s.players) throw Error('Game changed the requested roster');
  const map = s.game === 'moving-day' ? HOUSE_NAMES[first.house] : s.game === 'paintball' ? first.map : first.museum ?? '';
  const conditions = s.game === 'moving-day' ? [first.note ?? 'none'] : s.game === 'splashdown' ? [first.weather, first.surprise] : [];
  const rates: Record<string, boolean> = {}, metrics: Record<string, number> = {};
  const samples: Sample[] = [], trails: Record<number, Point[]> = {}, heat: Record<string, number> = {};
  const stuck: { id: number; t: number; at: Point }[] = [];
  const anchors = new Map<number, { t: number; at: Point; flagged: boolean }>();
  const distances = [0, 0, 0, 0];
  const events = (k: string) => lines.filter(l => l.k === k);
  const frames = events('at');
  const cell = s.game === 'splashdown' ? 20 : s.game === 'hung-out-to-dry' ? 30 : s.game === 'paintball' ? 5 : 1;
  let level = 0, progress = 0, peakCash = 0;
  for (const frame of frames) {
    for (const p of frame.players ?? frame.inmates ?? frame.movers ?? frame.raccoons ?? []) {
      if (p.money > peakCash) peakCash = p.money;
      if (p.level > level) {
        while (level < p.level) metrics['first card ' + ++level + ' (s)'] = frame.t;
        progress = frame.t;
      }
      if (!p.at) { anchors.delete(p.id); continue; }
      const point: Point = [p.at[0], p.at.at(-1)!], [x, y] = point;
      const key = [Math.floor(x / cell), Math.floor(y / cell)].join(',');
      heat[key] = (heat[key] ?? 0) + 1;
      const path = trails[p.id] ??= [];
      if (path.length < 120) path.push(point);
      if (s.game !== 'paintball') continue;
      const a = anchors.get(p.id);
      if (!a || Math.hypot(x - a.at[0], y - a.at[1]) > 2) anchors.set(p.id, { t: frame.t, at: point, flagged: false });
      else if (!a.flagged && frame.t - a.t >= 20) {
        a.flagged = true;
        stuck.push({ id: p.id, t: a.t, at: a.at });
      }
    }
  }
  const outs = events('out');
  for (const { far } of outs) if (far !== undefined) distances[far < 5 ? 0 : far < 15 ? 1 : far < 30 ? 2 : 3]++;
  switch (s.game) {
    case 'moving-day':
      if (end?.invoice) {
        const bill = end.invoice;
        metrics.stars = bill.stars;
        metrics['pay ($)'] = bill.total;
        metrics['left behind'] = bill.leftBehind.length;
        rates['everyone aboard'] = !bill.leftBehind.length;
      }
      break;
    case 'paintball':
      if (first.teams && end) {
        for (const side of ['Red', 'Blue']) rates[side + ' win'] = end.won.length === 1 && end.won[0] === side;
        rates.draw = end.won.length !== 1;
      }
      rates['possible stuck robot'] = stuck.length > 0;
      metrics.eliminations = outs.length;
      break;
    case 'splashdown':
      metrics['mean observed survival (s)'] = 0;
      for (const { id } of seats) {
        const value = outs.find(l => l.on === id)?.t ?? end?.t ?? run.secondsPlayed;
        metrics['mean observed survival (s)'] += value / seats.length;
        const labels = new Set(['survival (s)']);
        for (const l of lines) if (l.id === id) {
          if (l.k === 'land') labels.add('land · ' + l.place);
          if (l.k === 'take') labels.add('gear · ' + l.what);
          if (l.k === 'move') labels.add('travel · ' + l.way);
        }
        for (const label of labels) samples.push({ label, id, value });
        if ([...labels].some(label => label.startsWith('travel · driving a '))) {
          metrics.drivers = (metrics.drivers ?? 0) + 1;
        }
      }
      metrics.drivers ??= 0;
      metrics.landings = events('land').length;
      break;
    case 'boom-party':
      for (const { id, at } of seats) samples.push({ label: 'start ' + at!.join(','), id, value: Number(id === end?.winner) });
      rates.draw = !end?.winner;
      break;
    case 'night-shift':
      rates['guard win'] = end?.winner === 'guard';
      metrics.delivered = events('delivered').length;
      metrics.catches = events('caught').length;
      break;
    case 'hung-out-to-dry': {
      const side = (id: number) => first.teams || run.settings.mode ? seats.find(p => p.id === id)!.team : id;
      const scores = new Map(seats.map(p => [side(p.id), 0]));
      const deficits = new Map<number, number>();
      let leader: number | undefined, changes = 0;
      const banks = events('bank');
      for (const [i, b] of banks.entries()) {
        const key = side(b.id);
        scores.set(key, scores.get(key)! + b.n);
        if (banks[i + 1]?.t === b.t) continue;
        const high = Math.max(...scores.values());
        const top = [...scores.keys()].filter(k => scores.get(k) === high);
        for (const [k, score] of scores) deficits.set(k, Math.max(deficits.get(k) ?? 0, high - score));
        if (top.length === 1 && leader !== top[0]) {
          if (leader !== undefined) changes++;
          leader = top[0];
        }
      }
      metrics['lead changes'] = changes;
      const sorted = [...scores].sort((a, b) => b[1] - a[1]);
      if (sorted[0][1] > sorted[1][1]) {
        metrics['winner deficit overcome'] = deficits.get(sorted[0][0]) ?? 0;
        rates.comeback = metrics['winner deficit overcome'] > 0;
      }
      break;
    }
    case 'jailbreak':
      metrics.harvests = events('harvest').length;
      metrics['successful deals'] = events('deal').filter(l => l.ok).length;
      metrics['peak individual cash'] = peakCash;
      metrics.busts = events('busted').length;
      for (const k of ['harvest', 'deal', 'mined', 'boss', 'key', 'won']) {
        const event = events(k).find(l => k !== 'deal' || l.ok);
        if (event) metrics['first '+k+' (s)'] = event.t;
      }
      for (let i = 1; i <= 4; i++) rates['reached card ' + i] = level >= i;
      rates.escaped = !!events('won').length;
      metrics.deaths = events('dead').length;
      metrics['seconds since card progress'] = Math.round(run.secondsPlayed - progress);
      break;
  }
  const status = events('full').length ? 'truncated' : end && run.result ? 'complete'
    : s.game === 'jailbreak' && run.secondsPlayed - progress >= 120 ? 'stalled' : 'incomplete';
  return { ...s, ...meta, map, conditions, status, rates, metrics, samples, stuck, distances, cell, heat, trails };
}
