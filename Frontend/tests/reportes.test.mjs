import assert from "node:assert/strict";
import { afterEach, before, beforeEach, mock, test } from "node:test";

import { registerHooks } from "node:module";

// Las rutas usan importaciones sin extensión (resueltas por Next.js); aquí se
// completan con .ts/.js para poder ejecutarlas con node.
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

let reportesRoute;
let firmarSesion;
let utilidades;

before(async () => {
  ({ firmarSesion } = await import("../src/lib/auth.ts"));
  reportesRoute = await import("../app/api/reportes/route.ts");
  utilidades = await import("../src/features/reportes/utils/reporte.js");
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


async function iniciarSesion(id = "7") {
  cookieSesion = await firmarSesion({ id, correo: "ana@unicesar.edu.co" });
}

function simularBackend(manejador) {
  globalThis.fetch = async (url, opciones = {}) => {
    llamadas.push({ url: String(url), opciones });
    const { status = 200, cuerpo = null } = manejador(String(url), opciones);
    return new Response(cuerpo === null ? null : JSON.stringify(cuerpo), { status });
  };
}

function imagen(nombre = "foto.png", tipo = "image/png", bytes = 10) {
  return new File([new Uint8Array(bytes)], nombre, { type: tipo });
}

function formulario({ idViaje = "10", idReportado = "3", motivo = "acoso", descripcion = "Hechos", evidencias = [] } = {}) {
  const f = new FormData();
  if (idViaje !== null) f.append("idViaje", idViaje);
  if (idReportado !== null) f.append("idReportado", idReportado);
  if (motivo !== null) f.append("motivo", motivo);
  if (descripcion !== null) f.append("descripcion", descripcion);
  for (const e of evidencias) f.append("evidencias", e, e.name);
  return f;
}

function post(cuerpo) {
  return reportesRoute.POST(new Request("http://localhost/api/reportes", { method: "POST", body: cuerpo }));
}

test("reportes: POST exige sesión", async () => {
  simularBackend(() => ({ cuerpo: {} }));
  assert.equal((await post(formulario())).status, 401);
  assert.equal(llamadas.length, 0);
});

test("reportes: POST fija al reportador desde la sesión, ignora el del cliente y no devuelve el contenido", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ status: 201, cuerpo: { idReporte: 99, idViaje: 10, idReportado: 3, estado: "pendiente" } }));
  const entrada = formulario({ evidencias: [imagen()] });
  entrada.append("idReportador", "1");

  const res = await post(entrada);

  assert.equal(res.status, 201);
  const cuerpoRespuesta = await res.json();
  assert.deepEqual(cuerpoRespuesta, { enviado: true, idViaje: 10, idReportado: 3 });
  const enviado = llamadas[0].opciones.body;
  assert.equal(llamadas[0].url, "https://backend.example/api/reportes");
  assert.equal(llamadas[0].opciones.headers["X-Internal-Api-Key"], "api-interna-prueba");
  assert.deepEqual(enviado.getAll("idReportador"), ["7"]);
  assert.equal(enviado.get("motivo"), "acoso");
  assert.equal(enviado.getAll("evidencias").length, 1);
});

test("reportes: POST valida identificadores, motivo y no permite reportarse a sí mismo", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ status: 201, cuerpo: {} }));
  const casos = [
    formulario({ idViaje: "0" }),
    formulario({ idViaje: "abc" }),
    formulario({ idReportado: null }),
    formulario({ idReportado: "7" }),
    formulario({ motivo: "inventado" }),
    formulario({ motivo: null }),
  ];
  for (const caso of casos) assert.equal((await post(caso)).status, 400);
  assert.equal(llamadas.length, 0);
});

test("reportes: motivo «otro» exige descripción y esta no pasa de 500 caracteres", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ status: 201, cuerpo: {} }));
  assert.equal((await post(formulario({ motivo: "otro", descripcion: "  " }))).status, 400);
  assert.equal((await post(formulario({ descripcion: "a".repeat(501) }))).status, 400);
  assert.equal(llamadas.length, 0);
});

test("reportes: POST limita a 3 evidencias, solo imágenes y 1,5 MB cada una", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ status: 201, cuerpo: {} }));
  const cuatro = [imagen("a.png"), imagen("b.png"), imagen("c.png"), imagen("d.png")];
  assert.equal((await post(formulario({ evidencias: cuatro }))).status, 400);
  assert.equal((await post(formulario({ evidencias: [imagen("a.pdf", "application/pdf")] }))).status, 400);
  assert.equal((await post(formulario({ evidencias: [imagen("a.png", "image/png", 1_600_000)] }))).status, 400);
  assert.equal(llamadas.length, 0);
});

