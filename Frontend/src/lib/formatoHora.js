// Presentación de horas en formato de 12 horas («6:05 p. m.») en toda la app.
// Los valores que viajan a la API siguen en 24 horas (HH:mm); esto solo cambia lo que se ve.

const PATRON_HORA = /^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/;

/**
 * Hora y minutos en 12 horas.
 * @param {number} horas 0–23.
 * @param {number} minutos 0–59.
 * @returns {string} p. ej. «6:05 p. m.» o «12:00 a. m.».
 */
export function textoHora12(horas, minutos) {
  const sufijo = horas < 12 ? "a. m." : "p. m.";
  const hora12 = horas % 12 === 0 ? 12 : horas % 12;
  return `${hora12}:${String(minutos).padStart(2, "0")} ${sufijo}`;
}

/**
 * Convierte una hora «HH:mm» o «HH:mm:ss» (24 horas) a 12 horas.
 * @param {string|null|undefined} valor Hora en 24 horas.
 * @returns {string} «18:05» → «6:05 p. m.»; vacío si no hay valor; el texto original si no es una hora.
 */
export function horaDoce(valor) {
  const texto = String(valor ?? "").trim();
  if (!texto) return "";
  const partes = PATRON_HORA.exec(texto);
  if (!partes) return texto;
  const horas = Number(partes[1]);
  const minutos = Number(partes[2]);
  if (horas > 23 || minutos > 59) return texto;
  return textoHora12(horas, minutos);
}

/**
 * Hora local de una fecha en 12 horas.
 * @param {Date|number|string} fecha Fecha o marca de tiempo.
 * @returns {string} p. ej. «3:30 p. m.», o vacío si la fecha no es válida.
 */
export function horaDoceDeFecha(fecha) {
  const valor = fecha instanceof Date ? fecha : new Date(fecha);
  if (Number.isNaN(valor.getTime())) return "";
  return textoHora12(valor.getHours(), valor.getMinutes());
}

/**
 * Convierte la hora del selector (1–12, minutos y a. m./p. m.) a «HH:mm» para la API.
 * @param {number|string} hora12 1–12.
 * @param {number|string} minutos 0–59.
 * @param {"am"|"pm"} periodo Mañana o tarde.
 * @returns {string} «HH:mm», o vacío si falta algo.
 */
export function hora24DesdeDoce(hora12, minutos, periodo) {
  const h = Number(hora12);
  const m = Number(minutos);
  if (!Number.isInteger(h) || h < 1 || h > 12 || !Number.isInteger(m) || m < 0 || m > 59) return "";
  if (periodo !== "am" && periodo !== "pm") return "";
  const horas = (h % 12) + (periodo === "pm" ? 12 : 0);
  return `${String(horas).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Descompone «HH:mm» en las partes del selector de 12 horas.
 * @param {string} valor Hora en 24 horas.
 * @returns {{hora: string, minutos: string, periodo: "am"|"pm"}|null} null si no es una hora válida.
 */
export function partesDoce(valor) {
  const partes = PATRON_HORA.exec(String(valor ?? "").trim());
  if (!partes) return null;
  const horas = Number(partes[1]);
  const minutos = Number(partes[2]);
  if (horas > 23 || minutos > 59) return null;
  return {
    hora: String(horas % 12 === 0 ? 12 : horas % 12),
    minutos: String(minutos).padStart(2, "0"),
    periodo: horas < 12 ? "am" : "pm",
  };
}

/**
 * Fecha y hora locales: «22 nov 2026, 6:05 p. m.».
 * @param {Date|number|string} fecha Fecha o marca de tiempo.
 * @returns {string} Texto, o vacío si la fecha no es válida.
 */
export function fechaConHoraDoce(fecha) {
  const valor = fecha instanceof Date ? fecha : new Date(fecha);
  if (Number.isNaN(valor.getTime())) return "";
  return `${valor.toLocaleDateString("es-CO", { dateStyle: "medium" })}, ${horaDoceDeFecha(valor)}`;
}
