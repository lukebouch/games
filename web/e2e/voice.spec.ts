// The voice call, between real browsers with a pretend microphone that beeps.
import { create, drawn, endMatch, expect, join, pad, pick, start, test, told, type Guest } from './kit.ts';

/** All the sound each connection has brought so far. Chrome's own total stops for whoever goes through the mixer. */
const hearing = (g: Guest) =>
  g.page.evaluate(() => {
    const { pcs, brought } = window as any as { pcs: RTCPeerConnection[]; brought: Map<RTCPeerConnection, number> };
    return pcs.filter(p => p.connectionState === 'connected').map(p => brought.get(p) ?? 0);
  });
/** Keeps what they connect with, for `hearing`. */
async function listenIn(g: Guest) {
  // As somebody who has said yes to the microphone. Chrome hides the address of whoever hasn't behind a name that it
  // asks the network about, and where that gets no answer nobody connects.
  await g.ctx.grantPermissions(['microphone']);
  await g.page.addInitScript(() => {
    const Real = RTCPeerConnection;
    const all: RTCPeerConnection[] = [];
    (window as any).pcs = all;
    const brought = ((window as any).brought = new Map<RTCPeerConnection, number>());
    setInterval(() => {
      for (const p of all)
        for (const r of p.getReceivers())
          for (const { audioLevel = 0 } of r.getSynchronizationSources())
            brought.set(p, (brought.get(p) ?? 0) + audioLevel);
    }, 50);
    window.RTCPeerConnection = class extends Real {
      constructor(c?: RTCConfiguration) {
        super({ ...c, iceServers: [] });
        all.push(this);
      }
    };
  });
}
/** Sound arrives from this many people, and keeps coming. */
async function hears(g: Guest, n: number) {
  await expect
    .poll(async () => (await hearing(g)).filter(e => e > 0).length, {
      message: `${g.name} hears ${n}`,
      timeout: 30_000,
    })
    .toBe(n);
  const before = await hearing(g);
  await expect
    .poll(async () => (await hearing(g)).every((e, i) => e > before[i]), {
      message: `${g.name} still hears them`,
      timeout: 15_000,
    })
    .toBe(true);
}
/** They ask to join the call, and the host lets them in. */
async function letIn(host: Guest, g: Guest) {
  await g.page.locator('#call').click();
  await expect(g.page.locator('#asking')).toBeVisible();
  await host.page.locator('#asks').click();
  await host.page.locator(`#letin [data-ask="${g.id} yes"]`).click();
  await expect(g.page.locator('#mic')).toBeVisible();
}
const speaking = (g: Guest, who: Guest) => g.page.locator(`#seats [data-who="${who.id}"][data-speaking]`);
/** The microphone beeps every half second, and the light lasts 350 ms. Polling a second apart can miss every flash. */
const sawSpeaking = (g: Guest, who: Guest) =>
  expect
    .poll(() => speaking(g, who).count(), { message: `${g.name} sees ${who.name} speaking`, intervals: [80] })
    .toBe(1);

test('returning to a room restores a recent call muted, unless they hung up or five minutes passed', async ({
  visit,
}) => {
  const a = await visit('Ann');
  const { page } = a;
  const code = await create(a);
  await page.locator('#call').click();
  await expect(page.locator('#mic kbd')).toHaveText('J');
  await expect(page.locator('#seats .talk')).toBeVisible(); // the microphone is open, so there is something to mute
  await page.keyboard.press('j');
  await expect(page.locator('#seats .talk.muted')).toBeVisible();
  await page.locator('#leave').click();
  await create(a);
  await expect(page.locator('#call')).toBeVisible();
  await page.locator('#leave').click();
  await page.locator('#room').fill(code);
  await page.locator('#enter').click();
  await expect(page.locator('#seats .talk.muted')).toBeVisible();
  await page.locator('#hangup').click();
  await page.reload();
  await join(a, code);
  await expect(page.locator('#call')).toBeVisible();

  await page.locator('#call').click();
  await expect(page.locator('#seats .talk.on')).toBeVisible();
  await page.locator('#leave').click();
  await page.clock.setFixedTime(new Date(Date.now() + 5 * 60_000));
  await join(a, code);
  await expect(page.locator('#call')).toBeVisible();
});

