import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { seal } from '../src/eyes/seal.js';
const world = () => { const sent = []; class X { open(m, u) { sent.push(String(u)); } } const s = { location: { origin: 'https://site.test', href: 'https://site.test/flowers/assets/worker.js' }, fetch: async (u) => { sent.push(String(u.url ?? u)); return new Response('ok'); }, XMLHttpRequest: X, WebSocket: class {} }; seal(s); return { s, sent }; };
test('the tracker can load its own files', async () => { const { s, sent } = world(); await s.fetch('https://site.test/flowers/eyes/face_landmarker.task'); await s.fetch('../eyes/a.wasm'); assert.equal(sent.length, 2); });
test('nothing goes anywhere else', async () => {
  const { s, sent } = world(); for (const u of ['https://odml.pa.googleapis.com/v1/log', '//evil.test/x', 'https://site.test.evil.test/', 'http://site.test/', new Request('https://other.test/a', { method: 'POST', body: 'x' })]) await s.fetch(u);
  assert.throws(() => new s.XMLHttpRequest().open('POST', 'https://odml.pa.googleapis.com/v1/log')); assert.throws(() => new s.WebSocket('wss://other.test')); assert.deepEqual(sent, []);
});
test('the seal is the first thing the tracker loads', () => { const first = readFileSync(new URL('../src/eyes/worker.js', import.meta.url), 'utf8').split('\n').find(l => l.startsWith('import')); assert.match(first, /seal\.js/); });
