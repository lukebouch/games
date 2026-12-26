import type { FastifyReply } from 'fastify';

/** Nobody may remember that something wasn't there: the next version may have it. */
export const say = (res: FastifyReply, code: number, text: string) =>
  res.code(code).header('cache-control', 'no-store').type('text/plain; charset=utf-8').send(text);

/** A match's journal, as a file to download. */
export const sendJournal = (res: FastifyReply, id: string, text: string) =>
  res
    .header('cache-control', 'no-store')
    .header('content-disposition', `attachment; filename="${id}.jsonl"`)
    .type('application/x-ndjson; charset=utf-8')
    .send(text);
