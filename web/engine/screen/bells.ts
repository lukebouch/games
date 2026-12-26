// Bells to find on the field: the first that they come near shines and rings, once a match.
import { bellNear } from '../scenery.ts';
import type { Box, World } from '../world.ts';
import { foxChime } from './gun-sounds.ts';
import type { Play } from './play.ts';

export class Bells {
  private readonly play: Pick<Play, 'field' | 'ears' | 'match' | 'ahead' | 'input' | 'eyes'>;
  private bells: Box[] = [];
  private found = false;
  constructor(play: Bells['play']) {
    this.play = play;
  }
  arrive(w: World) {
    this.bells = w.boxes.filter(box => box.emit === 'bell');
  }
  frame() {
    const { field, ears, match, ahead, input, eyes } = this.play;
    if (this.found || !this.bells.length || !ahead.me || !input.active || match.view.phase !== 'play') return;
    const bell = bellNear(this.bells, eyes.feet.x, eyes.feet.y, eyes.feet.z);
    if (!bell) return;
    this.found = true;
    field.sparkle(bell);
    ears.sound(foxChime, (bell.x0 + bell.x1) / 2, bell.y1, (bell.z0 + bell.z1) / 2, 0.8);
  }
}
