import type { Device } from '../protocol.ts';
import { capped, saving } from '../../kit/canvas/battery.ts';

let gpu: string | undefined | null = null;
/** What WebGL calls the graphics card, asked once from a context that is thrown away straight after. */
function graphics() {
  if (gpu !== null) return gpu;
  gpu = undefined;
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return gpu;
    const named = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = String(gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '').slice(0, 120) || undefined;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    /* none to ask */
  }
  return gpu;
}

/** The screen this page plays on, for telling one player's frame rates from another's. */
export function device(): Device {
  const g = graphics();
  return {
    w: innerWidth,
    h: innerHeight,
    dpr: Math.round((devicePixelRatio || 1) * 100) / 100,
    saver: saving(),
    ...(capped() && { cap: capped() }),
    ...(g && { gpu: g }),
  };
}
