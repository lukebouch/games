import { defineGame } from '../../kit/game.ts';
import type { Own, View } from './protocol.ts';
import type { Input } from './wire.ts';
import { TICK, defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';
import { PROXIMITY, TEAM_RADIO } from '../../kit/proximity.ts';

/** In the order of MAPS in maps/index.ts. */
export const MAP_NAMES = ['Old Town', 'Red Rock Quarry', 'Fort Paintball', 'Mill Creek', 'Castle Creek', 'Midtown', 'Park Edge', 'Lakeside Camp', 'Alpine Pass', 'Harbour Town'];
/** Which of them are for large teams. */
export const LARGE = [4, 7, 8, 9];
/** How many may play. Only a large map has room for more, and without teams there are only so many colours. */
export const MOST = 8, MOST_LARGE = 24;
export const SETTINGS = {
  mode: { label: 'Mode', value: 0, options: [[0, 'Team Battle'], [1, 'Free-for-All', MOST], [2, 'Capture the Hill'], [3, 'King of the Hill', MOST], [4, 'Capture the Flag'], [5, 'Elimination'], [6, 'Last One Standing', MOST]] },
  map: { label: 'Map', value: -1, options: [[-1, 'Surprise me'], ...MAP_NAMES.map((n, i): [number, string, number?] => LARGE.includes(i) ? [i, n] : [i, n, MOST])] },
  time: { label: 'Time of day', value: 0, options: [[0, 'Day'], [1, 'Night']] },
  minutes: { label: 'Match length', value: 5, options: [[3, '3 min'], [5, '5 min'], [8, '8 min'], [12, '12 min']] },
  goal: { label: 'Score to win', value: 0, options: [[0, 'No limit'], [10, '10'], [25, '25'], [50, '50']] },
  respawn: { label: 'Respawn', value: 5, options: [[3, '3 sec'], [5, '5 sec']] },
  /** How full robots make the map, as each map says in its level's `robots`. Not `robots`, so that numbers kept from before it was this are forgotten. */
  fill: { label: 'Robots', value: 2, options: [[0, 'None'], [1, 'Few'], [2, 'Normal'], [3, 'Lots']] },
  skill: { label: 'Robots are', value: 1, options: [[0, 'Easy'], [1, 'Normal'], [2, 'Hard']] },
  copter: { label: 'Helicopter, on teams', value: 1, options: [[1, 'On'], [0, 'Off']] },
  friendly: { label: 'Friendly fire', value: 0, options: [[0, 'Off'], [1, 'On']] },
  ...PROXIMITY,
  radio: { ...TEAM_RADIO.radio, label: 'Team radio, on teams' },
} satisfies Record<string, Setting>;
export type Settings = Record<keyof typeof SETTINGS, number>;
export const defaults = () => defaultsOf(SETTINGS) as Settings;
export const INFO: GameInfo = {
  id: 'paintball', name: 'Paintball', players: [1, MOST_LARGE], settings: SETTINGS,
  tagline: 'Blocky paintball on a sunny day.',
  about: 'First-person paintball over ten blocky maps full of tunnels, rooftops and ladders, four of them huge for two big teams: a castle among hills and valleys, two summer camps across a lake, a fort on a mountain pass, and two old towns across a harbour. Splat the other side, hold the hill, capture their flag, or be the last one in as the ring closes. Teams or everyone for themselves, and alone you can practice against robots or just look around.',
};

export const TEAM_BATTLE = 0, FREE_FOR_ALL = 1, CAPTURE_HILL = 2, KING_HILL = 3, CAPTURE_FLAG = 4, ELIMINATION = 5, LAST_STANDING = 6;
export const isTeams = (mode: number) => mode === TEAM_BATTLE || mode === CAPTURE_HILL || mode === CAPTURE_FLAG || mode === ELIMINATION;
/** One life each, inside a ring that closes to nothing as the match runs out (ring.ts). Bases are ordinary ground, and the last side in wins. */
export const isElimination = (mode: number) => mode === ELIMINATION || mode === LAST_STANDING;
export const isHill = (mode: number) => mode === CAPTURE_HILL || mode === KING_HILL;
export const hasCopter = (s: Settings) => isTeams(s.mode) && !!s.copter;
export const isFlag = (mode: number) => mode === CAPTURE_FLAG;
/** Points that end the match, or 0 for no limit. On the hill modes a point is a second held, and with flags it is a capture. */
export const goalOf = (s: Settings) => isElimination(s.mode) ? 0 : isFlag(s.mode) ? s.goal / 5 : s.goal * (isHill(s.mode) ? 4 : 1);

/** How many may play on a map, large or not. */
export const mostFor = (large: boolean, mode: number) => (large && isTeams(mode) ? MOST_LARGE : MOST);
/** The `fill` options after None, as a level names them. */
export const FILLS = ['few', 'normal', 'lots'] as const;
/** How many players, robots included, a map wants for each `fill`. */
export type Crowds = Record<(typeof FILLS)[number], number>;
/** For a level that doesn't say. */
export const CROWDS: Crowds = { few: 2, normal: 6, lots: MOST };
/** How many robots play when a match starts with this many people, on a map that wants these crowds. */
export const robotsFor = (s: Settings, people: number, crowds: Crowds, large: boolean) =>
  s.fill > 0 ? Math.max(0, Math.min(mostFor(large, s.mode), crowds[FILLS[s.fill - 1]]) - people) : 0;
/** Robots have ids from -1 down. */
export const ROBOTS = ['Chalk', 'Pudding', 'Biscuit', 'Sprinkler', 'Deck Chair', 'Lemonade', 'Picnic', 'Wheelbarrow', 'Marmalade', 'Hammock', 'Crumpet', 'Kettle', 'Thimble', 'Gravel', 'Parsnip', 'Doormat', 'Trellis', 'Custard', 'Bobbin', 'Wicket', 'Turnip', 'Lantern', 'Pickle', 'Teapot'];

/** Team 0 is red and team 1 blue, as are spawn sides. Solo players are team -1. */
export const RED = 0, BLUE = 1, SOLO = -1;
export const TEAM_COLORS = ['#f0503c', '#2f7de0'];
export const TEAM_NAMES = ['Red', 'Blue'];
/** What a fighter can wear, chosen by each person. Robots wear one each by their id. */
export const OUTFIT_NAMES = ['Pro', 'Trooper', 'Rookie'];
export const robotOutfit = (id: number) => -id % OUTFIT_NAMES.length;

/** Player ticks are TICK (1/60 s). Countdowns kept in ticks end at 0. */
export const ticks = (seconds: number) => Math.round(seconds / TICK);
export const COUNTDOWN = 3, SHIELD = 2, OVER = 6;
/** Without teams they come in out in the open, so the shield lasts longer. */
export const SOLO_SHIELD = 5;
/** Ticks that a body stays in play without its player, over a whole life. */
export const GRACE = ticks(5);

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
export const STEP_UP = 0.55, JUMP_UP = 1.15, JUMP = 7, GRAVITY = 20, FALL = 30;
export const GROUND_ACCEL = 60, AIR_ACCEL = 14;
/** Sprinting is SPRINT times as fast, once the gun is put away, which takes STOW ticks. Getting it out again takes DRAW, and it fires only once it is out. A Pistol is never put away, so it sprints and fires at once. */
export const SPRINT = 1.35, STOW = ticks(0.3), DRAW = ticks(0.4);
/** Body.stow when the gun is all the way away. */
export const STOWED = STOW * DRAW;
/** How close a player's middle may come to the edge of the world. */
export const EDGE = 0.5;

// The rifle and its balls.
export const HOPPER = 30, FIRE_TICKS = 10, RELOAD_TICKS = ticks(2);
export const BALL_SPEED = 58.5, BALL_GRAVITY = 6, BALL_TICKS = ticks(2), BALL_R = 0.07;
/** How far to either side a ball may stray, in radians, by what whoever fires it is doing. Getting looser is instant, and steadying takes about 0.3 seconds, at STEADY of what is left each tick. */
export const LOOSE = { low: 0.006, stand: 0.014, creep: 0.01995, run: 0.0252, air: 0.0602, fly: 0.03, hover: 0.022, scope: 0.008 }, STEADY = 0.15;
/** Slower than this is standing still, in metres a second. */
export const STILL = 0.5;
/** What zooming in leaves of that, except in the air. */
export const ZOOM_STEADY = 0.8;
/** A barrel heats by its gun's `heat` a ball, up to HOT. Past WARM, each adds HEAT_LOOSE. It starts to cool COOL_AFTER ticks after a ball, and is cold again in a second at most. */
export const WARM = 4, HOT = 16, HEAT_LOOSE = 0.0025, COOL_AFTER = ticks(0.2), COOL = HOT / 60;
/** Hot enough to steam. */
export const STEAM = 8;
/** One of these is chosen for each life. `zoom` is how many times nearer it brings things, and steadies the aim a little. `tight` scales how far its balls stray, `pace` how fast whoever carries it runs, `sway` how much of the extra stray from moving or being in the air it keeps, `shake` how hard firing it jolts the view, in radians, and `heat` how much a ball heats its barrel. */
export const GUNS = [
  { name: 'Rifle', hopper: HOPPER, fire: FIRE_TICKS, reload: RELOAD_TICKS, speed: BALL_SPEED, gravity: BALL_GRAVITY, life: BALL_TICKS, zoom: 1.4, tight: 0.7, pace: 1, sway: 1, shake: 0.006, heat: 1 },
  { name: 'Sniper', hopper: 5, fire: ticks(1.25), reload: ticks(4), speed: 165, gravity: 2, life: ticks(2.5), zoom: 4, tight: 1, pace: 1, sway: 1, shake: 0.02, heat: 0 },
  { name: 'Pistol', hopper: 10, fire: 9, reload: ticks(1.2), speed: 48, gravity: 8, life: ticks(0.75), zoom: 1.2, tight: 1, pace: 1.15, sway: 0.15, shake: 0.003, heat: 0 },
  { name: 'Machine Gun', hopper: 60, fire: 4, reload: ticks(3), speed: BALL_SPEED, gravity: BALL_GRAVITY, life: BALL_TICKS, zoom: 1.3, tight: 0.85, pace: 0.6, sway: 1, shake: 0.004, heat: 0.3 },
] as const;
export const RIFLE = 0, SNIPER = 1, PISTOL = 2, MACHINE = 3;
export type Gun = typeof RIFLE | typeof SNIPER | typeof PISTOL | typeof MACHINE;
/** How far a gun's balls carry, in metres, before they are gone. */
export const reachOf = (g: Gun) => GUNS[g].speed * GUNS[g].life * TICK;

// The hotbar, in order. The guns come first, so a Gun is an item too, and share the first slot.
export const GRENADE = 4, SENTRY = 5, THERMAL = 6;
export type Item = Gun | typeof GRENADE | typeof SENTRY | typeof THERMAL;
export const ITEMS = ['Rifle', 'Sniper', 'Pistol', 'Machine Gun', 'Grenade', 'Sentry', 'Thermal'] as const;
/** The hotbar slot an item is in, which is its number key. */
export const slotOf = (i: Item) => i < GRENADE ? 1 : i - GRENADE + 2;
/** Splats in a row, without being splatted, that earn one of each. Every time, so twice as many earn two. */
export const GRENADE_STREAK = 3, SENTRY_STREAK = 10;
/** Ticks between two uses. */
export const USE_TICKS = ticks(0.6);
export const TOSS = 17, NADE_GRAVITY = 16, FUSE = ticks(1.6), BLAST = 8;
/** How far a sentry sees, how far it turns to either side (so 40 degrees in all), and how fast. */
export const SENTRY_RANGE = 20, SENTRY_ARC = 20 * Math.PI / 180, SENTRY_TURN = 2.5, SENTRY_FIRE = ticks(0.4), SENTRY_SPREAD = 0.008;
/** How long a sentry lasts, unless its owner leaves, and how long before its end it blinks. */
export const SENTRY_LIFE = ticks(90), SENTRY_ENDS = ticks(10);
/** Metres along the ground between sentries of one side, and from the walls of any base its owner may be kept out of. Without teams that is both. */
export const SENTRY_GAP = 15, SENTRY_BASE = 10;

/** How fast the ring's edge closes in, in metres a second: a slow walk. */
export const RING_PACE = 1.5;
/** How long someone may stay outside the ring before they are out. Back inside, it starts again. */
export const RING_OUT = ticks(5);

/**
 * Forward respawns, on teams on a large map. The center is the ground within CENTER metres of the hill's middle, and no more than CENTER_TALL above or
 * below it. A side with someone in it, and nobody of the other side, for CENTER_TAKE ticks takes it, and keeps it until the other side does the same.
 * While it holds it and no enemy is in it, its people come in at the map's forward spawns (`forward-spawn`), where they may change guns for
 * FORWARD_PICK ticks or until they are FORWARD_STRAY metres from where they came in. In Capture the Hill, where the side that holds the hill is the
 * one scoring, whoever goes out while their side can come in forward waits FORWARD_WAIT ticks longer, and only they come in forward.
 */
export const CENTER = 15, CENTER_TALL = 6, CENTER_TAKE = ticks(8), FORWARD_PICK = ticks(5), FORWARD_STRAY = 6, FORWARD_WAIT = ticks(10);
export const hasForward = (mode: number, large: boolean) => large && isTeams(mode) && !isElimination(mode);

/** Seconds anyone may spend in a base before it puts them out, which is all they have when they come in after a splat. Those in a base nobody may go into: see `Body.side`. */
export const BASE_STAY = ticks(12);
/** How much of that each tick out of a base puts back: a third, so all of it takes 36 seconds. */
export const BASE_BACK = 1 / 3;
/** How much of it has to be back before a base that put them out lets them in again, which is also the least anyone comes in with. */
export const BASE_LEAST = ticks(4);
/** With this much left or less they are shown it counting down. */
export const BASE_WARN = ticks(5);
/** `Body.side` of someone no base lets in. */
export const NOBODY = 2;

/** The longest a match goes on past its clock while its outcome is still in play (match.ts `open`), in seconds. Nobody splatted in it comes back. */
export const OVERTIME = 60;

/** How near a flag is touched, in metres, and how long a dropped one lies before it goes home by itself. */
export const FLAG_REACH = 1.2, FLAG_HOME = ticks(20);

// The helicopter. `y` of its pilot is the bottom of its skids.
/** How fast it goes along, up and down, and down by itself, and how quickly it gets to that. */
export const FLY = 10, RISE = 5, SINK = 4, FLY_ACCEL = 14, RISE_ACCEL = 16;
/** The highest it goes. */
export const CEILING = 16;
/** The room it takes up: half as wide, and as high. */
export const COPTER_HALF = 1.15, COPTER_TALL = 3;
/** What stops paint: half as wide, and as high as its sides. Its pilot shows above that. */
export const HULL_HALF = 1.1, HULL_TALL = 0.75, SEAT = 0.7;
/** Paint it takes, and how much of that a blast is. */
export const HULL = 10, HULL_BLAST = 4;
/** With this much hull left or less it can't be flown: it goes where it likes until it hits the ground. */
export const HULL_WILD = 2;
/** How hard to fly it is, from 0 with a whole hull to 1 once it is out of control. */
export const harmOf = (hull: number) => Math.min(1, (HULL - hull) / (HULL - HULL_WILD));
/** What damage comes to just short of that: how much of its answer to the controls is lost, how far off its heading strays in radians, how fast it drifts by itself, along and up and down, and how much wider paint from it goes. */
export const HARM = { answer: 0.75, stray: 0.7, drift: 4.5, heave: 2.5, loose: 0.04 };
/** Out of control: how fast it goes round, and how fast it comes down on the whole. */
export const WILD = { speed: 9, sink: 1.8, heave: 3.5 };
/** Ticks it flies on a full tank, and how many a tick on its pad puts back. */
export const FUEL = ticks(40), REFUEL = 5;
/** Until it first lands, how long it lies away from its pad, and how long until another comes. */
export const COPTER_FIRST = ticks(30), COPTER_DOWN = ticks(20), COPTER_AGAIN = ticks(20);
/** How near to get in, and how long to hold the button to get in and out. */
export const COPTER_REACH = 2.8, COPTER_BOARD = ticks(1.5), COPTER_OUT = ticks(0.4);
/** How far it, and paint fired from it, keep from the other side's base. */
export const COPTER_KEEP = 20;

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

/** How many old paint marks the server remembers for newcomers. Browsers may keep more. */
export const PAINT_KEPT = 300, FEED_KEPT = 5;
export const GAME = defineGame<Settings, View, Own, Input>(INFO);
