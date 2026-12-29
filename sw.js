/*
  2026 Gerencia de Seguridad Vial. Uso exclusivo interno. Prohibida su copia o modificación.
  Informe de Accidente · Guarda la app en el celular para que abra sin internet.
  Al publicar una versión nueva, cambia VERSION para que los celulares la descarguen.
*/
const VERSION = "accidente-v4-2026-12";
const LOCALES = [
  "./",
  "index.html",
  "manifest.json",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
  "icons/logo-sv-blanco.png",
];
const EXTERNOS = [
  "https://cdn.tailwindcss.com",
  "https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.2.0/umd/react-dom.production.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.23.5/babel.min.js",
  "https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&display=swap",
];
// Sitios cuyos archivos se guardan para usarse sin internet
const CACHEABLES = ["cdn.tailwindcss.com", "cdnjs.cloudflare.com", "fonts.googleapis.com", "fonts.gstatic.com"];
const APP = "accidente";
const CONTROL = "https://samgerencia.github.io/Informe-de-Accidente/estado.json";
const BLOQUEO_HTML = "<!DOCTYPE html>\n<html lang=\"es\"><head><meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>Acceso denegado</title>\n<style>\nhtml,body{margin:0;height:100%}\nbody{background:#000;color:#fff;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;box-sizing:border-box}\n.c{max-width:360px;width:100%;box-sizing:border-box;border:3px solid #A32D2D;border-radius:26px;padding:40px 24px;text-align:center;animation:p 1.4s ease-in-out infinite}\n.i{width:120px;height:120px;margin:0 auto 24px;border-radius:50%;background:#3d0000;border:2px solid #790000;display:flex;align-items:center;justify-content:center;animation:t 1.4s ease-in-out infinite}\n.t1{font-size:24px;font-weight:600;color:#FF4D4D;letter-spacing:1.5px;margin:0 0 8px;line-height:1.15}\n.hr{width:60px;height:3px;background:#A32D2D;margin:14px auto 18px}\n.t2{font-size:14px;font-weight:600;color:#F09595;letter-spacing:.5px;margin:0 0 6px}\n.t3{font-size:12px;color:#B3B3B3;line-height:1.6;margin:0}\n@keyframes p{0%,100%{border-color:#A32D2D}50%{border-color:#F09595}}\n@keyframes t{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}\n</style></head>\n<body><div class=\"c\">\n<div class=\"i\"><svg viewBox=\"0 0 100 100\" width=\"76\" height=\"76\" aria-hidden=\"true\"><circle cx=\"50\" cy=\"50\" r=\"40\" fill=\"none\" stroke=\"#FF4D4D\" stroke-width=\"9\"></circle><line x1=\"24\" y1=\"24\" x2=\"76\" y2=\"76\" stroke=\"#FF4D4D\" stroke-width=\"9\"></line></svg></div>\n<p class=\"t1\">SISTEMA<br>BLOQUEADO</p>\n<div class=\"hr\"></div>\n<p class=\"t2\">ACCESO DENEGADO</p>\n<p class=\"t3\">Esta aplicación fue deshabilitada y ya no está en operación.</p>\n</div></body></html>";
async function bloqueada() {
  try {
    const r = await fetch(CONTROL + "?t=" + Date.now(), { cache: "no-store" });
    if (!r || !r.ok) return false;
    const d = await r.json();
    return !!(d && (d.bloqueado === true || (d.apps && d.apps[APP] === true)));
  } catch (e) { return false; }
}

async function guardarExterno(cache, url) {
  try {
    const r = await fetch(url, { mode: "cors" });
    if (r.ok) return cache.put(url, r);
  } catch (e) {}
  try { await cache.put(url, await fetch(url, { mode: "no-cors" })); } catch (e) {}
}

self.addEventListener("install", ev => {
  ev.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(LOCALES);
    await Promise.all(EXTERNOS.map(u => guardarExterno(cache, u)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", ev => {
  ev.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", ev => {
  const req = ev.request;
  if (req.method !== "GET") return;               // envíos a la hoja: siempre directo
  const url = new URL(req.url);
  const propio = url.origin === self.location.origin;
  if (!propio && !CACHEABLES.includes(url.hostname)) return; // Apps Script, mapas, etc.: directo

  // Página principal: si hay buena conexión se toma la versión más nueva (máx. 3 s de espera);
  // si no, se abre la guardada en el celular.
  if (req.mode === "navigate") {
    ev.respondWith((async () => {
      if (await bloqueada()) return new Response(BLOQUEO_HTML, { headers: { "Content-Type": "text/html; charset=utf-8" } });
      const cache = await caches.open(VERSION);
      const red = fetch(req).then(r => { if (r && r.ok) cache.put("index.html", r.clone()); return r; }).catch(() => null);
      const espera = new Promise(ok => setTimeout(() => ok(null), 3000));
      const rapida = await Promise.race([red, espera]);
      if (rapida && rapida.ok) return rapida;
      const guardada = await cache.match("index.html");
      if (guardada) { ev.waitUntil(red); return guardada; }
      return (await red) || new Response("Sin conexión", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    })());
    return;
  }
  // Librerías, íconos, etc.: se toman del celular al instante y se actualizan en segundo plano
  const clave = req;
  ev.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const guardada = await cache.match(clave);
    const red = fetch(req).then(r => {
      if (r && (r.ok || r.type === "opaque")) cache.put(clave, r.clone());
      return r;
    }).catch(() => null);
    if (guardada) { ev.waitUntil(red); return guardada; }
    return (await red) || new Response("Sin conexión", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  })());
});
