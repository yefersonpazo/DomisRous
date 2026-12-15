"use client";

// Aviso emergente de la plataforma: mensajes nuevos y cambios de estado de los pedidos.
import { useEffect } from "react";

/** Tiempo que permanece visible antes de ocultarse solo. */
const DURACION_MS = 12_000;

const ICONOS = {
  exito: "bi-check2-circle",
  info: "bi-bell-fill",
  alerta: "bi-exclamation-triangle-fill",
};

/**
 * Muestra un aviso arriba (en el celular, sobre el contenido) que se cierra solo.
 * @param {{aviso: {titulo: string, texto: string, icono?: string}|null, onVer?: () => void, onCerrar: () => void,
 *   etiquetaVer?: string, nivel?: number, variante?: "exito"|"info"|"alerta"}} props
 *   `nivel` baja el aviso cuando hay otro encima.
 * @returns Aviso o `null` si no hay ninguno.
 */
export default function AvisoFlotante({ aviso, onVer, onCerrar, etiquetaVer = "Ver", nivel = 0, variante = "info" }) {
  useEffect(() => {
    if (!aviso) return undefined;
    const temporizador = setTimeout(onCerrar, DURACION_MS);
    return () => clearTimeout(temporizador);
  }, [aviso, onCerrar]);

  if (!aviso) return null;
  const esAlerta = variante === "alerta";

  return (
    <div
      className={`aviso-flotante aviso-${variante}`}
      style={{ "--nivel-aviso": nivel }}
      role={esAlerta ? "alert" : "status"}
      aria-live={esAlerta ? "assertive" : "polite"}
    >
      <span className="aviso-icono" aria-hidden="true">
        <i className={`bi ${aviso.icono ?? ICONOS[variante] ?? ICONOS.info}`} />
      </span>
      <div className="aviso-texto">
        <strong>{aviso.titulo}</strong>
        <span>{aviso.texto}</span>
      </div>
      {onVer && (
        <button type="button" className="aviso-ver" onClick={onVer}>
          {etiquetaVer}
        </button>
      )}
      <button type="button" className="aviso-cerrar" aria-label="Cerrar aviso" onClick={onCerrar}>
        <i className="bi bi-x-lg" aria-hidden="true" />
      </button>
    </div>
  );
}
