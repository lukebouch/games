// What a map has in its air: tumbleweeds, shooting stars and far-off sounds. Each is a box nobody sees or touches, for
// scenery.ts or ambience.ts to find.
import { num, yes } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

/**
 * A run `l` long and 3 m wide for one tumbleweed, which bowls along it from west to east (as it is built) at the height
 * it stands. Lay it over open ground.
 */
piece('Nature and rock', 'ground', 'Tumbleweed', { l: num(40, 10, 120) }, (k, { l }) => {
  k.deco(l, 0.1, 3, '#c9a66b', 0, 0, 0, { hide: true, emit: 'tumbleweed' });
});
/**
 * One a map. The whistle goes with the train beyond the fence, if there is one. The coyote and the herd's bells come
 * from the side of the map it stands on; the herd and the eagle are heard by day, the coyote and the owl by night.
 */
piece(
  'Landmarks',
  'ground',
  'Ambience',
  { wind: yes(), coyote: yes(), whistle: yes(), herd: yes(false), eagle: yes(false), owl: yes(false) },
  (k, v) => {
    for (const voice of ['wind', 'coyote', 'whistle', 'herd', 'eagle', 'owl'] as const) {
      if (v[voice]) k.deco(1, 1, 1, '#fff', 0, 0, 0, { hide: true, voice });
    }
  },
);
/** One a map, towards the side whose night sky they cross. */
piece('Landmarks', 'ground', 'Meteor shower', {}, k => {
  k.deco(1, 1, 1, '#fff', 0, 0, 0, { hide: true, emit: 'meteors' });
});