test('a call in the room goes on through games, dropped connections and people coming and going', async ({ visit }) => {
  const a = await visit('Ann');
  const b = await visit('Bea');
  const c = await visit('Cal');
  const all = [a, b, c];
  for (const g of all) await listenIn(g);
  const code = await create(a);
  await join(b, code);
  await join(c, code);
  await a.page.locator('#call').click();
  await letIn(a, b);
  await letIn(a, c);
  for (const g of all) await hears(g, 2);
  await sawSpeaking(a, b);
  await sawSpeaking(a, a);

  await b.page.keyboard.press('KeyJ');
  await expect(b.page.locator('#mic')).toHaveAttribute('aria-pressed', 'true');
  await expect(a.page.locator(`#seats [data-who="${b.id}"] .talk`)).toHaveClass(/muted/);
  await expect(speaking(a, b)).toHaveCount(0);
  await b.page.locator('#mic').click();

  await pick(a, 'Boom Party');
  await start(a, all);
  await drawn(a);
  for (const g of all) await hears(g, 2);
  await endMatch(a);
  await a.page.locator('#change').click();
  await pick(a, 'Night Shift');
  await start(a, all);
  for (const g of all) await hears(g, 2);
  await endMatch(a);

  const { sock } = b;
  await b.page.evaluate(() => (window as any).dropAll());
  await told(b, () => b.sock !== sock, 'back');
  await expect.poll(() => b.page.locator('.talk:is(.on)').count(), { timeout: 30_000 }).toBeGreaterThan(2);
  for (const g of all) await hears(g, 2);

  await c.page.locator('#hangup').click();
  await expect(c.page.locator('#call')).toBeVisible();
  for (const g of [a, b]) await hears(g, 1);
  expect(await hearing(c)).toEqual([]);
  await c.page.locator('#call').click();
  for (const g of all) await hears(g, 2);
  await c.page.locator('#leave').click();
  for (const g of [a, b]) await hears(g, 1);
});

/** Packets of sound sent so far, to everyone they are connected to. */
const sent = (g: Guest) =>
  g.page.evaluate(async () => {
    let n = 0;
    for (const p of (window as any).pcs as RTCPeerConnection[])
      if (p.connectionState === 'connected')
        for (const s of (await p.getStats()).values()) if (s.type === 'outbound-rtp') n += s.packetsSent;
    return n;
  });
/** Over a second and a half. */
async function sending(g: Guest) {
  const before = await sent(g);
  await g.page.waitForTimeout(1500);
  return (await sent(g)) - before;
}
/** How long sound waits in their browser before it is played, in seconds, over a second and a half. */
async function late(g: Guest) {
  const waited = () =>
    g.page.evaluate(async () => {
      const [p] = ((window as any).pcs as RTCPeerConnection[]).filter(c => c.connectionState === 'connected');
      for (const s of (await p.getStats()).values())
        if (s.type === 'inbound-rtp') return [s.jitterBufferDelay, s.jitterBufferEmittedCount] as [number, number];
      throw new Error('nothing arrives');
    });
  const [delay, played] = await waited();
  await g.page.waitForTimeout(1500);
  const [then, more] = await waited();
  return (then - delay) / (more - played);
}
/** What their page tells the server of how it hears the only other person: whether sound arrives, and how much is lost. */
function linked(g: Guest) {
  const said: { arriving: number; lost: number }[] = [];
  g.page.on('websocket', ws =>
    ws.on('framesent', f => {
      const m = JSON.parse(String(f.payload));
      if (m.t === 'voice') for (const l of m.links) if (l[1] === 1) said.push({ arriving: l[5], lost: l[4] });
    }),
  );
  return said;
}

