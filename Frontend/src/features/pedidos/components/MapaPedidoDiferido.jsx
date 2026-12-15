"use client";

// Carga el mapa solo en el navegador y le pasa las coordenadas de los barrios del pedido.
import dynamic from "next/dynamic";
import { coordenadaDeBarrio, nombreBarrio } from "../dominio/geo";
import { posicionDomiciliario } from "../dominio/simulacion";
import { useAhora, useCatalogoBarrios } from "../hooks/usePedidos";

const MapaPedido = dynamic(() => import("./MapaPedido"), {
  ssr: false,
  loading: () => <div className="mapa-pedido mapa-cargando" role="status">Cargando mapa…</div>,
});

/**
 * @param {{pedido?: object, recogida?: string, entrega?: string, alto?: number, seguir?: boolean}} props
 *   Un pedido (con seguimiento del domiciliario simulado si `seguir`), o solo los barrios (vista previa).
 */
export default function MapaPedidoDiferido({ pedido, recogida, entrega, alto, seguir = false }) {
  const { datos: catalogo } = useCatalogoBarrios();
  const ahora = useAhora(seguir ? 1000 : 60_000);
  const barrioA = pedido?.recogida.barrio ?? recogida;
  const barrioB = pedido?.entrega.barrio ?? entrega;
  const a = catalogo ? coordenadaDeBarrio(barrioA, catalogo) : null;
  const b = catalogo ? coordenadaDeBarrio(barrioB, catalogo) : null;

  if (!catalogo) return <div className="mapa-pedido mapa-cargando" style={{ height: alto }} role="status">Cargando mapa…</div>;
  if (!a && !b) return null;

  return (
    <MapaPedido
      recogida={a}
      entrega={b}
      domiciliario={seguir && pedido ? posicionDomiciliario(pedido, ahora, a, b) : null}
      etiquetaRecogida={barrioA ? `Recogida · ${nombreBarrio(barrioA)}` : undefined}
      etiquetaEntrega={barrioB ? `Entrega · ${nombreBarrio(barrioB)}` : undefined}
      alto={alto}
    />
  );
}
