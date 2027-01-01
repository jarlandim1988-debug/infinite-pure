// Deixa o jogo abrir rápido e funcionar sem internet (no treino). A página vem sempre da rede; o resto fica guardado por versão.
const V = 'ip-10';
const keep = (req, res) => { if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(V).then(c => c.put(req, copy)).catch(() => {}); } return res; };
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(n => n.startsWith('ip-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), here = u.origin === self.location.origin; if (q.method !== 'GET') return;
  if (q.mode === 'navigate') e.respondWith(fetch(q).then(r => keep('./', r)).catch(() => caches.match('./')));
  else if (here ? u.searchParams.has('v') || /\/(audio|img|vendor)\//.test(u.pathname) : /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(caches.match(q).then(r => r ?? fetch(q).then(r => keep(q, r))));
});
