/* 운행기록부 전용 오프라인 캐시 (Service Worker)
   — 주차 위치 앱은 별도 저장소·별도 범위(https://dj9teen.github.io/parking/)의 독립 앱입니다.
   이 워커는 /car-log/ 범위만 다루며, 주차 앱의 캐시(parking-*)는 절대 건드리지 않습니다. */
const VERSION = 'car-log-v1.3.5';
/* 예전에 이 저장소 안(/car-log/parking/)에 있던 주차 앱이 남긴 캐시만 한 번 정리합니다.
   새 주차 앱(별도 저장소 /parking/)의 캐시 parking-v1.* 은 지우지 않습니다. */
const LEGACY_CACHES = ['parking-v1.0.0'];
const CACHE = VERSION;
const CORE = ['./', './index.html', './manifest.json', './carlog-icon-192.png', './carlog-icon-512.png'];
/* 화면(주소 열기)은 이 시간 안에 네트워크가 답하면 최신본을 주고, 늦으면 저장본을 즉시 연다. */
const NET_TIMEOUT = 1200;
/* 설치는 파일마다 이 시간까지만 기다린다. 오래 걸리는 항목은 건너뛰고 나머지를 저장한다. */
const ADD_TIMEOUT = 8000;

const INDEX_URL = new URL('./index.html', self.location.href).href;
const ROOT_URL = new URL('./', self.location.href).href;

function withTimeout(promise, ms){
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
  });
}

/* 캐시에서 운행기록부 화면(index.html 또는 /)을 찾는다. 없으면 null. */
async function findPageIn(cache){
  for (const url of [INDEX_URL, ROOT_URL]) {
    try {
      const hit = await cache.match(url, { ignoreSearch: true });
      if (hit) return hit;
    } catch (e) {}
  }
  try {
    for (const key of ['./index.html', './']) {
      const hit = await cache.match(key, { ignoreSearch: true });
      if (hit) return hit;
    }
  } catch (e) {}
  return null;
}

/* 이 출처의 모든 캐시(이전 car-log-* 포함)를 뒤져서 운행기록부 화면을 찾는다. */
async function findPageAnywhere(){
  let keys = [];
  try { keys = await caches.keys(); } catch (e) { return null; }
  /* 현재 캐시와 car-log-* 캐시를 먼저 본다 */
  keys.sort((a, b) => {
    const score = k => (k === CACHE ? 0 : k.startsWith('car-log-') ? 1 : 2);
    return score(a) - score(b);
  });
  for (const name of keys) {
    if (!(name === CACHE || name.startsWith('car-log-'))) continue;
    try {
      const c = await caches.open(name);
      const hit = await findPageIn(c);
      if (hit) return hit;
    } catch (e) {}
  }
  return null;
}

/* 저장해 둘 화면 사본을 새 캐시에 보관한다. 이전 캐시에만 있으면 그 사본을 새 캐시로 옮긴다. */
async function seedPageFromOldCaches(cache){
  if (await findPageIn(cache)) return true;
  const keys = await caches.keys();
  for (const name of keys) {
    if (name === CACHE || !name.startsWith('car-log-')) continue;
    try {
      const old = await caches.open(name);
      const hit = await findPageIn(old);
      if (hit) {
        await cache.put(INDEX_URL, hit.clone());
        await cache.put(ROOT_URL, hit.clone());
        return true;
      }
    } catch (e) {}
  }
  return false;
}

async function putPage(cache, res){
  try {
    await cache.put(INDEX_URL, res.clone());
    await cache.put(ROOT_URL, res.clone());
  } catch (e) {}
}

/* 최신 화면을 받아 캐시를 갱신한다. 실패하면 거부.
   ?webhook= 등 쿼리가 정적 서버 요청·로그로 흘러가지 않도록 항상 INDEX_URL을 요청한다. */
async function fetchFreshPage(cache, req){
  const target = (req && req.url && req.url.indexOf('?') !== -1) ? INDEX_URL : (req || INDEX_URL);
  const res = await fetch(target);
  if (!res || !res.ok) throw new Error('bad status ' + (res && res.status));
  await putPage(cache, res);
  return res;
}

