// One run: a server, the threads that play against it, and everything gone again afterwards.
import { availableParallelism, cpus, totalmem } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { Run } from './options.ts';
import { failed, reportOf, type Report } from './report.ts';
import { serve } from './server.ts';
import type { FromWorker, Job, Result, ToWorker } from './worker.ts';

/** Clients one thread plays before another is worth starting. */
const EACH = 30;
export const threadsFor = (run: Run, cores = availableParallelism()) =>
  Math.min(run.rooms, run.workers || Math.max(1, Math.min(cores - 2, Math.ceil((run.rooms * run.players) / EACH))));
/** The most memory the server may take, so that this computer never runs out: half of it. */
const MEMORY = totalmem() / 2;
const sleep = (ms: number) => new Promise<void>(done => setTimeout(done, ms));
/** How long the computer's cores have been busy, and how long there has been, all together. */
const machine = () =>
  cpus().reduce(
    (t, { times }) => {
      const all = Object.values(times).reduce((a, b) => a + b, 0);
      return { busy: t.busy + all - times.idle, all: t.all + all };
    },
    { busy: 0, all: 0 },
  );

export async function runOnce(run: Run, say: (text: string) => void = () => {}): Promise<Report> {
  let server;
  try {
    server = await serve(run.threads);
  } catch (e) {
    return failed(run, (e as Error).message);
  }
  const workers: Worker[] = [];
  try {
    const threads = threadsFor(run);
    const ready = new Set<number>();
    const lost: string[] = [];
    const results: Result[] = [];
    let stopped = 0;
    let broke = '';
    let wake = () => {};
    /** Until it's so, or something is over that shouldn't be. */
    const until = async (so: () => boolean, seconds: number) => {
      const by = Date.now() + seconds * 1000;
      while (!so() && !broke && !server.died() && Date.now() < by) {
        await Promise.race([
          new Promise<void>(r => {
            wake = r;
          }),
          sleep(100),
        ]);
        if ((server.readings.at(-1)?.rss ?? 0) > MEMORY)
          broke = `Stopped, as the server had taken half of this computer's memory (${Math.round(MEMORY / 2 ** 20)} MB).`;
      }
      const why = server.died() ?? broke;
      if (why) throw new Error(why);
      return so();
    };
    for (let i = 0; i < threads; i++) {
      const w = new Worker(new URL('./worker.ts', import.meta.url), {
        workerData: {
          run,
          port: server.port,
          rooms: Array.from({ length: run.rooms }, (_, n) => n).filter(n => n % threads === i),
        } satisfies Job,
      });
      workers.push(w);
      w.on('error', e => {
        broke = `The test itself broke: ${e instanceof Error ? e.stack : e}`;
        wake();
      });
      w.on('message', (m: FromWorker) => {
        if (m.t === 'ready') ready.add(m.room);
        else if (m.t === 'failed') lost.push(m.why);
        else if (m.t === 'result') results.push(m.result);
        else stopped++;
        wake();
      });
    }
    const all = (m: ToWorker) => {
      for (const w of workers) w.postMessage(m);
    };
    say(
      `${run.game}: opening rooms for ${run.rooms} × ${run.players} players on ${threads} ${threads === 1 ? 'thread' : 'threads'}…`,
    );
    // Four steps of up to 30 seconds each (worker.ts START), and the threads load every game first.
    await until(() => ready.size + lost.length === run.rooms, run.ramp + 150);
    if (!ready.size) return failed(run, `No room got going: ${lost[0] ?? 'it took too long'}.`);
    say(`Rooms playing: ${ready.size}. Warming up for ${run.warmup} s, then measuring for ${run.duration}…`);
    await until(() => false, run.warmup);
    const from = performance.timeOrigin + performance.now();
    const cpu = process.cpuUsage();
    const computer = machine();
    all({ t: 'measure', seconds: run.duration });
    let rss = 0;
    const watch = setInterval(() => {
      rss = Math.max(rss, process.memoryUsage.rss());
    }, 1000);
    try {
      if (!(await until(() => results.length === threads, run.duration + 30)))
        throw new Error('The test itself fell too far behind to finish.');
    } finally {
      clearInterval(watch);
    }
    const to = from + run.duration * 1000;
    const used = process.cpuUsage(cpu);
    const after = machine();
    const took = performance.timeOrigin + performance.now() - from;
    const report = reportOf({
      run,
      ready: ready.size,
      failed: lost,
      from,
      to,
      readings: server.readings,
      trouble: [...server.trouble],
      results,
      generator: {
        cpu: (used.user + used.system) / (took * 10),
        rss,
        machine: (after.busy - computer.busy) / (after.all - computer.all || 1),
      },
    });
    all({ t: 'stop' });
    await until(() => stopped === threads, 5).catch(() => {}); // it has been measured, whatever happens now
    return report;
  } catch (e) {
    return failed(run, (e as Error).message);
  } finally {
    await Promise.all(workers.map(w => w.terminate()));
    await server.stop();
  }
}
