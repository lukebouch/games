// The two great events of the weather, for match.ts: a twister on stormy days and an avalanche where snow lies. What
// day it is, is the sky's to say.
import type { Host, Part } from '../parts.ts';
import type { View } from '../protocol.ts';
import { avalanche, type Told as Snow } from './avalanche.ts';
import { twister, type Told as Wind } from './twister.ts';

export type Told = Wind & Snow;
export function tempest(host: Host, sky: { view(): Partial<View> }): Part[] {
  const [day, turns] = sky.view().sky!;
  return [twister(host, day, turns), avalanche(host, day)];
}
