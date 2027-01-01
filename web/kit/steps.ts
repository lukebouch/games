// Work that can be done a step at a time, as a generator that yields wherever it may be left for a while.

/** Whether what a function gave is work still to do, rather than anything else it may give. */
export const isWork = (gave: unknown): gave is Generator<void> =>
  typeof (gave as Generator | null)?.next === 'function';
/** Does all that is left of it in one go. */
export function finish<T>(work: Iterator<unknown, T>): T {
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}
/** Goes on with it as part of work that yields how far along it is, which is `at` all the while. */
export function* during<T>(at: number, work: Generator<void, T>): Generator<number, T> {
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
    yield at;
  }
}
