"use client";

// Detalle de un pedido para la central: confirmar con el cliente, coordinar con el comercio,
// asignar o reasignar repartidor, cambiar el estado, comunicarse con todos, cobrar y atender reclamos.
import { useState } from "react";
import { ACCIONES, ESTADOS, estaActivo } from "../../pedidos/dominio/estados";
import { TAMANOS, formatearDistancia, pesos } from "../../pedidos/dominio/tarifa";
import { tipoDePedido } from "../../pedidos/dominio/pedido";
import { obtenerServicioPedidos } from "../../pedidos/servicios";
import { EstadoPedido, LineaTiempo, RutaPedido, haceCuanto } from "../../pedidos/components/PiezasPedido";
import { fechaConHoraDoce } from "../../../lib/formatoHora";
import { PLANTILLAS, mensajePlantilla, plantillaPorEstado } from "../dominio/contacto";
import {
  ESTADOS_PAGO,
  METODOS_PAGO,
  PREPARACION,
  PRIORIDADES,
  TIPOS_RECLAMO,
  alertasDePedido,
  canalDe,
  cobroDe,
  sugerirRepartidores,
} from "../dominio/operacion";
import { comercioDe, contactoCliente, contactoRepartidor, datosPlantilla, repartidorParaPedido } from "../dominio/personas";
import { obtenerServicioCentral } from "../servicios";
import { useAccionCentral } from "../hooks/useDatosCentral";
import { Avisos, BotonesContacto, Modal } from "./Comunes";

/** Mensaje elegible por plantilla y editable antes de enviarlo. */
function Mensajero({ destinatario, contacto, plantillas, inicial, datos, pedidoId }) {
  const [plantilla, setPlantilla] = useState(inicial ?? plantillas[0]?.id);
  const [mensaje, setMensaje] = useState(() => mensajePlantilla(inicial ?? plantillas[0]?.id, datos));
  function elegir(id) {
    setPlantilla(id);
    setMensaje(mensajePlantilla(id, datos));
  }
  return (
    <div className="central-mensajero">
      <div className="d-flex flex-wrap gap-2 mb-2">
        <select className="form-select form-select-sm w-auto" aria-label={`Plantilla de mensaje para ${destinatario}`} value={plantilla} onChange={(e) => elegir(e.target.value)}>
          {plantillas.map((p) => (
            <option key={p.id} value={p.id}>{p.etiqueta}</option>
          ))}
        </select>
      </div>
      <textarea className="form-control form-control-sm mb-2" rows={3} maxLength={1000} aria-label={`Mensaje para ${destinatario}`} value={mensaje} onChange={(e) => setMensaje(e.target.value)} />
      <BotonesContacto
        contacto={contacto}
        mensaje={mensaje}
        asunto={`DomisRous · pedido ${datos.codigo}`}
        etiqueta={contacto?.nombre}
        onUsado={(canal) =>
          void obtenerServicioCentral().registrarNotificacion({ pedidoId, destinatario: `${destinatario}: ${contacto?.nombre ?? ""}`, canal, mensaje: canal === "llamada" ? "(llamada)" : mensaje })
        }
      />
    </div>
  );
}

