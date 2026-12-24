// Every shape there is to ask for, by name.
import type { Sculpt } from '../sculpt.ts';
import { circus } from './circus.ts';
import { dig } from './dig.ts';
import { duel } from './duel.ts';
import { film } from './film.ts';
import { lilos } from './lilos.ts';
import { pirates } from './pirates.ts';
import { pumpkin } from './pumpkin.ts';

export const SCULPTS: Readonly<Record<string, Sculpt>> = { ...circus, ...dig, ...duel, ...film, ...lilos, ...pirates, ...pumpkin };
