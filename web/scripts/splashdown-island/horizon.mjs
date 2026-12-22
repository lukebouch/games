// What lies out at sea round the island that land.mjs draws, past where anyone can go: other islands, ships and whatever else there is to see from the shore, the peaks and the plane.
// Everything here is in the same metres as the pieces, the island's own coast lying within 306 of the middle east and west and 264 north and south. See games/paintball/surroundings.ts for what there can be.
/** @param {number} sea how high the sea stands */
export const horizon = sea => ({
  base: 'coast', island: true, seed: 82, water: sea, mist: 0.14, floor: '#56a96b', grass: ['#56ac51', '#398e4c', '#89c654', '#34814a'], shore: '#e9cf98', rock: '#8e929c', rock2: '#787d89', wild: 'pine', thick: 0.44,
  fence: { post: 0.01, thick: 0.01, rails: [], c: '#2f9fcb', wood: '#2f9fcb' },
  features: [
    { kind: 'mountain', x: -540, z: -440, r: 110, h: 84 }, { kind: 'mountain', x: 520, z: -470, r: 100, h: 74 }, { kind: 'mountain', x: 640, z: 140, r: 90, h: 60 }, { kind: 'mountain', x: -500, z: 470, r: 96, h: 66 }, { kind: 'mountain', x: 210, z: 560, r: 90, h: 50 },
    { kind: 'boat', x: 352, z: 96, k: 1.7, turn: 0, c: '#ea4057' }, { kind: 'boat', x: 372, z: -140, k: 1.7, turn: 1, c: '#109eaa' }, { kind: 'boat', x: 40, z: -340, k: 1.8, turn: 1, c: '#ff972c' }, { kind: 'boat', x: -372, z: 60, k: 1.7, turn: 2, c: '#347ad9' }, { kind: 'boat', x: 120, z: 334, k: 1.8, turn: 3, c: '#ac4429' },
    { kind: 'balloon', x: 420, z: 260, c: '#ea4057', h: 52 }, { kind: 'balloon', x: -430, z: -60, c: '#ff972c', h: 58 }],
});
