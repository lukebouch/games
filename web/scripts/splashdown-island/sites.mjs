// What stands on the island that land.mjs draws, place by place. Each is a piece of a level, and the land is levelled under it unless `pad` is false.
// `on` lets it stand on a road or a walk, `wet` in water, and `deck` puts its foot that high above the sea instead of on the ground. `at` is how high the ground is to be, and `crag` says it is only cut into the crags there. `cave` puts it on the floor of the cave there.
// `room` is ground to keep clear round it without levelling it, as `pad` does with it, and `to` is where a ride goes: an x, a z, and how high the floor is there unless it is the ground.
const site = (piece, x, z, turn = 0, set, more) => ({ piece, x, z, turn, ...(set ? { set } : {}), ...more });
const door = (at = 0, w = 1.7, h = 2.3) => [at, w, 0, h], win = (at = 0, w = 1.5) => [at, w, 1.1, 2.2];

/** Stood here before there were live ones, and now would be right beside them, never moving. They still take up their room while the island is laid out, as everything that grows finds its place round what is there and would all come out elsewhere, and are left out of what is written. */
export const LEFT_OUT = new Set(['chickens 8 -30', 'chickens -170 233', 'cow -20 -40', 'cow -24 -37', 'cow -22 -19.5', 'cow -30 -46', 'beaver -14 26', 'beaver 4 41', 'marmot -206 -66', 'marmot -128 -152']);

/** The Comet runs out along the ocean side of the sands and back behind the boardwalk, each point an x, a height over the hall's floor and a z. */
const COMET = [
  [160, 10, 212], [171, 10, 212], [184, 16, 213], [197, 23, 211], [207, 25, 204], [217, 9, 194], [225, 4, 185], [233, 11, 177], [238.5, 8, 168], [237, 9, 160.5], [231, 10.5, 159], [224.5, 9.5, 164], [218.5, 8, 174], [211, 11, 185], [200, 7, 190.5], [188, 12, 191], [174, 6.5, 190.5],
  [158, 11, 190], [143, 12, 190], [131, 9.5, 193], [123.5, 8.5, 201.5], [128.5, 9, 210.5], [139, 10, 212], [150, 10, 212]];
const AT = [160, 212];
export const COASTER = COMET.map(([x, y, z]) => [x - AT[0], y, z - AT[1]]);

const room = (w, d, turn = 0) => turn % 2 ? [-d / 2, -w / 2, d / 2, w / 2] : [-w / 2, -d / 2, w / 2, d / 2];
/** A zip line from the top of a tower `h` high to a mat somewhere lower, both facing the way it goes. A `floor` is for one that ends on something built. */
const zip = (x, z, turn, h, [X, Z, floor], more) => [site('zip-tower', x, z, turn, { h }, { pad: room(5, 5), to: [X, Z, floor], ...more }), ...(floor === undefined ? [site('zip-landing', X, Z, turn, undefined, { pad: room(4, 6, turn) })] : [])];
/** A dock `l` long, by the point on the shore it runs out from. */
const dock = (x, z, turn, l, boats, deck = 0) => site('boat-dock', x + [0, -1, 0, 1][turn] * l / 2, z + [1, 0, -1, 0][turn] * l / 2, turn, { l, boats }, { pad: false, wet: true, on: true, deck, room: room(10, l, turn) });
const stand = (x, z, turn, c, n = 2) => site('golf-cart-stand', x, z, turn, { c, n }, { pad: room(8, 6, turn) }), shed = (x, z, turn, c) => site('buggy-shed', x, z, turn, { c }, { pad: room(9, 8, turn) });
const palm = (x, z, h) => site('coconut-palm', x, z, 0, { h }), ramp = (x, z, turn, w, h) => site('stunt-ramp', x, z, turn, { w, h }, { pad: room(w, h * 2, turn) });
/** A log building with its sign, and what stands in the lake. */
const park = (sign, x, z, turn, set, more) => site('park-house', x, z, turn, { ...(sign === 'none' ? {} : { sign }), ...set }, more), WET = { pad: false, wet: true };

