import { useEffect, useState } from 'preact/hooks';
import type { Incident, MatchSummary, Place, RoomSummary } from '../../monitor.ts';

export const gamePath = (id: string) => '/admin/games/' + encodeURIComponent(id);
export const matchPath = (id: string, player?: number) =>
  '/admin/matches/' + encodeURIComponent(id) + (player != null ? '?player=' + player : '');
export const issuePath = ({ id, place }: Incident, file?: MatchSummary) =>
  '/admin/issues/' + id + (file ? '?match=' + file.id : place ? livePlace(place) : '');
const livePlace = (p: Place) => '?room=' + p.room + '&instance=' + p.instance + '&round=' + p.match;
export const roomPath = (r: Pick<RoomSummary, 'code' | 'instance'> | Place, sub = '') =>
  '/admin/rooms/' + encodeURIComponent('code' in r ? r.code : r.room) + sub + '?instance=' + r.instance;
export const playerPath = (r: Pick<RoomSummary, 'code' | 'instance'> | Place, id: number) =>
  roomPath(r, '/players/' + id);
export const logPath = (r: RoomSummary | Place, line?: number) =>
  roomPath(r, '/log') + '&match=' + r.match + (line ? '&from=' + Math.max(0, line - 100) + '#line-' + line : '');
/** Where the lines of a match still being played are read from. */
export const liveLogApi = (r: RoomSummary) =>
  '/admin/api/rooms/' + r.code + '/log?instance=' + r.instance + '&match=' + r.match;
export const sameMatch = (a?: Place, b?: Place) => !!a && a.instance === b?.instance && a.match === b.match;
export const roomName = (code: string) =>
  code.startsWith('quick-') ? 'Quick Play · ' + code.slice(6, 10).toUpperCase() : code;

/** Keep filters in the link, including when coming back from a record. */
export function filter(key: string, value: string) {
  const url = new URL(location.href);
  if (key === 'from') url.hash = '';
  if (value) url.searchParams.set(key, value);
  else url.searchParams.delete(key);
  history.replaceState(history.state, '', url);
  dispatchEvent(new Event('filter'));
}

/** The visible back link also works in an installed app without a browser toolbar. */
export function returnTo(href: string) {
  const source = history.state?.source;
  if (typeof source !== 'string') return href;
  const previous = new URL(source, location.href);
  const target = new URL(href, location.href);
  if (previous.origin !== location.origin || previous.pathname !== target.pathname) return href;
  for (const [k, v] of target.searchParams) {
    if (previous.searchParams.get(k) !== v) return href;
  }
  return source;
}

/** A click with no modifier that nothing else has answered. The rest are the browser's, to open new tabs and such. */
const plainClick = (e: MouseEvent) =>
  !(e.defaultPrevented || e.button || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey);
const staysInAdmin = (a: HTMLAnchorElement) =>
  !a.target && !a.hasAttribute('download') && a.origin === location.origin && /^\/admin(?:\/|$)/.test(a.pathname);

export function useRoute() {
  const [url, set] = useState(() => new URL(location.href));
  useEffect(() => {
    const changed = () => set(new URL(location.href));
    const open = (e: MouseEvent) => {
      if (!plainClick(e)) return;
      const a = e.target instanceof Element && e.target.closest('a');
      if (!a || !staysInAdmin(a)) return;
      if (a.pathname === location.pathname && a.search === location.search && a.hash) return;
      e.preventDefault();
      const samePage = a.pathname === location.pathname;
      const back = a.classList.contains('back') && a.getAttribute('href') === history.state?.source;
      const top = back ? history.state.top : 0;
      if (location.href !== a.href)
        history.pushState({ source: location.pathname + location.search + location.hash, top: scrollY }, '', a.href);
      changed();
      window.scrollTo(0, 0);
      if (samePage) dispatchEvent(new Event('admin-route'));
      if (top) requestAnimationFrame(() => window.scrollTo(0, top));
      if (!a.hash)
        requestAnimationFrame(() => document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true }));
    };
    addEventListener('click', open);
    addEventListener('popstate', changed);
    addEventListener('filter', changed);
    return () => {
      removeEventListener('click', open);
      removeEventListener('popstate', changed);
      removeEventListener('filter', changed);
    };
  }, []);
  return url;
}
