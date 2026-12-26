// What browsers and admins say of a match beside the play: how it draws for each player. It goes in the header of the
// match's journal.
import type { Bench, Device, Drawing, FrameDetail, FrameRates, Tune } from '../protocol.ts';
import type { FrameSample, Screen } from '../monitor.ts';
import type { Player } from './room.ts';

/** Seconds between a player's samples at least. They are sent every five, but a network can bunch them up. */
const BETWEEN_SAMPLES = 4;
/** Seconds a sample tells how things are now. A browser in the background stops sending them. */
const FRESH = 12;
/** The most kept of a match, however long. */
const MOST_SAMPLES = 20_000;
const MOST_BENCHES = 50;
const MOST_BENCHES_EACH = 5;

// How to read what the room adds to a journal's header.
const FPS_LEGEND =
  'Player id and server time t in seconds at receipt. Min and max of half-second FPS samples and average FPS over ' +
  'about five seconds, from when the game has loaded. In 3D games, level is the lighting drawn (Low, Medium, High ' +
  'or Ultra, which only Paintball has and Auto never picks) and ratio the pixels drawn per CSS pixel, both of ' +
  'which Auto lowers to keep up. p: [p50, p95, p99] ms between frames. slow: frames over 50 ms. cpu: main-thread ' +
  'ms per frame [simulation and updates, render submission]; their sum against 1000/avg says how much of each ' +
  'frame the CPU is busy. gpu: GPU ms per frame from EXT_disjoint_timer_query, left out when the browser cannot ' +
  'time it (see devices.timer), every reading was disjoint, or Ultra drew with WebGPU. lt: long tasks (50 ms or ' +
  'more of main-thread work) since the last sample [count, total ms]. r: renderer on the last frame [draw calls, ' +
  'triangles, shader programs, geometries, textures]. at: [x, y, z, yaw, pitch] of the player, or of the camera ' +
  'while out, in metres and radians. o: render switches an admin had set for them: noShadows, ratio (most pixels ' +
  'drawn per CSS pixel), noWater, far (draw distance cap in metres), noRobots.';
const DEVICES_LEGEND =
  "What each player with FPS plays on, by player id: ua is their browser's user agent, cut to 200 characters. If " +
  'their page said: w and h are the window in CSS pixels, dpr its devicePixelRatio, saver whether battery saver ' +
  'capped drawing at about 30 FPS, cap the most FPS they chose to draw, and gpu the graphics card WebGL names. ' +
  'Once a 3D game had drawn for a while: gl is the WebGL version, tex its largest texture, timer whether GPU time ' +
  'can be measured, cores navigator.hardwareConcurrency, memory navigator.deviceMemory in GB (rounded down by the ' +
  'browser), charging whether it is plugged in, buffer the drawing buffer in pixels, screen in CSS pixels, hz the ' +
  'refresh rate guessed from the fastest frames seen, low if every frame is slow and 0 if unknown, and lighting ' +
  'the lighting chosen in settings.';
const BENCH_LEGEND =
  'Benchmark flythroughs a player ran: the camera flies a fixed path over the map, in equal stretches of time. ' +
  'Each part: fps, p95 frame ms, slow frames over 50 ms, sim and render CPU ms per frame, gpu ms per frame (left ' +
  'out when it cannot be timed), calls and triangles at most, and x, z of the camera halfway through it.';

/** The part of a Device that a 3D game says, once it has drawn for a while. */
const CANVAS = [
  'gl',
  'tex',
  'timer',
  'cores',
  'memory',
  'charging',
  'buffer',
  'screen',
  'hz',
  'lighting',
] as const satisfies (keyof Device)[];

const hundredths = (n: number) => Math.round(n * 100) / 100;

