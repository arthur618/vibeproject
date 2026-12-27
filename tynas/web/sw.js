// Only store the offline page and logo. Authenticated requests always go to
// the NAS, including thumbnails, originals, API responses and video ranges.
const cacheName = 'tynas-offline-v1'
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(['/offline.html','/logo.svg'])))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith('tynas-offline-') && k !== cacheName).map(k => caches.delete(k))
  )))
})
self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (url.origin !== location.origin || request.method !== 'GET') return
  if (request.mode === 'navigate' && url.pathname === '/') {
    event.respondWith(fetch(request).catch(() => caches.match('/offline.html')))
  } else if (url.pathname === '/logo.svg') {
    event.respondWith(fetch(request).catch(() => caches.match('/logo.svg')))
  }
})
