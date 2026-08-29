/**
 * SERVICE WORKER - GymTracker
 *
 * Estratégia por tipo de recurso:
 *  - Navegação e código (HTML/JS/CSS): network-first com fallback no cache.
 *    Cache-first fazia com que quem já tinha o app instalado nunca recebesse
 *    correção nenhuma até alguém lembrar de trocar o CACHE_NAME na mão.
 *  - Imagens e fontes: cache-first (não mudam e são pesadas — 29 MB de fotos).
 *  - Firestore/Auth: nunca interceptado. O canal de escuta do Firestore usa GET
 *    e responder do cache quebra a sincronização em silêncio.
 */

const VERSION = '2.1.0';
const CACHE_APP = `gymtracker-app-v${VERSION}`;
const CACHE_MIDIA = 'gymtracker-midia-v1';
const MAX_MIDIA = 300;

const PRECACHE_URLS = [
  './',
  './index.html',
  './css/style.css',
  './js/firebase-config.js',
  './js/utils.js',
  './js/storage-firebase.js',
  './js/exercises.js',
  './js/charts.js',
  './js/app.js',
  './manifest.json',
  './favicon.png',
  './logo.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png'
];

// Domínios cuja resposta nunca deve sair do cache.
const NUNCA_CACHEAR = [
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firebaseinstallations.googleapis.com',
  'www.googleapis.com',
  'youtube.com',
  'www.youtube.com',
  'ytimg.com',
  'i.ytimg.com',
  'google-analytics.com',
  'firebase.googleapis.com'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_APP)
      .then((cache) => Promise.allSettled(
        PRECACHE_URLS.map((url) => cache.add(url).catch((err) => {
          console.warn('[SW] Falha ao cachear:', url, err);
        }))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(
        nomes
          .filter((n) => n !== CACHE_APP && n !== CACHE_MIDIA)
          .map((n) => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

function ehMidia(request) {
  const d = request.destination;
  return d === 'image' || d === 'font' || d === 'video' || d === 'audio';
}

function ehCodigo(request) {
  const d = request.destination;
  return request.mode === 'navigate' || d === 'document' || d === 'script' || d === 'style';
}

/** Mantém o cache de mídia sob controle: 29 MB de fotos crescem sem limite. */
async function podarMidia() {
  const cache = await caches.open(CACHE_MIDIA);
  const chaves = await cache.keys();
  if (chaves.length <= MAX_MIDIA) return;
  for (let i = 0; i < chaves.length - MAX_MIDIA; i++) {
    await cache.delete(chaves[i]);
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (!url.protocol.startsWith('http')) return;
  if (NUNCA_CACHEAR.some((h) => url.hostname === h || url.hostname.endsWith('.' + h))) return;

  // --- Código: rede primeiro, cache como rede de segurança ---
  if (ehCodigo(request)) {
    event.respondWith(
      fetch(request)
        .then((resp) => {
          if (resp && resp.status === 200 && resp.type === 'basic') {
            const copia = resp.clone();
            caches.open(CACHE_APP).then((c) => c.put(request, copia));
          }
          return resp;
        })
        .catch(() =>
          caches.match(request).then((r) =>
            r || (request.mode === 'navigate' ? caches.match('./index.html') : undefined)
          )
        )
    );
    return;
  }

  // --- Mídia: cache primeiro ---
  if (ehMidia(request)) {
    event.respondWith(
      caches.match(request).then((cacheada) => {
        if (cacheada) return cacheada;
        return fetch(request)
          .then((resp) => {
            if (resp && resp.status === 200) {
              const copia = resp.clone();
              caches.open(CACHE_MIDIA).then((c) => c.put(request, copia).then(podarMidia));
            }
            return resp;
          })
          .catch(() => {
            if (request.destination === 'image') {
              return new Response(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#1a1f2e"/><text x="100" y="105" text-anchor="middle" fill="#5dffd1" font-size="14" font-family="sans-serif">Offline</text></svg>',
                { headers: { 'Content-Type': 'image/svg+xml' } }
              );
            }
            return Response.error();
          });
      })
    );
    return;
  }

  // --- Resto: rede com fallback no cache ---
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data.type === 'PRECACHE_URLS' && Array.isArray(event.data.urls)) {
    caches.open(CACHE_MIDIA).then((cache) => {
      event.data.urls.forEach((url) => cache.add(url).catch(() => {}));
    });
  }
});
