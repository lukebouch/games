// Averages and how far to trust them.

/** Standard errors either side that hold the truth nineteen times in twenty. */
const Z = 1.96;

export const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/** Wilson's interval for a rate, in whole percent. */
export function wilson(wins: number, n: number) {
  const p = wins / n;
  const mid = p + (Z * Z) / (2 * n);
  const margin = Z * Math.sqrt((p * (1 - p) + (Z * Z) / (4 * n)) / n);
  return [mid - margin, mid + margin].map(x => Math.round((100 * x) / (1 + (Z * Z) / n)));
}

/** A mean in words, with its standard error. Each value stands for one match, or one matched pair. */
export function meanText(values: number[], unit = '') {
  const n = values.length;
  const average = mean(values);
  const spread = values.reduce((sum, value) => sum + (value - average) ** 2, 0);
  const error = n > 1 ? `SE ${Math.sqrt(spread / (n * (n - 1))).toFixed(2)}` : 'SE unavailable';
  return `${average.toFixed(2)}${unit} (n=${n}, ${error})`;
}

export function groupBy<T>(items: T[], label: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const name = label(item);
    const list = groups.get(name);
    if (list) list.push(item);
    else groups.set(name, [item]);
  }
  return groups;
}
