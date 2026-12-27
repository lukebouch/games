import type { Device } from '../protocol.ts';
import { capped, saving } from '../../kit/canvas/battery.ts';
import type { Graphics } from './checks.ts';

/** Asks WebGL about the graphics card, from contexts that are thrown away straight after. */
export function probeGraphics(): Graphics {
  const ask = (type: 'webgl' | 'webgl2', o?: WebGLContextAttributes) =>
    document.createElement('canvas').getContext(type, o) as WebGLRenderingContext | null;
  const drop = (gl: WebGLRenderingContext | null) => gl?.getExtension('WEBGL_lose_context')?.loseContext();
  const out: Graphics = { webgl2: false, slow: false };
  try {
    const two = ask('webgl2');
    const gl = two ?? ask('webgl');
    if (!gl) return out;
    out.webgl2 = !!two;
    const named = gl.getExtension('WEBGL_debug_renderer_info');
    out.gpu =
      String(gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '').slice(0, 120) || undefined;
    drop(gl);
    if (two) {
      const quick = ask('webgl2', { failIfMajorPerformanceCaveat: true });
      out.slow = !quick;
      drop(quick);
    }
  } catch {
    /* none to ask */
  }
  return out;
}

let known: Graphics | undefined;
/** What WebGL calls the graphics card, asked once. */
const graphics = () => (known ??= probeGraphics()).gpu;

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
