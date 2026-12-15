"use client";

// Pedidos del cliente: los que están en curso y el historial.
import { useState } from "react";
import { estaActivo } from "../../pedidos/dominio/estados";
import { useAhora, useMisPedidos } from "../../pedidos/hooks/usePedidos";
import { EstadoVacio, TarjetaPedido } from "../../pedidos/components/PiezasPedido";

/**
 * @param {{usuario: {id: string}, onAbrir: (idPedido: string) => void, onPedir: () => void}} props
 */
export default function MisPedidos({ usuario, onAbrir, onPedir }) {
  const { datos: pedidos, cargando, error } = useMisPedidos(usuario.id);
  const ahora = useAhora(30_000);
  const activos = (pedidos ?? []).filter((p) => estaActivo(p.estado));
  const cerrados = (pedidos ?? []).filter((p) => !estaActivo(p.estado));
  const [pestana, setPestana] = useState(null);
  // Por defecto, «En curso» si hay alguno; si no, el historial.
  const vista = pestana ?? (activos.length > 0 || cerrados.length === 0 ? "activos" : "historial");
  const lista = vista === "activos" ? activos : cerrados;

  return (
    <div className="vista">
      <header className="encabezado-vista">
        <h1 className="titulo-icono">
          <i className="bi bi-bag-fill" aria-hidden="true" /> Mis pedidos
        </h1>
      </header>

      <div className="segmentado" role="tablist" aria-label="Filtrar pedidos">
        {[
          { id: "activos", etiqueta: "En curso", total: activos.length },
          { id: "historial", etiqueta: "Historial", total: cerrados.length },
        ].map((opcion) => (
          <button
            key={opcion.id}
            type="button"
            role="tab"
            aria-selected={vista === opcion.id}
            className={vista === opcion.id ? "activo" : undefined}
            onClick={() => setPestana(opcion.id)}
          >
            {opcion.etiqueta}
            {opcion.total > 0 && <span className="contador">{opcion.total}</span>}
          </button>
        ))}
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}
      {cargando && !pedidos && (
        <div className="lista-esqueleto" role="status" aria-label="Cargando pedidos">
          <span />
          <span />
        </div>
      )}

      {pedidos && lista.length === 0 && (
        <EstadoVacio
          icono={vista === "activos" ? "bi-bicycle" : "bi-clock-history"}
          titulo={vista === "activos" ? "No tienes pedidos en curso" : "Aún no tienes historial"}
          texto="Pide un domicilio y aquí podrás seguirlo paso a paso."
          accion={
            <button type="button" className="btn btn-primary" onClick={onPedir}>
              <i className="bi bi-plus-lg" aria-hidden="true" /> Pedir un domicilio
            </button>
          }
        />
      )}

      <div className="lista-pedidos" role="tabpanel">
        {lista.map((pedido) => (
          <TarjetaPedido key={pedido.id} pedido={pedido} ahora={ahora} onAbrir={() => onAbrir(pedido.id)} />
        ))}
      </div>
    </div>
  );
}
