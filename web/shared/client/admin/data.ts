import { useEffect, useState } from 'preact/hooks';
import type { Incident, MatchSummary, RoomPoint, ServerPoint, Update } from '../../monitor.ts';

export type Data = Update & { issues: Incident[]; history: ServerPoint[]; samples: RoomPoint[] };
export type Status = 'Connecting' | 'Live' | 'Reconnecting' | 'Offline' | 'Delayed';

export async function read(path: string, signal: AbortSignal) {
  const res = await fetch(path, { signal, cache: 'no-store', redirect: 'manual' });
  if (res.status === 401 || res.type === 'opaqueredirect') location.reload();
  if (!res.ok) throw new Error(res.status === 404 ? 'This record is no longer available.' : 'Couldn’t load data. Try refreshing.');
  return res;
}

const append = <T extends { at: number }>(a: T[], p: T) => a.at(-1)?.at === p.at ? a : [...a.slice(-119), p];
export function merge(old: Data | undefined, next: Update): Data {
  const same = old?.detail?.instance === next.detail?.instance;
  const previous = old?.issues ?? [];
  const issues = next.previous ? next.issues ?? [] : next.issues ?
    [...new Map([...previous, ...next.issues].map(i => [i.id, i])).values()].slice(-200) : previous;
  return {
    ...next, issues,
    history: append(next.previous?.server ?? old?.history ?? [], next.server),
    samples: next.detail ? append(next.previous?.room ?? (same && old?.samples || []), next.detail.sample) : [],
  };
}

/** The latest snapshot replaces any stale state after a reconnect. A proxy can also hold a stream open without delivering it. */
export function useLive(code: string, refresh: number) {
  const [data, set] = useState<Data>(), [status, show] = useState<Status>('Connecting');
  useEffect(() => {
    let timer: number, stream: EventSource | undefined, request: AbortController | undefined, tries = 0;
    let signingOut = false;
    const query = code ? '?room=' + encodeURIComponent(code) : '';
    const close = () => {
      clearTimeout(timer); stream?.close(); stream = undefined; request?.abort(); request = undefined;
    };
    const recover = () => {
      close();
      if (document.hidden || signingOut) return;
      show(navigator.onLine ? 'Reconnecting' : 'Offline');
      const controller = request = new AbortController();
      read('/admin/api/snapshot' + query, controller.signal).then(r => r.json()).then(next => {
        if (!controller.signal.aborted) { set(old => merge(old, next)); show('Delayed'); }
      }).catch(() => {});
      timer = window.setTimeout(start, Math.min(10_000, 1500 * 2 ** Math.min(tries++, 3)));
    };
    const start = () => {
      close();
      if (document.hidden || signingOut) return;
      show(navigator.onLine ? 'Connecting' : 'Offline');
      if (typeof EventSource === 'undefined') { recover(); return; }
      const source = stream = new EventSource('/admin/api/live' + query);
      timer = window.setTimeout(recover, 6000);
      source.onmessage = e => {
        if (source !== stream) return;
        let next: Update;
        try { next = JSON.parse(e.data); } catch { recover(); return; }
        set(old => merge(old, next)); show('Live'); tries = 0;
        clearTimeout(timer); timer = window.setTimeout(recover, 6000);
      };
      source.onerror = () => { if (source === stream) recover(); };
    };
    // Make a just-saved note navigable before the next server event arrives.
    const marked = (e: Event) => set(old => old && { ...old, issues: [...old.issues, (e as CustomEvent<Incident>).detail].slice(-200) });
    addEventListener('admin-marked', marked);
    const signOut = () => { signingOut = true; close(); };
    const resume = (e: PageTransitionEvent) => { if (e.persisted) { signingOut = false; start(); } };
    addEventListener('admin-signout', signOut);
    start();
    document.addEventListener('visibilitychange', start);
    addEventListener('pagehide', close); addEventListener('pageshow', resume);
    addEventListener('online', start); addEventListener('offline', recover);
    return () => {
      close();
      removeEventListener('admin-signout', signOut); removeEventListener('admin-marked', marked);
      document.removeEventListener('visibilitychange', start);
      removeEventListener('pagehide', close); removeEventListener('pageshow', resume);
      removeEventListener('online', start); removeEventListener('offline', recover);
    };
  }, [code, refresh]);
  return { data, status };
}

export function useArchive(version: number | undefined, refresh: number) {
  const [files, set] = useState<MatchSummary[]>(), [failed, fail] = useState(false);
  useEffect(() => {
    if (version === undefined) return;
    const c = new AbortController();
    let retry: number;
    const update = () => {
      clearTimeout(retry);
      read('/admin/api/matches', c.signal).then(r => r.json()).then(list => {
        if (!c.signal.aborted) { set(list); fail(false); }
      }).catch(() => {
        if (c.signal.aborted) return;
        fail(true);
        retry = window.setTimeout(update, 10_000);
      });
    };
    update();
    addEventListener('online', update);
    return () => { c.abort(); clearTimeout(retry); removeEventListener('online', update); };
  }, [version, refresh]);
  return { files, failed };
}
