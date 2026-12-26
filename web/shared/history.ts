import type { MatchSummary, RoomPoint } from './monitor.ts';

export type Band = { players: number; samples: number; sum: number; peak: number };
export type Work = {
  simulationMs: number;
  simulations: number;
  roomMs: number;
  histogram: number[];
  reconnects: number;
  blocked: number;
};
export type Profile = { bands: Band[]; work?: Work };

// Upper edges in milliseconds. Keep sub-millisecond detail for inexpensive rooms.
export const edges = Array.from({ length: 81 }, (_, i) => 2 ** (i / 4 - 10));

export function observe(bands: Band[], players: number, outgoing: number) {
  let band = bands.find(b => b.players === players);
  if (!band) {
    band = { players, samples: 0, sum: 0, peak: 0 };
    bands.push(band);
  }
  band.samples++;
  band.sum += outgoing;
  band.peak = Math.max(band.peak, outgoing);
}

export function legacy(samples: RoomPoint[], match: number): Profile {
  const bands: Band[] = [];
  for (const p of samples) {
    if (p.match === match) observe(bands, p.players.length, p.outgoing);
  }
  return { bands };
}

function median(values: number[]) {
  if (!values.length) return;
  values.sort((a, b) => a - b);
  return (values[Math.floor((values.length - 1) / 2)] + values[Math.floor(values.length / 2)]) / 2;
}

export function compare(files: MatchSummary[]) {
  const bands = new Map<number, Band & { matches: number }>();
  const histogram = Array<number>(edges.length + 1).fill(0);
  let simulations = 0;
  let simulationMs = 0;
  let roomMs = 0;
  let measured = 0;
  let reconnects = 0;
  let blocked = 0;
  let samples = 0;
  let sum = 0;
  let peak = 0;
  let sampled = 0;
  let tails = 0;
  const sizes: number[] = [];
  const durations: number[] = [];
  for (const file of files) {
    if (file.seconds != null && file.seconds >= 0) durations.push(file.seconds);
    const profile = file.profile;
    if (!profile) continue;
    const { work } = profile;
    if (work) {
      measured++;
      reconnects += Number(work.reconnects > 0);
      blocked += Number(work.blocked > 0);
      simulations += work.simulations;
      simulationMs += work.simulationMs;
      roomMs += work.roomMs;
      work.histogram.forEach((n, i) => (histogram[i] += n));
    }
    if (!profile.bands.length) continue;
    sampled++;
    if (!work) tails++;
    let seats = 0;
    let readings = 0;
    for (const b of profile.bands) {
      const row = bands.get(b.players) ?? { ...b, samples: 0, sum: 0, matches: 0 };
      row.matches++;
      row.samples += b.samples;
      row.sum += b.sum;
      row.peak = Math.max(row.peak, b.peak);
      bands.set(b.players, row);
      seats += b.players * b.samples;
      readings += b.samples;
      samples += b.samples;
      sum += b.sum;
      peak = Math.max(peak, b.peak);
    }
    sizes.push(seats / readings);
  }
  const ticks = histogram.reduce((a, b) => a + b, 0);
  let rank = Math.ceil(ticks * 0.99);
  const bucket = histogram.findIndex(n => (rank -= n) <= 0);
  const rows = [...bands.values()]
    .sort((a, b) => a.players - b.players)
    .map(b => {
      const prev = bands.get(b.players - 1);
      const average = b.sum / b.samples;
      const extra =
        prev && prev.players > 0 && prev.matches >= 2 && b.matches >= 2 ? average - prev.sum / prev.samples : undefined;
      return { ...b, average, extra };
    });
  return {
    rows,
    samples,
    sampled,
    tails,
    peak,
    average: samples ? sum / samples : undefined,
    size: median(sizes),
    duration: median(durations),
    timed: durations.length,
    ticks,
    p99: ticks ? (edges[bucket] ?? Infinity) : undefined,
    room: ticks ? roomMs / ticks : undefined,
    simulations,
    simulation: simulations ? simulationMs / simulations : undefined,
    measured,
    reconnects,
    blocked,
  };
}
