// What is wrong with a level as written, for tools and tests. `pieces` are those its game has. A match never needs it.
import type { Level, Placed } from './level.ts';
import type { Catalogue, Field } from './pieces/piece.ts';
import { surroundings } from './surroundings.ts';

/** What is wrong with a level as written, apart from how it plays (see judge.ts). */
export function faults(l: Level, pieces: Catalogue): string[] {
  const out = l.pieces.flatMap(p => pieceFaults(l, p, pieces));
  if (l.surroundings !== undefined) {
    const result = surroundings.safeParse(l.surroundings);
    if (!result.success) {
      for (const issue of result.error.issues)
        out.push(`${['surroundings', ...issue.path].join('.')}: ${issue.message}`);
    }
  }
  const hills = l.pieces.filter(p => p.piece === 'hill-zone').length;
  if (hills !== 1) out.push(`It has ${hills} hills and needs one`);
  return out;
}
/** Whether a piece can have this in one of its fields. */
function fits(field: Field, v: unknown): boolean {
  switch (field.kind) {
    case 'number':
      return typeof v === 'number' && !(v < field.min || v > field.max);
    case 'choice':
      return field.of.includes(v as string);
    case 'colour':
      return /^#[0-9a-f]{3}([0-9a-f]{3})?$/.test(String(v));
    case 'yes':
      return typeof v === 'boolean';
    default:
      return Array.isArray(v);
  }
}

/** What is wrong with one piece of a level as written. */
export function pieceFaults(l: Level, p: Placed, pieces: Catalogue): string[] {
  const out: string[] = [];
  const at = `${p.piece} at ${p.x}, ${p.z}`;
  let kind;
  try {
    kind = pieces.of(p.piece);
  } catch (e) {
    return [(e as Error).message];
  }
  if (![p.x, p.z, p.y ?? 0].every(Number.isFinite) || ![0, 1, 2, 3].includes(p.turn ?? 0))
    out.push(`${at} isn't anywhere`);
  if (kind.digs && (p.x % 1 || p.z % 1)) out.push(`${at} must be on whole metres`);
  if (Math.abs(p.x) > l.w / 2 || Math.abs(p.z) > l.d / 2) out.push(`${at} is off the map`);
  for (const [k, v] of Object.entries(p.set ?? {})) {
    const field = kind.fields[k];
    if (!field) out.push(`${at} has no ${k}`);
    else if (!fits(field, v)) out.push(`${at} can't have ${k} ${JSON.stringify(v)}`);
  }
  return out;
}
