/** The order of the games on the shelf, by folder. A new one that isn't here comes last. */
export const SHELF = ['boom-party', 'paintball', 'splashdown', 'night-shift', 'dead-weight', 'pecking-order', 'divot-derby', 'repo-derby', 'crumple-zone', 'hung-out-to-dry', 'jailbreak', 'iron-tide'];
/** Games kept in the code, and tested, but off the shelf: nobody can pick them. */
export const OFF = ['crumple-zone', 'iron-tide', 'dead-weight', 'divot-derby', 'pecking-order', 'repo-derby'];
/** Sorts what is found in game folders, by path, leaving out those that are off. */
export const onShelf = <T>(found: Record<string, T>): T[] => {
  const folder = (path: string) => path.split('/').at(-2)!, place = (path: string) => SHELF.indexOf(folder(path)) + 1 || Infinity;
  return Object.keys(found).filter(k => !OFF.includes(folder(k))).sort((a, b) => place(a) - place(b) || (a < b ? -1 : 1)).map(k => found[k]);
};
