const CACHE_NAME = 'character-counter-v4';
const ASSETS = ["/", "/style.css", "/script.js", "/worker.js", "/manifest.json", "/favicon.svg", "/icons/icon-192.svg", "/icons/icon-512.svg", "/genkouyoushi/", "/twitter/", "/x/", "/instagram/", "/threads/", "/youtube/", "/note/", "/report/", "/sakubun/", "/novel/", "/reading-time/", "/speech-time/", "/url-counter/", "/email-counter/", "/emoji-counter/"];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))));
  self.clients.claim();
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
    const copy = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
    return response;
  }).catch(() => caches.match('/'))));
});
