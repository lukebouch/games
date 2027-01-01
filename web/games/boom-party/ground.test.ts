import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Grid } from './grid.ts';
import { Ground } from './ground.ts';
import { BOX, FIXED, FLOOR } from './rules.ts';
import { View } from '../../kit/canvas/view.ts';

/** A canvas that only counts: how much was painted on it, and what was shown on it and where. */
class FakeCanvas extends EventTarget {
  width = 300;
  height = 150;
  painted = 0;
  cleared: number[][] = [];
  shown: [from: unknown, x: number, y: number][] = [];
  lost = false;
  readonly g = this.context();

  getContext() {
    return noCanvas ? null : this.g;
  }

  private context() {
    const quiet = () => {};
    const paint = () => void this.painted++;
    return {
      ...Object.fromEntries(
        ['save', 'restore', 'translate', 'setTransform', 'setLineDash', 'beginPath', 'rect', 'roundRect', 'clip'].map(
          name => [name, quiet],
        ),
      ),
      ...Object.fromEntries(['moveTo', 'lineTo', 'arc'].map(name => [name, quiet])),
      createLinearGradient: () => ({ addColorStop: quiet }),
      fill: paint,
      stroke: paint,
      fillRect: paint,
      strokeRect: paint,
      clearRect: (...area: number[]) => void this.cleared.push(area),
      drawImage: (from: unknown, x: number, y: number) => void this.shown.push([from, x, y]),
      isContextLost: () => this.lost,
    } as unknown as CanvasRenderingContext2D;
  }
}

let made: FakeCanvas[] = [];
let noCanvas = false;
beforeEach(() => {
  made = [];
  noCanvas = false;
});
const canvas = () => {
  const cv = new FakeCanvas();
  made.push(cv);
  return cv;
};
Object.assign(globalThis, { document: { createElement: canvas } });

const W = 37;
const H = 29;
const STILL = { x: 0, y: 0 };
/** Mostly crates, with steel here and there. */
const full = (): number[] => Array.from({ length: W * H }, (_, c) => (c % 7 ? BOX : FIXED));

/** A board that shows a map, and says how much was painted for each frame. */
function board() {
  const ground = new Ground();
  const [floor, walls] = made;
  const screen = new FakeCanvas();
  return {
    ground,
    floor,
    walls,
    screen,
    frame(eye: View, map: number[], { off = STILL, grid = new Grid(W, H) } = {}) {
      for (const cv of [floor, walls, screen]) cv.painted = 0;
      screen.shown = [];
      walls.cleared = [];
      ground.drawFloor(screen.g, eye, off, grid);
      ground.drawWalls(screen.g, eye, off, grid, map);
      return { floor: floor.painted, walls: walls.painted, screen: screen.painted };
    },
  };
}
const NOTHING = { floor: 0, walls: 0, screen: 0 };

test('the ground is painted once, and then only shown, however it shakes or the view follows a tank', () => {
  const b = board();
  const map = full();
  const first = b.frame(new View(42, 100, 60), map);
  assert.ok(first.floor > 2000 && first.walls > 10000);
  assert.equal(first.screen, 0);
  assert.deepEqual(b.frame(new View(42, 100, 60), map), NOTHING);
  assert.deepEqual(b.frame(new View(42, 100, 60), map, { off: { x: 3, y: -2 } }), NOTHING);
  const at = b.screen.shown.map(([, x, y]) => [x, y]);
  assert.deepEqual(at[1], [103, 58]);
  assert.deepEqual(b.frame(new View(42, -371, -8), map), NOTHING);
  assert.deepEqual(b.screen.shown[1].slice(1), [-371, -8]);
});

test('it is shown at whole pixels, with the part of a pixel left over painted in', () => {
  const b = board();
  const map = full();
  b.frame(new View(23.7, 60.3, 81.6), map);
  for (const [, x, y] of b.screen.shown) assert.ok(Number.isInteger(x) && Number.isInteger(y));
  assert.ok(b.frame(new View(23.7, 60.4, 81.6), map).walls, 'another part of a pixel is another picture');
  assert.ok(b.frame(new View(24, 60.4, 81.6), map).walls, 'and so is another size');
});

test('a broken crate has only the squares around it painted again', () => {
  const b = board();
  const eye = new View(23.7, 60.3, 81.6);
  let map = full();
  const all = b.frame(eye, map);
  map = map.with(15 * W + 12, FLOOR).with(0, FLOOR);
  const some = b.frame(eye, map);
  assert.ok(some.walls > 0 && some.walls < all.walls / 40);
  assert.equal(some.floor, 0);
  assert.equal(b.walls.cleared.length, 2);
  const [x, y, w, h] = b.walls.cleared[0];
  assert.ok([x, y, w, h].every(Number.isInteger) && w >= 23.7 && w < 26 && h >= 23.7 && h < 26);
  assert.deepEqual(b.frame(eye, map), NOTHING);
});

test('the map changing under the same list of squares is noticed', () => {
  const b = board();
  const eye = new View(20, 0, 0);
  const map = full();
  b.frame(eye, map);
  map[40] = FLOOR;
  assert.ok(b.frame(eye, map).walls > 0);
});

test('a new map is painted whole, whether or not it is as big', () => {
  const b = board();
  const eye = new View(20, 0, 0);
  b.frame(eye, full());
  const other = b.frame(eye, Array(W * H).fill(FIXED));
  assert.equal(other.floor, 0);
  assert.equal(other.walls, W * H * 9);
  const small = b.frame(eye, Array(19 * 15).fill(FIXED), { grid: new Grid(19, 15) });
  assert.ok(small.floor > 0);
  assert.equal(small.walls, 19 * 15 * 9);
  assert.ok(b.walls.width < 19 * 20 + 3);
});

test('what a canvas lost is painted again, and until then straight on the board', () => {
  const b = board();
  const eye = new View(20, 0, 0);
  const map = full();
  const all = b.frame(eye, map);
  b.walls.lost = b.floor.lost = true;
  assert.deepEqual(b.frame(eye, map), { floor: 0, walls: 0, screen: all.floor + all.walls });
  assert.equal(b.screen.shown.length, 0);
  b.walls.lost = b.floor.lost = false;
  for (const cv of [b.floor, b.walls]) cv.dispatchEvent(new Event('contextrestored'));
  assert.deepEqual(b.frame(eye, map), all);
  assert.deepEqual(b.frame(eye, map), NOTHING);
  b.ground.forget();
  assert.deepEqual(b.frame(eye, map), all);
});

test('without the memory for more canvases it is painted on the board every frame', () => {
  noCanvas = true;
  const b = board();
  for (let i = 0; i < 2; i++) assert.ok(b.frame(new View(20, 0, 0), full()).screen > 10000);
  assert.equal(b.screen.shown.length, 0);
});

test('it lets go of its canvases when the game leaves the screen', () => {
  const b = board();
  b.frame(new View(20, 0, 0), full());
  b.ground.close();
  assert.deepEqual([b.floor.width, b.floor.height, b.walls.width, b.walls.height], [0, 0, 0, 0]);
});
