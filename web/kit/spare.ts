// Slow work for a match, such as robots learning a map, is done a bit a tick. Every room on a thread shares what a tick
// can spare for it, so however many have some to do, they hold up a tick no longer than one would.

/** Milliseconds of it in a tick, for all of them together. */
const MOST = 10;

/** `left` is what of that nobody has used yet. With no clock running to renew it, as in tests, there is no limit. */
export const spare = { left: Infinity };
/** As the thread starts on a tick, before any of its rooms. */
export const renewSpare = () => {
  spare.left = MOST;
};
