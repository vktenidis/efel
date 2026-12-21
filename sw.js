const CACHE = 'efel-prod359';
const MEDIA_CACHE = 'efel-media-v1';
const MEDIA_LIMIT = 200;
const ROOT = new URL(self.registration.scope).pathname;
const CORE = ['./', 'index.html', 'config.js', 'logo.jpg', 'icon-192.png',
  'app.js?v=efel-prod359', 'assets/ui/economy-model.js?v=efel-prod359', 'assets/ui/league.css?v=efel-prod359', 'assets/ui/v5.css?v=efel-prod359', 'assets/ui/home-dashboard.css?v=efel-prod359'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('efel-') && key !== CACHE && key !== MEDIA_CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(ROOT)) return;
  // prod330: τα βίντεο πάνε κατευθείαν στο δίκτυο (αιτήματα Range, μεγάλα αρχεία)
  if (/\.mp4$/i.test(url.pathname)) return;
  // Player photos and card sprite sheets survive app releases. Only public static assets are stored here.
  const playerMedia = /\/(?:assets\/players|sp)\/[a-zA-Z0-9_-]+\.(?:webp|jpg|png)$/i.test(url.pathname);
  if (playerMedia) {
    event.respondWith((async () => {
      const cache = await caches.open(MEDIA_CACHE);
      const hit = await cache.match(request);
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok && response.status === 200) {
        await cache.put(request, response.clone()).catch(() => {});
        const keys = await cache.keys();
        await Promise.all(keys.slice(0, Math.max(0, keys.length - MEDIA_LIMIT)).map(key => cache.delete(key)));
      }
      return response;
    })());
    return;
  }
  const media = /\.(webp|jpg|png)$/i.test(url.pathname);
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (media) {
      const hit = await cache.match(request);
      if (hit) return hit;
    }
    try {
      const response = await fetch(request);
      if (response.ok && response.status === 200) {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch (error) {
      const hit = await cache.match(request);
      if (hit) return hit;
      throw error;
    }
  })());
});


// prod97: ειδοποιήσεις push
self.addEventListener('push', event => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { title: 'EFEL', body: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(d.title || 'EFEL', {
    body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || 'efel', renotify: true,
    data: { url: d.url || '#home', id: d.id || null }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  // efel-prod359: ανοίγει ό,τι αφορά η ειδοποίηση (#n:<id>)· αν η εφαρμογή είναι ανοιχτή, χωρίς επαναφόρτωση
  const nd = event.notification.data || {};
  const hash = nd.id ? '#n:' + nd.id : String(nd.url || '#home');
  const target = new URL(ROOT + (hash.startsWith('#') ? hash : '#home'), self.location.origin).href;
  const tell = c => new Promise(resolve => {
    try {
      const ch = new MessageChannel();
      const t = setTimeout(() => resolve(false), 900);
      ch.port1.onmessage = () => { clearTimeout(t); resolve(true); };
      c.postMessage({ type: 'efel-open', hash }, [ch.port2]);
    } catch (e) { resolve(false); }
  });
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async list => {
    for (const c of list) if (c.url.startsWith(self.location.origin + ROOT) && 'focus' in c) {
      await c.focus().catch(() => {});
      if (!(await tell(c))) await c.navigate(target).catch(() => {});
      return;
    }
    return self.clients.openWindow(target);
  }));
});
