// A view sent once in full, and afterwards only what changed. The same on both sides: the room keeps a Tracker per
// thing it sends, and a browser rebuilds each view with `apply`.
//
// A patch is for a place whose old value both sides know:
// - a number, string, boolean or null: the new value;
// - [x]: the new value is x, whatever it is;
// - []: only as an object's member: that key is gone;
// - an object: the old value is an object or an array, and each member is a patch for that key or index. For an array
//   an index at or past the old length adds to the end, and "n" is the new length when it got shorter;
// - [0, k1, …, kn]: the old value is a list of n numbers, each with at most 3 decimals and less than 1e9 either way,
//   and each moved by its k, a whole number of thousandths: the new i-th is (Math.round(old_i * 1000) + k_i) / 1000,
//   exactly the number JSON would have given, since a whole number over 1000 is the double nearest that decimal;
// - [0, k1, …, kn] or [0, k1, …, kn, {…}]: the old value is an object, and its n members that are such numbers, in its
//   order, each moved by its k as above, 0 if it didn't. The object at the end, if there is one, is then a patch for it
//   as above, for the rest: members that are anything else, come or go, or stop being such numbers (their k being 0).
// What both sides end up with is the value as JSON has it: JSON.parse(JSON.stringify(value)), key order included.
//
// What a Tracker takes: plain data, as kit/testing/contract.ts `sound()` asks of every view. That is null, booleans,
// strings, finite numbers, arrays, and objects whose prototype is Object.prototype or null, nested as deep as JSON
// allows. Also as JSON has them: NaN and the infinities (null), -0 (0), and undefined or functions (left out of an
// object, null in an array). Anything else may come out other than JSON would have it, and nothing is spent on
// noticing:
// - an object's members are what `for...in` finds, so an enumerable member it inherits is taken, which JSON leaves out;
// - a boxed number, string or boolean is taken as an object with no members;
// - toJSON and getters may be called more than once, when a place goes whole.
// views.test.ts holds every game to this, through the real Room.
//
// The two sides are apart so that a browser, which only applies patches, isn't sent the rest.

export { apply } from './delta/apply.ts';
export { fixed } from './delta/snapshot.ts';
export { steppy } from './delta/thousandths.ts';
export { Tracker } from './delta/tracker.ts';
