// Pruebas del atajo «upc» → Universidad Popular Del Cesar en los buscadores de lugares.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  UNIVERSIDAD_POPULAR_CESAR,
  expandirAtajo,
  lugarDeAtajo,
  priorizarAtajo,
} from "../src/lib/atajosLugares.js";
import {
  LUGARES_ADICIONALES,
  UNIVERSIDAD_POPULAR_CESAR as UNIVERSIDAD_OFRECER,
} from "../src/features/ofrecer-viajes/constants/ofrecerViajes.js";
import {
  construirCatalogoDestinos,
  filtrarSugerencias,
} from "../src/features/menu-principal/utils/destinosInicio.js";

const UPC = UNIVERSIDAD_POPULAR_CESAR;

test("el nombre de la universidad es el mismo en los atajos y en Ofrecer viaje", () => {
  assert.equal(UNIVERSIDAD_OFRECER, UPC);
  assert.ok(LUGARES_ADICIONALES.includes(UPC));
});

test("«upc» lleva a la universidad sin importar mayúsculas, puntos ni espacios", () => {
  for (const escrito of ["upc", "UPC", "Upc", " upc ", "U.P.C.", "u p c", "úpc"]) {
    assert.equal(lugarDeAtajo(escrito), UPC, escrito);
  }
});

test("el comienzo de la sigla ya sugiere la universidad, pero una sola letra no", () => {
  assert.equal(lugarDeAtajo("up"), UPC);
  assert.equal(lugarDeAtajo("u"), null);
  assert.equal(lugarDeAtajo(""), null);
  assert.equal(lugarDeAtajo(undefined), null);
});

test("lo que no es la sigla no es un atajo", () => {
  for (const escrito of ["upcx", "upca", "centro", "unicesar", "pc"]) {
    assert.equal(lugarDeAtajo(escrito), null, escrito);
  }
});

test("priorizarAtajo pone la universidad primero y no la repite", () => {
  const opciones = ["Alamos", "Centro", UPC];
  assert.deepEqual(priorizarAtajo(opciones, "upc", []), [UPC]);
  assert.deepEqual(priorizarAtajo(opciones, "up", ["Centro", UPC]), [UPC, "Centro"]);
  // Conserva la grafía de la opción disponible.
  assert.deepEqual(priorizarAtajo(["universidad popular del cesar"], "upc", []), [
    "universidad popular del cesar",
  ]);
});

test("priorizarAtajo no añade la universidad a un buscador que no la ofrece", () => {
  assert.deepEqual(priorizarAtajo(["Alamos", "Centro"], "upc", []), []);
});

test("sin atajo, priorizarAtajo deja las coincidencias como estaban", () => {
  assert.deepEqual(priorizarAtajo(["Alamos", UPC], "ala", ["Alamos"]), ["Alamos"]);
});

test("el buscador de Inicio sugiere la universidad al escribir «upc»", () => {
  const catalogo = construirCatalogoDestinos(["Alamos", "Centro"], []);
  assert.deepEqual(filtrarSugerencias(catalogo, "upc"), [UPC]);
  assert.equal(filtrarSugerencias(catalogo, "UP")[0], UPC);
  // Las búsquedas normales no cambian.
  assert.deepEqual(filtrarSugerencias(catalogo, "cen"), ["Centro"]);
});

test("al buscar, la sigla completa se cambia por el nombre y el resto queda igual", () => {
  assert.equal(expandirAtajo("upc"), UPC);
  assert.equal(expandirAtajo("U.P.C"), UPC);
  // Un comienzo de sigla no se expande al buscar: podría ser otra cosa.
  assert.equal(expandirAtajo("up"), "up");
  assert.equal(expandirAtajo("Centro"), "Centro");
  assert.equal(expandirAtajo(""), "");
});
