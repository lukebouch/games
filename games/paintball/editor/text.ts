// A level as the words in its file, both ways. Written exactly as the shipped levels are: the settings, then one piece to a line.
// Zod is checked with here, and only here in a browser: the editor is loaded by itself, so nobody playing fetches it.
import * as z from 'zod/mini';
import type { Level, Placed } from '../level.ts';
import { pieceOf, type Field } from '../pieces/index.ts';
import { FILLS, MOST_LARGE } from '../rules.ts';

const HEAD = ['name', 'w', 'd', 'ground', 'soil', 'lining', 'palette', 'surroundings', 'robots'] as const;
export const PALETTE = ['sky', 'fog', 'ground', 'sun', 'hemiSky', 'hemiGround'] as const;
const PIECE = ['piece', 'x', 'z', 'y', 'turn', 'set'] as const;

/** A piece with its keys in the file's order and nothing that is left out. */
export function tidyKeys(p: Placed): Placed {
  const o: Record<string, unknown> = {};
  for (const k of PIECE) if (p[k] !== undefined) o[k] = p[k];
  return o as Placed;
}
/** One piece, as its line in the file. */
export const line = (p: Placed) => JSON.stringify(tidyKeys(p));

/** The level as its file. */
export function write(l: Level): string {
  const head: Record<string, unknown> = {};
  for (const k of HEAD) if (l[k] !== undefined) head[k] = l[k];
  const top = JSON.stringify(head, null, 2).slice(0, -2);
  return `${top},\n  "pieces": ${l.pieces.length ? `[\n${l.pieces.map(p => '    ' + line(p)).join(',\n')}\n  ]` : '[]'}\n}\n`;
}

export type Read = { level: Level; wrong?: undefined } | { level?: undefined; wrong: string[] };

/** Metres along a side of the map, at most. */
const SIZE = 400;
/** No number in a level is further than this from 0. Far off any map, as what has been left out there is still the maker's to fetch back. */
const FAR = 10000;
const num = (wrong: string, far = wrong) => z.number(wrong).check(z.minimum(-FAR, far), z.maximum(FAR, far));
const n = num('');
const LISTS = {
  openings: z.nullable(z.array(z.tuple([n, n, n, n]))),
  gaps: z.array(z.tuple([z.enum(['n', 'e', 's', 'w']), n, n])),
  points: z.array(z.tuple([n, n])).check(z.minLength(2)),
  dabs: z.array(z.tuple([n, n, z.number().check(z.positive()), n])),
};
const SHOULD = {
  openings: 'Openings are [[middle along, width, bottom, top], …], or null to leave it to the piece.',
  gaps: 'Gaps are [["n", middle along, width], …], with a side of n, e, s or w.',
  points: 'Points are [[x, z], [x, z], …], two or more.',
  dabs: 'Dabs are [[x, z, size, height], …], each size more than 0.',
};
const isList = (k: Field['kind']): k is keyof typeof LISTS => Object.hasOwn(LISTS, k);
/** What is wrong with a value for a field of this kind, or null. Only lists: the rest are for `faults`. */
export const wrongFor = (k: Field['kind'], v: unknown) => (!isList(k) || LISTS[k].safeParse(v).success ? null : SHOULD[k]);
const fieldsOf = (id: string) => { try { return pieceOf(id).fields; } catch { return {}; } };

const XZ = 'needs numbers for "x" and "z".', xz = num(XZ, `has an "x" or "z" more than ${FAR} m from the middle.`);
const piece = z.strictObject({
  piece: z.string('needs "piece", the name of one.'),
  x: xz, z: xz,
  y: z.optional(num('has a "y" that isn’t a number.', `has a "y" more than ${FAR} m up or down.`)),
  turn: z.optional(z.int('has a "turn" that isn’t 0, 1, 2 or 3.')),
  set: z.optional(z.looseObject({}, 'has a "set" that isn’t { … }.')),
}, 'should be { … }.').check(c => {
  const fields = fieldsOf(c.value.piece);
  for (const [k, v] of Object.entries(c.value.set ?? {})) {
    const wrong = Object.hasOwn(fields, k) ? wrongFor(fields[k].kind, v) : null;
    if (wrong) c.issues.push({ code: 'custom', input: v, message: `has a “${k}” that won’t do. ${wrong}` });
  }
});
/** Whether these can be put in a level that `read` will take back. */
export const arePieces = (v: unknown): v is Placed[] => z.array(piece).safeParse(v).success;

