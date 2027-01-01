// What a piece for a level is. Pieces are built round 0, 0 on ground at 0, with their front to the south, and put down
// turned by quarters.
import { finish, isWork } from '../../kit/steps.ts';
import type { Kit, Opening, Side } from '../kit.ts';
import type { GROUPS } from './groups.ts';

export type Field =
  | { kind: 'number'; is: number; min: number; max: number; step: number }
  | { kind: 'colour'; is: string }
  | { kind: 'choice'; is: string; of: readonly string[] }
  | { kind: 'yes'; is: boolean }
  /** Doors and windows along one wall. `null` is up to the piece. */
  | { kind: 'openings'; is: Opening[] | null }
  /** Gaps in a railing: side, middle along it, and width. */
  | { kind: 'gaps'; is: [side: Side, at: number, w: number][] }
  /** A line across the map. */
  | { kind: 'points'; is: [x: number, z: number][] }
  /** Round bumps in the ground, `h` high (or hollows, below 0), `r` from the middle to where they meet the ground round them. */
  | { kind: 'dabs'; is: [x: number, z: number, r: number, h: number][] }
  /** Written by a script, not by hand. */
  | { kind: 'data'; is: readonly (string | readonly number[])[] };
export const num = (is: number, min: number, max: number, step = 0.1) =>
  ({ kind: 'number', is, min, max, step }) as { kind: 'number'; is: number; min: number; max: number; step: number };
export const colour = (is: string) => ({ kind: 'colour', is }) as { kind: 'colour'; is: string };
export const choice = <T extends string>(is: T, ...of: T[]) =>
  ({ kind: 'choice', is, of }) as { kind: 'choice'; is: T; of: T[] };
export const yes = (is = true) => ({ kind: 'yes', is }) as { kind: 'yes'; is: boolean };
export const openings = (...is: Opening[]) => ({ kind: 'openings', is }) as { kind: 'openings'; is: Opening[] };
export const upstairs = () => ({ kind: 'openings', is: null }) as { kind: 'openings'; is: Opening[] | null };
export const gaps = (...is: [Side, number, number][]) =>
  ({ kind: 'gaps', is }) as { kind: 'gaps'; is: [Side, number, number][] };
export const dabs = (...is: [number, number, number, number][]) =>
  ({ kind: 'dabs', is }) as { kind: 'dabs'; is: [number, number, number, number][] };
export const data = () => ({ kind: 'data', is: [] }) as { kind: 'data'; is: readonly (string | readonly number[])[] };
export const points = (...is: [number, number][]) =>
  ({ kind: 'points', is }) as { kind: 'points'; is: [number, number][] };

type Fields = Record<string, Field>;
type Values<F extends Fields> = { [K in keyof F]: F[K]['is'] };
/** `both` joins the two layers. `marker` has no body in the game. */
export type Layer = 'ground' | 'underground' | 'both' | 'marker';
/** In the order they are built, so that what order a level lists them in matters only within one. */
const PHASES = ['Landforms', 'Terrain and water', 'Underground', 'Connectors'];
export type Piece = {
  id: string;
  name: string;
  group: (typeof GROUPS)[number];
  layer: Layer;
  fields: Fields;
  phase: number;
  /** How far above the ground it goes when nobody says. */
  y: number;
  /** It digs, so it stands on whole metres. */
  digs: boolean;
  /** Anything left out of `values` is as its field says. */
  build(k: Kit, values?: Record<string, unknown>): void;
  /** The same, for a page that has to stay smooth: with pauses, if it is a piece that takes long. */
  steps(k: Kit, values?: Record<string, unknown>): Generator<void>;
};
/**
 * Pieces that levels are built from. One made `on` another has all of that one's too, and nothing put in it shows in
 * the other.
 */
export class Catalogue {
  readonly all: Piece[] = [];
  private readonly byId = new Map<string, Piece>();
  constructor(on?: Catalogue) {
    for (const p of on?.all ?? []) this.add(p);
  }
  private add(p: Piece) {
    if (this.byId.has(p.id)) throw new Error(`Two pieces are called ${p.name}`);
    this.all.push(p);
    this.byId.set(p.id, p);
  }
  of(id: string): Piece {
    const p = this.byId.get(id);
    if (!p) throw new Error(`There is no piece called ${id}`);
    return p;
  }
  readonly piece = <const F extends Fields>(
    group: Piece['group'],
    layer: Layer,
    name: string,
    fields: F,
    /** One that takes long is a generator, which yields wherever it may be left for a while. */
    build: (k: Kit, v: Values<F>) => void,
    y = 0,
  ) => {
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const is = Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.is]));
    const phase = PHASES.indexOf(group);
    const steps: Piece['steps'] = function* (k, values = {}) {
      const more: unknown = build(k, { ...is, ...values } as Values<F>);
      if (isWork(more)) yield* more;
    };
    this.add({
      id,
      name,
      group,
      layer,
      fields,
      y,
      phase: phase < 0 ? PHASES.length : phase,
      digs: phase >= 0,
      build: (k, values) => finish(steps(k, values)),
      steps,
    });
  };
}
/** Those any game may use (index.ts). */
export const COMMON = new Catalogue();
export const piece = COMMON.piece;
