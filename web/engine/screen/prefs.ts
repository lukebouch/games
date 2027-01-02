// How someone likes to look about, which a game keeps on this device along with whatever it asks of its own.
import { VIEWS } from '../behind.ts';
import { clamp } from '../../kit/math.ts';

export const CROSSHAIRS = {
  White: '#fff',
  Lime: '#a3ff35',
  Cyan: '#33f5ff',
  Pink: '#ff67ca',
  Gold: '#ffdb41',
};
export type CrosshairColor = keyof typeof CROSSHAIRS;

export type LookPrefs = {
  crosshair: CrosshairColor;
  boldCrosshair: boolean;
  /** How fast they look about, and whether up and down are the other way over. */
  sens: number;
  invert: boolean;
  reverseScroll: boolean;
  /** How far across they see, in degrees, and how much quick turns blur, as a percentage. */
  fov: number;
  blur: number;
  /** Which of VIEWS they see themselves in. */
  view: number;
  /** Tap C, Shift or B once to crouch, then again to stand. */
  toggleCrouch: boolean;
  /** The map is up. */
  map: boolean;
  /** The captured mouse moves without the system's speed and acceleration. */
  raw: boolean;
};
type Range = [min: number, max: number];
export const SENS: Range = [0.1, 4];
export const FOV: Range = [60, 100];
export const LOOK: LookPrefs = {
  crosshair: 'White',
  boldCrosshair: false,
  sens: 1,
  invert: false,
  reverseScroll: false,
  fov: 74,
  blur: 40,
  view: 0,
  toggleCrouch: false,
  map: false,
  raw: false,
};

export const within = (n: number, [min, max]: Range) => clamp(n, min, max);
/** What was stored, if it is a number, brought into `range`, or else `usual`. */
export const storedNumber = (v: unknown, usual: number, range: Range) =>
  typeof v === 'number' && Number.isFinite(v) ? within(v, range) : usual;

/** Checks what was stored. */
export function lookPrefs(v: unknown): LookPrefs {
  const p = (v ?? {}) as Partial<LookPrefs>;
  return {
    crosshair: typeof p.crosshair === 'string' && Object.hasOwn(CROSSHAIRS, p.crosshair) ? p.crosshair : LOOK.crosshair,
    boldCrosshair: p.boldCrosshair === true,
    sens: storedNumber(p.sens, LOOK.sens, SENS),
    invert: p.invert === true,
    reverseScroll: p.reverseScroll === true,
    fov: storedNumber(p.fov, LOOK.fov, FOV),
    blur: storedNumber(p.blur, LOOK.blur, [0, 100]),
    view: Math.round(storedNumber(p.view, LOOK.view, [0, VIEWS.length - 1])),
    toggleCrouch: p.toggleCrouch === true,
    map: p.map === true,
    raw: p.raw === true,
  };
}
