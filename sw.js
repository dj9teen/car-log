/* 운행기록부 전용 오프라인 캐시 (Service Worker)
   — 주차 위치 앱은 별도 저장소·별도 범위(https://dj9teen.github.io/parking/)의 독립 앱입니다.
   이 워커는 /car-log/ 범위만 다루며, 주차 앱의 캐시(parking-v1.1.0)는 건드리지 않습니다. */
const VERSION = 'car-log-v1.3.2';
/* 예전에 이 저장소 안(/car-log/parking/)에 있던 주차 앱이 남긴 캐시만 한 번 정리합니다.
   새 주차 앱(별도 저장소 /parking/)의 캐시 parking-v1.1.0 은 지우지 않습니다. */
const LEGACY_CACHES = ['parking-v1.0.0'];
const CACHE = VERSION;
const CORE = ['./', './index.html', './manifest.json', './carlog-icon-192.png', './carlog-icon-512.png'];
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
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && (k.startsWith('car-log-') || LEGACY_CACHES.indexOf(k) !== -1)).map(k => caches.delete(k))))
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
      for (const key of ['./index.html', './']) {
        const hit = await cache.match(key, { ignoreSearch: true });
        if (hit) return hit;
      }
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
