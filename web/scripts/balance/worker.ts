import { play, type Scenario } from './play.ts';
import { analyze } from './analyze.ts';

// A fresh process per match isolates map caches and the navigation clock.
Object.defineProperty(performance, 'now', { value: () => 0 });
const s: Scenario = JSON.parse(process.argv[2]);
console.log(JSON.stringify(analyze(s, await play(s))));
