const CACHE = 'kinako-house-v3';
const SHELL_FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', (e) => {
  /* 1ファイル失敗しても全体が失敗しないよう、個別に登録する */
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(SHELL_FILES.map((f) => c.add(f))))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', (e) => {
  /* 消すのは、この家の古いキャッシュだけ（同じ場所で公開される他の作品の分は触らない） */
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('kinako-house-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  /* 対象は同じ場所あてのGETだけ。それ以外は素通し */
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(async (res) => {
        if (res.ok) {
          /* 正常な応答だけをキャッシュに保存する */
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
          return res;
        }
        /* 404や503などのエラー画面ではキャッシュを上書きしない。
           良いキャッシュが残っていればそちらを出す */
        const cached = await caches.match(e.request);
        return cached || res;
      })
      .catch(async () => {
        /* 通信できないときはキャッシュから。ページ移動で見つからなければ入口のページを出す */
        const cached = await caches.match(e.request);
        if (cached) return cached;
        if (e.request.mode === 'navigate') {
          const top = await caches.match('./index.html');
          if (top) return top;
        }
        return new Response('offline', { status: 503 });
      })
  );
});
