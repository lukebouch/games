import type { ServerResponse } from 'node:http';
import type { Update } from '../monitor.ts';

/** Signed-in admin pages. The first message rebuilds the charts, then each second brings one new point. */
export class Live {
  private pages = new Set<ServerResponse>();
  private read: (code: string, first: boolean, issue?: string) => Update;
  constructor(read: (code: string, first: boolean, issue?: string) => Update) {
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
    const send = () => {
      // Give a slow phone time to receive the history, without queuing stale updates behind it.
      if (res.writableNeedDrain) {
        if (++blocked >= 15) res.destroy();
        return;
      }
      blocked = 0;
      try {
        const data = this.read(code, first, issue);
        res.write(`data: ${JSON.stringify(data)}\n\n`);
        if (data.issues) issue = data.issues.at(-1)?.id;
        first = false;
      } catch {
        res.end();
      } // an unavailable reading must never stop a game
    };
    const timer = setInterval(send, 1000);
    res.on('close', () => {
      clearInterval(timer);
      this.pages.delete(res);
    });
    send();
  }

  /** Force fresh authentication on logout, including other open tabs. */
  close() {
    for (const res of this.pages) res.end();
  }
}
