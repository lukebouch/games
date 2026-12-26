// What the island's people say, one short line at a time. The server says which cue it is and rolls for which line, and
// browsers find the words here.
import { DOLLY, FINCHES, GUS, HETTY, NELL, NORMAN, OOMPAH, OTTERS, OTTOLINE, PLUM, WICK } from './people.ts';

/**
 * What there is to say something about: nothing much, what they would like done and its being done, what they would
 * swap and having swapped it, somebody with nothing to swap,
 * paint going by, paint on them, somebody whose paint that was, being woken, rain, snow, the great wave, the ring, a
 * good tune, somebody else having done it already, being nearly run over, somebody keeping still for them, a twister,
 * and an avalanche.
 */
export const CHAT = 0;
export const ASK = 1;
export const THANKS = 2;
export const SWAP = 3;
export const SWAPPED = 4;
export const ONLY = 5;
export const DUCKS = 6;
export const HIT = 7;
export const HUFF = 8;
export const WOKEN = 9;
export const RAIN = 10;
export const SNOW = 11;
export const WAVE = 12;
export const LEAVE = 13;
export const TUNE = 14;
export const LATE = 15;
export const CART = 16;
export const STILL = 17;
export const TWISTER = 18;
export const SLIDE = 19;
export type Cue = number;
type Lines = Partial<Record<Cue, readonly string[]>>;

