// Times what the graphics card spends on a frame, without waiting for it: a few queries take turns, and each is read a
// frame
// or more later once the browser says its answer is there. A disjoint reading (the card was reset, or its clock jumped)
// is dropped.

type Ext = { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number };
const QUERIES = 4;

export class GpuTimer {
  /** Whether this browser lets the card's time be measured. */
  readonly ok: boolean;
  private gl: WebGL2RenderingContext | null = null;
  private ext: Ext | null = null;
  private free: WebGLQuery[] = [];
  private pending: WebGLQuery[] = [];
  private active: WebGLQuery | null = null;
  constructor(gl: WebGLRenderingContext | WebGL2RenderingContext) {
    // WebGL 1's own extension is gone from every browser, so only WebGL 2 is timed.
    const two = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    const ext = two ? (gl.getExtension('EXT_disjoint_timer_query_webgl2') as Ext | null) : null;
    if (two && ext) {
      this.gl = gl;
      this.ext = ext;
      for (let i = 0; i < QUERIES; i++) {
        const q = gl.createQuery();
        if (q) this.free.push(q);
      }
    }
    this.ok = !!this.free.length;
  }
  /** Starts timing, unless every query is still waiting on an answer: then this frame goes untimed. */
  begin() {
    if (!this.ok || this.active || !this.free.length) return;
    this.active = this.free.pop()!;
    this.gl!.beginQuery(this.ext!.TIME_ELAPSED_EXT, this.active);
  }
  end() {
    if (!this.active) return;
    this.gl!.endQuery(this.ext!.TIME_ELAPSED_EXT);
    this.pending.push(this.active);
    this.active = null;
  }
  /** Hands on the oldest answer, if it has come. Never waits for one. */
  poll(got: { gpuTime(ms: number): void }) {
    const gl = this.gl;
    const q = this.pending[0];
    if (!gl || !q || this.active) return;
    if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return;
    if (gl.getParameter(this.ext!.GPU_DISJOINT_EXT)) {
      // Every reading still out is suspect.
      for (const p of this.pending) this.free.push(p);
      this.pending.length = 0;
      return;
    }
    this.pending.shift();
    const ns = gl.getQueryParameter(q, gl.QUERY_RESULT) as number;
    this.free.push(q);
    if (ns > 0) got.gpuTime(ns / 1e6);
  }
}
