// The inks each day is printed in, and what its sky and air are like.
import { FAMILIES, parsed, type Family, type Pair } from './families.ts';

type Print = Record<Family, Pair> & {
  /** The sky in seven flat bands, the horizon first. */
  sky: readonly string[]; sun: string; /** What everything fades into far off. */ haze: string;
  /** The water in four sheets, by how far it is from the shore. */
  sea: readonly [string, string, string, string]; foam: string; glint: string; cloud: Pair;
  /** The ink laid over whatever faces the sun squarely. */
  hot: string; /** How strongly rays stand round the sun. */ rays: number; /** How big the sun or moon is, in radians. */ sunSize: number;
};
export type Sheet = Print & {
  /** How much of what looks up is white. */ snow?: number; night?: boolean;
  /** Mist lying low: how high, and how thick. */ mist?: readonly [number, number]; mistInk?: string;
  clouds: number; beams?: boolean; /** Under 1, less haze than usual. */ thin: number;
  /** How crisply the sun throws shadows: 1 on a fine day, 0 under thick cloud, when only what looks up is light. */ cast?: number;
  /** Northern lights: folded ribbons in the light and in the shade, and what they end in at the top. */ ribbons?: readonly [string, string, string];
  /** The dark ink of all that is said on screen. */ hud: string;
};
const NOON: Print = {
  grass: ['#b9bf58', '#6f9a5b'], leaf: ['#5f9a58', '#235a55'], dark: ['#3b7f5c', '#17474d'], gold: ['#f2b441', '#c4712f'], wood: ['#c0713f', '#6d3b3e'], bark: ['#7d4a3c', '#3f2d40'], rock: ['#e98552', '#a55341'], sand: ['#f7dfa6', '#d9a878'], grey: ['#cfc8ab', '#7f95a0'], slate: ['#8b9a9c', '#4a6578'],
  cream: ['#fdf3d9', '#a9c4c4'], red: ['#df4a32', '#93293a'], yellow: ['#f8c445', '#c98235'], orange: ['#ee7f38', '#a2563a'], blue: ['#2e7ea8', '#1c4a70'], teal: ['#2f9a90', '#1a5a66'], pink: ['#f0a48c', '#b9656a'], plum: ['#74548a', '#3b2f5c'], ink: ['#2b4258', '#172a40'],
  sky: ['#f7e7bd', '#dfe6c4', '#b4d9c9', '#82c3c6', '#4fa6b9', '#2f88a8', '#226f96'], sun: '#fff6db', haze: '#a8d3cb', sea: ['#a5dcc0', '#5bbab0', '#2f97a2', '#1f7691'], foam: '#fdf3d9', glint: '#8fd0c4', cloud: ['#fdf3d9', '#cfe3d2'], hot: '#fff0c0', rays: 0, sunSize: 0.055,
};
const GOLDEN: Print = {
  grass: ['#f0b048', '#a86a52'], leaf: ['#c07a3a', '#5a3b58'], dark: ['#96603f', '#33294f'], gold: ['#ffc14d', '#b8573f'], wood: ['#dd7a3c', '#5e2f4c'], bark: ['#a35a3c', '#38244a'], rock: ['#f9803c', '#a94f4a'], sand: ['#ffdc92', '#d0886a'], grey: ['#f2bf85', '#77618a'], slate: ['#c88e74', '#473f72'],
  cream: ['#fff0c4', '#a583a0'], red: ['#ee4a2c', '#7c1f42'], yellow: ['#ffcb45', '#b9643c'], orange: ['#fb8330', '#904a3c'], blue: ['#4a78a4', '#2b2f68'], teal: ['#4f9a8a', '#27426a'], pink: ['#ffa57c', '#9c4a6a'], plum: ['#8b4a80', '#35204f'], ink: ['#4a3358', '#22193c'],
  sky: ['#ffd982', '#fdbd63', '#f79a50', '#e8744e', '#c55459', '#8f4468', '#5a3a70'], sun: '#fff3c8', haze: '#f3a868', sea: ['#ffcf86', '#d98a68', '#8d5a7c', '#4d4478'], foam: '#fff0c4', glint: '#ffb65e', cloud: ['#ffe2a0', '#d4636a'], hot: '#ffe9a6', rays: 1, sunSize: 0.1,
};
const DAWN: Print = {
  grass: ['#d8c07a', '#6f8f7e'], leaf: ['#8fae78', '#3d6a70'], dark: ['#4f8a78', '#234e60'], gold: ['#f6b866', '#b8705a'], wood: ['#d4825c', '#6a4460'], bark: ['#c26a4e', '#54345a'], rock: ['#ec9468', '#8c4a60'], sand: ['#fbdcae', '#c99a92'], grey: ['#ecc9a8', '#8691a4'], slate: ['#b09a9a', '#54688a'],
  cream: ['#fff0d6', '#b9b4c4'], red: ['#e8553e', '#8c2a48'], yellow: ['#fbc458', '#c0784c'], orange: ['#f28a4c', '#9c5c4c'], blue: ['#4a88b0', '#2a4a7c'], teal: ['#4aa098', '#25586e'], pink: ['#f6ab98', '#b0647c'], plum: ['#8a5f96', '#463564'], ink: ['#3c4668', '#222a4c'],
  sky: ['#ffe6bd', '#ffd3ab', '#f9b99f', '#e3a3a3', '#b993aa', '#8a89b0', '#5f7daf'], sun: '#fffbe6', haze: '#f3cdb4', sea: ['#f7cfae', '#c9b0ae', '#86a0b0', '#4f7f9c'], foam: '#fff4de', glint: '#ffdcb4', cloud: ['#fff0d6', '#eab2a4'], hot: '#fff2c8', rays: 0.7, sunSize: 0.085,
};
const NIGHT: Print = {
  grass: ['#4c7f86', '#1f3f63'], leaf: ['#2f6a78', '#152c52'], dark: ['#235366', '#112446'], gold: ['#c99a5c', '#4b3a62'], wood: ['#8a6472', '#33264f'], bark: ['#5d4868', '#211c42'], rock: ['#a0657a', '#432f5c'], sand: ['#b7b3b0', '#4d5580'], grey: ['#a3b4c4', '#425580'], slate: ['#64789a', '#283a66'],
  cream: ['#e6ebdf', '#6a7ba6'], red: ['#d8464a', '#5e1f48'], yellow: ['#ffcf5c', '#8a6456'], orange: ['#e8814c', '#663f58'], blue: ['#3a6fb4', '#1c2f68'], teal: ['#3a9aa0', '#173d66'], pink: ['#e08c98', '#6a3f70'], plum: ['#6a529c', '#2a2056'], ink: ['#26345f', '#111a3c'],
  sky: ['#4b7f9c', '#356a92', '#285685', '#1f4475', '#193663', '#142a53', '#102145'], sun: '#fff6d6', haze: '#2f5f88', sea: ['#6aa9b0', '#3b7a98', '#235580', '#183b68'], foam: '#d9efe6', glint: '#a9d8d8', cloud: ['#7aa0b8', '#3a628e'], hot: '#bfe0dc', rays: 0, sunSize: 0.06,
};
const POWDER: Print = {
  grass: ['#e9ecec', '#94aed6'], leaf: ['#4f8c7e', '#254f74'], dark: ['#37766f', '#1c3f64'], gold: ['#f0a94c', '#a85f58'], wood: ['#c87244', '#5f3650'], bark: ['#8a4e44', '#3b2a50'], rock: ['#e08a66', '#7f486c'], sand: ['#fdeed2', '#b4b4d2'], grey: ['#c9d2dc', '#6f8cb8'], slate: ['#8fa3bc', '#476896'],
  cream: ['#fffaeb', '#a5bfe2'], red: ['#e8452f', '#8c2546'], yellow: ['#ffc940', '#c67d3e'], orange: ['#f28238', '#9a553f'], blue: ['#2e7cc0', '#1c4480'], teal: ['#2f9aa0', '#1a5478'], pink: ['#f5a794', '#ad6284'], plum: ['#74549a', '#392c68'], ink: ['#2b3f66', '#16264a'],
  sky: ['#fff0d2', '#dcebe4', '#a9d6e6', '#6db6de', '#3f95d0', '#2678bc', '#1b61a4'], sun: '#fffbe8', haze: '#bcd9ea', sea: ['#bfe6e2', '#6cc0d0', '#3192ba', '#1d6c9e'], foam: '#fffaeb', glint: '#a9dce6', cloud: ['#fffaeb', '#c9dff0'], hot: '#fff3d4', rays: 0, sunSize: 0.055,
};

