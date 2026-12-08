"use client";

// Mantiene <html> marcado con el tema visible: al cambiarlo en Configuración,
// desde otra pestaña o al cambiar el modo del dispositivo ("Según el dispositivo").
import { useLayoutEffect } from "react";
import { obtenerAlmacen } from "../hooks/useTema";
import { aplicarTema } from "../lib/tema";

/**
 * No dibuja nada. La primera carga la resuelve el script de <head>; esto
 * cubre los cambios posteriores y el remontaje de desarrollo de React, que
 * borra los atributos que puso el script. Lee el almacén directamente y no
 * useTema(): al hidratar, useTema() devuelve primero el valor del servidor
 * ("claro") y aplicarlo haría parpadear el modo oscuro.
 * @returns {null}
 */
export default function TemaDocumento() {
  useLayoutEffect(() => {
    const almacen = obtenerAlmacen();
    const aplicar = () => aplicarTema(almacen.obtener().tema);
    aplicar();
    return almacen.suscribir(aplicar);
  }, []);

  return null;
}
