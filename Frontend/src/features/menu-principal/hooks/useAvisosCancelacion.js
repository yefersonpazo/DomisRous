// Ventana emergente para el conductor o el pasajero cuando la otra parte cancela el viaje.
"use client";

import { useEffect, useRef } from "react";
import Swal from "sweetalert2";
import { useTiempoReal } from "../../../hooks/useTiempoReal";
import { mostrarNotificacion } from "../../../lib/notificaciones";
import { cancelacionAvisadaPorMenu, ventanaCancelacion } from "../utils/avisosCancelacion";

/** Cada cuánto se consultan los avisos pendientes con la pestaña visible. */
const INTERVALO_MS = 10_000;

/** Si ya hay otra ventana abierta, cada cuánto se vuelve a mirar si se cerró. */
const ESPERA_MS = 500;

function notificarNavegador(ventana) {
  // La etiqueta evita una notificación por pestaña: la del mismo aviso la reemplaza.
  // Al tocarla basta con traer la app al frente: la ventana emergente ya la espera.
  void mostrarNotificacion(ventana.titulo, {
    cuerpo: ventana.texto,
    etiqueta: `cozymov-cancelacion-${ventana.hastaId}`,
  });
}

/** Espera a que no haya otra ventana de SweetAlert abierta (no se reemplaza una confirmación). */
function cuandoNoHayaOtraVentana(senal) {
  return new Promise((resolver) => {
    const mirar = () => {
      if (senal.aborted) return;
      if (Swal.isVisible()) setTimeout(mirar, ESPERA_MS);
      else resolver();
    };
    mirar();
  });
}

/**
 * Consulta /api/notificaciones (avisos guardados en la base al cancelar) al abrir la app,
 * cada 10 s con la pestaña visible, al volver a ella y en cuanto el tiempo real avisa de
 * una cancelación. Si hay avisos nuevos abre una ventana emergente «Cancelaron tu viaje»
 * y, al cerrarla, los marca como leídos. Con la pestaña oculta también envía una
 * notificación del navegador (el permiso lo pide useAvisosMensajes en el primer toque).
 * Así funciona aunque el tiempo real no esté disponible o la app estuviera cerrada.
 * @param {string} idUsuario Usuario autenticado.
 * @param {{alVer: (destino: string) => void}} opciones `alVer` lleva a la sección del
 *   botón principal (p. ej. «Buscar otro viaje»).
 * @returns {void}
 */
export function useAvisosCancelacion(idUsuario, { alVer }) {
  const alVerRef = useRef(alVer);
  const consultarRef = useRef(null);

  useEffect(() => {
    alVerRef.current = alVer;
  });

  // El tiempo real solo adelanta la consulta: los datos salen siempre de la base.
  useTiempoReal(
    {
      ViajeActualizado: (evento) => {
        if (cancelacionAvisadaPorMenu(evento)) void consultarRef.current?.({ forzar: true });
      },
    },
    { activo: Boolean(idUsuario), alResincronizar: () => void consultarRef.current?.() },
  );

  useEffect(() => {
    if (!idUsuario) return undefined;

    const controlador = new AbortController();
    const { signal } = controlador;
    // Último aviso ya mostrado en esta pestaña, y si hay una consulta o ventana en curso.
    let mostradoHasta = 0;
    let ocupado = false;

    async function consultar({ forzar = false } = {}) {
      if (ocupado || signal.aborted) return;
      if (!forzar && document.visibilityState === "hidden") return;
      ocupado = true;
      try {
        const respuesta = await fetch("/api/notificaciones", { cache: "no-store", signal });
        if (!respuesta.ok) return;
        const ventana = ventanaCancelacion(await respuesta.json(), mostradoHasta);
        if (!ventana || signal.aborted) return;

        if (document.visibilityState === "hidden") notificarNavegador(ventana);
        await cuandoNoHayaOtraVentana(signal);
        if (signal.aborted) return;

        const { isConfirmed } = await Swal.fire({
          icon: "warning",
          title: ventana.titulo,
          text: ventana.texto,
          confirmButtonText: ventana.etiquetaVer ?? "Entendido",
          showCancelButton: Boolean(ventana.destino),
          cancelButtonText: "Cerrar",
          reverseButtons: true,
        });
        mostradoHasta = ventana.hastaId;
        // Si esto falla, no se repite en esta pestaña; se volverá a ver al abrir la app.
        void fetch("/api/notificaciones", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hastaId: ventana.hastaId }),
        }).catch(() => {});
        if (isConfirmed && ventana.destino) alVerRef.current?.(ventana.destino);
      } catch {
        // Un fallo de red se reintenta en la siguiente consulta.
      } finally {
        ocupado = false;
      }
    }

    consultarRef.current = consultar;
    void consultar();
    const temporizador = setInterval(() => void consultar(), INTERVALO_MS);
    const alVolverVisible = () => {
      if (document.visibilityState === "visible") void consultar();
    };
    document.addEventListener("visibilitychange", alVolverVisible);

    return () => {
      controlador.abort();
      consultarRef.current = null;
      clearInterval(temporizador);
      document.removeEventListener("visibilitychange", alVolverVisible);
    };
  }, [idUsuario]);
}
