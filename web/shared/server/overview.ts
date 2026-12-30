// The admin page's readings of a server whose rooms are on several threads, each with a Monitor of its own. What the
// page is sent is as from one.
import type { Incident, Mark, Place, RoomSummary, ServerPoint, Update } from '../monitor.ts';
import type { Directory } from './directory.ts';
import type { Link } from './link.ts';
import type { Log } from './log.ts';
import { ISSUES, issueOf, key, trim, updateOf } from './monitor.ts';

/** Milliseconds a thread's last second says how it is now. */
const FRESH = 2500;
const sum = (points: ServerPoint[], of: 'incoming' | 'outgoing') => points.reduce((n, p) => n + p[of], 0);

/**
 * The server as its slowest thread is, as that is what someone in a room there gets. A thread that has stopped saying
 * how it is does nothing. CPU and memory are of the whole process, so several busy threads come to more than 100%.
 */
export function together(points: ServerPoint[], at: number, whole: Pick<ServerPoint, 'cpu' | 'memory'>): ServerPoint {
  const means = points.flatMap(p => p.tickMs ?? []);
  return {
    at,
    ticks: points.length ? Math.min(...points.map(p => (at - p.at > FRESH ? 0 : p.ticks))) : 0,
    tickMs: means.length ? Math.max(...means) : undefined,
    peakMs: Math.max(0, ...points.map(p => p.peakMs)),
    ...whole,
    incoming: sum(points, 'incoming'),
    outgoing: sum(points, 'outgoing'),
  };
}

export class Overview {
  private rooms: Directory;
  private links: () => readonly Link[];
  private version: () => { build: string; serverBuild?: string };
  private boot = key();
  private history: ServerPoint[] = [];
  /** They outlast the thread they happened on. */
  private incidents: Incident[] = [];
  private last = new Map<Link, ServerPoint>();
  private cpu = process.cpuUsage();
  private at = Date.now();
  constructor(rooms: Directory, links: () => readonly Link[], version: () => { build: string; serverBuild?: string }) {
    this.rooms = rooms;
    this.links = links;
    this.version = version;
  }

  sampled(link: Link, point: ServerPoint) {
    this.last.set(link, point);
  }
  /** Once a second. */
  sample() {
    const at = Date.now();
    const ms = at - this.at;
    if (ms <= 0) return;
    this.at = at;
    const used = process.cpuUsage(this.cpu);
    this.cpu = process.cpuUsage();
    const links = this.links();
    for (const link of this.last.keys()) if (!links.includes(link)) this.last.delete(link);
    const cpu = Math.round((used.user + used.system) / (ms * 10));
    trim(this.history, together([...this.last.values()], at, { cpu, memory: process.memoryUsage.rss() }));
  }

  issue(item: Incident) {
    trim(this.incidents, item, ISSUES);
  }
  /** Something the thread with the connections wrote down, which is about no room in particular. */
  notice: Log = (level, event, fields = {}) => {
    if (level !== 'info') this.issue({ ...issueOf(level, event, fields), id: key(), at: Date.now() });
  };

  private async everywhere(code: string, first: boolean) {
    const looks = await Promise.all(this.links().map(l => l.ask('look', code, first)));
    const found = new Map(looks.flatMap(l => l?.rooms ?? []).map(r => [r.code, r]));
    // As they opened, newest first, whichever thread they are on.
    const rooms = [...this.rooms.values()].reverse().flatMap(r => found.get(r.code) ?? []);
    return { ...looks.find(l => l?.detail), rooms };
  }

  async summaries(): Promise<RoomSummary[]> {
    return (await this.everywhere('', false)).rooms;
  }
  async update(code: string, saved: number, first: boolean, lastIssue?: string): Promise<Update> {
    const look = await this.everywhere(code, first);
    const { boot, history, incidents } = this;
    const now = Date.now();
    return updateOf({ boot, history, incidents, ...this.version() }, look, { saved, first, lastIssue, now });
  }
  async page(place: Place, from?: number) {
    return (await this.rooms.get(place.room)?.link.ask('page', place, from)) ?? null;
  }
  async mark(code: string, mark: Mark) {
    return (await this.rooms.get(code)?.link.ask('mark', code, mark)) ?? null;
  }
  async incident(id: string) {
    const recent = this.incidents.find(i => i.id === id);
    if (recent) return recent;
    const found = await Promise.all(this.links().map(l => l.ask('incident', id)));
    return found.find(i => i) ?? null;
  }
  async snapshot(place: Place) {
    const link = this.rooms.get(place.room)?.link;
    const id = await link?.ask('openJournal', place);
    if (!link || !id) return null;
    return (async function* () {
      for (;;) {
        const lines = await link.ask('readJournal', id);
        if (lines === undefined) throw new Error('Journal unavailable');
        if (lines === null) return;
        yield lines;
      }
    })();
  }
}