test('muted, nothing is sent, and unmuted, they are heard, also after a reload, a dropped connection or quick presses', async ({
  visit,
}) => {
  const a = await visit('Ann');
  const b = await visit('Bea');
  for (const g of [a, b]) await listenIn(g);
  const reports = linked(a);
  const code = await create(a);
  await join(b, code);
  await a.page.locator('#call').click();
  await letIn(a, b);
  for (const g of [a, b]) await hears(g, 1);
  expect(await sending(b)).toBeGreaterThan(5);

  const mic = b.page.locator('#mic');
  const muted = (g: Guest) => expect(g.page.locator('#mic')).toHaveAttribute('aria-pressed', 'true');
  await mic.click();
  await muted(b);
  await expect.poll(() => sending(b)).toBe(0);
  // It goes on for long enough to be reported, and isn't taken for a broken call.
  const from = reports.length;
  await expect.poll(() => reports.length, { timeout: 30_000 }).toBeGreaterThan(from + 1);
  await mic.click();
  await hears(a, 1);
  // Chrome plays what follows a gap a second late when it is made by taking the microphone out.
  expect(await late(a)).toBeLessThan(0.5);
  const back = reports.length;
  await expect.poll(() => reports.length, { timeout: 30_000 }).toBeGreaterThan(back + 1);
  expect(reports.slice(from)).toEqual(reports.slice(from).map(() => ({ arriving: 1, lost: 0 })));

  for (let i = 0; i < 6; i++) await mic.click();
  await hears(a, 1);
  for (let i = 0; i < 5; i++) await mic.click();
  await muted(b);
  await expect.poll(() => sending(b)).toBe(0);
  await expect(speaking(a, b)).toHaveCount(0);

  const { sock } = b;
  await b.page.evaluate(() => (window as any).dropAll());
  await told(b, () => b.sock !== sock, 'back');
  await expect(a.page.locator(`#seats [data-who="${b.id}"] .talk`)).toHaveClass(/muted/);
  await expect.poll(() => sending(b)).toBe(0);
  await hears(b, 1);
  await mic.click();
  await hears(a, 1);
  await mic.click();
  await b.page.reload();
  await join(b, code);
  await muted(b);
  await hears(b, 1);
  await expect.poll(() => sending(b)).toBe(0);
  await mic.click();
  await hears(a, 1);
  expect(await sending(a)).toBeGreaterThan(5);
});

test('with the microphone open in a quiet room only a few packets are sent, and it isn’t taken for a broken call', async ({
  visit,
}) => {
  const a = await visit('Ann');
  const b = await visit('Bea');
  for (const g of [a, b]) await listenIn(g);
  await b.page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      const to = ctx.createMediaStreamDestination();
      // A quiet room is faint noise. A steady tone, however faint, is sent as sound.
      const room = ctx.createBufferSource();
      room.buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const noise = room.buffer.getChannelData(0);
      for (let i = 0; i < noise.length; i++) noise[i] = (Math.random() - 0.5) * 0.001;
      room.loop = true;
      room.connect(to);
      room.start();
      const voice = ctx.createOscillator();
      const loud = ctx.createGain();
      loud.gain.value = 0.3;
      voice.connect(loud).connect(to);
      voice.start();
      (window as any).talks = (on: boolean) => {
        loud.gain.value = on ? 0.3 : 0;
      };
      return to.stream;
    };
  });
  const reports = linked(a);
  await join(b, await create(a));
  await a.page.locator('#call').click();
  await letIn(a, b);
  await hears(b, 1);
  // Quiet is told by how loud they talk, so first they have to have talked.
  await expect(speaking(a, b)).toHaveCount(1);
  await b.page.evaluate(() => (window as any).talks(false));
  await expect.poll(() => sending(b)).toBeLessThan(15);
  const from = reports.length;
  await expect.poll(() => reports.length, { timeout: 30_000 }).toBeGreaterThan(from + 2);
  expect(reports.slice(from)).toEqual(reports.slice(from).map(() => ({ arriving: 1, lost: 0 })));
  await expect(speaking(a, b)).toHaveCount(0);
  await b.page.evaluate(() => (window as any).talks(true));
  await expect(speaking(a, b)).toHaveCount(1);
  expect(await sending(b)).toBeGreaterThan(60);
});

