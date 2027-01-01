// Loaded into the server under test before anything of its own (node --import), and into no other. It reads the
// monitoring that the admin page uses, tick by tick, and passes it on once a second. Nothing about how the server plays
// is changed.
import { rmSync } from 'node:fs';
import { Server, type AddressInfo } from 'node:net';
import { performance } from 'node:perf_hooks';
import { BroadcastChannel, isMainThread, threadId } from 'node:worker_threads';
import { Monitor } from '../../shared/server/monitor.ts';
import { Traffic } from '../../shared/server/traffic.ts';
import type { Room } from '../../shared/server/room.ts';

/** Bytes, messages and trouble since the room opened, as Traffic counts them. */
export type RoomReading = {
  code: string;
  bytesIn: number;
  bytesOut: number;
  messagesOut: number;
  blockedViews: number;
  resyncRequests: number;
  disconnections: number;
  /** This second's simulation, in milliseconds. */
  ms: number;
  ticks: number;
  peak: number;
};
/**
 * One second of one of the server's threads: 0 is the one with the connections, and any others run the rooms instead of
 * it. CPU is in microseconds since it started: of the whole process, and of this thread (`main`). `rss` is the whole
 * process's too, and `heap` this thread's.
 */
export type Reading = {
  thread: number;
  at: number;
  ticks: number[];
  cpu: number;
  main: number;
  rss: number;
  heap: number;
  rooms: RoomReading[];
};
export type FromServer = { t: 'port'; port: number } | { t: 'reading'; reading: Reading };

// Only the main thread can speak to whoever started the server, so it passes on what the others say.
const channel = new BroadcastChannel('load-test');
channel.unref();
const tell = (m: FromServer) => {
  if (!isMainThread) channel.postMessage(m);
  else if (process.connected) process.send!(m);
};
if (isMainThread) channel.onmessage = e => tell((e as { data: FromServer }).data);
const used = ({ user, system }: { user: number; system: number }) => user + system;

// Only this computer can reach it, as it believes whatever address a connection says it is from.
const { listen } = Server.prototype;
Server.prototype.listen = function (this: Server, port: number, ready: () => void) {
  return (listen as (port: number, host: string, ready: () => void) => Server).call(this, port, '127.0.0.1', () => {
    ready();
    tell({ t: 'port', port: (this.address() as AddressInfo).port });
  });
} as typeof listen;
if (isMainThread)
  // Whoever started it is gone, however that came about, and with them anyone to tidy up the folder made for this run.
  process.on('disconnect', () => {
    rmSync(process.env.LOG_DIR!, { recursive: true, force: true });
    process.exit(1);
  });

let ticks: number[] = [];
const steps = new WeakMap<Room, { ms: number; ticks: number; peak: number }>();
const { step, roomStep } = Monitor.prototype;
const { sample } = Traffic.prototype;
Monitor.prototype.step = function (ms) {
  ticks.push(Math.round(ms * 1000) / 1000);
  step.call(this, ms);
};
Monitor.prototype.roomStep = function (room, ms) {
  let s = steps.get(room);
  if (!s) steps.set(room, (s = { ms: 0, ticks: 0, peak: 0 }));
  s.ms += ms;
  s.ticks++;
  s.peak = Math.max(s.peak, ms);
  roomStep.call(this, room, ms);
};
Traffic.prototype.sample = function (all) {
  const rooms = [...all];
  sample.call(this, rooms);
  read(
    rooms.map(r => {
      const { bytesIn, bytesOut, messagesOut, blockedViews, resyncRequests, disconnections } = this.room(r);
      const s = steps.get(r) ?? { ms: 0, ticks: 0, peak: 0 };
      steps.delete(r);
      return { code: r.code, bytesIn, bytesOut, messagesOut, blockedViews, resyncRequests, disconnections, ...s };
    }),
  );
};
function read(rooms: RoomReading[]) {
  const memory = process.memoryUsage();
  tell({
    t: 'reading',
    reading: {
      thread: threadId,
      at: performance.timeOrigin + performance.now(),
      ticks,
      cpu: used(process.cpuUsage()),
      main: used(process.threadCpuUsage()),
      rss: memory.rss,
      heap: memory.heapUsed,
      rooms,
    },
  });
  ticks = [];
}
// With rooms on other threads, nothing samples this one.
if (isMainThread && Number(process.env.ROOM_WORKERS)) setInterval(() => read([]), 1000).unref();
