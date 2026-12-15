"use client";

// Entregas y satisfacción: confirmar con el cliente que cada entrega llegó completa y registrar
// cómo calificó el servicio.
import { useState } from "react";
import { ESTADOS } from "../../pedidos/dominio/estados";
import { fechaDeEstado } from "../../pedidos/dominio/pedido";
import { haceCuanto } from "../../pedidos/components/PiezasPedido";
import { mensajePlantilla } from "../dominio/contacto";
import { minutosDeEntrega } from "../dominio/operacion";
import { contactoCliente, contactoRepartidor, datosPlantilla } from "../dominio/personas";
import { obtenerServicioCentral } from "../servicios";
import { useAccionCentral } from "../hooks/useDatosCentral";
import { Avisos, BotonesContacto, Encabezado, Indicador, Vacio } from "./Comunes";

function Verificar({ pedido, operacion, repartidores, onListo }) {
  const [satisfaccion, setSatisfaccion] = useState(0);
  const [completo, setCompleto] = useState(true);
  const [comentario, setComentario] = useState("");
  const accion = useAccionCentral();
  const cliente = contactoCliente(pedido, operacion);
  const texto = mensajePlantilla("cliente_entregado", datosPlantilla(pedido, { cliente, repartidor: contactoRepartidor(pedido.domiciliario, repartidores) }));
  return (
    <div className="central-bloque mb-0">
      <BotonesContacto contacto={cliente} mensaje={texto} compacto onUsado={(canal) => void obtenerServicioCentral().registrarNotificacion({ pedidoId: pedido.id, destinatario: `Cliente: ${cliente.nombre}`, canal, mensaje: texto })} />
      <fieldset className="mt-2">
        <legend className="small fw-semibold mb-1">Satisfacción del cliente</legend>
        <div className="d-flex gap-1" role="radiogroup" aria-label="Satisfacción de 1 a 5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={satisfaccion === n} aria-label={`${n} de 5`} className={`btn btn-sm ${satisfaccion >= n ? "btn-warning" : "btn-outline-secondary"}`} onClick={() => setSatisfaccion(n)}>
              <i className={`bi ${satisfaccion >= n ? "bi-star-fill" : "bi-star"}`} aria-hidden="true" />
            </button>
          ))}
        </div>
      </fieldset>
      <div className="form-check mt-2">
        <input className="form-check-input" type="checkbox" id={`completo-${pedido.id}`} checked={completo} onChange={(e) => setCompleto(e.target.checked)} />
        <label className="form-check-label small" htmlFor={`completo-${pedido.id}`}>Llegó completo y en buen estado</label>
      </div>
      <input className="form-control form-control-sm mt-2" maxLength={300} placeholder="Comentario del cliente (opcional)" aria-label="Comentario del cliente" value={comentario} onChange={(e) => setComentario(e.target.value)} />
      <Avisos error={accion.error} />
      <button
        type="button"
        className="btn btn-sm btn-success mt-2"
        disabled={!satisfaccion || accion.enviando}
        onClick={async () => {
          const ok = await accion.ejecutar(() =>
            obtenerServicioCentral().actualizarOperacion(
              pedido.id,
              { entregaVerificada: { fecha: Date.now(), satisfaccion, completo, comentario: comentario.trim().slice(0, 300) } },
              `Entrega ${pedido.codigo} verificada (${satisfaccion}/5)`,
            ),
          );
          if (ok) onListo(!completo || satisfaccion <= 2);
        }}
      >
        Verificar entrega
      </button>
    </div>
  );
}

