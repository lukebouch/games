// The places that aren't always as you left them, and how else each may be found. Where in the lists everything is says which it is in the view, so add to the ends.
import type { State } from './state.ts';
import { washing } from './states/washing.ts';

/** What each place may be besides as usual: three at most. */
export const PLACES: readonly { name: string; states: readonly State[] }[] = [
  { name: 'Stilt Town', states: [washing] },
];
