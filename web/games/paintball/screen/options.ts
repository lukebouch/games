// What of the game is in the settings dialog.
import { lightingOption, lookOptions } from '../../../engine/screen/options.ts';
import type { Option } from '../../../kit/game.ts';
import { device } from '../../../kit/input/device.ts';
import type { Play } from './play.ts';

const LIGHTINGS =
  'Auto adjusts lighting to keep play smooth. Medium adds soft shadows, cloud shade and sunbeams. High adds bounced daylight, reflections and glossy paint. Ultra adds volumetric clouds, rolling mist, windblown grass, wet paint and rain on Lantern Express at night.';

export const optionsFor = ({ hud, input, night, field, struggle, benchmark, match }: Play): Option[] => [
  ...lookOptions(input, 'paintballs', hud.cross.root),
  {
    kind: 'switch',
    label: 'Alt + scroll up for a brighter light',
    hidden: () => !night || device() !== 'keys',
    get: () => input.prefs.wheelUp,
    set: wheelUp => input.set({ wheelUp }),
  },
  lightingOption(field, struggle, LIGHTINGS),
  {
    kind: 'action',
    label: 'Benchmark',
    does: 'Run',
    title:
      'Flies the camera over this map for 40 seconds and sends how smoothly each part drew. Your player stands still meanwhile',
    hidden: () => match.spectating,
    act: () => benchmark.begin(),
  },
];
