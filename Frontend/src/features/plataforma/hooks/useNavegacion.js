"use client";

// Vista activa de la plataforma y su historial para la flecha «volver».
import { useCallback, useState } from "react";
import { apilarVista, crearEntrada, desapilarVista, leerEntrada } from "../utils/historialVistas";

/**
 * @param {string} vistaInicial Vista con la que se abre.
 * @returns {{vista: string, parametro: string|null, anterior: string|null, irA: (vista: string, parametro?: string|null) => void,
 *   volver: () => void, reiniciar: (vista: string, parametro?: string|null) => void}}
 */
export function useNavegacion(vistaInicial) {
  const [estado, setEstado] = useState({ entrada: vistaInicial, historial: [] });

  const irA = useCallback((vista, parametro = null) => {
    setEstado((previo) => {
      const destino = crearEntrada(vista, parametro);
      if (destino === previo.entrada) return previo;
      return { entrada: destino, historial: apilarVista(previo.historial, previo.entrada, destino) };
    });
    window.scrollTo({ top: 0 });
  }, []);

  const volver = useCallback(() => {
    setEstado((previo) => {
      const { destino, historial } = desapilarVista(previo.historial);
      return destino === null ? previo : { entrada: destino, historial };
    });
    window.scrollTo({ top: 0 });
  }, []);

  /** Empieza de cero en otra vista (al cambiar de modo). */
  const reiniciar = useCallback((vista, parametro = null) => {
    setEstado({ entrada: crearEntrada(vista, parametro), historial: [] });
    window.scrollTo({ top: 0 });
  }, []);

  const { vista, parametro } = leerEntrada(estado.entrada);
  const ultima = estado.historial[estado.historial.length - 1];
  return {
    vista,
    parametro,
    anterior: ultima ? leerEntrada(ultima).vista : null,
    irA,
    volver,
    reiniciar,
  };
}
