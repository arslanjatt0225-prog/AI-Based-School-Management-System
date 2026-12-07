/* SchoolPro — Multi-Tenant Production Service Worker */
const SW_VERSION = 'schoolpro-v4';
const STATIC_CACHE = `${SW_VERSION}-static`;
const PAGE_CACHE = `${SW_VERSION}-pages`;
const OFFLINE_URL = '/offline';

const PRECACHE_ASSETS = [
  OFFLINE_URL,
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/logo/schoolpro-logo.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_ASSETS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' }))
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !key.startsWith(SW_VERSION))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function purgeDynamicBrandingCaches() {
  try {
    await caches.delete(PAGE_CACHE);
    const allKeys = await caches.keys();
    await Promise.all(
      allKeys.map(async (cacheName) => {
        const cache = await caches.open(cacheName);
        const requests = await cache.keys();
        await Promise.all(
          requests.map((req) => {
            try {
              const u = new URL(req.url);
              if (
                u.pathname.startsWith('/api/pwa/') ||
                u.pathname === '/api/manifest' ||
                u.pathname.startsWith('/api/public/school-branding')
              ) {
                return cache.delete(req);
              }
            } catch {
              // ignore malformed URL
            }
            return Promise.resolve(false);
          })
        );
      })
    );
  } catch {
    // ignore cache purge errors
  }
}

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (event.data.type === 'CLEAR_BRANDING_CACHE') {
    event.waitUntil(purgeDynamicBrandingCaches());
  }
});

function isImmutableStaticAsset(url) {
  return (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/logo/') ||
    url.pathname.startsWith('/icons/') ||
    /^\/(pwa-.*\.png|apple-touch-icon\.png|favicon\.ico)$/.test(url.pathname) ||
    /\.(?:woff2?|ttf|otf|png|jpe?g|webp|svg|ico)$/i.test(url.pathname)
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Never intercept non-GET mutations or browser extension schemes
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Never cache API responses, dynamic tenant manifests, public branding, or dynamic PWA icons
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/api/') ||
      url.pathname === '/manifest.webmanifest' ||
      url.pathname.endsWith('.webmanifest'))
  ) {
    return;
  }

  // Never cache Next.js HMR / webpack dev sockets or service worker itself
  if (
    url.origin === self.location.origin &&
    (url.pathname === '/sw.js' || url.pathname.startsWith('/_next/webpack-hmr'))
  ) {
    return;
  }

  // Navigation requests: Network-first with strict tenant-scoped offline fallback
  if (request.mode === 'navigate') {
    const isScopedLaunch =
      url.searchParams.has('schoolId') || url.searchParams.has('portal');

    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((response) => {
          if (response && response.ok && url.origin === self.location.origin) {
            const copy = response.clone();
            caches.open(PAGE_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          // Exact URL match (preserves ?schoolId= / ?portal= isolation)
          const pageCache = await caches.open(PAGE_CACHE);
          const exactCached = await pageCache.match(request, { ignoreSearch: false });
          if (exactCached) return exactCached;

          // Only fall back to cached '/' for unscoped root navigations (never cross-tenant)
          if (!isScopedLaunch) {
            const cachedHome = await pageCache.match('/', { ignoreSearch: false });
            if (cachedHome) return cachedHome;
          }

          const offlineFallback = await caches.match(OFFLINE_URL);
          if (offlineFallback) return offlineFallback;
          return new Response('You are offline. Please reconnect and try again.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        })
    );
    return;
  }

  // Google Fonts: Stale-while-revalidate
  if (
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
    return;
  }

  // Same-origin static assets: Cache-first with background fill
  if (url.origin === self.location.origin && isImmutableStaticAsset(url)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response && response.ok) {
            cache.put(request, response.clone());
          }
          return response;
        } catch {
          return new Response('', { status: 504 });
        }
      })
    );
  }
});
