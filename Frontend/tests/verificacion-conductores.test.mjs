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

let adminVehiculos;
let vehiculoRoute;
let firmarSesion;
let verificacion;
let utilidades;
let validaciones;

before(async () => {
  ({ firmarSesion } = await import("../src/lib/auth.ts"));
  adminVehiculos = await import("../app/api/admin/vehiculos/route.ts");
  vehiculoRoute = await import("../app/api/vehiculo/route.ts");
  verificacion = await import("../src/features/ofrecer-viajes/utils/verificacionConductor.ts");
  utilidades = await import("../src/features/administracion/utils/administracion.js");
  validaciones = await import("../src/features/viajes/validations/viajes.ts");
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
  adminVehiculos.PUT(new Request(`http://localhost/api/admin/vehiculos?id=${id}`, { method: "PUT", body: JSON.stringify(cuerpo) }));

test("admin/vehiculos: exige sesión y no expone otros métodos", async () => {
  simularBackend(() => ({ cuerpo: {} }));
  assert.equal((await adminVehiculos.GET(new Request("http://localhost/api/admin/vehiculos"))).status, 401);
  assert.equal((await put(1, { estado: "aprobado" })).status, 401);
  assert.equal(llamadas.length, 0);
  assert.equal(adminVehiculos.POST, undefined);
  assert.equal(adminVehiculos.DELETE, undefined);
});

test("admin/vehiculos: el administrador sale de la sesión, nunca de la petición", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ cuerpo: { vehiculos: [] } }));

  await adminVehiculos.GET(new Request("http://localhost/api/admin/vehiculos?estado=pendiente&pagina=3&idAdmin=1"));
  await adminVehiculos.GET(new Request("http://localhost/api/admin/vehiculos?id=5&idAdmin=1"));

  const lista = new URL(llamadas[0].url);
  assert.equal(lista.pathname, "/api/admin/vehiculos");
  assert.equal(lista.searchParams.get("idAdmin"), "7");
  assert.equal(lista.searchParams.get("estado"), "pendiente");
  assert.equal(lista.searchParams.get("pagina"), "3");
  assert.equal(llamadas[1].url, "https://backend.example/api/admin/vehiculos/5?idAdmin=7");
  assert.equal(llamadas[1].opciones.headers["X-Internal-Api-Key"], "api-interna-prueba");
});

test("admin/vehiculos: valida estado e identificador antes de llamar al backend", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ cuerpo: {} }));
  assert.equal((await adminVehiculos.GET(new Request("http://localhost/api/admin/vehiculos?estado=resuelto"))).status, 400);
  assert.equal((await adminVehiculos.GET(new Request("http://localhost/api/admin/vehiculos?id=1/../2"))).status, 400);
  assert.equal((await put(5, { estado: "inventado" })).status, 400);
  assert.equal((await put(5, { estado: "aprobado", nota: "a".repeat(501) })).status, 400);
  assert.equal((await put("x", { estado: "aprobado" })).status, 400);
  // Rechazar sin motivo no llega al backend: el conductor necesita saber qué corregir.
  assert.equal((await put(5, { estado: "rechazado", nota: "   " })).status, 400);
  assert.equal(llamadas.length, 0);
});

test("admin/vehiculos: PUT envía la decisión con el administrador de la sesión", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ cuerpo: { idVehiculo: 5, estadoVerificacion: "rechazado" } }));

  const res = await put(5, { estado: "rechazado", nota: "  El SOAT está vencido  ", idAdmin: 1 });

  assert.equal(res.status, 200);
  assert.equal(llamadas[0].url, "https://backend.example/api/admin/vehiculos/5/verificacion");
  assert.equal(llamadas[0].opciones.method, "PUT");
  assert.deepEqual(JSON.parse(llamadas[0].opciones.body), { idAdmin: 7, estado: "rechazado", nota: "El SOAT está vencido" });
});

test("admin/vehiculos: un usuario sin rol recibe el 403 del backend", async () => {
  await iniciarSesion("7");
  simularBackend(() => ({ status: 403, cuerpo: { error: "No tienes permiso para esta sección." } }));
  const res = await adminVehiculos.GET(new Request("http://localhost/api/admin/vehiculos"));
  assert.equal(res.status, 403);
  assert.match((await res.json()).error, /permiso/);
});

