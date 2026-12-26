// The places that aren't always as you left them, and how else each may be found. Where in the lists everything is says
// which it is in the view, so add to the ends.
import type { State } from './state.ts';
import { carnival } from './states/carnival.ts';
import { castle } from './states/castle.ts';
import { circles } from './states/circles.ts';
import { duel } from './states/duel.ts';
import { frozen } from './states/frozen.ts';
import { lamps } from './states/lamps.ts';
import { lilos } from './states/lilos.ts';
import { octopus } from './states/octopus.ts';
import { pumpkin } from './states/pumpkin.ts';
import { scarf } from './states/scarf.ts';
import { suds } from './states/suds.ts';
import { tea } from './states/tea.ts';
import { washing } from './states/washing.ts';
import { whales } from './states/whales.ts';

/** What each place may be besides as usual: three at most. */
export const PLACES: readonly { name: string; states: readonly State[] }[] = [
  { name: 'Stilt Town', states: [washing] },
  { name: 'The Maze', states: [tea] },
  { name: 'Harvest Farm', states: [pumpkin, circles] },
  { name: 'Geyser Basin', states: [suds] },
  { name: 'Mirror Lake', states: [frozen] },
  { name: 'Smugglers’ Cove', states: [octopus] },
  { name: 'Lighthouse Point', states: [whales, scarf] },
  { name: 'Dry Gulch', states: [duel] },
  { name: 'The Blue Hole', states: [lilos] },
  { name: 'Lost Temple', states: [lamps] },
  { name: 'Boardwalk Park', states: [carnival] },
  { name: 'Thunder Peaks', states: [castle] },
];
