// Getting a match ready, with the real island and the real three.js on a stand-in for the graphics card. It writes down
// what it is told to do, so this also notices if an update of three.js has a match need shaders the lobby didn't make.
import { afterEach, before, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import type { World } from './scene.ts';

/** A page that has everything and does nothing, for the pictures that are painted onto canvases. */
const any: any = new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : any),
  apply: () => any,
  set: () => true,
});

/** What the graphics cards given out from now on are like. */
type Card = {
  /** Whether it compiles shaders beside the page, and whether it ever gets done with them. */
  parallel: boolean;
  compiles: boolean;
  /** Told of every call. What it throws, the call throws. */
  before(call: string, card: Gl): void;
};
let card: Card;
/** Everything that was asked of one, in order: which call, or which shaders were put together. */
class Gl {
  log: string[] = [];
  shaders: string[] = [];
  lost = false;
  canvas: Canvas;
  constructor(canvas: Canvas) {
    this.canvas = canvas;
  }
  /** As when the graphics card is taken away: at once, while the page is only told when it next has a turn. */
  lose() {
    if (this.lost) return;
    this.lost = true;
    setTimeout(() => this.canvas.tell('webglcontextlost'));
  }
  restore() {
    this.lost = false;
    this.canvas.tell('webglcontextrestored');
  }
}
const numbers = new Map<string, number>();
const COMPLETION = 0x91b1;
/** The stand-in: every constant has a number of its own, and every call that isn't here does nothing. */
function context(gl: Gl) {
  const sources = new Map<object, string>();
  const parts = new Map<object, string[]>();
  const { parallel } = card;
  const calls: Record<string, (...a: any[]) => unknown> = {
    getContextAttributes: () => ({
      alpha: false,
      depth: false,
      stencil: false,
      antialias: false,
    }),
    isContextLost: () => gl.lost,
    getSupportedExtensions: () => (gl.lost ? null : []),
    getExtension: name =>
      gl.lost
        ? null
        : name === 'KHR_parallel_shader_compile'
          ? parallel
            ? { COMPLETION_STATUS_KHR: COMPLETION }
            : null
          : name === 'WEBGL_lose_context'
            ? {
                loseContext: () => gl.lose(),
                restoreContext: () => gl.restore(),
              }
            : null,
    getParameter: p =>
      gl.lost
        ? null
        : p === number('VERSION')
          ? 'WebGL 2.0'
          : p === number('SCISSOR_BOX') || p === number('VIEWPORT')
            ? [0, 0, 300, 150]
            : 8192,
    getShaderPrecisionFormat: () => (gl.lost ? null : { precision: 23, rangeMin: 127, rangeMax: 127 }),
    getProgramParameter: (_, p) =>
      gl.lost ? null : p === COMPLETION ? card.compiles : p === number('LINK_STATUS') ? true : 0,
    getShaderParameter: () => (gl.lost ? null : true),
    getProgramInfoLog: () => (gl.lost ? null : ''),
    getShaderInfoLog: () => (gl.lost ? null : ''),
    getError: () => 0,
    checkFramebufferStatus: () => number('FRAMEBUFFER_COMPLETE'),
    shaderSource: (s, text) => void sources.set(s, text),
    attachShader: (p, s) => void parts.set(p, [...(parts.get(p) ?? []), sources.get(s) ?? '']),
    linkProgram: p => void gl.shaders.push((parts.get(p) ?? []).join('\n')),
  };
  return new Proxy(
    {},
    {
      get(_, k) {
        const name = String(k);
        if (name === 'canvas') return gl.canvas;
        if (/^[A-Z][A-Z0-9_]+$/.test(name)) return number(name);
        return (...a: unknown[]) => {
          card.before(name, gl);
          // How big things are is part of it, but not which object they are.
          gl.log.push([name, ...a.filter(v => typeof v === 'number' || typeof v === 'boolean')].join(' '));
          const does = calls[name];
          return does ? does(...a) : name.startsWith('create') ? {} : undefined;
        };
      },
    },
  );
}
function number(name: string) {
  // Apart, as some are counted on from, such as TEXTURE0.
  if (!numbers.has(name)) numbers.set(name, 100_000 + numbers.size * 100);
  return numbers.get(name)!;
}
class Canvas {
  width = 300;
  height = 150;
  style = {};
  gl: Gl | null = null;
  private heard: [string, (e: unknown) => void][] = [];
  private made: unknown = null;
  getContext(kind: string) {
    if (kind !== 'webgl2') return any;
    if (!this.made) {
      cards.push((this.gl = new Gl(this)));
      this.made = context(this.gl);
    }
    return this.made;
  }
  setAttribute() {}
  addEventListener(kind: string, run: (e: unknown) => void) {
    this.heard.push([kind, run]);
  }
  removeEventListener(kind: string, run: (e: unknown) => void) {
    this.heard = this.heard.filter(([k, r]) => k !== kind || r !== run);
  }
  tell(kind: string) {
    for (const [k, run] of this.heard) if (k === kind) run({ type: kind, preventDefault() {} });
  }
}