function offlinePage(){
  const html = '<!doctype html><html lang="ko"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="theme-color" content="#080a0e"><title>운행기록부 · 오프라인</title>' +
    '<style>html,body{margin:0;height:100%;background:#080a0e;color:#e8edf5;' +
    'font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif}' +
    'body{display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box}' +
    '.box{max-width:340px;text-align:center}' +
    '.dot{width:44px;height:44px;margin:0 auto 20px;border-radius:50%;border:3px solid #2a3444;' +
    'border-top-color:#5b9dff;animation:spin 1s linear infinite}' +
    '@keyframes spin{to{transform:rotate(360deg)}}' +
    'h1{font-size:19px;font-weight:700;margin:0 0 10px;letter-spacing:-.02em}' +
    'p{font-size:14px;line-height:1.6;color:#9aa7b8;margin:0 0 22px}' +
    'button{appearance:none;border:0;border-radius:12px;padding:12px 22px;font-size:15px;font-weight:600;' +
    'background:#5b9dff;color:#06101f}' +
    'small{display:block;margin-top:16px;font-size:12px;color:#5f6b7c}</style></head><body>' +
    '<div class="box"><div class="dot"></div>' +
    '<h1>신호가 약해 화면을 불러오지 못했어요</h1>' +
    '<p>2초마다 자동으로 다시 연결합니다.<br>신호가 잡히면 저장해 둔 운행기록부가 바로 열립니다.</p>' +
    '<button type="button" onclick="location.reload()">지금 다시 시도</button>' +
    '<small>운행기록부 · 오프라인</small></div>' +
    '<script>setTimeout(function(){location.reload()},2000)</script></body></html>';
  return new Response(html, {
    status: 503,
    statusText: 'Service Unavailable',
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    /* 파일마다 따로 저장한다 — 하나가 실패해도 나머지는 살아남는다. */
    await Promise.allSettled(CORE.map(u => {
      const p = withTimeout(cache.add(u), ADD_TIMEOUT);
      return p.catch(() => null);
    }));
    /* index.html / ./ 이 빠졌으면 이전 캐시에서 새 캐시로 사본을 옮긴다. */
    await seedPageFromOldCaches(cache).catch(() => false);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    /* 새 캐시에 화면이 확보돼 있을 때만 구 car-log-* 캐시(와 옛 parking-v1.0.0)를 정리한다.
       화면이 없는데 옛 캐시를 지우면 오프라인에서 열 수 있는 화면이 사라진다. */
    const hasPage = !!(await findPageIn(cache));
    if (hasPage) {
      const keys = await caches.keys();
      const stale = keys.filter(k => k !== CACHE && (k.startsWith('car-log-') || LEGACY_CACHES.indexOf(k) !== -1));
      await Promise.all(stale.map(k => caches.delete(k).catch(() => false)));
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  const work = (async () => {
    const cache = await caches.open(CACHE);

    /* 화면(주소 열기) */
    if (req.mode === 'navigate') {
      const cached = await findPageIn(cache);

      if (cached) {
        /* 저장본이 있으면: 최대 1.2초만 네트워크를 기다려 최신본이 오면 그걸 주고,
           늦거나 실패하면 저장본을 즉시 연다. 네트워크 응답은 뒤에서 이어 받아 캐시를 갱신한다. */
        if (typeof self.navigator !== 'undefined' && self.navigator.onLine === false) return cached;
        const fresh = fetchFreshPage(cache, req);
        event.waitUntil(fresh.then(() => {}, () => {}));
        try {
          return await withTimeout(fresh, NET_TIMEOUT);
        } catch (e) {
          return cached;
        }
      }

      /* 저장본이 현재 캐시에 없을 때: 짧게 네트워크를 시도하고 */
      if (!(typeof self.navigator !== 'undefined' && self.navigator.onLine === false)) {
        try {
          return await withTimeout(fetchFreshPage(cache, req), NET_TIMEOUT);
        } catch (e) {}
      }
      /* 이전 car-log-* 캐시까지 전수 검색 */
      const any = await findPageAnywhere();
      if (any) {
        /* 찾은 사본을 새 캐시에도 넣어 둔다 */
        try { await cache.put(INDEX_URL, any.clone()); await cache.put(ROOT_URL, any.clone()); } catch (e) {}
        return any;
      }
      /* 정말 캐시가 하나도 없을 때만: 2초 후 자동 재시도하는 다크모드 안내 화면 */
      return offlinePage();
    }

    /* 나머지 파일은 캐시 우선 */
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
      return res;
    } catch (e) {
      return new Response('', { status: 504 });
    }
  })();

  event.respondWith(work);
});
