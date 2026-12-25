// What each of the island's people would like done, and what they say about it. All of it is on somebody's way, and
// none of it needs more than walking there, a splat, or G.
import { DOLLY, FINCHES, GUS, HETTY, NELL, NORMAN, OOMPAH, OTTERS, OTTOLINE, PLUM, WICK } from './people.ts';

/** Something of theirs to bring back. Each has its look in things.ts. */
export const THINGS = [
  'hat',
  'hen',
  'scout',
  'boot',
  'loaf',
  'brush',
  'broom',
  'flask',
  'tooth',
  'drumstick',
  'postcard',
  'lunch',
] as const;
export type Thing = (typeof THINGS)[number];
/**
 * FETCH: it lies about somewhere, for whoever walks into it. SPLAT: one of the odd things about the island (toys/), to
 * be splatted. POSE: keep still where the painter can see you.
 * CARRY: something to take to somebody else who lives here. POINT: look the way of some place, and press G.
 */
export const FETCH = 0;
export const SPLAT = 1;
export const POSE = 2;
export const CARRY = 3;
export const POINT = 4;
export type Favour = {
  who: number;
  sort: typeof FETCH | typeof SPLAT | typeof POSE | typeof CARRY | typeof POINT;
  /** What they ask, `{at}` being whereabouts it is and `{to}` whom it is for, and what they say once it is done. */
  ask: string;
  thanks: string;
  thing?: Thing;
  /** Any of these toys, by name. */
  toys?: readonly string[];
  /** Who it may be for. */
  to?: readonly number[];
};
/** Browsers are told which of these it is by its place here. */
export const FAVOURS: readonly Favour[] = [
  {
    who: PLUM,
    sort: FETCH,
    thing: 'broom',
    ask: 'Somebody has thrown my good broom {at}. I am not angry. Fetch it?',
    thanks: 'Straight back to work, then. Both of us.',
  },
  {
    who: PLUM,
    sort: FETCH,
    thing: 'lunch',
    ask: 'A raccoon has my sandwiches {at}. It has read the sign.',
    thanks: 'Half of it. That is a good day.',
  },
  {
    who: PLUM,
    sort: SPLAT,
    toys: ['gnome', 'hydrant', 'traffic light', 'mailbox', 'vending machine'],
    ask: 'I must test the {toy} {at} by hitting it. I have a bad arm.',
    thanks: 'It works. I shall fill in the form.',
  },
  {
    who: PLUM,
    sort: CARRY,
    thing: 'postcard',
    to: [WICK, NELL, GUS, HETTY],
    ask: 'This has been in my tray since June. It is for {to}, {at}.',
    thanks: 'From Plum? It says June.',
  },
  {
    who: WICK,
    sort: FETCH,
    thing: 'hat',
    ask: 'The wind has my hat {at}. It is not often wrong.',
    thanks: 'Ah. It has been worried about me.',
  },
  {
    who: WICK,
    sort: SPLAT,
    toys: ['weathercock', 'buoy', 'street lamp', 'bell'],
    ask: 'The {toy} {at} has stuck. Hit it. That is how it was built.',
    thanks: 'Hear that? No. Good.',
  },
  {
    who: WICK,
    sort: CARRY,
    thing: 'flask',
    to: [NELL, PLUM, FINCHES, OTTOLINE],
    ask: 'Take this soup to {to}, {at}. Do not ask what is in it.',
    thanks: 'Wick’s soup. You are a brave sort of person.',
  },
  {
    who: DOLLY,
    sort: CARRY,
    thing: 'loaf',
    to: [WICK, PLUM, OTTERS, GUS, NORMAN, HETTY],
    ask: 'One loaf for {to}, {at}. Mind it. It is still thinking.',
    thanks: 'Dolly’s? It is still warm. I may cry.',
  },
  {
    who: DOLLY,
    sort: CARRY,
    thing: 'loaf',
    to: [FINCHES, NELL, OTTOLINE, OOMPAH],
    ask: 'Would you drop this at {to}, {at}? You will want both hands.',
    thanks: 'Smell that. Go on. That is enough.',
  },
  {
    who: DOLLY,
    sort: FETCH,
    thing: 'hat',
    ask: 'My tall hat went off {at}. It gets ideas, up there.',
    thanks: 'There. Now I am tall again.',
  },
  {
    who: DOLLY,
    sort: SPLAT,
    toys: ['bell', 'kettle', 'cuckoo', 'gong'],
    ask: 'Give the {toy} {at} a whack, would you? It means the buns are done.',
    thanks: 'Buns! Too late. They are biscuits.',
  },
  {
    who: FINCHES,
    sort: SPLAT,
    toys: ['cuckoo', 'flamingos', 'weathercock', 'gnome', 'scarecrow'],
    ask: 'Arthur says the {toy} {at} is a real bird. Soak it, dear.',
    thanks: 'Not a real bird, Arthur. Write it down.',
  },
  {
    who: FINCHES,
    sort: FETCH,
    thing: 'flask',
    ask: 'Arthur has left the flask {at}. He is very sorry.',
    thanks: 'It is still hot. So am I, about it.',
  },
  {
    who: FINCHES,
    sort: POINT,
    ask: 'Which way is {place}? Look that way and nod. We shall follow your nose.',
    thanks: 'I said it was that way. Arthur, I said.',
  },
  {
    who: OTTOLINE,
    sort: POSE,
    ask: 'You! Stand in front of me and do nothing. You have the face for it.',
    thanks: 'Finished. It is you. It is also a horse.',
  },
  {
    who: OTTOLINE,
    sort: POSE,
    ask: 'I need somebody small and far away. Go there, and be still.',
    thanks: 'A likeness! Please do not look at it closely.',
  },
  {
    who: OTTOLINE,
    sort: FETCH,
    thing: 'brush',
    ask: 'I threw my best brush {at}. It had it coming.',
    thanks: 'We have both said things. Thank you.',
  },
  {
    who: OTTOLINE,
    sort: SPLAT,
    toys: ['stone face', 'gnome', 'frog fountain', 'snowman', 'billboard'],
    ask: 'The {toy} {at} wants a wash. A thin one. You have the water on you.',
    thanks: 'Better. Who says you people are only a nuisance?',
  },
  {
    who: NELL,
    sort: FETCH,
    thing: 'boot',
    ask: 'I caught a boot and lost a boot. Mine is the one {at}.',
    thanks: 'Dry, too. There is a first time.',
  },
  {
    who: NELL,
    sort: FETCH,
    thing: 'hat',
    ask: 'My hat is {at}. I am not going back for it.',
    thanks: 'That is it. It smells worse. Good.',
  },
  {
    who: NELL,
    sort: SPLAT,
    toys: ['buoy', 'bell', 'frog fountain'],
    ask: 'Soak the {toy} {at}. It frightens the fish my way.',
    thanks: 'Here they come. They look furious.',
  },
  {
    who: GUS,
    sort: FETCH,
    thing: 'tooth',
    ask: 'My gold tooth flew out {at}. I sneezed. It is the only gold so far.',
    thanks: 'Gold! I found gold! Well. You did.',
  },
  {
    who: GUS,
    sort: SPLAT,
    toys: ['rockfall', 'stone heads', 'stone face', 'wishing well', 'gong'],
    ask: 'Hit the {toy} {at} and tell me if it sounds rich.',
    thanks: 'Hollow. That is where they keep it.',
  },
  {
    who: GUS,
    sort: POINT,
    ask: 'Which way to {place}? Only look at it. Do not say it out loud.',
    thanks: 'I knew it. Forget we spoke.',
  },
  {
    who: NORMAN,
    sort: POINT,
    ask: 'Is {place} this way? Would you just look at it for me?',
    thanks: 'Oh, it is that way! I have been holding this upside down.',
  },
  {
    who: NORMAN,
    sort: POINT,
    ask: 'I am looking for {place}. Could you face it? Slowly?',
    thanks: 'Marvellous. I shall go there and be lost properly.',
  },
  {
    who: NORMAN,
    sort: FETCH,
    thing: 'postcard',
    ask: 'I have dropped a postcard {at}. It says I am having a lovely time.',
    thanks: 'It was for my mother. She will be so confused.',
  },
  {
    who: OTTERS,
    sort: FETCH,
    thing: 'scout',
    ask: 'We are one Otter short. Last seen {at}, being brave.',
    thanks: 'All here! Wait. All here!',
  },
  {
    who: OTTERS,
    sort: FETCH,
    thing: 'lunch',
    ask: 'The sandwiches fell out {at}. Morale is very low.',
    thanks: 'Egg! Three cheers. Quiet ones.',
  },
  {
    who: OTTERS,
    sort: SPLAT,
    toys: ['totem', 'street lamp', 'mailbox', 'hydrant', 'phone box', 'gnome'],
    ask: 'Soak the {toy} {at}, please. It is for our badge in watching.',
    thanks: 'We saw that! That is a badge.',
  },
  {
    who: HETTY,
    sort: FETCH,
    thing: 'hen',
    ask: 'Doris has walked out. She is {at}, thinking it over.',
    thanks: 'Not a word about it, Doris. Not a word.',
  },
  {
    who: HETTY,
    sort: FETCH,
    thing: 'hen',
    ask: 'I count one hen short, {at}. She will come if you do not discuss it.',
    thanks: 'There she is. She says you walk too fast.',
  },
  {
    who: HETTY,
    sort: SPLAT,
    toys: ['scarecrow', 'sunflowers', 'weathercock', 'beehive'],
    ask: 'The {toy} {at} has gone idle. Soak it for me.',
    thanks: 'That has woken it up. And the hens.',
  },
  {
    who: OOMPAH,
    sort: SPLAT,
    toys: ['gong', 'bell', 'chimes', 'piano', 'jukebox', 'cuckoo'],
    ask: 'When I nod, hit the {toy} {at}. I have only the two feet.',
    thanks: 'On the beat! Nearly on the beat!',
  },
  {
    who: OOMPAH,
    sort: FETCH,
    thing: 'drumstick',
    ask: 'My left drumstick is {at}. I have been playing half a song.',
    thanks: 'Now you will hear the other half.',
  },
  {
    who: OOMPAH,
    sort: FETCH,
    thing: 'hat',
    ask: 'My hat blew off on the high note, {at}. It was a very high note.',
    thanks: 'Without it I am only a man with a tuba.',
  },
];