export const SITES = [
  // ---- Boardwalk Park
  site('boardwalk-gate', 116, 129, 0, undefined, { on: true }), site('ticket-booth', 107, 138), site('ticket-booth', 124, 138, 0, { c: '#1f9e9a' }, { on: true }),
  site('boardwalk-coaster', ...AT, 0, { keys: COASTER }, { pad: [-8, 1, 10, 10], legs: true, on: true }),
  site('ferris-wheel', 239.5, 130.5, 1), site('carousel', 186, 158), site('haunted-mansion', 124, 166, 1), site('giant-slide', 207, 149), site('swing-ride', 142.8, 137), site('bumper-cars', 184, 202),
  site('plaza-fountain', 160, 163),
  site('seaside-hall', 162, 148, 2, { w: 20, d: 14, storeys: 2, c: '#4a8fe0', top: '#e2483d', sign: 'DANCE HALL', inside: 'dance', n: [door(-6, 2.2), win(-2.5), door(2, 2.4), win(6)], s: [win(-7), door(-3.5, 2.2), win(0), door(3.5, 2.2), win(7)], stair: 'e', e: [win(4)], west: [win(-3), win(3)] }),
  site('seaside-hall', 222, 147, 2, { w: 14, d: 10, storeys: 2, c: '#f0a04b', top: '#7a4fb0', sign: 'ARCADE', inside: 'arcade', n: [door(-3), win(2)], s: [win(-5), door(0, 2.6), win(5)], e: [], west: [door(1.5)] }),
  site('seaside-hall', 144, 201.5, 0, { w: 12, d: 8, c: '#8cc7b0', top: '#27406b', sign: 'BOWLING', inside: 'diner', n: [door(-3), door(3)], e: [win()], west: [door()] }),
  site('prize-booth', 179, 139.8, 2, { sign: 'WIN' }), site('prize-booth', 190, 139.5, 2, { sign: 'POP', c: '#1f9e9a' }), site('prize-booth', 227, 134, 2, { sign: 'ICE', c: '#4a8fe0' }),
  site('prize-booth', 170.8, 174, 0, { sign: 'PLAY', c: '#7663e6' }, { on: true }), site('prize-booth', 180.5, 175.5, 0, { sign: 'POP' }), site('prize-booth', 190, 175.5, 0, { sign: 'WIN', c: '#ff972c' }),
  // The pier, with a cafe over the bay.
  site('pleasure-pier', 170, 128, 0, { l: 30, w: 8 }, { pad: false, wet: true, on: true, deck: 1 }), site('pleasure-pier', 170, 98, 0, { l: 16, w: 16 }, { pad: false, wet: true, deck: 1 }),
  site('seaside-hall', 170, 89.5, 0, { w: 11, d: 8, c: '#f58fa6', top: '#1f9e9a', sign: 'CAFE', inside: 'diner', n: [door()], e: [door()], west: [win()] }, { pad: false, wet: true, on: true, deck: 1 }),
  // The beach.
  ...[[134, 224, 2, 0], [150, 222.5, 2, 3], [246, 160, 3, 1]].map(([x, z, t, seed], i) => site('beach-huts', x, z, t, { n: i > 2 ? 3 : 5, seed }, { on: true })),
  ...[[176, 229, 2], [214, 210, 2], [246, 180, 3]].map(([x, z, t]) => site('lifeguard-tower', x, z, t, undefined, { on: true })),
  ...[[124, 231], [131.5, 231.5], [141, 233], [160, 231], [168, 226], [184, 224], [192, 221], [200, 216], [221, 202], [236, 187], [246, 173], [255, 158], [110, 222]].map(([x, z], i) => site('beach-umbrella', x, z, i % 4, i % 3 ? { c: ['#1f9e9a', '#ffc53d', '#4a8fe0'][i % 4 % 3] } : undefined, { on: true })),
  site('boat', 118, 228, 1, { l: 8 }), site('boat', 228, 194, 0, { l: 7, c: '#ffcf3f' }), site('boat', 109, 229, 1, { l: 7, c: '#2f7de0' }), site('food-cart', 150, 158, 0, undefined, { on: true }), site('food-cart', 206, 174, 2, { c: '#ffc53d' }, { on: true }),
  ...[[136, 176, 1], [146, 181, 1], [172, 160, 1], [162, 137.6, 0], [212, 133.5, 0], [251, 112, 1], [156, 180, 0], [168, 186, 0], [116, 146, 1], [132, 146, 1], [250, 128, 1], [218, 128, 0], [122, 117, 0], [107, 124, 1]].map(([x, z, t], i) => site('midway-planter', x, z, t, { w: 4 + i % 3, c: ['#e2483d', '#1f9e9a', '#f58fa6', '#7663e6'][i % 4] }, { on: true })),

  // ---- Main street
  site('seaside-hall', 61.5, 62, 0, { w: 11, d: 9, c: '#8fb87a', top: '#b5402f', sign: 'STORE', inside: 'shop', storeys: 2, n: [door(3), win(-3.4), win(-0.3)], s: [door(0, 2.4), win(-3.6), win(3.6)], e: [win(1)], west: [win(-2), win(2)] }),
  site('seaside-hall', 76, 68, 0, { w: 13, d: 10, storeys: 3, c: '#f0a7b0', top: '#27406b', sign: 'HOTEL', inside: 'hotel', n: [door(-3), win(0.4), win(3.8)], s: [win(-4.4), door(0, 2.4), win(4.4)], e: [win(0)], west: [win(-2), win(2)] }),
  site('seaside-hall', 88.6, 75.5, 0, { w: 10, d: 11, c: '#5a6fc0', top: '#e2483d', sign: 'CINEMA', inside: 'cinema', n: [door(3.9, 1.3)], s: [door(-2.6, 2), door(2.6, 2)], e: [door(3.5)], west: [win(2)] }),
  site('seaside-hall', 60, 88.5, 2, { w: 12, d: 8, c: '#e9d9a6', top: '#1f9e9a', sign: 'DINER', inside: 'diner', n: [door(3.5), win(0), win(-3.5)], e: [win()], west: [door()] }),
  site('seaside-hall', 73.5, 92.5, 2, { w: 9, d: 9, storeys: 2, c: '#c9785a', top: '#27406b', sign: 'BANK', n: [door(-2), win(2)], e: [win(1)], west: [win(-1)], inside: 'hotel', s: [door(0, 2), win(-2.8), win(2.8)] }),
  site('seaside-hall', 84, 102.5, 2, { w: 10, d: 8, roof: 'gable', c: '#76b3c9', top: '#8a4a35', sign: 'TOYS', inside: 'shop', n: [door(2), win(-2)] }),
  site('seaside-hall', 94, 115, 2, { w: 11, d: 8, c: '#d8d2c2', top: '#e2483d', sign: 'GARAGE', n: [door(-3), win(0.2), win(3.4)], s: [door(-2.6, 3, 2.5), win(2.5, 2)], awning: false }),
  site('water-tower', 49, 61.5, 0, { legs: 5, c: '#c9785a' }),
  ...[[69, 79.8, 0, '#6fb7c9'], [86, 91, 1, '#e2674f'], [97, 97, 1, '#e8c25a'], [56, 74.5, 0, '#8fb87a'], [106, 114, 1, '#6fb7c9'], [84, 114, 1, '#f0a7b0'], [48, 72, 0, '#d8d2c2']].map(([x, z, t, c]) => site('station-wagon', x, z, t, { c }, { on: true })),
  site('bunting', 74.6, 81.3, 1, { l: 12 }, { pad: false, y: 5.6, on: true }), site('bunting', 87, 91, 1, { l: 13 }, { pad: false, y: 4.9, on: true }), site('bunting', 60.6, 76.5, 1, { l: 15 }, { pad: false, y: 5, on: true }),
  ...[[84, 85, 0], [66, 99, 0], [56, 70.5, 0]].map(([x, z, t], i) => site('midway-planter', x, z, t, { w: 3.5 + i % 2, c: ['#e2483d', '#f58fa6'][i % 2] }, { on: true })),

  // ---- The ball field
  site('backstop', 43, -3, 3, undefined, { on: true }), site('dugout', 59, 2.2, 2), site('dugout', 37.8, -18, 3, { c: '#27406b' }), site('grandstand', 29, -20, 3), site('scoreboard', 66, -49, 0), site('prize-booth', 33, -4, 3, { sign: 'POP' }),
  ...[[54, -33, 0], [73, -25, 1], [63, -16, 1]].map(([x, z, t]) => site('pipe', x, z, t, { l: 6, c: '#e8dfc8' })), ...[[48, -40, 0], [82, -36, 1], [77, -12, 1], [70, 2, 0]].map(([x, z, t]) => site('hedge', x, z, t, { w: 6, d: 1.2, h: 1.3 })),

  // ---- Mirror Lake: the mess hall and cabins of the summer camp in the pines, and the boathouse standing in the water
  park('MESS HALL', -70, -71.5, 0, { w: 16, d: 10, porch: 's', chimney: 'w', fire: true, inside: 'mess', s: [door(-4.5, 1.8), win(-1.5), win(1.5), door(4.5, 1.8)], n: [door(-4), win(1), win(5)], e: [win(-2), win(2)], west: [win(3)] }),
  park('CABIN', -46.5, -50.5, 0, { porch: 's', chimney: 'n', inside: 'bunks', west: [door()], n: [] }), park('CABIN', -57.5, -59, 0, { porch: 's', inside: 'bunks', e: [door()], n: [win()] }), park('CABIN', -40, -27, 1, { porch: 's', inside: 'bunks', w: 7.5, e: [door()], n: [win()] }, { on: true }),
  ...[[-54, -42], [-62, -42]].map(([x, z]) => site('jetty', x, z, 0, { l: 17, w: 8, h: 2.5, ladder: false }, { ...WET, on: true, deck: 8.05 })), site('jetty', -60, -25, 0, { l: 12, w: 3, h: 2.5 }, { ...WET, deck: 8.05 }),
  park('CANOES', -57, -35.2, 0, { w: 10, d: 7.5, storeys: 2, balcony: true, inside: 'canoes', s: [door(-1, 3, 2.5)], n: [door(0, 2.4)], e: [win()], west: [win()], chimney: 'none', stair: 'e' }, { ...WET, on: true, deck: 10.55 }),
  ...[[-86, -52, 0, 14], [-72, 14, 2, 14], [-89.5, -10, 3, 8], [-150, 6, 3, 10]].map(([x, z, t, l]) => site('jetty', x, z, t, { l, w: 2.6, h: 2.5 }, { ...WET, on: true, deck: 8.05 })),
  // The camp fire on the beach, the archery ground, and the cabins and tents over the water.
  site('campfire', -78, -53.5, 0, undefined, { on: true }), site('fallen-log', -78, -56.4, 0, { l: 4 }, { on: true }), site('fallen-log', -74.6, -54, 1, { l: 3 }, { on: true }), site('fallen-log', -81.6, -54, 1, { l: 3 }, { on: true }),
  ...[-92, -97, -102].map(x => site('archery-target', x, -72)), site('hedge', -97, -58.5, 0, { w: 6, d: 1.2, h: 1.3 }),
  park('CABIN', -62, 23, 2, { porch: 's', inside: 'bunks', e: [door()], n: [win()] }), park('CABIN', -80, 21, 2, { porch: 's', inside: 'bunks', west: [door()], n: [win()] }), park('WASH HOUSE', -71, 23, 2, { w: 6, d: 5, s: [door(-1.4)], n: [door(1.4)] }),
  ...[[-92, 20, 0], [-99, 21.5, 0], [-54, 20, 1]].map(([x, z, t]) => site('canvas-tent', x, z, t)),
  park('none', -105, -10, 0, { w: 7, d: 6, porch: 's', chimney: 'w', fire: true, inside: 'lounge', n: [door(1.5)], s: [door(-1)], e: [win()], west: [] }),
  ...[[-50, -34, 1, '#1f7d78'], [-68, -48, 0, '#c2432f'], [-92, -54, 0, '#e8b53a'], [-97, -54.5, 0, '#3b5f8f'], [-86, 14, 0, '#c2432f'], [-98, -17, 0, '#1f7d78']].map(([x, z, t, c]) => site('canoe', x, z, t, { c }, { on: true, wet: true, pad: false })),
  ...[[-66, -61.4, 0], [-60, -51.5, 1], [-50, -57, 0], [-106, 20, 1]].map(([x, z, t]) => site('picnic-table', x, z, t, undefined, { on: true })),
  site('park-sign', -40, -40, 1, { name: 'MIRROR LAKE' }, { on: true }), site('park-sign', -88, 27, 0, { name: 'MIRROR LAKE' }, { on: true }),

  // ---- Thunder Peaks: the great lodge at the snow line, over the fall
  site('great-lodge', -184, -151, 0, undefined, { at: 27 }), park('STORE', -161, -147, 0, { w: 8, d: 6.5, storeys: 2, inside: 'workshop', chimney: 'e', porch: 's', n: [door(-2)], west: [win()], stair: 'w' }),
  park('CABIN', -131, -140, 0, { inside: 'bunks', porch: 's', chimney: 'n', n: [], e: [door()] }, { at: 24.5 }), park('CABIN', -180, -178, 0, { w: 9, d: 7, inside: 'lounge', porch: 's', chimney: 'w', fire: true, n: [door(2)], e: [win()], west: [] }),
  site('park-sign', -158, -162.5, 0, { name: 'THUNDER PEAKS' }), site('log-pile', -156, -169), site('snowman', -190, -136, 0, undefined, { pad: false, on: true }), site('sledge', -176, -135, 0, undefined, { pad: false, on: true }),
  // The fire lookout, and the watchman's cabin
  site('park-lookout', -244, -65, 0, { h: 11 }), park('CABIN', -243, -54, 0, { w: 7, d: 6, inside: 'office', n: [door(-1)], e: [door()], west: [win()], s: [win()], chimney: 'none' }), site('log-pile', -248, -73, 0), site('park-sign', -232, -52, 0, { name: 'FIRE LOOKOUT' }, { on: true }),
  // ---- The old mine: its mouth, where the rails begin, the mill, the headframe and the assay office
  site('mine-mouth', -14, 212, 2, { l: 16 }), site('mine-headframe', -20.5, 208, 2), park('MILL', -30, 209.5, 0, { w: 11, d: 8, storeys: 2, balcony: true, inside: 'workshop', n: [door(2.5)], s: [door(-1, 2.4)], e: [win()], west: [win()], stair: 'e' }),
  park('ASSAY', -30, 225, 0, { w: 7, d: 6, porch: 's', inside: 'office', n: [door(1.4)], e: [win()], west: [win()] }), ...[[-13.5, 206, 1], [-11, 193, 1], [-17, 203.5, 0]].map(([x, z, t]) => site('mine-cart', x, z, t, undefined, { on: true })), site('barrel-store', -37, 218), site('crate-stack', -24.5, 217.5), site('park-sign', -4, 200, 0, { name: 'OLD MINE' }),

  // ---- Lighthouse Point: the light, its keeper's house, and a boat shed
  site('lighthouse', 289, 19, 0, { storeys: 4 }), park('KEEPER', 272, 21, 0, { w: 10, d: 7.5, storeys: 2, porch: 's', chimney: 'e', fire: true, inside: 'lounge', n: [door(-2)], s: [door(-1)], e: [], west: [win()], stair: 'w' }),
  park('STORE', 288, 2, 1, { w: 7, d: 6, inside: 'workshop', n: [door()], porch: 's' }), site('park-sign', 266, 4, 1, { name: 'LIGHTHOUSE POINT' }), site('lobster-pots', 282, 27), site('boat', 281, 32, 1, { l: 6 }), site('picnic-table', 296, 9), site('hedge', 281.5, 15, 1, { w: 5, d: 1.2, h: 1.3 }), site('station-wagon', 275, 9, 1, { c: '#6fb7c9' }, { on: true }),
  // ---- The ranger station
  park('RANGER', -37, 57.5, 0, { w: 10, d: 8, storeys: 2, roof: 'flat', porch: 's', inside: 'office', chimney: 'w', at: 2.5, n: [door(3)], e: [win(2)], west: [], stair: 'e' }), park('MUSEUM', -21, 73, 3, { w: 10, d: 7, porch: 's', inside: 'lounge', n: [door(-2)], e: [win()], west: [win()] }),
  site('station-wagon', -27, 62, 0, { c: '#4f8a5b' }), site('park-sign', -20, 57, 0, { name: 'RANGER STATION' }, { on: true }), site('picnic-table', -45, 69), site('log-pile', -46, 57, 1),
  // ---- The campground
  ...[[4, -72, 0, '#e9dcb8'], [13, -82, 0, '#d98c4a'], [4, -84, 1, '#8fb87a']].map(([x, z, t, c]) => site('canvas-tent', x, z, t, { c })), site('camper-trailer', 27, -83, 0), site('camper-trailer', 36, -74, 3, { c: '#e2674f' }), site('camper-trailer', 13, -66, 0, { c: '#e8b53a' }),
  park('WASH HOUSE', 23, -73, 0, { w: 7, d: 5, s: [door(-1.5)], n: [door(1.5)], e: [win()], west: [win()] }), site('campfire', 11, -74), site('fallen-log', 11, -76.6, 0, { l: 4 }), site('fallen-log', 14, -74, 1, { l: 3 }), ...[[18, -79, 0], [32, -66, 1], [-3, -77, 1]].map(([x, z, t]) => site('picnic-table', x, z, t)), site('station-wagon', 27, -67, 0, { c: '#e8c25a' }), site('park-sign', 18, -61, 0, { name: 'CAMPGROUND' }, { on: true }),
  // ---- The covered bridge's sign, and the wreck
  site('park-sign', 43, 48, 1, { name: 'COVERED BRIDGE' }, { on: true }), site('steamer-wreck', -282, 166, 0, undefined, { on: true, pad: [-13, -4.5, 13, 4.5] }), site('barrel-store', -272, 172), site('crate-stack', -289, 174),

  // ---- What the parks themselves have
  // Granite Valley: climbers' huts under the walls.
  park('CABIN', -167, -106, 3, { inside: 'bunks', porch: 's', e: [door()], n: [win()] }), park('CABIN', -138, -77, 1, { w: 9, d: 7, inside: 'lounge', porch: 's', chimney: 'n', fire: true, n: [], e: [door()], west: [win()] }), ...[[-168, -92, 1, '#d98c4a'], [-166, -72, 0, '#e9dcb8'], [-136, -90, 1, '#8fb87a']].map(([x, z, t, c]) => site('canvas-tent', x, z, t, { c })), site('picnic-table', -168, -80, 0), site('park-sign', -164, -58, 0, { name: 'GRANITE VALLEY' }),
  // Giant Grove: a museum among the trunks.
  park('MUSEUM', -196, 24, 1, { w: 11, d: 8, storeys: 2, balcony: true, inside: 'lounge', n: [door(-2)], s: [door(1, 2.2)], e: [win()], west: [win()], stair: 'e' }), park('CABIN', -232, 26, 3, { inside: 'bunks', porch: 's', e: [door()], n: [win()] }), site('park-sign', -186, -3, 1, { name: 'GIANT GROVE' }), site('picnic-table', -204, 27, 1), site('picnic-table', -212, -4, 0),
  // Geyser Basin: a bath house by the hot pools.
  park('WASH HOUSE', -92, 40, 0, { w: 12, d: 7, porch: 's', inside: 'none', n: [door(-3)], s: [door(3), win(-3)], e: [win()], west: [win()] }), park('OFFICE', -123, 52, 3, { w: 8, d: 6.5, storeys: 2, inside: 'office', n: [door(2)], e: [win()], west: [win()] }), park('CABIN', -70, 74, 0, { inside: 'bunks', porch: 's', n: [win()], e: [door()] }), site('park-sign', -109, 40.5, 0, { name: 'GEYSER BASIN' }), site('picnic-table', -112, 48, 0), site('picnic-table', -106, 72, 0),
  // Red Canyon: a trading post on the rim, and cabins down by the creek.
  park('STORE', 6, 98, 2, { w: 11, d: 8, storeys: 2, roof: 'flat', inside: 'workshop', porch: 's', n: [door(-3)], e: [win()], west: [win()], stair: 'e' }), park('CABIN', -36, 119.5, 0, { inside: 'bunks', porch: 's', n: [win()], e: [door()] }), park('CABIN', 32, 148, 2, { w: 9, d: 7, inside: 'lounge', porch: 's', n: [door(2)], e: [win()], west: [win()] }), park('OFFICE', -49, 144, 2, { inside: 'office', w: 8, d: 6, n: [win()], e: [door()] }), site('canvas-tent', -14, 152, 0, { c: '#d98c4a' }), site('canvas-tent', -72, 142, 1), site('park-sign', 26, 86, 0, { name: 'RED CANYON' }),
  // ---- The north shore, along a dirt track through the pines: the aeroplane, the observatory, and the old fort on its cliff
  site('crashed-plane', 48, -145), site('observatory', 12, -173), site('sea-fort', 28, -207, 0, undefined, { at: 13 }), site('park-sign', 35, -186, 0, { name: 'SEA FORT' }, { on: true }), site('park-sign', 24, -160, 0, { name: 'OBSERVATORY' }, { on: true }), site('broken-tower', -38, -228), site('turf-hut', -74, -236), ...[[-84, -243, 'red', 5.5, 3], [-90, -238, 'blue', 4, 9], [-80, -227, 'gold', 4.5, 14], [-66, -244, 'red', 4, 21], [-93, -247, 'red', 6, 5], [-70, -226, 'blue', 5, 31]].map(([x, z, c, h, seed]) => site('giant-mushrooms', x, z, seed % 4, { c, h, seed }, { pad: false })),
  site('balloon-wreck', -16, -128, 1), site('hunting-blind', 4, -112), site('swing-tree', -34, -88), park('none', -38, -128, 0, { w: 7.5, d: 6, porch: 's', chimney: 'w', fire: true, inside: 'lounge', n: [win()], e: [door()] }), site('vegetable-patch', -30, -132, 0, { look: 'pumpkins' }), site('hollow-log', 60, -114, 1, { l: 12, seed: 4 }), site('totem-pole', 40, -61.5, 0, { seed: 2 }, { on: true }), site('phone-box', 23, -60, 0, undefined, { on: true }),
  // Fern Gorge, and the ring of stones its ivy hides the way to.
  site('standing-stones', 113, -158, 0, undefined, { pad: [-9, -8, 8, 8] }), site('log-bridge', 72.5, -157, 0, { l: 16, w: 2.5 }, { pad: false, deck: 11.5, wet: true }), site('log-bridge', 88, -174, 0, { l: 16, w: 2.5 }, { pad: false, deck: 9.5, wet: true }), site('park-sign', 87, -126, 0, { name: 'FERN GORGE' }), site('radio-mast', 134, -182), park('OFFICE', 125, -176, 0, { w: 7, d: 6, inside: 'office', n: [win()], e: [door()], west: [win()], chimney: 'none' }),
  // ---- The roadside over the bay: a dinosaur, somewhere to stop for the night and somewhere to fill up
  site('dinosaur', 124, -131), site('motor-court', 92, -115.5), site('gas-station', 151, -127.5), site('road-billboard', 104, -101, 3, { of: 'dinosaur' }), site('road-billboard', 176, -121, 0, { of: 'beach' }), site('phone-box', 140, -119), site('station-wagon', 162, -122, 0, { c: '#e2674f' }), site('school-bus', 224, -64, 1), site('whale-bones', 151, -96, 0, undefined, { on: true, pad: false }), site('lifeguard-tower', 128, -92, 2), site('boat', 172, -98, 0, { l: 7, c: '#1f9e9a' }), site('boat', 114, -66, 1, { l: 6, c: '#ffcf3f' }),
  ...[[136, -96, '#ffc53d'], [164, -99, '#1f9e9a'], [118, -76, '#e2483d'], [110, -56, '#4a8fe0'], [181, -100, '#f58fa6']].map(([x, z, c]) => site('beach-umbrella', x, z, 0, { c }, { on: true })),
  // ---- The maple woods: a sawmill, a chapel with its graves, and the guns that watched the sound
  site('sawmill', 170, -152), site('park-sign', 184, -139, 0, { name: 'SAWMILL' }), site('chapel', 206, -150, 0, { look: 'church' }), site('graves', 194, -146), site('graves', 194, -153), site('open-grave', 197, -139), site('gun-battery', 236, -150), site('hunting-blind', 212, -141, 2), park('CABIN', 146, -168, 1, { inside: 'bunks', porch: 's', n: [win()], e: [door()] }), site('swing-tree', 154, -142, 0, { c: 'red' }), site('log-pile', 153, -146, 1), site('hollow-log', 212, -166, 0, { l: 10, seed: 9 }),
  // The headland's old orchard, and what is in the spruces along the lighthouse road
  ...[-56, -49, -42].flatMap(z => [231, 238].map(x => site('apple-tree', x + (z & 1) * 1.5, z, 0, { k: 1.3 }))), site('beehives', 244, -46), site('hay-barn', 236, -31), site('hand-cart', 230, -37), site('canvas-tent', 279, -54, 0, { c: '#d98c4a' }), site('campfire', 283, -50), site('totem-pole', 290, -26, 3, { seed: 5 }), site('cave-knoll', 284, -34, 1),
  // ---- Smugglers' Cove: a wreck on the sand, a yellow submarine, and a way into the hill through a skull
  site('skull-rock', -138, -213, 1, undefined, { at: 1.5, pad: [-4, -9.2, 4, 9.2] }), site('pirate-wreck', -167, -215, 0, undefined, { on: true, wet: true, pad: [-7, -13, 7, 16] }), site('submarine', -149, -228, 0, undefined, { wet: true, pad: false, deck: -0.9 }), site('campfire', -154, -211), site('barrel-store', -157, -206), site('crate-stack', -147, -215), site('treasure-chest', -114, -221, 0, undefined, { cave: true }), site('hunting-blind', -186, -212, 1), site('igloo', -190, -127),
  // ---- The west shore: a temple the forest has taken back
  site('lost-temple', -277, -142), site('park-sign', -267, -114, 0, { name: 'LOST TEMPLE' }), site('totem-pole', -270, -121, 0, { seed: 1 }), site('totem-pole', -279, -118, 0, { seed: 7 }), park('none', -276, -74, 1, { w: 7, d: 6, porch: 's', chimney: 'n', inside: 'bunks', e: [door()] }), site('hollow-log', -272, -62, 1, { l: 13, seed: 12 }), site('turf-hut', -256, -30, 1), site('broken-tower', -262, -176, 1),
  // Giant Grove: a walk from tree to tree
  site('canopy-walk', -242, -4, 0, { keys: [[0, 0], [0, 24], [0, 48], [22, 48], [44, 48]], ladders: [[0, 0], [44, 48]] }, { pad: false, deck: 19, keep: [[2.9, -6, 2.2], [46.9, 54, 2.2]] }), site('treehouse', -216, -36, 0), site('hunting-blind', -262, 34, 3), site('hollow-log', -234, -34, 0, { l: 12, seed: 2 }),
  // The wood south of it, down to the west cove
  site('broken-tower', -222, 62, 2), site('school-bus', -150, 58, 2, { c: '#7fae8c' }), site('swing-tree', -164, 78), park('CABIN', -190, 74, 2, { w: 8, d: 6.5, porch: 's', chimney: 'w', fire: true, inside: 'lounge', n: [door()], e: [win()] }), site('balloon-wreck', -252, 58, 0, { c: '#347ad9', c2: '#ffffff' }), site('hunting-blind', -119, 84, 1),
  // ---- Harvest Farm, in the meadows between the lake and the river
  site('red-barn', -12, -28), site('silo', -22.5, -29), site('corn-maze', 8, -6, 0, { nx: 7, nz: 5 }, { pad: [-16, -12, 16, 16] }), site('tractor', 4, -22), site('hand-cart', 9, -24, 0, { load: 'apples' }), site('cottage', 14, -36, 2, { walls: '#f3ead2', top: '#b5402f', storeys: 2 }), site('vegetable-patch', 21, -33, 0, { look: 'greens' }), site('vegetable-patch', 21, -37.5, 0, { look: 'pumpkins' }), site('castle-well', 6, -34), site('scarecrow', 24.5, 11), site('chickens', 8, -30), ...[[-20, -40, 0, 'grazing'], [-24, -37, 1, 'lying'], [-22, -19.5, 3, 'standing']].map(([x, z, t, pose]) => site('cow', x, z, t, { pose, coat: 'spotted' })), ...[[-21, -12], [-25, -8], [-18, -6]].map(([x, z], i) => site('haystack', x, z, i, i % 2 ? { look: 'stooks' } : undefined)), site('split-rail-fence', -28, -14, 1), site('split-rail-fence', -28, -25, 1), site('park-sign', -3, -47.5, 0, { name: 'HARVEST FARM' }, { on: true }),
  // The swamp in the river's old bend: a trapper's house on stilts, and planks to it
  site('stilt-house', 11, 29, 0, { c: '#7f6a4c', roof: '#5d6b46', look: 'home', ladder: 'e' }, { pad: false, wet: true, deck: 3.2 }), site('plank-walk', 29, 16, 0, { keys: [[0, 0], [-7, 0], [-7, 9], [-13, 9], [-13, 4.5]], w: 1.8, rail: 'none' }, { pad: false, wet: true, on: true, deck: 2.4 }), site('plank-walk', 11, 36, 0, { keys: [[0, 0], [0, 3], [-10, 3], [-10, -10]], w: 1.8, rail: 'none' }, { pad: false, wet: true, deck: 2.4 }),
  // ---- Dry Gulch, which went when the gold did, by the railroad; and the houses in the canyon wall, older than any of it
  site('saloon', 0, 177.5), site('frontier-office', 14, 194, 2, { look: 'sheriff' }), site('frontier-shop', 1, 194.5, 2), site('wagon', 12, 184, 0, { load: 'canvas' }), site('horse-trough', -7.5, 187), site('hitching-rail', -3, 186.6, 0, { l: 4 }), site('windmill-pump', 9.5, 177.5), site('open-grave', 24.5, 191, 1), site('barrel-store', -6.5, 191), site('park-sign', 27, 196, 0, { name: 'DRY GULCH' }, { on: true }),
  site('cliff-houses', 4, 121, 0, undefined, { at: 6 }), site('ore-train', -12, 141, 1, undefined, { pad: false, on: true, deck: 17.6, wet: true }), site('bone-dig', 57, 134, 0), site('prospector-tent', 48, 124, 1), site('sluice-box', -45, 153, 0), site('road-billboard', -10, -62.5, 0, { of: 'peaks' }), site('road-billboard', 6, 55, 2, { of: 'canyon' }), site('road-billboard', -128, 47, 0, { of: 'peaks' }), site('road-billboard', 256, -37, 1, { of: 'beach' }), site('windmill-pump', -30, 88, 0, { look: 'claim' }), site('wagon', -46, 182, 0, { load: 'ore' }), site('cave-mesa', -132, 176, 0),
  // ---- The fishing village, on stilts over the west cove
  ...[[205, [[0, 0], [0, 34]], 2.6], [214, [[-1.3, 0], [-21, 0]], 2], [230, [[1.3, 0], [21, 0]], 2]].map(([z, keys, w]) => site('plank-walk', -95, z, 0, { keys, w, rail: 'none' }, { pad: false, wet: true, on: true, deck: 0.9 })),
  ...[[-100.8, 222, 0, '#c9785a', '#5f7f8c', 'home'], [-89.2, 218, 2, '#e0b04c', '#4f6b5a', 'store'], [-92, 243.5, 2, '#d9705c', '#54606e', 'fish'], [-112, 219.5, 2, '#5f93a8', '#8a4a35', 'fish'], [-108, 208.5, 0, '#d8d2c2', '#b5402f', 'store'], [-75, 235.5, 2, '#7fa86a', '#5f7f8c', 'home'], [-79, 224.5, 0, '#f0a7b0', '#4a6f8a', 'fish']].map(([x, z, t, c, roof, look]) => site('stilt-house', x, z, t, { c, roof, look, ladder: 'none' }, { pad: false, wet: true, on: true, deck: 0.9 })),
  site('fish-auction', -79, 200, 0, undefined, { wet: true }), site('lobster-pots', -90, 201), site('lobster-pots', -101, 201), site('crate-stack', -69, 202), site('boat', -119, 209, 0, { l: 7, c: '#2f7de0' }), site('boat', -63, 206, 1, { l: 6, c: '#ffcf3f' }), site('boat', -67, 219, 1, { l: 7, c: '#ac4429' }, { wet: true, pad: false }), site('park-sign', -88, 189.5, 0, { name: 'STILT TOWN' }, { on: true }),
  // ---- The southwest downs: a maze with roses in the middle, a windmill over tulips, and a cottage
  site('hedge-maze', -198, 226), site('windmill', -166, 224), site('tulip-rows', -178, 208.5, 0, { w: 16, d: 8, seed: 1 }), site('tulip-rows', -160, 208, 0, { w: 14, d: 8, seed: 4 }), site('cottage', -176, 240, 0, { walls: '#f7e7d2', top: '#3f6f86' }), site('vegetable-patch', -168, 241), site('beehives', -184, 242), site('hay-bale', -156, 226), site('swing-tree', -152, 236), site('park-sign', -186, 208, 0, { name: 'THE MAZE' }), site('phone-box', -171, 188, 0, undefined, { on: true }), ...[[-216, 222], [-214, 234], [-206, 210], [-222, 212]].map(([x, z], i) => site('sakura', x, z, i)),
  // ---- South of town: the mansion's graveyard, and a field where something came down
  site('graves', 98, 160), site('graves', 98, 168, 2), site('graves', 107, 164), site('open-grave', 107, 172), site('wayside-chapel', 98, 176.5), site('flying-saucer', 58, 238), site('wheat-field', 40, 232), site('wheat-field', 76, 226), site('scarecrow', 44, 226), site('tractor', 34, 240, 1, { c: '#c9502f' }), site('broken-tower', 84, 150, 1), site('camper-trailer', 86, 128, 1, { c: '#e8b53a' }), site('picnic-table', 80, 122),

  // ---- Who lives here
  ...[['goat', 46, 108, 1], ['goat', -66, 104, 3], ['goat', 12, 108, 0], ['ibex', -212, -122, 1], ['ibex', -84, -148, 0], ['beaver', -14, 26, 1], ['beaver', 4, 41, 0], ['marmot', -206, -66, 0], ['marmot', -128, -152, 1], ['chickens', -170, 233, 0]].map(([piece, x, z, t]) => site(piece, x, z, t, undefined, { pad: false, on: true, wet: true })),
  ...[[-184, 232, 'grazing'], [-160, 236, 'grazing'], [-157, 218, 'lying'], [-188, 238, 'lamb'], [26, 238, 'grazing'], [30, 230, 'lying'], [90, 142, 'grazing']].map(([x, z, look], i) => site('sheep', x, z, i % 4, { look }, { pad: false, on: true })), ...[[214, -40, 'grazing'], [248, -52, 'standing'], [-30, -46, 'grazing']].map(([x, z, pose], i) => site('cow', x, z, i, { pose, coat: i ? 'brown' : 'grey' }, { pad: false, on: true })),
  // The golden duck's ducklings got a long way from home. Nobody has found them all.
  ...[[36, 192, 'plain'], [22, -214, 'helmet'], [-28, 214, 'miner'], [-277, -142, 'crown'], [-149, -205, 'sailor'], [-198, 226, 'garland'], [60, 86.5, 'baker'], [14, -166, 'plain']].map(([x, z, look], i) => site('duckling', x, z, i % 4, { look }, { pad: false, on: true })),

  // ---- Boats, so that there is one near wherever anybody comes down to the shore, and pedalos on the lake
  dock(95, 44, 3, 24, 'mixed'), dock(152, -92, 0, 24, 'speedboat'), dock(256, 13, 1, 16, 'mixed'), dock(-139, -232, 2, 16, 'sub'), dock(-215, 175, 2, 24, 'mixed'), dock(110, -184, 2, 16, 'jetskis'), dock(-60, 212, 0, 20, 'jetskis'), dock(206, 121, 2, 20, 'pedalos'), dock(-120, 24, 2, 16, 'pedalos', 10),
  // Golf carts where people land, each beside a road one can climb, and buggies where it is rough or sandy
  stand(5, -62, 0, 'green'), stand(100, 135, 2, 'red', 3), stand(283, -9, 1, 'blue'), stand(-72, 38, 3, 'green'), stand(-14, 46, 0, 'blue'), stand(167, -128, 0, 'red'),
  shed(68, 150, 0, 'red'), shed(-18, 187, 0, 'blue'), shed(98, 225, 0, 'green'), shed(-221, 190, 3, 'red'), shed(20, -139, 3, 'green'),
  ramp(14, 205, 1, 5, 2), ramp(-24, 137, 1, 5, 2), ramp(-151, 197, 3, 5, 2), site('stunt-ramp', 262, 140, 1, { w: 6, h: 3 }, { pad: room(6, 6, 1), on: true }),
  // One for a jet ski, over the blue hole, and one across the shallows behind Stilt Town
  site('stunt-ramp', 266, -231, 1, { w: 7, h: 4 }, { pad: false, wet: true, deck: -2, room: room(7, 8, 1) }), site('stunt-ramp', -124, 226, 2, { w: 7, h: 4 }, { pad: false, wet: true, deck: -2, room: room(7, 8) }),
  site('balloon-field', 36, -36, 0, undefined, { pad: room(14, 14) }), site('balloon-field', -160, 176, 0, undefined, { pad: room(14, 14) }),

  // ---- Zip lines, from every high place down to somewhere worth going
  ...zip(-211, -166, 3, 6, [-113, -110], { at: 61, crag: true }), ...zip(-94, -177, 0, 8, [-82, -68], { at: 48, crag: true }), ...zip(-105, -85, 3, 11.5, [10, 16], { at: 40, crag: true }), ...zip(-232, -67, 3, 11, [-168, -4]), ...zip(268, 13.5, 0, 16, [244, 94]), ...zip(-238, 53, 0, 14, [-283, 157]), ...zip(12, 229, 3, 6, [108, 216]), ...zip(50, -202, 3, 12, [105, -247]), ...zip(-265, -160, 2, 14, [-297, -233]), ...zip(-58, 97, 1, 8, [-100, 137]),
  // Where the rig's own line comes down, on the beach by the park
  site('zip-landing', 232, 199, 1, undefined, { pad: room(4, 6, 1) }),
  // The cable car, from the lake over the tall fall to the pass, and on over the lodge's roof to the top
  site('cable-station', -153, -44, 0, { h: 3 }, { pad: room(10, 10), to: [-145, -144] }), site('cable-station', -145, -144, 0, { h: 3 }, { pad: room(10, 10), to: [-213, -152] }), site('cable-station', -213, -151, 1, { h: 0.5 }, { pad: room(10, 10), at: 57, crag: true, to: [-145, -144] }),
  // Cannons, three at the park and one on the castaway's islet for getting home
  site('circus-cannon', 135, 184, 1, undefined, { pad: room(5, 7, 1), to: [26, 173] }), site('circus-cannon', 199, 175, 2, undefined, { pad: room(5, 7, 2), to: [287, -26] }), site('circus-cannon', 217, 160, 1, undefined, { pad: room(5, 7, 1), to: [-14, -12] }), site('circus-cannon', 126, -254, 0, undefined, { pad: room(5, 7), to: [94, -147] }),
  // What throws people up again
  ...[[-83, -236, 9], [-65, -233, 11], [-79, -247, 9], [-98, -234, 14], [90, -148, 12]].map(([x, z, up], i) => site('bounce-mushroom', x, z, 0, { up, seed: 3 + i * 7 }, { pad: room(5, 5) })), site('launch-geyser', -96, 65, 0, { up: 50 }, { pad: room(6, 6) }),

  // ---- The islets. One where X marks the spot,
  site('treasure-heap', -297, -248, 0, { r: 2, seed: 4 }), site('barrel-store', -306, -242), palm(-307, -237, 7), palm(-291, -248, 6), palm(-305, -251, 5.5), palm(-290.5, -239, 7.5),
  // one where somebody waited for a ship,
  site('castaway-camp', 111, -257, 0, { seed: 2 }, { pad: room(12, 10) }), palm(101, -259, 6.5), palm(120, -262, 7), palm(115, -246, 5.5), palm(131, -260, 6), palm(100.5, -252, 7.5),
  // one with a shrine between grey stones that looks out to the open sea,
  site('hidden-shrine', -299, 113, 1, { look: 'jungle' }, { pad: room(9, 9) }),
  // a bar of sand with a boat left high and dry, and a snowman who came for the sun,
  site('boat', 300.5, 148, 0, { l: 8, c: '#2f7de0' }), site('beach-umbrella', 301.5, 155, 0, { c: '#ffc53d' }), site('snowman', 299, 156, 1), site('camp-cooler', 298, 158, 1),
  // and one with a single palm.
  palm(206, 263.5, 8), site('fishing-spot', 203, 267, 0, undefined, { pad: false, wet: true, on: true }),

  // ---- Small things for whoever goes and looks
  site('rocking-chair', -97, -182, 1, undefined, { pad: [-1.5, -1.5, 1.5, 1.5], crag: true }), site('alphorn', -109, -101, 2, undefined, { pad: [-2.5, -1.5, 2.5, 1.5] }), site('summit-cross', -121, -101), site('crystal-outcrop', -170, 66),
  ...[['bedroll', -152, -146, 1], ['lantern', -150.3, -147, 0], ['bookshelf', -147, -153, 0], ['table', 6, 227, 0], ['lantern', 6, 228.6, 0]].map(([piece, x, z, t]) => site(piece, x, z, t, undefined, { cave: true, pad: false, on: true })),
  site('sheep', -119, 209, 0, { look: 'lying' }, { pad: false, on: true, wet: true, deck: 1.4 }),
];

/** Something to drive that waits by itself, where no dock is: what, an x, a z and the way it points in quarter turns. */
export const LOOSE = [['jetski', -283, -243, 0], ['speedboat', -300, -224, 2], ['jetski', 290, 152, 3], ['jetski', 268.5, 240, 1], ['speedboat', 284, 256, 1], ['jetski', 121, -238, 1], ['jetski', 198, 262, 2]];
