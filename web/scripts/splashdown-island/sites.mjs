// What stands on the island that land.mjs draws, place by place. Each is a piece of a level, and the land is levelled under it unless `pad` is false.
// `on` lets it stand on a road or a walk, `wet` in water, and `deck` puts its foot that high above the sea instead of on the ground.
const site = (piece, x, z, turn = 0, set, more) => ({ piece, x, z, turn, ...(set ? { set } : {}), ...more });
const door = (at = 0, w = 1.7, h = 2.3) => [at, w, 0, h], win = (at = 0, w = 1.5) => [at, w, 1.1, 2.2];

/** The Comet runs out along the ocean side of the sands and back behind the boardwalk, each point an x, a height over the hall's floor and a z. */
const COMET = [
  [160, 10, 212], [171, 10, 212], [184, 16, 213], [197, 23, 211], [207, 25, 204], [217, 9, 194], [225, 4, 185], [233, 11, 177], [238.5, 8, 168], [237, 9, 160.5], [231, 10.5, 159], [224.5, 9.5, 164], [218.5, 8, 174], [211, 11, 185], [200, 7, 190.5], [188, 12, 191], [174, 6.5, 190.5],
  [158, 11, 190], [143, 12, 190], [131, 9.5, 193], [123.5, 8.5, 201.5], [128.5, 9, 210.5], [139, 10, 212], [150, 10, 212]];
const AT = [160, 212];
export const COASTER = COMET.map(([x, y, z]) => [x - AT[0], y, z - AT[1]]);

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
  ...[[134, 224, 2, 0], [150, 227, 2, 3], [246, 160, 3, 1]].map(([x, z, t, seed], i) => site('beach-huts', x, z, t, { n: i > 2 ? 3 : 5, seed }, { on: true })),
  ...[[176, 229, 2], [214, 210, 2], [246, 180, 3]].map(([x, z, t]) => site('lifeguard-tower', x, z, t, undefined, { on: true })),
  ...[[124, 231], [131.5, 231.5], [141, 233], [160, 231], [168, 226], [184, 224], [192, 221], [200, 216], [221, 202], [236, 187], [246, 173], [255, 158], [110, 222]].map(([x, z], i) => site('beach-umbrella', x, z, i % 4, i % 3 ? { c: ['#1f9e9a', '#ffc53d', '#4a8fe0'][i % 4 % 3] } : undefined, { on: true })),
  site('boat', 118, 228, 1, { l: 8 }), site('boat', 228, 194, 0, { l: 7, c: '#ffcf3f' }), site('boat', 104, 226, 0, { l: 7, c: '#2f7de0' }), site('food-cart', 150, 158, 0, undefined, { on: true }), site('food-cart', 206, 174, 2, { c: '#ffc53d' }, { on: true }),
  ...[[136, 176, 1], [146, 181, 1], [172, 160, 1], [165, 137.6, 0], [212, 133.5, 0], [251, 112, 1], [156, 180, 0], [168, 186, 0], [116, 146, 1], [132, 146, 1], [250, 128, 1], [218, 128, 0], [122, 117, 0], [104, 124, 1]].map(([x, z, t], i) => site('midway-planter', x, z, t, { w: 4 + i % 3, c: ['#e2483d', '#1f9e9a', '#f58fa6', '#7663e6'][i % 4] }, { on: true })),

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
  park('CABIN', -131, -140, 0, { inside: 'bunks', porch: 's', chimney: 'n', n: [], e: [door()] }), park('CABIN', -180, -178, 0, { w: 9, d: 7, inside: 'lounge', porch: 's', chimney: 'w', fire: true, n: [door(2)], e: [win()], west: [] }),
  site('park-sign', -158, -162.5, 0, { name: 'THUNDER PEAKS' }), site('log-pile', -156, -169), site('snowman', -190, -136, 0, undefined, { pad: false, on: true }), site('sledge', -176, -135, 0, undefined, { pad: false, on: true }),
  // The fire lookout, and the watchman's cabin
  site('park-lookout', -244, -65, 0, { h: 11 }), park('CABIN', -243, -54, 0, { w: 7, d: 6, inside: 'office', n: [door(-1)], e: [door()], west: [win()], s: [win()], chimney: 'none' }), site('log-pile', -248, -73, 0), site('park-sign', -232, -52, 0, { name: 'FIRE LOOKOUT' }, { on: true }),
  // ---- The old mine: its mouth, where the rails begin, the mill, the headframe and the assay office
  site('mine-mouth', -14, 212, 2, { l: 16 }), site('mine-headframe', -20.5, 208, 2), park('MILL', -30, 209.5, 0, { w: 11, d: 8, storeys: 2, balcony: true, inside: 'workshop', n: [door(2.5)], s: [door(-1, 2.4)], e: [win()], west: [win()], stair: 'e' }),
  park('ASSAY', -30, 225, 0, { w: 7, d: 6, porch: 's', inside: 'office', n: [door(1.4)], e: [win()], west: [win()] }), ...[[-13.5, 206, 1], [-11, 193, 1], [-17, 203.5, 0]].map(([x, z, t]) => site('mine-cart', x, z, t, undefined, { on: true })), site('barrel-store', -37, 218), site('crate-stack', -24.5, 217.5), site('park-sign', -4, 206.5, 0, { name: 'OLD MINE' }),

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
];
