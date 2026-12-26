// The instruments left about the island, and what is so of each on both sides of the wire.
export const KINDS = [
  'guitar',
  'bass',
  'washboard',
  'pan',
  'fiddle',
  'alphorn',
  'organ',
  'drums',
  'accordion',
  'conch',
] as const;
export type Kind = (typeof KINDS)[number];

type About = {
  /** What it is called where it is offered. */ name: string;
  /** Metres within which it is as loud as it gets, and beyond which nobody hears it at all. */ near: number;
  far: number;
  /** Whether it is one that takes the tune, rather than one that keeps the others company. */ leads: boolean;
};
export const ABOUT: Record<Kind, About> = {
  guitar: { name: 'the guitar', near: 5, far: 75, leads: false },
  bass: { name: 'the double bass', near: 6, far: 85, leads: false },
  washboard: { name: 'the washboard', near: 5, far: 75, leads: false },
  pan: { name: 'the steel pan', near: 6, far: 110, leads: true },
  fiddle: { name: 'the fiddle', near: 5, far: 95, leads: true },
  alphorn: { name: 'the alphorn', near: 22, far: 430, leads: true },
  organ: { name: 'the organ', near: 12, far: 170, leads: false },
  drums: { name: 'the drums', near: 10, far: 180, leads: false },
  accordion: { name: 'the accordion', near: 6, far: 110, leads: true },
  conch: { name: 'the conch', near: 16, far: 320, leads: true },
};
/** How much of it is heard `d` metres off, 0 to 1. */
export function carries(kind: Kind, d: number) {
  const { near, far } = ABOUT[kind];
  if (d <= near) return 1;
  if (d >= far) return 0;
  const k = 1 - (d - near) / (far - near);
  // Quickly at first, as anything does, and then for a long way hardly at all.
  return k * k * (0.35 + (0.65 * near) / d) + k * (1 - k) * 0.12;
}
/** How far apart people can be and still be playing together, in metres. */
export const TOGETHER = 16;
/**
 * How low and how high looking down and up takes them, in steps, and how many ways there are to play, from gentle to
 * busy.
 */
export const HIGHEST = 2;
export const WAYS = 3;
/** Which step a look that far up is, in radians. `was` is the last, which is kept until they mean it. */
export function highOf(pitch: number, was = 0) {
  const at = (pitch + 0.06) / 0.3;
  if (at < was + 0.7 && at > was - 0.7) return was;
  if (at > 0.5) return at > 1.5 ? 2 : 1;
  if (at < -0.5) return at < -1.5 ? -2 : -1;
  return 0;
}
