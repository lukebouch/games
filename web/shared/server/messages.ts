// Reads the outside of what browsers send. What is inside `input` is for its game to read.
import { z } from 'zod';
import { flag, id, message, raw } from '../../kit/validate.ts';
import {
  BENCH_PARTS,
  BROWSERS,
  MAX_LOBBY_MESSAGE,
  MAX_PLAYERS,
  MAX_QUEUE,
  MAX_SAY,
  MAX_SIGNAL,
  TRIM,
  gameCodeOf,
  type Help,
} from '../protocol.ts';

// These forgive. Something that isn't text counts as none, so that the answer is about the name or the code and not the
// message.
const word = raw.transform(v => (typeof v === 'string' ? v : ''));
const code = word.transform(s => s.toUpperCase());
const name = word.transform(s =>
  s
    .replace(/[\p{C}]/gu, '')
    .trim()
    .slice(0, 14),
);
const kind = <T extends string, S extends Parameters<typeof message>[0]>(t: T, shape: S) =>
  [t, message({ t: z.literal(t), ...shape })] as const;

const fps = z.number().int().min(0).max(2000);
const pixels = z.number().int().min(0).max(20_000);
/** Milliseconds a frame or a part of one took, to the tenth. */
const ms = z
  .number()
  .min(0)
  .max(60_000)
  .transform(v => Math.round(v * 10) / 10);
const count = (most: number) => z.number().int().min(0).max(most);
const place = z
  .number()
  .min(-100_000)
  .max(100_000)
  .transform(v => Math.round(v * 10) / 10);
const angle = z
  .number()
  .min(-1_000)
  .max(1_000)
  .transform(v => Math.round(v * 100) / 100);
const dB = z.int().min(-100).max(20);
const trim = z.int().min(TRIM.min).max(TRIM.max);
const label = (most: number) =>
  z
    .string()
    .max(most)
    .transform(s => s.replace(/[\p{C}]/gu, '').trim());
