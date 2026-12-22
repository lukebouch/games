// Who may come to the island. Where in the list each is says which it is in the view, so add to the end.
import type { Visitor } from './models/parts.ts';
import { balloons } from './models/balloons.ts';
import { chess } from './models/chess.ts';
import { circus } from './models/circus.ts';
import { dig } from './models/dig.ts';
import { fair } from './models/fair.ts';
import { film } from './models/film.ts';
import { lumber } from './models/lumber.ts';
import { pirates } from './models/pirates.ts';
import { saucer } from './models/saucer.ts';
import { trucks } from './models/trucks.ts';

export const VISITORS: readonly Visitor[] = [circus, film, dig, chess, balloons, trucks, fair, lumber, saucer, pirates];
