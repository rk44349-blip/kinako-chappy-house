const CACHE = 'kinako-house-v4';
/* 必須ファイル：これが取れなければ更新自体を中止し、旧版を維持する */
const REQUIRED_FILES = ['./index.html'];
/* 任意ファイル：取れなくても更新は続行する */
const OPTIONAL_FILES = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    /* 本体が取得できない場合、ここで失敗させて新しいワーカーを有効化しない。
       旧版のワーカーとキャッシュがそのまま残り、オフラインでも遊べる */
    await c.addAll(REQUIRED_FILES);
    await Promise.allSettled(OPTIONAL_FILES.map((f) => c.add(f)));
    await self.skipWaiting();
  })());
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
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.ok) {
        /* 正常な応答だけをキャッシュに保存する（書き込み完了までイベントを維持） */
        e.waitUntil(cache.put(e.request, res.clone()).catch(() => {}));
        return res;
      }
      /* 404や503などのエラー画面ではキャッシュを上書きしない。
         良いキャッシュが残っていればそちらを出す */
      const cached = await cache.match(e.request);
      return cached || res;
    } catch (err) {
      /* 通信できないときはキャッシュから。ページ移動で見つからなければ入口のページを出す */
      const cached = await cache.match(e.request);
      if (cached) return cached;
      if (e.request.mode === 'navigate') {
        const top = await cache.match('./index.html');
        if (top) return top;
      }
      return new Response('offline', { status: 503 });
    }
  })());
});
