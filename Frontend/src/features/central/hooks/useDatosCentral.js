"use client";

// Todo lo que la consola necesita (pedidos, datos de la central y barrios), siempre al día:
// se recarga con cada aviso de cambios (tiempo real, cambios propios o la consulta periódica).
import { useEffect, useEffectEvent, useState } from "react";
import { mensajeDeError } from "../../../lib/conexion";
import { obtenerServicioPedidos } from "../../pedidos/servicios";
import { obtenerServicioCentral } from "../servicios";

/**
 * @param {{onBloqueada?: () => void}} [opciones] onBloqueada: la central se bloqueó (401) mientras se usaba.
 * @returns {{pedidos: object[], central: object|null, catalogo: Record<string, [number, number]>, cargando: boolean, error: string}}
 */
export function useDatosCentral({ onBloqueada } = {}) {
  const [estado, setEstado] = useState({ pedidos: [], central: null, catalogo: {}, cargando: true, error: "" });
  const avisarBloqueo = useEffectEvent(() => onBloqueada?.());

  useEffect(() => {
    const pedidos = obtenerServicioPedidos();
    const central = obtenerServicioCentral();
    let vigente = true;
    let catalogo = {};
    let enCurso = false;
    let pendiente = false;
    const cargar = async () => {
      // Si llega un aviso durante una carga, se repite una sola vez al terminar.
      if (enCurso) {
        pendiente = true;
        return;
      }
      enCurso = true;
      try {
        const [lista, datos, barrios] = await Promise.all([pedidos.todos(), central.leerTodo(), pedidos.catalogoBarrios()]);
        catalogo = barrios ?? catalogo;
        if (vigente) setEstado({ pedidos: lista, central: datos, catalogo, cargando: false, error: "" });
      } catch (error) {
        if (error?.bloqueada) avisarBloqueo();
        if (vigente) setEstado((previo) => ({ ...previo, cargando: false, error: mensajeDeError(error, "No se pudieron cargar los datos.") }));
      } finally {
        enCurso = false;
        if (pendiente && vigente) {
          pendiente = false;
          void cargar();
        }
      }
    };
    void cargar();
    // Los dos servicios comparten los mismos avisos: basta con una suscripción.
    const quitar = central.suscribir(cargar);
    return () => {
      vigente = false;
      quitar();
    };
  }, []);

  return estado;
}

/**
 * Ejecuta acciones con estado de «enviando», error legible y aviso de éxito.
 * @returns {{ejecutar: (accion: () => Promise<any>, exito?: string) => Promise<any>, enviando: boolean, error: string, aviso: string, limpiar: () => void}}
 */
export function useAccionCentral() {
  const [estado, setEstado] = useState({ enviando: false, error: "", aviso: "" });
  async function ejecutar(accion, exito = "") {
    setEstado({ enviando: true, error: "", aviso: "" });
    try {
      const resultado = await accion();
      setEstado({ enviando: false, error: "", aviso: exito });
      return resultado ?? true;
    } catch (causa) {
      setEstado({ enviando: false, error: mensajeDeError(causa, "No se pudo completar la acción."), aviso: "" });
      return null;
    }
  }
  return { ...estado, ejecutar, limpiar: () => setEstado({ enviando: false, error: "", aviso: "" }) };
}
