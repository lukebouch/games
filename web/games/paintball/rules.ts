// Paintball's rules in numbers and names, for the server and the browser alike: its settings, modes, guns and points.
import type { Crowds } from '../../engine/level.ts';
import { ticks } from '../../engine/numbers.ts';
import { defineGame } from '../../kit/game.ts';
import { clamp } from '../../kit/math.ts';
import { TICK, defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';
import type { Own, View } from './protocol.ts';
import type { Input } from './wire.ts';

export type { Crowds };
export * from '../../engine/numbers.ts';

/** In the order of MAPS in maps/index.ts. */
export const MAP_NAMES = [
  'Old Town',
  'Fort Paintball',
  'Mill Creek',
  'Castle Creek',
  'Lakeside Camp',
  'Alpine Pass',
  'Harbour Town',
  'Pirate Cove',
  'Adventure Island',
  'Lantern Express',
  'Gold Rush Gulch',
  'Dragon’s Keep',
  'Operation Sandcastle',
  'Blast Off',
  'Deep Freeze',
  'Soundcheck',
  'Skyline Gardens',
];
/** Which of them are for large teams. */
export const LARGE = [3, 4, 5, 6, 8, 9];
/**
 * How many may play. Without teams there are only so many colours; with teams a map seats MOST_TEAMS, or MOST_LARGE if
 * it is large.
 */
export const MOST = 8;
export const MOST_TEAMS = 16;
export const MOST_LARGE = 24;
/** How many each map seats with teams, in the order of MAP_NAMES. */
export const SEATS = MAP_NAMES.map((_, i) => (LARGE.includes(i) ? MOST_LARGE : MOST_TEAMS));
/** The modes, as played: see modeOf. Those chosen in the settings are the ones SETTINGS lists. */
export const TEAM_BATTLE = 0;
export const FREE_FOR_ALL = 1;
export const CAPTURE_HILL = 2;
export const KING_HILL = 3;
export const CAPTURE_FLAG = 4;
export const ELIMINATION = 5;
export const LAST_STANDING = 6;
export const EXPLORE = 7;
export const ATTACK_DEFEND = 8;
export const FREEZE_TAG = 9;
export const DEFENSE_ONLY = new Set([
  'Dragon’s Keep',
  'Operation Sandcastle',
  'Blast Off',
  'Deep Freeze',
  'Soundcheck',
]);
/** The siege fields and the ordinary fields have separate spawns, objectives and seat limits. */
export const canPlay = (map: number, mode: number) =>
  map === -1 || DEFENSE_ONLY.has(MAP_NAMES[map]) === (mode === ATTACK_DEFEND);
const MODES: Setting['options'] = [
  [TEAM_BATTLE, 'Splat Battle'],
  [CAPTURE_HILL, 'King of the Hill'],
  [CAPTURE_FLAG, 'Capture the Flag'],
  [FREEZE_TAG, 'Freeze Tag'],
  [ELIMINATION, 'Elimination'],
  [ATTACK_DEFEND, 'Attack & Defend', MOST_TEAMS],
  [EXPLORE, 'Explore', MOST],
];
/** The modes chosen that can be played without teams too. */
const EITHER = [TEAM_BATTLE, CAPTURE_HILL, ELIMINATION];
/** The mode comes first, and says which of the others apply (`when`). */
export const SETTINGS = {
  /** Explore uses individual colours. Other modes except Capture the Flag, Freeze Tag and Attack & Defend have a solo variant. */
  mode: {
    label: 'Mode',
    value: 0,
    options: MODES,
  },
  teams: {
    label: 'Teams',
    value: 1,
    options: [
      [1, 'On'],
      [0, 'Off', MOST],
    ],
    when: { mode: EITHER },
  },
  /** With teams, people all on one side, against robots. */
  together: {
    label: 'People',
    value: 0,
    options: [
      [0, 'Split between teams'],
      [1, 'All on one team'],
    ],
    when: { mode: [...EITHER, CAPTURE_FLAG, FREEZE_TAG, ATTACK_DEFEND], teams: [1] },
  },
  map: {
    label: 'Map',
    optionWhen: Object.fromEntries(
      MAP_NAMES.map((_, map) => [map, { mode: MODES.map(([mode]) => mode).filter(mode => canPlay(map, mode)) }]),
    ),
    value: -1,
    options: [
      [-1, 'Surprise me'],
      ...MAP_NAMES.map((n, i): [number, string, number?] => (SEATS[i] < MOST_LARGE ? [i, n, SEATS[i]] : [i, n])),
    ],
  },
  time: {
    label: 'Time of day',
    value: 0,
    options: [
      [0, 'Day'],
      [1, 'Night'],
    ],
  },
  /** Rounds have their own clock, and Explore has none. */
  minutes: {
    label: 'Match length',
    value: 5,
    options: [
      [3, '3 min'],
      [5, '5 min'],
      [8, '8 min'],
      [12, '12 min'],
    ],
    when: { mode: [...EITHER, CAPTURE_FLAG, FREEZE_TAG] },
  },
  /**
   * How full robots make the map, as each map says in its level's `robots`. Not `robots`, so that numbers kept from
   * before it was this are forgotten.
   */
  fill: {
    label: 'Robots',
    value: 2,
    options: [
      [0, 'None'],
      [1, 'Few'],
      [2, 'Normal'],
      [3, 'Lots'],
    ],
  },
  skill: {
    label: 'Robots are',
    value: 1,
    options: [
      [0, 'Easy'],
      [1, 'Normal'],
      [2, 'Hard'],
    ],
    when: { mode: [...EITHER, CAPTURE_FLAG, FREEZE_TAG, ATTACK_DEFEND], fill: [1, 2, 3] },
  },
  melee: {
    label: 'Melee attack',
    value: 0,
    options: [
      [0, 'Bucket slosh'],
      [1, 'Paintbrush slap'],
    ],
  },
  /** Whether everyone, robots too, has the elytra. */
  elytra: {
    label: 'Elytra',
    value: 0,
    options: [
      [0, 'Off'],
      [1, 'On'],
    ],
  },
} satisfies Record<string, Setting>;
export type Settings = Record<keyof typeof SETTINGS, number>;
export const defaults = () => defaultsOf(SETTINGS) as Settings;
export const INFO: GameInfo = {
  id: 'paintball',
  name: 'Paintball',
  players: [1, MOST_LARGE],
  settings: SETTINGS,
  tagline: 'Blocky paintball on a sunny day.',
  about:
    'First-person paintball on blocky maps full of tunnels, rooftops and ladders. The largest fit 24 players. ' +
    'Splat the other side, hold the hill, capture their flag, take turns storming and defending a stronghold, ' +
    'or be the last one in as the ring closes. ' +
    'Play in teams or solo, or choose Explore to roam with friends and robots ' +
    'where paint never splats anyone and there’s no time limit.',
};

export const ROUND_SECONDS = 120;
export const ROUND_BREAK = 4;
export const CAPTURE_SECONDS = 7;
/**
 * Rounds go in sets of two, in which each side attacks once, so neither gets more turns at the easier part. The faster
 * capture wins the set, or if nobody captured, the longer hold.
 */
export const SETS = 3;
export const SETS_TO_WIN = 2;
/** Attack & Defend plays rounds of its own length. */
export const playSeconds = (s: Settings) => (s.mode === ATTACK_DEFEND ? ROUND_SECONDS : s.minutes * 60);
/** What each mode is called in play, in the order above. */
export const MODE_NAMES = [
  'Team Battle',
  'Free-for-All',
  'Capture the Hill',
  'King of the Hill',
  'Capture the Flag',
  'Elimination',
  'Last One Standing',
  'Explore',
  'Attack & Defend',
  'Freeze Tag',
];
/**
 * The mode played, from the mode chosen and whether there are teams. Capture the Flag, Freeze Tag and Attack &
 * Defend always have them.
 */
const modeOf = (s: { mode: number; teams?: number }) =>
  s.teams === 0 && (s.mode === TEAM_BATTLE || s.mode === CAPTURE_HILL || s.mode === ELIMINATION) ? s.mode + 1 : s.mode;
/** Settings with `mode` the one played. */
export const played = (s: Settings): Settings => ({ ...s, mode: modeOf(s), map: canPlay(s.map, s.mode) ? s.map : -1 });
export const isTeams = (mode: number) =>
  mode === TEAM_BATTLE ||
  mode === CAPTURE_HILL ||
  mode === CAPTURE_FLAG ||
  mode === FREEZE_TAG ||
  mode === ELIMINATION ||
  mode === ATTACK_DEFEND;
/**
 * One life each, inside a ring that closes to nothing as the match runs out (ring.ts). Bases are ordinary ground, and
 * the last side in wins.
 */
export const isElimination = (mode: number) => mode === ELIMINATION || mode === LAST_STANDING;
export const isHill = (mode: number) => mode === CAPTURE_HILL || mode === KING_HILL;
export const isFlag = (mode: number) => mode === CAPTURE_FLAG;

/** How many may play on a map that seats `seats` with teams (see SEATS), in a mode. */
export const mostFor = (seats: number, mode: number) => (isTeams(mode) ? seats : MOST);
/** The `fill` options after None, as a level names them. */
const FILLS = ['few', 'normal', 'lots'] as const;
/** For a level that doesn't say. */
export const CROWDS: Crowds = { few: 2, normal: 6, lots: MOST };
/**
 * How many robots play when a match starts with this many people, on a map that wants these crowds, where `most` may
 * play in all.
 */
export const robotsFor = (s: Settings, people: number, crowds: Crowds, most: number) => {
  if (!s.fill) return 0;
  const want = Math.max(0, Math.min(most, crowds[FILLS[s.fill - 1]]) - people);
  // People all on one side want as many robots on the other, as far as there is room.
  return together(s) ? Math.max(want, Math.min(people, most - people)) : want;
};
/** Whether people all play on one side. */
export const together = (s: Settings) => isTeams(s.mode) && s.together === 1;
/**
 * Whether a match that starts with this many people has too many for one side: over half of the `most` it seats, which
 * leaves too little room for robots to play against. With no robots there is nobody to make room for.
 */
export const crowded = (s: Settings, people: number, most: number) => together(s) && s.fill > 0 && people * 2 > most;
/** Robots have ids from -1 down. */
export const ROBOTS = [
  'Chalk',
  'Pudding',
  'Biscuit',
  'Sprinkler',
  'Deck Chair',
  'Lemonade',
  'Picnic',
  'Wheelbarrow',
  'Marmalade',
  'Hammock',
  'Crumpet',
  'Kettle',
  'Thimble',
  'Gravel',
  'Parsnip',
  'Doormat',
  'Trellis',
  'Custard',
  'Bobbin',
  'Wicket',
  'Turnip',
  'Lantern',
  'Pickle',
  'Teapot',
];

/** Team 0 is red and team 1 blue, as are spawn sides. Solo players are team -1. */
export const RED = 0;
export const BLUE = 1;
export const SOLO = -1;
export const TEAM_COLORS = ['#f0503c', '#2f7de0'];
export const TEAM_NAMES = ['Red', 'Blue'];
/** What a fighter wears, by their match rank: each rank from 1 a new one, and the last from there on. */
export const OUTFIT_NAMES = ['Rookie', 'Pro', 'Trooper'];
export const outfitOf = (rank: number) => Math.min(Math.max(rank, 1), OUTFIT_NAMES.length) - 1;

/** Seconds out after a splat. Paint goes through the splatter's own team. */
export const RESPAWN = 5;
/** Back at base after this many seconds, or beside a teammate who stays in reach for a second. */
export const FROZEN = 9;
export const THAW = ticks(1);
export const THAW_REACH = 2.6;
/**
 * The same for defenders in Attack & Defend. Small teams need time to run back. On crowded points, staggered returns can
 * otherwise reset every capture.
 */
export const defenseRespawn = (defenders: number) => clamp(Math.round(1.5 * defenders - 1), 3, 15);
/** Lives each defender has a round in Attack & Defend. Attackers have no limit. */
export const DEFENDER_LIVES = 3;
export const COUNTDOWN = 3;
export const SHIELD = 2;
export const OVER = 6;
/** Without teams they come in out in the open, so the shield lasts longer. */
export const SOLO_SHIELD = 5;
/** Seconds into Elimination that a gun may still be changed, unless they fire first. */
export const OPENING_CHOICE = 5;
/** Ticks that a body stays in play without its player, over a whole life. */
export const GRACE = ticks(5);
/**
 * The same where everyone has one life, as being away too long is then out for good: as long as the room keeps their
 * seat.
 */
export const ONE_LIFE_GRACE = ticks(15);
/**
 * How much of that comes back for each tick they are here: all of it in a minute. Well under 1, so that coming and
 * going still uses it up.
 */
export const GRACE_BACK = 0.25;

/** Seconds that browsers draw others behind the server's clock, and the least that paint is tested behind it. */
export const BEHIND = 0.1;
/**
 * Seconds that others carry on as they were going once the views run out, rather than stop dead. Drawing them further
 * behind instead would let fewer views run out, but would put what is seen past the server's rewind (MOST_REWIND), so
 * that good aim misses.
 */
export const GUESS_AHEAD = 0.1;

// The rifle and its balls.
export const HOPPER = 30;
export const FIRE_TICKS = 10;
export const RELOAD_TICKS = ticks(2);
export const BALL_SPEED = 58.5;
export const BALL_GRAVITY = 6;
export const BALL_TICKS = ticks(2);
/**
 * How far to either side a ball may stray, in radians, by whether whoever fires it is still, moving or in the air.
 * Crouching makes no difference. Getting looser is instant, and steadying takes about 0.3 seconds, at STEADY of what is
 * left each tick.
 */
export const LOOSE = { still: 0.0119, move: 0.01764, air: 0.0602 };
export const STEADY = 0.15;
/** Slower than this is standing still, in metres a second. */
export const STILL = 0.5;
/** What zooming in leaves of that, except in the air. */
export const ZOOM_STEADY = 0.8;
/**
 * One of these is chosen for each life. `zoom` is how many times nearer it brings things, and steadies the aim a
 * little. `tight` scales how far its balls stray, `pace` how fast whoever carries it runs, `sway` how much of the extra
 * stray from moving or being in the air it keeps, `shake` how hard firing it jolts the view, in radians, and `rise` how
 * far each shot lifts the aim, in radians. `settle` is how much of that lift the aim falls back by, and `recover` how
 * quickly, a second.
 */
export const GUNS = [
  {
    name: 'Rifle',
    lift: 1,
    hopper: HOPPER,
    fire: FIRE_TICKS,
    reload: RELOAD_TICKS,
    speed: BALL_SPEED * 1.25,
    gravity: BALL_GRAVITY,
    life: BALL_TICKS,
    zoom: 2.2,
    tight: 0.525,
    pace: 1,
    sway: 1,
    shake: 0.006,
    rise: 0.006,
    settle: 0.8,
    recover: 9,
  },
  {
    name: 'Sniper',
    lift: 2.2,
    hopper: 5,
    fire: ticks(1.25),
    reload: ticks(4 / 1.1),
    speed: 200,
    gravity: 2,
    life: ticks(2.5),
    zoom: 5.2,
    tight: 1,
    pace: 1,
    sway: 1,
    shake: 0.02,
    rise: 0.055,
    settle: 0.9,
    recover: 3.5,
  },
  {
    name: 'Pistol',
    lift: 1,
    hopper: 15,
    fire: 9,
    reload: ticks(1),
    speed: 48,
    gravity: 8,
    life: ticks(0.75),
    zoom: 1.2,
    tight: 1,
    pace: 1.4,
    sway: 0.4,
    shake: 0.003,
    rise: 0.033,
    settle: 0.55,
    recover: 11,
  },
  {
    name: 'Machine Gun',
    lift: 1,
    hopper: 85,
    fire: 4,
    reload: ticks(3),
    speed: BALL_SPEED,
    gravity: BALL_GRAVITY,
    life: BALL_TICKS,
    zoom: 1.3,
    tight: 0.85,
    pace: 0.6,
    sway: 1,
    shake: 0.004,
    rise: 0.005,
    settle: 0.5,
    recover: 6,
  },
] as const;
export const RIFLE = 0;
export const SNIPER = 1;
export const PISTOL = 2;
export const MACHINE = 3;
/**
 * The paintbrush, which everyone has whatever is in their hands. A swipe winds up, lands, and then has to be got over
 * before a gun can be fired or anything else used, so that a miss costs something. It takes longer to wind up without a
 * gun, as they run so fast then. Starting one stops a reload.
 */
export const BRUSH_WIND = ticks(0.15);
export const BRUSH_WIND_BARE = ticks(0.25);
export const BRUSH_REST = ticks(0.6);
/** Metres it reaches from the eye, and how far to either side and up and down of where they look, in radians. */
export const BRUSH_REACH = 2;
export const BRUSH_ARC = 0.4;
export const BRUSH_TILT = 0.4;
/** The hits of paint that a swipe is to a sentry. */
export const SENTRY_BRUSH = 10;
/** How far from the way someone looks counts as behind them, in radians. */
export const BEHIND_THEM = (2 * Math.PI) / 3;
export type Gun = typeof RIFLE | typeof SNIPER | typeof PISTOL | typeof MACHINE;
export type GunSpec = { [K in Exclude<keyof (typeof GUNS)[number], 'name'>]: number } & { name: string };
export const specOf = (g: Gun): GunSpec => GUNS[g];
/**
 * The bucket everyone has with them, whatever is in hand: a slosh is a short, wide throw of paint. It is no Gun, but what
 * it throws flies as balls do, so a ball is from a Shooter.
 */
export const BUCKET = 7;
export type Shooter = Gun | typeof BUCKET;
/**
 * In ticks from the press: the paint leaves after `wind`, the gun is back in hand after `busy`, and the bucket is full
 * again after `refill`.
 */
export const SLOSH = { wind: 8, busy: ticks(0.7), refill: ticks(3) };
/** What it throws goes about 4 metres, `n` balls of it within about 27 degrees of where they look. */
export const SLOSH_FAN = { n: 11, wide: 0.5 };
export const SLOSH_BALL = { speed: 13, gravity: 12, life: ticks(0.3), size: 0.16 };
/** How far off robots slosh at someone, and how likely each tick, by how good they are. */
export const SLOSH_NEAR = 3.2;
export const SLOSH_ODDS = [0.01, 0.03, 0.06];

/** How far a gun's balls carry, in metres, before they are gone. */
export const reachOf = (g: Gun) => {
  const { speed, life } = specOf(g);
  return speed * life * TICK;
};

// The hotbar, in order. The guns come first, so a Gun is an item too, and share the first slot.
export const GRENADE = 4;
export const SENTRY = 5;
export const THERMAL = 6;
export type Item = Gun | typeof GRENADE | typeof SENTRY | typeof THERMAL;
export const ITEMS = ['Rifle', 'Sniper', 'Pistol', 'Machine Gun', 'Grenade', 'Sentry', 'Thermal'] as const;
export type HotbarSlot = Item | 'bucket' | 'light';
export const hotbarItems = (gun: Gun, night: boolean): Item[] =>
  night ? [gun, GRENADE, SENTRY, THERMAL] : [gun, GRENADE, SENTRY];
/** The hotbar slot an item is in, which is its number key. */
export const slotOf = (i: Item) => (i < GRENADE ? 1 : i - GRENADE + 2);

/**
 * Match points for a splat, what one by brush from behind adds, an assist, a second on the hill, bringing a flag home and returning your own. They are kept
 * through being splatted, for the whole match.
 */
export const POINTS = { splat: 10, save: 10, behind: 5, assist: 5, held: 1, cap: 60 } as const;
/**
 * Every REWARD_POINTS match points earn a grenade, except that every RANK_POINTS, a whole number of those, earn the
 * next rank and a sentry instead. Ranks never run out.
 */
export const REWARD_POINTS = 30;
export const RANK_POINTS = 120;
/** Grenades everyone has when they come into the match. */
export const START_NADES = 1;
/**
 * How much faster those behind earn: a team behind on score, or without teams anyone with less than half the leader's
 * points.
 */
export const CATCH_UP = 1.5;
/**
 * An assist is paint of someone else's that hit or went within ASSIST_NEAR metres of whoever is splatted, in the ASSIST
 * seconds before.
 */
export const ASSIST = 4;
export const ASSIST_NEAR = 1.5;
/** How many times `points` go into `n`. Points add up from sixtieths and halves, so a hair short counts. */
const times = (points: number, n: number) => Math.floor((points + 1e-6) / n);
/** The rank `points` reach, from 1, and the points that rank `n` starts at. */
export const rankOf = (points: number) => 1 + times(points, RANK_POINTS);
export const rankStart = (n: number) => (n - 1) * RANK_POINTS;
/** What going from `was` points to `now` earns: each reward passed on the way, once. */
export const rewards = (was: number, now: number) => {
  const sentries = times(now, RANK_POINTS) - times(was, RANK_POINTS);
  return { grenades: times(now, REWARD_POINTS) - times(was, REWARD_POINTS) - sentries, sentries };
};
/** The highest rank an admin may put someone at, by which all that shows of a rank shows. */
export const SET_RANKS = 4;

/** Ticks between two uses. */
export const USE_TICKS = ticks(0.6);
export const TOSS = 17;
export const NADE_GRAVITY = 16;
export const FUSE = ticks(1.6);
export const BLAST = 12;
/** How far a sentry sees, how far it turns to either side (so 40 degrees in all), and how fast. */
export const SENTRY_RANGE = 20;
export const SENTRY_ARC = (20 * Math.PI) / 180;
export const SENTRY_TURN = 2.5;
export const SENTRY_FIRE = ticks(0.4);
export const SENTRY_SPREAD = 0.008;
/**
 * Sentries stay until broken or their owner leaves: hits of paint they take, what a grenade's blast does to one, and at
 * how much left they blink.
 */
export const SENTRY_HP = 30;
export const SENTRY_BLAST = 15;
export const SENTRY_WORN = 8;
/** Sentries one player may have down at once. Another put down takes the place of their oldest. */
export const SENTRY_MOST = 2;
/**
 * Metres along the ground between sentries of one side, and from the walls of any base its owner may be kept out of.
 * Without teams that is both.
 */
export const SENTRY_GAP = 15;
export const SENTRY_BASE = 10;

/** How fast the ring's edge closes in, in metres a second: a slow walk. */
export const RING_PACE = 1.5;
/** How long someone may stay outside the ring before they are out. Back inside, it starts again. */
export const RING_OUT = ticks(5);

/**
 * The longest a match goes on past its clock while its outcome is still in play (match.ts `open`), in seconds. Nobody
 * splatted in it comes back.
 */
export const OVERTIME = 60;

/**
 * How near a flag is touched, in metres, and how long a dropped one lies before it goes home. Only time sends it home,
 * so a raid cut short leaves it out for the next.
 */
export const FLAG_REACH = 1.2;
export const FLAG_HOME = ticks(10);
/**
 * In Capture the Flag a gun may be put down, where it lies until its owner picks it up again within GUN_REACH metres,
 * gets a new one in their own base, or is out. Without one they run BARE_PACE times as fast, whatever the gun, but only
 * LADEN_PACE while they carry the other side's flag, so that whoever lost it can catch them.
 */
export const BARE_PACE = 2;
export const LADEN_PACE = 1;
export const GUN_REACH = 1.5;

// At night. Everyone has a flashlight and thermal binoculars, the rifle lights up when they look down it, and the
// sniper's scope sees in the dark.
export const isNight = (s: { time: number }) => s.time === 1;
/** How many brightnesses a light has, dim and broad to bright and narrow, and which it starts at. */
export const LEVELS = 5;
export const LEVEL = 2;
/** How many times nearer the binoculars bring things. Their view is narrow, and the sniper's narrower still. */
export const THERMAL_ZOOM = 2.4;

/** How many of the latest splats the feed shows. */
export const FEED_KEPT = 5;
export const GAME = defineGame<Settings, View, Own, Input>(INFO);
