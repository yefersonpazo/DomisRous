"use client";

// Soporte al cliente: reclamos por retrasos, errores o cobros (con seguimiento, notas y
// compensación) y los reportes de conducta que llegan desde la app.
import { useState } from "react";
import { fechaConHoraDoce } from "../../../lib/formatoHora";
import ReportesAdmin from "../../administracion/components/ReportesAdmin";
import { haceCuanto } from "../../pedidos/components/PiezasPedido";
import { ESTADOS_RECLAMO, PRIORIDADES, TIPOS_RECLAMO, claseDe, etiquetaDe } from "../dominio/operacion";
import { obtenerServicioCentral } from "../servicios";
import { useAccionCentral } from "../hooks/useDatosCentral";
import { Avisos, BotonesContacto, Encabezado, Modal, Vacio } from "./Comunes";

const ORDEN_PRIORIDAD = { alta: 0, media: 1, baja: 2 };

function NuevoReclamo({ pedidos, onCerrar }) {
  const [datos, setDatos] = useState({ pedidoId: "", tipo: "retraso", prioridad: "media", descripcion: "", nombre: "", telefono: "", correo: "" });
  const accion = useAccionCentral();
  async function guardar(e) {
    e.preventDefault();
    const pedido = pedidos.find((p) => p.id === datos.pedidoId);
    const ok = await accion.ejecutar(() =>
      obtenerServicioCentral().crearReclamo({
        pedidoId: pedido?.id ?? null,
        codigoPedido: pedido?.codigo ?? "",
        tipo: datos.tipo,
        prioridad: datos.prioridad,
        descripcion: datos.descripcion,
        cliente: { nombre: datos.nombre || pedido?.cliente.nombre || "", telefono: datos.telefono || pedido?.entrega.telefono || "", correo: datos.correo },
      }),
    );
    if (ok) onCerrar();
  }
  const campo = (clave, etiqueta, props = {}) => (
    <div className="col-sm-4">
      <label className="form-label small" htmlFor={`reclamo-${clave}`}>{etiqueta}</label>
      <input id={`reclamo-${clave}`} className="form-control form-control-sm" value={datos[clave]} onChange={(e) => setDatos((d) => ({ ...d, [clave]: e.target.value }))} {...props} />
    </div>
  );
  return (
    <Modal
      titulo="Registrar reclamo"
      onCerrar={onCerrar}
      pie={
        <>
          <button type="button" className="btn btn-link" onClick={onCerrar}>Cancelar</button>
          <button type="submit" form="formulario-reclamo" className="btn btn-danger" disabled={accion.enviando}>Registrar</button>
        </>
      }
    >
      <form id="formulario-reclamo" onSubmit={guardar}>
        <Avisos error={accion.error} />
        <div className="row g-2">
          <div className="col-12">
            <label className="form-label small" htmlFor="reclamo-pedido">Pedido (opcional)</label>
            <select id="reclamo-pedido" className="form-select form-select-sm" value={datos.pedidoId} onChange={(e) => setDatos((d) => ({ ...d, pedidoId: e.target.value }))}>
              <option value="">Sin pedido asociado</option>
              {pedidos.slice(0, 60).map((p) => (
                <option key={p.id} value={p.id}>{p.codigo} · {p.cliente.nombre}</option>
              ))}
            </select>
          </div>
          <div className="col-sm-6">
            <label className="form-label small" htmlFor="reclamo-tipo">Tipo</label>
            <select id="reclamo-tipo" className="form-select form-select-sm" value={datos.tipo} onChange={(e) => setDatos((d) => ({ ...d, tipo: e.target.value }))}>
              {TIPOS_RECLAMO.map((t) => <option key={t.id} value={t.id}>{t.etiqueta}</option>)}
            </select>
          </div>
          <div className="col-sm-6">
            <label className="form-label small" htmlFor="reclamo-prioridad">Prioridad</label>
            <select id="reclamo-prioridad" className="form-select form-select-sm" value={datos.prioridad} onChange={(e) => setDatos((d) => ({ ...d, prioridad: e.target.value }))}>
              {PRIORIDADES.map((t) => <option key={t.id} value={t.id}>{t.etiqueta}</option>)}
            </select>
          </div>
          {campo("nombre", "Nombre del cliente", { maxLength: 80, placeholder: "Del pedido si lo dejas vacío" })}
          {campo("telefono", "Celular", { maxLength: 20, inputMode: "tel" })}
          {campo("correo", "Correo", { maxLength: 120, type: "email" })}
          <div className="col-12">
            <label className="form-label small" htmlFor="reclamo-descripcion">Qué pasó</label>
            <textarea id="reclamo-descripcion" className="form-control form-control-sm" rows={3} maxLength={1000} required value={datos.descripcion} onChange={(e) => setDatos((d) => ({ ...d, descripcion: e.target.value }))} />
          </div>
        </div>
      </form>
    </Modal>
  );
}