const side = (k: string, what: string) => { const m = `It needs "${k}", its ${what} in metres.`; return z.number(m).check(z.positive(m), z.maximum(SIZE, `"${k}" can’t be more than ${SIZE} metres.`)); };
const colour = (wrong: string) => z.optional(z.string(wrong));
const ROBOTS = '"robots" should be how many play, robots included, for each setting, like {"few": 2, "normal": 4, "lots": 8}.';
const crowd = z.int(ROBOTS).check(z.minimum(1, ROBOTS), z.maximum(MOST_LARGE, ROBOTS));
const GROUND = '"ground" should be two colours, like ["#78bd4e", "#83c957"].';
const level = z.strictObject({
  name: z.string('It needs a "name" in quotes.'),
  w: side('w', 'width'), d: side('d', 'depth'),
  ground: z.optional(z.tuple([z.string(GROUND), z.string(GROUND)], GROUND)),
  soil: colour('"soil" should be a colour in quotes.'), lining: colour('"lining" should be a colour in quotes.'),
  palette: z.optional(z.strictObject(Object.fromEntries(PALETTE.map(k => [k, colour(`The palette’s ${k} should be a colour in quotes.`)])), '"palette" should be { … } of colours.')),
  surroundings: z.optional(z.string('"surroundings" should be a name in quotes, like "valley".')),
  robots: z.optional(z.strictObject(Object.fromEntries(FILLS.map(k => [k, crowd])) as Record<(typeof FILLS)[number], typeof crowd>, ROBOTS)),
  pieces: z.array(piece, 'It needs "pieces": [ … ].'),
});

/** What Zod found, in words. */
function words(v: { pieces?: unknown }, i: z.core.$ZodIssue): string[] {
  const [part, at] = i.path, keys = i.code === 'unrecognized_keys' ? i.keys : null;
  if (part === 'pieces' && at !== undefined) {
    const id = (v.pieces as ({ piece?: unknown } | null)[])[at as number]?.piece, who = `Piece ${+String(at) + 1}${typeof id === 'string' ? ` (${id})` : ''}`;
    return keys ? keys.map(k => `${who} has “${k}”, which a piece doesn’t.`) : [`${who} ${i.message}`];
  }
  if (!keys) return [i.message];
  return keys.map(k => (part === 'palette' ? `The palette has no “${k}”. It has ${PALETTE.join(', ')}.` : `A level has no “${k}”.`));
}

/** Where in the text a JSON.parse error points, in words. */
function whereIs(text: string, e: Error): string {
  const at = /position (\d+)/.exec(e.message), lc = /line (\d+) column (\d+)/.exec(e.message);
  if (lc) return ` on line ${lc[1]}`;
  if (!at) return '';
  return ` on line ${text.slice(0, +at[1]).split('\n').length}`;
}

/** Reads a level's file, or says in plain words what is wrong with it. Never throws. Pieces nobody knows are kept, for `faults` to name. */
export function read(text: string): Read {
  if (!text.trim()) return { wrong: ['There is nothing there.'] };
  let v: unknown;
  try { v = JSON.parse(text); } catch (e) { return { wrong: [`It isn’t written as JSON should be${whereIs(text, e as Error)}. Check for a missing comma, quote or bracket.`] }; }
  const r = level.safeParse(v);
  if (r.success) return { level: v as Level };
  if (r.error.issues.some(i => !i.path.length && i.code === 'invalid_type')) return { wrong: ['It should be one { … } with the level in it.'] };
  // A piece's x and z, or a wrong pair of colours, say the same thing twice.
  const wrong = [...new Set(r.error.issues.flatMap(i => words(v as object, i)))];
  return { wrong: wrong.length > 12 ? [...wrong.slice(0, 12), `…and ${wrong.length - 12} more.`] : wrong };
}
