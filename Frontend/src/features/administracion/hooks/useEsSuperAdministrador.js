"use client";

import { useEffect, useState } from "react";

/**
 * Indica si la cuenta puede abrir la central de domicilios, solo para mostrar el acceso en
 * «Cuenta». El servidor responde 404 a quien no es super administrador y vuelve a comprobarlo
 * todo (más la verificación con contraseña y código) al abrir /central.
 * @param {boolean} esAdministrador Solo se pregunta si ya es administrador.
 */
export function useEsSuperAdministrador(esAdministrador) {
  const [esSuper, setEsSuper] = useState(false);

  useEffect(() => {
    if (!esAdministrador) return undefined;
    const controlador = new AbortController();
    fetch("/api/central/acceso", { cache: "no-store", signal: controlador.signal })
      .then((respuesta) => setEsSuper(respuesta.ok))
      .catch(() => {});
    return () => controlador.abort();
  }, [esAdministrador]);

  return esAdministrador && esSuper;
}
