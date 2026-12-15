// Geometría mínima para estimar distancias y animar al domiciliario en el mapa. Lógica pura.

/** [latitud, longitud] */
export const CENTRO_VALLEDUPAR = Object.freeze([10.4631, -73.2532]);

/** Distancia en metros entre dos coordenadas (Haversine). */
export function metrosEntre(a, b) {
  if (!a || !b) return 0;
  const radio = 6371000;
  const rad = (grados) => (grados * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * radio * Math.asin(Math.sqrt(h));
}

/** Punto entre a y b; t va de 0 (a) a 1 (b). */
export function interpolar(a, b, t) {
  const f = Math.min(1, Math.max(0, t));
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

/** Desplaza una coordenada unos metros hacia el norte y el este. */
export function desplazar([lat, lng], metrosNorte, metrosEste) {
  const dLat = metrosNorte / 111320;
  const dLng = metrosEste / (111320 * Math.cos((lat * Math.PI) / 180));
  return [lat + dLat, lng + dLng];
}

/** Clave para comparar barrios sin mayúsculas, tildes ni espacios repetidos. */
export function claveBarrio(nombre) {
  return String(nombre ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Coordenada de un barrio del catálogo `{ "NOMBRE": [lat, lng] }`.
 * @returns {[number, number]|null}
 */
export function coordenadaDeBarrio(nombre, catalogo) {
  const buscado = claveBarrio(nombre);
  if (!buscado || !catalogo) return null;
  for (const [clave, coordenada] of Object.entries(catalogo)) {
    if (claveBarrio(clave) === buscado) return coordenada;
  }
  return null;
}

/** Nombre de barrio legible: «LA NEVADA» → «La Nevada». */
export function nombreBarrio(nombre) {
  return String(nombre ?? "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(^|[\s(-])(\p{L})/gu, (_, antes, letra) => antes + letra.toUpperCase())
    .replace(/\b(De|Del|La|Las|Los|El|Y)\b/g, (palabra, _p, indice) => (indice === 0 ? palabra : palabra.toLowerCase()));
}
