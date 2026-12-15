"use client";

// Tablero: cómo va la operación ahora mismo y qué necesita atención.
import { ESTADOS, estaActivo } from "../../pedidos/dominio/estados";
import { pesos } from "../../pedidos/dominio/tarifa";
import { EstadoPedido, haceCuanto } from "../../pedidos/components/PiezasPedido";
import { alertasDePedido, cargaPorRepartidor, disponibilidadDe, DISPONIBILIDAD, nivelDeAlertas, resumenOperacion } from "../dominio/operacion";
import { nombreRepartidor } from "../servicios/servicioCentral";
import { Encabezado, Indicador, Vacio } from "./Comunes";

export default function Tablero({ ctx }) {
  const { pedidos, central, ahora } = ctx;
  const ops = central.operaciones;
  const r = resumenOperacion(pedidos, ops, ahora);
  const repartidores = central.repartidores.filter((x) => x.activo !== false);
  const carga = cargaPorRepartidor(pedidos);
  const disponibles = repartidores.filter((x) => x.estado === "disponible").length;

  const conAlerta = pedidos
    .filter((p) => estaActivo(p.estado))
    .map((p) => ({ p, alertas: alertasDePedido(p, ahora) }))
    .filter((x) => x.alertas.length)
    .sort((a, b) => a.p.creadoEn - b.p.creadoEn);

  const porConfirmar = pedidos.filter((p) => estaActivo(p.estado) && ops[p.id]?.comercioId && ops[p.id]?.preparacion === "por_confirmar");
  const sinVerificar = pedidos.filter((p) => p.origen === "central" && estaActivo(p.estado) && !ops[p.id]?.confirmadoEn);
  const porVerificarEntrega = pedidos.filter((p) => p.estado === ESTADOS.ENTREGADO && !ops[p.id]?.entregaVerificada).length;
  const pagosPendientes = pedidos.filter((p) => p.estado === ESTADOS.ENTREGADO && (ops[p.id]?.estadoPago ?? "pendiente") === "pendiente").length;
  const reclamos = central.reclamos.filter((x) => x.estado !== "resuelto").length;

  const tareas = [
    { n: sinVerificar.length, texto: "pedidos registrados sin confirmar con el cliente", seccion: "pedidos", icono: "bi-clipboard-check" },
    { n: porConfirmar.length, texto: "pedidos por confirmar con el comercio", seccion: "pedidos", icono: "bi-shop" },
    { n: reclamos, texto: "reclamos abiertos", seccion: "soporte", icono: "bi-headset" },
    { n: porVerificarEntrega, texto: "entregas por verificar con el cliente", seccion: "calidad", icono: "bi-patch-check" },
    { n: pagosPendientes, texto: "pagos de entregas sin registrar", seccion: "pagos", icono: "bi-cash-stack" },
  ].filter((t) => t.n > 0);

  return (
    <section>
      <Encabezado icono="bi-speedometer2" titulo="Tablero" descripcion="La operación en este momento. Se actualiza sola.">
        <button type="button" className="btn btn-primary" onClick={() => ctx.ir("nuevo")}>
          <i className="bi bi-telephone-plus me-1" aria-hidden="true" /> Registrar pedido
        </button>
      </Encabezado>

      <div className="central-indicadores">
        <Indicador icono="bi-lightning-charge" titulo="En curso" valor={r.activos} detalle={`${r.buscando} sin repartidor · ${r.enCamino} en camino`} onClick={() => ctx.ir("pedidos")} />
        <Indicador icono="bi-exclamation-triangle" titulo="Con alerta" valor={r.conAlerta} detalle="Retrasos y pedidos sin asignar" tono={r.conAlerta ? "peligro" : ""} onClick={() => ctx.ir("pedidos")} />
        <Indicador icono="bi-person-check" titulo="Repartidores disponibles" valor={`${disponibles}/${repartidores.length}`} detalle="Activos en la central" onClick={() => ctx.ir("repartidores")} />
        <Indicador icono="bi-check2-circle" titulo="Entregados hoy" valor={r.entregadosHoy} detalle={`${r.pedidosHoy} recibidos · ${r.canceladosHoy} cancelados`} />
        <Indicador icono="bi-cash-coin" titulo="Ventas de hoy" valor={pesos(r.ventasHoy)} detalle={r.entregadosHoy ? `Ticket promedio ${pesos(r.ticketPromedio)}` : "Servicios entregados"} onClick={() => ctx.ir("reportes")} />
        <Indicador icono="bi-stopwatch" titulo="Tiempo de entrega" valor={r.minutosPromedio !== null ? `${r.minutosPromedio} min` : "—"} detalle={r.aTiempo !== null ? `${r.aTiempo} % a tiempo` : "Sin entregas hoy"} />
      </div>

      <div className="row g-3 mt-1">
        <div className="col-xl-7">
          <div className="central-panel">
            <h2 className="h6">
              <i className="bi bi-alarm me-1" aria-hidden="true" /> Requieren atención
            </h2>
            {conAlerta.length === 0 ? (
              <Vacio icono="bi-emoji-smile" texto="Todos los pedidos van dentro de los tiempos objetivo." />
            ) : (
              <ul className="list-group list-group-flush">
                {conAlerta.slice(0, 8).map(({ p, alertas }) => (
                  <li key={p.id} className={`list-group-item central-fila-alerta ${nivelDeAlertas(alertas)}`}>
                    <button type="button" className="central-fila-boton" onClick={() => ctx.abrirPedido(p.id)}>
                      <span>
                        <strong>{p.codigo}</strong> <EstadoPedido estado={p.estado} corta />
                        <small className="d-block texto-secundario">
                          {alertas.map((a) => a.texto).join(" · ")} · {p.domiciliario?.nombre ?? "sin repartidor"}
                        </small>
                      </span>
                      <i className="bi bi-chevron-right" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="central-panel mt-3">
            <h2 className="h6">
              <i className="bi bi-list-check me-1" aria-hidden="true" /> Tareas pendientes
            </h2>
            {tareas.length === 0 ? (
              <Vacio icono="bi-check2-all" texto="No hay tareas pendientes." />
            ) : (
              <ul className="list-unstyled mb-0 central-tareas">
                {tareas.map((t) => (
                  <li key={t.texto}>
                    <button type="button" className="btn btn-link p-0 text-start" onClick={() => ctx.ir(t.seccion)}>
                      <i className={`bi ${t.icono} me-2`} aria-hidden="true" />
                      <strong>{t.n}</strong> {t.texto}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="col-xl-5">
          <div className="central-panel">
            <h2 className="h6">
              <i className="bi bi-people me-1" aria-hidden="true" /> Repartidores
            </h2>
            <div className="d-flex flex-wrap gap-2 mb-2">
              {DISPONIBILIDAD.map((d) => (
                <span key={d.id} className={`badge ${d.clase}`}>
                  {d.etiqueta}: {repartidores.filter((x) => x.estado === d.id).length}
                </span>
              ))}
            </div>
            {repartidores.length === 0 ? (
              <Vacio texto="Aún no hay repartidores en la central." />
            ) : (
              <ul className="list-group list-group-flush">
                {repartidores.slice(0, 10).map((x) => (
                  <li key={x.id} className="list-group-item d-flex justify-content-between align-items-center gap-2">
                    <span>
                      {nombreRepartidor(x)}
                      <small className="d-block texto-secundario">{carga[x.id] ? `${carga[x.id]} pedido(s) en curso` : "Sin pedidos"}</small>
                    </span>
                    <span className={`badge ${disponibilidadDe(x.estado).clase}`}>{disponibilidadDe(x.estado).etiqueta}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="central-panel mt-3">
            <h2 className="h6">
              <i className="bi bi-clock-history me-1" aria-hidden="true" /> Últimos pedidos
            </h2>
            <ul className="list-group list-group-flush">
              {pedidos.slice(0, 6).map((p) => (
                <li key={p.id} className="list-group-item">
                  <button type="button" className="central-fila-boton" onClick={() => ctx.abrirPedido(p.id)}>
                    <span>
                      <strong>{p.codigo}</strong> <EstadoPedido estado={p.estado} corta />
                      <small className="d-block texto-secundario">{p.cliente.nombre} · {haceCuanto(p.creadoEn, ahora)}</small>
                    </span>
                    <i className="bi bi-chevron-right" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
