/* 운행기록부 오프라인 캐시 (Service Worker)
   — 지하주차장처럼 신호가 약해도 마지막으로 받은 화면을 바로 연다.
   — 화면은 캐시를 먼저 보여 주고, 뒤에서 새 버전을 받아 다음 실행에 반영한다. */
const VERSION = 'car-log-v1.1.0';
const CACHE = VERSION;
const CORE = ['./', './index.html'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CORE))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  event.respondWith(caches.open(CACHE).then(cache => {
    const cached = cache.match(req, { ignoreSearch: true });
    const network = fetch(req).then(res => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => null);

    return cached.then(hit => {
      if (hit) return hit;                       // 캐시 우선 → 오프라인에서도 즉시 열림
      return network.then(res => {
        if (res) return res;
        if (req.mode === 'navigate') {
          return cache.match('./index.html', { ignoreSearch: true }).then(fallback => fallback ||
            new Response('오프라인 상태입니다. 신호가 잡히면 다시 열어 주세요.',
              { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
        }
        return new Response('', { status: 504 });
      });
    });
  }));
});
