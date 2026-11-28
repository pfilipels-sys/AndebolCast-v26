const CACHE_NAME = 'andebolcast-v26';
const ASSETS = [
  './',
  './index.html',
  './manifest.json'
];
// Opcionais: se faltarem, a instalação continua
const ICONS = ['./icon-192.png', './icon-512.png', './icon-maskable-512.png', './icon-round-192.png', './icon-round-512.png', './splash.mp4', './splash-h.mp4'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(ASSETS);
      await Promise.allSettled(ICONS.map((icon) => cache.add(icon)));
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const range = event.request.headers.get('range');
  event.respondWith(
    caches.match(event.request).then(async (cached) => {
      // O vídeo pede apenas partes do ficheiro: responde com o troço pedido
      const m = range && cached && cached.status === 200 && /^bytes=(\d+)-(\d*)$/.exec(range);
      if (m) {
        const data = await cached.arrayBuffer();
        const start = Number(m[1]);
        const end = Math.min(m[2] ? Number(m[2]) : data.byteLength - 1, data.byteLength - 1);
        if (start <= end) {
          return new Response(data.slice(start, end + 1), {
            status: 206,
            headers: {
              'Content-Type': cached.headers.get('Content-Type') || 'video/mp4',
              'Content-Range': `bytes ${start}-${end}/${data.byteLength}`,
              'Content-Length': String(end - start + 1),
              'Accept-Ranges': 'bytes'
            }
          });
        }
        return new Response(data, { headers: cached.headers });
      }
      // A página só substitui pedidos de navegação, nunca bibliotecas ou imagens
      return cached || fetch(event.request).catch(() =>
        event.request.mode === 'navigate' ? caches.match('./index.html') : Response.error());
    })
  );
});
