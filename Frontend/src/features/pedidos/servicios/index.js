// Instancia única del servicio de pedidos en el navegador.
// Cuando exista la API de pedidos (fase 2), aquí se cambia la implementación simulada por la real.
import { crearServicioPedidos } from "./servicioPedidos.js";

let servicio = null;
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

/** Servicio de pedidos del navegador (solo en componentes cliente, dentro de efectos o eventos). */
export function obtenerServicioPedidos() {
  if (typeof window === "undefined") {
    throw new Error("El servicio de pedidos solo funciona en el navegador.");
  }
  servicio ??= crearServicioPedidos({
    almacenamiento: window.localStorage,
    ventana: window,
    cargarCatalogo: cargarCatalogoBarrios,
  });
  return servicio;
}
