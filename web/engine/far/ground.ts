// Draws far land, once it has been measured (relief.ts), in as few faces as its colours allow.
import { LAVA, PLAIN } from './finish.ts';
import type { Relief } from './relief.ts';

type Edge = readonly [x: number, y: number, z: number];
/**
 * Puts down a face from a corner along `u` and then `v`, in a colour and a finish. `lo` and `hi` are how open it is
 * along the near edge and the far one, and `sun` how much sun gets there.
 */
type Draw = (
  x: number,
  y: number,
  z: number,
  u: Edge,
  v: Edge,
  c: string,
  kind: number,
  lo: number,
  hi: number,
  sun: number,
) => void;

/** The most cells to a run of cliff. */
const LONGEST = 6;
const DIRECTIONS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
/** How open a face is that leans so far towards the sun. */
const open = (lean: number) => 0.62 + 0.38 * Math.min(1, lean);

/** `kind` is what everything but the tops is made of. */
export function drawLand(land: Relief, kind: number, draw: Draw) {
  drawTops(land, draw);
  if (land.lie.low) drawUndersides(land, kind, draw);
  for (const [di, dk] of DIRECTIONS) {
    for (let p = 0; p < (dk ? land.nz : land.nx); p++) {
      drawCliffs(land, kind, draw, di, dk, p, true);
      if (land.lie.low) drawCliffs(land, kind, draw, di, dk, p, false);
    }
  }
}

function drawTops(land: Relief, draw: Draw) {
  const { nx, nz, s, top, shade, lean, colour, kind } = land;
  const done = new Uint8Array(nx * nz);
  /** Whether the cell `j`, `n` can be in one face with `i`, `k`. */
  const same = (i: number, k: number, j: number, n: number) => {
    const a = land.cell(i, k);
    const b = land.cell(j, n);
    const at = n * nx + j;
    const as = k * nx + i;
    return (
      !done[at] &&
      top[b] === top[a] &&
      shade[b] === shade[a] &&
      lean[b] === lean[a] &&
      colour[at] === colour[as] &&
      kind[at] === kind[as]
    );
  };
  for (let k = 0; k < nz; k++) {
    for (let i = 0; i < nx; i++) {
      const c = land.cell(i, k);
      const at = k * nx + i;
      if (!top[c] || done[at]) continue;
      let i1 = i + 1;
      let k1 = k + 1;
      while (i1 < nx && same(i, k, i1, k)) i1++;
      out: while (k1 < nz) {
        for (let j = i; j < i1; j++) {
          if (!same(i, k, j, k1)) break out;
        }
        k1++;
      }
      for (let n = k; n < k1; n++) done.fill(1, n * nx + i, n * nx + i1);
      const o = open(lean[c]);
      const sun = shade[c] * Math.min(1, lean[c]);
      draw(land.x(i), top[c], land.z(k), [0, 0, (k1 - k) * s], [(i1 - i) * s, 0, 0], colour[at], kind[at], o, o, sun);
    }
  }
}

function drawUndersides(land: Relief, kind: number, draw: Draw) {
  const { s, lie } = land;
  for (let k = 0; k < land.nz; k++) {
    for (let i = 0; i < land.nx; i++) {
      const y = land.low[land.cell(i, k)];
      if (y <= 0) continue;
      const c = lie.side(land.x(i + 0.5), land.z(k + 0.5), y, 99);
      draw(land.x(i), y, land.z(k), [s, 0, 0], [0, 0, s], c, kind, 0.8, 0.8, 0);
    }
  }
}

/**
 * The sides that face `di`, `dk` along the row or column `p`, in runs that look the same: what stands over the next
 * block along (`upper`), or what shows under it.
 */
function drawCliffs(land: Relief, kind: number, draw: Draw, di: number, dk: number, p: number, upper: boolean) {
  const { lie, nx, nz, s, top, low, shade, lean } = land;
  const inner = dk ? nx : nz;
  let from = -1;
  let y0 = 0;
  let y1 = 0;
  let lit = 0;
  let slope = 0;
  let look = '';
  const end = (q: number) => {
    if (from >= 0) drawWall(land, kind, draw, dk ? from : p, dk ? p : from, di, dk, q - from, y0, y1, lit);
    from = -1;
  };
  for (let q = 0; q < inner; q++) {
    const i = dk ? q : p;
    const k = dk ? p : q;
    const c = land.cell(i, k);
    const n = land.cell(i + di, k + dk);
    const a = upper ? Math.max(low[c], top[n]) : low[c];
    const b = upper ? top[c] : Math.min(top[c], low[n]);
    if (b <= a || (!upper && low[n] <= 0)) {
      end(q);
      continue;
    }
    const x = i * s - (nx * s) / 2 + s / 2;
    const z = k * s - (nz * s) / 2 + s / 2;
    const is = lie.side(x, z, (a + b) / 2, b - a) + land.kind[k * nx + i];
    const goesOn = from >= 0 && a === y0 && b === y1 && shade[c] === lit && lean[c] === slope && is === look;
    if (goesOn && q - from < LONGEST) continue;
    end(q);
    from = q;
    y0 = a;
    y1 = b;
    lit = shade[c];
    slope = lean[c];
    look = is;
  }
  end(inner);
}

/** A cliff `length` cells long from `y0` to `y1`, cut across into its bands of colour, with white water at its foot. */
function drawWall(
  land: Relief,
  kind: number,
  draw: Draw,
  i: number,
  k: number,
  di: number,
  dk: number,
  length: number,
  y0: number,
  y1: number,
  lit: number,
) {
  const { lie, s, top } = land;
  const c = land.cell(i, k);
  const drop = top[c] - top[land.cell(i + di, k + dk)];
  const x = land.x(i + 0.5);
  const z = land.z(k + 0.5);
  const at = k * land.nx + i;
  const lava = land.kind[at] === LAVA;
  const band = lie.band ?? 1e9;
  const along: Edge = dk ? [length * s * dk, 0, 0] : [0, 0, -length * s * di];
  const x0 = di ? land.x(i + (di > 0 ? 1 : 0)) : land.x(dk > 0 ? i : i + length);
  const z0 = dk ? land.z(k + (dk > 0 ? 1 : 0)) : land.z(di > 0 ? k + length : k);
  /** Darker towards its foot. */
  const openAt = (y: number) =>
    open(land.lean[c]) * (0.8 + 0.2 * Math.min(1, (y - y0) / Math.max(1, Math.min(y1 - y0, s * 3))));
  const strip = (a: number, b: number, colour: string, is: number) =>
    draw(x0, a, z0, along, [0, b - a, 0], colour, is, openAt(a), openAt(b), lit);
  let a = y0;
  if (!lie.dry && y0 === 0) {
    a = Math.min(y1, s * 0.14);
    strip(0, a, '#eef8f8', PLAIN);
  }
  while (a < y1 - 1e-6) {
    const b = Math.min(y1, (Math.floor(a / band + 1e-6) + 1) * band);
    if (lava) strip(a, b, land.colour[at], LAVA);
    else strip(a, b, lie.side(x, z, (a + b) / 2, drop), kind);
    a = b;
  }
}
