// Pruebas de la PWA: manifest, íconos, service worker, notificaciones y cabeceras.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { afterEach, test } from "node:test";
import vm from "node:vm";

// next.config.ts importa sin extensión (lo resuelve Next.js); aquí se completa.
registerHooks({
  resolve(especificador, contexto, siguiente) {
    try {
      return siguiente(especificador, contexto);
    } catch (error) {
      if (error?.code !== "ERR_MODULE_NOT_FOUND" || !especificador.startsWith(".")) throw error;
      for (const ext of [".ts", ".js"]) {
        try {
          return siguiente(especificador + ext, contexto);
        } catch {
          // probar la siguiente extensión
        }
      }
      throw error;
    }
  },
});

const raiz = new URL("../", import.meta.url);
const ORIGEN = "https://domisrous.example";

/** Ancho y alto de un PNG (cabecera IHDR). */
function tamanoPng(ruta) {
  const datos = readFileSync(new URL(ruta, raiz));
  assert.equal(datos.subarray(1, 4).toString("ascii"), "PNG", `${ruta} no es PNG`);
  return [datos.readUInt32BE(16), datos.readUInt32BE(20)];
}

// ---------- Manifest e íconos ----------

test("el manifest abre /menu en modo app y declara íconos 192/512 normales y maskable", async () => {
  const { default: manifest } = await import("../app/manifest.ts");
  const datos = manifest();

  assert.equal(datos.start_url, "/menu");
  assert.equal(datos.scope, "/");
  assert.equal(datos.display, "standalone");
  assert.equal(datos.name, "DomisRous");
  assert.ok(datos.short_name.length <= 12, "short_name debe caber bajo el ícono");

  for (const proposito of ["any", "maskable"]) {
    const tamanos = datos.icons.filter((i) => i.purpose === proposito).map((i) => i.sizes);
    assert.deepEqual(tamanos.sort(), ["192x192", "512x512"], `íconos ${proposito}`);
  }
  for (const icono of datos.icons) {
    const [ancho, alto] = tamanoPng(`public${icono.src}`);
    assert.equal(`${ancho}x${alto}`, icono.sizes, icono.src);
  }
});

test("existen el apple-icon de 180 px y la insignia de notificaciones", () => {
  assert.deepEqual(tamanoPng("app/apple-icon.png"), [180, 180]);
  assert.deepEqual(tamanoPng("public/icons/badge-96.png"), [96, 96]);
});

// ---------- Service worker ----------

function cargarServiceWorker({ clientes = [], abrirVentana } = {}) {
  const oyentes = {};
  const cachesFalsas = new Map();
  const contexto = {
    URL,
    Response,
    Promise,
    console,
    caches: {
      keys: async () => [...cachesFalsas.keys()],
      delete: async (nombre) => cachesFalsas.delete(nombre),
      open: async (nombre) => {
        if (!cachesFalsas.has(nombre)) cachesFalsas.set(nombre, new Map());
        const mapa = cachesFalsas.get(nombre);
        return {
          match: async (peticion) => mapa.get(peticion.url),
          put: async (peticion, respuesta) => void mapa.set(peticion.url, respuesta),
          keys: async () => [...mapa.keys()].map((url) => ({ url })),
          delete: async ({ url }) => mapa.delete(url),
        };
      },
    },
    fetch: async () => {
      throw new TypeError("sin red");
    },
  };
  contexto.self = {
    location: { origin: ORIGEN },
    addEventListener: (tipo, funcion) => {
      oyentes[tipo] = funcion;
    },
    skipWaiting: () => {},
    registration: { navigationPreload: { enable: async () => {} } },
    clients: {
      claim: async () => {},
      matchAll: async () => clientes,
      openWindow: async (url) => abrirVentana?.(url),
    },
  };
  vm.createContext(contexto);
  vm.runInContext(readFileSync(new URL("public/sw.js", raiz), "utf8"), contexto);
  return { contexto, oyentes, cachesFalsas, evaluar: (codigo) => vm.runInContext(codigo, contexto) };
}

const peticion = (ruta, { method = "GET", mode = "cors", origen = ORIGEN } = {}) => ({
  url: `${origen}${ruta}`,
  method,
  mode,
});

test("el service worker nunca intercepta la API, el Hub, otros orígenes ni métodos que no son GET", () => {
  const { contexto } = cargarServiceWorker();
  const estrategia = (p) => contexto.estrategiaPara(p, ORIGEN);

  assert.equal(estrategia(peticion("/api/mensajes/chats")), "ignorar");
  assert.equal(estrategia(peticion("/api/auth/google", { mode: "navigate" })), "ignorar");
  assert.equal(estrategia(peticion("/api")), "ignorar");
  assert.equal(estrategia(peticion("/hubs/tiempo-real")), "ignorar");
  assert.equal(estrategia(peticion("/_next/static/x.js", { method: "POST" })), "ignorar");
  assert.equal(estrategia(peticion("/_next/static/x.js", { origen: "https://otro.example" })), "ignorar");
  assert.equal(estrategia(peticion("/sw.js")), "ignorar");
  // Datos de páginas (RSC) y archivos públicos sin versión: siempre de la red.
  assert.equal(estrategia(peticion("/menu?_rsc=abc")), "ignorar");
  assert.equal(estrategia(peticion("/barrios-coordenadas.json")), "ignorar");
  // /apiario no es /api: es una página más.
  assert.equal(estrategia(peticion("/apiario", { mode: "navigate" })), "red-con-respaldo");
});

