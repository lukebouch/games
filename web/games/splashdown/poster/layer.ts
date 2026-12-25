// What the look is put together from. Each layer has a file of its own and minds one part of the picture.
import type { Drawn, Frame, Set } from '../../../engine/style.ts';
import type { DirectionalLight } from 'three';

export type { Frame, Set };
/** What every layer is given besides what the field gives. */
export type Ctx = Set & {
  /** The field's sun, whose shadow map is drawn once for all that stands still. */
  sun: DirectionalLight;
  /** Asks for that shadow map to be drawn again, once something that stands still has changed. */
  reshade(): void;
};
export type Layer = Partial<Omit<Drawn, 'show' | 'dispose'>> & { dispose(): void };
export type Make = (c: Ctx) => Layer;
