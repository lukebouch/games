// What of the game is in the settings dialog.
import { lightingOption, lookOptions } from '../../../engine/screen/options.ts';
import type { Option } from '../../../kit/game.ts';
import { favourites } from '../wardrobe/favourites.ts';
import type { Play } from './play.ts';

const LIGHTINGS =
  'Auto adjusts lighting to keep play smooth. Medium adds soft shadows, cloud shade and sunbeams. High adds bounced daylight and reflections. Ultra adds volumetric clouds, rolling mist and windblown grass.';

export const optionsFor = ({ hud, ctx, input, field, struggle, match }: Play): Option[] => [
  ...(match.spectating ? [] : favourites(ctx.send)),
  ...lookOptions(input, 'water balloons', hud.cross.root),
  lightingOption(field, struggle, LIGHTINGS),
];
