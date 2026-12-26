import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as screen from '../../../engine/screen/bits.ts';
import * as sent from '../fight/messages.ts';

test('the screen reads the bits that are sent', () => {
  const said: Record<string, unknown> = sent;
  for (const [name, bit] of Object.entries(screen)) assert.equal(bit, said[name], name);
});
