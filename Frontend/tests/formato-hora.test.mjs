import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fechaConHoraDoce,
  hora24DesdeDoce,
  horaDoce,
  horaDoceDeFecha,
  partesDoce,
} from "../src/lib/formatoHora.js";
import { fechaHoraSalida } from "../src/features/menu-principal/utils/destinosInicio.js";

test("convierte horas de 24 a 12 horas", () => {
  assert.equal(horaDoce("18:00"), "6:00 p. m.");
  assert.equal(horaDoce("18:05:00"), "6:05 p. m.");
  assert.equal(horaDoce("07:30"), "7:30 a. m.");
  assert.equal(horaDoce("00:15"), "12:15 a. m.");
  assert.equal(horaDoce("12:00"), "12:00 p. m.");
  assert.equal(horaDoce("23:59"), "11:59 p. m.");
});

test("sin hora devuelve vacío y un texto que no es hora se deja igual", () => {
  assert.equal(horaDoce(""), "");
  assert.equal(horaDoce(null), "");
  assert.equal(horaDoce("pronto"), "pronto");
  assert.equal(horaDoce("25:00"), "25:00");
});

test("la hora de una fecha se muestra en 12 horas", () => {
  assert.equal(horaDoceDeFecha(new Date(2030, 0, 2, 18, 5)), "6:05 p. m.");
  assert.equal(horaDoceDeFecha(new Date(2030, 0, 2, 0, 0)), "12:00 a. m.");
  assert.equal(horaDoceDeFecha("no es fecha"), "");
  assert.match(fechaConHoraDoce(new Date(2030, 0, 2, 18, 5)), /2030, 6:05 p\. m\.$/);
});

test("el selector de 12 horas entrega HH:mm para la API", () => {
  assert.equal(hora24DesdeDoce("6", "05", "pm"), "18:05");
  assert.equal(hora24DesdeDoce("12", "00", "am"), "00:00");
  assert.equal(hora24DesdeDoce("12", "30", "pm"), "12:30");
  assert.equal(hora24DesdeDoce("6", "05", ""), "");
  assert.equal(hora24DesdeDoce("", "05", "am"), "");
  assert.deepEqual(partesDoce("18:05"), { hora: "6", minutos: "05", periodo: "pm" });
  assert.deepEqual(partesDoce("00:00"), { hora: "12", minutos: "00", periodo: "am" });
  assert.equal(partesDoce(""), null);
});

test("la fecha y hora de salida de Inicio usa 12 horas", () => {
  assert.match(
    fechaHoraSalida({ fecha_salida: "2030-01-02", hora_salida: "18:00" }),
    /, 6:00 p\. m\.$/,
  );
});
