// What leaves for each person in the voice call: next to nothing in silence, and nothing while muted.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HUSH, Sending, lossOf, sparing } from '../client/sending.ts';

const sdp = (...lines: string[]) => ['v=0', 'm=audio 9 UDP/TLS/RTP/SAVPF 111 63 0', ...lines, ''].join('\r\n');
const OPUS = 'a=rtpmap:111 opus/48000/2';

test('the other side’s description asks for silence to be spared, and is otherwise as it came', () => {
  const chrome = sdp(OPUS, 'a=fmtp:111 minptime=10;useinbandfec=1', 'a=rtpmap:63 red/48000/2', 'a=fmtp:63 111/111');
  assert.deepEqual(sparing({ type: 'offer', sdp: chrome }), {
    type: 'offer',
    sdp: chrome.replace('useinbandfec=1', 'useinbandfec=1;usedtx=1'),
  });
  const firefox = sdp('a=fmtp:109 maxplaybackrate=48000;stereo=1;useinbandfec=1', 'a=rtpmap:109 opus/48000/2');
  assert.match(sparing({ type: 'answer', sdp: firefox }).sdp!, /^a=fmtp:109 .*useinbandfec=1;usedtx=1\r$/m);
  for (const as of [
    sdp(OPUS), // nowhere to say it
    sdp(OPUS, 'a=fmtp:63 111/111'),
    sdp(OPUS, 'a=fmtp:111 usedtx=1;minptime=10'),
    sdp(OPUS, 'a=fmtp:111 minptime=10;usedtx=0'),
    sdp('a=rtpmap:0 PCMU/8000', 'a=fmtp:0 x=1'),
    'nonsense',
    undefined,
    7 as unknown as string,
  ]) {
    const d = { type: 'offer' as const, sdp: as };
    assert.equal(sparing(d), d);
  }
});

test('one packet lost of the few that someone quiet sends is no trouble, and real loss still is', () => {
  assert.equal(lossOf(12, 1), 0);
  assert.equal(lossOf(0, 0), 0);
  assert.equal(lossOf(230, 20), 8);
  assert.equal(lossOf(10, 240), 96);
});

/** A sender that does as it is told only when `settle` is called, in order, as browsers do. */
function fake() {
  const asked: (() => void)[] = [];
  const calls: string[] = [];
  const problems: unknown[] = [];
  const f = {
    on: true,
    refuse: false,
    calls,
    problems,
    sender: {
      getParameters: () => ({ encodings: [{ active: f.on }] }) as RTCRtpSendParameters,
      setParameters({ encodings: [{ active }] }: RTCRtpSendParameters) {
        calls.push(active ? 'start' : 'stop');
        const { refuse } = f;
        return new Promise<undefined>((done, fail) => {
          asked.push(() => {
            if (refuse) return fail(new Error('refused'));
            f.on = !!active;
            done(undefined);
          });
        });
      },
    },
    s: null as unknown as Sending,
    settle: async () => {
      for (const run of asked.splice(0)) run();
      await new Promise(go => setImmediate(go));
    },
  };
  f.s = new Sending(f.sender, e => problems.push(e));
  return f;
}

test('muted for a while, nothing is sent, and unmuted, it starts again at once', async () => {
  const f = fake();
  for (let t = 0; t < 5; t += 0.1) f.s.keep(false, t);
  assert.deepEqual(f.calls, [], 'someone who never mutes is left alone');
  f.s.keep(true, 5);
  f.s.keep(true, 5 + HUSH / 2);
  f.s.keep(false, 5.6);
  f.s.keep(true, 5.7);
  f.s.keep(true, 5.7 + HUSH * 0.9);
  assert.deepEqual(f.calls, [], 'pressed on and off, it counts from the last press');
  for (let t = 5.7 + HUSH; t < 9; t += 0.1) f.s.keep(true, t);
  await f.settle();
  assert.deepEqual([f.calls, f.on], [['stop'], false]);
  f.s.keep(false, 9);
  assert.deepEqual(f.calls, ['stop', 'start']);
  await f.settle();
  f.s.keep(false, 9.1);
  assert.deepEqual([f.calls.length, f.on], [2, true]);
  f.s.keep(true, 10);
  f.s.keep(true, 10 + HUSH);
  await f.settle();
  assert.equal(f.on, false, 'and as often as they like');
});

