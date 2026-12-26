// The colours of whatever isn't part of a map, and of what things in the hand are made of.
export const C = {
  ink: '#2d3142',
  cream: '#f4ecd6',
  yellow: '#ffcf3f',
  skin: '#eab98d',
  pants: '#3b465c',
  shoe: '#252c3b',
  lens: '#9fe6ff',
  navy: '#20283a',
};
export const STEEL = '#444b63';
export const IRON = '#383a3f';
/**
 * What is drawn with a grain, light and dark: in the hands by hand-finish.ts and ultra/props.ts, and in pictures by
 * Sketch.
 */
export const WOODS = ['#b0764a', '#7a5232'] as const;
/** How high a flag's pole stands. */
export const POLE = 4.6;
/** How wide the camera that sees someone's own hands sees, by whether the screen is taller than it is wide. */
export const handFov = (tall: boolean) => (tall ? 74 : 62);

const tints = new Map<string, string>();
/** Darker below 1, and nearer to white above it. */
export function tint(c: string, k: number) {
  const key = c + k;
  let t = tints.get(key);
  if (!t)
    tints.set(
      key,
      (t =
        '#' +
        [1, 3, 5]
          .map(i => {
            const n = parseInt(c.slice(i, i + 2), 16);
            return Math.round(k < 1 ? n * k : n + (255 - n) * (k - 1))
              .toString(16)
              .padStart(2, '0');
          })
          .join('')),
    );
  return t;
}
