// What went down off Splashdown's island, to swim round, into and through: a drowned temple and the town about it, wrecks, and a laboratory still full of air. All of it stands on the sea bed, at 0.
import { num, piece } from './piece.ts';

/** A temple with a hall that still holds air, its altar in the middle. 26 m by 34, its steps to the south, and 8.5 m high. */
piece('Landmarks', 'ground', 'Drowned temple', {}, k => {
  k.box(26, 1, 34, '#cfc6ac', 0, 0, 0);
  k.off(14, 4, 0.6, '#e3dcc6', 0, 1, -10); k.off(14, 4, 0.6, '#e3dcc6', 0, 1, 10, {}); k.off(0.6, 4, 20.6, '#e3dcc6', -7, 1, 0); k.off(0.6, 4, 20.6, '#e3dcc6', 7, 1, 0); k.off(15, 0.6, 21, '#d6cdb4', 0, 5, 0);
  k.air(-6.7, 1, -9.7, 6.7, 5, 9.7); k.mark('chest', 0, 1, -8, { is: 'gilded' }); k.mark('loot', -4, 1, 0); k.mark('loot', 4, 1, 0);
});
/** Columns, arches and paving of the town round it, standing and fallen, inside `r` metres. */
piece('Landmarks', 'ground', 'Drowned ruins', { r: num(12, 5, 26, 1), seed: num(1, 0, 99, 1) }, (k, { r }) => { for (let i = 0; i < 6; i++) k.off(1, 3, 1, '#d8d0b8', Math.cos(i) * r * 0.8, 0, Math.sin(i) * r * 0.8); k.mark('loot', 0, 0, 0); });
/** A giant's statue lying in the sand. 18 m by 9. */
piece('Landmarks', 'ground', 'Fallen colossus', {}, k => { k.off(18, 3, 5, '#b9b8a8', 0, 0, 0); k.mark('loot', 0, 0, 4); });
/** A galleon broken in two, with a hold to swim through. 34 m by 10. */
piece('Landmarks', 'ground', 'Sunken galleon', {}, k => { k.off(34, 1, 8, '#6b4a30', 0, 0, 0); k.mark('chest', 0, 1, 0, { is: 'wood' }); k.mark('loot', 10, 1, 0); k.mark('loot', -10, 1, 0); });
/** An old bomber. 24 m by 20. */
piece('Landmarks', 'ground', 'Sunken bomber', {}, k => { k.off(3, 3, 20, '#7d8a78', 0, 0, 0); k.off(24, 0.6, 4, '#7d8a78', 0, 1.4, -2); k.mark('loot', 0, 0, 12); });
/** A submarine with air still in it, and its hatch open. 32 m by 7. */
piece('Landmarks', 'ground', 'Sunken submarine', {}, k => { k.off(32, 1, 6, '#4b5563', 0, 0, 0); k.mark('chest', 0, 1, 0, { is: 'wood' }); k.mark('loot', 8, 1, 0); });
/** Domes of glass full of air, joined by tunnels, with a pool in the floor of the middle one to come up in and a sub beside it. 34 m by 28. */
piece('Landmarks', 'ground', 'Sea lab', {}, k => { k.off(12, 0.4, 12, '#dfe6ec', 0, 1, 0); k.mark('craft', 14, 1.5, 0, { is: 'sub' }); k.mark('loot', 0, 1.4, 3); k.mark('loot', 0, 1.4, -3); });
