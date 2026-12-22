// What the ranger on Ranger Radio says. Everything about the island as a whole is told here, dryly, and never anything untrue about how to play.
import { pick, shuffle } from '../../../kit/math.ts';
import { PLACES } from '../places.ts';
import type { Hour } from '../skies/today.ts';

type Rnd = () => number;
/** The same numbers for everyone in a match, from something they all know of it. */
export const rolls = (seed: number): Rnd => { let s = seed % 2147483646 + 1; return () => { s = s * 48271 % 2147483647; return s / 2147483647; }; };
/** A place as it is said in the middle of a sentence. */
const said = (name: string) => name.replace(/^The /, 'the ');
/** The nearest place to a spot, by its edge. */
export const nearest = (x: number, z: number): string => said(PLACES.reduce((a, p) => Math.hypot(p.x - x, p.z - z) - p.r < Math.hypot(a.x - x, a.z - z) - a.r ? p : a).name);

/** As the plane sets off, before whatever is different today. */
export const hello = (rnd: Rnd, hour: Hour = 'day') => pick([`Ranger Radio, good ${hour === 'dawn' || hour === 'day' ? 'morning' : 'evening'}.`, 'This is Ranger Radio. Seat belts, please.', 'Ranger Radio here, awake and mostly dressed.', 'Welcome to Splashdown Island, says Ranger Radio.', 'Ranger Radio on the air.', 'You are listening to Ranger Radio. There is nothing else to listen to.'], rnd);
/** The ring is about to close round somewhere else. */
export const moving = (x: number, z: number, last: boolean, rnd: Rnd) => { const at = nearest(x, z); return last
  ? pick([`Last circle, round ${at}. Everyone be nice.`, `It all ends by ${at}. No pushing.`, `One circle left, by ${at}. Good luck to all of you.`], rnd)
  : pick([`The next ring is round ${at}. Do keep up.`, `Next ring: ${at}. Bring a friend.`, `The ring closes round ${at} next. It is very pretty and you must not touch it.`, `Everybody to ${at}, please. The ring is coming too.`], rnd); };
export const firstOut = (who: string, rnd: Rnd) => pick([`First one out is ${who}. Hard luck, ${who}.`, `${who} is out already. Somebody get ${who} a towel.`, `A round of applause for ${who}, who is first out.`], rnd);
/** Somebody is doing rather well. */
export const rampage = (who: string, n: number, rnd: Rnd) => pick([`${who} has soaked ${n}. Would somebody have a word?`, `That is ${n} for ${who}. The laundry will be furious.`, `${n} soakings for ${who}. I would walk the other way.`], rnd);
/** Only so many are still in. */
export const LEFT: Readonly<Record<number, readonly string[]>> = {
  12: ['A dozen of you left. The gift shop closes at five.', 'Twelve left. The bus home is filling up nicely.'],
  6: ['Six left. I can count you on one hand and a thumb.', 'Down to six. It has gone very quiet out there.'],
  3: ['Three left. Two of you are about to be disappointed.', 'Three to go. I have stopped eating my sandwich.'],
};

/** For when nothing is going on. */
export const CHAT: readonly string[] = [
  'Lost property has one canoe paddle, one left boot and a tuba. No questions asked.',
  'Whoever is feeding the bears: they would like more mustard.',
  'A reminder that the bison is not a bus.',
  'Please stop watering the scenery. We only just got it dry.',
  'Would the owner of a very small red hat please come and explain it.',
  'Visitors are asked not to race the squirrels. It upsets them when they win.',
  'The gift shop is open. We have mugs. We have so many mugs.',
  'Somebody has moved all the signs to Fern Gorge. Fern Gorge is now very easy to find.',
  'Today’s soup is soup.',
  'The night watchman says the lighthouse winked at him. He is having a lie down.',
  'If you find a map, it is ours. If you find treasure, it is also ours. We are only asking.',
  'Trail conditions: brown, with leaves.',
  'Our tallest tree is still winning.',
  'A bee has asked me to say that everything is fine and to stop waving.',
  'Junior rangers: well done yesterday. Senior rangers: we need to talk about the canoe.',
  'Somebody left a sandwich at the lookout. Somebody else has now had a sandwich.',
  'The fish in Mirror Lake have seen everything and will say nothing.',
  'Weather for the rest of the match: outside.',
  'We are looking for a volunteer to tell the goats.',
  'The echo at Red Canyon is out of order. Please bring your own.',
  'This is the ranger’s fourth coffee. This is the ranger’s fourth coffee.',
  'Whoever parked across the beavers’ driveway, they have built round you.',
];
/** The same, but useful. */
export const HINTS: readonly string[] = [
  'If you are after something gold, people do talk about the Lost Temple.',
  'Thunder Peaks is the place for wings. It is also the place for falling off.',
  'Somebody at Maple Mill is giving out raincoats. One takes the first of a soaking for you.',
  'Stilt Town has radars. It will know you are coming. So will you.',
  'There are spring boots at Geyser Basin. Mind the ceiling.',
  'You can see a very long way from Lighthouse Point, and there are Long Jets there, to reach it with.',
  'The Sea Fort still has its Drenchers. The sea has not attacked in years.',
  'Your ranger badges are on your map. There is something nice for each one.',
  'If the ring looks far away, it is walking towards you.',
  'Orange smoke is a supply drop. Everyone else can see it as well.',
  'Gulls eat fries. If you are out, consider being a gull.',
  'Crouching is quieter than running. The squirrels never learned this.',
  'When a great wave draws the sea out, there is treasure lying on the bare sand. Be quick.',
  'Snow lies loose up on Thunder Peaks. Anything loud up there brings all of it down.',
  'A twister leans the way it is going. So should you, in the other direction.',
  'Five stone beasts are asleep about the island. The old vault at the Lost Temple listens for them.',
  'There is often a map in a bottle on the beach. The cross is where you think it is.',
  'If something looks odd, soak it. You would not believe what some of it does.',
  'Soak the dish up the radio mast, and it will tell you where everybody is.',
  'A tent keeps the water off you for a while. It is also rather cosy.',
  'Hats are free. Walk up to a stand to take one, and leave yours for somebody else.',
  'Keep still in a bush and you are a bush. Nobody looks twice at a bush.',
  'A gilded chest wants a golden key. The keys are about. We counted them out, not in.',
  'You may stay under the sea for as long as you can hold your breath. Tanks help.',
  'If every goose in a field goes up at once, somebody is standing in the geese.',
  'A bison pawing the ground is not waving at you. Step to one side.',
  'Raccoons take things. Soak one and it will give them back.',
  'If every animal on the shore is running uphill, run uphill.',
  'If your tank is empty: this is an island. Stand in the edge of it.',
  'If you are wet, stay out of the way for a bit and you will dry. It works for laundry.',
];
/** What to say when nothing is going on, all match, in an order of its own: a joke or two for each hint. */
export function chatter(rnd: Rnd): string[] {
  const jokes = shuffle([...CHAT], rnd), hints = shuffle([...HINTS], rnd), all: string[] = [];
  while (jokes.length) { all.push(jokes.pop()!); if (all.length % 5 === 1 || all.length % 5 === 3) { const h = hints.pop(); if (h) all.push(h); } }
  return all;
}
