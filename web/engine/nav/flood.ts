// Everywhere that can be got to from somewhere, and got back from.
import { columnAt, drain, LEAP, type Nav } from './graph.ts';

/** What is to be known of a node on the way back out: whether to ask about it still, and if a ladder comes up at it. */
const ASK = 1;
const TOP = 2;
function asked(n: Nav) {
  const ask = new Uint8Array(n.count).fill(ASK);
  for (const top of n.climbs.keys()) ask[top] |= TOP;
  return ask;
}
/**
 * Finds the nodes with a way to `node`, running jumps left out, of those still to ask about. Ways are only kept by where
 * they set out from, as the others would take as much room again. But all of these set out next to it, save up a ladder,
 * and hardly any of those round a node are still to ask about.
 */
function into(n: Nav, node: number, ask: Uint8Array, found: number[]) {
  const { column, nx, nz } = n;
  const c = n.columnOf(node);
  const i = c % nx;
  const before = i > 0 ? 1 : 0;
  const after = i < nx - 1 ? 2 : 1;
  found.length = 0;
  for (let mid = c < nx ? c : c - nx, last = c < nx * (nz - 1) ? c + nx : c; mid <= last; mid += nx) {
    for (let from = column[mid - before], end = column[mid + after]; from < end; from++) {
      if ((ask[from] & ASK) !== 0 && n.leads(from, c, node - column[c])) found.push(from);
    }
  }
  if ((ask[node] & TOP) === 0) return;
  for (const foot of n.climbs.get(node)!) if (ask[foot] & ASK) found.push(foot);
}

/** `leaps` counts running jumps over gaps too, which can't be followed back. */
type Flood = { back?: false; leaps?: boolean } | { back: boolean; leaps?: false };
/** Everywhere that can be got to, or with `back` everywhere one can get here from. */
export const flood = (n: Nav, from: number[], how?: Flood): Uint8Array => drain(floodSteps(n, from, how));

export function* floodSteps(
  n: Nav,
  from: number[],
  { back = false, leaps = false }: Flood = {},
): Generator<void, Uint8Array> {
  if (back) return yield* floodBack(n, from);
  const seen = new Uint8Array(n.count);
  const stack = new Int32Array(n.count);
  let left = 0;
  for (const node of from) {
    if (node >= 0 && !seen[node]) {
      seen[node] = 1;
      stack[left++] = node;
    }
  }
  for (let looked = 1; left; looked++) {
    const node = stack[--left];
    if ((looked & 4095) === 0) yield;
    const c = n.columnOf(node);
    for (let e = n.first(node), end = n.end(node); e < end; e++) {
      const next = n.to(c, e);
      if (seen[next] || (!leaps && n.kind(e) === LEAP)) continue;
      seen[next] = 1;
      stack[left++] = next;
    }
  }
  return seen;
}

function* floodBack(n: Nav, from: number[]): Generator<void, Uint8Array> {
  const ask = asked(n);
  const stack = new Int32Array(n.count);
  let left = 0;
  const see = (node: number) => {
    if ((ask[node] & ASK) === 0) return;
    ask[node] ^= ASK;
    stack[left++] = node;
  };
  for (const node of from) if (node >= 0) see(node);
  const found: number[] = [];
  for (let looked = 1; left; looked++) {
    if ((looked & 2047) === 0) yield;
    into(n, stack[--left], ask, found);
    for (let f = 0; f < found.length; f++) see(found[f]);
  }
  for (let node = 0; node < ask.length; node++) {
    if ((node & 65535) === 0) yield;
    ask[node] = (ask[node] & ASK) ^ ASK;
  }
  return ask;
}

/**
 * For a ring with its middle at `x`, `z`: from each node, the furthest from the middle that the way in to it on foot
 * has to go, at least, or Infinity where there is none. Never less than how far the node is itself. Up on a ledge whose
 * only way down is outside, that is further than it looks.
 */
export function* outwardSteps(n: Nav, x: number, z: number): Generator<void, Float32Array> {
  const { shut } = n;
  const found: number[] = [];
  const ask = asked(n);
  yield;
  const out = new Float32Array(n.count).fill(Infinity);
  const far = (node: number) => {
    const dx = n.x(node) - x;
    const dz = n.z(node) - z;
    return Math.sqrt(dx * dx + dz * dz);
  };
  // Metre by metre outwards, so each node is first reached the least far out it can be.
  const metres: number[][] = [];
  for (let r = 1; r <= 8 && !metres.length; r += 1.5) startWithin(n, x, z, r, out, far, metres);
  let looked = 0;
  for (let metre = 0; metre < metres.length; metre++) {
    const nodes = metres[metre];
    if (!nodes) continue;
    // More are added to it as it is gone through.
    for (let j = 0; j < nodes.length; j++) {
      const node = nodes[j];
      const reached = out[node];
      if ((reached | 0) !== metre) continue;
      if ((++looked & 2047) === 0) yield;
      into(n, node, ask, found);
      for (let f = 0; f < found.length; f++) {
        const next = found[f];
        if (shut?.[next]) continue;
        const own = far(next);
        const least = Math.fround(reached > own ? reached : own);
        // It never gets nearer than it is itself.
        if (reached <= own) ask[next] &= ~ASK;
        if (least < out[next]) {
          out[next] = least;
          (metres[least | 0] ??= []).push(next);
        }
      }
    }
  }
  return out;
}
/** Where the way in ends: whatever there is within `r` of the middle. */
function startWithin(
  n: Nav,
  x: number,
  z: number,
  r: number,
  out: Float32Array,
  far: (node: number) => number,
  metres: number[][],
) {
  for (let a = -r; a <= r; a += n.cell) {
    for (let b = -r; b <= r; b += n.cell) {
      const [first, end] = columnAt(n, x + a, z + b);
      for (let node = first; node < end; node++) {
        const d = far(node);
        if (n.off[node] || d > r) continue;
        out[node] = d;
        (metres[d | 0] ??= []).push(node);
      }
    }
  }
}
