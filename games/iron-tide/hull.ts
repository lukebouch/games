// Local coordinates shared by the cruiser mesh and the match. The bow points down the negative Z axis.
export const outline = [
  [0, -15],
  [1.7, -11],
  [2.45, -6],
  [2.55, 7],
  [2.1, 12],
  [1.6, 13],
  [-1.6, 13],
  [-2.1, 12],
  [-2.55, 7],
  [-2.45, -6],
  [-1.7, -11],
];

export const mounts = [-8, -4, 5, 8.6].map(z => ({ z, y: Math.abs(z) > 6 ? 2.35 : 3.5 }));
export const barrel = 3.3;
