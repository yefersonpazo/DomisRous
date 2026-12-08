// Reportes que el usuario ya envió (viaje + persona), compartidos por todos los
// botones de la pantalla para no consultar la API una vez por botón. Solo guarda
// pares de identificadores: nunca el contenido de los reportes.
import { claveReporte } from "./reporte";

let promesa = null;
const escuchas = new Set();
const localesMarcados = new Set();

async function consultar() {
  const respuesta = await fetch("/api/reportes?enviados=1", { cache: "no-store" });
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok || !Array.isArray(datos)) {
    throw new Error(datos?.error || "No se pudo consultar tus reportes.");
  }
  return new Set(datos.map((d) => claveReporte(d.idViaje, d.idReportado)));
}

/** Conjunto de claves enviadas; reutiliza la consulta en curso. */
export function obtenerEnviados() {
  if (!promesa) {
    promesa = consultar().catch((error) => {
      promesa = null; // permite reintentar
      throw error;
    });
  }
  return promesa.then((claves) => new Set([...claves, ...localesMarcados]));
}

/** Tras enviar un reporte: el botón pasa a «Reporte enviado» sin volver a consultar. */
export function marcarEnviado(idViaje, idReportado) {
  localesMarcados.add(claveReporte(idViaje, idReportado));
  for (const avisar of escuchas) avisar();
}

/** Avisa cuando se marca un reporte nuevo. Devuelve la función para dejar de escuchar. */
export function alMarcarEnviado(funcion) {
  escuchas.add(funcion);
  return () => escuchas.delete(funcion);
}

/** Descarta la caché (p. ej. al cambiar de usuario). */
export function reiniciarEnviados() {
  promesa = null;
  localesMarcados.clear();
}
