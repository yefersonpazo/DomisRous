// Pruebas del texto de los términos y condiciones.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FECHA_TERMINOS,
  SECCIONES_TERMINOS,
  VERSION_TERMINOS,
} from "../src/features/legal/constants/terminos.js";

const textoCompleto = SECCIONES_TERMINOS.flatMap((s) => [
  s.titulo,
  ...(s.parrafos ?? []),
  ...(s.items ?? []),
]).join("\n");

test("el documento tiene versión, fecha y secciones con id único", () => {
  assert.ok(VERSION_TERMINOS);
  assert.ok(FECHA_TERMINOS);
  const ids = SECCIONES_TERMINOS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const s of SECCIONES_TERMINOS) {
    assert.ok(s.titulo, `la sección ${s.id} necesita título`);
    assert.ok((s.parrafos?.length ?? 0) + (s.items?.length ?? 0) > 0, `la sección ${s.id} está vacía`);
  }
});

test("cubre documentos del domiciliario, datos personales y alcance de la responsabilidad", () => {
  for (const id of ["conductores", "contenido", "documentos", "datos", "propiedad", "suspension", "responsabilidad"]) {
    assert.ok(SECCIONES_TERMINOS.some((s) => s.id === id), `falta la sección ${id}`);
  }
  for (const termino of ["SOAT", "técnico-mecánica", "licencia", "Ley 1581 de 2012", "Ley 769 de 2002"]) {
    assert.ok(textoCompleto.includes(termino), `debe mencionar ${termino}`);
  }
});

test("aclara que DomisRous no es una mensajería, no emplea domiciliarios ni procesa pagos", () => {
  assert.match(textoCompleto, /No es una empresa de mensajería/);
  assert.match(textoCompleto, /no emplea a los domiciliarios/);
  assert.match(textoCompleto, /no procesa pagos/i);
});

test("lista los objetos que no se pueden enviar", () => {
  const prohibidos = SECCIONES_TERMINOS.find((s) => s.id === "prohibidos");
  assert.ok(prohibidos?.items?.length >= 3);
});

import { SECCIONES_PRIVACIDAD } from "../src/features/legal/constants/privacidad.js";

test("la política de privacidad cubre datos, finalidades, derechos y la SIC", () => {
  const ids = SECCIONES_PRIVACIDAD.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ["datos-recogidos", "finalidades", "compartir", "derechos"]) {
    assert.ok(ids.includes(id), `falta la sección ${id}`);
  }
  const texto = SECCIONES_PRIVACIDAD.flatMap((s) => [...(s.parrafos ?? []), ...(s.items ?? [])]).join("\n");
  assert.match(texto, /Ley 1581 de 2012/);
  assert.match(texto, /Superintendencia de Industria y Comercio/);
  assert.match(texto, /No vendemos tus datos/);
});
