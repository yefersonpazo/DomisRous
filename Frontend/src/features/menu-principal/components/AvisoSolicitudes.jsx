"use client";

// Aviso emergente del menú: solicitudes nuevas, mensajes nuevos o cancelaciones de viaje.
import { useEffect } from "react";

/** Tiempo que permanece visible antes de ocultarse solo. */
const DURACION_MS = 15_000;

/** Alto aproximado de un aviso: los siguientes se bajan para no taparse. */
const ALTO_AVISO_PX = 150;

const ESTILOS = {
  // Verde: novedades (solicitudes, mensajes).
  exito: {
    borde: "border-success",
    cabecera: "bg-success text-white",
    cerrar: "btn-close btn-close-white",
    cuerpo: "bg-success-subtle",
    boton: "btn btn-success btn-sm",
    icono: null,
  },
  // Amarillo: algo que el usuario debe saber (la otra parte canceló el viaje).
  alerta: {
    borde: "border-warning",
    cabecera: "bg-warning text-dark",
    cerrar: "btn-close",
    cuerpo: "bg-warning-subtle",
    boton: "btn btn-warning btn-sm",
    icono: "bi-exclamation-triangle-fill",
  },
};

/**
 * Muestra el aviso en la esquina superior derecha.
 * @param {{aviso: {titulo: string, texto: string}|null, onVer: () => void, onCerrar: () => void, etiquetaVer?: string, desplazado?: boolean|number, variante?: "exito"|"alerta"}} props
 *   Aviso, acciones, texto del botón, cuántos avisos hay encima (true equivale a 1) y estilo.
 * @returns Aviso o `null` si no hay ninguno.
 */
export default function AvisoSolicitudes({
  aviso,
  onVer,
  onCerrar,
  etiquetaVer = "Ver solicitudes",
  desplazado = false,
  variante = "exito",
}) {
  useEffect(() => {
    if (!aviso) return undefined;
    const temporizador = setTimeout(onCerrar, DURACION_MS);
    return () => clearTimeout(temporizador);
  }, [aviso, onCerrar]);

  if (!aviso) return null;

  const estilo = ESTILOS[variante] ?? ESTILOS.exito;
  const nivel = Number(desplazado) || 0;
  // Una alerta se anuncia de inmediato a los lectores de pantalla.
  const esAlerta = variante === "alerta";

  return (
    <div
      className="toast-container position-fixed top-0 end-0 p-3"
      style={{ zIndex: 1090, ...(nivel ? { marginTop: nivel * ALTO_AVISO_PX } : {}) }}
    >
      <div
        className={`toast show ${estilo.borde} border-2`}
        role={esAlerta ? "alert" : "status"}
        aria-live={esAlerta ? "assertive" : "polite"}
      >
        <div className={`toast-header ${estilo.cabecera}`}>
          {estilo.icono && <i className={`bi ${estilo.icono} me-2`} aria-hidden="true" />}
          <strong className="me-auto">{aviso.titulo}</strong>
          <button type="button" className={estilo.cerrar} aria-label="Cerrar aviso" onClick={onCerrar} />
        </div>
        <div className={`toast-body ${estilo.cuerpo}`}>
          <p className="mb-2">{aviso.texto}</p>
          <button type="button" className={estilo.boton} onClick={onVer}>
            {etiquetaVer}
          </button>
        </div>
      </div>
    </div>
  );
}
