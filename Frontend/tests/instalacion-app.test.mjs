// Pruebas del botón "Instalar app" (PWA): cuándo se ofrece y qué hace.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { crearInstalacionApp, enModoApp, esDispositivoIos } from "../src/lib/instalacionApp.js";

const UA_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const UA_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

/** Ventana falsa con eventos y matchMedia controlables. */
function ventanaFalsa({ userAgent = UA_ANDROID, platform = "Linux", maxTouchPoints = 5, standalone = false } = {}) {
  const ventana = new EventTarget();
  const consulta = new EventTarget();
  consulta.matches = standalone;
  ventana.matchMedia = () => consulta;
  ventana.navigator = { userAgent, platform, maxTouchPoints };
  ventana.consulta = consulta;
  return ventana;
}

function eventoInstalacion(outcome = "accepted") {
  const evento = new Event("beforeinstallprompt");
  evento.promptLlamado = 0;
  evento.prompt = async () => {
    evento.promptLlamado += 1;
  };
  evento.userChoice = Promise.resolve({ outcome });
  return evento;
}

test("detecta iPhone e iPad (que se presenta como Mac táctil), no Android ni Mac de escritorio", () => {
  assert.equal(esDispositivoIos({ userAgent: UA_IPHONE }), true);
  assert.equal(esDispositivoIos({ userAgent: "Mozilla/5.0 (Macintosh)", platform: "MacIntel", maxTouchPoints: 5 }), true);
  assert.equal(esDispositivoIos({ userAgent: "Mozilla/5.0 (Macintosh)", platform: "MacIntel", maxTouchPoints: 0 }), false);
  assert.equal(esDispositivoIos({ userAgent: UA_ANDROID }), false);
  assert.equal(esDispositivoIos(undefined), false);
});

test("sin aviso del navegador no se ofrece instalar en Android", () => {
  const app = crearInstalacionApp();
  app.capturar(ventanaFalsa());
  assert.equal(app.estado(), "no-disponible");
});

test("beforeinstallprompt habilita el botón y la instalación usa el evento una sola vez", async () => {
  const app = crearInstalacionApp();
  const ventana = ventanaFalsa();
  app.capturar(ventana);
  let avisos = 0;
  app.suscribir(() => avisos++);

  const evento = eventoInstalacion("accepted");
  ventana.dispatchEvent(evento);
  assert.equal(evento.defaultPrevented, false, "no se suprime el aviso propio del navegador");
  assert.equal(app.estado(), "nativa");
  assert.equal(avisos, 1);

  assert.equal(await app.abrirInstalacionNativa(), "accepted");
  assert.equal(evento.promptLlamado, 1);
  assert.equal(app.estado(), "no-disponible");
  assert.equal(await app.abrirInstalacionNativa(), "no-disponible");
});

test("si el usuario descarta, devuelve dismissed", async () => {
  const app = crearInstalacionApp();
  const ventana = ventanaFalsa();
  app.capturar(ventana);
  ventana.dispatchEvent(eventoInstalacion("dismissed"));
  assert.equal(await app.abrirInstalacionNativa(), "dismissed");
});

test("appinstalled o abrir ya instalada oculta el botón", () => {
  const app = crearInstalacionApp();
  const ventana = ventanaFalsa();
  app.capturar(ventana);
  ventana.dispatchEvent(eventoInstalacion());
  ventana.dispatchEvent(new Event("appinstalled"));
  assert.equal(app.estado(), "instalada");

  const instalada = crearInstalacionApp();
  instalada.capturar(ventanaFalsa({ standalone: true }));
  assert.equal(instalada.estado(), "instalada");

  const iosInstalada = crearInstalacionApp();
  const ventanaIos = ventanaFalsa({ userAgent: UA_IPHONE });
  ventanaIos.navigator.standalone = true;
  assert.equal(enModoApp(ventanaIos), true);
  iosInstalada.capturar(ventanaIos);
  assert.equal(iosInstalada.estado(), "instalada");
});

test("en iPhone sin instalar se ofrecen los pasos de Safari", () => {
  const app = crearInstalacionApp();
  app.capturar(ventanaFalsa({ userAgent: UA_IPHONE }));
  assert.equal(app.estado(), "ios");
});

test("el cambio a modo app (display-mode) se refleja", () => {
  const app = crearInstalacionApp();
  const ventana = ventanaFalsa({ userAgent: UA_IPHONE });
  app.capturar(ventana);
  const cambio = new Event("change");
  cambio.matches = true;
  ventana.consulta.dispatchEvent(cambio);
  assert.equal(app.estado(), "instalada");
});

test("se captura desde el arranque y el botón está en el menú y en el login", () => {
  const instrumentacion = readFileSync(new URL("../instrumentation-client.ts", import.meta.url), "utf8");
  assert.match(instrumentacion, /instalacionApp\.capturar\(window\)/);
  for (const archivo of [
    "../src/features/menu-principal/components/SidebarMenu.jsx",
    "../src/features/login/components/Login.jsx",
  ]) {
    const codigo = readFileSync(new URL(archivo, import.meta.url), "utf8");
    assert.match(codigo, /useInstalacionApp\(\)/, archivo);
    assert.match(codigo, /puedeInstalar &&/, archivo);
  }
});
