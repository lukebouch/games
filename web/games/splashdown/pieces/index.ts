// Every piece that Splashdown's levels can use.
import './outdoors.ts';
import './city.ts';
import './frontier.ts';
import './country.ts';
import './parks.ts';
import './boardwalk.ts';
import './lodge.ts';
import './wilds.ts';
import './outposts.ts';
import './roadside.ts';
import './finds.ts';
import './caves.ts';
import './railway.ts';
import './marks.ts';
import './sunken.ts';
import './wrecks.ts';
import './sea-lab.ts';
import './reef.ts';
import './seabed.ts';
import './moorings.ts';
import './thrills.ts';
import './hoards.ts';
import { PIECES as all } from './piece.ts';

export const PIECES = all.all;
export const pieceOf = (id: string) => all.of(id);
export { all as catalogue };
