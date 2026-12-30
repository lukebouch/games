// What browsers and the server send each other is compressed, with those that can.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { get } from 'node:http';
import type { Socket } from 'node:net';
import { constants, deflateRawSync } from 'node:zlib';
import { MAX_SIGNAL } from '../protocol.ts';
import { MOST } from '../server/guest.ts';
import { join, play, test, using, watch } from './serving.ts';

/** Asks for a WebSocket as a browser does. Gives the answer, and the connection. */
async function upgrade(port: number, extensions?: string) {
  const asked = get({
    port,
    path: '/ws',
    headers: {
      Connection: 'Upgrade',
      Upgrade: 'websocket',
      'Sec-WebSocket-Version': 13,
      'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==',
      ...(extensions && { 'Sec-WebSocket-Extensions': extensions }),
    },
  });
  const [answer, socket] = (await once(asked, 'upgrade')) as [{ headers: Record<string, string> }, Socket];
  return { extensions: answer.headers['sec-websocket-extensions'], socket };
}
/** A text message, compressed, as it goes over the wire from a browser, whose mask here changes nothing. */
function packed(text: string) {
  const data = deflateRawSync(text, { finishFlush: constants.Z_SYNC_FLUSH }).subarray(0, -4);
  const head = Buffer.from([0xc1, 0xfe, 0, 0, 0, 0, 0, 0]);
  head.writeUInt16BE(data.length, 2);
  return Buffer.concat([head, data]);
}

test('every browser is let in, and compressed as far as it offers to be', { timeout: 20_000 }, async () => {
  await using({}, async ({ port }) => {
    for (const [offer, answer] of [
      ['permessage-deflate; client_max_window_bits', 'permessage-deflate'], // Chrome
      ['permessage-deflate', 'permessage-deflate'], // Safari and Firefox, which refuse what they didn't offer
      [undefined, undefined],
    ]) {
      const { extensions, socket } = await upgrade(port, offer);
      socket.destroy();
      assert.equal(extensions, answer);
    }
  });
});

test('people with and without compression see the same match, also once back', { timeout: 30_000 }, async () => {
  await using({}, async ({ go }) => {
    const ann = await go(join('Ann', 'AAA'));
    const { token } = await ann.next('joined', 0);
    const plain = await go(join('Bob', 'AAA'), { perMessageDeflate: false });
    const fan = await go(watch('AAA'));
    await plain.next('joined', 0);
    await play(ann);
    assert.deepEqual(
      [ann, plain, fan].map(c => c.ws.extensions),
      ['permessage-deflate', '', 'permessage-deflate'],
    );
    // The first view is whole, and what comes after only makes sense in order.
    const views = (c: typeof ann) => c.all.filter(m => m.t === 'view' || m.t === 'v');
    for (const c of [ann, plain, fan]) await c.next(() => views(c).length > 20, 0);
    const shared = (c: typeof ann) =>
      views(c)
        .slice(0, 20)
        .map(({ o: _o, own: _own, ...rest }) => rest);
    assert.deepEqual(shared(plain), shared(ann));
    assert.deepEqual(shared(fan), shared(ann));

    ann.ws.terminate();
    const back = await go({ ...join('Ann', 'AAA'), token, back: true });
    assert.equal(back.ws.extensions, 'permessage-deflate');
    await back.next('v', 0);
    assert.equal(views(back)[0].t, 'view');
    const from = plain.all.length;
    await plain.next('v', from);
  });
});

test('a small message that unpacks into more than one may hold is refused', { timeout: 20_000 }, async () => {
  // Part of a call, which is the only kind the server takes at any length that gets to it.
  const signal = JSON.stringify({ t: 'signal', to: 1, call: 1, mine: 1, data: '' });
  const most = MAX_SIGNAL + MOST;
  await using({}, async ({ go, port, child }) => {
    const host = await go(join('Host', 'AAA'));
    await play(host);
    for (const size of [most, most + 1, 50_000_000]) {
      const { socket } = await upgrade(port, 'permessage-deflate');
      socket.on('error', () => {});
      const heard = once(socket, 'data') as Promise<[Buffer]>;
      const message = packed(signal.padEnd(size));
      assert.ok(message.length < size / 50);
      socket.write(message);
      if (size === most) socket.write(packed(JSON.stringify(watch('BBB'))));
      const [answer] = await heard;
      // Either it hears what came of its next, that it waits for the room, or that this one was too big.
      if (size === most) assert.equal(answer[0], 0xc1);
      else assert.deepEqual([answer[0], answer.readUInt16BE(2)], [0x88, 1009]);
      socket.destroy();
    }
    assert.equal(child.exitCode, null);
    await host.next('v');
  });
});
