import { create, endMatch, expect, pick, start, test, told, type Guest } from './kit.ts';

/** Listens in on whatever reaches the speakers: the game's own music, its effects, and the shared desk. */
const LISTEN = `(() => {
  const heard = (window.heard = { own: [], desk: [] }), connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext)) {
      const a = this.context.createAnalyser();
      a.fftSize = 8192;
      connect.call(this, a);
      (this instanceof GainNode ? heard.own : heard.desk).push(a);
    }
    return connect.call(this, to, ...rest);
  };
  window.peak = a => {
    const d = new Float32Array(a.fftSize);
    a.getFloatTimeDomainData(d);
    return Math.max(...d.map(Math.abs));
  };
})()`;
const peak = (g: Guest, which: 'own' | 'desk') =>
  g.page.evaluate(w => {
    const { heard, peak } = window as any;
    return heard[w][0] ? peak(heard[w][0]) : 0;
  }, which);

test('the music slider turns the tanks’ own music, and no other music plays', async ({ visit }) => {
  const g = await visit('Tanker');
  await g.page.addInitScript(LISTEN);
  await create(g);
  await pick(g, 'Tanks Rebirth');
  await start(g);
  await told(g, () => g.last!.view.phase === 'play', 'the mission began');
  await expect.poll(() => peak(g, 'own')).toBeGreaterThan(0.005);
  expect(await peak(g, 'desk')).toBeLessThan(0.0001);

  await g.page.locator('#openoptions').click();
  const music = g.page.locator('#options [data-channel=music]');
  await music.fill('0');
  await expect.poll(() => peak(g, 'own')).toBeLessThan(0.0001);
  await music.fill('100');
  await expect.poll(() => peak(g, 'own')).toBeGreaterThan(0.02);
  await g.page.locator('#closeoptions').click();
  await endMatch(g);
});
