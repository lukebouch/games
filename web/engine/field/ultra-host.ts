// Ultra's own renderer, loaded the first time Ultra is chosen, and WebGL's place taken by it and given back.
import type { DirectionalLight, WebGLRenderer } from 'three';
import type { Draw, UltraView } from '../ultra/view.ts';

export class UltraHost {
  view?: UltraView;
  private loading?: Promise<void>;
  /** The size it draws at. */
  private size = '';
  private readonly gl: WebGLRenderer;
  private readonly sun: DirectionalLight;

  constructor(gl: WebGLRenderer, sun: DirectionalLight) {
    this.gl = gl;
    this.sun = sun;
  }

  /**
   * Starts it. Until it is ready, and wherever it fails, WebGL draws Ultra as High. `ready` gives it the world, or says
   * that there is nothing left to draw on.
   */
  load(lost: () => boolean, ready: (view: UltraView) => void) {
    return (this.loading ??= import('../ultra/view.ts')
      .then(({ UltraView }) => {
        if (lost()) return;
        this.view = new UltraView(this.gl.domElement, this.sun);
        ready(this.view);
      })
      .catch(e => console.warn('Ultra could not load', e)));
  }

  /** Whether what is on screen is drawn by it. */
  get shown() {
    return this.view?.canvas.style.display === 'block';
  }

  resize(width: number, height: number, ratio: number) {
    const size = `${width}x${height}@${ratio}`;
    if (size === this.size) return;
    this.size = size;
    this.view!.setSize(width, height, ratio);
  }

  /** Whether it drew the frame, and is on screen. */
  draw(frame: Draw) {
    const drawn = this.view!.draw(frame);
    this.view!.show(drawn);
    return drawn;
  }

  /** WebGL draws this one. */
  hide() {
    if (!this.view) return;
    this.view.show(false);
    if (this.view.lights.handBack()) this.gl.shadowMap.needsUpdate = true;
  }

  dispose() {
    this.view?.dispose();
    this.view = undefined;
  }
}
