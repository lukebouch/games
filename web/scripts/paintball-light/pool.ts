// The threads that share out one map's light at a time.
import { Worker } from 'node:worker_threads';
import type { TraceJob } from './job.ts';

export class WorkerPool {
  private readonly workers: Worker[];

  constructor(count: number) {
    const worker = new URL('./worker.ts', import.meta.url);
    this.workers = Array.from({ length: count }, () => new Worker(worker));
  }

  /** Has all of them work on it until it is done. */
  async run(job: TraceJob) {
    await Promise.all(
      this.workers.map(
        worker =>
          new Promise<void>((done, failed) => {
            const over = (error?: Error) => {
              worker.off('message', finished);
              worker.off('error', over);
              if (error) failed(error);
              else done();
            };
            const finished = () => over();
            worker.on('message', finished);
            worker.on('error', over);
            worker.postMessage(job);
          }),
      ),
    );
  }

  async close() {
    await Promise.all(this.workers.map(w => w.terminate()));
  }
}
