// Noticing that the server has been updated since this page was loaded.
import { QUICK } from '../protocol.ts';
declare const __BUILD__: string;
/** This page's build, put there by the bundler. Nothing in development. */
export const BUILD = typeof __BUILD__ === 'string' ? __BUILD__ : '';
declare const __BUILT__: number;
/** When this page was built, which is when the games were last deployed. 0 in development. */
export const BUILT = typeof __BUILT__ === 'number' ? __BUILT__ : 0;
/** "Updated Dec 1, 2026, 3:42 PM", in the reader's own language and time zone. Nothing in development. */
export const updated = (at = BUILT) => at ? `Updated ${new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}` : '';

/** What to do about the server being on another build: say so, or reload by itself. Only try once per build to avoid a refresh loop. */
export function stale(mine: string, theirs: string, tried: string | null): '' | 'say' | 'reload' {
  if (!mine || !theirs || mine === theirs) return '';
  return tried !== null && tried !== theirs ? 'reload' : 'say';
}
const TRIED = 'reloaded', BACK = 'rejoin', LAST = 'reloadTime';
/** The build last reloaded for, or null if that can't be remembered. */
export function tried() { try { return sessionStorage.getItem(TRIED) ?? ''; } catch { return null; } }
type Back = { code: string; spectating: boolean; name: string; restarted?: boolean; draft?: boolean };
/** Reloads, and comes back into the same room. `restarted` is that the server restarted meanwhile, as for an update. */
export function reload(to: Back, build: string, manual = false) {
  try {
    // The deploy feed and socket can point at different builds during a rollout.
    if (!manual && Date.now() - Number(sessionStorage.getItem(LAST)) < 30_000) return false;
    sessionStorage.setItem(LAST, String(Date.now()));
    sessionStorage.setItem(TRIED, build);
    sessionStorage.setItem(BACK, JSON.stringify(to));
  } catch { if (!manual) return false; }
  location.reload();
  return true;
}
/** Where this page was before it reloaded itself. Only told once. */
export function comingBack(): Back | null {
  try {
    const raw = sessionStorage.getItem(BACK);
    sessionStorage.removeItem(BACK);
    const to = raw ? JSON.parse(raw) : null;
    return typeof to?.code === 'string' && (to.draft || (to.code && (to.code === QUICK || to.spectating || to.name))) ? to : null;
  } catch { return null; }
}
