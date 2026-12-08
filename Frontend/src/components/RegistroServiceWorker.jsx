"use client";

// Registra el service worker de la PWA (public/sw.js).
import { useEffect } from "react";

/**
 * Registra /sw.js una vez montada la página. Solo en producción: en desarrollo
 * guardaría en caché archivos que Next.js cambia en cada recarga.
 * @returns {null}
 */
export default function RegistroServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    // updateViaCache "none": el navegador siempre comprueba si sw.js cambió.
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => {
        // Sin service worker la app funciona igual; solo pierde el modo sin conexión.
      });
  }, []);

  return null;
}