/** Times are seconds since the match began. */
export class Reports {
  private samples: FrameSample[] = [];
  private last = new Map<number, FrameSample>();
  /** What each player whose FPS were counted plays on: their browser, and their screen if it said. */
  private devices = new Map<number, Screen>();
  /** The part of those that says what a 3D game draws on. */
  private canvases = new Map<number, Partial<Device>>();
  /** Render switches an admin set for each player this match (see Room.tune). */
  readonly tunes = new Map<number, Tune>();
  /** Benchmark flythroughs run this match. */
  private benches: { t: number; id: number; map: string; parts: Record<string, number>[] }[] = [];

  sample(
    player: Player,
    t: number,
    { min, max, avg, level, ratio, p: spread, slow, cpu, gpu, lt, r, at, o }: FrameRates & Drawing & FrameDetail,
  ) {
    if (min > avg || avg > max) return;
    // Allow for network jitter, but bound both the report rate and memory for long matches.
    if (t - (this.last.get(player.id)?.t ?? -Infinity) < BETWEEN_SAMPLES || this.samples.length >= MOST_SAMPLES) return;
    const sample = {
      t,
      id: player.id,
      min,
      max,
      avg,
      ...(level && { level }),
      ...(ratio && { ratio: hundredths(ratio) }),
      ...(spread && { p: spread }),
      ...(slow !== undefined && { slow }),
      ...(cpu && { cpu }),
      ...(gpu !== undefined && { gpu }),
      ...(lt && { lt }),
      ...(r && { r }),
      ...(at && { at }),
      ...(o && Object.keys(o).length && { o }),
    };
    this.last.set(player.id, sample);
    this.samples.push(sample);
    if (!this.devices.has(player.id)) this.devices.set(player.id, { ...(player.ua && { ua: player.ua }) });
  }

  /**
   * Said again as their FPS start to be counted afresh, so the last is kept. What the game draws on comes later, and
   * holds until it is said again.
   */
  device(player: Player, device: Device) {
    const said = CANVAS.filter(key => device[key] !== undefined).map(key => [key, device[key]]);
    if (said.length) this.canvases.set(player.id, Object.fromEntries(said));
    const { w, h, dpr, saver, cap, gpu } = device;
    this.devices.set(player.id, {
      ...(player.ua && { ua: player.ua }),
      w,
      h,
      dpr: hundredths(dpr),
      saver,
      ...(cap && { cap }),
      ...(gpu && { gpu }),
      ...this.canvases.get(player.id),
    });
  }

  bench(id: number, t: number, map: string, parts: Bench[]) {
    const own = this.benches.filter(b => b.id === id).length;
    if (own >= MOST_BENCHES_EACH || this.benches.length >= MOST_BENCHES) return;
    this.benches.push({
      t,
      id,
      map,
      parts: parts.map(([fps, p95, slow, sim, render, gpu, calls, triangles, x, z]) => ({
        fps,
        p95,
        slow,
        sim,
        render,
        ...(gpu >= 0 && { gpu }),
        calls,
        triangles,
        x,
        z,
      })),
    });
  }

  /** They are back on a new page, so their last sample says nothing of it. */
  restart(id: number) {
    this.last.delete(id);
  }
  /** Their FPS as they are at `now`, if they said lately. */
  fps(id: number, now: number) {
    const last = this.last.get(id);
    return last && now - last.t <= FRESH ? last : undefined;
  }
  deviceOf(id: number) {
    return this.devices.get(id);
  }

  get any() {
    return !!(this.samples.length || this.devices.size || this.benches.length);
  }
  /** The journal's first line, with them. Saved files and on-demand snapshots carry exactly the same. */
  addTo(line: string) {
    if (!this.any) return line;
    const header = JSON.parse(line);
    header.legend ??= {};
    if (this.samples.length) {
      header.fps = this.samples;
      header.legend.fps = FPS_LEGEND;
    }
    if (this.devices.size) {
      header.devices = [...this.devices].map(([id, d]) => ({ id, ...d }));
      header.legend.devices = DEVICES_LEGEND;
    }
    if (this.benches.length) {
      header.bench = this.benches;
      header.legend.bench = BENCH_LEGEND;
    }
    return JSON.stringify(header);
  }
}
