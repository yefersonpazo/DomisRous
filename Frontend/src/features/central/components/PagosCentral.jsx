"use client";

// Pagos: estado del cobro de cada entrega (efectivo, transferencia, tarjeta o Nequi/Daviplata) y
// liquidación del efectivo que recaudan los repartidores.
import { useState } from "react";
import { ESTADOS } from "../../pedidos/dominio/estados";
import { fechaDeEstado } from "../../pedidos/dominio/pedido";
import { pesos } from "../../pedidos/dominio/tarifa";
import { fechaConHoraDoce } from "../../../lib/formatoHora";
import { METODOS_PAGO, cobroDe, estadoPago, etiquetaMetodo, inicioDia } from "../dominio/operacion";
import { obtenerServicioCentral } from "../servicios";
import { useAccionCentral } from "../hooks/useDatosCentral";
import { Avisos, Encabezado, Indicador, Vacio } from "./Comunes";

const PERIODOS = [
  { id: 1, etiqueta: "Hoy" },
  { id: 7, etiqueta: "7 días" },
  { id: 30, etiqueta: "30 días" },
];

export default function PagosCentral({ ctx }) {
  const { central, pedidos, ahora } = ctx;
  const [dias, setDias] = useState(1);
  const [soloPendientes, setSoloPendientes] = useState(false);
  const accion = useAccionCentral();
  const servicio = obtenerServicioCentral();
  const ops = central.operaciones;

  const desde = inicioDia(ahora) - (dias - 1) * 86_400_000;
  const entregados = pedidos.filter((p) => p.estado === ESTADOS.ENTREGADO && (fechaDeEstado(p, ESTADOS.ENTREGADO) ?? 0) >= desde);
  const metodo = (p) => ops[p.id]?.metodoPago ?? p.pago;
  const estado = (p) => ops[p.id]?.estadoPago ?? "pendiente";
  const filas = entregados.filter((p) => !soloPendientes || estado(p) === "pendiente");

  const porMetodo = METODOS_PAGO.map((m) => ({
    ...m,
    total: entregados.filter((p) => metodo(p) === m.id && estado(p) === "pagado").reduce((s, p) => s + cobroDe(p, ops[p.id]), 0),
  }));
  const pendiente = entregados.filter((p) => estado(p) === "pendiente").reduce((s, p) => s + cobroDe(p, ops[p.id]), 0);

  // Efectivo cobrado por cada repartidor y aún no entregado a la central (todas las fechas).
  const porLiquidar = new Map();
  for (const p of pedidos) {
    if (p.estado !== ESTADOS.ENTREGADO || !p.domiciliario || metodo(p) !== "efectivo" || ops[p.id]?.liquidado) continue;
    const r = porLiquidar.get(p.domiciliario.id) ?? { nombre: p.domiciliario.nombre, total: 0, pedidos: [] };
    r.total += cobroDe(p, ops[p.id]);
    r.pedidos.push(p);
    porLiquidar.set(p.domiciliario.id, r);
  }

  async function marcarPagado(p) {
    await accion.ejecutar(() => servicio.actualizarOperacion(p.id, { estadoPago: "pagado", metodoPago: metodo(p), pagoActualizadoEn: Date.now() }, `Pago de ${p.codigo}: pagado`));
  }

  async function liquidar(id, registro) {
    if (!window.confirm(`¿Registrar que ${registro.nombre} entregó ${pesos(registro.total)} en efectivo?`)) return;
    await accion.ejecutar(async () => {
      for (const p of registro.pedidos) {
        await servicio.actualizarOperacion(p.id, { liquidado: true, liquidadoEn: Date.now(), estadoPago: "pagado", metodoPago: "efectivo" }, `Efectivo liquidado ${p.codigo}`);
      }
      await servicio.registrar("Liquidación de efectivo", `${registro.nombre}: ${pesos(registro.total)} (${registro.pedidos.length} pedidos)`);
    }, `Liquidación de ${registro.nombre} registrada.`);
  }

  return (
    <section>
      <Encabezado icono="bi-cash-stack" titulo="Pagos" descripcion="Cobros de las entregas por forma de pago y efectivo pendiente de liquidar.">
        <div className="btn-group btn-group-sm" role="group" aria-label="Periodo">
          {PERIODOS.map((p) => (
            <button key={p.id} type="button" className={`btn ${dias === p.id ? "btn-primary" : "btn-outline-secondary"}`} aria-pressed={dias === p.id} onClick={() => setDias(p.id)}>{p.etiqueta}</button>
          ))}
        </div>
      </Encabezado>
      <Avisos error={accion.error} aviso={accion.aviso} />

      <div className="central-indicadores">
        {porMetodo.map((m) => (
          <Indicador key={m.id} icono={m.icono} titulo={m.etiqueta} valor={pesos(m.total)} detalle="Pagado" />
        ))}
        <Indicador icono="bi-hourglass-split" titulo="Por cobrar" valor={pesos(pendiente)} detalle="Entregas con pago pendiente" tono={pendiente ? "aviso" : ""} />
      </div>

      <div className="row g-3 mt-1">
        <div className="col-xl-8">
          <div className="central-panel">
            <div className="d-flex justify-content-between flex-wrap gap-2 mb-2">
              <h2 className="h6 mb-0">Entregas ({filas.length})</h2>
              <div className="form-check form-switch mb-0">
                <input className="form-check-input" type="checkbox" role="switch" id="solo-pendientes" checked={soloPendientes} onChange={(e) => setSoloPendientes(e.target.checked)} />
                <label className="form-check-label small" htmlFor="solo-pendientes">Solo pendientes</label>
              </div>
            </div>
            {filas.length === 0 ? (
              <Vacio texto="No hay entregas en este periodo." />
            ) : (
              <div className="table-responsive">
                <table className="table table-sm align-middle mb-0">
                  <thead>
                    <tr>
                      <th scope="col">Pedido</th>
                      <th scope="col">Forma</th>
                      <th scope="col" className="text-end">Cobro</th>
                      <th scope="col">Estado</th>
                      <th scope="col"><span className="visually-hidden">Acciones</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filas.map((p) => {
                      const e = estadoPago(estado(p));
                      return (
                        <tr key={p.id}>
                          <td>
                            <button type="button" className="btn btn-link p-0" onClick={() => ctx.abrirPedido(p.id)}>{p.codigo}</button>
                            <small className="d-block texto-secundario">{fechaConHoraDoce(fechaDeEstado(p, ESTADOS.ENTREGADO))}</small>
                          </td>
                          <td className="small">
                            {etiquetaMetodo(metodo(p))}
                            {ops[p.id]?.referenciaPago && <span className="d-block texto-secundario">Ref. {ops[p.id].referenciaPago}</span>}
                          </td>
                          <td className="text-end">{pesos(cobroDe(p, ops[p.id]))}</td>
                          <td>
                            <span className={`badge ${e.clase}`}>{e.etiqueta}</span>
                            {ops[p.id]?.liquidado && <span className="badge text-bg-light border ms-1">Liquidado</span>}
                          </td>
                          <td className="text-end">
                            {estado(p) === "pendiente" && (
                              <button type="button" className="btn btn-sm btn-outline-success" disabled={accion.enviando} onClick={() => void marcarPagado(p)}>Pagado</button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
        <div className="col-xl-4">
          <div className="central-panel">
            <h2 className="h6"><i className="bi bi-wallet2 me-1" aria-hidden="true" /> Efectivo por liquidar</h2>
            <p className="small texto-secundario">Lo que los repartidores cobraron en efectivo y aún no entregan a la central.</p>
            {porLiquidar.size === 0 ? (
              <Vacio icono="bi-check2-all" texto="No hay efectivo pendiente." />
            ) : (
              <ul className="list-group list-group-flush">
                {[...porLiquidar.entries()].map(([id, r]) => (
                  <li key={id} className="list-group-item d-flex justify-content-between align-items-center gap-2">
                    <span>
                      {r.nombre}
                      <small className="d-block texto-secundario">{r.pedidos.length} entrega(s)</small>
                    </span>
                    <span className="text-end">
                      <strong className="d-block">{pesos(r.total)}</strong>
                      <button type="button" className="btn btn-sm btn-outline-primary mt-1" disabled={accion.enviando} onClick={() => void liquidar(id, r)}>Liquidar</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
