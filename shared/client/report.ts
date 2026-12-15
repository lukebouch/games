// Tells the server what went wrong in this browser, for it to write down. Players never see any of this.
import type { ClientMsg, Report } from '../protocol.ts';
import { BUILD } from './fresh.ts';

/** Of each kind in a page's whole life, so that one broken frame can't send sixty a second. The same one goes only once. */
const MOST = 20, LONGEST = 1000;
const left: Record<Report['what'], number> = { error: MOST, voice: MOST };
let link: { ready: () => boolean; send: (m: ClientMsg) => void } | null = null;
const seen = new Set<string>(), held: Report[] = [];

/** Where they go. Until there is a connection they wait, and only the first few. */
export function reportTo(ready: () => boolean, send: (m: ClientMsg) => void) { link = { ready, send }; flush(); }
/** Sends any that waited for a connection. */
export function flush() { while (held.length && link?.ready()) link.send(held.shift()!); }

/** The last few errors, for a bug report to carry. */
const lately: string[] = [];
export const recentErrors = () => [...lately];

export function report(what: Report['what'], where: string, text: string, o: { stack?: string; detail?: Report['detail'] } = {}) {
  if (what === 'error') { lately.push(`${where}: ${text}`.slice(0, 400)); if (lately.length > 10) lately.shift(); }
  const key = `${what} ${where} ${text} ${JSON.stringify(o.detail ?? '')}`;
  if (left[what] <= 0 || seen.has(key)) return;
  seen.add(key); left[what]--;
  const r: Report = { t: 'report', what, where: where.slice(0, 40), text: text.slice(0, 300), build: BUILD, ...o };
  // Within what the server takes, by giving up the end of the stack.
  while (r.stack !== undefined && JSON.stringify(r).length > LONGEST) r.stack = r.stack.length > 100 ? r.stack.slice(0, r.stack.length - 100) : undefined;
  if (JSON.stringify(r).length > LONGEST) delete r.detail;
  held.push(r);
  if (held.length > 2 * MOST) held.shift();
  flush();
}
export function reportError(where: string, e: unknown) {
  const err = e instanceof Error ? e : null;
  report('error', where, err ? `${err.name}: ${err.message}` : String(e), err?.stack ? { stack: err.stack } : {});
}

/** Anything nothing else caught. */
export function catchAll() {
  addEventListener('error', e => {
    // Another site's script says no more than this, and a file that didn't load says nothing.
    if (!e.message || e.message === 'Script error.') return;
    reportError(`page ${e.filename?.split('/').pop() ?? ''}:${e.lineno}`, e.error ?? e.message);
  });
  addEventListener('unhandledrejection', e => reportError('promise', e.reason));
}