test("las páginas van a la red con respaldo y solo /_next/static/ se guarda en caché", () => {
  const { contexto } = cargarServiceWorker();
  assert.equal(contexto.estrategiaPara(peticion("/menu", { mode: "navigate" }), ORIGEN), "red-con-respaldo");
  assert.equal(contexto.estrategiaPara(peticion("/_next/static/chunks/a1b2.js"), ORIGEN), "cache-primero");
});

test("sin conexión, una navegación recibe la página 'Sin conexión' con CSP propia", async () => {
  const { oyentes } = cargarServiceWorker();
  let respuesta;
  oyentes.fetch({
    request: peticion("/menu", { mode: "navigate" }),
    preloadResponse: Promise.resolve(undefined),
    respondWith: (promesa) => {
      respuesta = promesa;
    },
  });
  const pagina = await respuesta;
  assert.equal(pagina.status, 503);
  assert.match(pagina.headers.get("Content-Security-Policy"), /default-src 'none'/);
  assert.match(await pagina.text(), /Sin conexión/);
});

test("el hash de la CSP de la página sin conexión coincide con su script", () => {
  const { evaluar } = cargarServiceWorker();
  const script = evaluar("SCRIPT_OFFLINE");
  const esperado = `sha256-${createHash("sha256").update(script).digest("base64")}`;
  assert.equal(evaluar("HASH_SCRIPT_OFFLINE"), esperado);
  assert.ok(evaluar("HTML_OFFLINE").includes(`<script>${script}</script>`));
});

test("solo se guardan en caché respuestas correctas del mismo origen", async () => {
  const { contexto, oyentes, cachesFalsas, evaluar } = cargarServiceWorker();
  const pedir = async (ruta, respuesta) => {
    contexto.fetch = async () => respuesta;
    let promesa;
    const pendientes = [];
    oyentes.fetch({
      request: peticion(ruta),
      respondWith: (p) => {
        promesa = p;
      },
      waitUntil: (p) => pendientes.push(p),
    });
    await promesa;
    await Promise.all(pendientes);
  };
  const conTipo = (estado, tipo) => Object.defineProperty(new Response("x", { status: estado }), "type", { value: tipo });

  await pedir("/_next/static/ok.js", conTipo(200, "basic"));
  await pedir("/_next/static/error.js", conTipo(404, "basic"));
  await pedir("/_next/static/opaca.js", conTipo(200, "opaque"));

  const guardadas = [...cachesFalsas.get(evaluar("CACHE_ESTATICOS")).keys()];
  assert.deepEqual(guardadas, [`${ORIGEN}/_next/static/ok.js`]);
});

test("al activarse borra las cachés viejas de DomisRous y no toca otras", async () => {
  const { oyentes, cachesFalsas, evaluar } = cargarServiceWorker();
  cachesFalsas.set("domisrous-estaticos-v0", new Map());
  cachesFalsas.set("otra-libreria", new Map());
  cachesFalsas.set(evaluar("CACHE_ESTATICOS"), new Map());

  let tarea;
  oyentes.activate({ waitUntil: (p) => (tarea = p) });
  await tarea;

  assert.deepEqual([...cachesFalsas.keys()].sort(), [evaluar("CACHE_ESTATICOS"), "otra-libreria"].sort());
});

test("tocar una notificación enfoca la app y le dice cuál se tocó", async () => {
  const mensajes = [];
  let enfocada = false;
  const ventana = {
    url: `${ORIGEN}/menu`,
    focus: async () => {
      enfocada = true;
    },
    postMessage: (m) => mensajes.push(m),
  };
  const { oyentes, evaluar } = cargarServiceWorker({ clientes: [ventana] });

  let cerrada = false;
  let tarea;
  oyentes.notificationclick({
    notification: { data: { tag: "domisrous-mensaje-7" }, close: () => (cerrada = true) },
    waitUntil: (p) => (tarea = p),
  });
  await tarea;

  assert.ok(cerrada);
  assert.ok(enfocada);
  // El objeto viene de otro contexto de vm (otro prototipo): se compara su contenido.
  assert.deepEqual(JSON.parse(JSON.stringify(mensajes)), [
    { tipo: evaluar("MENSAJE_CLIC"), tag: "domisrous-mensaje-7" },
  ]);
});

test("si la app está cerrada, tocar la notificación abre /menu", async () => {
  const abiertas = [];
  const { oyentes } = cargarServiceWorker({ clientes: [], abrirVentana: (url) => abiertas.push(url) });
  let tarea;
  oyentes.notificationclick({
    notification: { data: { tag: "x" }, close: () => {} },
    waitUntil: (p) => (tarea = p),
  });
  await tarea;
  assert.deepEqual(abiertas, ["/menu"]);
});

