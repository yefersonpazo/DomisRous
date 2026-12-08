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

let adminRoute;
let yoRoute;
let firmarSesion;
let utilidades;

before(async () => {
  ({ firmarSesion } = await import("../src/lib/auth.ts"));
  adminRoute = await import("../app/api/admin/reportes/route.ts");
  yoRoute = await import("../app/api/admin/yo/route.ts");
  utilidades = await import("../src/features/administracion/utils/administracion.js");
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

const put = (id, cuerpo) =>
  adminRoute.PUT(new Request(`http://localhost/api/admin/reportes?id=${id}`, { method: "PUT", body: JSON.stringify(cuerpo) }));

test("admin: todas las rutas exigen sesión", async () => {
  simularBackend(() => ({ cuerpo: {} }));
  assert.equal((await adminRoute.GET(new Request("http://localhost/api/admin/reportes"))).status, 401);
  assert.equal((await put(1, { estado: "resuelto" })).status, 401);
  assert.equal((await yoRoute.GET()).status, 401);
  assert.equal(llamadas.length, 0);
});

test("admin/yo: informa del rol y ante cualquier fallo responde false", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ cuerpo: { esAdministrador: true } }));
  assert.deepEqual(await (await yoRoute.GET()).json(), { esAdministrador: true });
  assert.equal(llamadas[0].url, "https://backend.example/api/admin/yo/7");

  simularBackend(() => ({ status: 500, cuerpo: { error: "detalle interno" } }));
  assert.deepEqual(await (await yoRoute.GET()).json(), { esAdministrador: false });
  simularBackend(() => ({ cuerpo: { esAdministrador: "true" } }));
  assert.deepEqual(await (await yoRoute.GET()).json(), { esAdministrador: false });
});

test("admin/reportes: el administrador sale de la sesión, nunca de la petición", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ cuerpo: { reportes: [] } }));

  await adminRoute.GET(new Request("http://localhost/api/admin/reportes?estado=pendiente&pagina=2&idAdmin=1"));
  await adminRoute.GET(new Request("http://localhost/api/admin/reportes?id=5&idAdmin=1"));

  const lista = new URL(llamadas[0].url);
  assert.equal(lista.pathname, "/api/admin/reportes");
  assert.equal(lista.searchParams.get("idAdmin"), "7");
  assert.equal(lista.searchParams.get("estado"), "pendiente");
  assert.equal(lista.searchParams.get("pagina"), "2");
  assert.equal(llamadas[1].url, "https://backend.example/api/admin/reportes/5?idAdmin=7");
  assert.equal(llamadas[1].opciones.headers["X-Internal-Api-Key"], "api-interna-prueba");
});

test("admin/reportes: valida filtros e identificadores antes de llamar al backend", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ cuerpo: {} }));
  assert.equal((await adminRoute.GET(new Request("http://localhost/api/admin/reportes?estado=inventado"))).status, 400);
  assert.equal((await adminRoute.GET(new Request("http://localhost/api/admin/reportes?id=abc"))).status, 400);
  assert.equal((await adminRoute.GET(new Request("http://localhost/api/admin/reportes?id=1/../2"))).status, 400);
  assert.equal(llamadas.length, 0);
});

test("admin/reportes: un usuario sin rol recibe el 403 del backend", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ status: 403, cuerpo: { error: "No tienes permiso para esta sección." } }));
  const res = await adminRoute.GET(new Request("http://localhost/api/admin/reportes"));
  assert.equal(res.status, 403);
  assert.match((await res.json()).error, /permiso/);
});

test("admin/reportes: PUT envía estado y nota con el administrador de la sesión", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ cuerpo: { idReporte: 5, estado: "resuelto" } }));

  const res = await put(5, { estado: "resuelto", nota: "  Se contactó a ambos  ", idAdmin: 1 });

  assert.equal(res.status, 200);
  assert.equal(llamadas[0].url, "https://backend.example/api/admin/reportes/5/estado");
  assert.equal(llamadas[0].opciones.method, "PUT");
  assert.deepEqual(JSON.parse(llamadas[0].opciones.body), { idAdmin: 7, estado: "resuelto", nota: "Se contactó a ambos" });
});

test("admin/reportes: PUT rechaza estados inválidos, notas largas e ids inválidos", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ cuerpo: {} }));
  assert.equal((await put(5, { estado: "inventado" })).status, 400);
  assert.equal((await put(5, {})).status, 400);
  assert.equal((await put(5, { estado: "resuelto", nota: "a".repeat(501) })).status, 400);
  assert.equal((await put("x", { estado: "resuelto" })).status, 400);
  assert.equal(llamadas.length, 0);
  assert.equal(adminRoute.DELETE, undefined);
  assert.equal(adminRoute.POST, undefined);
});

test("administración: estados, paginación y URLs de evidencia", () => {
  const { ESTADOS_REPORTE, estadoReporte, totalPaginas, urlEvidenciaSegura } = utilidades;
  assert.deepEqual(
    ESTADOS_REPORTE.map((e) => e.codigo),
    ["pendiente", "en_revision", "resuelto", "rechazado", "archivado"],
  );
  assert.equal(estadoReporte("en_revision").singular, "En revisión");
  assert.equal(estadoReporte("raro").codigo, "raro");
  assert.equal(totalPaginas(0, 20), 1);
  assert.equal(totalPaginas(20, 20), 1);
  assert.equal(totalPaginas(21, 20), 2);
  assert.equal(urlEvidenciaSegura("https://x.supabase.co/firmada?token=1"), "https://x.supabase.co/firmada?token=1");
  for (const mala of ["javascript:alert(1)", "http://x.co/a.jpg", "data:image/png;base64,AAAA", null, "no es url"]) {
    assert.equal(urlEvidenciaSegura(mala), null);
  }
});
