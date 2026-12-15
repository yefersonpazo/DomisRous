// Instancia única del servicio de la central en el navegador. Los datos vienen de la API.
import { obtenerAvisosCambios } from "../../pedidos/servicios";
import { crearServicioCentral } from "./servicioCentral.js";

let servicio = null;

/** Servicio de la central (solo en componentes cliente, dentro de efectos o eventos). */
export function obtenerServicioCentral() {
  if (typeof window === "undefined") throw new Error("El servicio de la central solo funciona en el navegador.");
  servicio ??= crearServicioCentral({ avisos: obtenerAvisosCambios() });
  return servicio;
}
