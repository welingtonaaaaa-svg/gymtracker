/**
 * SERVICE WORKER - GymTracker
 * Responsável por tornar o app offline-first (PWA).
 *
 * Estratégia:
 *  - Pré-cache: arquivos essenciais na instalação.
 *  - Cache-first com fallback de rede: na hora de servir.
 *  - Atualização: pula waiting e avisa clientes via mensagem.
 */

const CACHE_NAME = 'gymtracker-v1.2.0';

// Lista de arquivos que serão pré-cacheados na instalação do SW
const PRECACHE_URLS = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './js/storage.js',
  './js/charts.js',
  './js/exercises.js',
  './manifest.json',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png'
];

// Evento: instalação - pré-cache dos arquivos essenciais
self.addEventListener('install', (event) => {
  console.log('[SW] Instalando Service Worker...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Pré-cacheando arquivos essenciais');
        // addAll falha se UM recurso falhar. Para tolerância, usamos add individual.
        return Promise.allSettled(
          PRECACHE_URLS.map((url) => cache.add(url).catch((err) => {
            console.warn('[SW] Falha ao cachear:', url, err);
          }))
        );
      })
      .then(() => self.skipWaiting())
  );
});

// Evento: ativação - limpa caches antigos
self.addEventListener('activate', (event) => {
  console.log('[SW] Ativando Service Worker...');
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => {
              console.log('[SW] Removendo cache antigo:', name);
              return caches.delete(name);
            })
        );
      })
      .then(() => self.clients.claim())
  );
});

// Evento: fetch - estratégia cache-first com fallback
self.addEventListener('fetch', (event) => {
  // Ignora requisições que não são GET
  if (event.request.method !== 'GET') return;

  // Ignora extensões do Chrome e outros esquemas não-http
  const url = new URL(event.request.url);
  if (!url.protocol.startsWith('http')) return;

  // Para vídeos do YouTube, deixa a rede resolver (não cachear)
  if (url.hostname.includes('youtube.com') || url.hostname.includes('ytimg.com') || url.hostname.includes('google.com')) {
    return; // Sem intercept, navegador lida direto
  }

  event.respondWith(
    caches.match(event.request)
      .then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse; // Retorna do cache
        }
        // Não está no cache - busca na rede
        return fetch(event.request)
          .then((networkResponse) => {
            // Cacheia a resposta para próxima vez (incluindo imagens)
            if (networkResponse && networkResponse.status === 200) {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(event.request, responseClone);
              });
            }
            return networkResponse;
          })
          .catch(() => {
            // Offline total - tenta uma página offline genérica
            if (event.request.mode === 'navigate') {
              return caches.match('./index.html');
            }
            // Para imagens, retorna um placeholder
            if (event.request.destination === 'image') {
              return new Response(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#1a1f2e"/><text x="100" y="105" text-anchor="middle" fill="#5dffd1" font-size="14">Offline</text></svg>',
                { headers: { 'Content-Type': 'image/svg+xml' } }
              );
            }
          });
      })
  );
});

// Evento: mensagem - permite que o app force atualização
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  // Pré-cache de URLs enviadas pelo app
  if (event.data && event.data.type === 'PRECACHE_URLS' && event.data.urls) {
    caches.open(CACHE_NAME).then((cache) => {
      event.data.urls.forEach((url) => {
        cache.add(url).catch(() => {});
      });
    });
  }
});
