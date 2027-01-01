import { grown } from './arrays.ts';

/** Nodes waiting to be looked at in a search, the most promising first. Four to a branch, which is quickest. */
export class Heap {
  size = 0;
  private nodes: Int32Array;
  private costs: Float64Array;
  constructor(room: number) {
    this.nodes = new Int32Array(room);
    this.costs = new Float64Array(room);
  }
  push(node: number, cost: number) {
    if (this.size === this.nodes.length) {
      this.nodes = grown(this.nodes, this.size * 2);
      this.costs = grown(this.costs, this.size * 2);
    }
    const { nodes, costs } = this;
    let at = this.size++;
    while (at > 0) {
      const parent = (at - 1) >> 2;
      if (costs[parent] <= cost) break;
      nodes[at] = nodes[parent];
      costs[at] = costs[parent];
      at = parent;
    }
    nodes[at] = node;
    costs[at] = cost;
  }
  /** Takes out the most promising. Only while there are any. */
  pop(): number {
    const { nodes, costs } = this;
    const top = nodes[0];
    const size = --this.size;
    if (!size) return top;
    // The last goes where the first was, and then down as far as it belongs.
    const node = nodes[size];
    const cost = costs[size];
    let at = 0;
    for (;;) {
      const child = (at << 2) + 1;
      if (child >= size) break;
      const end = child + 4 < size ? child + 4 : size;
      let least = child;
      let leastCost = costs[child];
      for (let c = child + 1; c < end; c++) {
        const other = costs[c];
        if (other < leastCost) {
          leastCost = other;
          least = c;
        }
      }
      if (cost <= leastCost) break;
      nodes[at] = nodes[least];
      costs[at] = leastCost;
      at = least;
    }
    nodes[at] = node;
    costs[at] = cost;
    return top;
  }
}
