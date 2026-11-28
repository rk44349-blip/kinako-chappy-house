const CACHE = 'kinako-house-v2';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'])));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  /* 古い版のキャッシュは消す（更新が届かなくなるのを防ぐ） */
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  /* 基本はネットワーク優先：新しい版が公開されたらそちらが表示される。
     通信できないときだけキャッシュから出す（オフライン起動用） */
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
