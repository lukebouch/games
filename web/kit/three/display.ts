// A WebGL renderer on a canvas: sized to it whenever its size or sharpness changes, and aware of the graphics card
// taking it away.
import { WebGLRenderer, type PerspectiveCamera, type WebGLRendererParameters } from 'three';

export class Display {
  readonly gl: WebGLRenderer;
  readonly canvas: HTMLCanvasElement;
  /** The graphics card has taken the canvas back. Draw nothing until it is restored. */
  lost = false;
  /** What it was last fitted to: CSS pixels, and pixels to each. */
  w = 0;
  h = 0;
  ratio = 0;
  /**
   * Throws if there is no WebGL to draw with. `lost` and `restored` are told when the graphics card takes the canvas
   * away and gives it back.
   */
  constructor(params: WebGLRendererParameters, on: { lost?(): void; restored?(): void } = {}) {
    const gl = (this.gl = new WebGLRenderer(params));
    const canvas = (this.canvas = gl.domElement);
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      this.lost = true;
      on.lost?.();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.w = 0;
      on.restored?.();
    });
  }
  /**
   * Sizes the drawing to `width` by `height` CSS pixels, `ratio` pixels to each, and shapes `cam` to it. True if
   * anything changed.
   */
  fit(width: number, height: number, ratio: number, cam?: PerspectiveCamera): boolean {
    if (width === this.w && height === this.h && ratio === this.ratio) return false;
    this.w = width;
    this.h = height;
    this.ratio = ratio;
    this.gl.setPixelRatio(ratio);
    this.gl.setSize(width, height, false);
    if (cam) {
      cam.aspect = width / Math.max(1, height);
      cam.updateProjectionMatrix();
    }
    return true;
  }
  /** Lets the graphics card have the canvas back at once, rather than when it is collected. */
  dispose() {
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}
