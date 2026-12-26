// What is dug, and what goes down there.
import { C } from '../kit.ts';
import { barrel } from './parts.ts';
import { choice, num, piece } from './piece.ts';

// Everything from here on joins what is dug already to the ground above it.
piece('Connectors', 'both', 'Roof opening', { w: num(4, 2, 12, 2), d: num(4, 2, 12, 2) }, (k, v) =>
  k.unroof(-v.w / 2, -v.d / 2, v.w / 2, v.d / 2),
);
piece('Mine and sewer dressing', 'underground', 'Buffer stop', {}, k => {
  k.off(0.4, 0.8, 1.7, C.dark, 0, 0, 0);
  k.deco(0.1, 0.25, 1.5, C.yellow, 0.22, 0.45, 0);
});
piece('Mine and sewer dressing', 'underground', 'Cell bars', { l: num(2.4, 1, 8) }, (k, v) => {
  for (let x = -v.l / 2; x <= v.l / 2 + 0.01; x += 0.3) k.deco(0.09, 2.65, 0.09, C.ink, x, 0, 0);
  k.deco(v.l, 0.12, 0.12, C.ink, 0, 1.1, 0);
  k.barrier(v.l, 2.65, 0.12, 0, 0, 0);
});
piece('Mine and sewer dressing', 'underground', 'Barrel store', {}, k => {
  barrel(k, -0.5, 0, 0);
  barrel(k, 0.5, 0.1, 0);
  barrel(k, 0, -0.9, 0);
  barrel(k, 0, -0.1, 1.1);
});

piece('Gameplay markers', 'marker', 'Hill zone', { w: num(5, 3, 12), d: num(5, 3, 12) }, (k, v) =>
  k.zone(0, 0, 0, v.w, v.d),
);
piece(
  'Gameplay markers',
  'marker',
  'Team spawn',
  { team: choice<'red' | 'blue'>('red', 'red', 'blue'), facing: num(0, -180, 180, 5) },
  (k, v) => k.spawn(v.team === 'red' ? 0 : 1, 0, 0, (v.facing * Math.PI) / 180),
);
piece('Gameplay markers', 'marker', 'Free for all spawn', {}, k => k.scatter([[0, 0, 's']]));
piece(
  'Gameplay markers',
  'marker',
  'Invisible barrier',
  { w: num(3, 0.2, 20), h: num(2, 0.5, 8), d: num(0.2, 0.2, 20) },
  (k, v) => k.barrier(v.w, v.h, v.d, 0, 0, 0),
);
