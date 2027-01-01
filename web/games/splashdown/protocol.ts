// Everything the match tells browsers: the fight's messages, and what each part of the island adds to them.
import type * as K from './fight/messages.ts';
import type { Told as IslandEvent, Mine as Prizes } from './events/islands.ts';
import type { Find, Kind } from './gear.ts';
import type { Told as Soaks } from './soak/server.ts';
import type { Told as Rescues } from './rescue/server.ts';
import type { Told as Arms } from './arms/arms.ts';
import type { Told as Band, ToldOne as BandOne } from './band/company.ts';
import type { Told as Drops } from './drops/server.ts';
import type { Flight } from './flight.ts';
import type { Told as Awards } from './finale/awards.ts';
import type { Told as Gulls, Mine as Gulled } from './gull/server.ts';
import type { Told as Folk, ToldOne as FolkOne } from './folk/told.ts';
import type { Told as Steeds, ToldOne as SteedOne } from './steeds/steeds.ts';
import type { Told as Twist } from './twists/server.ts';
import type { Told as Sea } from './sea/diving.ts';
import type { Told as Tools } from './gadgets/tools.ts';
import type { Told as Fleet } from './fleet/fleet.ts';
import type { Told as Balloons } from './balloons/told.ts';
import type { Told as Rides } from './rides/rides.ts';
import type { Told as Railway } from './railway/told.ts';
import type { Told as Chests } from './chests/chests.ts';
import type { Told as Wildlife } from './wildlife/wildlife.ts';
import type { Told as Park, ToldOne as ParkOne } from './parklife/server.ts';
import type { Told as Wave } from './wave/coming.ts';
import type { Told as Tempest } from './tempest/tempest.ts';
import type { Told as Skies } from './skies/today.ts';
import type { Told as Visitors } from './visitors/server.ts';
import type { Told as Dress } from './dress/server.ts';
import type { Told as Wardrobe } from './wardrobe/server.ts';
import type { Told as Toys, ToldOwn as OwnToys } from './toys/toy.ts';
import type { Told as Forage, Mine as Foraging } from './forage/server.ts';
import type { Told as Hunt, Mine as Hunting } from './hunt/told.ts';
import type { Told as Pals, ToldOne as PalOne } from './pals/told.ts';

/**
 * What is dealt of a match before it starts, for browsers to get its island ready: which of MAPS and of skies/days.ts
 * DAYS, and what is different about the places (dress/deal.ts).
 */
export type Ahead = { map: number; sky: number; dress: number };

export const AIR = 7;
export const ABOARD = 4;
/** Whose canopy, where their feet landed and the way they faced. */
export type Chute = { by: number; p: [x: number, y: number, z: number]; yaw: number };
export type View = K.View &
  Sea &
  Tools &
  Fleet &
  Balloons &
  Steeds &
  Rides &
  Railway &
  Chests &
  Drops &
  Wave &
  IslandEvent &
  Tempest &
  Twist &
  Visitors &
  Dress &
  Awards &
  Gulls &
  Wardrobe &
  Toys &
  Skies &
  Arms &
  Soaks &
  Rescues &
  Wildlife &
  Park &
  Folk &
  Forage &
  Band &
  Hunt &
  Pals & {
    flight: Flight;
    /** Ticks since the plane set off, up to a while after it has gone. */
    aloft: number;
    /** The tick the plane set off at, for whatever goes by the time since then all match long. */
    since: number;
    /** Everyone still in the plane, ABOARD numbers each: their id, then where they are in its hold. */
    aboard: number[];
    /**
     * Everyone coming down, AIR numbers each: their id, then canopy.ts Air's `open`, `head`, `nose`, `bank`, `left` and
     * `right`.
     */
    air: number[];
    /** Where each canopy came down. */
    chutes: Chute[];
    /** Who flies on wings they found, and who wears a smock. */
    gliding: number[];
    smocks: number[];
    /** What lies at each place in LOOT: 0 for nothing, or one more than its place in KINDS. */
    loot: number[];
    /** What people have dropped. */
    dropped: Find[];
  };
/**
 * `got` is the last thing they picked up and how many that makes, and `more` is there if it was only water for a gun
 * they had. `use` is what is plainest to them: the name of a part (parts.ts Part), for a press of G, or USE_FIND for
 * what lies at their feet, for a press of Q.
 */
export type Own = K.Own &
  ParkOne &
  Prizes &
  FolkOne &
  SteedOne &
  Foraging &
  BandOne &
  Hunting &
  PalOne &
  OwnToys &
  Gulled & { got?: { n: number; kind: Kind; more?: 1 }; use?: string };
/** And USE_ELSE for a part that has no name of its own. */
export const USE_FIND = 'find';
export const USE_ELSE = '?';
