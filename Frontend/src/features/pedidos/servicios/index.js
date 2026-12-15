// Instancia única del servicio de pedidos en el navegador. Los datos vienen de la API.
import { obtenerGestorTiempoReal } from "../../../lib/tiempoReal/gestor.js";
import { crearAvisosCambios } from "./api.js";
import { crearServicioPedidos } from "./servicioPedidos.js";

let servicio = null;
let avisos = null;
let catalogo = null;

/** Descarga una vez el catálogo `{ "BARRIO": [lat, lng] }` servido en /barrios-coordenadas.json. */
export async function cargarCatalogoBarrios() {
  if (catalogo) return catalogo;
  const respuesta = await fetch("/barrios-coordenadas.json");
  if (!respuesta.ok) throw new Error("No se pudieron cargar los barrios.");
  const datos = await respuesta.json();
  const limpio = {};
  for (const [nombre, valor] of Object.entries(datos ?? {})) {
    if (Array.isArray(valor) && Number.isFinite(valor[0]) && Number.isFinite(valor[1])) {
      limpio[nombre.replace(/\s+/g, " ").trim()] = [Number(valor[0]), Number(valor[1])];
    }
  }
  catalogo = limpio;
  return catalogo;
}

/** Avisos de cambios compartidos por los servicios de pedidos y de la central (una sola consulta periódica). */
export function obtenerAvisosCambios() {
  if (typeof window === "undefined") throw new Error("Los avisos solo funcionan en el navegador.");
  avisos ??= crearAvisosCambios({ ventana: window, documento: document, obtenerGestor: obtenerGestorTiempoReal });
  return avisos;
}

/** Servicio de pedidos del navegador (solo en componentes cliente, dentro de efectos o eventos). */
export function obtenerServicioPedidos() {
  if (typeof window === "undefined") {
    throw new Error("El servicio de pedidos solo funciona en el navegador.");
  }
  servicio ??= crearServicioPedidos({ cargarCatalogo: cargarCatalogoBarrios, avisos: obtenerAvisosCambios() });
  return servicio;
}
