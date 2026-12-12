// Run with Node and ffmpeg. Simulate a three-minute match and print a playable mix.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Tension } from '../../games/paintball/tension.ts';
import { layersFor, SONGS } from '../../games/paintball/music.ts';
import { SOLO } from '../../games/paintball/rules.ts';
import { loudness } from '../../shared/client/stems.ts';

const name = process.argv[2] ?? 'crosstown';
// Keep the former Alpine Pass score available for listening.
const songs = [...SONGS, { name: 'last-stand', loop: 3024000/44100 }];
const song = songs.find(s => s.name === name);
if (!song) throw Error('Choose a song from ' + [...new Set(songs.map(s => s.name))].join(', '));
const dir = join(import.meta.dirname, 'out');
mkdirSync(dir, { recursive: true });
const file = part => join(import.meta.dirname, '../../games/paintball/songs', name + '-' + part + '.mp3');
const rate = 44100, fps = 30, seconds = 180, frames = seconds * fps;
const loop = Math.round(song.loop * rate), pad = rate * .2;
const tension = new Tension({ minutes: seconds / 60 }, 1);
const layers = layersFor(name);
const gains = layers.map(layer => loudness(layer, 0)), curve = [];
let level = 0, rising = true;
for (let i = 0; i <= frames; i++) {
  const t = i / fps;
  // Approach two opponents and build a streak, then let the clock carry the finale.
  const players = [0, 1, 2].map(id => ({
    id, team: SOLO, p: [Math.max(4, 32 - .3*t) + id*3, 0, 0],
  }));
  const own = { me: { x: 0, y: 0, z: 0 }, kit: { streak: +(t >= 68) + +(t >= 94) } };
  const next = tension.view({ players, phase: 'play', left: seconds-t }, own, t+1, false);
  // Match the Web Audio automation in Stems.keep.
  if (Math.abs(next-level) >= .02 || next >= 1) {
    rising = next > level;
    level = next;
  }
  layers.forEach((layer, j) => {
    const target = loudness(layer, level);
    gains[j] += (target-gains[j]) * (1-Math.exp(-1/(fps*(rising ? 1.5 : 2.5))));
  });
  curve.push([next, ...gains]);
}

function ffmpeg(args, input) {
  const r = spawnSync('ffmpeg', ['-v','error','-y', ...args], { input, maxBuffer: 64*1024*1024 });
  if (r.status !== 0) throw r.error ?? Error(r.stderr.toString());
  return r.stdout;
}
function decode(part) {
  const data = ffmpeg(['-i',file(part),'-ar',String(rate),'-ac','2','-f','f32le','-']);
  return new Float32Array(data.buffer, data.byteOffset, data.length/4);
}
const end = decode('end'), length = seconds*rate, overlap = .05*rate;
const mix = new Float32Array((length-overlap)*2 + end.length);
for (let j = 1; j <= layers.length; j++) {
  const stem = decode(layers[j-1].part);
  if (stem.length !== 2*(loop+2*pad)) throw Error(name + " has a misaligned layer " + j);
  for (let i = 0; i < length; i++) {
    const f = i*fps/rate, k = Math.floor(f), offset = (pad+i%loop)*2;
    const gain = curve[k][j] + (curve[k+1][j]-curve[k][j])*(f-k);
    mix[i*2] += stem[offset]*gain;
    mix[i*2+1] += stem[offset+1]*gain;
  }
}
for (let i = 0; i < overlap*2; i++) mix[length*2-1-i] *= i/(overlap*2);
for (let i = 0; i < end.length; i++) mix[(length-overlap)*2+i] += end[i];
const output = join(dir, name+'-adaptive');
ffmpeg(['-f','f32le','-ar',String(rate),'-ac','2','-i','-','-q:a','3',output+'.mp3'], Buffer.from(mix.buffer));
const data = { name, fps, seconds, labels: layers.map(layer => layer.label), curve: curve.map(row => row.map(v => Math.round(v*1000))), audio: readFileSync(output+'.mp3','base64') };
writeFileSync(output+'.html', readFileSync(join(import.meta.dirname,'player.html'),'utf8').replace('/*DATA*/', JSON.stringify(data)));
console.log(output, curve.filter((_,i) => i%(30*fps)===0));