/** For whoever has nothing of their own to say about it. */
const ANYONE: Lines = {
  [ONLY]: ['You have only the one gun. Keep it. You will want it.', 'That is your last one. I could not.'],
  [DUCKS]: ['Not again.', 'I live here!', 'Mind the washing!'],
  [HUFF]: [
    'I am still damp. Ask me later.',
    'Not until this is dry.',
    'I am not talking to you. That was me not talking.',
  ],
  [LATE]: ['Somebody else has seen to it. You had a nice walk.', 'All done already, love. Never mind.'],
  [CART]: ['Pavement! Pavement!', 'There is a bell on those for a reason.'],
  [WAVE]: ['That is a lot of sea. Uphill, please.'],
  [TWISTER]: ['That cloud is coming over here. I am going under there.'],
  [SLIDE]: ['That is my roof’s worth of snow. Under we go.'],
  [STILL]: ['Hold that.', 'Not a muscle.', 'Lovely. Dreadful. Lovely.'],
};
const OWN: Record<number, Lines> = {
  [PLUM]: {
    [CHAT]: [
      'I swept this path this morning. This morning.',
      'Please take your puddles home with you.',
      'Nineteen years. It was trees, mostly. Trees are quiet.',
      'You are all very welcome. That is what the sign says.',
    ],
    [SWAP]: [
      'Hand that in, and you can have this out of lost property.',
      'I have to confiscate one of those a day. Swap?',
    ],
    [SWAPPED]: ['Thank you. That goes in the cupboard with the others.'],
    [DUCKS]: ['I have only just done that bit!', 'There is a sign!'],
    [HIT]: ['This was my clean one.', 'I will have to write this up.', 'That is going in the book.'],
    [RAIN]: ['Rain. The only colleague I have.'],
    [SNOW]: ['Snow. It covers a great deal. Good.'],
    [WAVE]: ['High ground, please. Walk, do not run. I shall run.'],
    [TWISTER]: ['I have just swept! I have only just swept!'],
    [SLIDE]: ['No loud noises, it says. There is a sign.'],
    [LEAVE]: ['The park is closing from the outside in. Goodnight.'],
    [TUNE]: ['I am on duty. My foot is not.'],
  },
  [WICK]: {
    [CHAT]: [
      'I light it at dusk. It lights itself at dusk. We do not speak of it.',
      'You hear that? That is quiet, that is. Old quiet.',
      'I counted the stairs again. There is one more.',
      'A ship came by in 1987. Lovely, it was.',
    ],
    [SWAP]: ['Leave that with me. Take this. The tide left it.', 'That for this. The sea would do you a worse deal.'],
    [SWAPPED]: ['It will go on the shelf, by the other one.'],
    [HIT]: [
      'I have been wetter.',
      'Red sky at night. Dripping keeper by day.',
      'That will be in the beard till Friday.',
    ],
    [WOKEN]: ['Is it lit?'],
    [RAIN]: ['Call this rain.'],
    [SNOW]: ['The sea does not know it is snowing. Nobody tell it.'],
    [WAVE]: ['That one has a name. Up. Now.'],
    [TWISTER]: ['Seen one take a lighthouse. It gave it back.'],
    [SLIDE]: ['That is not surf. Down. Down now.'],
    [LEAVE]: ['Tide is right. I never liked goodbyes. Mind the lamp.'],
    [TUNE]: ['We had a tune like that. It sank.'],
  },
  [DOLLY]: {
    [CHAT]: [
      'Up at four, me. Every day. Ask me when I was up.',
      'You are thin. Everybody who gets shot at is thin.',
      'That one is a rock cake. No, the other one is a rock.',
      'If you smell burning, it is meant.',
    ],
    [SWAP]: ['I will prop the oven door with that. You have this.', 'A swap? Go on. Yours will do for a rolling pin.'],
    [SWAPPED]: ['Perfect. Heavy, that. Good for pastry.'],
    [DUCKS]: ['Not near the buns!', 'There is bread here!'],
    [HIT]: ['That had better be icing.', 'Now I look like a birthday cake.', 'I have flour on that side. It was even.'],
    [WOKEN]: ['Is it four? It is not four.'],
    [RAIN]: ['Soggy bottoms, the lot of them.'],
    [SNOW]: ['Icing sugar! No. It never is.'],
    [WAVE]: ['Leave the bread! No. Take the bread!'],
    [TWISTER]: ['My oven door! It has had my oven door!'],
    [SLIDE]: ['That is too much icing. That is far too much icing.'],
    [LEAVE]: ['I shall rise, as they say. Baker’s joke.'],
    [TUNE]: ['Ooh, that is one for kneading.'],
  },
  [FINCHES]: {
    [CHAT]: [
      'Shh. A lesser spotted something. You frightened it.',
      'Forty years married. Two hundred and six birds.',
      'Arthur, do not point. They can see you pointing.',
      'She does the birds. I do the flask.',
    ],
    [SWAP]: [
      'Is that loud? Give it here, dear. Have something quiet.',
      'Swap you. Arthur will hold it by the safe end.',
    ],
    [SWAPPED]: ['It will do nicely to hang the feeder on.'],
    [DUCKS]: ['Get down, Arthur. Further.', 'There goes the warbler!'],
    [HIT]: ['That was not a bird, Arthur.', 'Well! We are now both conspicuous.', 'They always go for the good coat.'],
    [WOKEN]: ['Is it an owl? Oh. It is you.'],
    [RAIN]: ['Lovely weather for ducks. Tick off ducks.'],
    [SNOW]: ['Budge up, Arthur. You are the warm one.'],
    [WAVE]: ['Every bird has gone uphill, Arthur. Follow the birds.'],
    [TWISTER]: ['Arthur, hold your hat. No. Hold me.'],
    [SLIDE]: ['It is not an owl, Arthur. Down the hole.'],
    [LEAVE]: ['Come along, Arthur. We are migrating.'],
    [TUNE]: ['Remember this one? You trod on my foot to it.'],
  },
  [OTTOLINE]: {
    [CHAT]: [
      'I paint only what I see. I am so sorry about what I see.',
      'It is not finished. It is never finished. It is for sale.',
      'I work in oils. Everyone here works in water. It does not mix.',
      'The light is perfect. You are in it.',
    ],
    [SWAP]: ['That is a brush with no manners. Trade me.', 'Give me that, for the still life. Have this.'],
    [SWAPPED]: ['I shall paint it next to a pear.'],
    [DUCKS]: ['Critics!', 'I was using that air!'],
    [HIT]: [
      'Bold. Derivative, but bold.',
      'It has run. It is a watercolour now. It is better.',
      'I see what you were trying to do.',
    ],
    [WOKEN]: ['I was dreaming in ochre!'],
    [RAIN]: ['Now it is a watercolour. Fine. Fine.'],
    [SNOW]: ['White on white. Somebody has done this one.'],
    [WAVE]: ['Seascape! Too much seascape!'],
    [TWISTER]: ['Look at the brushwork! From below. From well below.'],
    [SLIDE]: ['A blank canvas, and it is coming for me.'],
    [LEAVE]: ['I am going up for the perspective.'],
    [TUNE]: ['Oh, I hear it in purple.'],
  },
  [NELL]: {
    [CHAT]: [
      'A flying bath went over at six. Nobody was in it.',
      'Second one of you today. The first was faster.',
      'I had one this big. I let it go. It knew things.',
      'They are biting. Not the hook. But they are biting.',
    ],
    [SWAP]: ['Swap you. I am short of a weight for the line.', 'That for this. I found it inside a cod.'],
    [SWAPPED]: ['That will sink a treat.'],
    [DUCKS]: ['Shush! You will wake the pike.', 'I have been missed by better.'],
    [HIT]: ['Oilskins. Wipes right off. Try harder.', 'Seen worse. Been worse.', 'That is bait now, that is.'],
    [WOKEN]: ['Did it bite?'],
    [RAIN]: ['Good. Now everybody is as wet as me.'],
    [SNOW]: ['Saves on ice.'],
    [WAVE]: ['Here comes all of it at once. Up the hill.'],
    [TWISTER]: ['If it brings fish, call me up.'],
    [SLIDE]: ['Whole mountain has slipped its hook.'],
    [LEAVE]: ['I am off where it is quiet. The sea.'],
    [TUNE]: ['The fish hate this one.'],
  },
  [GUS]: {
    [CHAT]: [
      'There is gold under here. Everywhere I have dug, it was next to.',
      'Forty years. You do not stop when it is this close.',
      'Something glittered! Oh. That is your puddle.',
      'My mule left. She said it was her or the gold.',
    ],
    [SWAP]: ['That has good metal in it. Swap you for this. It has none.', 'Trade? I will melt it down for the gold.'],
    [SWAPPED]: ['Heavy. Heavy is a good sign.'],
    [DUCKS]: ['Claim jumpers!', 'You will not have it! There is not any! Yet!'],
    [HIT]: [
      'Is it gold? It is not gold.',
      'That is in the beard for good, now.',
      'I have had worse fall on me. Usually the roof.',
    ],
    [WOKEN]: ['Eureka! What? No. Nothing.'],
    [RAIN]: ['Rain brings it to the top. Any minute.'],
    [SNOW]: ['White gold. That is a real thing. Look it up.'],
    [WAVE]: ['It is all going to be wet gold!'],
    [TWISTER]: ['There goes the roof. There was no gold in it.'],
    [SLIDE]: ['I never touched it! I only dug a little!'],
    [LEAVE]: ['Down the shaft. Do not follow me to the gold.'],
    [TUNE]: ['Yee, and I cannot stress this enough, haw.'],
  },
  [NORMAN]: {
    [CHAT]: [
      'Is this the queue for the museum?',
      'The map says I am in the sea. I do not feel in the sea.',
      'Lovely, this. Very hands on.',
      'You are all so friendly! Everybody keeps running up to me.',
    ],
    [SWAP]: ['Ooh, a souvenir! Will you take this for it?', 'I will swap you. I have no idea what mine is.'],
    [SWAPPED]: ['Wait until I show them at work.'],
    [DUCKS]: ['Is this included?', 'Ah! The four o’clock show!'],
    [HIT]: ['Oh, it is interactive!', 'This shirt hides it, luckily.', 'I shall be mentioning this in my review.'],
    [WOKEN]: ['Have I missed breakfast?'],
    [RAIN]: ['The brochure did not say rain. The brochure was firm.'],
    [SNOW]: ['I packed three pairs of shorts.'],
    [WAVE]: ['Is that the wave pool? It is very good.'],
    [TWISTER]: ['Is this the wind tunnel? Is there a wind tunnel?'],
    [SLIDE]: ['I did say I wanted to see snow.'],
    [LEAVE]: ['That is my flight! I think it is my flight.'],
    [TUNE]: ['The entertainment has started!'],
  },
  [OTTERS]: {
    [CHAT]: [
      'One, two, three, four. Who is four? Stay four.',
      'We have sung every song. Nobody will let us stop.',
      'We are not lost. We are doing a longer one.',
      'Please, are you allowed to have that? Can we?',
    ],
    [SWAP]: ['We can swap! We have a badge in swapping!', 'Miss says we can trade, if you say please.'],
    [SWAPPED]: ['We are only going to look at it. All of us. At once.'],
    [DUCKS]: ['Otters, down! Otters! Down!', 'Hats on!'],
    [HIT]: ['Again! Do it again!', 'That counts as a badge.', 'We are telling. We have not decided whom.'],
    [WOKEN]: ['Are we there?'],
    [RAIN]: ['We are singing the rain song. It is not helping.'],
    [SNOW]: ['Whoever threw that, it was very good.'],
    [WAVE]: ['Up the hill, holding hands! Not those hands!'],
    [TWISTER]: ['Everybody hold on to four! Who has four?'],
    [SLIDE]: ['It was us. We sang. We are so sorry.'],
    [LEAVE]: ['Home time! One, two, three. Where is four?'],
    [TUNE]: ['Is it a dance? It is a dance!'],
  },
  [HETTY]: {
    [CHAT]: [
      'Do not look the brown one in the eye.',
      'I had a scarecrow for company. He left.',
      'Turnips are up. Nobody ever asks about the turnips.',
      'They have voted again. I am still on the outside.',
    ],
    [SWAP]: ['I could stake the beans with that. Have this for it.', 'Swap? The hens say yes. They say it twice.'],
    [SWAPPED]: ['That is the tomatoes sorted.'],
    [DUCKS]: ['Not over the turnips!', 'You will put them off laying!'],
    [HIT]: ['I have had worse from a cow.', 'That is my church hat.', 'You can muck out for that.'],
    [WOKEN]: ['Is it the fox? Tell it I am up.'],
    [RAIN]: ['Rain. That is the turnips happy, then.'],
    [SNOW]: ['In. All of you. In. That includes Doris.'],
    [WAVE]: ['Uphill, ladies! Flap!'],
    [TWISTER]: ['If it takes a cow, that one is mine.'],
    [SLIDE]: ['In, ladies! Underneath! Not on top, Doris!'],
    [LEAVE]: ['Down the cellar. The hens went an hour ago.'],
    [TUNE]: ['Mind yourselves. I dance wide.'],
  },
  [OOMPAH]: {
    [CHAT]: [
      'Any requests? I know the one. I can do it again.',
      'I had a band. They were all me, too.',
      'Stand there. No, there. That is the good seat.',
      'The knees are cymbals. Do not make me kneel.',
    ],
    [SWAP]: [
      'Does that make a noise? Then I need it. Have this.',
      'I will give you this for that. I am short of percussion.',
    ],
    [SWAPPED]: ['Listen to that. B flat. Magnificent.'],
    [DUCKS]: ['Everybody is a critic!', 'That was not in time!'],
    [HIT]: ['It is in the tuba. It is in the tuba!', 'That was a wet note.', 'I take that as applause.'],
    [WOKEN]: ['And a one, and a… Oh.'],
    [RAIN]: ['The drum gets sad in the wet.'],
    [SNOW]: ['Cold valves. Everything is a bit lower today.'],
    [WAVE]: ['Women and tubas first!'],
    [TWISTER]: ['It is playing me! It is playing me!'],
    [SLIDE]: ['I only did the one low note!'],
    [LEAVE]: ['Thank you! You have been here! Goodnight!'],
    [TUNE]: ['Somebody else is playing! Finally! From the top!'],
  },
};
/** What there is to choose from. */
export const linesOf = (who: number, cue: Cue): readonly string[] => OWN[who]?.[cue] ?? ANYONE[cue] ?? [];
