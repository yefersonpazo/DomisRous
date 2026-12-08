// Service worker de Cozymov (PWA).
//
// Qué hace y qué no:
// - Guarda en caché solo los archivos versionados de /_next/static/ (JS, CSS, fuentes),
//   que no cambian nunca para una misma URL y no contienen datos de nadie.
// - Las páginas siempre salen de la red. Si no hay conexión, muestra una página
//   "Sin conexión" generada aquí mismo, sin depender de nada guardado.
// - Nunca intercepta /api ni el Hub de tiempo real, ni peticiones a otros orígenes ni
//   que no sean GET: las respuestas de la API llevan datos personales (no-store).
// - Al tocar una notificación, enfoca la app (o la abre) y le avisa cuál se tocó.
//
// Se registra desde src/components/RegistroServiceWorker.jsx. Si cambias este archivo,
// sube VERSION para que el navegador descarte la caché anterior.
"use strict";

const VERSION = "v1";
const PREFIJO_CACHE = "cozymov-";
const CACHE_ESTATICOS = `${PREFIJO_CACHE}estaticos-${VERSION}`;
/** Tope de archivos en caché; al pasarlo se borran los más antiguos. */
const MAX_ESTATICOS = 200;
/** Adónde lleva una notificación si la app no está abierta. */
const URL_INICIO = "/menu";
/** Mensaje que recibe la página (src/lib/notificaciones.js) al tocar una notificación. */
const MENSAJE_CLIC = "cozymov:notificacion-clic";

const SCRIPT_OFFLINE = 'addEventListener("online",function(){location.reload()});';
// sha256 de SCRIPT_OFFLINE en base64 (tests/pwa.test.mjs comprueba que coincida).
const HASH_SCRIPT_OFFLINE = "sha256-fMrO7Uq5sHdWzOQDqWY1ciHOD7u8iX4uBSgz2lZ4b1k=";