function DetalleReclamo({ reclamo, onCerrar, onAbrirPedido }) {
  const [nota, setNota] = useState("");
  const [compensacion, setCompensacion] = useState(reclamo.compensacion ?? "");
  const accion = useAccionCentral();
  const servicio = obtenerServicioCentral();
  const actualizar = (cambios, aviso) =>
    accion.ejecutar(async () => {
      await servicio.actualizarReclamo(reclamo.id, cambios);
      setNota("");
    }, aviso);
  return (
    <Modal titulo={`Reclamo ${reclamo.id.toUpperCase()}`} onCerrar={onCerrar}>
      <Avisos error={accion.error} aviso={accion.aviso} />
      <div className="d-flex flex-wrap gap-2 mb-2">
        <span className={`badge ${claseDe(ESTADOS_RECLAMO, reclamo.estado)}`}>{etiquetaDe(ESTADOS_RECLAMO, reclamo.estado)}</span>
        <span className={`badge ${claseDe(PRIORIDADES, reclamo.prioridad)}`}>Prioridad {etiquetaDe(PRIORIDADES, reclamo.prioridad).toLowerCase()}</span>
        <span className="badge text-bg-light border">{etiquetaDe(TIPOS_RECLAMO, reclamo.tipo)}</span>
        {reclamo.pedidoId && (
          <button type="button" className="btn btn-link btn-sm p-0" onClick={() => onAbrirPedido(reclamo.pedidoId)}>Pedido {reclamo.codigoPedido}</button>
        )}
      </div>
      <p style={{ whiteSpace: "pre-wrap" }}>{reclamo.descripcion}</p>
      <p className="small texto-secundario">Registrado {fechaConHoraDoce(reclamo.creadoEn)}{reclamo.resueltoEn && ` · resuelto ${fechaConHoraDoce(reclamo.resueltoEn)}`}</p>

      <h3 className="h6">Cliente: {reclamo.cliente?.nombre || "sin nombre"}</h3>
      <BotonesContacto
        contacto={reclamo.cliente}
        mensaje={`Hola, ${(reclamo.cliente?.nombre || "").split(" ")[0]}. Te escribimos de la central de DomisRous por tu reclamo${reclamo.codigoPedido ? ` del pedido ${reclamo.codigoPedido}` : ""}. Ya lo estamos atendiendo.`}
        asunto="Tu reclamo en DomisRous"
        onUsado={(canal) => void servicio.registrarNotificacion({ pedidoId: reclamo.pedidoId, destinatario: `Cliente: ${reclamo.cliente?.nombre ?? ""}`, canal, mensaje: "Seguimiento de reclamo" })}
      />

      <h3 className="h6 mt-3">Seguimiento</h3>
      {reclamo.notas.length === 0 ? (
        <p className="small texto-secundario">Sin notas todavía.</p>
      ) : (
        <ul className="small">
          {reclamo.notas.map((n, i) => (
            <li key={i}><span className="texto-secundario">{fechaConHoraDoce(n.fecha)}:</span> {n.texto}</li>
          ))}
        </ul>
      )}
      <label className="form-label small" htmlFor="reclamo-nota">Nueva nota</label>
      <textarea id="reclamo-nota" className="form-control form-control-sm mb-2" rows={2} maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)} />
      <label className="form-label small" htmlFor="reclamo-compensacion">Compensación ofrecida (opcional)</label>
      <input id="reclamo-compensacion" className="form-control form-control-sm mb-2" maxLength={200} placeholder="Ej.: cupón ENVIOGRATIS, reembolso de $5.000" value={compensacion} onChange={(e) => setCompensacion(e.target.value)} />
      <div className="d-flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm btn-outline-primary" disabled={accion.enviando} onClick={() => void actualizar({ nota, compensacion }, "Guardado.")}>Guardar nota</button>
        {reclamo.estado === "abierto" && (
          <button type="button" className="btn btn-sm btn-warning" disabled={accion.enviando} onClick={() => void actualizar({ estado: "en_proceso", nota, compensacion }, "En proceso.")}>Marcar en proceso</button>
        )}
        {reclamo.estado !== "resuelto" ? (
          <button type="button" className="btn btn-sm btn-success" disabled={accion.enviando} onClick={() => void actualizar({ estado: "resuelto", nota, compensacion }, "Reclamo resuelto.")}>Resolver</button>
        ) : (
          <button type="button" className="btn btn-sm btn-outline-secondary" disabled={accion.enviando} onClick={() => void actualizar({ estado: "abierto", nota }, "Reclamo reabierto.")}>Reabrir</button>
        )}
      </div>
    </Modal>
  );
}

