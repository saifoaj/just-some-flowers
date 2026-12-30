// The published page may only talk to itself: the browser enforces it (policy), and the tracking library's usage-log address is cut out of the code.
const policy = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self' blob:; base-uri 'none'; form-action 'none'";
const cut = { name: 'no-usage-log', transform(code, id) { if (id.includes('tasks-vision') && code.includes('odml.pa.googleapis.com')) return { code: code.replaceAll('https://odml.pa.googleapis.com/v1/log', 'https://sealed.invalid/'), map: null }; } };
import { mkdirSync, writeFileSync } from 'node:fs';
export default {
  base: './',
  build: { target: 'safari16.4', chunkSizeWarningLimit: 2000 },
  worker: { format: 'es', plugins: () => [cut] },
  plugins: [cut, { // while building only: a real try of the eye tracking leaves its numbers (never pictures) in the private notes folder
    name: 'eye-notes', apply: 'serve', configureServer(server) { server.middlewares.use('/__eyes', (q, r) => { const b = []; q.on('data', d => b.push(d)); q.on('end', () => { mkdirSync('notes/eyes', { recursive: true }); writeFileSync(`notes/eyes/${new Date().toISOString().replace(/[:.]/g, '-')}.json`, Buffer.concat(b)); r.end(); }); }); },
  }, { name: 'policy', apply: 'build', transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }] }],
};
