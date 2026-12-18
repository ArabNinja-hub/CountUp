/* The build replaces these placeholders with a content version and static files. */
const CACHE_VERSION = 'fdffe0431300dbbc2d30';
const PRECACHE_FILES = [{"path":"assets/index-TFVUywt7.js","sha256":"6ce78b3c4d7b9e38af14931be8e624f76084defeaec5aca666e8005b7768242b"},{"path":"assets/index-rrrHmgj1.css","sha256":"60564f677ea3ac334dc47db6b8d7657df5a526588f8a4f62d180b10433967d3f"},{"path":"assets/react-vendor-B6e7qdgW.js","sha256":"1a710b72cd0e5686cea1ecfb423e42232bd5f4401c5ed24d8c3dd4f0f9342f37"},{"path":"assets/rolldown-runtime-Dl_DZoUm.js","sha256":"7a1c0346b11423c38dcbc809c9d58e8fe4ec9729b5485a68ba43b83bcbff0a89"},{"path":"assets/vendor-DlANUbzw.js","sha256":"b70f163f9e3cc53f0cb071fb20a37532e2c40a2c03a3d1c8f12ef13549d22cf6"},{"path":"brand/icon-192.png","sha256":"405d7a6b392b80ee151d3d5c8b4f2034c6b2e2ca78d557779c1f58b402613f68"},{"path":"brand/icon-512.png","sha256":"8a21d7fdbe976cfb909f52f6fc5e9f1c30b30476d0decd5a5b9201aa5580ee12"},{"path":"brand/icon-maskable-192.png","sha256":"371685e1d7d40d59ac8e857a82ebdf27b7d08beac1a93c971abd4b5c49c51f39"},{"path":"brand/icon-maskable-512.png","sha256":"ee42442b97c2b410daaf5f0ac36f0d5c23f45971f23550bd268e7e0a08c60df0"},{"path":"brand/icon.png","sha256":"dc7cca4dfac380edf39ff629b3a10578efdec0b697a167a59d5b1fd504acda27"},{"path":"brand/logo.png","sha256":"7e2813c5f03dea0d4fefa19833017e5d6cf9e325f41ed371e9630c4aa129f6bd"},{"path":"index.html","sha256":"0bac4138fbef981dc6137200e32ef8407a588d2caed8b0a00dfd5a48f920ce0d"},{"path":"manifest.webmanifest","sha256":"2d5cdf054edd26b930f5e75d39a105867ab50d81806d32731bc13b4f95fe9c97"},{"path":"privacy.html","sha256":"ca25e6cf2be1d3bd3fde5da5f384b6fc8971d02506bb9adf673320b54ea93efe"},{"path":"robots.txt","sha256":"09a42d6d16f65386f81e9ed4251466b8b96953c04311f62f6e61d8d91b1c628e"},{"path":"sitemap.xml","sha256":"187dabdde0fb1af2ce01560077d3eeb57302830bf42853ee2bb65e48424e95b5"},{"path":"terms.html","sha256":"d6b17e2018c1e066856128a7e020fb78df68c6cf2f1eec954d8980724fcd2721"}];

const scope = new URL(self.registration.scope);
const cachePrefix = `countup-static-v1:${scope.pathname}:`;
const cacheName = `${cachePrefix}${CACHE_VERSION}`;
const assets = PRECACHE_FILES.map((file) => ({
  ...file,
  url: new URL(file.path.split('/').map(encodeURIComponent).join('/'), scope).href,
}));
const assetPaths = new Set(assets.map((file) => new URL(file.url).pathname));
const shellUrl = new URL('index.html', scope).href;

// Explicit denylist of API, Auth, Edge Function, Realtime, Storage, and Cloudflare
// internal path prefixes (both root-scoped and scope-relative) so even if Supabase
// is proxied under the site's own domain, the worker NEVER intercepts or caches it.
const BYPASS_PATH_PREFIXES = [
  '/auth/',
  '/rest/',
  '/functions/',
  '/realtime/',
  '/storage/',
  '/graphql/',
  '/api/',
  '/cdn-cgi/',
];

function hasSensitiveAuthHeaders(headers) {
  if (!headers || typeof headers.get !== 'function') return false;
  return Boolean(
    headers.get('authorization') || headers.get('apikey') || headers.get('x-supabase-auth')
  );
}

function isApiOrAuthPath(pathname) {
  const relative = pathname.startsWith(scope.pathname)
    ? `/${pathname.slice(scope.pathname.length).replace(/^\/+/, '')}`
    : pathname;
  return BYPASS_PATH_PREFIXES.some(
    (prefix) => pathname.startsWith(prefix) || relative.startsWith(prefix)
  );
}

// Cache only the built app shell, never Supabase REST/Auth/Edge Functions or shop data.
// The new worker waits for existing tabs to close before replacing their assets.
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      try {
        // A partial or stale deployment must not replace a working offline
        // release. Verify the bytes and MIME type before storing any files.
        const responses = await Promise.all(
          assets.map(async (file) => {
            const request = new Request(file.url, { cache: 'reload' });
            const response = await fetch(request);
            const type = response.headers.get('content-type') || '';
            if (
              !response.ok ||
              response.headers.has('www-authenticate') ||
              (/\.m?js$/i.test(file.path) && !/(javascript|ecmascript)/i.test(type)) ||
              (/\.css$/i.test(file.path) && !/text\/css/i.test(type)) ||
              (/\.html$/i.test(file.path) && !/text\/html/i.test(type))
            ) {
              throw new Error(`Offline asset unavailable or incorrectly served: ${file.path}`);
            }
            const bytes = await response.clone().arrayBuffer();
            const digest = await crypto.subtle.digest('SHA-256', bytes);
            const sha256 = Array.from(new Uint8Array(digest), (value) =>
              value.toString(16).padStart(2, '0')
            ).join('');
            if (sha256 !== file.sha256) throw new Error(`Offline asset changed: ${file.path}`);
            return { request, response };
          })
        );
        await Promise.all(responses.map(({ request, response }) => cache.put(request, response)));
      } catch (error) {
        await caches.delete(cacheName);
        throw error;
      }
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== 'GET' ||
    url.origin !== scope.origin ||
    !url.pathname.startsWith(scope.pathname) ||
    hasSensitiveAuthHeaders(request.headers) ||
    isApiOrAuthPath(url.pathname)
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.status < 500) return response;
        } catch {
          // A navigation can use the previously installed shell when offline.
        }
        return (await caches.open(cacheName))
          .match(shellUrl)
          .then((response) => response || Response.error());
      })()
    );
  } else if (assetPaths.has(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(cacheName);
        return (await cache.match(request, { ignoreSearch: true })) || fetch(request);
      })()
    );
  }
});
