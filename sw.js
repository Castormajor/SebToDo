// Réseau d'abord pour recevoir les mises à jour, copie locale quand il n'y a pas de réseau.
const CACHE = 'seb-todo-v22';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/model.js', 'js/report.js', 'js/store.js', 'js/drive.js', 'js/viewer.js', 'js/config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('seb-todo-') && k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  const sdk = url.origin === 'https://www.gstatic.com' && url.pathname.startsWith('/firebasejs/');
  // « Partager vers Seb To Do » : on met le contenu de côté, puis on ouvre l'appli.
  if (e.request.method === 'POST' && url.origin === location.origin && url.searchParams.has('share')) {
    e.respondWith((async () => {
      const form = await e.request.formData();
      const box = await caches.open('partage');
      const text = ['title', 'text', 'url'].map((k) => form.get(k)).filter((x) => typeof x === 'string' && x);
      await box.put('texte', new Response(JSON.stringify(text)));
      const photo = form.get('photo');
      if (photo && photo.size) await box.put('photo', new Response(photo, { headers: { 'Content-Type': photo.type } }));
      else await box.delete('photo');
      return Response.redirect('./?shared', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !sdk)) return;
  e.respondWith(fetch(e.request, sdk ? {} : { cache: 'no-cache' }).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request).then((r) => r || Response.error())));
});
