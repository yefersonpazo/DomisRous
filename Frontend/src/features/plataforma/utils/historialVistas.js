// Historial de secciones de la plataforma: permite volver a la sección anterior con una flecha.
// Una entrada es el id de la vista, con un parámetro opcional tras «:» (p. ej. «pedido:p-123»).

/** Máximo de secciones recordadas; las más antiguas se descartan. */
export const MAX_HISTORIAL_VISTAS = 20;

/**
 * Registra la sección actual como «anterior» antes de pasar a otra.
 * No hace nada si el destino es la misma sección.
 * @param {string[]} historial Secciones previas, de la más antigua a la más reciente.
 * @param {string} actual Sección que se abandona.
 * @param {string} destino Sección a la que se va.
 * @returns {string[]} Nuevo historial (el original no se modifica).
 */
export function apilarVista(historial, actual, destino) {
  if (!actual || actual === destino) return historial;
  return [...historial, actual].slice(-MAX_HISTORIAL_VISTAS);
}

/**
 * Saca la última sección visitada.
 * @param {string[]} historial Secciones previas.
 * @returns {{destino: string|null, historial: string[]}} Sección a la que volver (null si no hay) y el historial restante.
 */
export function desapilarVista(historial) {
  if (historial.length === 0) return { destino: null, historial };
  return { destino: historial[historial.length - 1], historial: historial.slice(0, -1) };
}

/**
 * Separa una entrada del historial en vista y parámetro: «pedido:p-1» → {vista: "pedido", parametro: "p-1"}.
 * @param {string} entrada Entrada del historial.
 * @returns {{vista: string, parametro: string|null}}
 */
export function leerEntrada(entrada) {
  const texto = String(entrada ?? "");
  const corte = texto.indexOf(":");
  if (corte < 0) return { vista: texto, parametro: null };
  return { vista: texto.slice(0, corte), parametro: texto.slice(corte + 1) || null };
}

/** Une vista y parámetro en una entrada del historial. */
export function crearEntrada(vista, parametro = null) {
  return parametro ? `${vista}:${parametro}` : vista;
}
