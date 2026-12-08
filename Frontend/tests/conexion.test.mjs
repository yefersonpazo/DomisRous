// Pruebas del mensaje "Se perdió la conexión a internet" ante fallos de red.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import {
  MENSAJE_SIN_CONEXION,
  esErrorDeRed,
  instalarFetchSinConexion,
  mensajeDeError,
} from "../src/lib/conexion.js";

const descriptorNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");

afterEach(() => {
  if (descriptorNavigator) Object.defineProperty(globalThis, "navigator", descriptorNavigator);
});

function fijarEnLinea(valor) {
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { onLine: valor },
  });
}

function ambitoCon(fetch) {
  const ambito = { fetch };
  instalarFetchSinConexion(ambito);
  return ambito;
}

test("un fallo de red de fetch se convierte en el mensaje de conexión perdida", async () => {
  for (const texto of ["Failed to fetch", "Load failed", "NetworkError when attempting to fetch resource."]) {
    const ambito = ambitoCon(async () => {
      throw new TypeError(texto);
    });
    await assert.rejects(ambito.fetch("/api/viajes"), (error) => {
      assert.equal(error.name, "TypeError");
      assert.equal(error.message, MENSAJE_SIN_CONEXION);
      assert.equal(error.sinConexion, true);
      assert.equal(error.cause.message, texto);
      return true;
    });
  }
});

test("las cancelaciones y otros errores pasan sin cambios", async () => {
  const abortado = new DOMException("aborted", "AbortError");
  const ambito = ambitoCon(async () => {
    throw abortado;
  });
  await assert.rejects(ambito.fetch("/api/viajes"), (error) => error === abortado);

  const otro = new Error("otra cosa");
  const ambito2 = ambitoCon(async () => {
    throw otro;
  });
  await assert.rejects(ambito2.fetch("/api/viajes"), (error) => error === otro);
});

test("las respuestas HTTP (incluso 5xx) no se tocan y fetch recibe el ámbito como this", async () => {
  const respuesta = new Response("{}", { status: 503 });
  let recibioElAmbito = false;
  let argumentos;
  const ambito = { fetch: null };
  ambito.fetch = async function (...args) {
    recibioElAmbito = this === ambito;
    argumentos = args;
    return respuesta;
  };
  instalarFetchSinConexion(ambito);
  const opciones = { method: "POST" };
  assert.equal(await ambito.fetch("/api/x", opciones), respuesta);
  assert.equal(recibioElAmbito, true);
  assert.deepEqual(argumentos, ["/api/x", opciones]);
});

test("instalar dos veces no envuelve de nuevo", () => {
  const ambito = ambitoCon(async () => new Response(""));
  const primero = ambito.fetch;
  instalarFetchSinConexion(ambito);
  assert.equal(ambito.fetch, primero);
});

test("mensajeDeError elige entre conexión perdida, el mensaje propio y el respaldo", () => {
  fijarEnLinea(true);
  assert.equal(mensajeDeError(new TypeError("Failed to fetch"), "respaldo"), MENSAJE_SIN_CONEXION);
  assert.equal(mensajeDeError(new Error("Cupo lleno"), "respaldo"), "Cupo lleno");
  assert.equal(
    mensajeDeError(new Error("Unexpected token"), "respaldo", { usarMensajeDelError: false }),
    "respaldo",
  );
  assert.equal(mensajeDeError(null, "respaldo"), "respaldo");

  fijarEnLinea(false);
  assert.equal(mensajeDeError(new Error("Cupo lleno"), "respaldo"), MENSAJE_SIN_CONEXION);
  assert.equal(
    mensajeDeError(new DOMException("aborted", "AbortError"), "respaldo"),
    "aborted",
  );
});

test("esErrorDeRed reconoce el TypeError de fetch y no otros errores", () => {
  assert.equal(esErrorDeRed(new TypeError("Failed to fetch")), true);
  assert.equal(esErrorDeRed(new Error("x")), false);
  assert.equal(esErrorDeRed(undefined), false);
});

test("el envoltorio se instala en el cliente y el aviso está en el layout", () => {
  const instrumentacion = readFileSync(new URL("../instrumentation-client.ts", import.meta.url), "utf8");
  assert.match(instrumentacion, /instalarFetchSinConexion\(window\)/);
  const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /<AvisoSinConexion \/>/);
});

test("los formularios ya no muestran siempre 'No se pudo conectar' ante un fallo de red", () => {
  for (const archivo of [
    "../src/features/login/hooks/useLogin.js",
    "../src/features/register/hooks/useRegisterForm.js",
    "../src/features/register/hooks/useRegistroGoogle.js",
    "../src/features/configuracion/components/TuSeguridad.jsx",
    "../src/features/configuracion/components/TuVehiculo.jsx",
  ]) {
    const codigo = readFileSync(new URL(archivo, import.meta.url), "utf8");
    assert.doesNotMatch(codigo, /\(\s*"No se pudo conectar con el servidor/, archivo);
    assert.match(codigo, /mensajeDeError\(error,/, archivo);
  }
});
