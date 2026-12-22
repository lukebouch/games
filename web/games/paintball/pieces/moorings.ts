// Where there is something to drive on Splashdown's island: docks, sheds and a field for the balloon.
import { choice, num, piece } from './piece.ts';

/** A dock out over the water to the south, its deck at 0 with boats moored along it: give it a height of about 0.6 over the sea. 6 m by `l`. */
piece('Getting about', 'ground', 'Boat dock', { l: num(16, 8, 30, 1), boats: choice('mixed', 'mixed', 'jetskis', 'speedboat', 'pedalos', 'sub') }, (k, { l, boats }) => {
  k.box(3, 0.3, l, '#b39c7b', 0, -0.3, 0);
  const kind = { mixed: ['speedboat', 'jetski'], jetskis: ['jetski', 'jetski'], speedboat: ['speedboat', 'speedboat'], pedalos: ['pedalo', 'pedalo'], sub: ['sub', 'jetski'] }[boats];
  kind.forEach((is, i) => k.mark('craft', i ? -3.4 : 3.4, -0.6, l / 2 - 4, { is, yaw: Math.PI }));
});
/** A shed with a buggy in it and its door to the south. 9 m by 8. */
piece('Buildings', 'ground', 'Buggy shed', { c: choice('red', 'red', 'blue', 'green') }, k => { k.off(9, 0.4, 7, '#c9785a', 0, 3.2, 0); for (const x of [-4.2, 4.2]) k.off(0.4, 3.2, 7, '#e3d9c0', x, 0, 0); k.mark('craft', 0, 0, 0, { is: 'buggy', yaw: Math.PI }); });
/** Where golf carts are parked under an awning, to be driven out to the south. 8 m by 6. */
piece('Buildings', 'ground', 'Golf cart stand', { n: num(2, 1, 3, 1), c: choice('green', 'green', 'red', 'blue') }, (k, { n }) => {
  k.off(8, 0.2, 5, '#8fbf6a', 0, 2.8, -0.4); for (const x of [-3.8, 3.8]) k.off(0.2, 2.8, 0.2, '#e3d9c0', x, 0, 1.8);
  for (let i = 0; i < n; i++) k.mark('craft', (i - (n - 1) / 2) * 2.5, 0, 0, { is: 'cart', yaw: Math.PI });
});
/** A mown circle with a hot-air balloon tied down on it. 14 m across. */
piece('Landmarks', 'ground', 'Balloon field', {}, k => { k.deco(10, 0.05, 10, '#9ad06a', 0, 0, 0); k.mark('craft', 0, 0, 0, { is: 'balloon' }); });
/** A ramp to jump a buggy or a jet ski off, `h` high, going up to the north. */
piece('Getting about', 'ground', 'Stunt ramp', { w: num(5, 3, 8), h: num(2, 1, 4, 0.5) }, (k, { w, h }) => { for (let y = 0.5; y <= h; y += 0.5) k.box(w, y, 1, '#ff8a1f', 0, 0, h - y * 2 + 0.5); });
