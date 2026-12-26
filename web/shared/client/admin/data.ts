import { useEffect, useRef, useState } from 'preact/hooks';
import type { Incident, IncidentSummary, MatchSummary, RoomPoint, ServerPoint, Update } from '../../monitor.ts';

export type Data = Update & {
  issues: IncidentSummary[];
  roomIssues: IncidentSummary[];
  history: ServerPoint[];
  samples: RoomPoint[];
};
export type Status = 'Connecting' | 'Live' | 'Reconnecting' | 'Offline' | 'Delayed';

export async function read(path: string, signal: AbortSignal) {
  const res = await fetch(path, { signal, cache: 'no-store', redirect: 'manual' });
  if (res.status === 401 || res.type === 'opaqueredirect') location.reload();
  if (!res.ok)
    throw new Error(res.status === 404 ? 'This record is no longer available.' : 'Couldn’t load data. Try refreshing.');
  return res;
}

const append = <T extends { at: number }>(a: T[], p: T) => (a.at(-1)?.at === p.at ? a : [...a.slice(-119), p]);
const add = (old: IncidentSummary[], items: IncidentSummary[] | undefined, limit: number) =>
  !items?.length ? old : [...new Map([...old, ...items].map(i => [i.id, i])).values()].slice(-limit);

export function merge(old: Data | undefined, next: Update): Data {
  const same = old?.detail?.instance === next.detail?.instance;
  const local = next.detail && next.issues?.filter(i => i.place?.instance === next.detail?.instance);
  return {
    ...next,
    issues: next.previous ? (next.issues ?? []) : add(old?.issues ?? [], next.issues, 200),
    roomIssues: add(next.previous?.issues ?? (same ? (old?.roomIssues ?? []) : []), local, 60),
    history: append(next.previous?.server ?? old?.history ?? [], next.server),
    samples: next.detail ? append(next.previous?.room ?? ((same && old?.samples) || []), next.detail.sample) : [],
  };
}

/**
 * The latest snapshot replaces any stale state after a reconnect. A proxy can also hold a stream open without
 * delivering it.
 */
export function useLive(code: string, refresh: number) {
  const [data, set] = useState<Data>();
  const [status, show] = useState<Status>('Connecting');
  useEffect(() => {
    let timer: number;
    let stream: EventSource | undefined;
    let request: AbortController | undefined;
    let tries = 0;
    let signingOut = false;
    const query = code ? '?room=' + encodeURIComponent(code) : '';
    const close = () => {
      clearTimeout(timer);
      stream?.close();
      stream = undefined;
      request?.abort();
      request = undefined;
    };
    const recover = () => {
      close();
      if (document.hidden || signingOut) return;
      show(navigator.onLine ? 'Reconnecting' : 'Offline');
      const controller = (request = new AbortController());
      // Don't interrupt a slow but successful first read when the next retry is due.
      timer = window.setTimeout(start, 15_000);
      read('/admin/api/snapshot' + query, controller.signal)
        .then(r => r.json())
        .then(next => {
          if (!controller.signal.aborted) {
            set(old => merge(old, next));
            show('Delayed');
          }
        })
        .catch(() => {})
        .finally(() => {
          if (controller.signal.aborted) return;
          clearTimeout(timer);
          timer = window.setTimeout(start, Math.min(10_000, 1500 * 2 ** Math.min(tries++, 3)));
        });
    };
    const start = () => {
      close();
      if (document.hidden || signingOut) return;
      show(navigator.onLine ? 'Connecting' : 'Offline');
      if (typeof EventSource === 'undefined') {
        recover();
        return;
      }
      const source = (stream = new EventSource('/admin/api/live' + query));
      timer = window.setTimeout(recover, 15_000);
      source.onmessage = e => {
        if (source !== stream) return;
        let next: Update;
        try {
          next = JSON.parse(e.data);
        } catch {
          recover();
          return;
        }
        set(old => merge(old, next));
        show('Live');
        tries = 0;
        clearTimeout(timer);
        timer = window.setTimeout(recover, 6000);
      };
      source.onerror = () => {
        if (source === stream) recover();
      };
    };
    // Make a just-saved note navigable before the next server event arrives.
    const marked = (e: Event) => {
      const item = (e as CustomEvent<Incident>).detail;
      set(
        old =>
          old && {
            ...old,
            issues: add(old.issues, [item], 200),
            roomIssues:
              old.detail?.instance === item.place?.instance ? add(old.roomIssues, [item], 60) : old.roomIssues,
          },
      );
    };
    addEventListener('admin-marked', marked);
    const signOut = () => {
      signingOut = true;
      close();
    };
    const resume = (e: PageTransitionEvent) => {
      if (e.persisted) {
        signingOut = false;
        start();
      }
    };
    addEventListener('admin-signout', signOut);
    start();
    document.addEventListener('visibilitychange', start);
    addEventListener('pagehide', close);
    addEventListener('pageshow', resume);
    addEventListener('online', start);
    addEventListener('offline', recover);
    return () => {
      close();
      removeEventListener('admin-signout', signOut);
      removeEventListener('admin-marked', marked);
      document.removeEventListener('visibilitychange', start);
      removeEventListener('pagehide', close);
      removeEventListener('pageshow', resume);
      removeEventListener('online', start);
      removeEventListener('offline', recover);
    };
  }, [code, refresh]);
  return { data, status };
}

type Archive = { files?: MatchSummary[]; version?: string; failed?: boolean };
/** Finish the current list even if another match ends in the meantime. Then catch up once with the newest version. */
export function useArchive(version?: string) {
  const [archive, set] = useState<Archive>({});
  const pending = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (!version || pending.current || archive.version === version) return;
    const c = (pending.current = new AbortController());
    read('/admin/api/matches', c.signal)
      .then(r => r.json())
      .then(files => {
        if (!c.signal.aborted) {
          pending.current = undefined;
          set({ files, version });
        }
      })
      .catch(() => {
        if (!c.signal.aborted) {
          pending.current = undefined;
          set({ files: archive.files, version, failed: true });
        }
      });
  }, [archive, version]);
  useEffect(() => {
    if (!archive.failed || !version) return;
    const retry = () => set({ files: archive.files });
    const timer = setTimeout(retry, 10_000);
    addEventListener('online', retry);
    return () => {
      clearTimeout(timer);
      removeEventListener('online', retry);
    };
  }, [archive, version]);
  return archive;
}
