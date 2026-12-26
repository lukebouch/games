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

/** How long a stream may take to deliver its first update, and then each one after it. */
const FIRST_UPDATE_MS = 15_000;
const NEXT_UPDATE_MS = 6000;
/** Wait longer after each failure, from 1.5 seconds up to 10. */
const retryDelay = (tries: number) => Math.min(10_000, 1500 * 2 ** Math.min(tries, 3));

type Heard = { update: (next: Update) => void; status: (status: Status) => void };

/**
 * Hears the server's live updates. A proxy can hold a stream open without delivering it, so a silent one is dropped,
 * and a snapshot is read in its place before trying again.
 */
class Feed {
  private timer: number | undefined;
  private stream?: EventSource;
  private request?: AbortController;
  private tries = 0;
  private signingOut = false;
  private readonly query: string;
  private readonly on: Heard;

  constructor(code: string, on: Heard) {
    this.query = code ? '?room=' + encodeURIComponent(code) : '';
    this.on = on;
  }

  readonly close = () => {
    clearTimeout(this.timer);
    this.stream?.close();
    this.stream = undefined;
    this.request?.abort();
    this.request = undefined;
  };

  readonly start = () => {
    this.close();
    if (document.hidden || this.signingOut) return;
    this.on.status(navigator.onLine ? 'Connecting' : 'Offline');
    if (typeof EventSource === 'undefined') {
      this.recover();
      return;
    }
    const source = (this.stream = new EventSource('/admin/api/live' + this.query));
    this.after(FIRST_UPDATE_MS, this.recover);
    source.onmessage = e => {
      if (source === this.stream) this.receive(e.data);
    };
    source.onerror = () => {
      if (source === this.stream) this.recover();
    };
  };

  readonly recover = () => {
    this.close();
    if (document.hidden || this.signingOut) return;
    this.on.status(navigator.onLine ? 'Reconnecting' : 'Offline');
    const controller = (this.request = new AbortController());
    // Don't interrupt a slow but successful first read when the next retry is due.
    this.after(FIRST_UPDATE_MS, this.start);
    read('/admin/api/snapshot' + this.query, controller.signal)
      .then(r => r.json())
      .then(next => {
        if (controller.signal.aborted) return;
        this.on.update(next);
        this.on.status('Delayed');
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) this.after(retryDelay(this.tries++), this.start);
      });
  };

  readonly signOut = () => {
    this.signingOut = true;
    this.close();
  };

  /** Safari and others keep a left page alive, and show it again just as it was. */
  readonly resume = (e: PageTransitionEvent) => {
    if (!e.persisted) return;
    this.signingOut = false;
    this.start();
  };

  private receive(data: string) {
    let next: Update;
    try {
      next = JSON.parse(data);
    } catch {
      this.recover();
      return;
    }
    this.on.update(next);
    this.on.status('Live');
    this.tries = 0;
    this.after(NEXT_UPDATE_MS, this.recover);
  }

  private after(ms: number, then: () => void) {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(then, ms);
  }
}

/** Make a just-saved note navigable before the next server event arrives. */
const withMark = (old: Data, item: Incident): Data => ({
  ...old,
  issues: add(old.issues, [item], 200),
  roomIssues: old.detail?.instance === item.place?.instance ? add(old.roomIssues, [item], 60) : old.roomIssues,
});

/** The latest snapshot replaces any stale state after a reconnect. */
export function useLive(code: string, refresh: number) {
  const [data, set] = useState<Data>();
  const [status, show] = useState<Status>('Connecting');
  useEffect(() => {
    const feed = new Feed(code, { update: next => set(old => merge(old, next)), status: show });
    const marked = (e: Event) => set(old => old && withMark(old, (e as CustomEvent<Incident>).detail));
    addEventListener('admin-marked', marked);
    addEventListener('admin-signout', feed.signOut);
    feed.start();
    document.addEventListener('visibilitychange', feed.start);
    addEventListener('pagehide', feed.close);
    addEventListener('pageshow', feed.resume);
    addEventListener('online', feed.start);
    addEventListener('offline', feed.recover);
    return () => {
      feed.close();
      removeEventListener('admin-signout', feed.signOut);
      removeEventListener('admin-marked', marked);
      document.removeEventListener('visibilitychange', feed.start);
      removeEventListener('pagehide', feed.close);
      removeEventListener('pageshow', feed.resume);
      removeEventListener('online', feed.start);
      removeEventListener('offline', feed.recover);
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