const HTML_OFFLINE = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#3867a9">
<title>Sin conexión · Cozymov</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;
    padding:24px;background:#f7f8fa;color:#17212b;
    font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center}
  main{max-width:360px}
  svg{width:96px;height:96px;margin-bottom:16px}
  h1{font-size:1.4rem;margin:0 0 8px}
  p{color:#6b7683;line-height:1.5;margin:0 0 24px}
  a{display:inline-block;padding:12px 28px;border-radius:999px;color:#fff;font-weight:600;
    text-decoration:none;background:linear-gradient(135deg,#4fb4ee,#3867a9)}
</style>
</head>
<body>
<main>
<svg viewBox="0 0 512 512" aria-hidden="true">
<defs><linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4fb4ee"/><stop offset="1" stop-color="#3867a9"/></linearGradient></defs>
<rect width="512" height="512" rx="112" fill="url(#f)"/>
<path d="M256 443C232 405 116 313 116 209A140 140 0 0 1 396 209C396 313 280 405 256 443Z" fill="#fff"/>
<g transform="translate(256 213) scale(1.08)" fill="#3867a9">
<path d="M-74 34H-42V58Q-42 68-52 68H-64Q-74 68-74 58Z"/><path d="M42 34H74V58Q74 68 64 68H52Q42 68 42 58Z"/>
<path d="M-62-26L-46-60Q-42-67-34-67H34Q42-67 46-60L62-26Z"/>
<path d="M-80-16Q-80-30-66-30H66Q80-30 80-16V28Q80 40 68 40H-68Q-80 40-80 28Z"/>
<path d="M-51-30L-37-57Q-35-60-31-60H31Q35-60 37-57L51-30Z" fill="#d6f0ff"/>
</g>
</svg>
<h1>Sin conexión</h1>
<p>Revisa tu conexión a internet. Cozymov se recargará solo cuando vuelvas a estar en línea.</p>
<a href="">Reintentar</a>
</main>
<script>${SCRIPT_OFFLINE}</script>
</body>
</html>`;

/**
 * Decide qué hacer con una petición.
 * @param {{url: string, method: string, mode: string}} peticion
 * @param {string} origenPropio Origen de la app (self.location.origin).
 * @returns {"ignorar"|"red-con-respaldo"|"cache-primero"}
 */
function estrategiaPara(peticion, origenPropio) {
  if (peticion.method !== "GET") return "ignorar";
  const url = new URL(peticion.url);
  if (url.origin !== origenPropio) return "ignorar";
  const ruta = url.pathname;
  if (ruta === "/api" || ruta.startsWith("/api/")) return "ignorar";
  if (ruta === "/hubs" || ruta.startsWith("/hubs/")) return "ignorar";
  if (ruta === "/sw.js") return "ignorar";
  if (peticion.mode === "navigate") return "red-con-respaldo";
  if (ruta.startsWith("/_next/static/")) return "cache-primero";
  return "ignorar";
}

/** Página "Sin conexión" con su propia CSP (no lleva datos ni recursos externos). */
function respuestaOffline() {
  return new Response(HTML_OFFLINE, {
    status: 503,
    statusText: "Sin conexion",
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": [
        "default-src 'none'",
        "style-src 'unsafe-inline'",
        `script-src '${HASH_SCRIPT_OFFLINE}'`,
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'none'",
      ].join("; "),
    },
  });
}

/** Navegación: siempre de la red; sin conexión, la página de respaldo. */
async function redConRespaldo(evento) {
  try {
    const precargada = await evento.preloadResponse;
    if (precargada) return precargada;
    return await fetch(evento.request);
  } catch {
    return respuestaOffline();
  }
}

/** Borra las entradas más antiguas cuando la caché supera el tope. */
async function recortar(cache) {
  const claves = await cache.keys();
  const sobrantes = claves.length - MAX_ESTATICOS;
  for (let i = 0; i < sobrantes; i += 1) await cache.delete(claves[i]);
}

/** Archivo versionado: de la caché si está; si no, de la red y se guarda. */
async function cachePrimero(evento) {
  const cache = await caches.open(CACHE_ESTATICOS);
  const guardada = await cache.match(evento.request);
  if (guardada) return guardada;

  const respuesta = await fetch(evento.request);
  if (respuesta.ok && respuesta.type === "basic") {
    const copia = respuesta.clone();
    evento.waitUntil(cache.put(evento.request, copia).then(() => recortar(cache)));
  }
  return respuesta;
}

/** Enfoca una ventana de la app (o abre una) y le dice qué notificación se tocó. */
async function abrirDesdeNotificacion(datos) {
  const ventanas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const ventana =
    ventanas.find((v) => new URL(v.url).pathname.startsWith(URL_INICIO)) ?? ventanas[0];
  if (!ventana) {
    await self.clients.openWindow(URL_INICIO);
    return;
  }
  try {
    await ventana.focus();
  } catch {
    // Algunos navegadores no permiten enfocar; el aviso se entrega igual.
  }
  ventana.postMessage({ tipo: MENSAJE_CLIC, tag: typeof datos?.tag === "string" ? datos.tag : "" });
}

self.addEventListener("install", () => {
  // No precarga nada, así que la versión nueva puede activarse de inmediato:
  // las páginas nunca salen de la caché y no hay riesgo de mezclar versiones.
  self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    (async () => {
      const nombres = await caches.keys();
      await Promise.all(
        nombres
          .filter((nombre) => nombre.startsWith(PREFIJO_CACHE) && nombre !== CACHE_ESTATICOS)
          .map((nombre) => caches.delete(nombre)),
      );
      // Pide la página mientras el service worker arranca, para no retrasar la navegación.
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.enable();
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (evento) => {
  const estrategia = estrategiaPara(evento.request, self.location.origin);
  if (estrategia === "red-con-respaldo") evento.respondWith(redConRespaldo(evento));
  else if (estrategia === "cache-primero") evento.respondWith(cachePrimero(evento));
  // "ignorar": sin respondWith, el navegador hace la petición como siempre.
});

self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  evento.waitUntil(abrirDesdeNotificacion(evento.notification.data));
});
