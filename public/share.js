// Part of the service worker. Takes in a file shared from another app and keeps it on the phone until the app opens it.
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'POST' || u.origin !== location.origin || !u.pathname.endsWith('/shared')) return;
  e.respondWith((async () => {
    try {
      const f = (await e.request.formData()).get('file');
      if (f && f.size && f.size <= 20e6) await (await caches.open('budgeteer-shared')).put('./shared-file', new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || 'statement') } }));
    } catch { /* the app opens without it */ }
    return Response.redirect('./?shared', 303);
  })());
});
