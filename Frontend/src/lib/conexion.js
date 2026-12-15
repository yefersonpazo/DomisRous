// Traduce los fallos de red del navegador ("Failed to fetch", "Load failed",
// "NetworkError…") a un mensaje claro para el usuario.

export const MENSAJE_SIN_CONEXION =
  "Se perdió la conexión a internet. Revisa tu conexión e inténtalo de nuevo.";

const MARCA_ENVUELTO = Symbol.for("domisrous.fetchSinConexion");

/**
 * Indica si un error es un fallo de red de fetch (no una cancelación ni una
 * respuesta del servidor). fetch rechaza con TypeError cuando no hay red, y
 * con AbortError cuando se cancela a propósito.
 * @param {unknown} error Error capturado.
 * @returns {boolean}
 */
export function esErrorDeRed(error) {
  if (!error || typeof error !== "object") return false;
  if (error.sinConexion === true) return true;
  return error.name === "TypeError";
}

/**
 * Crea el error que se lanza en lugar del fallo de red original.
 * @param {unknown} causa Error original de fetch.
 * @returns {TypeError}
 */
export function crearErrorSinConexion(causa) {
  // Se conserva TypeError para que el código que ya lo distingue siga igual.
  const error = new TypeError(MENSAJE_SIN_CONEXION, { cause: causa });
  error.sinConexion = true;
  return error;
}

/**
 * Indica si el navegador sabe que no tiene red. `navigator.onLine` solo es
 * fiable cuando dice false (con Wi-Fi sin internet sigue en true).
 * @returns {boolean}
 */
export function navegadorSinConexion() {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/**
 * Mensaje para mostrar a partir de un error capturado.
 * @param {unknown} error Error capturado.
 * @param {string} respaldo Mensaje si no es un fallo de conexión ni trae uno propio.
 * @param {{ usarMensajeDelError?: boolean }} [opciones] Con false se ignora
 *   `error.message` y se usa el respaldo.
 * @returns {string}
 */
export function mensajeDeError(error, respaldo, { usarMensajeDelError = true } = {}) {
  if (error?.name !== "AbortError" && (esErrorDeRed(error) || navegadorSinConexion())) {
    return MENSAJE_SIN_CONEXION;
  }
  if (usarMensajeDelError && typeof error?.message === "string" && error.message) {
    return error.message;
  }
  return respaldo;
}

/**
 * Envuelve `fetch` para que, cuando falle la red, rechace con un error cuyo
 * mensaje sea MENSAJE_SIN_CONEXION. Así toda vista que muestra `error.message`
 * dice que se perdió la conexión en vez de "Failed to fetch". Las
 * cancelaciones (AbortError) y las respuestas HTTP no cambian.
 * @param {typeof globalThis} [ambito] Objeto global cuyo fetch se envuelve.
 * @returns {void}
 */
export function instalarFetchSinConexion(ambito = globalThis) {
  const original = ambito?.fetch;
  if (typeof original !== "function" || original[MARCA_ENVUELTO]) return;

  const envuelto = async function fetchConAvisoDeConexion(...argumentos) {
    try {
      // Con el ámbito como this: fetch lanza "Illegal invocation" con otro.
      return await original.apply(ambito, argumentos);
    } catch (error) {
      if (error?.name === "AbortError" || !esErrorDeRed(error) || error.sinConexion) throw error;
      throw crearErrorSinConexion(error);
    }
  };
  envuelto[MARCA_ENVUELTO] = true;
  ambito.fetch = envuelto;
}
