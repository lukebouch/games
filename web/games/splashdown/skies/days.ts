// The days the island can have. Each match is played on one of them, picked by the server: a season, an hour and some
// weather that go together, and look like none of the others from the plane or on foot. They were chosen by eye, so not
// every season has every hour or every weather.

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type Hour = 'dawn' | 'day' | 'golden' | 'dusk' | 'night';
export type Weather = 'clear' | 'cloud' | 'fog' | 'rain' | 'storm' | 'snow';

/**
 * The sky, the air and what falls through it, all of which can change in a match. Colours are as painted, `#rrggbb`.
 * What is left out is as the engine has it with the sun as high as this.
 */
export type Look = {
  /** The top of the sky, and the air that everything far off fades into. */
  high: string;
  air: string;
  /** Light that gathers low down round the sun, and the sky across from it, each with how much of it there is. */
  warm?: readonly [string, number];
  dusk?: readonly [string, number];
  /** Far hills, and the dark and the lit side of clouds. */
  ridge?: string;
  shade?: string;
  cream?: string;
  /** How much more of the sky is cloud: 0 is a few, and over 0.2 hides the sun. */
  cover?: number;
  /** How much of the day's own sun and sky light gets through. */
  sun?: number;
  fill?: number;
  /** How hard it blows. 1 is a breeze. */
  wind?: number;
  /** How far off things start to fade, and are gone, in metres. */
  near?: number;
  far?: number;
  /** Fog that lies low: how high up it reaches, how thick it is, and over how many metres it thins out. */
  bank?: readonly [top: number, thick: number, soft: number];
  /** How hard it rains and snows, how thickly leaves or petals blow about, and how often lightning strikes, 0 to 1. */
  rain?: number;
  snow?: number;
  drift?: number;
  bolts?: number;
  /** How strong a rainbow stands across from the sun. */
  bow?: number;
};
export type Day = {
  /** Said once, while they stand in the plane. */
  name: string;
  season: Season;
  hour: Hour;
  weather: Weather;
  /**
   * Where the sun or moon stands, in degrees clockwise from north and up from the horizon, its colour and how strong it
   * is, and how big it looks.
   */
  sun: { from: number; up: number; c: string; k: number; size?: number };
  /** The light from the rest of the sky, from above and thrown back up from below, and how strong it is. */
  sky: { up: string; down: string; k: number };
  sea: readonly [deep: string, shallow: string];
  /** How much of the ground is white, 0 to 1. */
  white?: number;
  /** The grass has dried out. */
  parched?: boolean;
  /** Which share of the windows is lit. */
  windows?: number;
  /** Northern lights. */
  polar?: boolean;
  /** How many banks of cloud stand round the horizon, where there aren't 28. */
  banks?: number;
  look: Look;
  /** What it turns to while they play, if it does, over how many seconds. Whatever isn't said stays as it was. */
  turns?: { weather: Weather; look: Partial<Look>; over: number };
};

/** What the island is got up as: its season, or summer with the grass dried out. */
export type Guise = Season | 'parched';
export const guiseOf = (day: Day): Guise => (day.parched ? 'parched' : day.season);

