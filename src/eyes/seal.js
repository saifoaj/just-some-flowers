// The face tracking library posts usage counts to its makers once a minute. Nothing may leave this machine,
// so requests to anywhere but this site are answered here with an empty page and never sent. Must be imported first.
export function seal(scope) {
  const home = scope.location.origin, ours = (u) => { try { const at = new URL(typeof u === 'object' && u.url ? u.url : String(u), scope.location.href); return at.origin === home || at.protocol === 'blob:' && at.origin === home || at.protocol === 'data:'; } catch { return false; } };
  const send = scope.fetch.bind(scope); scope.fetch = (u, o) => ours(u) ? send(u, o) : Promise.resolve(new Response('', { status: 200 }));
  if (scope.XMLHttpRequest) { const open = scope.XMLHttpRequest.prototype.open; scope.XMLHttpRequest.prototype.open = function (method, u, ...rest) { if (!ours(u)) throw new Error('sealed'); return open.call(this, method, u, ...rest); }; }
  for (const k of ['WebSocket', 'EventSource', 'WebTransport']) if (scope[k]) scope[k] = class { constructor() { throw new Error('sealed'); } };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) seal(self);