test("/api/vehiculo: devuelve el vehículo aprobado o, si no hay, el registro más reciente con su estado", async () => {
  await iniciarSesion("7");
  const vehiculos = [
    { idVehiculo: 3, idUsuario: 7, tipo: "moto", modelo: "NKD", capacidad: 1, estadoVerificacion: "rechazado", notaVerificacion: "Foto borrosa" },
    { idVehiculo: 9, idUsuario: 7, tipo: "moto", modelo: "NKD", capacidad: 1, estadoVerificacion: "pendiente" },
    { idVehiculo: 12, idUsuario: 8, tipo: "automovil", modelo: "Mazda", capacidad: 4, estadoVerificacion: "aprobado" },
  ];
  simularBackend(() => ({ cuerpo: vehiculos }));

  let { vehiculo } = await (await vehiculoRoute.GET(new Request("http://localhost/api/vehiculo"))).json();
  assert.equal(vehiculo.id_vehiculo, 9);
  assert.equal(vehiculo.estado_verificacion, "pendiente");

  vehiculos[0].estadoVerificacion = "aprobado";
  ({ vehiculo } = await (await vehiculoRoute.GET(new Request("http://localhost/api/vehiculo"))).json());
  assert.equal(vehiculo.id_vehiculo, 3);
  assert.equal(vehiculo.estado_verificacion, "aprobado");
});

test("verificación: solo un vehículo aprobado habilita a conducir", () => {
  const { puedeConducir, motivoSinVerificar, estadoVerificacion, elegirVehiculo } = verificacion;
  assert.equal(puedeConducir({ estado_verificacion: "aprobado" }), true);
  assert.equal(puedeConducir({ estado_verificacion: "pendiente" }), false);
  assert.equal(puedeConducir({ estado_verificacion: "rechazado" }), false);
  assert.equal(puedeConducir(null), false);
  // Un estado desconocido o ausente no habilita.
  assert.equal(estadoVerificacion({}), "pendiente");
  assert.equal(estadoVerificacion({ estadoVerificacion: "verificado" }), "pendiente");

  assert.match(motivoSinVerificar({ estado_verificacion: "pendiente" }), /revisión/);
  assert.match(motivoSinVerificar({ estado_verificacion: "rechazado" }), /rechazado/);
  assert.equal(motivoSinVerificar({ estado_verificacion: "aprobado" }), null);
  assert.equal(motivoSinVerificar(null), null);

  assert.equal(elegirVehiculo([]), null);
  assert.equal(elegirVehiculo([{ idVehiculo: 1, estadoVerificacion: "rechazado" }, { idVehiculo: 2 }]).idVehiculo, 2);
});

test("buscar: el motivo para no aceptar solicitudes explica la revisión pendiente", () => {
  const { motivoNoAceptarSolicitud, puedeAceptarSolicitud } = validaciones;
  const enRevision = verificacion.motivoSinVerificar({ estado_verificacion: "pendiente" });
  assert.equal(puedeAceptarSolicitud("7", false, false), false);
  assert.equal(motivoNoAceptarSolicitud("7", false, false, enRevision), enRevision);
  assert.match(motivoNoAceptarSolicitud("7", false, false), /Registra un vehículo/);
});

test("administración: decisión de verificación y sección de conductores", () => {
  const { errorDecisionVerificacion, ESTADOS_VERIFICACION, SECCIONES_ADMIN, etiquetaTipoVehiculo } = utilidades;
  assert.deepEqual(ESTADOS_VERIFICACION.map((e) => e.codigo), ["pendiente", "aprobado", "rechazado"]);
  assert.equal(errorDecisionVerificacion("aprobado", ""), null);
  assert.equal(errorDecisionVerificacion("pendiente", null), null);
  assert.match(errorDecisionVerificacion("rechazado", "  "), /motivo/);
  assert.equal(errorDecisionVerificacion("rechazado", "Licencia vencida"), null);
  assert.match(errorDecisionVerificacion("", ""), /decisión/);
  assert.match(errorDecisionVerificacion("aprobado", "a".repeat(501)), /500/);
  assert.ok(SECCIONES_ADMIN.some((s) => s.id === "conductores"));
  assert.equal(etiquetaTipoVehiculo("bicicleta_electrica"), "Bicicleta eléctrica");
});