const hex = (a: string, b: string, u: number) => { const x = parsed(a), y = parsed(b); return '#' + x.map((v, i) => Math.round((v + (y[i] - v) * u) * 255).toString(16).padStart(2, '0')).join(''); };
/** A set of inks with a wash of another over them: `lit` over whatever is in the light and `shade` over the rest, each as far as its number says. What a day is known by is then said on top of that. */
const washed = (p: Print, lit: readonly [string, number], shade: readonly [string, number], own: Partial<Print>): Print => ({ ...p, ...Object.fromEntries(FAMILIES.map(f => [f, [hex(p[f][0], ...lit), hex(p[f][1], ...shade)] as const])), ...own });

// Mint and rose: a pink sky over grass that has only just come up.
const BLOSSOM = washed(NOON, ['#ffe9ee', 0.12], ['#7a5fa0', 0.16], {
  grass: ['#aed58c', '#5fa88c'], leaf: ['#74b884', '#2f7a74'], dark: ['#4a977c', '#235c66'], pink: ['#f98fb4', '#c4568a'], cream: ['#fff6f0', '#c9b6d6'], sand: ['#fbe6c6', '#d6a9b0'], rock: ['#e8957e', '#a05a72'], grey: ['#ded0d2', '#9490b4'], slate: ['#a59db0', '#5c6590'],
  sky: ['#fff4ea', '#ffe6e6', '#ffd3dc', '#fbbdd0', '#f2a8c6', '#dd97c2', '#bd89bd'], sun: '#fffdf2', haze: '#f3d3dc', sea: ['#c8efdc', '#86d8cc', '#4fb8c0', '#3796b0'], foam: '#fff6f0', glint: '#c4f0e4', cloud: ['#fffaf4', '#fbd2e0'], hot: '#fff6e4',
});
// Lemon light under slate cloud, with everything wet and very green.
const SHOWERS = washed(NOON, ['#f3f0b4', 0.12], ['#2f5a78', 0.2], {
  grass: ['#9ccb58', '#3f8a5e'], leaf: ['#4f9a5a', '#1d5454'], dark: ['#33805c', '#16434e'], cream: ['#fbf7d6', '#9fb8c4'], rock: ['#d98a5a', '#8a4a50'], sand: ['#efdc9c', '#b39a7c'],
  sky: ['#fff3b8', '#e4ecc4', '#b9d8cf', '#8db9c9', '#6a99b8', '#507ca4', '#3f658f'], sun: '#fffce0', haze: '#b3cfd0', sea: ['#b4dcc0', '#6cb6b4', '#3a8ba0', '#286a8c'], foam: '#fbf7e0', glint: '#d8ecc0', cloud: ['#f4f1e0', '#8fa6bd'], hot: '#fff6b4', rays: 0.5, sunSize: 0.06,
});
const CLEARED: Print = { ...SHOWERS,
  grass: ['#a6d25a', '#4b9a62'], leaf: ['#58a860', '#20605a'],
  sky: ['#fff6d6', '#dff0d8', '#aadfe0', '#72c8e0', '#46aedb', '#2d93cc', '#2379b5'], haze: '#b0dce0', sea: ['#b2ecd0', '#5ccabe', '#2ba4b2', '#1c7ca0'], glint: '#aef0dc', cloud: ['#fffbe8', '#cfe6e6'], rays: 0.15,
};
// Bleached straw under a sky with no blue left in it. Only the sea is cool.
const PARCHED = washed(NOON, ['#ffe6a0', 0.2], ['#8a5a48', 0.18], {
  grass: ['#ecd07a', '#bd8f50'], leaf: ['#a4a352', '#5f653c'], dark: ['#83853f', '#4a4d38'], gold: ['#f4b63c', '#b9702c'], wood: ['#c98146', '#7a4a3a'], rock: ['#e9925a', '#ad5640'], sand: ['#fff0bc', '#dcae78'], grey: ['#ddcda0', '#a08f80'], slate: ['#ab9f86', '#6b6664'], cream: ['#fff8dc', '#d0bf9c'],
  sky: ['#fff6d2', '#ffeeb8', '#fbe29c', '#f3d68e', '#dccb96', '#b5bf9f', '#8fb0a8'], sun: '#ffffff', haze: '#f7e2ae', sea: ['#bdf0d4', '#5fd6c0', '#1fb0ae', '#128f9c'], foam: '#fffbe4', glint: '#d2fae0', cloud: ['#fffbe6', '#f2dca4'], hot: '#fffad6', rays: 0.25, sunSize: 0.075,
});
// Sour yellow light, with green water: too still, and about to go.
const BREWING = washed(NOON, ['#e8dc8a', 0.2], ['#24445c', 0.24], {
  grass: ['#b9bc4e', '#557f50'], leaf: ['#6c9148', '#22504a'], dark: ['#47754a', '#183f46'], cream: ['#f8efc4', '#8fa2a4'], sand: ['#ecd48e', '#ab906c'], grey: ['#c4bf9a', '#6f8490'],
  sky: ['#f3e6a8', '#cfd9a4', '#9cbfa5', '#6d9ea2', '#4d7f95', '#3a6485', '#2f4f74'], sun: '#fffbd0', haze: '#a6bfa6', sea: ['#b8d2a0', '#6aa898', '#3a7d8a', '#2a5f78'], foam: '#f4efcc', glint: '#c6d69c', cloud: ['#e9e4c8', '#5f7690'], hot: '#fff0a4', sunSize: 0.06,
});
/** All the light has gone out of it. Whatever gathers for a twister on other days is printed in this too (stage.ts). */
const STORM = washed(BREWING, ['#56737a', 0.3], ['#1c3444', 0.3], {
  grass: ['#8f9a5c', '#41614e'], leaf: ['#4d7350', '#1c4144'], cream: ['#dfe0c8', '#72888e'], sand: ['#c9bd92', '#7c7a6c'], grey: ['#a3a996', '#566a74'],
  sky: ['#a9b58f', '#7f988c', '#5c7a80', '#456371', '#354f62', '#2a4054', '#213347'], sun: '#dfe0b4', haze: '#71878a', sea: ['#9fbfa8', '#5f8f8e', '#3b6a77', '#28505f'], foam: '#dfe6cc', glint: '#8fb0a0', cloud: ['#8c9a94', '#3b5263'], hot: '#cfd29a',
});
// A slot of orange fire under violet cloud.
const THUNDER = washed(GOLDEN, ['#7a4a72', 0.2], ['#3a3264', 0.36], {
  grass: ['#b08a64', '#5f5278'], leaf: ['#7f7860', '#40426c'], dark: ['#60625f', '#2e315c'], rock: ['#d07a54', '#6a3a58'], sand: ['#efb27c', '#79557a'], cream: ['#ffe0b8', '#7f6c9c'], grey: ['#c89a90', '#564c7c'], slate: ['#94707c', '#373460'],
  sky: ['#ff9a4a', '#ee6f4c', '#bf4f5e', '#85406b', '#58376c', '#3c2e5e', '#2a2550'], sun: '#ffd98a', haze: '#93607a', sea: ['#f0906a', '#a65c72', '#5e4474', '#3a315f'], foam: '#ffd9b0', glint: '#ff9e62', cloud: ['#9a5a78', '#3a2c5c'], hot: '#ffc070', rays: 0, sunSize: 0.09,
});
// Marigold and rust against a hard blue: the only warm island under a cold sky.
const LEAVES = washed(NOON, ['#ffd68a', 0.12], ['#5a3c58', 0.14], {
  grass: ['#dcb650', '#a5743f'], leaf: ['#96a048', '#4d5c45'], dark: ['#5f7f50', '#274a4e'], gold: ['#ffb52e', '#cc642a'], orange: ['#f2812c', '#a15538'], rock: ['#d9825a', '#8f4644'], yellow: ['#ffcf3e', '#d08434'], pink: ['#ee9a76', '#ab5a58'], cream: ['#fff4dc', '#b0bcc8'], sand: ['#fbdca0', '#cf9c74'],
  sky: ['#fff0cc', '#e9ecd6', '#bfdfe2', '#8ccbe2', '#57b0da', '#3592c8', '#2a78ae'], sun: '#fffbe4', haze: '#c5dbdc', sea: ['#a8d8d0', '#5ab0c0', '#2f88ae', '#215f90'], foam: '#fff4dc', glint: '#a6dce4', cloud: ['#fff7e6', '#d3e2e6'],
});
// Pewter. Hardly a colour in the air, and what is near stands out of it like cut card.
const FOG = washed(NOON, ['#e6e8e0', 0.26], ['#7d929c', 0.3], {
  grass: ['#c6c28c', '#87998a'], leaf: ['#7f9a80', '#4c6b6c'], dark: ['#5f8078', '#3b5a62'], cream: ['#f7f5ec', '#b4c0c4'], sand: ['#ece0c2', '#bba994'], rock: ['#cf9378', '#8a6564'],
  sky: ['#f2efe2', '#e9ebe4', '#dfe6e4', '#d3dfe1', '#c5d6dc', '#b5cad4', '#a5bdca'], sun: '#fffdf0', haze: '#dfe5e0', sea: ['#d3e0da', '#a9c2c4', '#7fa1aa', '#5f8492'], foam: '#f7f5ec', glint: '#e6ece2', cloud: ['#fbf8ee', '#dbe2e0'], hot: '#fdf6da', sunSize: 0.06,
});
const LIFTED = washed(FOG, ['#f6e6b0', 0.1], ['#4c6f80', 0.16], {
  grass: ['#cfc37c', '#82955e'], leaf: ['#83a068', '#3f6a60'], dark: ['#5c8468', '#2c5558'], rock: ['#dc8d64', '#93564c'], sand: ['#f6dfae', '#c89f7c'], cream: ['#fcf5de', '#aebfc4'],
  sky: ['#fbf0d6', '#e6eddc', '#c3e0de', '#98cddb', '#6db5d3', '#4f9bc4', '#3f83af'], haze: '#cadfdc', sea: ['#bfe0d0', '#7fbcbc', '#4a93a4', '#33728c'], glint: '#c4e2d8', cloud: ['#fdf8ea', '#d4e3e2'],
});
// Olive, wet slate and brown paper.
const DRIZZLE = washed(NOON, ['#8a9490', 0.26], ['#3a4854', 0.28], {
  grass: ['#b0a25c', '#6b7150'], leaf: ['#7f8a50', '#3f5148'], dark: ['#56704f', '#2a4244'], gold: ['#dd9f42', '#8f5a3a'], orange: ['#d2703c', '#794a3a'], rock: ['#bd7a5c', '#74484a'], sand: ['#dccaa0', '#98887a'], cream: ['#eeeada', '#97a4a8'], grey: ['#bab6a6', '#75808a'], slate: ['#848c8e', '#46525e'],
  sky: ['#d3cfc0', '#bfc2ba', '#a8b1b0', '#919fa3', '#7c8d95', '#6b7c87', '#5d6d79'], sun: '#eeeada', haze: '#aab0aa', sea: ['#b3bfb0', '#83989a', '#5b757e', '#445c68'], foam: '#e6e6da', glint: '#bcc6bc', cloud: ['#c6c6bc', '#808d92'], hot: '#eadfb4',
});
// A great copper moon over plum and old gold.
const HARVEST = washed(NIGHT, ['#a87a5c', 0.22], ['#3a2858', 0.24], {
  grass: ['#8f7f62', '#3d3759'], leaf: ['#5f6858', '#26284e'], dark: ['#48555a', '#1c2148'], gold: ['#e0a04a', '#6b4152'], orange: ['#d9793f', '#6a3350'], rock: ['#ad6a5c', '#4c2f58'], sand: ['#d3b28c', '#5e5274'], cream: ['#f6e3c0', '#7c709c'], grey: ['#b09c98', '#50487a'], slate: ['#7d7288', '#332f60'], wood: ['#9c6a58', '#3b2850'],
  sky: ['#c98a5c', '#9a6a66', '#6d5070', '#4b3d6c', '#352f60', '#272650', '#1c1d42'], sun: '#ffcf7a', haze: '#5f4a70', sea: ['#d69a6c', '#8a6274', '#4d4270', '#2c2d58'], foam: '#f6dcb4', glint: '#ffc27a', cloud: ['#a87468', '#5a4470'], hot: '#ffd492', sunSize: 0.13,
});
// Oatmeal and dove grey, with the last of the grass showing through.
const FIRST = washed(POWDER, ['#e0d8cc', 0.24], ['#7f8698', 0.26], {
  grass: ['#d9d2ba', '#a2a4ac'], leaf: ['#70897a', '#405e68'], dark: ['#577870', '#334f5c'], cream: ['#faf6ee', '#b9bfce'], sand: ['#ece0ca', '#b0a6a8'], grey: ['#d2d0ce', '#8d96a6'], slate: ['#a0a4ac', '#5f6c80'], rock: ['#c98c74', '#7f5c68'],
  sky: ['#f1ece4', '#e6e4e4', '#d7d9df', '#c7cdd9', '#b5bfd1', '#a2aec6', '#909db9'], sun: '#fffaf0', haze: '#d4d7de', sea: ['#cbd6da', '#9db2be', '#6f8b9e', '#526e86'], foam: '#faf6ee', glint: '#d8e0e2', cloud: ['#f6f2ec', '#c8ccd8'], hot: '#fdf4e2',
});
// One cold blue-grey after another until there is only white.
const BLIZZARD = washed(POWDER, ['#c4d4e0', 0.2], ['#5a748c', 0.3], {
  grass: ['#dce5eb', '#8ea6be'], leaf: ['#5c8486', '#2f5470'], dark: ['#48706f', '#28485e'], cream: ['#f2f6f8', '#a0b6cc'], sand: ['#dfe0dc', '#a2abbc'],
  sky: ['#dfe6ea', '#cfdae2', '#bccbd7', '#a8bbcb', '#93a9bd', '#7f97ae', '#6c849d'], sun: '#f2f6f8', haze: '#c3d1db', sea: ['#b4c8d2', '#8099ac', '#567186', '#3f5a70'], foam: '#eef3f5', glint: '#c4d3db', cloud: ['#d6e0e6', '#95aabd'], hot: '#eef3f5',
});
const WHITEOUT = washed(BLIZZARD, ['#e2eaef', 0.22], ['#8ba3b8', 0.24], {
  sky: ['#e8edf0', '#e1e8ed', '#d9e2e9', '#d0dbe4', '#c6d3df', '#bccbd9', '#b2c3d3'], haze: '#d3dee6', cloud: ['#e6edf1', '#c0ceda'], sea: ['#c6d5dd', '#9db1c0', '#75909f', '#5b778a'],
});
// Periwinkle snow and one line of salmon where the sun went.
const BLUE = washed(POWDER, ['#8f8ed0', 0.3], ['#2a2f78', 0.32], {
  grass: ['#c0c2ec', '#6b78c0'], leaf: ['#4f719c', '#24386c'], dark: ['#3c5c8a', '#1c2f62'], cream: ['#ffeef0', '#8f9ad8'], sand: ['#f0cfd0', '#8885c0'], rock: ['#c8788c', '#5a4078'], wood: ['#a8647a', '#47336c'], grey: ['#b4b4dc', '#5a68aa'], slate: ['#7f88bc', '#3b4a8c'],
  sky: ['#ffb199', '#eda0ac', '#c08fbb', '#8f80c2', '#6a68ba', '#4d52a2', '#37408c'], sun: '#ffe2c4', haze: '#9a95cc', sea: ['#f0aab0', '#9d90c4', '#5f72b4', '#3d5699'], foam: '#ffeaea', glint: '#ffb8a8', cloud: ['#ffc0b0', '#8a7cc0'], hot: '#ffd0c0', rays: 0.35, sunSize: 0.075,
});
// Deep spruce green and ink, lit from above by ribbons.
const POLAR = washed(NIGHT, ['#6fc0ac', 0.16], ['#0d3448', 0.3], {
  grass: ['#94c0c4', '#33627c'], leaf: ['#3a7a74', '#123a50'], dark: ['#2c6464', '#0f3046'], cream: ['#e4f6ea', '#6796a8'], sand: ['#bccfc6', '#4a7086'], rock: ['#90707c', '#364462'], grey: ['#a4c4c4', '#3f6880'], slate: ['#64908f', '#24485f'],
  sky: ['#2f7a80', '#226570', '#1a5163', '#153f55', '#113048', '#0d243b', '#0a1a30'], sun: '#eafbe8', haze: '#2c6674', sea: ['#7cc4b8', '#3a8a92', '#1f5c72', '#123f58'], foam: '#dcf6e8', glint: '#8af0b4', cloud: ['#4f8f94', '#235a68'], hot: '#c8f6dc', sunSize: 0.05,
});

