// Smooth random shapes, the same every time for the same place and seed.

export const smooth = (a: number, b: number, v: number) => {
  if (v <= a) return 0;
  if (v >= b) return 1;
  const t = (v - a) / (b - a);
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export function noise(x: number, z: number, s: number) {
  const i = Math.floor(x);
  const k = Math.floor(z);
  const u = x - i;
  const v = z - k;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  const ks = Math.imul(s, 982451653);
  const zi0 = Math.imul(k, 668265263) + ks;
  const zi1 = zi0 + 668265263;
  const xi0 = Math.imul(i, 374761393);
  const xi1 = xi0 + 374761393;
  let n0 = (xi0 + zi0) | 0;
  n0 = Math.imul(n0 ^ (n0 >>> 13), 1274126177);
  const h00 = (n0 ^ (n0 >>> 16)) >>> 0;
  let n1 = (xi1 + zi0) | 0;
  n1 = Math.imul(n1 ^ (n1 >>> 13), 1274126177);
  const h10 = (n1 ^ (n1 >>> 16)) >>> 0;
  let n2 = (xi0 + zi1) | 0;
  n2 = Math.imul(n2 ^ (n2 >>> 13), 1274126177);
  const h01 = (n2 ^ (n2 >>> 16)) >>> 0;
  let n3 = (xi1 + zi1) | 0;
  n3 = Math.imul(n3 ^ (n3 >>> 13), 1274126177);
  const h11 = (n3 ^ (n3 >>> 16)) >>> 0;
  const r0 = h00 + (h10 - h00) * a;
  return (r0 + (h01 + (h11 - h01) * a - r0) * b) * (1 / 4294967296);
}
export const fbm = (x: number, z: number, s: number, n = 4) => {
  let sum = 0;
  let of = 0;
  for (let i = 0, a = 1, f = 1; i < n; i++, a *= 0.5, f *= 2.03) {
    sum += a * noise(x * f + i * 17.3, z * f - i * 9.1, s + i);
    of += a;
  }
  return sum / of;
};
export const ridged = (x: number, z: number, s: number, n = 4) => {
  let sum = 0;
  let of = 0;
  for (let i = 0, a = 1, f = 1; i < n; i++, a *= 0.5, f *= 2.1) {
    const v = 1 - Math.abs(noise(x * f + i * 31.7, z * f + i * 5.3, s + i) * 2 - 1);
    sum += a * v * v;
    of += a;
  }
  return sum / of;
};