test('in a browser that refuses to send less, the call works as it did, and nobody muted is heard', async ({
  visit,
}) => {
  const a = await visit('Ann');
  const b = await visit('Bea');
  for (const g of [a, b]) await listenIn(g);
  await b.page.addInitScript(() => {
    const w = window as any;
    w.refused = [];
    const agree = RTCPeerConnection.prototype.setRemoteDescription as any;
    RTCPeerConnection.prototype.setRemoteDescription = async function (this: RTCPeerConnection, d: any) {
      if (d.sdp.includes('usedtx')) {
        w.refused.push('dtx');
        throw new DOMException('', 'OperationError');
      }
      return agree.call(this, d);
    } as any;
    RTCRtpSender.prototype.setParameters = async () => {
      w.refused.push('stop');
      throw new DOMException('', 'InvalidModificationError');
    };
  });
  await join(b, await create(a));
  await a.page.locator('#call').click();
  await letIn(a, b);
  for (const g of [a, b]) await hears(g, 1);
  await b.page.locator('#mic').click();
  await expect.poll(() => b.page.evaluate(() => (window as any).refused)).toEqual(['dtx', 'stop']);
  expect(await sending(b)).toBeGreaterThan(60);
  const heard = await hearing(a);
  await a.page.waitForTimeout(1500);
  expect((await hearing(a))[0] - heard[0]).toBeLessThan(0.01);
  await b.page.locator('#mic').click();
  await hears(a, 1);
});

const output = (g: Guest) =>
  g.page.evaluate(async () => {
    // The newest mixed voice, and whether each person's own <audio> is muted. Chrome's own count of sound received
    // stops for one that is.
    const w = window as any;
    const rms = (n: AnalyserNode) => {
      const d = new Float32Array(n.fftSize);
      n.getFloatTimeDomainData(d);
      return Math.sqrt(d.reduce((a, v) => a + v * v, 0) / d.length);
    };
    let loudest = 0;
    // For a while rather than so many times: a page busy drawing a game may get round to it only now and then.
    for (const end = performance.now() + 1800; performance.now() < end;) {
      const n = (w.mixed as AnalyserNode[]).at(-1);
      if (n) loudest = Math.max(loudest, rms(n));
      await new Promise(go => setTimeout(go, 30));
    }
    return { loudest, muted: (w.sounds as HTMLAudioElement[]).filter(a => a.srcObject).map(a => a.muted) };
  });
/** Listens to each voice where it leaves the mixer, after everything has been done to it. */
const tapMixer = (g: Guest) =>
  g.page.addInitScript(() => {
    const w = window as any;
    const RealAudio = Audio;
    const source = AudioContext.prototype.createMediaStreamSource;
    const connect = AudioNode.prototype.connect as any;
    const voices = new WeakSet<AudioNode>();
    w.sounds = [];
    w.mixed = [];
    w.Audio = function () {
      const e = new RealAudio();
      w.sounds.push(e);
      return e;
    };
    AudioContext.prototype.createMediaStreamSource = function (s) {
      const n = source.call(this, s);
      voices.add(n);
      return n;
    };
    AudioNode.prototype.connect = function (this: AudioNode, to: any, ...rest: any[]) {
      if (voices.has(this) && to instanceof AudioNode) {
        if (to === this.context.destination) {
          const tap = this.context.createAnalyser();
          connect.call(this, tap);
          w.mixed.push(tap);
        } else {
          voices.add(to);
        }
      }
      return connect.call(this, to, ...rest);
    } as any;
  });
