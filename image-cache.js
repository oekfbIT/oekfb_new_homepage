// Cache public assets only. Keep the full URL, including Firebase download tokens.
const CACHE = "oekfb-images-v1";
const LIMIT = 250;
const DAY = 86400000;

self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.destination !== "image" ||
      request.headers.has("authorization") || request.headers.has("range") ||
      request.cache === "no-store") return;

  const url = new URL(request.url);
  const local = url.origin === self.location.origin &&
    /\.(avif|gif|ico|jpe?g|png|svg|webp)$/i.test(url.pathname);
  const firebase = url.origin === "https://firebasestorage.googleapis.com" &&
    url.pathname.startsWith("/v0/b/oekfbbucket.appspot.com/o/") &&
    url.searchParams.get("alt") === "media";
  if (!local && !firebase) return;

  event.respondWith(loadImage(event, request, firebase));
});

function lifetime(response) {
  const policy = response.headers.get("cache-control") || "";
  if (/no-store|no-cache|private/i.test(policy)) return 0;
  const seconds = policy.match(/max-age\s*=\s*(\d+)/i);
  return seconds ? Math.min(DAY, Number(seconds[1]) * 1000) : DAY;
}

async function loadImage(event, request, firebase) {
  let cache, cached;
  try {
    cache = await caches.open(CACHE);
    cached = await cache.match(request);
    if (cached && request.cache === "default" &&
        Date.now() - Date.parse(cached.headers.get("date")) < lifetime(cached)) {
      return cached;
    }
  } catch {
    // Storage can be disabled or full. Loading must still work.
  }

  let response;
  try {
    // Inspect Firebase status and caching headers instead of storing opaque errors.
    response = firebase
      ? await fetch(request, { mode: "cors", credentials: "omit" })
      : await fetch(request);
  } catch (error) {
    if (cached && !/must-revalidate/i.test(cached.headers.get("cache-control"))) return cached;
    if (firebase) return fetch(request);
    throw error;
  }

  if (cache) {
    event.waitUntil(saveImage(cache, request, response.clone(), cached).catch(() => {
      // A failed cache write must never hide a successful download.
    }));
  }
  return response;
}

async function saveImage(cache, request, response, cached) {
  if (response.status !== 200 || response.redirected ||
      !/^image\//i.test(response.headers.get("content-type")) || !lifetime(response)) {
    if (cached && response.status < 500) await cache.delete(request);
    return;
  }

  // Cross-origin responses often hide Date. Record the download time in that case.
  if (!response.headers.has("date")) {
    const headers = new Headers(response.headers);
    headers.set("date", new Date().toUTCString());
    response = new Response(response.body, { headers });
  }
  await cache.put(request, response);
  const keys = await cache.keys();
  if (keys.length > LIMIT) {
    await Promise.all(keys.slice(0, keys.length - LIMIT).map(key => cache.delete(key)));
  }
}
