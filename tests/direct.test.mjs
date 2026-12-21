import test from 'node:test';
import assert from 'node:assert/strict';
import { answer } from '../src/lib/assistant.ts';

const turns = [
  { role: 'user', text: 'Write a greeting' },
  { role: 'assistant', text: 'Hi' },
  { role: 'user', text: 'In French please' },
];

test('direct chat streams split lines and multibyte text with recent conversation', async (t) => {
  const data = new TextEncoder().encode('{"chunk":"Ça"}\n{"chunk":" va ?"}\n{"done":true}\n');
  const updates = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, 'https://mishirji-direct.onrender.com/chat');
    assert.deepEqual(JSON.parse(init.body).messages, turns);
    return new Response(
      new ReadableStream({
        start(controller) {
          for (const byte of data) controller.enqueue(Uint8Array.of(byte));
          controller.close();
        },
      }),
      { headers: { 'content-type': 'application/x-ndjson' } },
    );
  });
  assert.equal(
    await answer('Direct', turns, new AbortController().signal, (_, part) => updates.push(part)),
    'Ça va ?',
  );
  assert.deepEqual(updates, ['Ça', 'Ça va ?']);
});
test('interrupted responses are not treated as complete', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async () =>
      new Response('{"chunk":"unfinished"}\n', { headers: { 'content-type': 'application/x-ndjson' } }),
  );
  await assert.rejects(
    answer('Direct', turns, new AbortController().signal, () => {}),
    /interrupted/,
  );
});
test('oversized input and cancellation are explicit', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 413 }));
  await assert.rejects(
    answer('Direct', turns, new AbortController().signal, () => {}),
    /shorten/,
  );
  await assert.rejects(
    answer('Direct', turns, AbortSignal.abort(), () => {}),
    /Stopped/,
  );
  assert.equal(mock.mock.callCount(), 1);
});
