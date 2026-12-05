/* 운행기록부 오프라인 캐시 (Service Worker)
   — 지하주차장처럼 신호가 약해도 마지막으로 받은 화면을 바로 연다.
   — 화면을 열 때는 네트워크를 먼저 확인해 새 버전을 바로 받고,
     신호가 없거나 늦으면 저장해 둔 화면을 바로 연다. */
const VERSION = 'car-log-v1.2.2';
const CACHE = VERSION;
const CORE = ['./', './index.html'];
const NET_TIMEOUT = 3500;

function withTimeout(promise, ms){
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
  });
}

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

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);

    /* 화면(주소 열기)은 네트워크 우선 — 새 버전이 바로 반영된다 */
    if (req.mode === 'navigate') {
      try {
        const res = await withTimeout(fetch(req), NET_TIMEOUT);
        if (res && res.ok) {
          cache.put('./index.html', res.clone());
          return res;
        }
      } catch (e) {}
      const hit = (await cache.match('./index.html', { ignoreSearch: true })) ||
                  (await cache.match('./', { ignoreSearch: true }));
      if (hit) return hit;
      return new Response('오프라인 상태입니다. 신호가 잡히면 다시 열어 주세요.',
        { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }

    /* 나머지는 캐시 우선 */
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (e) {
      return new Response('', { status: 504 });
    }
  })());
});
