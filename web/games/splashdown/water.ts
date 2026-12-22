// What makes this a water fight on Paintball's engine: its guns, what they are called and how they sound.
import type { Water } from '../paintball/arena.ts';
import { MACHINE, PISTOL, RIFLE, RPG, SNIPER } from '../paintball/rules.ts';
import { SOAKERS, waterBalloon } from './arms/soakers.ts';
import { lob, jet, patter, squirt, squish } from './arms/sounds.ts';
import { NAMES } from './gear.ts';

export const WATER: Water = {
  guns: SOAKERS,
  names: { [RIFLE]: NAMES.rifle, [SNIPER]: NAMES.sniper, [PISTOL]: NAMES.pistol, [MACHINE]: NAMES.machine, [RPG]: NAMES.rpg },
  sounds: { [RIFLE]: squirt, [SNIPER]: jet, [PISTOL]: squish, [MACHINE]: patter, [RPG]: lob },
  balloon: waterBalloon,
};
