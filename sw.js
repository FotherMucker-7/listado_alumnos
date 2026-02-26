// ==========================================
// sw.js - Service Worker V8 (Lazy + Resiliente)
// ==========================================

const CACHE_VERSION = 'v9';
const APP_CACHE_NAME = `app-shell-${CACHE_VERSION}`;
const DATA_CACHE_NAME = 'app-data'; // Sin versión: los datos persisten entre actualizaciones del SW

// Ruta base dinámica: funciona en Live Server y en producción
const SW_BASE = self.location.pathname.replace('sw.js', '');

// Archivos locales a pre-cachear durante el install (rápidos y fiables)
const LOCAL_FILES = [
    `${SW_BASE}index.html`,
    `${SW_BASE}css/styles.css`,
    `${SW_BASE}js/app.js`,
    `${SW_BASE}js/data.js`,
    `${SW_BASE}manifest.json`,
    `${SW_BASE}assets/icon-192.png`,
    `${SW_BASE}assets/icon-512.png`,
];

// Recursos externos críticos.
// Se cachean con timeout individual para no bloquear el install si hay lentitud.
const EXTERNAL_FILES = [
    'https://unpkg.com/lucide@latest',
    'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600&display=swap',
];

// Helper: resuelve en ms milisegundos sin rechazar (evita Promise.race con reject)
const withTimeout = (promise, ms) =>
    Promise.race([
        promise,
        new Promise(resolve => setTimeout(resolve, ms))
    ]);

// ==========================================
// INSTALL: Pre-cachear archivos locales + externos críticos
// Cada externo tiene timeout de 5s para no bloquear el install.
// ==========================================
self.addEventListener('install', (evt) => {
    console.log('[SW] Instalando v8...');
    evt.waitUntil(
        caches.open(APP_CACHE_NAME).then(async (cache) => {

            // 1. Archivos locales: esperamos todos (rápido, misma máquina)
            await Promise.allSettled(
                LOCAL_FILES.map(url =>
                    cache.add(new Request(url))
                        .then(() => console.log('[SW] ✅ Local cacheado:', url))
                        .catch(err => console.warn('[SW] ⚠️ Local no cacheado:', url, err.message))
                )
            );

            // 2. Externos con timeout de 5s cada uno (no-cors = respuesta opaca aceptable)
            await Promise.allSettled(
                EXTERNAL_FILES.map(url =>
                    withTimeout(
                        fetch(url, { mode: 'no-cors' })
                            .then(r => cache.put(url, r))
                            .then(() => console.log('[SW] ✅ Externo cacheado:', url))
                            .catch(err => console.warn('[SW] ⚠️ Externo no cacheado:', url, err.message)),
                        5000
                    )
                )
            );

            console.log('[SW] ✅ Install v8 completo.');
        }).then(() => self.skipWaiting())
    );
});

// ==========================================
// ACTIVATE: Limpiar cachés viejas
// ==========================================
self.addEventListener('activate', (evt) => {
    console.log('[SW] Activando v8...');
    evt.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys.map(key => {
                    if (key !== APP_CACHE_NAME && key !== DATA_CACHE_NAME) {
                        console.log('[SW] 🗑️ Eliminando caché vieja:', key);
                        return caches.delete(key);
                    }
                })
            ))
            .then(() => {
                console.log('[SW] Reclamando clientes...');
                return self.clients.claim();
            })
    );
});

// ==========================================
// FETCH: Estrategia de respuesta
// ==========================================
self.addEventListener('fetch', (evt) => {
    if (evt.request.method !== 'GET' || !evt.request.url.startsWith('http')) return;

    const url = evt.request.url;

    // -------------------------------------------
    // CASO A: Datos de Google Sheets
    // Estrategia: Network-first → caché de emergencia
    // -------------------------------------------
    if (url.includes('docs.google.com/spreadsheets')) {
        evt.respondWith(
            fetch(evt.request)
                .then(response => {
                    caches.open(DATA_CACHE_NAME)
                        .then(cache => cache.put(evt.request, response.clone()));
                    return response;
                })
                .catch(() => {
                    console.log('[SW] Offline: sirviendo datos desde caché.');
                    return caches.match(evt.request, { ignoreVary: true })
                        .then(cached => cached || new Response('', {
                            status: 503,
                            statusText: 'Sin conexión y sin caché de datos',
                            headers: { 'Content-Type': 'text/plain' }
                        }));
                })
        );
        return;
    }

    // -------------------------------------------
    // CASO B: Todo lo demás (shell + CDNs)
    // Estrategia: Cache-first.
    // Si no está, va a red y lo guarda (caché lazy).
    // ignoreVary:true evita fallos por cabeceras Vary del servidor.
    // -------------------------------------------
    evt.respondWith(
        caches.match(evt.request, { ignoreVary: true }).then(cached => {
            if (cached) {
                return cached; // ✅ Respuesta instantánea
            }

            // No está en caché → buscar en red y guardar para el futuro
            return fetch(evt.request)
                .then(networkResponse => {
                    // Guardamos cualquier respuesta válida (local + CDNs útiles)
                    if (networkResponse.ok || networkResponse.type === 'opaque') {
                        const clone = networkResponse.clone();
                        caches.open(APP_CACHE_NAME)
                            .then(cache => cache.put(evt.request, clone));
                    }
                    return networkResponse;
                })
                .catch(() => {
                    console.warn('[SW] ⚠️ Sin red y sin caché para:', url);
                    return new Response('Recurso no disponible offline', {
                        status: 503,
                        headers: { 'Content-Type': 'text/plain' }
                    });
                });
        })
    );
});