export default function CalidadCentral({ ctx }) {
  const { central, pedidos, ahora } = ctx;
  const [aviso, setAviso] = useState("");
  const ops = central.operaciones;
  const entregados = pedidos.filter((p) => p.estado === ESTADOS.ENTREGADO);
  const porVerificar = entregados.filter((p) => !ops[p.id]?.entregaVerificada);
  const verificados = entregados.filter((p) => ops[p.id]?.entregaVerificada);
  const notas = entregados.map((p) => ops[p.id]?.entregaVerificada?.satisfaccion ?? p.calificacion?.estrellas).filter(Boolean);
  const promedio = notas.length ? (notas.reduce((a, b) => a + b, 0) / notas.length).toFixed(1) : "—";
  const incompletos = verificados.filter((p) => ops[p.id].entregaVerificada.completo === false).length;

  return (
    <section>
      <Encabezado icono="bi-patch-check" titulo="Entregas y satisfacción" descripcion="Llama o escribe al cliente tras cada entrega, confirma que llegó bien y registra su calificación." />
      {aviso && <div className="alert alert-warning py-2" role="status">{aviso}</div>}
      <div className="central-indicadores">
        <Indicador icono="bi-hourglass" titulo="Por verificar" valor={porVerificar.length} tono={porVerificar.length ? "aviso" : ""} />
        <Indicador icono="bi-patch-check" titulo="Verificadas" valor={verificados.length} detalle={entregados.length ? `${Math.round((verificados.length / entregados.length) * 100)} % de las entregas` : undefined} />
        <Indicador icono="bi-star" titulo="Satisfacción" valor={promedio} detalle={`${notas.length} calificación(es), incluidas las de la app`} />
        <Indicador icono="bi-exclamation-octagon" titulo="Con problemas" valor={incompletos} detalle="Incompletas o dañadas" tono={incompletos ? "peligro" : ""} />
      </div>

      <div className="row g-3 mt-1">
        <div className="col-xl-7">
          <div className="central-panel">
            <h2 className="h6">Por verificar</h2>
            {porVerificar.length === 0 ? (
              <Vacio icono="bi-check2-all" texto="Todas las entregas están verificadas." />
            ) : (
              <ul className="list-group list-group-flush">
                {porVerificar.slice(0, 20).map((p) => (
                  <li key={p.id} className="list-group-item">
                    <div className="d-flex flex-wrap justify-content-between gap-2 mb-2">
                      <span>
                        <button type="button" className="btn btn-link p-0 fw-bold" onClick={() => ctx.abrirPedido(p.id)}>{p.codigo}</button> · {contactoCliente(p, ops[p.id]).nombre}
                        <small className="d-block texto-secundario">
                          Entregado {haceCuanto(fechaDeEstado(p, ESTADOS.ENTREGADO), ahora)} por {p.domiciliario?.nombre ?? "—"} · {minutosDeEntrega(p)} min en total
                          {p.calificacion && ` · calificó ${p.calificacion.estrellas}/5 en la app`}
                        </small>
                      </span>
                    </div>
                    <Verificar
                      pedido={p}
                      operacion={ops[p.id]}
                      repartidores={central.repartidores}
                      onListo={(problema) => setAviso(problema ? `La entrega ${p.codigo} tuvo problemas: considera registrar un reclamo desde el pedido.` : "")}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="col-xl-5">
          <div className="central-panel">
            <h2 className="h6">Últimas verificadas</h2>
            {verificados.length === 0 ? (
              <Vacio texto="Aún no hay entregas verificadas." />
            ) : (
              <ul className="list-unstyled small mb-0 central-historial">
                {verificados
                  .sort((a, b) => ops[b.id].entregaVerificada.fecha - ops[a.id].entregaVerificada.fecha)
                  .slice(0, 30)
                  .map((p) => {
                    const v = ops[p.id].entregaVerificada;
                    return (
                      <li key={p.id}>
                        <button type="button" className="btn btn-link btn-sm p-0" onClick={() => ctx.abrirPedido(p.id)}>{p.codigo}</button> · {"★".repeat(v.satisfaccion)}
                        <span className="visually-hidden">{v.satisfaccion} de 5</span>
                        {!v.completo && <span className="badge text-bg-danger ms-1">Con problemas</span>}
                        {v.comentario && <span className="d-block texto-secundario">«{v.comentario}»</span>}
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
