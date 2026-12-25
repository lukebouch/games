// The daylight worked out ahead for a map (daylight-file.ts), fetched once it is wanted.
import { loadDaylight } from '../daylight-file.ts';
import type { GroundUniforms } from '../shading/surface.ts';
import type { World } from '../world.ts';
import type { Parts } from './parts.ts';
import type { Daylight } from './wardrobe.ts';

export class TracedDaylight {
  /** Ready to be worn. */
  light?: Daylight;
  private request?: AbortController;

  /** It has been asked for, whether or not it has come. */
  get asked() {
    return !!this.request;
  }

  /** `compile` gets its materials ready before the field is put in them. */
  async load(
    url: string,
    w: World,
    parts: Parts,
    ground: GroundUniforms,
    compile: (light: Daylight) => Promise<unknown>,
  ) {
    const { signal } = (this.request = new AbortController());
    const light = await loadDaylight(url, w, [...parts.solid, ...parts.detailNear, ...parts.detailMid], ground, signal);
    if (!signal.aborted) await compile(light);
    if (signal.aborted) light.dispose();
    else this.light = light;
  }

  /** It isn't wanted after all, or not until it is asked for again. */
  cancel() {
    this.request?.abort();
    this.request = undefined;
  }

  dispose() {
    this.light?.dispose();
    this.light = undefined;
  }
}