/** Every graphics card that was given out on this page, in order. */
let cards: Gl[] = [];
/** What the browser remembers from one visit to the next. */
let stored: Record<string, string> = {};
/** How many milliseconds the clock has been put forward. */
let skipped = 0;
const clock = performance.now.bind(performance);
performance.now = () => clock() + skipped;
Object.assign(globalThis, {
  document: { createElement: () => new Canvas() },
  localStorage: {
    getItem: (k: string) => stored[k] ?? null,
    setItem: (k: string, v: string) => void (stored[k] = v),
  },
  devicePixelRatio: 1,
});
// What remembers something for as long as the page is open is loaded anew by each visit.
registerHooks({
  resolve(name, from, next) {
    const to = next(name, from);
    const visit = from.parentURL?.split('?visit=')[1] ?? '';
    return visit && /hung-out-to-dry\/(shaders|scene\/scene)\.ts$/.test(to.url)
      ? { ...to, url: `${to.url}?visit=${visit}` }
      : to;
  },
});
let visits = 0;
let page: typeof import('./ready.ts');
/** Opens the page again, in the same browser. */
async function visit() {
  cards = [];
  page = await import(`./ready.ts?visit=${++visits}`);
}
const quiet = mock.method(console, 'error', () => {});
beforeEach(async () => {
  stored = {};
  card = { parallel: true, compiles: true, before() {} };
  quiet.mock.resetCalls();
  await visit();
});

/** The match, which each test leaves at its end, as every world is a big one. */
let stay = new AbortController();
function leave() {
  stay.abort();
  stay = new AbortController();
  page.drop();
}
afterEach(leave);
const start = (signal = stay.signal, told: (lost: boolean) => void = () => {}) => page.finished(signal, () => {}, told);
const glOf = (world: World) => (world.canvas as unknown as Canvas).gl!;
/** The worlds there have been. The other cards were only asked what they can do. */
const worlds = () => cards.filter(c => c.log.length > 10);
/** Draws a frame, and gives what was drawn for it. */
function frame(world: World) {
  const { log } = glOf(world);
  const from = log.length;
  world.begin();
  world.render(1 / 60, 800, 600);
  return drawn(log.slice(from));
}
const drawn = (log: string[]) => log.filter(l => /^draw(Arrays|Elements)/.test(l));
/** As many turns in the lobby as there are, or as it takes. */
const lobby = (turns = Infinity) =>
  page.prepare(async () => {
    await new Promise(setImmediate);
    return turns-- > 0;
  });
/** Has a call throw, or whatever else, the `nth` time that a world makes it. */
function when(call: string, nth: number, run: (gl: Gl) => void) {
  let n = 0;
  card.before = (is, gl) => {
    if (is === call && ++n === nth) run(gl);
  };
}

/** All that is asked of a graphics card without any of this, up to the end of the second frame. */
let plainly: { log: string[]; first: string[]; second: string[] };
before(async () => {
  card = { parallel: false, compiles: true, before() {} };
  await visit();
  const world = (await start())!;
  const [first, second] = [frame(world), frame(world)];
  plainly = { log: [...glOf(world).log], first, second };
  leave();
  assert.ok(first.length > 100 && second.length > 20, 'the island is drawn');
});
/** That this one is told the very same from beginning to end, and so does all that it did before any of this. */
function samePlainly(world: World) {
  frame(world);
  frame(world);
  const { log } = glOf(world);
  const at = log.findIndex((l, i) => l !== plainly.log[i]);
  assert.equal(at, -1, `call ${at} is ${log[at]}, not ${plainly.log[at]}`);
  assert.equal(log.length, plainly.log.length);
}
/** That it draws all it should, whatever came before. */
function sameFrames(world: World) {
  assert.deepEqual(frame(world), plainly.first);
  assert.deepEqual(frame(world), plainly.second);
}

