import { stir } from './hash.ts';

/** Remembers which light was worked out for a spot. An open hash table, as it is asked for every corner of a quick bake. */
export class ShadeCache {
  private slots: number;
  private count = 0;
  private keys: Int32Array;
  /** What each key was set to, or -1 where a slot is free. */
  private values: Int32Array;

  /** `slots` is a power of two. */
  constructor(slots: number) {
    this.slots = slots;
    this.keys = new Int32Array(slots);
    this.values = new Int32Array(slots).fill(-1);
  }

  /** What the key was set to, or -1. */
  get(key: number): number {
    const { keys, values } = this;
    const mask = this.slots - 1;
    let slot = stir(key) & mask;
    for (;;) {
      const value = values[slot];
      if (value < 0 || keys[slot] === key) return value;
      slot = (slot + 1) & mask;
    }
  }
  /** For a key that has no value yet. */
  add(key: number, value: number) {
    if (++this.count * 2 > this.slots) this.grow();
    this.put(key, value);
  }
  private put(key: number, value: number) {
    const { keys, values } = this;
    const mask = this.slots - 1;
    let slot = stir(key) & mask;
    while (values[slot] >= 0) slot = (slot + 1) & mask;
    keys[slot] = key;
    values[slot] = value;
  }
  private grow() {
    const { keys, values } = this;
    this.slots *= 2;
    this.keys = new Int32Array(this.slots);
    this.values = new Int32Array(this.slots).fill(-1);
    for (let i = 0; i < keys.length; i++) if (values[i] >= 0) this.put(keys[i], values[i]);
  }
}
