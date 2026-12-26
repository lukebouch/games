/**
 * Times in milliseconds, in buckets 2% wide, so that millions of them stay small and those of several workers can be
 * added up.
 */
export type Buckets = { n: number; sum: number; max: number; counts: number[] };
/** What is reported. Percentiles are within 2%, and all are null when nothing was measured. */
export type Spread = {
  n: number;
  mean: number | null;
  p50: number | null;
  p95: number | null;
  p99: number | null;
  max: number | null;
};

const LEAST = 0.01;
const STEP = Math.log(1.02);
const round = (n: number) => Math.round(n * 100) / 100;

export class Histogram {
  private b: Buckets = { n: 0, sum: 0, max: 0, counts: [] };
  add(ms: number) {
    const { b } = this;
    const i = ms <= LEAST ? 0 : Math.ceil(Math.log(ms / LEAST) / STEP);
    b.n++;
    b.sum += ms;
    b.max = Math.max(b.max, ms);
    b.counts[i] = (b.counts[i] ?? 0) + 1;
  }
  merge(o: Buckets) {
    const { b } = this;
    b.n += o.n;
    b.sum += o.sum;
    b.max = Math.max(b.max, o.max);
    o.counts.forEach((c, i) => {
      b.counts[i] = (b.counts[i] ?? 0) + c;
    });
    return this;
  }
  /** To hand to another thread. */
  get buckets(): Buckets {
    return this.b;
  }
  /** Nearest-rank. */
  at(share: number): number | null {
    const { n, max, counts } = this.b;
    const rank = Math.max(1, Math.ceil(n * share));
    if (!n) return null;
    let seen = 0;
    for (let i = 0; i < counts.length; i++) {
      if ((seen += counts[i] ?? 0) >= rank) return Math.min(max, LEAST * Math.exp(i * STEP));
    }
    return max;
  }
  spread(): Spread {
    const { n, sum, max } = this.b;
    const of = (q: number) => {
      const v = this.at(q);
      return v === null ? null : round(v);
    };
    return {
      n,
      mean: n ? round(sum / n) : null,
      p50: of(0.5),
      p95: of(0.95),
      p99: of(0.99),
      max: n ? round(max) : null,
    };
  }
}
export const spreadOf = (all: Iterable<number>) => {
  const h = new Histogram();
  for (const v of all) h.add(v);
  return h.spread();
};
