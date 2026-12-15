"use client";

// Hooks para leer pedidos del servicio y mantener la vista al día cuando cambian.
import { useEffect, useEffectEvent, useState } from "react";
import { mensajeDeError } from "../../../lib/conexion";
import { obtenerServicioPedidos } from "../servicios";

/**
 * Ejecuta una consulta al servicio y la repite cada vez que los datos cambian
 * (en esta pestaña, en otra o por la simulación).
 * @template T
 * @param {string|null} clave Identifica la consulta; si cambia, se vuelve a cargar. null = no consultar.
 * @param {(servicio: ReturnType<typeof obtenerServicioPedidos>) => Promise<T>} leer Consulta.
 * @returns {{datos: T|null, cargando: boolean, error: string}}
 */
export function useConsultaPedidos(clave, leer) {
  const [estado, setEstado] = useState({ datos: null, cargando: true, error: "", clave: null });
  const consultar = useEffectEvent(() => leer(obtenerServicioPedidos()));

  useEffect(() => {
    if (clave === null) return undefined;
    let vigente = true;
    const cargar = () => {
      consultar().then(
        (datos) => vigente && setEstado({ datos, cargando: false, error: "", clave }),
        (error) =>
          vigente &&
          setEstado((previo) => ({
            ...previo,
            cargando: false,
            clave,
            error: mensajeDeError(error, "No se pudieron cargar los pedidos."),
          })),
      );
    };
    cargar();
    const quitar = obtenerServicioPedidos().suscribir(cargar);
    return () => {
      vigente = false;
      quitar();
    };
  }, [clave]);

  // Mientras llega la consulta de una clave nueva no se muestran datos de la anterior.
  if (estado.clave !== clave) return { datos: null, cargando: clave !== null, error: "" };
  return { datos: estado.datos, cargando: estado.cargando, error: estado.error };
}

/** Pedidos del cliente, del más reciente al más antiguo. */
export function useMisPedidos(idCliente) {
  return useConsultaPedidos(idCliente ? `mios:${idCliente}` : null, (s) => s.misPedidos(idCliente));
}

/** Un pedido por id. */
export function usePedido(idPedido) {
  return useConsultaPedidos(idPedido ? `pedido:${idPedido}` : null, (s) => s.pedido(idPedido));
}

/** Catálogo de barrios con coordenadas. */
export function useCatalogoBarrios() {
  return useConsultaPedidos("catalogo", (s) => s.catalogoBarrios());
}

/**
 * Hace avanzar la simulación mientras la app está abierta y visible.
 * Se monta una vez, en el armazón de la plataforma.
 * @param {number} [cadaMs] Intervalo entre pasos.
 */
export function useSimulacionPedidos(cadaMs = 2000) {
  useEffect(() => {
    const servicio = obtenerServicioPedidos();
    const paso = () => {
      if (document.visibilityState === "visible") void servicio.simular().catch(() => {});
    };
    paso();
    const intervalo = window.setInterval(paso, cadaMs);
    document.addEventListener("visibilitychange", paso);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", paso);
    };
  }, [cadaMs]);
}

/** Hora actual que se refresca sola (para cronómetros y para mover al domiciliario en el mapa). */
export function useAhora(cadaMs = 1000) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const intervalo = window.setInterval(() => setAhora(Date.now()), cadaMs);
    return () => window.clearInterval(intervalo);
  }, [cadaMs]);
  return ahora;
}

/**
 * Ejecuta una acción del servicio con estado de «enviando» y error legible.
 * @returns {{ejecutar: (accion: (s) => Promise<any>) => Promise<any>, enviando: boolean, error: string, limpiarError: () => void}}
 */
export function useAccionPedido() {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  async function ejecutar(accion) {
    setEnviando(true);
    setError("");
    try {
      return await accion(obtenerServicioPedidos());
    } catch (causa) {
      setError(mensajeDeError(causa, "No se pudo completar la acción."));
      return null;
    } finally {
      setEnviando(false);
    }
  }

  return { ejecutar, enviando, error, limpiarError: () => setError("") };
}
