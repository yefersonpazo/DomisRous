// Preferencia de tema (claro, oscuro o según el dispositivo) y el tema visible.
import { useCallback, useSyncExternalStore } from "react";
import { crearAlmacenTema, PREFERENCIA_POR_DEFECTO } from "../lib/tema";

let almacen = null;
/**
 * Un solo almacén por pestaña, creado al usarse en el navegador.
 * @returns {ReturnType<typeof crearAlmacenTema>}
 */
export function obtenerAlmacen() {
  if (!almacen) almacen = crearAlmacenTema(window);
  return almacen;
}

const suscribir = (oyente) => obtenerAlmacen().suscribir(oyente);
const obtener = () => obtenerAlmacen().obtener();
// En el servidor no se conoce: el HTML sale con el tema por defecto y el
// script de <head> lo corrige antes de pintar.
const EN_SERVIDOR = Object.freeze({ preferencia: PREFERENCIA_POR_DEFECTO, tema: "claro" });
const obtenerEnServidor = () => EN_SERVIDOR;

/**
 * @returns {{
 *   preferencia: "claro" | "oscuro" | "sistema",
 *   tema: "claro" | "oscuro",
 *   cambiarPreferencia: (preferencia: string) => void,
 * }}
 */
export default function useTema() {
  const { preferencia, tema } = useSyncExternalStore(suscribir, obtener, obtenerEnServidor);
  const cambiarPreferencia = useCallback((nueva) => obtenerAlmacen().guardar(nueva), []);
  return { preferencia, tema, cambiarPreferencia };
}
