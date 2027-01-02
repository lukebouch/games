/** The order of the games on the shelf, by folder. A new one that isn't here comes last. */
export const SHELF = [
  'paintball',
  'splashdown',
  'last-wizard-standing',
  'putter-cove',
  'moving-day',
  'boom-party',
  'signal-cabin',
  'hung-out-to-dry',
  'night-shift',
  'rapid-rescue',
  'jailbreak',
  'moon-market',
  'doodle-dash',
  'tanks-rebirth',
  'button-bonk',
];
/** Games kept in the code, and tested, but off the shelf: nobody can pick them. */
export const OFF: string[] = [];
/** Games a room can only pick once its host has entered a game code (GAME_CODES on the server). */
export const LOCKED = ['tanks-rebirth'];
/** Sorts what is found in game folders, by path, leaving out those that are off. */
export const onShelf = <T>(found: Record<string, T>, off = OFF): T[] => {
  const folder = (path: string) => path.split('/').at(-2)!;
  const place = (path: string) => SHELF.indexOf(folder(path)) + 1 || Infinity;
  return Object.keys(found)
    .filter(k => !off.includes(folder(k)))
    .sort((a, b) => place(a) - place(b) || (a < b ? -1 : 1))
    .map(k => found[k]);
};
