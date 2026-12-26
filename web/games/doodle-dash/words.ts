// Curated word bank + procedural vector sketches for robot drawers.

/**
 * Fun, concrete, drawable words (like Skribbl.io).
 * Kept clean, recognizable, and varied across animals, food, objects, places, nature, and actions.
 */
export const WORDS: readonly string[] = [
  // Animals
  'cat', 'dog', 'fish', 'bird', 'shark', 'whale', 'octopus', 'butterfly', 'spider', 'snake',
  'turtle', 'frog', 'duck', 'penguin', 'owl', 'elephant', 'giraffe', 'lion', 'tiger', 'bear',
  'monkey', 'rabbit', 'mouse', 'pig', 'cow', 'horse', 'sheep', 'chicken', 'bee', 'snail',
  'crab', 'lobster', 'dolphin', 'bat', 'fox', 'wolf', 'deer', 'kangaroo', 'flamingo', 'parrot',
  'dinosaur', 'dragon', 'unicorn', 'jellyfish', 'starfish', 'hedgehog', 'squirrel', 'panda', 'koala', 'camel',
  // Food & Drink
  'pizza', 'burger', 'hot dog', 'taco', 'sushi', 'pasta', 'sandwich', 'pancake', 'waffle', 'donut',
  'cupcake', 'cake', 'cookie', 'ice cream', 'popsicle', 'lollipop', 'candy', 'chocolate', 'popcorn', 'cheese',
  'apple', 'banana', 'orange', 'grape', 'strawberry', 'watermelon', 'pineapple', 'cherry', 'lemon', 'peach',
  'carrot', 'broccoli', 'corn', 'potato', 'tomato', 'mushroom', 'avocado', 'bread', 'egg', 'bacon',
  'coffee', 'tea', 'milk', 'lemonade', 'smoothie', 'pretzel', 'pie', 'fries', 'salad', 'soup',
  // Nature & Weather
  'sun', 'moon', 'star', 'cloud', 'rain', 'rainbow', 'lightning', 'snowflake', 'tornado', 'volcano',
  'mountain', 'island', 'beach', 'ocean', 'river', 'waterfall', 'forest', 'tree', 'palm tree', 'cactus',
  'flower', 'rose', 'sunflower', 'leaf', 'grass', 'fire', 'campfire', 'planet', 'earth', 'comet',
  // Places & Buildings
  'house', 'castle', 'tent', 'igloo', 'lighthouse', 'windmill', 'bridge', 'pyramid', 'barn', 'church',
  'school', 'hospital', 'library', 'museum', 'stadium', 'theater', 'airport', 'train station', 'farm', 'zoo',
  'park', 'playground', 'pool', 'garden', 'city', 'village', 'cabin', 'skyscraper', 'tower', 'cave',
  // Vehicles & Travel
  'car', 'truck', 'bus', 'train', 'airplane', 'helicopter', 'rocket', 'boat', 'sailboat', 'submarine',
  'bicycle', 'motorcycle', 'scooter', 'skateboard', 'tractor', 'ambulance', 'fire truck', 'police car', 'taxi', 'hot air balloon',
  'anchor', 'compass', 'map', 'suitcase', 'passport', 'ticket', 'parachute', 'canoe', 'yacht', 'spaceship',
  // Everyday Objects
  'chair', 'table', 'bed', 'sofa', 'lamp', 'clock', 'mirror', 'window', 'door', 'key',
  'lock', 'book', 'pencil', 'crayon', 'paintbrush', 'scissors', 'ruler', 'eraser', 'backpack', 'umbrella',
  'glasses', 'sunglasses', 'hat', 'crown', 'shoe', 'boot', 'sock', 'shirt', 'jacket', 'gloves',
  'watch', 'ring', 'necklace', 'wallet', 'camera', 'phone', 'laptop', 'television', 'radio', 'headphones',
  'guitar', 'piano', 'drum', 'violin', 'trumpet', 'microphone', 'speaker', 'battery', 'lightbulb', 'candle',
  'flashlight', 'magnet', 'hammer', 'wrench', 'saw', 'ladder', 'bucket', 'broom', 'shovel', 'rake',
  'fork', 'spoon', 'knife', 'plate', 'bowl', 'cup', 'mug', 'bottle', 'teapot', 'frying pan',
  'toothbrush', 'soap', 'towel', 'comb', 'pillow', 'blanket', 'trash can', 'mailbox', 'trophy', 'medal',
  'balloon', 'kite', 'dice', 'chess', 'puzzle', 'yo-yo', 'teddy bear', 'robot', 'ghost', 'skull',
  // People, Sports & Fun
  'snowman', 'scarecrow', 'pirate', 'ninja', 'wizard', 'astronaut', 'knight', 'king', 'queen', 'clown',
  'mermaid', 'vampire', 'alien', 'superhero', 'chef', 'doctor', 'firefighter', 'painter', 'singer', 'dancer',
  'soccer', 'basketball', 'baseball', 'tennis', 'bowling', 'golf', 'skiing', 'surfing', 'swimming', 'fishing',
  'boxing', 'archery', 'karate', 'skate', 'sled', 'swing', 'slide', 'seesaw', 'trampoline', 'ferris wheel',
  // Body & Symbols
  'heart', 'smiley', 'hand', 'foot', 'eye', 'ear', 'nose', 'mouth', 'tooth', 'brain',
  'bone', 'feather', 'footprint', 'diamond', 'arrow', 'flag', 'star', 'music note', 'peace', 'bell',
];

