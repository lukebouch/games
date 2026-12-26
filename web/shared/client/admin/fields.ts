// Reading a journal's lines, which may be from an older version of a game: any field may be missing, or anything.
export type Line = Record<string, unknown>;
export const record = (value: unknown): value is Line => !!value && typeof value === 'object' && !Array.isArray(value);
export const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export const array = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const words = (v: unknown) => (typeof v === 'string' || number(v) ? String(v) : '');

export function parseLine(raw: string): Line | undefined {
  try {
    const value: unknown = JSON.parse(raw);
    return record(value) ? value : undefined;
  } catch {
    return undefined;
  }
}
