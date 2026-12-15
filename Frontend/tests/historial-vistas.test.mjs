// Pruebas del historial de secciones de la plataforma (flecha «volver»).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MAX_HISTORIAL_VISTAS,
  apilarVista,
  crearEntrada,
  desapilarVista,
  leerEntrada,
} from "../src/features/plataforma/utils/historialVistas.js";

test("de Mis pedidos al detalle, volver regresa a Mis pedidos", () => {
  const historial = apilarVista([], "pedidos", crearEntrada("pedido", "p-1"));
  assert.deepEqual(historial, ["pedidos"]);
  const { destino, historial: resto } = desapilarVista(historial);
  assert.equal(destino, "pedidos");
  assert.deepEqual(resto, []);
});

test("volver recorre las secciones en orden inverso", () => {
  let h = [];
  h = apilarVista(h, "inicio", "pedir");
  h = apilarVista(h, "pedir", "pedido:p-7");
  h = apilarVista(h, "pedido:p-7", "mensajes");
  const a = desapilarVista(h);
  assert.equal(a.destino, "pedido:p-7");
  const b = desapilarVista(a.historial);
  assert.equal(b.destino, "pedir");
  const c = desapilarVista(b.historial);
  assert.equal(c.destino, "inicio");
  assert.equal(desapilarVista(c.historial).destino, null);
});

test("ir a la misma sección no agrega nada", () => {
  const h = ["inicio"];
  assert.equal(apilarVista(h, "pedidos", "pedidos"), h);
});

test("apilar no modifica el historial original", () => {
  const h = ["inicio"];
  apilarVista(h, "pedidos", "cuenta");
  assert.deepEqual(h, ["inicio"]);
});

test("sin historial no hay a dónde volver", () => {
  assert.deepEqual(desapilarVista([]), { destino: null, historial: [] });
});

test("el historial tiene un tope y conserva lo más reciente", () => {
  let h = [];
  for (let i = 0; i < MAX_HISTORIAL_VISTAS + 5; i++) h = apilarVista(h, `v${i}`, "otra");
  assert.equal(h.length, MAX_HISTORIAL_VISTAS);
  assert.equal(h[h.length - 1], `v${MAX_HISTORIAL_VISTAS + 4}`);
});

test("una entrada guarda la vista y su parámetro, y se lee igual", () => {
  assert.equal(crearEntrada("inicio"), "inicio");
  assert.equal(crearEntrada("pedido", "p-3"), "pedido:p-3");
  assert.deepEqual(leerEntrada("pedido:p-3"), { vista: "pedido", parametro: "p-3" });
  assert.deepEqual(leerEntrada("inicio"), { vista: "inicio", parametro: null });
  // El parámetro puede traer «:» (p. ej. un nombre en Mensajes): solo se corta en el primero.
  assert.deepEqual(leerEntrada("mensajes:7|Ana: la vecina"), { vista: "mensajes", parametro: "7|Ana: la vecina" });
  assert.deepEqual(leerEntrada("pedido:"), { vista: "pedido", parametro: null });
});