export default function SoporteCentral({ ctx }) {
  const { central, pedidos, ahora } = ctx;
  const [pestana, setPestana] = useState("reclamos");
  const [filtro, setFiltro] = useState("abiertos");
  const [nuevo, setNuevo] = useState(false);
  const [abierto, setAbierto] = useState(null);

  const reclamos = central.reclamos
    .filter((r) => (filtro === "abiertos" ? r.estado !== "resuelto" : filtro === "resueltos" ? r.estado === "resuelto" : true))
    .sort((a, b) => ORDEN_PRIORIDAD[a.prioridad] - ORDEN_PRIORIDAD[b.prioridad] || a.creadoEn - b.creadoEn);
  const reclamo = abierto ? central.reclamos.find((r) => r.id === abierto) : null;

  return (
    <section>
      <Encabezado icono="bi-headset" titulo="Soporte y reclamos" descripcion="Retrasos, errores, productos dañados o cobros: registra, da seguimiento y resuelve.">
        <button type="button" className="btn btn-danger" onClick={() => setNuevo(true)}>
          <i className="bi bi-flag me-1" aria-hidden="true" /> Registrar reclamo
        </button>
      </Encabezado>
      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button type="button" className={`nav-link ${pestana === "reclamos" ? "active" : ""}`} onClick={() => setPestana("reclamos")}>Reclamos de clientes</button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${pestana === "reportes" ? "active" : ""}`} onClick={() => setPestana("reportes")}>Reportes de conducta (app)</button>
        </li>
      </ul>

      {pestana === "reclamos" && (
        <>
          <div className="d-flex gap-2 mb-3" role="group" aria-label="Filtrar reclamos">
            {[
              ["abiertos", "Abiertos"],
              ["resueltos", "Resueltos"],
              ["todos", "Todos"],
            ].map(([id, etiqueta]) => (
              <button key={id} type="button" className={`btn btn-sm ${filtro === id ? "btn-primary" : "btn-outline-secondary"}`} aria-pressed={filtro === id} onClick={() => setFiltro(id)}>
                {etiqueta}
              </button>
            ))}
          </div>
          {reclamos.length === 0 ? (
            <Vacio icono="bi-emoji-smile" texto="No hay reclamos en esta lista." />
          ) : (
            <ul className="list-group">
              {reclamos.map((r) => (
                <li key={r.id} className="list-group-item">
                  <button type="button" className="central-fila-boton" onClick={() => setAbierto(r.id)}>
                    <span>
                      <span className={`badge ${claseDe(PRIORIDADES, r.prioridad)} me-1`}>{etiquetaDe(PRIORIDADES, r.prioridad)}</span>
                      <span className={`badge ${claseDe(ESTADOS_RECLAMO, r.estado)} me-1`}>{etiquetaDe(ESTADOS_RECLAMO, r.estado)}</span>
                      <strong>{etiquetaDe(TIPOS_RECLAMO, r.tipo)}</strong> {r.codigoPedido && `· ${r.codigoPedido}`}
                      <small className="d-block texto-secundario">
                        {r.cliente?.nombre || "Cliente"} · {r.descripcion.slice(0, 90)} · {haceCuanto(r.creadoEn, ahora)}
                      </small>
                    </span>
                    <i className="bi bi-chevron-right" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {pestana === "reportes" && <ReportesAdmin base="/api/central" />}

      {nuevo && <NuevoReclamo pedidos={pedidos} onCerrar={() => setNuevo(false)} />}
      {reclamo && <DetalleReclamo key={reclamo.id} reclamo={reclamo} onCerrar={() => setAbierto(null)} onAbrirPedido={(id) => { setAbierto(null); ctx.abrirPedido(id); }} />}
    </section>
  );
}
