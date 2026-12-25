// Every piece that Paintball's levels can use.
import './buildings.ts';
import './citadel.ts';
import './outdoors.ts';
import './forest.ts';
import './underground.ts';
import './harbour.ts';
import './islands.ts';
import './park.ts';
import './rides.ts';
import './air.ts';
import './frontier.ts';
import './gulch.ts';
import './express.ts';
import './village.ts';
import './court.ts';
import './fair.ts';
import './farmland.ts';
import './alpine.ts';
import './alp.ts';
import './pass.ts';
import './old-town.ts';
import './camp.ts';
import { PIECES as all } from './piece.ts';

export const PIECES = all.all;
export const pieceOf = (id: string) => all.of(id);
export { all as catalogue };
