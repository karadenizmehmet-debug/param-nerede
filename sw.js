const CACHE = 'param-nerede-v0.18.0';
const GELEN = 'param-nerede-gelen';
const DOSYALAR = ['./', './index.html', './style.css', './app.js', './maske.js', './pdf-yaz.js', './ortak.js', './ekstre.js', './veri.js', './harcama.js', './kategori.js', './donem.js', './ikon.js', './desen.js', './iade.js', './elden.js', './oneri.js', './manifest.json',
  './vendor/pdf.min.mjs', './vendor/pdf.worker.min.mjs', './icons/icon-192.png',
  ...['text', 'display'].flatMap(a => ['latin', 'latin-ext'].map(b => `./vendor/yazi/red-hat-${a}-${b}-wght-normal.woff2`))];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(DOSYALAR.map(u => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  // Aynı github.io adresindeki diğer uygulamaların önbelleğine dokunma.
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(a => a.startsWith('param-nerede-v') && a !== CACHE).map(a => caches.delete(a))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.pathname.endsWith('/paylas')) {
    e.respondWith(paylasilaniAl(e.request));
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(e.request.mode === 'navigate' ? onceAg(e.request) : onceOnbellek(e.request));
});

async function paylasilaniAl(istek) {
  const dosya = (await istek.formData()).get('dosya');
  if (dosya && dosya.size) {
    const tip = dosya.type || (/\.pdf$/i.test(dosya.name) ? 'application/pdf' : '');
    await (await caches.open(GELEN)).put('./gelen', new Response(dosya, {
      headers: { 'Content-Type': tip, 'X-Ad': encodeURIComponent(dosya.name) }
    }));
  }
  return Response.redirect('./', 303);
}

async function onceAg(istek) {
  const c = await caches.open(CACHE);
  try {
    const y = await fetch(istek);
    if (y.ok) c.put('./index.html', y.clone());
    return y;
  } catch {
    return c.match('./index.html');
  }
}

async function onceOnbellek(istek) {
  const c = await caches.open(CACHE);
  const var_ = await c.match(istek);
  if (var_) return var_;
  const y = await fetch(istek);
  if (y.ok) c.put(istek, y.clone());
  return y;
}