test('every shader is begun before anything is drawn, and a match needs no other', async () => {
  await lobby();
  const [{ log, shaders }] = worlds();
  const [link, draw] = [log.lastIndexOf('linkProgram'), log.indexOf(drawn(log)[0])];
  assert.ok(link < draw, 'if three.js has changed, look at compileShadow in scene.ts');
  const made = shaders.length;
  assert.ok(made > 25);
  const world = (await start())!;
  sameFrames(world);
  assert.equal(glOf(world).shaders.length, made);
  assert.equal(worlds().length, 1, 'it goes on with the lobby’s');
});
test('every shader that a match makes by itself is among those got ready', async () => {
  const ready = (await start())!;
  sameFrames(ready);
  card.parallel = false;
  await visit();
  const plain = (await start())!;
  samePlainly(plain);
  const made = new Set(glOf(ready).shaders);
  assert.deepEqual(
    glOf(plain).shaders.filter(s => !made.has(s)),
    [],
  );
});
test('nothing is got ready for whoever has seen it', async () => {
  frame((await start())!);
  samePlainly((await start())!); // a rematch
  await visit();
  samePlainly((await start())!);
});
test('without a way to compile beside the page it starts as it always did', async () => {
  card.parallel = false;
  samePlainly((await start())!);
});
test('a match that starts partway goes on from there', async () => {
  for (const turns of [1, 40, 80]) {
    stored = {};
    await visit();
    await lobby(turns);
    sameFrames((await start())!);
    assert.equal(worlds().length, 1);
  }
});
test('shaders that never get done are left to the first frame', async () => {
  card.compiles = false;
  card.before = call => {
    if (call === 'getProgramParameter') skipped += 100;
  };
  const from = performance.now();
  const world = (await start())!;
  assert.ok(performance.now() - from < 20_000);
  assert.equal(drawn(glOf(world).log).length, 1, 'only the sky');
  sameFrames(world);
  await visit();
  samePlainly((await start())!); // that frame saw to all of them
});

/** Where it can go wrong: the first and a later shader, painting the sky, and drawing one thing after another. */
const STEPS: [call: string, nth: number][] = [
  ['linkProgram', 1],
  ['linkProgram', 20],
  ['getProgramParameter', 1],
  ['drawElements', 1],
  ['drawElements', 12],
  ['drawElementsInstanced', 9],
];
for (const [call, nth] of STEPS) {
  const at = `${call} ${nth}`;
  test(`a match whose getting ready throws starts as it always did (${at})`, async () => {
    when(call, nth, () => {
      throw new Error('no');
    });
    const world = (await start())!;
    samePlainly(world);
    const [broken, whole, ...more] = worlds();
    assert.ok(broken.lost, 'the graphics card has the broken one back');
    assert.equal(whole, glOf(world));
    assert.equal(more.length, 0);
    assert.equal(quiet.mock.callCount(), 1);
  });
  test(`so does one whose lobby threw, and the lobby doesn’t try again (${at})`, async () => {
    when(call, nth, () => {
      throw new Error('no');
    });
    await assert.rejects(lobby(), /no/);
    assert.ok(worlds()[0].lost);
    samePlainly((await start())!);
    assert.equal(worlds().length, 2);
  });
  test(`if the graphics are lost in the lobby the match has new ones (${at})`, async () => {
    when(call, nth, gl => gl.lose());
    await lobby();
    await new Promise(r => setTimeout(r));
    const world = (await start())!;
    assert.notEqual(glOf(world), worlds()[0]);
    sameFrames(world);
  });
  test(`if they are lost as it starts it waits, and goes on once they are back (${at})`, async () => {
    when(call, nth, gl => gl.lose());
    const told: boolean[] = [];
    const world = (await start(stay.signal, lost => told.push(lost)))!;
    await new Promise(r => setTimeout(r));
    assert.deepEqual(told, [true]);
    assert.deepEqual(frame(world), []);
    glOf(world).restore();
    assert.deepEqual(told, [true, false]);
    sameFrames(world);
  });
  test(`leaving meanwhile lets go of it (${at})`, async () => {
    const left = new AbortController();
    when(call, nth, () => setTimeout(() => left.abort()));
    const world = await start(left.signal);
    await new Promise(r => setTimeout(r, 5));
    if (world) assert.deepEqual(frame(world), []);
    assert.ok(worlds()[0].lost);
    assert.equal(worlds().length, 1);
  });
}
test('what goes wrong either way is said, and not tried for ever', async () => {
  card.before = call => {
    if (call === 'drawElements') throw new Error('no');
  };
  await assert.rejects(start(), /no/);
  assert.equal(worlds().length, 2);
});
test('the lobby’s is let go when nobody waits for a match any more', async () => {
  await lobby(30);
  page.drop();
  assert.ok(worlds()[0].lost);
});
test('a finished one that is let go has done its good already', async () => {
  await lobby();
  page.drop();
  samePlainly((await start())!);
});
test('one whose graphics are lost while it waits is forgotten at once', async () => {
  await lobby();
  worlds()[0].lose();
  await new Promise(r => setTimeout(r));
  await lobby(1);
  assert.equal(worlds().length, 2);
});