export default function DetallePedidoCentral({ pedido, ctx, onCerrar }) {
  const { central, pedidos, catalogo, ahora } = ctx;
  const op = central.operaciones[pedido.id] ?? {};
  const accion = useAccionCentral();
  const [verificacion, setVerificacion] = useState({ productos: false, direccion: false, pago: false, ...(op.verificado ?? {}) });
  const [verTodos, setVerTodos] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [pidiendoMotivo, setPidiendoMotivo] = useState(false);
  const [pago, setPago] = useState({ metodo: op.metodoPago ?? pedido.pago, estado: op.estadoPago ?? "pendiente", referencia: op.referenciaPago ?? "" });
  const [reclamo, setReclamo] = useState(null);

  const servicioPedidos = obtenerServicioPedidos();
  const servicioCentral = obtenerServicioCentral();
  const cliente = contactoCliente(pedido, op);
  const repartidor = contactoRepartidor(pedido.domiciliario, central.repartidores);
  const comercio = comercioDe(op, central.comercios);
  const datos = datosPlantilla(pedido, { cliente, repartidor, comercio, descuento: op.descuento ?? 0 });
  const alertas = alertasDePedido(pedido, ahora);
  const abierto = estaActivo(pedido.estado);
  const canal = canalDe(pedido);
  const sugeridos = abierto && pedido.estado !== ESTADOS.EN_CAMINO ? sugerirRepartidores(pedido, central.repartidores, { pedidos, catalogo }) : [];

  const anotar = (texto) => servicioCentral.registrar(texto, pedido.codigo);

  async function asignar(r) {
    const datosRepartidor = repartidorParaPedido(r);
    await accion.ejecutar(async () => {
      await servicioPedidos.asignarComoCentral(pedido.id, datosRepartidor);
      await anotar(`${pedido.domiciliario ? "Pedido reasignado" : "Pedido asignado"} a ${datosRepartidor.nombre}`);
    }, `Asignado a ${datosRepartidor.nombre}. Escríbele por WhatsApp para confirmar.`);
    setVerTodos(false);
  }

  async function cambiarEstado(tipo) {
    if (tipo === ACCIONES.CANCELAR && !motivo.trim()) {
      setPidiendoMotivo(true);
      return;
    }
    const textos = {
      [ACCIONES.RECOGER]: ["Marcado como recogido", "El pedido va en camino."],
      [ACCIONES.ENTREGAR]: ["Marcado como entregado", "Entregado. Verifica la entrega con el cliente en «Entregas y satisfacción»."],
      [ACCIONES.LIBERAR]: ["Repartidor retirado del pedido", "El pedido volvió a «sin repartidor»."],
      [ACCIONES.CANCELAR]: ["Pedido cancelado", "Pedido cancelado. Avísale al cliente."],
    };
    const ok = await accion.ejecutar(async () => {
      await servicioPedidos.accionComoCentral(pedido.id, tipo, motivo.trim());
      await anotar(`${textos[tipo][0]}${tipo === ACCIONES.CANCELAR ? `: ${motivo.trim()}` : ""}`);
    }, textos[tipo][1]);
    if (ok) {
      setMotivo("");
      setPidiendoMotivo(false);
    }
  }

  const confirmado = Boolean(op.confirmadoEn);
  const todoVerificado = verificacion.productos && verificacion.direccion && verificacion.pago;

  return (
    <Modal titulo={`Pedido ${pedido.codigo}`} onCerrar={onCerrar} tamano="xl">
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <EstadoPedido estado={pedido.estado} />
        <span className="badge text-bg-light border">
          <i className={`bi ${canal.icono} me-1`} aria-hidden="true" />
          {canal.etiqueta}
        </span>
        <span className="texto-secundario small">Recibido {haceCuanto(pedido.creadoEn, ahora)} · {fechaConHoraDoce(pedido.creadoEn)}</span>
        {alertas.map((a) => (
          <span key={a.tipo} className={`badge ${a.nivel === "critico" ? "text-bg-danger" : "text-bg-warning"}`}>
            <i className="bi bi-exclamation-triangle-fill me-1" aria-hidden="true" />
            {a.texto}
          </span>
        ))}
      </div>

      <Avisos error={accion.error} aviso={accion.aviso} />

      <div className="row g-4">
        <div className="col-lg-6">
          <section className="central-bloque">
            <h3>Qué y a dónde</h3>
            <p className="mb-1">
              <strong>{tipoDePedido(pedido.tipo).etiqueta}</strong> · {pedido.descripcion}
            </p>
            {op.productos && <p className="small mb-1" style={{ whiteSpace: "pre-wrap" }}>Productos: {op.productos}</p>}
            <p className="small texto-secundario">
              {TAMANOS[pedido.tamano]?.etiqueta} · {formatearDistancia(pedido.distanciaMetros)}
              {pedido.compra && ` · Compra por ${pesos(pedido.compra.valorEstimado)}`}
            </p>
            <RutaPedido pedido={pedido} detallada />
            {pedido.notas && <p className="small mt-2 mb-0">Notas: {pedido.notas}</p>}
          </section>

          <section className="central-bloque">
            <h3>Confirmación con el cliente</h3>
            {confirmado ? (
              <p className="text-success mb-0">
                <i className="bi bi-patch-check-fill me-1" aria-hidden="true" />
                Confirmado {fechaConHoraDoce(op.confirmadoEn)}: productos, dirección y forma de pago verificados.
              </p>
            ) : abierto ? (
              <>
                <p className="small texto-secundario">Antes de despachar, verifica con el cliente:</p>
                {[
                  ["productos", "Qué se lleva (productos, cantidades, valor de la compra)"],
                  ["direccion", "Direcciones de recogida y entrega, con referencias"],
                  ["pago", "Forma de pago y cuánto se cobra"],
                ].map(([clave, texto]) => (
                  <div className="form-check" key={clave}>
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id={`verificar-${clave}`}
                      checked={verificacion[clave]}
                      onChange={(e) => setVerificacion((v) => ({ ...v, [clave]: e.target.checked }))}
                    />
                    <label className="form-check-label" htmlFor={`verificar-${clave}`}>{texto}</label>
                  </div>
                ))}
                <button
                  type="button"
                  className="btn btn-sm btn-success mt-2"
                  disabled={!todoVerificado || accion.enviando}
                  onClick={() =>
                    accion.ejecutar(
                      () => servicioCentral.actualizarOperacion(pedido.id, { verificado: verificacion, confirmadoEn: Date.now() }, `Pedido ${pedido.codigo} confirmado con el cliente`),
                      "Pedido confirmado.",
                    )
                  }
                >
                  Marcar como confirmado
                </button>
              </>
            ) : (
              <p className="small texto-secundario mb-0">El pedido ya está cerrado.</p>
            )}
          </section>

          {comercio && (
            <section className="central-bloque">
              <h3>Comercio: {comercio.nombre}</h3>
              <div className="d-flex flex-wrap gap-2 mb-2" role="group" aria-label="Estado de la preparación">
                {PREPARACION.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`btn btn-sm ${op.preparacion === p.id ? "btn-primary" : "btn-outline-secondary"}`}
                    aria-pressed={op.preparacion === p.id}
                    disabled={!abierto || accion.enviando}
                    onClick={() => accion.ejecutar(() => servicioCentral.actualizarOperacion(pedido.id, { preparacion: p.id }, `${pedido.codigo}: ${p.etiqueta.toLowerCase()}`))}
                  >
                    {p.corta}
                  </button>
                ))}
              </div>
              <Mensajero destinatario="Comercio" contacto={comercio} plantillas={PLANTILLAS.comercio} datos={datos} pedidoId={pedido.id} />
            </section>
          )}

          <section className="central-bloque">
            <h3>Recorrido</h3>
            <LineaTiempo pedido={pedido} rol="cliente" />
          </section>
        </div>

        <div className="col-lg-6">
          <section className="central-bloque">
            <h3>Repartidor</h3>
            {repartidor ? (
              <>
                <p className="mb-1">
                  <strong>{repartidor.nombre}</strong> · <span className="texto-secundario">{pedido.domiciliario.vehiculo}</span>
                  {pedido.domiciliario.simulado && <span className="badge text-bg-light border ms-1">Demostración</span>}
                </p>
                <Mensajero
                  key={`r-${pedido.estado}-${repartidor.id}`}
                  destinatario="Repartidor"
                  contacto={repartidor}
                  plantillas={PLANTILLAS.repartidor}
                  inicial={pedido.estado === ESTADOS.ASIGNADO ? "repartidor_asignacion" : "repartidor_seguimiento"}
                  datos={datos}
                  pedidoId={pedido.id}
                />
                {pedido.estado === ESTADOS.ASIGNADO && (
                  <button type="button" className="btn btn-sm btn-outline-primary mt-2" onClick={() => setVerTodos((v) => !v)}>
                    <i className="bi bi-arrow-left-right me-1" aria-hidden="true" /> {verTodos ? "Ocultar repartidores" : "Reasignar"}
                  </button>
                )}
              </>
            ) : abierto ? (
              <p className="text-danger small mb-2">
                <i className="bi bi-exclamation-circle me-1" aria-hidden="true" />
                Sin repartidor. Sugeridos por disponibilidad, cupo, zona y cercanía a la recogida:
              </p>
            ) : (
              <p className="small texto-secundario mb-0">No tuvo repartidor.</p>
            )}

            {(abierto && !repartidor) || verTodos ? (
              sugeridos.length === 0 ? (
                <p className="small">No hay repartidores activos en la central. Agrégalos en «Repartidores».</p>
              ) : (
                <ul className="list-group mt-2">
                  {sugeridos.slice(0, verTodos ? 12 : 5).map((s) => (
                    <li key={s.repartidor.id} className={`list-group-item d-flex justify-content-between align-items-center gap-2 ${s.apto ? "" : "opacity-75"}`}>
                      <span>
                        <strong>{repartidorParaPedido(s.repartidor).nombre}</strong>
                        <small className="d-block texto-secundario">
                          {s.motivos.join(" · ")}
                          {s.metros !== null && ` · ${formatearDistancia(s.metros)} de la recogida`}
                        </small>
                      </span>
                      <button
                        type="button"
                        className={`btn btn-sm ${s.apto ? "btn-primary" : "btn-outline-secondary"}`}
                        disabled={accion.enviando || s.repartidor.id === pedido.domiciliario?.id}
                        onClick={() => void asignar(s.repartidor)}
                      >
                        Asignar
                      </button>
                    </li>
                  ))}
                </ul>
              )
            ) : null}
          </section>

          {abierto && (
            <section className="central-bloque">
              <h3>Estado del pedido</h3>
              <p className="small texto-secundario">Úsalo con lo que te reporte el repartidor o el cliente.</p>
              <div className="d-flex flex-wrap gap-2">
                {pedido.estado === ESTADOS.ASIGNADO && (
                  <>
                    <button type="button" className="btn btn-sm btn-primary" disabled={accion.enviando} onClick={() => void cambiarEstado(ACCIONES.RECOGER)}>
                      <i className="bi bi-box-arrow-up me-1" aria-hidden="true" /> Recogido
                    </button>
                    <button type="button" className="btn btn-sm btn-outline-secondary" disabled={accion.enviando} onClick={() => void cambiarEstado(ACCIONES.LIBERAR)}>
                      Quitar repartidor
                    </button>
                  </>
                )}
                {pedido.estado === ESTADOS.EN_CAMINO && (
                  <button type="button" className="btn btn-sm btn-success" disabled={accion.enviando} onClick={() => void cambiarEstado(ACCIONES.ENTREGAR)}>
                    <i className="bi bi-check2-circle me-1" aria-hidden="true" /> Entregado
                  </button>
                )}
                <button type="button" className="btn btn-sm btn-outline-danger" disabled={accion.enviando} onClick={() => void cambiarEstado(ACCIONES.CANCELAR)}>
                  Cancelar pedido
                </button>
              </div>
              {pidiendoMotivo && (
                <div className="mt-2">
                  <label className="form-label small" htmlFor="motivo-cancelacion">Motivo de la cancelación (obligatorio)</label>
                  <div className="input-group input-group-sm">
                    <input id="motivo-cancelacion" className="form-control" maxLength={200} value={motivo} onChange={(e) => setMotivo(e.target.value)} autoFocus />
                    <button type="button" className="btn btn-danger" disabled={!motivo.trim() || accion.enviando} onClick={() => void cambiarEstado(ACCIONES.CANCELAR)}>
                      Confirmar
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          <section className="central-bloque">
            <h3>Cliente: {cliente.nombre}</h3>
            {cliente.origen === "entrega" && <p className="small texto-secundario mb-2">Pedido de la app: se usa el celular de contacto de la entrega.</p>}
            <Mensajero key={`c-${pedido.estado}-${alertas.length > 0}-${repartidor?.id ?? ""}`} destinatario="Cliente" contacto={cliente} plantillas={PLANTILLAS.cliente} inicial={alertas.length ? "cliente_retraso" : plantillaPorEstado(pedido.estado)} datos={datos} pedidoId={pedido.id} />
          </section>

          <section className="central-bloque">
            <h3>Cobro y pago</h3>
            <dl className="row small mb-2">
              <dt className="col-7">Servicio</dt>
              <dd className="col-5 text-end">{pesos(pedido.tarifa.total)}</dd>
              {pedido.compra && (
                <>
                  <dt className="col-7">Compra (reembolso al repartidor)</dt>
                  <dd className="col-5 text-end">{pesos(pedido.compra.valorEstimado)}</dd>
                </>
              )}
              {op.descuento > 0 && (
                <>
                  <dt className="col-7">Cupón {op.cupon}</dt>
                  <dd className="col-5 text-end text-success">− {pesos(op.descuento)}</dd>
                </>
              )}
              <dt className="col-7">Total a cobrar</dt>
              <dd className="col-5 text-end fw-bold">{pesos(cobroDe(pedido, op))}</dd>
            </dl>
            <div className="row g-2">
              <div className="col-sm-6">
                <label className="form-label small" htmlFor="pago-metodo">Forma de pago</label>
                <select id="pago-metodo" className="form-select form-select-sm" value={pago.metodo} onChange={(e) => setPago((p) => ({ ...p, metodo: e.target.value }))}>
                  {METODOS_PAGO.map((m) => (
                    <option key={m.id} value={m.id}>{m.etiqueta}</option>
                  ))}
                </select>
              </div>
              <div className="col-sm-6">
                <label className="form-label small" htmlFor="pago-estado">Estado del pago</label>
                <select id="pago-estado" className="form-select form-select-sm" value={pago.estado} onChange={(e) => setPago((p) => ({ ...p, estado: e.target.value }))}>
                  {ESTADOS_PAGO.map((m) => (
                    <option key={m.id} value={m.id}>{m.etiqueta}</option>
                  ))}
                </select>
              </div>
              <div className="col-12">
                <label className="form-label small" htmlFor="pago-referencia">Referencia (transferencia, voucher…)</label>
                <input id="pago-referencia" className="form-control form-control-sm" maxLength={60} value={pago.referencia} onChange={(e) => setPago((p) => ({ ...p, referencia: e.target.value }))} />
              </div>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-outline-primary mt-2"
              disabled={accion.enviando}
              onClick={() =>
                accion.ejecutar(
                  () =>
                    servicioCentral.actualizarOperacion(
                      pedido.id,
                      { metodoPago: pago.metodo, estadoPago: pago.estado, referenciaPago: pago.referencia.trim(), pagoActualizadoEn: Date.now() },
                      `Pago de ${pedido.codigo}: ${pago.estado}`,
                    ),
                  "Pago guardado.",
                )
              }
            >
              Guardar pago
            </button>
          </section>

          <section className="central-bloque">
            <h3>Reclamos</h3>
            {central.reclamos.filter((r) => r.pedidoId === pedido.id).map((r) => (
              <p key={r.id} className="small mb-1">
                <span className={`badge ${r.estado === "resuelto" ? "text-bg-success" : "text-bg-danger"} me-1`}>{r.estado === "resuelto" ? "Resuelto" : "Abierto"}</span>
                {TIPOS_RECLAMO.find((t) => t.id === r.tipo)?.etiqueta}: {r.descripcion.slice(0, 80)}
              </p>
            ))}
            {reclamo ? (
              <form
                className="mt-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await accion.ejecutar(
                    () => servicioCentral.crearReclamo({ ...reclamo, pedidoId: pedido.id, codigoPedido: pedido.codigo, cliente }),
                    "Reclamo registrado. Síguelo en «Soporte y reclamos».",
                  );
                  if (ok) setReclamo(null);
                }}
              >
                <div className="row g-2">
                  <div className="col-sm-7">
                    <select className="form-select form-select-sm" aria-label="Tipo de reclamo" value={reclamo.tipo} onChange={(e) => setReclamo((r) => ({ ...r, tipo: e.target.value }))}>
                      {TIPOS_RECLAMO.map((t) => (
                        <option key={t.id} value={t.id}>{t.etiqueta}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-sm-5">
                    <select className="form-select form-select-sm" aria-label="Prioridad" value={reclamo.prioridad} onChange={(e) => setReclamo((r) => ({ ...r, prioridad: e.target.value }))}>
                      {PRIORIDADES.map((t) => (
                        <option key={t.id} value={t.id}>Prioridad {t.etiqueta.toLowerCase()}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-12">
                    <textarea className="form-control form-control-sm" rows={2} maxLength={1000} required placeholder="¿Qué pasó?" aria-label="Descripción del reclamo" value={reclamo.descripcion} onChange={(e) => setReclamo((r) => ({ ...r, descripcion: e.target.value }))} />
                  </div>
                </div>
                <div className="d-flex gap-2 mt-2">
                  <button type="submit" className="btn btn-sm btn-danger" disabled={accion.enviando}>Registrar reclamo</button>
                  <button type="button" className="btn btn-sm btn-link" onClick={() => setReclamo(null)}>Cancelar</button>
                </div>
              </form>
            ) : (
              <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setReclamo({ tipo: alertas.length ? "retraso" : "error_pedido", prioridad: "media", descripcion: "" })}>
                <i className="bi bi-flag me-1" aria-hidden="true" /> Registrar reclamo
              </button>
            )}
          </section>
        </div>
      </div>
    </Modal>
  );
}