test('each person has their own volume, kept when they come back and after a reload', async ({ visit }) => {
  const a = await visit('Ann');
  const b = await visit('Bea');
  const c = await visit('Cal');
  const all = [a, b, c];
  for (const g of all) await listenIn(g);
  await tapMixer(a);
  const code = await create(a);
  await join(b, code);
  await join(c, code);
  const slider = (g: Guest) => a.page.locator(`#options [data-voice="${g.id}"]`);
  const sound = a.page.locator('#openoptions');
  await sound.click();
  await expect(a.page.locator('#options [data-voice]')).toHaveCount(0);
  await a.page.locator('#closeoptions').click();
  await a.page.locator('#call').click();
  await letIn(a, b);
  await letIn(a, c);
  for (const g of all) await hears(g, 2);
  // Evened out, everyone goes through the mixer.
  await expect.poll(async () => (await output(a)).muted).toEqual([true, true]);
  expect((await output(a)).loudest).toBeGreaterThan(0.001);
  await a.page.locator('#openroom').click();
  await a.page.locator('#roomsettings label', { hasText: 'Even out voices' }).locator('select').selectOption('0');
  await a.page.locator('#roomsettings').getByRole('button', { name: 'Done' }).click();
  await expect.poll(() => output(a)).toEqual({ loudest: 0, muted: [false, false] });

  await sound.click();
  await expect(slider(b)).toHaveValue('100');
  await expect(slider(a)).toHaveCount(0);
  await slider(b).fill('0');
  expect(await output(a)).toEqual({ loudest: 0, muted: expect.arrayContaining([true, false]) });
  await sawSpeaking(a, b);
  await slider(b).fill('25');
  await expect.poll(async () => (await output(a)).loudest).toBeGreaterThan(0.001);
  const quiet = (await output(a)).loudest;
  await slider(b).fill('50');
  await expect.poll(async () => (await output(a)).loudest).toBeGreaterThan(quiet * 3);
  await expect(slider(c)).toHaveValue('100');

  // Someone leaving or coming back while it is open.
  await b.page.locator('#hangup').click();
  await expect(slider(b)).toHaveCount(0);
  await a.page.evaluate(() => {
    (window as any).mixed.length = 0;
  });
  await b.page.locator('#call').click();
  await expect(slider(b)).toHaveValue('50');
  await sawSpeaking(a, b);
  await expect.poll(async () => (await output(a)).loudest).toBeGreaterThan(quiet * 3);
  await a.page.locator('#closeoptions').click();
  await a.page.reload();
  await join(a, code);
  await expect(a.page.locator('#mic')).toBeVisible();
  await expect.poll(async () => (await output(a)).loudest).toBeGreaterThan(quiet * 3);
  await expect.poll(async () => (await output(a)).muted.filter(m => m).length).toBe(1);
  await sound.click();
  await expect(slider(b)).toHaveValue('50');
  await expect(slider(c)).toHaveValue('100');
  await a.page.setViewportSize({ width: 360, height: 400 });
  expect(await a.page.locator('#options').evaluate(d => d.scrollWidth <= d.clientWidth)).toBe(true);
});

test('in Paintball, the other team out of earshot is silent until the host turns proximity chat off mid-match', async ({
  visit,
}) => {
  const a = await visit('Ann');
  const b = await visit('Bea');
  for (const g of [a, b]) await listenIn(g);
  await tapMixer(a);
  await join(b, await create(a));
  await a.page.locator('#call').click();
  await letIn(a, b);
  await hears(a, 1);
  await pick(a, 'Paintball');
  const choose = (g: Guest, where: string, label: string, to: string) =>
    g.page.locator(`${where} label`, { hasText: label }).locator('select').selectOption({ label: to });
  await start(a, [a, b]);
  await b.page.locator('#openoptions').click();
  await expect(b.page.locator('#roomoptions')).toHaveCount(0);
  await b.page.keyboard.press('Escape');
  await a.page.locator('#openoptions').click();
  await expect(a.page.locator('#roomoptions select')).toHaveCount(4);
  await choose(a, '#roomoptions', 'Voices carry', 'Not far');
  await expect
    .poll(
      async () => {
        const o = await output(a);
        return o.muted.length === 1 && o.muted[0] && o.loudest < 0.001;
      },
      { timeout: 30_000 },
    )
    .toBe(true);
  await choose(a, '#roomoptions', 'Proximity chat', 'Off');
  await expect(b.page.locator('#feed')).toContainText('Ann set Proximity chat to Off');
  await expect.poll(async () => (await output(a)).loudest).toBeGreaterThan(0.001);
  await a.page.locator('#closeoptions').click();
});

