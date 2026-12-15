"use client";

// Notificaciones: avisos de estado pendientes por enviar a los clientes, mensajes libres a
// cualquier persona o comercio y el historial de lo enviado.
import { useState } from "react";
import { INFO_ESTADO } from "../../pedidos/dominio/estados";
import { fechaConHoraDoce } from "../../../lib/formatoHora";
import { mensajePlantilla, plantillaPorEstado } from "../dominio/contacto";
import { comercioDe, contactoCliente, contactoRepartidor, datosPlantilla } from "../dominio/personas";
import { nombreRepartidor } from "../servicios/servicioCentral";
import { obtenerServicioCentral } from "../servicios";
import { BotonesContacto, Encabezado, Vacio } from "./Comunes";

const ETIQUETA_CANAL = { whatsapp: "WhatsApp", llamada: "Llamada", sms: "SMS", correo: "Correo", manual: "Marcado a mano" };
const DOS_HORAS = 2 * 60 * 60 * 1000;

export default function NotificacionesCentral({ ctx }) {
  const { central, pedidos, ahora } = ctx;
  const servicio = obtenerServicioCentral();
  const [tipo, setTipo] = useState("repartidores");
  const [idDestino, setIdDestino] = useState("");
  const [mensaje, setMensaje] = useState("");

  // Un aviso está pendiente si el pedido cambió de estado después del último mensaje al cliente.
  const pendientes = pedidos
    .filter((p) => ahora - p.actualizadoEn < DOS_HORAS && !p.cliente.simulado)
    .filter((p) => {
      const ultimo = central.notificaciones.filter((n) => n.pedidoId === p.id && n.destinatario.startsWith("Cliente")).at(-1);
      return !ultimo || ultimo.fecha < p.actualizadoEn;
    });

  const destinos = {
    repartidores: central.repartidores.map((r) => ({ id: r.id, nombre: nombreRepartidor(r), telefono: r.telefono, correo: r.correo })),
    clientes: central.clientes.map((c) => ({ id: c.id, nombre: c.nombre, telefono: c.telefono, correo: c.correo })),
    comercios: central.comercios.map((c) => ({ id: c.id, nombre: c.nombre, telefono: c.telefono, correo: c.correo })),
  };
  const destino = destinos[tipo].find((d) => d.id === idDestino) ?? null;
  const disponibles = central.repartidores.filter((r) => r.estado === "disponible" && r.activo !== false);

  const registrar = (destinatario, canal, texto, pedidoId = null) => void servicio.registrarNotificacion({ pedidoId, destinatario, canal, mensaje: texto });

  return (
    <section>
      <Encabezado icono="bi-bell" titulo="Notificaciones" descripcion="Los botones abren WhatsApp, el marcador, los SMS o el correo con el mensaje listo; queda constancia aquí." />

      <div className="row g-3">
        <div className="col-xl-7">
          <div className="central-panel">
            <h2 className="h6"><i className="bi bi-megaphone me-1" aria-hidden="true" /> Avisos de estado por enviar ({pendientes.length})</h2>
            <p className="small texto-secundario">Pedidos que cambiaron de estado y cuyo cliente aún no ha recibido aviso. Los clientes de la app también ven el estado en la aplicación.</p>
            {pendientes.length === 0 ? (
              <Vacio icono="bi-check2-all" texto="Todos los clientes están al día." />
            ) : (
              <ul className="list-group list-group-flush">
                {pendientes.map((p) => {
                  const op = central.operaciones[p.id];
                  const cliente = contactoCliente(p, op);
                  const texto = mensajePlantilla(
                    plantillaPorEstado(p.estado),
                    datosPlantilla(p, { cliente, repartidor: contactoRepartidor(p.domiciliario, central.repartidores), comercio: comercioDe(op, central.comercios), descuento: op?.descuento ?? 0 }),
                  );
                  return (
                    <li key={p.id} className="list-group-item">
                      <div className="d-flex flex-wrap justify-content-between gap-2 mb-1">
                        <span>
                          <button type="button" className="btn btn-link p-0 fw-bold" onClick={() => ctx.abrirPedido(p.id)}>{p.codigo}</button> · {cliente.nombre} ·{" "}
                          <span className="texto-secundario">{INFO_ESTADO[p.estado].corta}</span>
                        </span>
                        <button type="button" className="btn btn-sm btn-link" onClick={() => registrar(`Cliente: ${cliente.nombre}`, "manual", texto, p.id)}>
                          Marcar como avisado
                        </button>
                      </div>
                      <p className="small mb-1 fst-italic">{texto}</p>
                      <BotonesContacto contacto={cliente} mensaje={texto} compacto onUsado={(canal) => registrar(`Cliente: ${cliente.nombre}`, canal, texto, p.id)} />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="central-panel mt-3">
            <h2 className="h6"><i className="bi bi-broadcast me-1" aria-hidden="true" /> Llamar a repartidores disponibles ({disponibles.length})</h2>
            {disponibles.length === 0 ? (
              <Vacio texto="No hay repartidores disponibles ahora." />
            ) : (
              <ul className="list-group list-group-flush">
                {disponibles.map((r) => {
                  const nombre = nombreRepartidor(r);
                  const texto = `Hola, ${nombre.split(" ")[0]}. Central de DomisRous: hay pedidos esperando repartidor. ¿Puedes tomar uno?`;
                  return (
                    <li key={r.id} className="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2">
                      <span>{nombre}</span>
                      <BotonesContacto contacto={{ nombre, telefono: r.telefono, correo: r.correo }} mensaje={texto} compacto onUsado={(canal) => registrar(`Repartidor: ${nombre}`, canal, texto)} />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <div className="col-xl-5">
          <div className="central-panel">
            <h2 className="h6"><i className="bi bi-pencil-square me-1" aria-hidden="true" /> Mensaje libre</h2>
            <div className="row g-2">
              <div className="col-sm-5">
                <label className="form-label small" htmlFor="notif-tipo">Para</label>
                <select id="notif-tipo" className="form-select form-select-sm" value={tipo} onChange={(e) => { setTipo(e.target.value); setIdDestino(""); }}>
                  <option value="repartidores">Repartidor</option>
                  <option value="clientes">Cliente</option>
                  <option value="comercios">Comercio</option>
                </select>
              </div>
              <div className="col-sm-7">
                <label className="form-label small" htmlFor="notif-destino">Quién</label>
                <select id="notif-destino" className="form-select form-select-sm" value={idDestino} onChange={(e) => setIdDestino(e.target.value)}>
                  <option value="">Elige…</option>
                  {destinos[tipo].map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
                </select>
              </div>
              <div className="col-12">
                <label className="form-label small" htmlFor="notif-mensaje">Mensaje</label>
                <textarea id="notif-mensaje" className="form-control form-control-sm" rows={4} maxLength={1000} value={mensaje} onChange={(e) => setMensaje(e.target.value)} />
              </div>
            </div>
            {destino ? (
              <div className="mt-2">
                <BotonesContacto contacto={destino} mensaje={mensaje} onUsado={(canal) => registrar(`${tipo === "repartidores" ? "Repartidor" : tipo === "clientes" ? "Cliente" : "Comercio"}: ${destino.nombre}`, canal, mensaje)} />
              </div>
            ) : (
              <p className="small texto-secundario mt-2 mb-0">Elige el destinatario para ver las opciones.</p>
            )}
          </div>

          <div className="central-panel mt-3">
            <h2 className="h6"><i className="bi bi-clock-history me-1" aria-hidden="true" /> Enviadas</h2>
            {central.notificaciones.length === 0 ? (
              <Vacio texto="Todavía no se ha enviado nada." />
            ) : (
              <ul className="list-unstyled small mb-0 central-historial">
                {[...central.notificaciones].reverse().slice(0, 60).map((n) => (
                  <li key={n.id}>
                    <strong>{ETIQUETA_CANAL[n.canal] ?? n.canal}</strong> · {n.destinatario}
                    <span className="texto-secundario"> · {fechaConHoraDoce(n.fecha)}</span>
                    {n.mensaje && n.mensaje !== "(llamada)" && <span className="d-block texto-secundario text-truncate">{n.mensaje}</span>}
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
