"use client";

// Franja fija que avisa mientras el navegador no tiene conexión a internet.
import { useSyncExternalStore } from "react";

/**
 * Se suscribe a los eventos online/offline del navegador.
 * @param {() => void} avisar Callback de React.
 * @returns {() => void} Cancela la suscripción.
 */
function suscribir(avisar) {
  window.addEventListener("online", avisar);
  window.addEventListener("offline", avisar);
  return () => {
    window.removeEventListener("online", avisar);
    window.removeEventListener("offline", avisar);
  };
}

const enLinea = () => navigator.onLine;
// En el servidor se asume conexión: no hay aviso en el HTML inicial.
const enLineaServidor = () => true;

/**
 * Muestra "Se perdió la conexión a internet" mientras no haya red y se oculta
 * sola cuando vuelve.
 * @returns {JSX.Element | null}
 */
export default function AvisoSinConexion() {
  const conectado = useSyncExternalStore(suscribir, enLinea, enLineaServidor);
  if (conectado) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="d-flex align-items-center justify-content-center gap-2 px-3 py-2 text-white text-center"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 2000,
        background: "#b02a37",
        fontSize: "0.95rem",
        boxShadow: "0 2px 6px rgba(0, 0, 0, 0.2)",
      }}
    >
      <i className="bi bi-wifi-off" aria-hidden="true" />
      <span>Se perdió la conexión a internet. Revisa tu conexión.</span>
    </div>
  );
}