test('unmuted before the browser has stopped sending, or in whichever order it does things, they are heard', async () => {
  const f = fake();
  f.s.keep(true, 0);
  f.s.keep(true, HUSH);
  f.s.keep(false, HUSH + 0.01);
  await f.settle();
  assert.deepEqual([f.calls, f.on], [['stop', 'start'], true]);

  const g = fake();
  g.s.keep(true, 0);
  g.s.keep(true, HUSH);
  await g.settle();
  g.s.keep(false, 2);
  const { getParameters } = g.sender;
  g.sender.getParameters = () => ({ encodings: [{ active: false }] }) as RTCRtpSendParameters;
  await g.settle();
  g.sender.getParameters = getParameters;
  g.on = false;
  g.s.keep(false, 2.1);
  await g.settle();
  assert.equal(g.on, true);
});

test('muted again while it is still starting, it stops once that has lasted', async () => {
  const f = fake();
  f.s.keep(true, 0);
  f.s.keep(true, HUSH);
  await f.settle();
  f.s.keep(false, 2);
  f.s.keep(true, 2.1);
  await f.settle();
  assert.equal(f.on, true);
  for (let t = 2.2; t < 2.2 + HUSH; t += 0.1) f.s.keep(true, t);
  await f.settle();
  assert.deepEqual([f.calls, f.on], [['stop', 'start', 'stop'], false]);
});

test('an answer that comes so late that they have muted again doesn’t keep them from being heard later', async () => {
  const answers: (() => void)[] = [];
  let on = true;
  const s = new Sending(
    {
      getParameters: () => ({ encodings: [{ active: on }] }) as RTCRtpSendParameters,
      setParameters: ({ encodings: [{ active }] }) =>
        new Promise(done => {
          answers.push(() => {
            on = !!active;
            done(undefined);
          });
        }),
    },
    e => assert.fail(String(e)),
  );
  const answer = async () => {
    answers.shift()!();
    await new Promise(go => setImmediate(go));
  };
  s.keep(true, 0);
  s.keep(true, HUSH);
  await answer();
  // Asked twice to start, and to stop again once the first has been answered.
  s.keep(false, 2);
  s.keep(false, 2.1);
  await answer();
  s.keep(true, 2.2);
  s.keep(true, 2.2 + HUSH);
  while (answers.length) await answer();
  s.keep(false, 6);
  while (answers.length) await answer();
  assert.equal(on, true);
});

test('a browser that won’t stop sending goes on as before, and one that won’t start is asked until it does', async () => {
  const f = fake();
  f.refuse = true;
  for (let t = 0; t < 4; t += 0.1) {
    f.s.keep(true, t);
    await f.settle();
  }
  for (let t = 4; t < 5; t += 0.1) f.s.keep(false, t);
  assert.deepEqual([f.calls, f.on, f.problems.length], [['stop'], true, 1]);

  const g = fake();
  g.s.keep(true, 0);
  g.s.keep(true, HUSH);
  await g.settle();
  g.refuse = true;
  g.s.keep(false, 2);
  await g.settle();
  assert.equal(g.on, false);
  g.refuse = false;
  g.s.keep(false, 2.1);
  await g.settle();
  assert.equal(g.on, true);

  // Browsers from before there was anything to set.
  for (const none of [{}, { getParameters: () => ({}) }, { getParameters: () => ({ encodings: [] }) }]) {
    const problems: unknown[] = [];
    const s = new Sending(none as unknown as RTCRtpSender, e => problems.push(e));
    for (let t = 0; t < 3; t += 0.1) s.keep(true, t);
    await new Promise(go => setImmediate(go));
    s.keep(false, 3);
    await new Promise(go => setImmediate(go));
    assert.equal(problems.length, 1);
  }
});
