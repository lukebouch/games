// The sums land.mjs and sea.mjs share: chance that comes out the same every time, and smooth lines.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const hash = (x, z, s = 0) => {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export function noise(x, z, s) {
  const i = Math.floor(x);
  const k = Math.floor(z);
  const u = x - i;
  const v = z - k;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  return lerp(lerp(hash(i, k, s), hash(i + 1, k, s), a), lerp(hash(i, k + 1, s), hash(i + 1, k + 1, s), a), b);
}
/** From -1 to 1, in lumps `size` metres across. */
export const fbm = (x, z, size, s, n = 3) => {
  let sum = 0;
  let of = 0;
  for (let i = 0, a = 1, f = 1 / size; i < n; i++, a *= 0.5, f *= 2.03) {
    sum += a * noise(x * f + i * 17.3, z * f - i * 9.1, s + i);
    of += a;
  }
  return (sum / of) * 2 - 1;
};
/** A smooth line through points, each with any more numbers of its own, about a point a metre. */
export function curve(p, closed = false) {
  const res = [];
  const n = p.length;
  const at = i => (closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const m = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 1.5));
    for (let j = 0; j < m; j++) {
      const t = j / m;
      res.push(
        b.map((_, q) =>
          q < 2
            ? 0.5 *
              (2 * b[q] +
                (c[q] - a[q]) * t +
                (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t +
                (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)
            : lerp(b[q], c[q], t),
        ),
      );
    }
  }
  if (!closed) res.push(p[n - 1]);
  return res;
}
/** How far off a line somewhere is, how far along it, and the line's own numbers there. */
export function near(line, x, z) {
  let best = Infinity;
  let at = 0;
  let u = 0;
  for (let i = 1; i < line.length; i++) {
    const p = line[i - 1];
    const q = line[i];
    const dx = q[0] - p[0];
    const dz = q[1] - p[1];
    const t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const e = (x - p[0] - dx * t) ** 2 + (z - p[1] - dz * t) ** 2;
    if (e < best) {
      best = e;
      at = i - 1;
      u = t;
    }
  }
  return { off: Math.sqrt(best), i: at + u, p: line[at], q: line[at + 1], u };
}
