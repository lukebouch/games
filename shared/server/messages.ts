// Reads the outside of what browsers send. What is inside `input` is for its game to read.
import { z } from 'zod';
import { flag, id, message, raw } from '../../kit/validate.ts';
import { BENCH_PARTS, MAX_SIGNAL } from '../protocol.ts';

// These forgive. Something that isn't text counts as none, so that the answer is about the name or the code and not the message.
const word = raw.transform(v => (typeof v === 'string' ? v : ''));
const code = word.transform(s => s.toUpperCase());
const name = word.transform(s => s.replace(/[\p{C}]/gu, '').trim().slice(0, 14));
const kind = <T extends string, S extends Parameters<typeof message>[0]>(t: T, shape: S) => [t, message({ t: z.literal(t), ...shape })] as const;

const fps = z.number().int().min(0).max(2000);
/** Milliseconds a frame or a part of one took, to the tenth. */
const ms = z.number().min(0).max(60_000).transform(v => Math.round(v * 10) / 10);
const count = (most: number) => z.number().int().min(0).max(most);
const place = z.number().min(-100_000).max(100_000).transform(v => Math.round(v * 10) / 10);
const angle = z.number().min(-1_000).max(1_000).transform(v => Math.round(v * 100) / 100);
const ratio = z.number().min(0.1).max(8);
const label = (most: number) => z.string().max(most).transform(s => s.replace(/[\p{C}]/gu, '').trim());
const tune = z.strictObject({
  noShadows: z.literal(true).optional(), ratio: z.number().min(0.25).max(4).optional(), noWater: z.literal(true).optional(),
  far: z.number().int().min(20).max(5000).optional(), noRobots: z.literal(true).optional(),
});
const detail = {
  p: z.tuple([ms, ms, ms]).optional(), slow: count(100_000).optional(), cpu: z.tuple([ms, ms]).optional(), gpu: ms.optional(),
  lt: z.tuple([count(100_000), ms]).optional(), r: z.tuple([count(1e6), count(1e9), count(10_000), count(1e6), count(1e6)]).optional(),
  q: z.tuple([z.enum(['Low', 'Medium', 'High']), ratio]).optional(), at: z.tuple([place, place, place, angle, angle]).optional(), o: tune.optional(),
};
const size = z.tuple([count(65_536), count(65_536)]);
const bench = z.tuple([fps, ms, count(100_000), ms, ms, z.union([ms, z.literal(-1)]), count(1e6), count(1e9), place, place]);
const KINDS = [
  kind('join', { name, code, token: word.transform(s => s.slice(0, 64)), back: flag }),
  kind('watch', { code }),
  kind('tv', { key: word.transform(s => s.slice(0, 64)), tv: code, code }),
  kind('cast', { tv: code }),
  kind('pick', { game: raw, settings: raw }), // the room checks these, against the game's own lists
  kind('set', { key: raw, value: raw }),
  kind('host', { id: raw }),
  kind('reset', {}), kind('start', {}), kind('setup', {}), kind('leave', {}), kind('resync', {}),
  kind('call', { on: flag, muted: flag }),
  kind('answer', { id: raw, yes: flag }),
  kind('signal', { to: id, call: id, mine: id, data: z.string().max(MAX_SIGNAL) }),
  kind('fps', { match: id, min: fps, max: fps, avg: fps, ...detail }),
  kind('device', {
    match: id, vendor: label(120), renderer: label(160), gl: z.union([z.literal(1), z.literal(2)]), tex: count(1 << 17), timer: z.boolean(),
    cores: count(1024).optional(), memory: z.number().min(0).max(4096).optional(), charging: z.boolean().optional(),
    buffer: size, screen: size, dpr: ratio, hz: count(1000), lighting: label(12), saver: z.boolean(),
  }),
  kind('tune', { id, o: tune }),
  kind('bench', { match: id, map: label(40), parts: z.array(bench).min(1).max(BENCH_PARTS) }),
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
