// Helpers for the level's source (level.ts): what is put down, twins, and blocks of decoration in frames of their own.
export type Set = Record<string, unknown>;
export type Placed = { piece: string; x: number; z: number; y?: number; turn?: number; set?: Set; abs?: number };
export type Opt = { y?: number; abs?: number; turn?: number; set?: Set };
export const list: Placed[] = [];
export const r3 = (n: number) => Math.round(n * 1000) / 1000 || 0;
export const put = (piece: string, x: number, z: number, o: Opt = {}) => { list.push({ piece, x: r3(x), z: r3(z), ...(o.y !== undefined ? { y: o.y } : {}), ...(o.abs !== undefined ? { abs: o.abs } : {}), ...(o.turn ? { turn: ((o.turn % 4) + 4) % 4 } : {}), ...(o.set && Object.keys(o.set).length ? { set: o.set } : {}) }); };
const other = (set?: Set) => set && 'team' in set ? { ...set, team: set.team === 'red' ? 'blue' : 'red' } : set;
/** On the west bank, and its twin on the east. `east` changes the twin's fields (colours, mostly), its piece or its turn. */
export type East = { piece?: string; set?: Set; turn?: number; fresh?: boolean };
export const both = (piece: string, x: number, z: number, o: Opt = {}, east: East = {}) => {
  put(piece, x, z, o);
  put(east.piece ?? piece, -x, -z, { ...o, turn: east.turn ?? (o.turn ?? 0) + 2, set: east.fresh ? east.set : { ...other(o.set), ...east.set } });
};
/** A solid block w, h, d that nobody stands on, as a piece's twin: `{ piece: 'block', ...block(...) }`. */
export const block = (w: number, h: number, d: number, c: string): East => ({ piece: 'block', fresh: true, set: { w, h, d, c, standable: false } });
/** A point of a thing built round 0, 0 facing south, once it is turned `t` quarters and set at ox, oz. */
const spin = (x: number, z: number, t: number): [number, number] => { for (let i = 0; i < ((t % 4) + 4) % 4; i++) [x, z] = [-z, x]; return [x, z]; };
/** A block nothing touches: w wide (x), h high, d deep (z), its bottom at absolute height y. */
export const deco = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, rel = false) => put('block', x, z, { [rel ? 'y' : 'abs']: r3(y), set: { w: r3(Math.max(0.1, w)), h: r3(Math.max(0.1, h)), d: r3(Math.max(0.1, d)), c, kind: 'decoration' } });
/** Blocks and pieces in a frame of their own: round ox, oz at height oy, turned t quarters. `p` and `d` put one thing; `both` and `solid` a twinned pair. */
export function frame(ox: number, oz: number, t = 0, oy = 0, rel = false) {
  const at = (x: number, z: number): [number, number] => { const [a, b] = spin(x, z, t); return [ox + a, oz + b]; };
  const opt = (o: Opt): Opt => rel ? { ...o, ...(o.abs !== undefined ? { abs: undefined, y: oy + o.abs } : {}), turn: (o.turn ?? 0) + t } : { ...o, ...(o.abs !== undefined ? { abs: oy + o.abs } : oy && o.y === undefined ? { abs: oy } : {}), turn: (o.turn ?? 0) + t };
  return {
    at, t, oy,
    d(x: number, y: number, z: number, w: number, h: number, d: number, c: string) { const [a, b] = at(x, z); deco(a, oy + y, b, t % 2 ? d : w, h, t % 2 ? w : d, c, rel); },
    p(piece: string, x: number, z: number, o: Opt = {}) { const [a, b] = at(x, z); put(piece, a, b, opt(o)); },
    both(piece: string, x: number, z: number, o: Opt = {}, east: East = {}) { const [a, b] = at(x, z); both(piece, a, b, opt(o), east.turn !== undefined ? { ...east, turn: east.turn + t } : east); },
    /** A block that stops people and paint, which nobody stands on, and its twin in another colour. */
    solid(x: number, y: number, z: number, w: number, h: number, d: number, c: string, east = c) { const [a, b] = at(x, z); both('block', a, b, { ...(oy + y ? { [rel ? 'y' : 'abs']: oy + y } : {}), set: { w: t % 2 ? d : w, h, d: t % 2 ? w : d, c, standable: false } }, { set: { c: east } }); },
    sub(x: number, z: number, turn = 0, y = 0) { const [a, b] = at(x, z); return frame(a, b, t + turn, oy + y, rel); },
  };
}
export type Frame = ReturnType<typeof frame>;
/** The frame of whatever is half way round the map from `f`. */
export const twin = (f: Frame) => { const [x, z] = f.at(0, 0); return frame(-x, -z, f.t + 2, f.oy); };

// ---- Colours (DESIGN.md section 6)
export const ROCK = '#c9683c', FLOOR = '#d99a62', SAND = '#e6b877', DUST = '#e2a86a', STREET = '#dcae78', BOARD = '#b98352', TIMBER = '#7a5232', DARK = '#5e3f28', INK = '#4a3628';
export const MINT = '#a8e0c4', BUTTER = '#f6dc8a', SALMON = '#f4a58c', SKYBLUE = '#a4d4ee', WHITE = '#f7f1e3', BARN = '#c8402f', CANVAS = '#efe3c2', LILAC = '#cbb6e6', PEACH = '#f7c59f';
export const TRACK = '#d6a26c', PATH = '#e8bc84', IRON = '#6d7280', TIN = '#d5dae0', BRASS = '#d9a441', SACK = '#e2d3ae', SAGE = '#9fb08a', FERN = '#7cc267', TEAL = '#3fa7a0', RED = '#c8402f', GOLD = '#f2c14a', DIRT = '#a8603c';

