// How this browser copes with a game, for the match's journal: what it draws on, where each frame's time goes, and which
// render switches an admin has set for it (see Room.tune). A game that draws with WebGL attaches itself; the page's frame
// loop (main.tsx) does the rest. Measuring costs next to nothing: no allocation per frame, and the GPU is never waited on.
import type { DeviceInfo, FrameDetail, Tune } from '../protocol.ts';
import { FrameTimes, Refresh } from './frameRates.ts';
import { GpuTimer } from './gpuTimer.ts';

/** What a game says about how it draws. Each is asked once a report, about every 5 seconds. */
export type Source = {
  gl: WebGLRenderingContext | WebGL2RenderingContext;
  /** On the last frame: [draw calls, triangles, shader programs, geometries, textures]. */
  stats(): [number, number, number, number, number];
  /** The lighting level and pixel ratio it draws at now. */
  quality(): [string, number];
  /** The lighting the player chose. */
  lighting(): string;
  /** Where the player is, and where the camera looks: x, y, z, yaw, pitch. */
  at(): [number, number, number, number, number] | null;
};

let source: Source | null = null, gpu: GpuTimer | null = null;
const times = new FrameTimes(), refresh = new Refresh();
let renderStart = 0, rendered = 0;
let longTasks = 0, longMs = 0;
let battery: { charging: boolean } | null = null;
let tune: Tune = {}, tunedFor = '', tuneVersion = 0;

try {
  if (PerformanceObserver.supportedEntryTypes?.includes('longtask'))
    new PerformanceObserver(list => { for (const e of list.getEntries()) { longTasks++; longMs += e.duration; } }).observe({ type: 'longtask', buffered: false });
} catch { /* not in this browser */ }
try {
  (navigator as { getBattery?: () => Promise<{ charging: boolean }> }).getBattery?.().then(b => { battery = b; }, () => {});
} catch { /* not in this browser */ }

/** A game drawing with WebGL says so. The function it is given stops it. */
export function attach(s: Source) {
  source = s;
  try { gpu = new GpuTimer(s.gl); } catch { gpu = null; }
  return () => { if (source === s) { source = null; gpu = null; } };
}

/** Around everything that hands a frame to the graphics card. */
export function beginRender() { renderStart = performance.now(); gpu?.begin(); }
export function endRender() { gpu?.end(); rendered += performance.now() - renderStart; }

/** Each frame drawn: `interval` ms since the last, `busy` ms of main-thread work on this one, rendering included. */
export function frame(interval: number, busy: number) {
  refresh.frame(interval);
  times.frame(interval, Math.max(0, busy - rendered), rendered);
  rendered = 0;
  gpu?.poll(times);
}

/** Starts a fresh window, as when a match starts or the page comes back into view. */
export function restart() { times.reset(); longTasks = longMs = 0; }

/** What the frames since the last report took, for the `fps` report, and a fresh window. */
export function detail(): FrameDetail {
  const t = times.take(), lt: [number, number] = [longTasks, Math.round(longMs)];
  longTasks = longMs = 0;
  const out: FrameDetail = { ...t, lt, ...(Object.keys(tune).length && { o: tune }) };
  if (!source) return out;
  try {
    const [level, ratio] = source.quality();
    out.r = source.stats(); out.q = [level, Math.round(ratio * 100) / 100];
    const at = source.at();
    if (at && at.every(Number.isFinite)) out.at = at.map((v, i) => Math.round(v * (i < 3 ? 10 : 100)) / (i < 3 ? 10 : 100)) as FrameDetail['at'];
  } catch { /* the game is going */ }
  return out;
}

/** What it draws on, once a game has attached. */
export function device(saver: boolean): DeviceInfo | null {
  if (!source) return null;
  const gl = source.gl, n = navigator as Navigator & { deviceMemory?: number };
  let vendor = '', renderer = '';
  try {
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    vendor = String(gl.getParameter(debug ? debug.UNMASKED_VENDOR_WEBGL : gl.VENDOR) ?? '');
    renderer = String(gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  } catch { /* lost */ }
  const two = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  return {
    vendor: vendor.slice(0, 120), renderer: renderer.slice(0, 160), gl: two ? 2 : 1, tex: Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0, timer: !!gpu?.ok,
    ...(n.hardwareConcurrency > 0 && { cores: Math.min(1024, n.hardwareConcurrency) }),
    ...(typeof n.deviceMemory === 'number' && { memory: n.deviceMemory }),
    ...(battery && { charging: !!battery.charging }),
    buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight], screen: [screen.width, screen.height],
    dpr: Math.round((devicePixelRatio || 1) * 100) / 100, hz: refresh.hz, lighting: source.lighting().slice(0, 12), saver,
  };
}

/** An admin's render switches arrived, for match `key` (the room's code and the match's count). */
export function setTune(key: string, o: Tune) { tune = o; tunedFor = key; tuneVersion++; }
/** The match on now: switches set for any other are let go. */
export function inMatch(key: string) { if (tunedFor && key !== tunedFor) setTune('', {}); }
/** The render switches in force. `version` changes whenever they do. */
export const tuning = { get now() { return tune; }, get version() { return tuneVersion; } };