/** For each of DAYS (skies/days.ts), how it begins, and how it is once its weather has turned, if it does. */
export const SHEETS: readonly { from: Sheet; to?: Sheet }[] = [
  { from: { ...BLOSSOM, clouds: 9, thin: 1, hud: '#4a2c56' } },
  { from: { ...SHOWERS, clouds: 11, beams: true, thin: 1, cast: 0.8, hud: '#1f3c56' }, to: { ...CLEARED, clouds: 9, beams: true, thin: 0.9, hud: '#1f3c56' } },
  { from: { ...DAWN, mist: [7, 0.85], mistInk: '#fbdcc0', clouds: 7, beams: true, thin: 1, hud: '#2b3560' }, to: { ...DAWN, sky: ['#ffeec8', '#ffdfb8', '#fbccaa', '#ecb8a8', '#c6abb4', '#95a2c0', '#6592c0'], haze: '#f2d6bc', mist: [4, 0.2], mistInk: '#fbdcc0', clouds: 7, beams: true, thin: 0.9, hud: '#2b3560' } },
  { from: { ...NOON, clouds: 15, thin: 1, hud: '#1f3d52' } },
  { from: { ...PARCHED, clouds: 2, thin: 1.15, hud: '#4c3a2a' } },
  { from: { ...GOLDEN, clouds: 13, thin: 0.72, hud: '#43224a' } },
  { from: { ...BREWING, clouds: 14, thin: 1, cast: 0.9, hud: '#1c3444' }, to: { ...STORM, clouds: 15, thin: 1.1, cast: 0.03, hud: '#15293a' } },
  { from: { ...THUNDER, clouds: 15, thin: 0.95, cast: 0.8, hud: '#2a1c44' } },
  { from: { ...NIGHT, night: true, clouds: 7, thin: 0.8, hud: '#111c40' } },
  { from: { ...LEAVES, clouds: 11, beams: true, thin: 0.9, hud: '#3a2a3c' } },
  { from: { ...FOG, mist: [16, 0.8], mistInk: '#e9ece4', clouds: 3, thin: 1.2, cast: 0.5, hud: '#33474f' }, to: { ...LIFTED, mist: [6, 0.15], mistInk: '#e9ece4', clouds: 11, beams: true, thin: 0.95, cast: 0.95, hud: '#2a434f' } },
  { from: { ...DRIZZLE, clouds: 9, thin: 1.1, cast: 0, hud: '#2c363c' } },
  { from: { ...HARVEST, night: true, clouds: 5, thin: 0.8, hud: '#241a40' } },
  { from: { ...FIRST, snow: 0.5, clouds: 8, thin: 1.1, cast: 0.15, hud: '#333c50' } },
  { from: { ...POWDER, snow: 1, clouds: 11, thin: 0.85, hud: '#1d315c' } },
  { from: { ...BLIZZARD, snow: 1, clouds: 9, thin: 1.1, cast: 0.08, hud: '#22384c' }, to: { ...WHITEOUT, snow: 1, clouds: 0, thin: 1.3, cast: 0, hud: '#22384c' } },
  { from: { ...BLUE, snow: 1, clouds: 11, thin: 0.85, hud: '#1f2860' } },
  { from: { ...POLAR, night: true, snow: 1, clouds: 3, thin: 0.8, ribbons: ['#8df2b6', '#3fbf96', '#7a72d2'], hud: '#0c2438' } },
];

const made = new Map<string, { u: number; sheet: Sheet }>();
/** A day's sheet as far as `u`, 0 to 1, of the way to the storm that gathers for a twister. The last one of each `id` is kept, as this is asked for each frame. */
export function gathered(day: Sheet, id: string, u: number): Sheet {
  if (u <= 0) return day;
  const was = made.get(id);
  if (was?.u === u) return was.sheet;
  const pair = (a: readonly string[], b: readonly string[]) => a.map((c, i) => hex(c, b[i], u)), out: Record<string, unknown> = { ...day };
  for (const k of [...FAMILIES, 'sky', 'sea', 'cloud'] as const) out[k] = pair(day[k], STORM[k]);
  for (const k of ['sun', 'haze', 'foam', 'glint', 'hot'] as const) out[k] = hex(day[k], STORM[k], u);
  out.cast = (day.cast ?? 1) * (1 - u); out.rays = day.rays * (1 - u);
  made.set(id, { u, sheet: out as Sheet });
  return out as Sheet;
}
