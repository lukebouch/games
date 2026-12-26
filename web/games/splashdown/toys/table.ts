// Every toy there is. To add one, write its entry in kinds/ and name it here: where it goes, what it looks like, what
// it does and how it sounds are all in it.
// The server and browsers call each by its place in this list, so both must have the same one.
import { dish } from './kinds/big/dish.ts';
import { fireworks } from './kinds/big/fireworks.ts';
import { gallery } from './kinds/big/gallery.ts';
import { lens } from './kinds/big/lens.ts';
import { rockfall } from './kinds/big/rockfall.ts';
import { skittles } from './kinds/big/skittles.ts';
import { striker } from './kinds/big/striker.ts';
import { tower } from './kinds/big/tower.ts';
import { balloons } from './kinds/fair/balloons.ts';
import { billboard } from './kinds/fair/billboard.ts';
import { buoy } from './kinds/fair/buoy.ts';
import { gumballs } from './kinds/fair/gumballs.ts';
import { jack } from './kinds/fair/jack.ts';
import { kettle } from './kinds/fair/kettle.ts';
import { lights } from './kinds/fair/lights.ts';
import { pinata } from './kinds/fair/pinata.ts';
import { rocket } from './kinds/fair/rocket.ts';
import { tubeman } from './kinds/fair/tubeman.ts';
import { bell } from './kinds/music/bell.ts';
import { chimes } from './kinds/music/chimes.ts';
import { cuckoo } from './kinds/music/cuckoo.ts';
import { gong } from './kinds/music/gong.ts';
import { jukebox } from './kinds/music/jukebox.ts';
import { mushrooms } from './kinds/music/mushrooms.ts';
import { piano } from './kinds/music/piano.ts';
import { weathercock } from './kinds/music/weathercock.ts';
import { bottle } from './kinds/secrets/bottle.ts';
import { door } from './kinds/secrets/door.ts';
import { heads } from './kinds/secrets/heads.ts';
import { totem } from './kinds/secrets/totem.ts';
import { treasure } from './kinds/secrets/treasure.ts';
import { vault } from './kinds/secrets/vault.ts';
import { well } from './kinds/secrets/well.ts';
import { beehive } from './kinds/yard/beehive.ts';
import { face } from './kinds/yard/face.ts';
import { flamingo } from './kinds/yard/flamingo.ts';
import { frog } from './kinds/yard/frog.ts';
import { gnome } from './kinds/yard/gnome.ts';
import { hydrant } from './kinds/yard/hydrant.ts';
import { lamp } from './kinds/yard/lamp.ts';
import { mailbox } from './kinds/yard/mailbox.ts';
import { outhouse } from './kinds/yard/outhouse.ts';
import { phone } from './kinds/yard/phone.ts';
import { scarecrow } from './kinds/yard/scarecrow.ts';
import { snowman } from './kinds/yard/snowman.ts';
import { sunflower } from './kinds/yard/sunflower.ts';
import { television } from './kinds/yard/television.ts';
import { vending } from './kinds/yard/vending.ts';
import type { Kind } from './toy.ts';

export const KINDS: readonly Kind[] = [
  bell,
  gong,
  chimes,
  piano,
  mushrooms,
  jukebox,
  weathercock,
  cuckoo,
  gnome,
  scarecrow,
  vending,
  hydrant,
  lamp,
  beehive,
  snowman,
  outhouse,
  mailbox,
  phone,
  frog,
  flamingo,
  face,
  sunflower,
  television,
  balloons,
  pinata,
  buoy,
  billboard,
  gumballs,
  tubeman,
  jack,
  kettle,
  rocket,
  lights,
  gallery,
  striker,
  fireworks,
  dish,
  lens,
  tower,
  rockfall,
  skittles,
  totem,
  vault,
  bottle,
  treasure,
  door,
  heads,
  well,
];
