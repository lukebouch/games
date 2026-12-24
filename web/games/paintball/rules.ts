import { defineGame } from '../../kit/game.ts';
import type { Own, View } from './protocol.ts';
import type { Input } from './wire.ts';
import { TICK, defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';

/** In the order of MAPS in maps/index.ts. */
export const MAP_NAMES = ['Old Town', 'Fort Paintball', 'Mill Creek', 'Castle Creek', 'Lakeside Camp', 'Alpine Pass', 'Harbour Town', 'Pirate Cove', 'Adventure Island', 'Lantern Express', 'Gold Rush Gulch'];
/** Which of them are for large teams. */
export const LARGE = [3, 4, 5, 6, 8, 9];
/** How many may play. Without teams there are only so many colours; with teams a map seats MOST_TEAMS, or MOST_LARGE if it is large. */
export const MOST = 8, MOST_TEAMS = 16, MOST_LARGE = 24;
/** How many each map seats with teams, in the order of MAP_NAMES. */
export const SEATS = MAP_NAMES.map((_, i) => LARGE.includes(i) ? MOST_LARGE : MOST_TEAMS);
/** The modes, as played: see modeOf. Those chosen in the settings are the ones SETTINGS lists. */
export const TEAM_BATTLE = 0, FREE_FOR_ALL = 1, CAPTURE_HILL = 2, KING_HILL = 3, CAPTURE_FLAG = 4, ELIMINATION = 5, LAST_STANDING = 6, EXPLORE = 7, ATTACK_DEFEND = 8;
/** The modes chosen that can be played without teams too. */
const EITHER = [TEAM_BATTLE, CAPTURE_HILL, ELIMINATION];
/** The mode comes first, and says which of the others apply (`when`). */
export const SETTINGS = {
  /** Explore uses individual colours. Other modes except Capture the Flag and Attack & Defend have a solo variant. */
  mode: { label: 'Mode', value: 0, options: [[TEAM_BATTLE, 'Splat Battle'], [CAPTURE_HILL, 'King of the Hill'], [CAPTURE_FLAG, 'Capture the Flag'], [ELIMINATION, 'Elimination'], [ATTACK_DEFEND, 'Attack & Defend'], [EXPLORE, 'Explore', MOST]] },
  teams: { label: 'Teams', value: 1, options: [[1, 'On'], [0, 'Off', MOST]], when: { mode: EITHER } },
  /** With teams, people all on one side, against robots. */
  together: { label: 'People', value: 0, options: [[0, 'Split between teams'], [1, 'All on one team']], when: { mode: [...EITHER, CAPTURE_FLAG, ATTACK_DEFEND], teams: [1] } },
  map: { label: 'Map', value: -1, options: [[-1, 'Surprise me'], ...MAP_NAMES.map((n, i): [number, string, number?] => SEATS[i] < MOST_LARGE ? [i, n, SEATS[i]] : [i, n])] },
  time: { label: 'Time of day', value: 0, options: [[0, 'Day'], [1, 'Night']] },
  /** Rounds have their own clock, and Explore has none. */
  minutes: { label: 'Match length', value: 5, options: [[3, '3 min'], [5, '5 min'], [8, '8 min'], [12, '12 min']], when: { mode: [...EITHER, CAPTURE_FLAG] } },
  /** How full robots make the map, as each map says in its level's `robots`. Not `robots`, so that numbers kept from before it was this are forgotten. */
  fill: { label: 'Robots', value: 2, options: [[0, 'None'], [1, 'Few'], [2, 'Normal'], [3, 'Lots']] },
  skill: { label: 'Robots are', value: 1, options: [[0, 'Easy'], [1, 'Normal'], [2, 'Hard']], when: { mode: [...EITHER, CAPTURE_FLAG, ATTACK_DEFEND], fill: [1, 2, 3] } },
  /** Whether everyone, robots too, has the elytra. */
  elytra: { label: 'Elytra', value: 0, options: [[0, 'Off'], [1, 'On']] },
} satisfies Record<string, Setting>;
export type Settings = Record<keyof typeof SETTINGS, number>;
export const defaults = () => defaultsOf(SETTINGS) as Settings;
export const INFO: GameInfo = {
  id: 'paintball', name: 'Paintball', players: [1, MOST_LARGE], settings: SETTINGS,
  tagline: 'Blocky paintball on a sunny day.',
  about: 'First-person paintball over eleven blocky maps full of tunnels, rooftops and ladders, six of them big enough for 24 players. Splat the other side, hold the hill, capture their flag, take turns storming and defending a stronghold, or be the last one in as the ring closes. Play in teams or solo, or choose Explore to roam with friends and robots where paint never splats anyone and there’s no time limit.',
};

export const ROUND_SECONDS = 180, ROUND_BREAK = 4, CAPTURE_SECONDS = 7, ROUNDS_TO_WIN = 3;
/** Attack & Defend plays rounds of its own length. */
export const playSeconds = (s: Settings) => s.mode === ATTACK_DEFEND ? ROUND_SECONDS : s.minutes * 60;
/** What each mode is called in play, in the order above. */
export const MODE_NAMES = ['Team Battle', 'Free-for-All', 'Capture the Hill', 'King of the Hill', 'Capture the Flag', 'Elimination', 'Last One Standing', 'Explore', 'Attack & Defend'];
/** The mode played, from the mode chosen and whether there are teams. Capture the Flag and Attack & Defend always have them. */
export const modeOf = (s: { mode: number; teams?: number }) => s.teams === 0 && (s.mode === TEAM_BATTLE || s.mode === CAPTURE_HILL || s.mode === ELIMINATION) ? s.mode + 1 : s.mode;
/** Settings with `mode` the one played. */
export const played = (s: Settings): Settings => ({ ...s, mode: modeOf(s) });
export const isTeams = (mode: number) => mode === TEAM_BATTLE || mode === CAPTURE_HILL || mode === CAPTURE_FLAG || mode === ELIMINATION || mode === ATTACK_DEFEND;
/** One life each, inside a ring that closes to nothing as the match runs out (ring.ts). Bases are ordinary ground, and the last side in wins. */
export const isElimination = (mode: number) => mode === ELIMINATION || mode === LAST_STANDING;
export const isHill = (mode: number) => mode === CAPTURE_HILL || mode === KING_HILL;
export const isFlag = (mode: number) => mode === CAPTURE_FLAG;

/** How many may play on a map that seats `seats` with teams (see SEATS), in a mode. */
export const mostFor = (seats: number, mode: number) => (isTeams(mode) ? seats : MOST);
/** The `fill` options after None, as a level names them. */
export const FILLS = ['few', 'normal', 'lots'] as const;
/** How many players, robots included, a map wants for each `fill`. */
export type Crowds = Record<(typeof FILLS)[number], number>;
/** For a level that doesn't say. */
export const CROWDS: Crowds = { few: 2, normal: 6, lots: MOST };
/** How many robots play when a match starts with this many people, on a map that wants these crowds, where `most` may play in all. */
export const robotsFor = (s: Settings, people: number, crowds: Crowds, most: number) => {
  if (!s.fill) return 0;
  const want = Math.max(0, Math.min(most, crowds[FILLS[s.fill - 1]]) - people);
  // People all on one side want as many robots on the other, as far as there is room.
  return together(s) ? Math.max(want, Math.min(people, most - people)) : want;
};
/** Whether people all play on one side. */
export const together = (s: Settings) => isTeams(s.mode) && s.together === 1;
/** Whether a match that starts with this many people has too many for one side: over half of the `most` it seats, which leaves too little room for robots to play against. With no robots there is nobody to make room for. */
export const crowded = (s: Settings, people: number, most: number) => together(s) && s.fill > 0 && people * 2 > most;
/** Robots have ids from -1 down. */
export const ROBOTS = ['Chalk', 'Pudding', 'Biscuit', 'Sprinkler', 'Deck Chair', 'Lemonade', 'Picnic', 'Wheelbarrow', 'Marmalade', 'Hammock', 'Crumpet', 'Kettle', 'Thimble', 'Gravel', 'Parsnip', 'Doormat', 'Trellis', 'Custard', 'Bobbin', 'Wicket', 'Turnip', 'Lantern', 'Pickle', 'Teapot'];

/** Team 0 is red and team 1 blue, as are spawn sides. Solo players are team -1. */
export const RED = 0, BLUE = 1, SOLO = -1;
export const TEAM_COLORS = ['#f0503c', '#2f7de0'];
export const TEAM_NAMES = ['Red', 'Blue'];
/** What a fighter wears, by their match rank: each rank from 1 a new one, and the last from there on. */
export const OUTFIT_NAMES = ['Rookie', 'Pro', 'Trooper'];
export const outfitOf = (rank: number) => Math.min(Math.max(rank, 1), OUTFIT_NAMES.length) - 1;

/** Player ticks are TICK (1/60 s). Countdowns kept in ticks end at 0. */
export const ticks = (seconds: number) => Math.round(seconds / TICK);
/** Seconds out after a splat. Paint goes through the splatter's own team. */
export const RESPAWN = 5;
/** The same for defenders in Attack & Defend, who come back right at the point, so that splatting them opens it for a while. */
export const DEFENSE_RESPAWN = 15;
export const COUNTDOWN = 3, SHIELD = 2, OVER = 6;
/** Without teams they come in out in the open, so the shield lasts longer. */
export const SOLO_SHIELD = 5;
/** Seconds into Elimination that a gun may still be changed, unless they fire first. */
export const OPENING_CHOICE = 5;
/** Ticks that a body stays in play without its player, over a whole life. */
export const GRACE = ticks(5);
/** The same where everyone has one life, as being away too long is then out for good: as long as the room keeps their seat. */
export const ONE_LIFE_GRACE = ticks(15);
/** How much of that comes back for each tick they are here: all of it in a minute. Well under 1, so that coming and going still uses it up. */
export const GRACE_BACK = 0.25;

/** Seconds that browsers draw others behind the server's clock, and the least that paint is tested behind it. */
export const BEHIND = 0.1;
/**
 * Seconds that others carry on as they were going once the views run out, rather than stop dead. Drawing them further
 * behind instead would let fewer views run out, but would put what is seen past the server's rewind (MOST_REWIND), so
 * that good aim misses.
 */
export const GUESS_AHEAD = 0.1;

// The player, in metres and seconds. `y` is always the feet.
export const HALF = 0.3, TALL = 1.8, LOW = 1.2, EYE = 1.65, EYE_LOW = 1.05;
/** TUCK is crouching off the ground, which a jump up into a crawl space needs. */
export const RUN = 6, CROUCH = 2, TUCK = 3, WADE = 0.7, CLIMB = 3.5;
/** How fast an elevator carries you, in metres a second. */
export const LIFT = 4;
export const STEP_UP = 0.55, JUMP_UP = 1.15, JUMP = 7, GRAVITY = 20, FALL = 30;
/**
 * The elytra, which everyone has when the match's `elytra` setting is on, flies from a double tap of jump, the second within DOUBLE_TAP ticks and in the air, until they land.
 * Its wing pushes back GLIDE_GRIP of their speed across it for each metre a second they go, keeping GLIDE_KEEP of what
 * that takes as speed ahead, or when going backward pushes back GLIDE_STALL of it, while the air takes GLIDE_DRAG
 * likewise, and they go no faster than GLIDE_TOP metres a second. Each shot in flight kicks them SHOT_KICK metres a
 * second opposite to where they fire, scaled by the gun's `lift`, though rising no faster than MAX_RISE. Shots do not
 * kick them until they are flying.
 */
export const DOUBLE_TAP = ticks(0.5);
export const GLIDE_GRIP = 0.5, GLIDE_KEEP = 0.9, GLIDE_DRAG = 0.006, GLIDE_STALL = 0.1, GLIDE_TOP = 30, SHOT_KICK = 4, MAX_RISE = 5 * Math.SQRT2;
export const GROUND_ACCEL = 60, AIR_ACCEL = 14;
/** How close a player's middle may come to the edge of the world. */
export const EDGE = 0.5;
/** How high the sky goes over a map's ground, as far as the ring's wall reaches. */
export const CEILING = 48;

// The rifle and its balls.
export const HOPPER = 30, FIRE_TICKS = 10, RELOAD_TICKS = ticks(2);
export const BALL_SPEED = 58.5, BALL_GRAVITY = 6, BALL_TICKS = ticks(2), BALL_R = 0.07;
/** How far to either side a ball may stray, in radians, by whether whoever fires it is still, moving or in the air. Crouching makes no difference. Getting looser is instant, and steadying takes about 0.3 seconds, at STEADY of what is left each tick. */
export const LOOSE = { still: 0.0119, move: 0.01764, air: 0.0602 }, STEADY = 0.15;
/** Slower than this is standing still, in metres a second. */
export const STILL = 0.5;
/** What zooming in leaves of that, except in the air. */
export const ZOOM_STEADY = 0.8;
/** And with calm hands (physics.ts Body), which only Splashdown gives anyone. */
export const CALM = 0.55;
/**
 * The RPG is fired from the map: its rocket is lobbed high to come down on a spot chosen there, at most ROCKET_REACH metres off on the level,
 * which is as far as its speed carries it at 45 degrees. It never leaves lower than ROCKET_PITCH, so it can't be fired straight at anyone.
 */
export const ROCKET_SPEED = 28, ROCKET_REACH = 60, ROCKET_PITCH = 0.6;
/** One of these is chosen for each life. `zoom` is how many times nearer it brings things, and steadies the aim a little. `tight` scales how far its balls stray, `pace` how fast whoever carries it runs, `sway` how much of the extra stray from moving or being in the air it keeps, `shake` how hard firing it jolts the view, in radians, and `rise` how far each shot lifts the aim, in radians. `settle` is how much of that lift the aim falls back by, and `recover` how quickly, a second. */
export const GUNS = [
  { name: 'Rifle', lift: 1, hopper: HOPPER, fire: FIRE_TICKS, reload: RELOAD_TICKS, speed: BALL_SPEED * 1.25, gravity: BALL_GRAVITY, life: BALL_TICKS, zoom: 2.2, tight: 0.525, pace: 1, sway: 1, shake: 0.006, rise: 0.006, settle: 0.8, recover: 9 },
  { name: 'Sniper', lift: 2.2, hopper: 5, fire: ticks(1.25), reload: ticks(4), speed: 165, gravity: 2, life: ticks(2.5), zoom: 5.2, tight: 1, pace: 1, sway: 1, shake: 0.02, rise: 0.055, settle: 0.9, recover: 3.5 },
  { name: 'Pistol', lift: 1, hopper: 15, fire: 9, reload: ticks(0.8), speed: 48, gravity: 8, life: ticks(0.75), zoom: 1.2, tight: 1, pace: 1.68, sway: 0.15, shake: 0.003, rise: 0.028, settle: 0.55, recover: 11 },
  { name: 'Machine Gun', lift: 1, hopper: 85, fire: 4, reload: ticks(3), speed: BALL_SPEED, gravity: BALL_GRAVITY, life: BALL_TICKS, zoom: 1.3, tight: 0.85, pace: 0.6, sway: 1, shake: 0.004, rise: 0.005, settle: 0.5, recover: 6 },
  { name: 'RPG', lift: 3, hopper: 1, fire: ticks(0.9), reload: ticks(3.2), speed: ROCKET_SPEED, gravity: ROCKET_SPEED ** 2 / ROCKET_REACH, life: ticks(6), zoom: 1, tight: 0.3, pace: 0.8, sway: 1, shake: 0.03, rise: 0, settle: 0, recover: 4 },
] as const;
export const RIFLE = 0, SNIPER = 1, PISTOL = 2, MACHINE = 3, RPG = 4;
type Stock = typeof RIFLE | typeof SNIPER | typeof PISTOL | typeof MACHINE | typeof RPG;
/** Guns that another game on this engine brings, which nobody in Paintball can have. They are numbered from BROUGHT, past everything else in the hotbar. */
export const BROUGHT = 8;
export type Brought = 8 | 9 | 10 | 11 | 12 | 13 | 14;
export type Gun = Stock | Brought;
export const isBrought = (g: Gun | undefined): g is Brought => g !== undefined && g >= BROUGHT;
/** What a gun is like. All but the numbers of GUNS are only for guns that are brought. */
export type GunSpec = { [K in Exclude<keyof (typeof GUNS)[number], 'name'>]: number } & {
  name: string;
  /** Several balls at once, at most `wide` off where it points, as a share of how far they have gone. */ fan?: { n: number; wide: number };
  /** How many times its balls bounce, and how much of their speed they keep each time. */ hops?: { n: number; keep: number };
  /** Its balls lose this share of their speed each tick until they only go as `to` says, in metres a second: carried off by the wind. */ drift?: { by: number; to: readonly [x: number, y: number, z: number] };
  /** How big its balls are, as the distance from their middle at which they touch someone. */ size?: number;
  /** They go off where they stop, painting everyone within `reach` metres that they can see, and fling paint `marks` ways. */ blast?: { reach: number; marks: number };
  /** Nobody hears it but whoever is right beside it, and firing gives nobody away. */ quiet?: true;
  /** How far off it is best fired from, in metres, for robots. */ best: number;
  /** What it leaves where a ball lands, in place of a splash: square flecks, each so far across the surface and up it, and so big. */ leaves?(seed: number): readonly (readonly [u: number, v: number, size: number])[];
};
const SPECS: (GunSpec | undefined)[] = GUNS.map(g => ({ ...g, best: 0 }));
/** Tells the engine what a gun it is brought is like. */
export const bring = (g: Brought, spec: GunSpec) => { SPECS[g] = spec; };
export const specOf = (g: Gun) => SPECS[g]!;
/** How far a gun's balls carry, in metres, before they are gone. */
export const reachOf = (g: Gun) => { if (g === RPG) return ROCKET_REACH; const { speed, life, best, drift, gravity } = specOf(g), far = speed * life * TICK; return drift ? best * 1.6 : g >= BROUGHT ? Math.min(far, speed * speed / gravity) : far; };

// The hotbar, in order. The guns come first, so a Gun is an item too, and share the first slot.
export const GRENADE = 5, SENTRY = 6, THERMAL = 7;
/** What another game brings to throw or set down, each kind a number of its own from here to 31. */
export const THING = 16;
export type Bring = typeof THING | 17 | 18 | 19 | 20 | 21 | 22 | 23;
export type Item = Gun | typeof GRENADE | typeof SENTRY | typeof THERMAL | Bring;
export const isBring = (i: Item): i is Bring => i >= THING;
export const ITEMS = ['Rifle', 'Sniper', 'Pistol', 'Machine Gun', 'RPG', 'Grenade', 'Sentry', 'Thermal'] as const;
/** The hotbar slot an item is in, which is its number key. */
export const slotOf = (i: Item) => (i < GRENADE ? 1 : i - GRENADE + 2);

/** Match points for a splat, an assist, a second on the hill, bringing a flag home and returning your own. They are kept through being splatted, for the whole match. */
export const POINTS = { splat: 10, assist: 5, held: 1, cap: 60 } as const;
/** Every REWARD_POINTS match points earn a grenade, except that every RANK_POINTS, a whole number of those, earn the next rank and a sentry instead. Ranks never run out. */
export const REWARD_POINTS = 30, RANK_POINTS = 120;
/** Grenades everyone has when they come into the match. */
export const START_NADES = 1;
/** How much faster those behind earn: a team behind on score, or without teams anyone with less than half the leader's points. */
export const CATCH_UP = 1.5;
/** An assist is paint of someone else's that hit or went within ASSIST_NEAR metres of whoever is splatted, in the ASSIST seconds before. */
export const ASSIST = 4, ASSIST_NEAR = 1.5;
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
export const TOSS = 17, NADE_GRAVITY = 16, FUSE = ticks(1.6), BLAST = 12;
/** The RPG's rocket bursts where it lands, on whoever it meets, or at the end of its flight, painting everyone within ROCKET_BLAST metres that it can see, as a grenade does, and further. Like a grenade it does whoever fired it no harm. ROCKET_MARKS is how many ways it flings paint, where a grenade flings it 14. */
export const ROCKET_BLAST = 14, ROCKET_MARKS = 150;
/** How far a sentry sees, how far it turns to either side (so 40 degrees in all), and how fast. */
export const SENTRY_RANGE = 20, SENTRY_ARC = 20 * Math.PI / 180, SENTRY_TURN = 2.5, SENTRY_FIRE = ticks(0.4), SENTRY_SPREAD = 0.008;
/** Sentries stay until broken or their owner leaves: hits of paint they take, what a grenade's blast does to one, and at how much left they blink. */
export const SENTRY_HP = 30, SENTRY_BLAST = 15, SENTRY_WORN = 8;
/** Sentries one player may have down at once. Another put down takes the place of their oldest. */
export const SENTRY_MOST = 2;
/** Metres along the ground between sentries of one side, and from the walls of any base its owner may be kept out of. Without teams that is both. */
export const SENTRY_GAP = 15, SENTRY_BASE = 10;

/** How fast the ring's edge closes in, in metres a second: a slow walk. */
export const RING_PACE = 1.5;
/** How long someone may stay outside the ring before they are out. Back inside, it starts again. */
export const RING_OUT = ticks(5);

/** The longest a match goes on past its clock while its outcome is still in play (match.ts `open`), in seconds. Nobody splatted in it comes back. */
export const OVERTIME = 60;

/** How near a flag is touched, in metres, and how long a dropped one lies before it goes home. Only time sends it home, so a raid cut short leaves it out for the next. */
export const FLAG_REACH = 1.2, FLAG_HOME = ticks(10);
/** In Capture the Flag a gun may be put down, where it lies until its owner picks it up again within GUN_REACH metres, gets a new one in their own base, or is out. Without one they run BARE_PACE times as fast, whatever the gun. */
export const BARE_PACE = 2, GUN_REACH = 1.5;

// At night. Everyone has a flashlight and thermal binoculars, the rifle lights up when they look down it, and the sniper's scope sees in the dark.
export const isNight = (s: { time: number }) => s.time === 1;
/** Half of how wide a flashlight shines, in radians, and how far, at the middle brightness. */
export const BEAM = 0.8, BEAM_FAR = 32;
/** How many brightnesses a light has, dim and broad to bright and narrow, and which it starts at. */
export const LEVELS = 5, LEVEL = 2;
/** How near to a lamp someone has to be to show, and how near to you with no light at all. */
export const LAMP_NEAR = 4.5, DARK_NEAR = 6;
/** How many times nearer the binoculars bring things. Their view is narrow, and the sniper's narrower still. */
export const THERMAL_ZOOM = 2.4;

/** How many old paint marks the server remembers for newcomers, and about how many a browser keeps on the walls. */
export const PAINT_KEPT = 5000, FEED_KEPT = 5;
export const GAME = defineGame<Settings, View, Own, Input>(INFO);
