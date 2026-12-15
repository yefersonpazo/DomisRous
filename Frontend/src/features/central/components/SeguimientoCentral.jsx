"use client";

// Seguimiento en tiempo real: mapa con todos los pedidos abiertos y dónde va cada repartidor.
import dynamic from "next/dynamic";
import { useState } from "react";
import { ESTADOS, estaActivo } from "../../pedidos/dominio/estados";
import { coordenadaDeBarrio, interpolar, nombreBarrio } from "../../pedidos/dominio/geo";
import { fechaDeEstado } from "../../pedidos/dominio/pedido";
import { posicionDomiciliario } from "../../pedidos/dominio/simulacion";
import { minutosEstimados } from "../../pedidos/dominio/tarifa";
import { EstadoPedido } from "../../pedidos/components/PiezasPedido";
import { alertasDePedido, minutosEntre, nivelDeAlertas } from "../dominio/operacion";
import { Encabezado, Vacio } from "./Comunes";

const MapaOperacion = dynamic(() => import("./MapaOperacion"), {
  ssr: false,
  loading: () => <div className="mapa-pedido mapa-cargando" style={{ height: 520 }} role="status">Cargando mapa…</div>,
});

/**
 * Dónde va el repartidor. Los de demostración se mueven solos; para el resto, mientras no haya GPS
 * (fase 3), se estima según el tiempo que lleva en camino.
 */
export function posicionRepartidor(pedido, ahora, a, b) {
  if (!pedido.domiciliario || !a || !b) return { coord: null, estimada: false };
  if (pedido.domiciliario.simulado) return { coord: posicionDomiciliario(pedido, ahora, a, b), estimada: false };
  if (pedido.estado === ESTADOS.EN_CAMINO) {
    const desde = fechaDeEstado(pedido, ESTADOS.EN_CAMINO) ?? pedido.actualizadoEn;
    return { coord: interpolar(a, b, (ahora - desde) / (minutosEstimados(pedido.distanciaMetros) * 60_000)), estimada: true };
  }
  return { coord: null, estimada: false };
}

export default function SeguimientoCentral({ ctx }) {
  const { pedidos, catalogo, ahora } = ctx;
  const [soloAlertas, setSoloAlertas] = useState(false);
  const activos = pedidos
    .filter((p) => estaActivo(p.estado))
    .filter((p) => !soloAlertas || alertasDePedido(p, ahora).length > 0)
    .sort((a, b) => a.creadoEn - b.creadoEn);

  const marcas = activos.map((p) => {
    const a = coordenadaDeBarrio(p.recogida.barrio, catalogo);
    const b = coordenadaDeBarrio(p.entrega.barrio, catalogo);
    const posicion = posicionRepartidor(p, ahora, a, b);
    return { id: p.id, codigo: p.codigo, estado: p.estado, a, b, repartidor: posicion.coord, estimada: posicion.estimada, nombreRepartidor: p.domiciliario?.nombre };
  });

  return (
    <section>
      <Encabezado icono="bi-geo-alt" titulo="Seguimiento en vivo" descripcion="Pedidos abiertos en el mapa. Toca un pedido o una marca para abrirlo.">
        <div className="form-check form-switch mb-0">
          <input className="form-check-input" type="checkbox" role="switch" id="solo-alertas" checked={soloAlertas} onChange={(e) => setSoloAlertas(e.target.checked)} />
          <label className="form-check-label" htmlFor="solo-alertas">Solo con alerta</label>
        </div>
      </Encabezado>

      <div className="row g-3">
        <div className="col-xl-8">
          <MapaOperacion pedidos={marcas} onSeleccionar={ctx.abrirPedido} encuadrar={soloAlertas ? "alertas" : "todos"} />
          <p className="small texto-secundario mt-2 mb-0">
            <span className="mapa-leyenda recogida">A</span> recogida · <span className="mapa-leyenda entrega">B</span> entrega ·{" "}
            <i className="bi bi-scooter" aria-hidden="true" /> repartidor. Mientras no haya GPS en la app (fase 3), la posición de los repartidores reales en camino es estimada por el tiempo.
          </p>
        </div>
        <div className="col-xl-4">
          <div className="central-panel central-lista-mapa">
            <h2 className="h6">{activos.length} pedido(s) en curso</h2>
            {activos.length === 0 ? (
              <Vacio icono="bi-map" texto="No hay pedidos en curso." />
            ) : (
              <ul className="list-group list-group-flush">
                {activos.map((p) => {
                  const alertas = alertasDePedido(p, ahora);
                  const marca = marcas.find((m) => m.id === p.id);
                  return (
                    <li key={p.id} className={`list-group-item central-fila-alerta ${nivelDeAlertas(alertas) ?? ""}`}>
                      <button type="button" className="central-fila-boton" onClick={() => ctx.abrirPedido(p.id)}>
                        <span>
                          <strong>{p.codigo}</strong> <EstadoPedido estado={p.estado} corta />
                          <small className="d-block">{nombreBarrio(p.recogida.barrio)} → {nombreBarrio(p.entrega.barrio)}</small>
                          <small className="d-block texto-secundario">
                            {p.domiciliario?.nombre ?? "Sin repartidor"} · {minutosEntre(p.creadoEn, ahora)} min
                            {marca?.estimada && " · posición estimada"}
                            {!marca?.a || !marca?.b ? " · barrio sin coordenadas" : ""}
                          </small>
                          {alertas.map((a) => (
                            <small key={a.tipo} className="d-block text-danger">{a.texto}</small>
                          ))}
                        </span>
                        <i className="bi bi-chevron-right" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
