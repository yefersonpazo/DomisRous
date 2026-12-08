// Visor a pantalla completa para ampliar las fotos del perfil público.
"use client";

import { useEffect, useRef } from "react";

/**
 * @param {{
 *   fotos: {url: string, titulo: string}[],
 *   indice: number,
 *   onCambiar: (indice: number) => void,
 *   onCerrar: () => void,
 * }} props
 */
export default function VisorFotos({ fotos, indice, onCambiar, onCerrar }) {
  const botonCerrar = useRef(null);
  const total = fotos.length;
  const foto = fotos[indice];

  useEffect(() => {
    const anterior = document.activeElement;
    botonCerrar.current?.focus();
    return () => {
      if (anterior instanceof HTMLElement) anterior.focus();
    };
  }, []);

  useEffect(() => {
    const alPulsar = (e) => {
      if (e.key === "Escape") onCerrar();
      else if (e.key === "ArrowRight" && total > 1) onCambiar((indice + 1) % total);
      else if (e.key === "ArrowLeft" && total > 1) onCambiar((indice - 1 + total) % total);
    };
    document.addEventListener("keydown", alPulsar);
    return () => document.removeEventListener("keydown", alPulsar);
  }, [indice, total, onCambiar, onCerrar]);

  if (!foto) return null;

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex flex-column align-items-center justify-content-center p-3"
      style={{ zIndex: 1090, background: "rgba(0, 0, 0, 0.9)" }}
      role="dialog"
      aria-modal="true"
      aria-label={`Foto ampliada: ${foto.titulo}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      <button
        ref={botonCerrar}
        type="button"
        className="btn-close btn-close-white position-absolute top-0 end-0 m-3"
        aria-label="Cerrar foto"
        onClick={onCerrar}
      />

      {total > 1 && (
        <button
          type="button"
          className="btn btn-dark position-absolute top-50 start-0 translate-middle-y ms-2 rounded-circle"
          aria-label="Foto anterior"
          onClick={() => onCambiar((indice - 1 + total) % total)}
        >
          <i className="bi bi-chevron-left" aria-hidden="true" />
        </button>
      )}

      {/* URLs externas (Supabase, firmadas): next/image necesitaría remotePatterns. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={foto.url}
        alt={foto.titulo}
        className="rounded-3"
        style={{ maxWidth: "100%", maxHeight: "80vh", objectFit: "contain" }}
      />

      {total > 1 && (
        <button
          type="button"
          className="btn btn-dark position-absolute top-50 end-0 translate-middle-y me-2 rounded-circle"
          aria-label="Foto siguiente"
          onClick={() => onCambiar((indice + 1) % total)}
        >
          <i className="bi bi-chevron-right" aria-hidden="true" />
        </button>
      )}

      <p className="text-white mt-3 mb-0 text-center" aria-live="polite">
        {foto.titulo}
        {total > 1 && <span className="text-white-50"> · {indice + 1} de {total}</span>}
      </p>
    </div>
  );
}
