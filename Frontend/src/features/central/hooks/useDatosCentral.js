"use client";

// Todo lo que la consola necesita (pedidos, datos de la central y barrios), siempre al día:
// se recarga cuando cambia cualquiera de los dos servicios, en esta pestaña o en otra.
import { useEffect, useState } from "react";
import { mensajeDeError } from "../../../lib/conexion";
import { obtenerServicioPedidos } from "../../pedidos/servicios";
import { obtenerServicioCentral } from "../servicios";

/**
 * @returns {{pedidos: object[], central: object|null, catalogo: Record<string, [number, number]>, cargando: boolean, error: string}}
 */
export function useDatosCentral() {
  const [estado, setEstado] = useState({ pedidos: [], central: null, catalogo: {}, cargando: true, error: "" });

  useEffect(() => {
    const pedidos = obtenerServicioPedidos();
    const central = obtenerServicioCentral();
    let vigente = true;
    let catalogo = {};
    const cargar = () =>
      Promise.all([pedidos.todos(), central.leerTodo(), pedidos.catalogoBarrios()]).then(
        ([lista, datos, barrios]) => {
          catalogo = barrios ?? catalogo;
          if (vigente) setEstado({ pedidos: lista, central: datos, catalogo, cargando: false, error: "" });
        },
        (error) => vigente && setEstado((previo) => ({ ...previo, cargando: false, error: mensajeDeError(error, "No se pudieron cargar los datos.") })),
      );
    void cargar();
    const quitarPedidos = pedidos.suscribir(cargar);
    const quitarCentral = central.suscribir(cargar);
    return () => {
      vigente = false;
      quitarPedidos();
      quitarCentral();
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