test('someone without a microphone can still listen', async ({ visit }) => {
  const a = await visit('Ann');
  const b = await visit('Bea');
  for (const g of [a, b]) await listenIn(g);
  await b.ctx.clearPermissions();
  await b.page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('', 'NotFoundError');
    };
  });
  await join(b, await create(a));
  await a.page.locator('#call').click();
  await letIn(a, b);
  for (const g of [a, b]) await g.page.locator('#hangup').click();
  // Whoever offers, whether it is the one who can speak or not. Let in once, they join again without asking.
  for (const order of [
    [a, b],
    [b, a],
  ]) {
    for (const g of order) await g.page.locator('#call').click();
    await hears(b, 1);
    await expect(b.page.locator('#mic')).toBeDisabled();
    await expect(b.page.locator('#notice')).toContainText('You can hear the call but not speak.');
    await expect(a.page.locator(`#seats [data-who="${b.id}"] .talk`)).toHaveClass(/muted/);
    for (const g of order) await g.page.locator('#hangup').click();
  }
});

/** Their microphone opens only once the page calls `allow`. */
const holdMic = (g: Guest) =>
  g.page.addInitScript(() => {
    const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    const w = window as any;
    navigator.mediaDevices.getUserMedia = async o => {
      await new Promise<void>(go => {
        w.allow = go;
      });
      return (w.mic = await get(o));
    };
  });

test('muted while the microphone is still opening, they join muted', async ({ visit }) => {
  const a = await visit('Ann');
  const { page } = a;
  await holdMic(a);
  await create(a);
  const mic = page.locator('#mic');
  const live = () => page.evaluate(() => (window as any).mic?.getAudioTracks().map((t: MediaStreamTrack) => t.enabled));
  for (const mute of [() => page.keyboard.press('j'), () => mic.click()]) {
    await page.locator('#call').click();
    await expect(mic).toHaveAttribute('aria-pressed', 'false');
    await mute();
    await expect(mic).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(() => (window as any).allow());
    await expect(page.locator('#seats .talk.muted')).toBeVisible();
    expect(await live()).toEqual([false]);
    await mic.click();
    await expect(page.locator('#seats .talk:not(.muted)')).toBeVisible();
    expect(await live()).toEqual([true]);
    await page.locator('#hangup').click();
    await expect(page.locator('#seats .talk')).toHaveCount(0);
  }
});

test('turned away while waiting for the microphone, nothing is left on', async ({ visit }) => {
  const a = await visit('Ann');
  await holdMic(a);
  await create(a);
  await a.page.locator('#call').click();
  await a.page.locator('#hangup').click();
  await a.page.evaluate(() => (window as any).allow());
  await expect
    .poll(() =>
      a.page.evaluate(() => (window as any).mic?.getTracks().every((t: MediaStreamTrack) => t.readyState === 'ended')),
    )
    .toBe(true);
  await expect(a.page.locator('#call')).toBeVisible();
  expect(a.room!.players[0].voice).toBeUndefined();
});

test('the bar has room for the call on a phone', async ({ visit }) => {
  test.setTimeout(400_000);
  const g = await visit('Thumbs', { viewport: { width: 360, height: 667 }, hasTouch: true, isMobile: true });
  await listenIn(g);
  await create(g);
  const { GAMES } = await import('./games.ts');
  for (const { id, name } of GAMES) {
    await pick(g, name);
    if (await g.page.locator('#start').isDisabled()) {
      await g.page.locator('#change').tap();
      continue;
    }
    await start(g);
    if (id === 'paintball' || id === 'splashdown')
      await g.page.locator(':is(.pb-gear:not(.pb-view),.sd-gear:not(.sd-view))').tap();
    for (const call of [false, true]) {
      for (const [width, height] of [
        [360, 667],
        [667, 360],
      ]) {
        if (call && (await g.page.locator('#call').isVisible())) {
          await g.page.locator('#call').tap();
          await expect(g.page.locator('#mic')).toBeVisible();
        }
        await g.page.setViewportSize({ width, height });
        await g.page.waitForTimeout(300);
        const bad = await g.page.locator('#tools').evaluate(
          (t, wide) =>
            [...t.children]
              .filter(e => (e as HTMLElement).getClientRects().length)
              .filter(e => {
                const r = e.getBoundingClientRect();
                return r.left < -1 || r.right > wide + 1 || r.top < -1;
              })
              .map(e => `${e.id} ${e.getBoundingClientRect().left}-${e.getBoundingClientRect().right}`),
          width,
        );
        expect.soft(bad, `${name} at ${width}${call ? ' in the call' : ''}`).toEqual([]);
      }
    }
    await g.page.setViewportSize({ width: 360, height: 667 });
    await endMatch(g);
    await g.page.locator('#hangup').tap();
    await g.page.locator('#change').tap();
  }
});

