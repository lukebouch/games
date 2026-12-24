// Reads the outside of what browsers send. What is inside `input` is for its game to read.
import { z } from 'zod';
import { flag, id, message, raw } from '../../kit/validate.ts';
import { MAX_SIGNAL } from '../protocol.ts';

// These forgive. Something that isn't text counts as none, so that the answer is about the name or the code and not the message.
const word = raw.transform(v => (typeof v === 'string' ? v : ''));
const code = word.transform(s => s.toUpperCase());
const name = word.transform(s => s.replace(/[\p{C}]/gu, '').trim().slice(0, 14));
const kind = <T extends string, S extends Parameters<typeof message>[0]>(t: T, shape: S) => [t, message({ t: z.literal(t), ...shape })] as const;

const fps = z.number().int().min(0).max(2000);
const pixels = z.number().int().min(0).max(20_000);
const KINDS = [
  kind('flag', { match: id, id, reason: z.enum(['cheating', 'disruption']) }),
  kind('quick', { protocol: raw, token: word.transform(s => s.slice(0, 64)) }),
  kind('join', { protocol: raw, name, code, token: word.transform(s => s.slice(0, 64)), back: flag }),
  kind('watch', { protocol: raw, code }),
  kind('tv', { protocol: raw, key: word.transform(s => s.slice(0, 64)), tv: code, code }),
  kind('cast', { tv: code }),
  kind('pick', { game: raw, settings: raw }), // the room checks these, against the game's own lists
  kind('set', { key: raw, value: raw }),
  kind('host', { id: raw }),
  kind('reset', {}), kind('start', {}), kind('setup', {}), kind('leave', {}), kind('resync', {}),
  kind('call', { on: flag, muted: flag }),
  kind('answer', { id: raw, yes: flag }),
  kind('signal', { to: id, call: id, mine: id, data: z.string().max(MAX_SIGNAL) }),
  kind('fps', { match: id, min: fps, max: fps, avg: fps, level: z.enum(['Low', 'Medium', 'High', 'Ultra']).optional(), ratio: z.number().min(0.1).max(8).optional() }),
  kind('device', { match: id, w: pixels, h: pixels, dpr: z.number().min(0.1).max(16), saver: flag, cap: z.number().int().min(1).max(1000).optional(), gpu: z.string().max(120).optional() }),
  kind('input', { match: id, data: raw }),
  kind('sync', { at: z.number() }),
  kind('report', {
    what: z.enum(['error', 'voice']), where: z.string().max(40), text: z.string().max(400), stack: z.string().max(900).optional(), build: z.string().max(40),
    detail: z.record(z.string().max(20), z.union([z.string().max(80), z.number(), z.boolean()])).refine(d => Object.keys(d).length <= 8).optional(),
  }),
];
const by = new Map<unknown, (typeof KINDS)[number][1]>(KINDS);
/** Null for anything that isn't a message, or is one that means nothing. */
export function read(data: string) {
  let m: unknown;
  try { m = JSON.parse(data); } catch { return null; }
  return by.get((m as { t?: unknown } | null)?.t)?.(m) ?? null;
}
