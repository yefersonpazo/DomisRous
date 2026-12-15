"use client";

// Avisa al cliente cuando uno de sus pedidos cambia de estado, esté en la sección que esté.
import { useCallback, useEffect, useRef, useState } from "react";
import { ESTADOS, INFO_ESTADO } from "../../pedidos/dominio/estados";
import { obtenerServicioPedidos } from "../../pedidos/servicios";
import { mostrarNotificacion } from "../../../lib/notificaciones";

const TEXTOS = {
  [ESTADOS.ASIGNADO]: (p) => `${p.domiciliario?.nombre ?? "Un domiciliario"} va a recoger tu pedido.`,
  [ESTADOS.EN_CAMINO]: () => "Tu pedido ya fue recogido y va en camino.",
  [ESTADOS.ENTREGADO]: () => "¡Tu pedido llegó! Cuéntanos cómo te fue.",
};

/**
 * @param {string} idUsuario Cliente.
 * @param {{silenciar?: (idPedido: string) => boolean}} [opciones] No avisar si ya está mirando ese pedido.
 * @returns {{aviso: {titulo: string, texto: string, icono: string, idPedido: string}|null, cerrarAviso: () => void}}
 */
export function useAvisosPedidos(idUsuario, { silenciar } = {}) {
  const [aviso, setAviso] = useState(null);
  const estadosRef = useRef(null);
  const silenciarRef = useRef(silenciar);
  useEffect(() => {
    silenciarRef.current = silenciar;
  });

  useEffect(() => {
    if (!idUsuario) return undefined;
    const servicio = obtenerServicioPedidos();
    let vigente = true;

    async function revisar() {
      const pedidos = await servicio.misPedidos(idUsuario);
      if (!vigente) return;
      const anteriores = estadosRef.current;
      estadosRef.current = new Map(pedidos.map((p) => [p.id, p.estado]));
      if (!anteriores) return; // Primera lectura: solo se toma la foto inicial.

      for (const pedido of pedidos) {
        const antes = anteriores.get(pedido.id);
        if (!antes || antes === pedido.estado || !TEXTOS[pedido.estado]) continue;
        if (silenciarRef.current?.(pedido.id)) continue;
        const titulo = `${pedido.codigo} · ${INFO_ESTADO[pedido.estado].corta}`;
        const texto = TEXTOS[pedido.estado](pedido);
        setAviso({ titulo, texto, icono: INFO_ESTADO[pedido.estado].icono, idPedido: pedido.id });
        if (document.visibilityState !== "visible") {
          void mostrarNotificacion(titulo, { cuerpo: texto, etiqueta: `domisrous-pedido-${pedido.id}` });
        }
        break;
      }
    }

    // Sin conexión no se avisa; se vuelve a intentar con el siguiente aviso de cambios.
    const intentar = () => void revisar().catch(() => {});
    intentar();
    const quitar = servicio.suscribir(intentar);
    return () => {
      vigente = false;
      quitar();
    };
  }, [idUsuario]);

  const cerrarAviso = useCallback(() => setAviso(null), []);
  return { aviso, cerrarAviso };
}
