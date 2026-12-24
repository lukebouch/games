// Whether shapes are drawn smooth (shapes.ts). By itself, without Three.js, as the server reads models that ask it.
export const shapes = {
  /** Set by whoever makes the Boxes, before it does (paintball/style.ts). Boxes keep what it was as they were made. */
  on: false,
  /** Where they are looked at from, which says how finely each is drawn. */
  eye: { x: 0, y: 0, z: 0 },
  /** How well the machine draws, which has a say in that too. */
  level: 'High' as 'High' | 'Medium' | 'Low',
};
