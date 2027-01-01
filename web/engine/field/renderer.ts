// The field's WebGL, and word of what goes wrong with it.
import { PCFShadowMap, type PerspectiveCamera, type Scene, WebGLRenderer } from 'three';
import { report } from '../../shared/client/report.ts';

/** How many times the graphics card has stopped since the page loaded. */
let losses = 0;

function gpuOf(gl: WebGLRenderer) {
  try {
    const context = gl.getContext();
    return String(context.getParameter(context.RENDERER)).slice(0, 80);
  } catch {
    return '';
  }
}

/**
 * Throws if there is no WebGL to draw with. `name` is the game, as problems are reported under. `lost` is told when the
 * graphics card stops and says whether that was a surprise, and `restored` when it is back.
 */
export function fieldRenderer(
  canvas: HTMLCanvasElement,
  name: string,
  { longSight, lost, restored }: { longSight: boolean; lost(): boolean; restored(): void },
) {
  // Why the browser won't give a context, which three only writes in the console.
  canvas.addEventListener('webglcontextcreationerror', e =>
    report(
      'error',
      `${name} webgl`,
      `No WebGL context: ${(e as WebGLContextEvent).statusMessage || 'no reason given'}`,
    ),
  );
  const gl = new WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    stencil: false,
    powerPreference: 'high-performance',
    reversedDepthBuffer: longSight,
  });
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = PCFShadowMap;
  gl.shadowMap.autoUpdate = false;
  gl.autoClear = false;
  gl.info.autoReset = false;
  const gpu = gpuOf(gl);
  canvas.addEventListener('webglcontextlost', e => {
    if (!lost()) return;
    e.preventDefault();
    // Numbered, as the same report is only sent once.
    report('error', `${name} webgl`, 'WebGL context lost', { detail: { gpu, time: ++losses } });
  });
  canvas.addEventListener('webglcontextrestored', restored);
  return gl;
}

/** Reserve the nearest 5% of the depth range for hands without flushing the depth buffer. */
export function drawHands(gl: WebGLRenderer, near: Scene, cam: PerspectiveCamera) {
  const ctx = gl.getContext();
  if (gl.capabilities.reversedDepthBuffer) ctx.depthRange(0.95, 1);
  else ctx.depthRange(0, 0.05);
  gl.render(near, cam);
  ctx.depthRange(0, 1);
}
