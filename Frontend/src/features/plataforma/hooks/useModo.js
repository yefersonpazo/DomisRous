"use client";

// Modo de uso de la plataforma: pedir domicilios (cliente) o repartirlos (domiciliario).
// Se recuerda en el dispositivo y se comparte entre pestañas.
import { useSyncExternalStore } from "react";
import { MODOS } from "../constants/navegacion";

export const CLAVE_MODO = "domisrous:modo";

const oyentes = new Set();

function leerModo() {
  try {
    return window.localStorage.getItem(CLAVE_MODO) === MODOS.DOMICILIARIO ? MODOS.DOMICILIARIO : MODOS.CLIENTE;
  } catch {
    return MODOS.CLIENTE;
  }
}

function suscribir(oyente) {
  oyentes.add(oyente);
  const alAlmacenar = (evento) => {
    if (evento.key === CLAVE_MODO) oyente();
  };
  window.addEventListener("storage", alAlmacenar);
  return () => {
    oyentes.delete(oyente);
    window.removeEventListener("storage", alAlmacenar);
  };
}

/** Cambia el modo y avisa a los componentes que lo usan. */
export function guardarModo(modo) {
  try {
    window.localStorage.setItem(CLAVE_MODO, modo === MODOS.DOMICILIARIO ? MODOS.DOMICILIARIO : MODOS.CLIENTE);
  } catch {
    // Sin almacenamiento el cambio dura lo que la pestaña.
  }
  oyentes.forEach((oyente) => oyente());
}

/** @returns {"cliente"|"domiciliario"} */
export function useModo() {
  return useSyncExternalStore(suscribir, leerModo, () => MODOS.CLIENTE);
}
