"use client";

import { useEffect, useState } from "react";

/**
 * Indica si el usuario de la sesión es administrador, solo para mostrar u ocultar la
 * sección. Mientras carga o si falla, devuelve false (la API vuelve a comprobarlo siempre).
 */
export function useEsAdministrador() {
  const [esAdministrador, setEsAdministrador] = useState(false);

  useEffect(() => {
    const controlador = new AbortController();
    fetch("/api/admin/yo", { cache: "no-store", signal: controlador.signal })
      .then((respuesta) => (respuesta.ok ? respuesta.json() : null))
      .then((datos) => setEsAdministrador(datos?.esAdministrador === true))
      .catch(() => {});
    return () => controlador.abort();
  }, []);

  return esAdministrador;
}