test('the host lets each person into the call, from the lobby or mid-match, by mouse, keyboard or controller', async ({
  visit,
}) => {
  const a = await visit('Ann', { pad: true });
  const b = await visit('Bea');
  const c = await visit('Cal');
  for (const g of [a, b, c]) await listenIn(g);
  const code = await create(a);
  await join(b, code);
  await join(c, code);
  await a.page.locator('#call').click();
  await expect(a.page.locator('#mic')).toBeVisible(); // the host is in without asking

  // Asking, they wait, and can see so. Nobody connects to them meanwhile.
  await b.page.locator('#call').click();
  await expect(b.page.locator('#asking')).toContainText('Asking the host');
  await expect(a.page.locator('#asks')).toContainText('Bea asks to join the call');
  await expect(a.page.locator('#notice')).toContainText('Bea asks to join the call.');
  await expect(c.page.locator(`#seats [data-who="${b.id}"] .talk`)).toHaveClass(/asking/);
  expect(await a.page.evaluate(() => (window as any).pcs.length)).toBe(0);
  // They can stop asking.
  await b.page.locator('#hangup').click();
  await expect(b.page.locator('#call')).toBeVisible();
  await expect(a.page.locator('#asks')).toHaveCount(0);

  // Told no, they hear so, and asking again at once is no use.
  await c.page.locator('#call').click();
  await expect(a.page.locator('#asks')).toBeVisible();
  await a.page.keyboard.press('KeyL');
  await expect(a.page.locator('#letin')).toBeVisible();
  await a.page.locator(`#letin [data-ask="${c.id} no"]`).click();
  await expect(a.page.locator('#letin')).toBeHidden();
  await expect(c.page.locator('#notice')).toContainText(
    'The host didn’t let you into the call. You can ask again in 60 seconds.',
  );
  await expect(c.page.locator('#call')).toBeVisible();
  await c.page.locator('#call').click();
  await expect(c.page.locator('#notice')).toContainText('You can ask again in');
  await expect(c.page.locator('#call')).toBeVisible();
  await expect(a.page.locator('#asks')).toHaveCount(0);
  expect(await hearing(c)).toEqual([]);

  // Mid-match, the host answers with a controller, and the game doesn't hear the presses meant for the answer.
  await pick(a, 'Boom Party');
  await start(a, [a, b, c]);
  await drawn(a);
  // Refused until a moment after they stopped asking, by the server's clock, which runs slow when it is busy.
  await expect(async () => {
    await b.page.locator('#call').click({ timeout: 2000 });
    await expect(b.page.locator('#asking')).toBeVisible({ timeout: 1000 });
  }).toPass({ intervals: [1000] });
  await expect(a.page.locator('#feed')).toContainText('Bea asks to join the call.');
  await pad(a, ['view'], 100);
  await expect(a.page.locator('#letin')).toBeVisible();
  a.inputs.length = 0;
  await expect(a.page.locator(`#letin [data-ask="${b.id} yes"]`)).toBeFocused();
  await pad(a, ['A'], 100);
  await expect(a.page.locator('#letin')).toBeHidden();
  await hears(a, 1);
  await hears(b, 1);
  expect(a.inputs.filter((i: any) => i?.a)).toEqual([]);

  // Let in once, they are in again without asking: after hanging up, and after a reload.
  await b.page.locator('#hangup').click();
  await b.page.locator('#call').click();
  await hears(b, 1); // The mic button appears before the server confirms the call.
  await b.page.reload();
  await join(b, code);
  await expect(b.page.locator('#mic')).toBeVisible();
  await hears(a, 1);
  await endMatch(a);
});