// ---------- Notificaciones desde la página ----------

const originales = {
  window: Object.getOwnPropertyDescriptor(globalThis, "window"),
  navigator: Object.getOwnPropertyDescriptor(globalThis, "navigator"),
};

afterEach(() => {
  for (const [nombre, descriptor] of Object.entries(originales)) {
    if (descriptor) Object.defineProperty(globalThis, nombre, descriptor);
    else delete globalThis[nombre];
  }
});

function simularNavegador({ permiso = "granted", registro = null, conServiceWorker = true } = {}) {
  const creadas = [];
  const oyentesMensaje = [];
  class NotificacionFalsa {
    static permission = permiso;
    constructor(titulo, opciones) {
      creadas.push({ titulo, ...opciones });
    }
  }
  const ventana = { Notification: NotificacionFalsa, focus: () => {} };
  const navegador = conServiceWorker
    ? {
        serviceWorker: {
          getRegistration: async () => registro,
          addEventListener: (tipo, funcion) => tipo === "message" && oyentesMensaje.push(funcion),
          startMessages: () => {},
        },
      }
    : {};
  Object.defineProperty(globalThis, "window", { value: ventana, configurable: true, writable: true });
  Object.defineProperty(globalThis, "navigator", { value: navegador, configurable: true, writable: true });
  return { creadas, oyentesMensaje };
}

test("con service worker activo la notificación sale por registration.showNotification", async () => {
  const mostradas = [];
  const registro = { active: {}, showNotification: async (titulo, opciones) => mostradas.push({ titulo, ...opciones }) };
  const { creadas, oyentesMensaje } = simularNavegador({ registro });
  const { mostrarNotificacion, MENSAJE_CLIC } = await import("../src/lib/notificaciones.js");

  let tocada = 0;
  const mostrada = await mostrarNotificacion("Mensaje de Ana", {
    cuerpo: "hola",
    etiqueta: "domisrous-mensaje-1",
    alHacerClic: () => (tocada += 1),
  });

  assert.equal(mostrada, true);
  assert.equal(creadas.length, 0, "no debe usar new Notification");
  assert.equal(mostradas[0].titulo, "Mensaje de Ana");
  assert.equal(mostradas[0].tag, "domisrous-mensaje-1");
  assert.deepEqual(mostradas[0].data, { tag: "domisrous-mensaje-1" });
  assert.equal(mostradas[0].badge, "/icons/badge-96.png");

  // El service worker avisa del clic: se ejecuta la acción una sola vez.
  const sw = readFileSync(new URL("public/sw.js", raiz), "utf8");
  assert.ok(sw.includes(`"${MENSAJE_CLIC}"`), "sw.js y notificaciones.js deben usar el mismo mensaje");
  for (const oyente of oyentesMensaje) oyente({ data: { tipo: MENSAJE_CLIC, tag: "domisrous-mensaje-1" } });
  for (const oyente of oyentesMensaje) oyente({ data: { tipo: MENSAJE_CLIC, tag: "domisrous-mensaje-1" } });
  for (const oyente of oyentesMensaje) oyente({ data: { tipo: "otro", tag: "domisrous-mensaje-1" } });
  assert.equal(tocada, 1);
});

test("sin service worker usa la API clásica de Notification", async () => {
  const { creadas } = simularNavegador({ conServiceWorker: false });
  const { mostrarNotificacion } = await import("../src/lib/notificaciones.js");

  assert.equal(await mostrarNotificacion("Hola", { cuerpo: "texto", etiqueta: "t" }), true);
  assert.equal(creadas.length, 1);
  assert.equal(creadas[0].titulo, "Hola");
});

test("sin permiso no muestra nada", async () => {
  const mostradas = [];
  const registro = { active: {}, showNotification: async () => mostradas.push(1) };
  const { creadas } = simularNavegador({ permiso: "default", registro });
  const { mostrarNotificacion } = await import("../src/lib/notificaciones.js");

  assert.equal(await mostrarNotificacion("Hola", { etiqueta: "t" }), false);
  assert.equal(mostradas.length + creadas.length, 0);
});

// ---------- Cabeceras ----------

test("next.config sirve sw.js sin caché y permite worker y manifest propios en la CSP", async () => {
  const { default: config } = await import("../next.config.ts");
  const reglas = await config.headers();

  const global = reglas.find((r) => r.source === "/:path*");
  const csp = global.headers.find((h) => h.key === "Content-Security-Policy").value;
  assert.match(csp, /worker-src 'self'/);
  assert.match(csp, /manifest-src 'self'/);

  const sw = reglas.find((r) => r.source === "/sw.js");
  assert.ok(sw, "falta la regla de /sw.js");
  assert.match(sw.headers.find((h) => h.key === "Cache-Control").value, /no-cache/);
  // La regla de sw.js va después de la global para que su CSP la reemplace.
  assert.ok(reglas.indexOf(sw) > reglas.indexOf(global));
});
