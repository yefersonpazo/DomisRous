// Ventana emergente cuando el conductor o el pasajero cancela el viaje: texto de la ventana
// (desde los avisos guardados) y proxy /api/notificaciones.
import assert from "node:assert/strict";
import { afterEach, before, beforeEach, mock, test } from "node:test";
import { registerHooks } from "node:module";

// Las rutas usan importaciones sin extensión (resueltas por Next.js); aquí se completan.
registerHooks({
  resolve(especificador, contexto, siguiente) {
    try {
      return siguiente(especificador, contexto);
    } catch (error) {
      if (error?.code !== "ERR_MODULE_NOT_FOUND" || !/^(\.|next\/)/.test(especificador)) throw error;
      for (const ext of [".ts", ".js", "/index.ts"]) {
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

process.env.SESSION_SECRET = "secreto-de-prueba-no-real-con-longitud-suficiente";

let cookieSesion = null;
mock.module("next/headers.js", {
  namedExports: {
    cookies: async () => ({
      get: (nombre) => (nombre === "sesion" && cookieSesion ? { value: cookieSesion } : undefined),
    }),
  },
});

let ruta;
let firmarSesion;
let utilidades;

before(async () => {
  ({ firmarSesion } = await import("../src/lib/auth.ts"));
  ruta = await import("../app/api/notificaciones/route.ts");
  utilidades = await import("../src/features/menu-principal/utils/avisosCancelacion.js");
});

const originalFetch = globalThis.fetch;
const originalApiUrl = process.env.VITE_API_URL;
const originalInternalApiKey = process.env.INTERNAL_API_KEY;
let llamadas;

beforeEach(() => {
  process.env.VITE_API_URL = "https://backend.example";
  process.env.INTERNAL_API_KEY = "api-interna-prueba";
  cookieSesion = null;
  llamadas = [];
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalApiUrl === undefined) delete process.env.VITE_API_URL;
  else process.env.VITE_API_URL = originalApiUrl;
  if (originalInternalApiKey === undefined) delete process.env.INTERNAL_API_KEY;
  else process.env.INTERNAL_API_KEY = originalInternalApiKey;
});

function simularBackend(cuerpo = [], status = 200) {
  globalThis.fetch = async (url, opciones = {}) => {
    llamadas.push({ url: String(url), opciones });
    return new Response(JSON.stringify(cuerpo), { status });
  };
}

const avisoConductor = { idNotificacion: 4, tipo: "reserva-cancelada", nombreActor: "Ana Pérez", origen: "Centro", destino: "UPC" };
const avisoPasajero = { idNotificacion: 7, tipo: "viaje-cancelado", nombreActor: "Luis Gómez", origen: "Centro", destino: "UPC" };

// ---- Texto de la ventana ----

test("al conductor se le informa quién canceló su reserva y en qué viaje", () => {
  const ventana = utilidades.ventanaCancelacion([avisoConductor]);
  assert.equal(ventana.titulo, "Cancelaron tu viaje");
  assert.equal(ventana.texto, "Ana Pérez canceló su reserva en tu viaje de Centro a UPC.");
  assert.equal(ventana.destino, null);
  assert.equal(ventana.hastaId, 4);
});

test("al pasajero se le informa que el conductor canceló y se le ofrece buscar otro viaje", () => {
  const ventana = utilidades.ventanaCancelacion([avisoPasajero]);
  assert.equal(ventana.titulo, "Cancelaron tu viaje");
  assert.match(ventana.texto, /^El conductor Luis Gómez canceló tu viaje de Centro a UPC y tu reserva quedó cancelada\./);
  assert.equal(ventana.destino, "buscar");
  assert.equal(ventana.etiquetaVer, "Buscar otro viaje");
});

test("sin nombre ni ruta se usa un texto genérico", () => {
  const ventana = utilidades.ventanaCancelacion([{ idNotificacion: 1, tipo: "reserva-cancelada" }]);
  assert.equal(ventana.texto, "Un pasajero canceló su reserva en tu viaje.");
});

test("varios avisos se juntan en una sola ventana y se marca hasta el mayor id", () => {
  const ventana = utilidades.ventanaCancelacion([avisoConductor, avisoPasajero]);
  assert.equal(ventana.titulo, "Hubo 2 cancelaciones en tus viajes");
  assert.equal(ventana.hastaId, 7);
  assert.equal(ventana.destino, "buscar");
});

test("no se repiten avisos ya mostrados ni se muestran tipos desconocidos", () => {
  assert.equal(utilidades.ventanaCancelacion([avisoConductor, avisoPasajero], 7), null);
  assert.equal(utilidades.ventanaCancelacion([avisoConductor, avisoPasajero], 4).hastaId, 7);
  assert.equal(utilidades.ventanaCancelacion([{ idNotificacion: 9, tipo: "otro" }]), null);
  assert.equal(utilidades.ventanaCancelacion([]), null);
  assert.equal(utilidades.ventanaCancelacion(null), null);
});

test("«En curso» deja las cancelaciones al menú para no mostrar dos ventanas", () => {
  for (const motivo of ["reserva-cancelada", "viaje-cancelado", "viaje-eliminado"]) {
    assert.equal(utilidades.cancelacionAvisadaPorMenu({ motivo }), true);
  }
  assert.equal(utilidades.cancelacionAvisadaPorMenu({ motivo: "viaje-modificado" }), false);
  assert.equal(utilidades.cancelacionAvisadaPorMenu(null), false);
});

// ---- Proxy /api/notificaciones ----

test("notificaciones: exige sesión", async () => {
  simularBackend();
  assert.equal((await ruta.GET()).status, 401);
  const post = await ruta.POST(new Request("http://localhost/api/notificaciones", { method: "POST", body: "{}" }));
  assert.equal(post.status, 401);
  assert.equal(llamadas.length, 0);
});

test("notificaciones: GET consulta las del usuario de la sesión con la clave interna", async () => {
  cookieSesion = await firmarSesion({ id: "7", correo: "ana@unicesar.edu.co" });
  simularBackend([avisoPasajero]);
  const res = await ruta.GET();
  assert.equal(res.status, 200);
  assert.equal(llamadas[0].url, "https://backend.example/api/notificaciones/7");
  assert.equal(llamadas[0].opciones.headers["X-Internal-Api-Key"], "api-interna-prueba");
  assert.deepEqual(await res.json(), [avisoPasajero]);
});

test("notificaciones: POST marca leídas las propias y rechaza ids no válidos", async () => {
  cookieSesion = await firmarSesion({ id: "7", correo: "ana@unicesar.edu.co" });
  simularBackend({ marcadas: 1 });
  const peticion = (cuerpo) =>
    new Request("http://localhost/api/notificaciones", { method: "POST", body: JSON.stringify(cuerpo) });

  const res = await ruta.POST(peticion({ hastaId: 7, idUsuario: 99 }));
  assert.equal(res.status, 200);
  assert.equal(llamadas[0].url, "https://backend.example/api/notificaciones/7/leidas");
  // El usuario sale de la sesión: un idUsuario en el cuerpo se ignora.
  assert.deepEqual(JSON.parse(llamadas[0].opciones.body), { hastaId: 7 });

  for (const hastaId of [0, -1, "abc", null]) {
    assert.equal((await ruta.POST(peticion({ hastaId }))).status, 400);
  }
  assert.equal(llamadas.length, 1);
});