const tune = z.strictObject({
  noShadows: z.literal(true).optional(),
  ratio: z.number().min(0.5).max(4).optional(),
  noWater: z.literal(true).optional(),
  far: z.number().int().min(20).max(5000).optional(),
  noRobots: z.literal(true).optional(),
});
const detail = {
  p: z.tuple([ms, ms, ms]).optional(),
  slow: count(100_000).optional(),
  cpu: z.tuple([ms, ms]).optional(),
  gpu: ms.optional(),
  lt: z.tuple([count(100_000), ms]).optional(),
  r: z.tuple([count(1e6), count(1e9), count(10_000), count(1e6), count(1e6)]).optional(),
  at: z.tuple([place, place, place, angle, angle]).optional(),
  o: tune.optional(),
};
const size = z.tuple([count(65_536), count(65_536)]);
const canvas = {
  gl: z.union([z.literal(1), z.literal(2)]).optional(),
  tex: count(1 << 17).optional(),
  timer: z.boolean().optional(),
  cores: count(1024).optional(),
  memory: z.number().min(0).max(4096).optional(),
  charging: z.boolean().optional(),
  buffer: size.optional(),
  screen: size.optional(),
  hz: count(1000).optional(),
  lighting: label(12).optional(),
};
const bench = z.tuple([
  fps,
  ms,
  count(100_000),
  ms,
  ms,
  z.union([ms, z.literal(-1)]),
  count(1e6),
  count(1e9),
  place,
  place,
]);
const KINDS = [
  kind('flag', { match: id, id, reason: z.enum(['cheating', 'disruption']) }),
  kind('quick', { protocol: raw, token: word.transform(s => s.slice(0, 64)) }),
  kind('join', { protocol: raw, name, code, token: word.transform(s => s.slice(0, 64)), back: flag }),
  kind('watch', { protocol: raw, code }),
  kind('tv', { protocol: raw, key: word.transform(s => s.slice(0, 64)), tv: code, code }),
  kind('cast', { tv: code }),
  kind('lobbyMessage', { text: z.string().max(MAX_LOBBY_MESSAGE) }),
  kind('queue', { revision: z.int().nonnegative(), games: z.array(z.string().min(1).max(64)).max(MAX_QUEUE) }),
  kind('vote', { game: z.string() }),
  kind('pick', { game: raw, settings: raw }), // the room checks these, against the game's own lists
  kind('unlock', { code: word.transform(gameCodeOf) }),
  kind('set', { key: raw, value: raw }),
  kind('setroom', { key: raw, value: raw }),
  kind('host', { id: raw }),
  kind('reset', {}),
  kind('start', {}),
  kind('setup', {}),
  kind('leave', {}),
  kind('resync', {}),
  kind('call', { on: flag, muted: flag }),
  kind('answer', { id: raw, yes: flag }),
  kind('signal', { to: id, call: id, mine: id, data: z.string().max(MAX_SIGNAL) }),
  kind('fps', {
    match: id,
    min: fps,
    max: fps,
    avg: fps,
    level: z.enum(['Low', 'Medium', 'High', 'Ultra']).optional(),
    ratio: z.number().min(0.1).max(8).optional(),
    ...detail,
  }),
  kind('device', {
    match: id,
    w: pixels,
    h: pixels,
    dpr: z.number().min(0.1).max(16),
    saver: flag,
    cap: z.number().int().min(1).max(1000).optional(),
    gpu: z.string().max(120).optional(),
    ...canvas,
  }),
  kind('tune', { id, o: tune }),
  kind('trim', { id, db: trim }),
  kind('voice', {
    call: id,
    mic: flag,
    silent: flag,
    held: flag,
    relay: flag,
    speech: z
      .object({
        noise: dB,
        now: dB.optional(),
        loud: dB.optional(),
        auto: z.int().min(-12).max(6).optional(),
      })
      .optional(),
    links: z
      .array(
        z.tuple([
          id,
          z.union([z.literal(0), z.literal(1), z.literal(2)]),
          z.string().regex(/^[hspr?]{2}$/),
          z.number().int().min(-1).max(60_000),
          z.number().min(0).max(100),
          z.union([z.literal(0), z.literal(1)]),
          count(100).optional(),
        ]),
      )
      .max(MAX_PLAYERS),
  }),
  kind('checked', {
    browser: z.enum(BROWSERS),
    gpu: z.string().max(120).optional(),
    webgl2: flag,
    slow: flag,
    held: flag,
    micBlocked: flag,
  }),
  kind('bench', { match: id, map: label(40), parts: z.array(bench).min(1).max(BENCH_PARTS) }),
  kind('input', { match: id, data: raw }),
  kind('idle', { seconds: z.number().min(0) }),
  kind('sync', { at: z.number() }),
  kind('report', {
    what: z.enum(['error', 'voice']),
    where: z.string().max(40),
    text: z.string().max(400),
    stack: z.string().max(900).optional(),
    build: z.string().max(40),
    detail: z
      .record(z.string().max(20), z.union([z.string().max(80), z.number(), z.boolean()]))
      .refine(d => Object.keys(d).length <= 8)
      .optional(),
  }),
];
/** What an admin asks for on someone's behalf. A name is held to what a player could have typed. */
export const HELP: z.ZodType<Help> = z.discriminatedUnion('do', [
  z.strictObject({ do: z.enum(['reload', 'mute', 'unmute', 'redial', 'letin', 'remove']) }),
  z.strictObject({ do: z.literal('ease'), on: z.boolean() }),
  z.strictObject({ do: z.literal('trim'), db: trim }),
  z.strictObject({ do: z.literal('rename'), name: name.pipe(z.string().min(1)) }),
  z.strictObject({ do: z.literal('say'), text: z.string().trim().min(1).max(MAX_SAY) }),
]);
const by = new Map<unknown, (typeof KINDS)[number][1]>(KINDS);
export type Message = NonNullable<ReturnType<(typeof KINDS)[number][1]>>;
export type MessageOf<T extends Message['t']> = Extract<Message, { t: T }>;
/** What makes a connection someone's. Each says which protocol its page speaks: one that says none speaks the first. */
export type Entry = MessageOf<'join' | 'quick' | 'watch' | 'tv'>;
export const isEntry = (m: Message): m is Entry => m.t === 'join' || m.t === 'quick' || m.t === 'watch' || m.t === 'tv';
/** Null for anything that isn't a message, or is one that means nothing. */
export function read(data: string): Message | null {
  let m: unknown;
  try {
    m = JSON.parse(data);
  } catch {
    return null;
  }
  return by.get((m as { t?: unknown } | null)?.t)?.(m) ?? null;
}
