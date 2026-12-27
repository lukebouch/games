import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browserOf, held, issuesIn, issuesOf, micProblem, micSteps, summary, type Found } from '../client/checks.ts';

const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const good: Found = {
  graphics: { gpu: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)', webgl2: true, slow: false },
  reached: true,
  gaps: Array(45).fill(16.7),
  micBlocked: false,
};
const ids = (more: Found, kind = browserOf(CHROME)) => issuesOf({ ...good, ...more }, kind).map(i => i.id);

test('tells browsers apart, as each has its settings somewhere else', () => {
  assert.equal(browserOf(CHROME), 'Chrome');
  assert.equal(browserOf(CHROME, { brave: true }), 'Brave');
  assert.equal(browserOf(`${CHROME} Edg/143.0.0.0`), 'Edge');
  assert.equal(browserOf(`${CHROME} OPR/125.0.0.0`), 'Opera');
  assert.equal(browserOf(MAC), 'Safari');
  assert.equal(browserOf(MAC, { touches: 5 }), 'iOS');
  assert.equal(browserOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) [FBAN/MessengerForiOS]'), 'app');
});

test('a browser with nothing wrong, or not looked at yet, has nothing to fix', () => {
  assert.deepEqual(ids({}), []);
  assert.deepEqual(issuesOf({}, 'Chrome'), []);
});

test('drawing without the graphics card is caught by its name, by the browser’s word, or by there being no WebGL', () => {
  for (const gpu of [
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))',
    'llvmpipe (LLVM 15.0.7)',
    'ANGLE (Microsoft, Microsoft Basic Render Driver)',
  ])
    assert.deepEqual(ids({ graphics: { gpu, webgl2: true, slow: false } }), ['graphics'], gpu);
  assert.deepEqual(ids({ graphics: { webgl2: true, slow: true } }), ['graphics']);
  const none = { graphics: { webgl2: false, slow: false } };
  assert.deepEqual(ids(none), ['graphics']);
  assert.equal(issuesOf(none, 'Edge')[0].address, 'edge://settings/system');
});

test('a screen held to 30 is told from a page that stutters', () => {
  assert.equal(held(Array(45).fill(33.3)), true);
  assert.equal(held(Array.from({ length: 45 }, (_, i) => (i % 3 ? 50 : 16.7))), false);
  assert.equal(held([33, 33, 33]), false);
  assert.deepEqual(ids({ gaps: Array(45).fill(33.3) }), ['frames']);
  // Being slow comes from the graphics, so it isn't blamed on a battery saver as well.
  assert.deepEqual(ids({ gaps: Array(45).fill(33.3), graphics: { webgl2: true, slow: true } }), ['graphics']);
});

test('the worst comes first', () => {
  assert.deepEqual(ids({ micBlocked: true, reached: false, graphics: { webgl2: false, slow: false } }), [
    'graphics',
    'connection',
    'mic',
  ]);
});

test('each way a microphone can fail has its own way to put it right', () => {
  assert.equal(micProblem('NotAllowedError'), 'blocked');
  assert.equal(micProblem('NotFoundError'), 'none');
  assert.equal(micProblem('NotReadableError'), 'busy');
  assert.equal(micSteps('quiet', 'Edge').address, 'edge://settings/content/microphone');
  assert.equal(micSteps('quiet', 'Safari').address, undefined);
});

test('an admin is told enough to see the same issues, but for the connection, which they had to have', () => {
  const kind = browserOf(CHROME);
  const software = { gpu: 'llvmpipe', webgl2: true, slow: false };
  for (const more of [
    {},
    { graphics: software, micBlocked: true },
    { graphics: { webgl2: false, slow: false } },
    { gaps: Array(45).fill(33.3) },
  ] as Found[]) {
    const all = { ...good, ...more };
    assert.deepEqual(issuesIn(summary(all, kind)), issuesOf(all, kind));
  }
  assert.deepEqual(
    issuesIn(summary({}, 'app')).map(i => i.id),
    ['app'],
  );
});
