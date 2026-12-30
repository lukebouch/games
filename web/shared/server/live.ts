import type { ServerResponse } from 'node:http';
import type { Update } from '../monitor.ts';

type Read = (code: string, first: boolean, issue?: string) => Update | Promise<Update>;

/** Signed-in admin pages. The first message rebuilds the charts, then each second brings one new point. */
export class Live {
  private pages = new Set<ServerResponse>();
  private read: Read;
  constructor(read: Read) {
    this.read = read;
  }

  open(res: ServerResponse, code: string) {
    if (this.pages.size >= 24) {
      res.writeHead(503, { 'cache-control': 'no-store' }).end();
      return;
    }
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store, no-transform',
      'x-accel-buffering': 'no',
    });
    res.socket?.setNoDelay(true);
    this.pages.add(res);
    let first = true;
    let issue: string | undefined;
    let blocked = 0;
    let reading = false;
    const send = async () => {
      if (reading) return; // a thread that is slow to answer is asked once at a time
      // Give a slow phone time to receive the history, without queuing stale updates behind it.
      if (res.writableNeedDrain) {
        if (++blocked >= 15) res.destroy();
        return;
      }
      blocked = 0;
      reading = true;
      try {
        const data = await this.read(code, first, issue);
        if (res.writableEnded || res.destroyed) return;
        res.write(`data: ${JSON.stringify(data)}\n\n`);
        if (data.issues) issue = data.issues.at(-1)?.id;
        first = false;
      } catch {
        res.end();
      } finally {
        reading = false;
      } // an unavailable reading must never stop a game
    };
    const timer = setInterval(() => void send(), 1000);
    res.on('close', () => {
      clearInterval(timer);
      this.pages.delete(res);
    });
    void send();
  }

  /** Force fresh authentication on logout, including other open tabs. */
  close() {
    for (const res of this.pages) res.end();
  }
}