export const DAYS: readonly Day[] = [
  // ---- spring
  {
    name: 'Cherry blossom',
    season: 'spring',
    hour: 'day',
    weather: 'clear',
    sun: { from: 128, up: 40, c: '#fff0dc', k: 3.6 },
    sky: { up: '#c6dcff', down: '#d8b0b4', k: 1.95 },
    sea: ['#2388bf', '#6fe3da'],
    banks: 20,
    look: {
      high: '#5aa6ee',
      air: '#fbe3ea',
      warm: ['#ffc4cf', 0.16],
      dusk: ['#c9b6f2', 0.42],
      ridge: '#a58fc8',
      shade: '#c9b4d8',
      cream: '#fff4f4',
      cover: -0.03,
      drift: 0.8,
      near: 100,
      far: 980,
    },
  },
  {
    name: 'Sun and showers',
    season: 'spring',
    hour: 'day',
    weather: 'rain',
    sun: { from: 235, up: 31, c: '#ffe7b4', k: 4.4 },
    sky: { up: '#a9c4ea', down: '#a8a88c', k: 1.8 },
    sea: ['#1f6f94', '#5fcfc0'],
    banks: 34,
    windows: 0.2,
    look: {
      high: '#4f7fb8',
      air: '#c5d6de',
      warm: ['#ffe2a0', 0.2],
      dusk: ['#4c5f86', 0.62],
      ridge: '#5b7f9c',
      shade: '#5d6c88',
      cream: '#fff6e0',
      cover: 0.09,
      sun: 0.86,
      wind: 1.5,
      near: 80,
      far: 760,
      rain: 0.55,
      bow: 0.55,
    },
    turns: {
      weather: 'clear',
      over: 45,
      look: {
        high: '#4a9ae6',
        air: '#d8ecf4',
        dusk: ['#7fa2dc', 0.4],
        cover: -0.02,
        sun: 1.05,
        wind: 1,
        rain: 0,
        bow: 0,
        near: 110,
        far: 1050,
        shade: '#90a6c8',
      },
    },
  },
  {
    name: 'First light',
    season: 'spring',
    hour: 'dawn',
    weather: 'fog',
    sun: { from: 84, up: 11, c: '#ffad7e', k: 5.6 },
    sky: { up: '#a9b8f0', down: '#b08a96', k: 1.75 },
    sea: ['#3a6fa8', '#8fd0d4'],
    banks: 24,
    windows: 0.25,
    look: {
      high: '#5c86cf',
      air: '#ffd2bd',
      warm: ['#ff9a6a', 0.34],
      dusk: ['#9a8ade', 0.6],
      ridge: '#8c78b8',
      shade: '#8f7fb8',
      cream: '#ffc9ae',
      cover: -0.04,
      wind: 0.5,
      near: 90,
      far: 900,
      bank: [2.6, 0.03, 1.8],
    },
    turns: {
      weather: 'clear',
      over: 80,
      look: { bank: [1, 0.004, 1.8], high: '#5a94dd', air: '#ffe2cc', near: 105, far: 1000 },
    },
  },
  // ---- summer
  {
    name: 'Clear noon',
    season: 'summer',
    hour: 'day',
    weather: 'clear',
    sun: { from: 145, up: 46, c: '#fff0cb', k: 3.7 },
    sky: { up: '#b9deff', down: '#c9b0a0', k: 1.95 },
    sea: ['#0f7fb8', '#45dfd4'],
    look: { high: '#3f94e8', air: '#cdeafb' },
  },
  {
    name: 'Heat haze',
    season: 'summer',
    hour: 'day',
    weather: 'clear',
    parched: true,
    sun: { from: 200, up: 62, c: '#ffe3a6', k: 4.3 },
    sky: { up: '#cfdcf0', down: '#e0b886', k: 1.9 },
    sea: ['#0a86a8', '#5ff0d2'],
    banks: 8,
    look: {
      high: '#3f8fd2',
      air: '#f7e4bd',
      warm: ['#ffcf7a', 0.2],
      dusk: ['#a9c4d8', 0.4],
      ridge: '#b8a488',
      shade: '#c8b49c',
      cream: '#fff6da',
      cover: -0.3,
      wind: 0.35,
      near: 62,
      far: 820,
    },
  },
  {
    name: 'Golden hour',
    season: 'summer',
    hour: 'golden',
    weather: 'cloud',
    sun: { from: 262, up: 15, c: '#ffa554', k: 6.4 },
    sky: { up: '#9ab8f2', down: '#c08c70', k: 1.9 },
    sea: ['#2468a8', '#62c8c2'],
    windows: 0.3,
    banks: 30,
    look: {
      high: '#3f7ed2',
      air: '#ffdcb2',
      warm: ['#ff8f36', 0.42],
      dusk: ['#9a90e2', 0.42],
      ridge: '#8a6aa8',
      shade: '#8a6a9e',
      cream: '#ffc890',
      cover: 0.02,
      near: 130,
      far: 1050,
    },
  },
  {
    name: 'Storm coming',
    season: 'summer',
    hour: 'day',
    weather: 'cloud',
    sun: { from: 118, up: 38, c: '#fff0cf', k: 3.9 },
    sky: { up: '#b0cdf0', down: '#b0a490', k: 1.85 },
    sea: ['#16688f', '#4cc7bd'],
    banks: 40,
    windows: 0.35,
    look: {
      high: '#4287cf',
      air: '#cfdfe6',
      dusk: ['#4c5e86', 0.5],
      shade: '#5a6884',
      cream: '#f4eee2',
      cover: 0.03,
      wind: 1.7,
      near: 105,
      far: 950,
    },
    turns: {
      weather: 'storm',
      over: 40,
      look: {
        high: '#39465c',
        air: '#7e8e98',
        warm: ['#c8c4a0', 0.1],
        dusk: ['#3a465e', 0.5],
        ridge: '#4a5a6c',
        shade: '#333e54',
        cream: '#8d98a4',
        cover: 0.4,
        sun: 0.22,
        fill: 0.68,
        wind: 3,
        near: 45,
        far: 520,
        rain: 1,
        bolts: 0.8,
      },
    },
  },
  {
    name: 'Thunder at dusk',
    season: 'summer',
    hour: 'dusk',
    weather: 'storm',
    sun: { from: 282, up: 11, c: '#ff9a58', k: 6.2 },
    sky: { up: '#8c9cd8', down: '#7a6a78', k: 2 },
    sea: ['#2c4c78', '#5c94a8'],
    banks: 44,
    windows: 0.75,
    look: {
      high: '#2b3452',
      air: '#827f9c',
      warm: ['#ff8434', 0.85],
      dusk: ['#3a4468', 0.5],
      ridge: '#4c5078',
      shade: '#363c58',
      cream: '#c48e7e',
      cover: 0.13,
      sun: 0.85,
      fill: 1,
      wind: 2.4,
      near: 60,
      far: 760,
      rain: 0.8,
      bolts: 1,
    },
  },
  {
    name: 'Midsummer night',
    season: 'summer',
    hour: 'night',
    weather: 'clear',
    sun: { from: 150, up: 44, c: '#b8ceff', k: 2.2, size: 1.7 },
    sky: { up: '#6688e0', down: '#465074', k: 1.45 },
    sea: ['#0f2f66', '#2f7f9c'],
    banks: 14,
    windows: 0.7,
    look: {
      high: '#0a1a4a',
      air: '#2d4a8c',
      dusk: ['#22407c', 0.3],
      warm: ['#4a78c8', 0.12],
      ridge: '#24407c',
      shade: '#1c2c5e',
      cream: '#5570b0',
      cover: -0.1,
      wind: 0.6,
      fill: 1.35,
      near: 100,
      far: 900,
    },
  },
  // ---- autumn
  {
    name: 'Leaves flying',
    season: 'autumn',
    hour: 'day',
    weather: 'clear',
    sun: { from: 160, up: 34, c: '#ffdca2', k: 4.5 },
    sky: { up: '#a9ccff', down: '#c89c70', k: 1.8 },
    sea: ['#1a6fae', '#4fc4c4'],
    banks: 22,
    look: {
      high: '#2f7fd8',
      air: '#dfeaf0',
      warm: ['#ffce86', 0.14],
      dusk: ['#7fa8ea', 0.4],
      ridge: '#7f8cb0',
      shade: '#94a2c4',
      cream: '#fff2dc',
      cover: 0,
      wind: 2.2,
      drift: 1,
      near: 115,
      far: 1100,
    },
  },
  {
    name: 'Sea fog',
    season: 'autumn',
    hour: 'day',
    weather: 'fog',
    sun: { from: 112, up: 27, c: '#ffedcf', k: 3.9 },
    sky: { up: '#d3e0ec', down: '#c0a890', k: 2.05 },
    sea: ['#4f8299', '#9cc9c8'],
    banks: 6,
    look: {
      high: '#86b2d8',
      air: '#e9edec',
      warm: ['#fff0cc', 0.2],
      dusk: ['#b4c6d8', 0.5],
      ridge: '#b0bcc8',
      cover: -0.2,
      wind: 0.6,
      near: 90,
      far: 900,
      bank: [13, 0.034, 4.5],
    },
    turns: {
      weather: 'clear',
      over: 90,
      look: {
        bank: [3, 0.004, 3],
        high: '#4e97dc',
        air: '#dfeaf0',
        near: 110,
        far: 1050,
        dusk: ['#8fb0e0', 0.4],
        cover: 0,
      },
    },
  },
  {
    name: 'Autumn rain',
    season: 'autumn',
    hour: 'day',
    weather: 'rain',
    sun: { from: 190, up: 40, c: '#e8ecf0', k: 1.5 },
    sky: { up: '#c2ccd8', down: '#a08870', k: 2.15 },
    sea: ['#3a5f70', '#7fa8a4'],
    banks: 40,
    windows: 0.55,
    look: {
      high: '#808c9a',
      air: '#b9c4c8',
      warm: ['#d8d8cc', 0.05],
      dusk: ['#8a96a6', 0.4],
      ridge: '#8696a2',
      shade: '#76828f',
      cream: '#c4ccd0',
      cover: 0.32,
      sun: 0.7,
      wind: 1.3,
      near: 60,
      far: 680,
      rain: 0.75,
      drift: 0.12,
    },
  },
  {
    name: 'Harvest moon',
    season: 'autumn',
    hour: 'night',
    weather: 'clear',
    sun: { from: 105, up: 24, c: '#ffd296', k: 3.1, size: 3.4 },
    sky: { up: '#6c80d0', down: '#66505c', k: 1.5 },
    sea: ['#1a2c5c', '#3f6f8c'],
    banks: 10,
    windows: 0.8,
    look: {
      high: '#0e1440',
      air: '#4a4478',
      warm: ['#ffa050', 0.16],
      dusk: ['#2a2c66', 0.4],
      ridge: '#3a3a70',
      shade: '#2a2650',
      cream: '#80626c',
      cover: -0.12,
      wind: 0.8,
      fill: 1.35,
      drift: 0.25,
      near: 100,
      far: 900,
    },
  },
  // ---- winter
  {
    name: 'First snow',
    season: 'winter',
    hour: 'day',
    weather: 'snow',
    white: 0.55,
    sun: { from: 150, up: 36, c: '#f0f2f6', k: 1.9 },
    sky: { up: '#cfdaea', down: '#b0a89c', k: 2.15 },
    sea: ['#3c6f8c', '#86bcc2'],
    banks: 36,
    windows: 0.45,
    look: {
      high: '#96a8bc',
      air: '#d6dee6',
      warm: ['#f2e8d8', 0.06],
      dusk: ['#a4b2c6', 0.4],
      ridge: '#a0b0c2',
      shade: '#94a2b4',
      cream: '#e2e8ee',
      cover: 0.26,
      sun: 0.8,
      wind: 0.5,
      near: 60,
      far: 620,
      snow: 0.45,
    },
  },
  {
    name: 'Fresh powder',
    season: 'winter',
    hour: 'day',
    weather: 'clear',
    white: 1,
    sun: { from: 135, up: 26, c: '#ffe2b8', k: 4.0 },
    sky: { up: '#a8ccff', down: '#b8c4e0', k: 1.55 },
    sea: ['#0f5f9c', '#4fb8c8'],
    banks: 16,
    look: {
      high: '#1f6fd0',
      air: '#dcecfb',
      warm: ['#ffd8a8', 0.12],
      dusk: ['#7fb0f0', 0.45],
      ridge: '#88aede',
      shade: '#9cb8e0',
      cream: '#ffffff',
      cover: -0.06,
      wind: 0.7,
      near: 120,
      far: 1150,
    },
  },
  {
    name: 'Snowstorm',
    season: 'winter',
    hour: 'day',
    weather: 'snow',
    white: 1,
    sun: { from: 170, up: 32, c: '#eaf0f8', k: 1.5 },
    sky: { up: '#c4d2e6', down: '#aab4c4', k: 1.75 },
    sea: ['#38586e', '#7898a4'],
    banks: 40,
    windows: 0.9,
    look: {
      high: '#8797aa',
      air: '#c0ccd8',
      warm: ['#dce4ec', 0.04],
      dusk: ['#8a9ab0', 0.4],
      ridge: '#90a0b4',
      shade: '#8492a6',
      cream: '#ccd6e0',
      cover: 0.34,
      sun: 0.6,
      wind: 1.8,
      near: 55,
      far: 600,
      snow: 0.6,
    },
    turns: {
      weather: 'snow',
      over: 30,
      look: { high: '#a2aebc', air: '#c4ced8', sun: 0.3, fill: 0.92, wind: 3.4, near: 8, far: 150, snow: 1 },
    },
  },
  {
    name: 'Blue hour',
    season: 'winter',
    hour: 'dusk',
    weather: 'cloud',
    white: 1,
    sun: { from: 248, up: 9, c: '#ff9c80', k: 5 },
    sky: { up: '#86a4f4', down: '#8484bc', k: 1.55 },
    sea: ['#1f3f7a', '#5f8cb8'],
    banks: 26,
    windows: 0.95,
    look: {
      high: '#2c50a8',
      air: '#a9a8d8',
      warm: ['#ff8a68', 0.62],
      dusk: ['#5468c4', 0.5],
      ridge: '#6a68b0',
      shade: '#55589c',
      cream: '#ffab9c',
      cover: 0,
      wind: 0.5,
      near: 95,
      far: 900,
      snow: 0.08,
    },
  },
  {
    name: 'Northern lights',
    season: 'winter',
    hour: 'night',
    weather: 'clear',
    white: 1,
    polar: true,
    sun: { from: 160, up: 38, c: '#b0dcf2', k: 2.1, size: 1.4 },
    sky: { up: '#6498d0', down: '#4c6488', k: 1.4 },
    sea: ['#0c2a4c', '#2a6a84'],
    banks: 8,
    windows: 0.85,
    look: {
      high: '#061430',
      air: '#1f4460',
      dusk: ['#143a5c', 0.3],
      warm: ['#3a88a8', 0.1],
      ridge: '#1f4468',
      shade: '#16304c',
      cream: '#3c6a84',
      cover: -0.15,
      wind: 0.5,
      fill: 1.3,
      near: 100,
      far: 900,
    },
  },
];
