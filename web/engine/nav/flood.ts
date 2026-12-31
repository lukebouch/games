// Everywhere that can be got to from somewhere, and got back from.
import { columnAt, drain, LEAP, type Nav } from './graph.ts';

/** How many ways into each node have a place of their own: as many as there are nodes round it. */
const ROUND = 8;
/**
 * Where each node can be got to from, running jumps left out: node i from `from[i * ROUND]` on, `count[i]` of them, and
 * those there is no room for there in `more`. They take a lot of room and looking at each way is quick, so they aren't
 * kept.
 */
type Back = { count: Uint8Array; from: Int32Array; more: Map<number, number[]> };
function* backSteps(n: Nav): Generator<void, Back> {
  const { column } = n;
  const count = new Uint8Array(n.count);
  const from = new Int32Array(n.count * ROUND);
  const more = new Map<number, number[]>();
  for (let c = 0; c < column.length - 1; c++) {
    if ((c & 4095) === 4095) yield;
    for (let i = column[c]; i < column[c + 1]; i++) {
      for (let e = n.first(i), end = n.end(i); e < end; e++) {
        if (n.kind(e) === LEAP) continue;
        const to = n.to(c, e);
        if (count[to] < ROUND) {
          from[to * ROUND + count[to]++] = i;
          continue;
        }
        const others = more.get(to);
        if (others) others.push(i);
        else more.set(to, [i]);
      }
    }
  }
  return { count, from, more };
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
  const seen = new Uint8Array(n.count);
  const stack = new Int32Array(n.count);
  let left = 0;
  for (const node of from) {
    if (node >= 0 && !seen[node]) {
      seen[node] = 1;
      stack[left++] = node;
    }
  }
  const ins = back ? yield* backSteps(n) : null;
  for (let looked = 1; left; looked++) {
    const node = stack[--left];
    if ((looked & 4095) === 0) yield;
    if (ins) {
      const from = node * ROUND;
      for (let e = from, end = from + ins.count[node]; e < end; e++) {
        const next = ins.from[e];
        if (seen[next]) continue;
        seen[next] = 1;
        stack[left++] = next;
      }
      if (ins.count[node] < ROUND) continue;
      for (const next of ins.more.get(node) ?? []) {
        if (seen[next]) continue;
        seen[next] = 1;
        stack[left++] = next;
      }
      continue;
    }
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

/**
 * For a ring with its middle at `x`, `z`: from each node, the furthest from the middle that the way in to it on foot
 * has to go, at least, or Infinity where there is none. Never less than how far the node is itself. Up on a ledge whose
 * only way down is outside, that is further than it looks.
 */
export function* outwardSteps(n: Nav, x: number, z: number): Generator<void, Float32Array> {
  const back = yield* backSteps(n);
  const { shut } = n;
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
      if ((++looked & 4095) === 0) yield;
      const others = back.count[node] === ROUND ? back.more.get(node) : undefined;
      const from = node * ROUND;
      for (let e = 0, end = back.count[node] + (others?.length ?? 0); e < end; e++) {
        const next = e < ROUND ? back.from[from + e] : others![e - ROUND];
        // It is no less far out than here, so mostly there is nothing to work out.
        if (reached >= out[next] || shut?.[next]) continue;
        const own = far(next);
        const least = Math.fround(reached > own ? reached : own);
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
