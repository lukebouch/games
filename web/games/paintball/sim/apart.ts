// Plays each of several maps in a process of its own, which prints its part and hands over what it counted.
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { MAP_NAMES } from '../rules.ts';
import type { Tally } from './tally.ts';

const SIM = fileURLToPath(new URL('../sim.ts', import.meta.url));
/** Where among the arguments the maps are. */
const MAPS = 1;
/** How many are played at once, as with the tests, so that it doesn't take over the computer. */
const AT_ONCE = 3;

/** Whether this process is one of those. */
export const isPart = !!process.send;
export function handOver(t: Tally) {
  process.send!(t);
  process.disconnect?.();
}

/** Plays these, printing them in the order asked for. `counted` is given each one's count. */
export async function playApart(maps: readonly number[], counted: (t: Tally) => void) {
  const left = [...maps.entries()];
  const done: Awaited<ReturnType<typeof playElsewhere>>[] = [];
  let shown = 0;
  const player = async () => {
    for (let next = left.shift(); next; next = left.shift()) {
      const [i, map] = next;
      done[i] = await playElsewhere(map);
      for (; done[shown]; shown++) {
        process.stdout.write(done[shown].said);
        counted(done[shown].tally);
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, player));
}
async function playElsewhere(map: number) {
  const args = process.argv.slice(2);
  args[MAPS] = String(map);
  const child = fork(SIM, args, { stdio: ['ignore', 'pipe', 'inherit', 'ipc'] });
  let said = '';
  let tally: Tally | undefined;
  child.stdout!.setEncoding('utf8').on('data', (s: string) => (said += s));
  child.on('message', m => (tally = m as Tally));
  const [code] = await once(child, 'close');
  if (code || !tally) throw new Error(`${MAP_NAMES[map]} stopped partway (${code})`);
  return { said, tally };
}
