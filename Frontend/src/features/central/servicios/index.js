// Instancia única del servicio de la central en el navegador.
// Cuando exista la API de la central (fase 2), aquí se cambia la implementación simulada por la real.
import { crearServicioCentral } from "./servicioCentral.js";

let servicio = null;

/** Servicio de la central (solo en componentes cliente, dentro de efectos o eventos). */
export function obtenerServicioCentral() {
  if (typeof window === "undefined") throw new Error("El servicio de la central solo funciona en el navegador.");
  servicio ??= crearServicioCentral({ almacenamiento: window.localStorage, ventana: window });
  return servicio;
}
