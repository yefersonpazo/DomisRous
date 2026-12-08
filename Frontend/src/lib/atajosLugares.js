// Atajos de búsqueda de lugares: siglas que el usuario escribe en lugar del nombre completo
// (por ejemplo «upc» → Universidad Popular Del Cesar). Lógica pura, sin React.

/** Nombre del campus tal como aparece en barrios, rutas y viajes. */
export const UNIVERSIDAD_POPULAR_CESAR = "Universidad Popular Del Cesar";

/** Sigla (en minúsculas y sin signos) → lugar al que lleva. */
export const ATAJOS_LUGARES = Object.freeze({
  upc: UNIVERSIDAD_POPULAR_CESAR,
});

/** Letras mínimas para que el comienzo de una sigla ya cuente («up» → upc). */
const MINIMO_PREFIJO = 2;

/** Minúsculas, sin acentos y sin espacios ni signos: «U.P.C.» y «u p c» quedan en «upc». */
function compactar(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("es")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

/**
 * Lugar al que lleva lo escrito si es una sigla conocida o su comienzo.
 * @param {unknown} consulta Texto del buscador.
 * @returns {string|null} Nombre completo del lugar, o null si no es un atajo.
 */
export function lugarDeAtajo(consulta) {
  const clave = compactar(consulta);
  if (clave.length < MINIMO_PREFIJO) return null;
  for (const [sigla, lugar] of Object.entries(ATAJOS_LUGARES)) {
    if (sigla.startsWith(clave)) return lugar;
  }
  return null;
}

/**
 * Pone primero, entre las opciones filtradas, el lugar del atajo escrito. Solo lo añade si
 * está entre las opciones disponibles: un buscador que no ofrece ese lugar no lo muestra.
 * @param {string[]} opciones Todas las opciones del buscador.
 * @param {unknown} consulta Texto escrito.
 * @param {string[]} filtradas Opciones que ya coinciden por texto.
 * @returns {string[]} Opciones filtradas, con la del atajo al principio si corresponde.
 */
export function priorizarAtajo(opciones, consulta, filtradas) {
  const lugar = lugarDeAtajo(consulta);
  if (!lugar) return filtradas;
  const clave = compactar(lugar);
  const opcion = opciones.find((candidata) => compactar(candidata) === clave);
  if (opcion === undefined) return filtradas;
  return [opcion, ...filtradas.filter((candidata) => compactar(candidata) !== clave)];
}

/**
 * Cambia una sigla por el nombre completo antes de filtrar resultados, para que buscar
 * «upc» encuentre los viajes a la universidad. Cualquier otro texto queda igual.
 * @param {unknown} consulta Texto escrito.
 * @returns {string} Nombre completo del lugar o el texto original.
 */
export function expandirAtajo(consulta) {
  const texto = String(consulta ?? "");
  const clave = compactar(texto);
  return Object.hasOwn(ATAJOS_LUGARES, clave) ? ATAJOS_LUGARES[clave] : texto;
}
