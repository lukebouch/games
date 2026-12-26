// Where the daylight worked out ahead for each map is (npm run daylight). Only High and Ultra fetch it.
import { MAP_NAMES } from '../rules.ts';
import type { World } from '../../../engine/world.ts';
import { defenseAt } from './defense.ts';
import { FILES } from './files.ts';

const files = import.meta.glob<string>('./light/*.json', { eager: true, import: 'default', query: '?url' });
export const daylightUrl = (w: World): string | undefined =>
  files[
    `./light/daylight-${FILES[MAP_NAMES.indexOf(w.name)]}${defenseAt(w.name)?.point === w.zone ? '-defense' : ''}.json`
  ];