/** Helper to create a circle/ellipse stroke in 800x600 space. */
function ellipse(cx: number, cy: number, rx: number, ry: number, steps = 20, start = 0, end = Math.PI * 2): number[] {
  const p: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = start + (end - start) * (i / steps);
    p.push(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry));
  }
  return p;
}

/** Helper to create a polyline stroke. */
function poly(...pts: [number, number][]): number[] {
  const p: number[] = [];
  for (const [x, y] of pts) p.push(Math.round(x), Math.round(y));
  return p;
}

export type SketchStep =
  | { t: 's'; c: number; w: number; p: number[] }
  | { t: 'f'; c: number; x: number; y: number };

/**
 * Palette indices for reference:
 * 0: white, 1: light gray, 2: red, 3: orange, 4: yellow, 5: green, 6: cyan, 7: blue, 8: purple, 9: pink, 10: brown
 * 11: black, 12: dark gray, 13: dark red, 14: dark orange, 15: dark yellow, 16: dark green, 17: dark blue, 18: navy, 19: dark purple, 20: dark pink, 21: dark brown
 */
export const SKETCHES: Record<string, SketchStep[]> = {
  sun: [
    { t: 's', c: 4, w: 2, p: ellipse(400, 300, 95, 95) },
    { t: 'f', c: 4, x: 400, y: 300 },
    ...Array.from({ length: 8 }, (_, i): SketchStep => {
      const a = (i * Math.PI) / 4;
      return { t: 's', c: 3, w: 2, p: poly([400 + Math.cos(a) * 120, 300 + Math.sin(a) * 120], [400 + Math.cos(a) * 185, 300 + Math.sin(a) * 185]) };
    }),
    { t: 's', c: 11, w: 1, p: ellipse(368, 282, 8, 8, 8) },
    { t: 's', c: 11, w: 1, p: ellipse(432, 282, 8, 8, 8) },
    { t: 's', c: 11, w: 1, p: ellipse(400, 305, 36, 28, 12, 0.2, Math.PI - 0.2) },
  ],
  house: [
    { t: 's', c: 11, w: 2, p: poly([240, 280], [560, 280], [560, 500], [240, 500], [240, 280]) },
    { t: 'f', c: 4, x: 400, y: 380 },
    { t: 's', c: 2, w: 2, p: poly([210, 280], [400, 120], [590, 280], [210, 280]) },
    { t: 'f', c: 2, x: 400, y: 220 },
    { t: 's', c: 10, w: 2, p: poly([365, 500], [365, 385], [435, 385], [435, 500]) },
    { t: 'f', c: 10, x: 400, y: 450 },
    { t: 's', c: 6, w: 1, p: poly([275, 330], [335, 330], [335, 390], [275, 390], [275, 330]) },
    { t: 's', c: 6, w: 1, p: poly([465, 330], [525, 330], [525, 390], [465, 390], [465, 330]) },
    { t: 's', c: 12, w: 2, p: poly([490, 195], [490, 130], [530, 130], [530, 230]) },
  ],
  tree: [
    { t: 's', c: 10, w: 2, p: poly([365, 520], [375, 310], [425, 310], [435, 520], [365, 520]) },
    { t: 'f', c: 10, x: 400, y: 420 },
    { t: 's', c: 16, w: 2, p: ellipse(400, 235, 130, 105) },
    { t: 'f', c: 5, x: 400, y: 235 },
    { t: 's', c: 16, w: 2, p: ellipse(310, 260, 70, 65) },
    { t: 's', c: 16, w: 2, p: ellipse(490, 260, 70, 65) },
    { t: 's', c: 2, w: 2, p: ellipse(360, 210, 12, 12, 8) },
    { t: 's', c: 2, w: 2, p: ellipse(445, 240, 12, 12, 8) },
    { t: 's', c: 2, w: 2, p: ellipse(395, 275, 12, 12, 8) },
  ],
  heart: [
    {
      t: 's', c: 2, w: 2,
      p: poly(
        [400, 490], [300, 390], [230, 300], [235, 210], [295, 160], [360, 175], [400, 235],
        [440, 175], [505, 160], [565, 210], [570, 300], [500, 390], [400, 490],
      ),
    },
    { t: 'f', c: 2, x: 400, y: 330 },
    { t: 's', c: 0, w: 2, p: poly([280, 225], [305, 200], [335, 205]) },
  ],
  star: [
    {
      t: 's', c: 15, w: 2,
      p: poly(
        [400, 100], [448, 240], [595, 240], [476, 330], [520, 475],
        [400, 385], [280, 475], [324, 330], [205, 240], [352, 240], [400, 100],
      ),
    },
    { t: 'f', c: 4, x: 400, y: 290 },
  ],
  fish: [
    { t: 's', c: 6, w: 2, p: ellipse(370, 300, 145, 85) },
    { t: 'f', c: 6, x: 370, y: 300 },
    { t: 's', c: 7, w: 2, p: poly([505, 300], [620, 215], [600, 300], [620, 385], [505, 300]) },
    { t: 'f', c: 7, x: 580, y: 300 },
    { t: 's', c: 11, w: 2, p: ellipse(285, 280, 12, 12, 10) },
    { t: 's', c: 7, w: 2, p: poly([350, 215], [405, 165], [435, 220]) },
    { t: 's', c: 6, w: 1, p: ellipse(205, 250, 14, 14, 10) },
    { t: 's', c: 6, w: 1, p: ellipse(180, 200, 20, 20, 10) },
  ],
  car: [
    { t: 's', c: 2, w: 2, p: poly([160, 380], [160, 310], [250, 310], [310, 220], [500, 220], [560, 310], [640, 310], [640, 380], [160, 380]) },
    { t: 'f', c: 2, x: 400, y: 340 },
    { t: 's', c: 6, w: 2, p: poly([320, 240], [400, 240], [400, 305], [275, 305], [320, 240]) },
    { t: 's', c: 6, w: 2, p: poly([418, 240], [490, 240], [535, 305], [418, 305], [418, 240]) },
    { t: 's', c: 11, w: 2, p: ellipse(270, 390, 44, 44) },
    { t: 'f', c: 12, x: 270, y: 390 },
    { t: 's', c: 11, w: 2, p: ellipse(530, 390, 44, 44) },
    { t: 'f', c: 12, x: 530, y: 390 },
  ],
  cat: [
    { t: 's', c: 11, w: 2, p: ellipse(400, 325, 115, 100) },
    { t: 's', c: 11, w: 2, p: poly([305, 265], [295, 155], [375, 230]) },
    { t: 's', c: 11, w: 2, p: poly([495, 265], [505, 155], [425, 230]) },
    { t: 's', c: 11, w: 2, p: ellipse(355, 305, 12, 16, 10) },
    { t: 's', c: 11, w: 2, p: ellipse(445, 305, 12, 16, 10) },
    { t: 's', c: 9, w: 2, p: poly([385, 340], [415, 340], [400, 358], [385, 340]) },
    { t: 's', c: 11, w: 1, p: poly([240, 330], [335, 342]) },
    { t: 's', c: 11, w: 1, p: poly([240, 360], [335, 356]) },
    { t: 's', c: 11, w: 1, p: poly([465, 342], [560, 330]) },
    { t: 's', c: 11, w: 1, p: poly([465, 356], [560, 360]) },
  ],
  pizza: [
    { t: 's', c: 15, w: 2, p: poly([230, 170], [570, 170], [400, 500], [230, 170]) },
    { t: 'f', c: 4, x: 400, y: 290 },
    { t: 's', c: 10, w: 3, p: poly([225, 165], [575, 165]) },
    { t: 's', c: 2, w: 2, p: ellipse(350, 240, 24, 24, 12) },
    { t: 'f', c: 2, x: 350, y: 240 },
    { t: 's', c: 2, w: 2, p: ellipse(450, 250, 24, 24, 12) },
    { t: 'f', c: 2, x: 450, y: 250 },
    { t: 's', c: 2, w: 2, p: ellipse(400, 345, 24, 24, 12) },
    { t: 'f', c: 2, x: 400, y: 345 },
  ],
  snowman: [
    { t: 's', c: 11, w: 2, p: ellipse(400, 445, 95, 85) },
    { t: 's', c: 11, w: 2, p: ellipse(400, 310, 70, 65) },
    { t: 's', c: 11, w: 2, p: ellipse(400, 200, 50, 48) },
    { t: 's', c: 3, w: 2, p: poly([400, 202], [455, 212], [400, 220]) },
    { t: 's', c: 11, w: 2, p: ellipse(382, 188, 6, 6, 8) },
    { t: 's', c: 11, w: 2, p: ellipse(418, 188, 6, 6, 8) },
    { t: 's', c: 11, w: 2, p: poly([335, 155], [465, 155]) },
    { t: 's', c: 11, w: 2, p: poly([360, 155], [360, 95], [440, 95], [440, 155]) },
    { t: 'f', c: 11, x: 400, y: 125 },
    { t: 's', c: 10, w: 2, p: poly([330, 305], [240, 260]) },
    { t: 's', c: 10, w: 2, p: poly([470, 305], [560, 260]) },
  ],
  rainbow: [
    { t: 's', c: 2, w: 3, p: ellipse(400, 440, 240, 230, 24, Math.PI, Math.PI * 2) },
    { t: 's', c: 3, w: 3, p: ellipse(400, 440, 210, 200, 24, Math.PI, Math.PI * 2) },
    { t: 's', c: 4, w: 3, p: ellipse(400, 440, 180, 170, 24, Math.PI, Math.PI * 2) },
    { t: 's', c: 5, w: 3, p: ellipse(400, 440, 150, 140, 24, Math.PI, Math.PI * 2) },
    { t: 's', c: 6, w: 3, p: ellipse(400, 440, 120, 110, 24, Math.PI, Math.PI * 2) },
    { t: 's', c: 8, w: 3, p: ellipse(400, 440, 90, 80, 24, Math.PI, Math.PI * 2) },
  ],
  flower: [
    { t: 's', c: 5, w: 2, p: poly([400, 300], [400, 520]) },
    { t: 's', c: 5, w: 2, p: poly([400, 430], [465, 390], [440, 450], [400, 430]) },
    ...Array.from({ length: 6 }, (_, i): SketchStep => {
      const a = (i * Math.PI) / 3;
      return { t: 's', c: 9, w: 2, p: ellipse(400 + Math.cos(a) * 75, 240 + Math.sin(a) * 75, 42, 42, 12) };
    }),
    { t: 's', c: 4, w: 2, p: ellipse(400, 240, 48, 48, 16) },
    { t: 'f', c: 4, x: 400, y: 240 },
  ],
  boat: [
    { t: 's', c: 10, w: 2, p: poly([190, 390], [610, 390], [540, 480], [260, 480], [190, 390]) },
    { t: 'f', c: 10, x: 400, y: 430 },
    { t: 's', c: 11, w: 2, p: poly([400, 390], [400, 140]) },
    { t: 's', c: 2, w: 2, p: poly([400, 150], [545, 360], [400, 360], [400, 150]) },
    { t: 'f', c: 2, x: 440, y: 310 },
    { t: 's', c: 6, w: 2, p: poly([100, 495], [220, 475], [340, 495], [460, 475], [580, 495], [700, 475]) },
  ],
  rocket: [
    { t: 's', c: 12, w: 2, p: poly([400, 100], [465, 210], [465, 410], [335, 410], [335, 210], [400, 100]) },
    { t: 'f', c: 1, x: 400, y: 300 },
    { t: 's', c: 2, w: 2, p: poly([335, 350], [275, 445], [335, 410]) },
    { t: 's', c: 2, w: 2, p: poly([465, 350], [525, 445], [465, 410]) },
    { t: 's', c: 6, w: 2, p: ellipse(400, 265, 32, 32, 14) },
    { t: 'f', c: 6, x: 400, y: 265 },
    { t: 's', c: 3, w: 2, p: poly([365, 415], [400, 515], [435, 415]) },
  ],
  apple: [
    { t: 's', c: 2, w: 2, p: ellipse(400, 330, 115, 120) },
    { t: 'f', c: 2, x: 400, y: 330 },
    { t: 's', c: 10, w: 2, p: poly([400, 215], [412, 145]) },
    { t: 's', c: 5, w: 2, p: poly([410, 175], [480, 145], [465, 195], [410, 175]) },
    { t: 'f', c: 5, x: 445, y: 172 },
  ],
  crown: [
    { t: 's', c: 15, w: 2, p: poly([210, 430], [210, 220], [315, 320], [400, 175], [485, 320], [590, 220], [590, 430], [210, 430]) },
    { t: 'f', c: 4, x: 400, y: 370 },
    { t: 's', c: 2, w: 2, p: ellipse(400, 365, 16, 16, 10) },
    { t: 's', c: 6, w: 2, p: ellipse(300, 375, 14, 14, 10) },
    { t: 's', c: 6, w: 2, p: ellipse(500, 375, 14, 14, 10) },
  ],
  umbrella: [
    { t: 's', c: 7, w: 2, p: ellipse(400, 300, 185, 155, 20, Math.PI, Math.PI * 2) },
    { t: 's', c: 7, w: 2, p: poly([215, 300], [585, 300]) },
    { t: 'f', c: 6, x: 400, y: 230 },
    { t: 's', c: 11, w: 2, p: poly([400, 300], [400, 470], [375, 495], [345, 485], [340, 455]) },
  ],
  smiley: [
    { t: 's', c: 15, w: 2, p: ellipse(400, 300, 160, 160) },
    { t: 'f', c: 4, x: 400, y: 300 },
    { t: 's', c: 11, w: 2, p: ellipse(345, 255, 16, 22, 12) },
    { t: 'f', c: 11, x: 345, y: 255 },
    { t: 's', c: 11, w: 2, p: ellipse(455, 255, 16, 22, 12) },
    { t: 'f', c: 11, x: 455, y: 255 },
    { t: 's', c: 11, w: 2, p: ellipse(400, 315, 90, 75, 18, 0.25, Math.PI - 0.25) },
  ],
  cloud: [
    { t: 's', c: 6, w: 2, p: ellipse(310, 320, 80, 65) },
    { t: 's', c: 6, w: 2, p: ellipse(400, 260, 95, 80) },
    { t: 's', c: 6, w: 2, p: ellipse(495, 320, 80, 65) },
    { t: 's', c: 6, w: 2, p: poly([270, 380], [535, 380]) },
  ],
  moon: [
    { t: 's', c: 15, w: 2, p: ellipse(400, 300, 145, 145, 24, 0.5, Math.PI * 2 - 0.5) },
    { t: 's', c: 15, w: 2, p: ellipse(455, 300, 115, 125, 20, 0.85, Math.PI * 2 - 0.85) },
    { t: 'f', c: 4, x: 300, y: 300 },
  ],
  glasses: [
    { t: 's', c: 11, w: 2, p: ellipse(285, 305, 85, 70) },
    { t: 's', c: 11, w: 2, p: ellipse(515, 305, 85, 70) },
    { t: 's', c: 11, w: 2, p: poly([370, 300], [430, 300]) },
    { t: 's', c: 11, w: 2, p: poly([200, 295], [140, 270]) },
    { t: 's', c: 11, w: 2, p: poly([600, 295], [660, 270]) },
  ],
  clock: [
    { t: 's', c: 11, w: 2, p: ellipse(400, 300, 160, 160) },
    { t: 's', c: 11, w: 2, p: poly([400, 300], [400, 185]) },
    { t: 's', c: 2, w: 2, p: poly([400, 300], [485, 330]) },
    { t: 's', c: 11, w: 2, p: ellipse(400, 300, 10, 10, 8) },
  ],
  balloon: [
    { t: 's', c: 2, w: 2, p: ellipse(400, 235, 105, 130) },
    { t: 'f', c: 2, x: 400, y: 235 },
    { t: 's', c: 2, w: 2, p: poly([385, 365], [415, 365], [400, 385], [385, 365]) },
    { t: 's', c: 11, w: 1, p: poly([400, 385], [385, 435], [415, 480], [395, 535]) },
  ],
  cake: [
    { t: 's', c: 9, w: 2, p: poly([230, 310], [570, 310], [570, 480], [230, 480], [230, 310]) },
    { t: 'f', c: 9, x: 400, y: 400 },
    { t: 's', c: 0, w: 2, p: poly([230, 360], [290, 385], [345, 355], [400, 385], [455, 355], [510, 385], [570, 360]) },
    { t: 's', c: 6, w: 2, p: poly([330, 310], [330, 225]) },
    { t: 's', c: 6, w: 2, p: poly([400, 310], [400, 225]) },
    { t: 's', c: 6, w: 2, p: poly([470, 310], [470, 225]) },
    { t: 's', c: 3, w: 2, p: ellipse(330, 205, 10, 16, 8) },
    { t: 's', c: 3, w: 2, p: ellipse(400, 205, 10, 16, 8) },
    { t: 's', c: 3, w: 2, p: ellipse(470, 205, 10, 16, 8) },
  ],
  mountain: [
    { t: 's', c: 12, w: 2, p: poly([120, 480], [340, 170], [560, 480], [120, 480]) },
    { t: 'f', c: 12, x: 340, y: 380 },
    { t: 's', c: 12, w: 2, p: poly([360, 480], [520, 230], [680, 480], [360, 480]) },
    { t: 's', c: 0, w: 2, p: poly([285, 250], [340, 170], [395, 250], [365, 235], [340, 260], [315, 235], [285, 250]) },
    { t: 'f', c: 0, x: 340, y: 215 },
  ],
  ghost: [
    {
      t: 's', c: 11, w: 2,
      p: poly(
        [270, 470], [270, 250], [295, 170], [350, 130], [450, 130], [505, 170], [530, 250], [530, 470],
        [485, 430], [440, 470], [400, 430], [360, 470], [315, 430], [270, 470],
      ),
    },
    { t: 's', c: 11, w: 2, p: ellipse(355, 255, 18, 26, 10) },
    { t: 'f', c: 11, x: 355, y: 255 },
    { t: 's', c: 11, w: 2, p: ellipse(445, 255, 18, 26, 10) },
    { t: 'f', c: 11, x: 445, y: 255 },
    { t: 's', c: 11, w: 2, p: ellipse(400, 330, 22, 30, 12) },
  ],
};

export const SKETCH_WORDS = Object.keys(SKETCHES);

/** Picks `count` distinct words, avoiding `used` when possible. */
export function pickChoices(count: number, used: ReadonlySet<string>, pool: readonly string[] = WORDS): string[] {
  const avail = pool.filter(w => !used.has(w));
  const source = avail.length >= count ? avail : [...pool];
  const out: string[] = [];
  const taken = new Set<number>();
  while (out.length < count && taken.size < source.length) {
    const idx = Math.floor(Math.random() * source.length);
    if (!taken.has(idx)) {
      taken.add(idx);
      out.push(source[idx]);
    }
  }
  return out;
}