test("reportes: los errores del backend llegan al usuario sin detalles internos en los 5xx", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ status: 409, cuerpo: { error: "Ya enviaste un reporte sobre esta persona en este viaje." } }));
  const duplicado = await post(formulario());
  assert.equal(duplicado.status, 409);
  assert.match((await duplicado.json()).error, /Ya enviaste/);

  simularBackend(() => ({ status: 500, cuerpo: { error: "NpgsqlException: password=secreto host=db.interno" } }));
  const fallo = await post(formulario());
  assert.equal(fallo.status, 500);
  assert.doesNotMatch(JSON.stringify(await fallo.json()), /Npgsql|secreto|db\.interno/);
});

test("reportes: GET solo consulta lo del propio usuario de la sesión", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ cuerpo: [] }));

  await reportesRoute.GET(new Request("http://localhost/api/reportes?enviados=1&idReportador=1"));
  await reportesRoute.GET(new Request("http://localhost/api/reportes?reportado=3&idReportador=1"));

  assert.equal(llamadas[0].url, "https://backend.example/api/reportes/enviados?idReportador=7");
  assert.equal(llamadas[1].url, "https://backend.example/api/reportes/viajes-compartidos?idReportador=7&idReportado=3");
  assert.equal((await reportesRoute.GET(new Request("http://localhost/api/reportes?reportado=x"))).status, 400);
});

test("reportes: la ruta no permite leer, editar ni borrar reportes", () => {
  assert.equal(reportesRoute.PUT, undefined);
  assert.equal(reportesRoute.DELETE, undefined);
  assert.equal(reportesRoute.PATCH, undefined);
});

test("validarReporte: motivo obligatorio, «otro» exige texto y el límite es 500", () => {
  const { validarReporte, motivosPara } = utilidades;
  assert.ok(validarReporte({ motivo: "", descripcion: "" }, "conductor").motivo);
  assert.deepEqual(validarReporte({ motivo: "acoso", descripcion: "" }, "conductor"), {});
  assert.ok(validarReporte({ motivo: "otro", descripcion: "   " }, "pasajero").descripcion);
  assert.deepEqual(validarReporte({ motivo: "otro", descripcion: "algo" }, "pasajero"), {});
  assert.ok(validarReporte({ motivo: "acoso", descripcion: "a".repeat(501) }, "pasajero").descripcion);
  // Los motivos propios de un rol no se ofrecen para el otro.
  assert.ok(validarReporte({ motivo: "conduccion-imprudente", descripcion: "" }, "pasajero").motivo);
  assert.ok(!motivosPara("pasajero").some((m) => m.codigo === "conduccion-imprudente"));
  assert.ok(!motivosPara("conductor").some((m) => m.codigo === "no-asistio"));
  assert.equal(utilidades.MOTIVOS.length, 10);
});

test("evidencias: solo JPG, PNG y WEBP; hayCambiosSinEnviar detecta lo escrito", () => {
  const { errorArchivoEvidencia, hayCambiosSinEnviar, dimensionesReducidas, claveReporte } = utilidades;
  for (const tipo of ["image/jpeg", "image/png", "image/webp"]) {
    assert.equal(errorArchivoEvidencia({ type: tipo }), null);
  }
  assert.ok(errorArchivoEvidencia({ type: "image/gif" }));
  assert.ok(errorArchivoEvidencia({ type: "application/pdf" }));

  assert.equal(hayCambiosSinEnviar({ motivo: "", descripcion: "  ", evidencias: [] }), false);
  assert.equal(hayCambiosSinEnviar({ motivo: "acoso", descripcion: "", evidencias: [] }), true);
  assert.equal(hayCambiosSinEnviar({ motivo: "", descripcion: "x", evidencias: [] }), true);
  assert.equal(hayCambiosSinEnviar({ motivo: "", descripcion: "", evidencias: [{}] }), true);

  assert.deepEqual(dimensionesReducidas(4000, 2000, 1600), { ancho: 1600, alto: 800 });
  assert.deepEqual(dimensionesReducidas(800, 600, 1600), { ancho: 800, alto: 600 });
  assert.equal(claveReporte("10", 3), "10:3");
});
