// Si gioca anche senza rete: alla prima visita i file finiscono in memoria. web/compila.py scrive versione ed elenco,
// quindi a ogni pubblicazione la versione nuova si scarica da parte e vale dalla prossima apertura.
const CACHE = "mimi-mumu-26642daf7b94";
const FILE = ["./", "app.js", "avvisi.js", "disegno.js", "font/Geist-OFL.txt", "font/Geist.ttf", "font/GeistMono-OFL.txt", "font/GeistMono.ttf", "font/KaTeX-FONTS-LICENSE.txt", "font/KaTeX_AMS-Regular.woff2", "font/KaTeX_Main-Regular.woff2", "font/KaTeX_Math-Italic.woff2", "font/LatinModern-GUST-FONT-LICENSE.txt", "font/lmroman10-italic.otf", "font/lmroman10-regular.otf", "icona-180.png", "icona-192.png", "icona-512.png", "icona-maschera-512.png", "index.html", "ingresso.js", "ingresso.png", "manifest.webmanifest", "mucche.js", "mucche.wasm", "qr.js", "stile.css", "suoni/clic.mp3", "suoni/giusto.mp3", "suoni/mimi_fine.mp3", "suoni/mimi_musica.mp3", "suoni/nightmare_fine.mp3", "suoni/nightmare_musica.mp3", "suoni/sbagliato.mp3"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE.map(f => new Request(f, { cache: "reload" }))))));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(
  k.filter(n => n.startsWith("mimi-mumu-") && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
// Avvisi: il segnale arriva vuoto, il testo l'ha lasciato qui la pagina (avvisi.js)
self.addEventListener("push", e => e.waitUntil((async () => {
  let testo = ["Mimì e Mumù ti pensano", "Quando vuoi, una carezza è sempre gradita."];
  try {
    const c = await caches.open("avviso-mucche"), r = await c.match("avviso.json"), a = r && await r.json();
    if (a) {
      testo = a.testi[Math.min(a.detti, a.testi.length - 1)];
      await c.put("avviso.json", new Response(JSON.stringify({ ...a, detti: a.detti + 1 })));
    }
  } catch {}
  await self.registration.showNotification(testo[0], { body: testo[1], icon: "icona-192.png", tag: "mucche", lang: "it" });
})()));
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(l => l.length ? l[0].focus() : self.clients.openWindow("./")));
});
