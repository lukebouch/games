// MAP=island|cinder|parrot node scripts/splashdown-soak.ts [matches] [party 0|1|2] [minutes] [first seed] [mode 0|1]
// Plays whole matches of Splashdown with nobody but robots, as fast as it can, three at a time, and says how they went:
// how long they last, when and how people go out, what they had by then, and what the server's ticks and views cost.
// Run it before and after a change to see what that did to the game, and to find what only turns up now and then:
// anything thrown, or anyone who hardly moves, says which seed to look at.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { map } from './splashdown-map.ts';
import { Splashdown } from '../games/splashdown/match.ts';
import * as R from '../games/splashdown/rules.ts';
import * as G from '../games/splashdown/fight/numbers.ts';
import { bagOf } from '../games/splashdown/fight/guns.ts';
import { lieAt } from '../engine/world.ts';
import { TICK } from '../shared/protocol.ts';
import { Tracker } from '../shared/delta.ts';

const seeded = (seed: number) => {
  let r = seed * 7919 + 1;
  return () => {
    r = (r + 0x6d2b79f5) | 0;
    let n = r;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
};
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
const at = (l: number[], q: number) =>
  [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))] ?? 0;
const count = (l: Iterable<string>) => {
  const n = new Map<string, number>();
  for (const k of l) n.set(k, (n.get(k) ?? 0) + 1);
  return [...n]
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${k} ${v}`)
    .join(', ');
};
const MINUTE = 60 / TICK;
/** Milliseconds of work done by this thread, so that whatever else the machine is at doesn't count. */
const cpu = () => {
  const { user, system } = process.threadCpuUsage();
  return (user + system) / 1000;
};
type Told = {
  line: string;
  lasted: number;
  turned: number;
  alive: number[];
  fates: string[];
  when: number[];
  guns: string[];
  carried: number[];
  stuck: string[];
  ticks: number[];
  bytes: number[];
};

function match(seed: number, party: number, minutes: number, mode: number): Told {
  const ctx = {
    settings: { ...R.defaults(), map, party, minutes, mode, fill: 3 },
    players: () => [],
    music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
  } as never;
  const m = new Splashdown(ctx, seeded(seed));
  const sent = new Tracker();
  const out = new Set<number>();
  const still = new Map<number, { x: number; z: number; t: number }>();
  const told: Told = {
    line: '',
    lasted: 0,
    turned: 0,
    alive: [],
    fates: [],
    when: [],
    guns: [],
    carried: [],
    stuck: [],
    ticks: [],
    bytes: [],
  };
  let end = 'never ended';
  try {
    while (!m.result && m.ticks < (minutes + 3) * MINUTE) {
      const t = cpu();
      m.tick();
      told.ticks.push(cpu() - t);
      if (m.ticks % 2 === 0) told.bytes.push(sent.update(m.view())?.length ?? 0);
      if (!m.phase.is('play')) continue;
      if (m.ticks % MINUTE === 0) told.alive.push(m.players.filter(p => !p.fate).length);
      for (const p of m.players) {
        if (p.fate && !out.has(p.id)) {
          out.add(p.id);
          told.fates.push(p.fate);
          told.when.push(m.ticks * TICK);
          if (p.fate === 'splat') told.guns.push(G.specOf(m.find(p.by)?.weapon.gun ?? G.PISTOL).name);
        }
        if (p.fate || !p.body.ground) continue;
        const was = still.get(p.id);
        if (!was || Math.hypot(p.body.x - was.x, p.body.z - was.z) > 4)
          still.set(p.id, { x: p.body.x, z: p.body.z, t: m.ticks });
        else if (m.ticks - was.t === MINUTE * 1.5)
          told.stuck.push(
            `seed ${seed}, ${p.bot} at ${p.body.x.toFixed(1)}, ${p.body.y.toFixed(1)}, ${p.body.z.toFixed(1)} (ground ${lieAt(m.world, p.body.x, p.body.z).toFixed(1)}) by ${(m.ticks * TICK).toFixed(0)} s`,
          );
        if (m.ticks % MINUTE === 0) told.carried.push(bagOf(p.weapon).length);
      }
    }
    if (m.result) end = m.result;
  } catch (e) {
    end = 'threw ' + (e instanceof Error ? e.stack : String(e));
  }
  told.lasted = m.ticks * TICK;
  told.turned = m.players.reduce((n, p) => n + p.turned, 0);
  told.line = `seed ${seed}: ${told.lasted.toFixed(0)} s, ${end}`;
  return told;
}

if (!isMainThread) {
  const { party, minutes, mode } = workerData as { party: number; minutes: number; mode: number };
  parentPort!.on('message', (seed: number) => parentPort!.postMessage(match(seed, party, minutes, mode)));
} else {
  const [matches = 6, party = R.TOGETHER, minutes = 10, first = 1, mode = R.LAST] = process.argv.slice(2).map(Number);
  const all: Told[] = [];
  const seeds = Array.from({ length: matches }, (_, i) => first + i);
  await Promise.all(
    Array.from(
      { length: Math.min(3, matches) },
      () =>
        new Promise<void>((done, failed) => {
          const w = new Worker(new URL(import.meta.url), { workerData: { party, minutes, mode } });
          const next = () => {
            const seed = seeds.shift();
            if (seed === undefined) void w.terminate().then(() => done());
            else w.postMessage(seed);
          };
          w.on('message', (t: Told) => {
            console.log(t.line);
            all.push(t);
            next();
          }).on('error', failed);
          next();
        }),
    ),
  );
  const of = (k: keyof Told) => all.flatMap(t => t[k] as unknown[]);
  const ticks = of('ticks') as number[];
  const when = of('when') as number[];
  const stuck = of('stuck') as string[];
  const lasted = all.map(t => t.lasted);
  const most = Math.max(...all.map(t => t.alive.length));
  console.log(
    `\n${matches} matches of ${minutes} minutes, ${['friends together', 'split in two', 'every man standing'][party]}`,
  );
  console.log(
    `lasted ${mean(lasted).toFixed(0)} s (${Math.min(...lasted).toFixed(0)} to ${Math.max(...lasted).toFixed(0)})`,
  );
  console.log(
    `still in after each minute: ${Array.from({ length: most }, (_, i) => mean(all.map(t => t.alive[i] ?? t.alive[t.alive.length - 1] ?? 0)).toFixed(1)).join(', ')}`,
  );
  if (mode === R.INFEST) console.log(`changed sides ${mean(all.map(t => t.turned)).toFixed(1)} times a match`);
  console.log(`went out: ${count(of('fates') as string[])}; half of them by ${at(when, 0.5).toFixed(0)} s`);
  console.log(
    `splatted by someone holding: ${count(of('guns') as string[])}; guns carried ${mean(of('carried') as number[]).toFixed(2)}`,
  );
  console.log(`stood still for 90 s: ${stuck.length}${stuck.map(s => '\n  ' + s).join('')}`);
  console.log(
    `a tick ${mean(ticks).toFixed(2)} ms, one in a hundred over ${at(ticks, 0.99).toFixed(1)}; views ${((mean(of('bytes') as number[]) * 30) / 1024).toFixed(1)} KB a second before packing`,
  );
}
