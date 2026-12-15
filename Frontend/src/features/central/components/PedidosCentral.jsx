"use client";

// Todos los pedidos (app, web, llamadas y WhatsApp) con filtros, búsqueda y alertas de tiempo.
import { useState } from "react";
import { ESTADOS, INFO_ESTADO, RECORRIDO, estaActivo } from "../../pedidos/dominio/estados";
import { claveBarrio, nombreBarrio } from "../../pedidos/dominio/geo";
import { pesos } from "../../pedidos/dominio/tarifa";
import { EstadoPedido, haceCuanto } from "../../pedidos/components/PiezasPedido";
import { alertasDePedido, canalDe, cobroDe, minutosEntre, nivelDeAlertas, preparacionDe } from "../dominio/operacion";
import { Encabezado, Vacio } from "./Comunes";

const FILTROS = [
  { id: "activos", etiqueta: "En curso" },
  { id: ESTADOS.BUSCANDO, etiqueta: "Sin repartidor" },
  { id: ESTADOS.ASIGNADO, etiqueta: "Asignados" },
  { id: ESTADOS.EN_CAMINO, etiqueta: "En camino" },
  { id: "alertas", etiqueta: "Con alerta" },
  { id: ESTADOS.ENTREGADO, etiqueta: "Entregados" },
  { id: ESTADOS.CANCELADO, etiqueta: "Cancelados" },
  { id: "todos", etiqueta: "Todos" },
];

export default function PedidosCentral({ ctx }) {
  const { pedidos, central, ahora } = ctx;
  const [filtro, setFiltro] = useState("activos");
  const [busqueda, setBusqueda] = useState("");

  const cumple = (p) => {
    if (filtro === "activos") return estaActivo(p.estado);
    if (filtro === "alertas") return alertasDePedido(p, ahora).length > 0;
    if (filtro === "todos") return true;
    return p.estado === filtro;
  };
  const buscado = claveBarrio(busqueda);
  const coincide = (p) =>
    !buscado ||
    [p.codigo, p.cliente.nombre, p.domiciliario?.nombre, p.recogida.barrio, p.entrega.barrio, p.recogida.direccion, p.entrega.direccion, p.entrega.telefono, p.descripcion]
      .filter(Boolean)
      .some((valor) => claveBarrio(valor).includes(buscado));

  const lista = pedidos.filter((p) => cumple(p) && coincide(p));
  const contar = (id) => pedidos.filter((p) => (id === "activos" ? estaActivo(p.estado) : id === "alertas" ? alertasDePedido(p, ahora).length > 0 : id === "todos" ? true : p.estado === id)).length;

  return (
    <section>
      <Encabezado icono="bi-receipt" titulo="Pedidos" descripcion="Abre un pedido para confirmarlo, asignar repartidor, hablar con las partes o cambiar su estado.">
        <button type="button" className="btn btn-primary" onClick={() => ctx.ir("nuevo")}>
          <i className="bi bi-plus-lg me-1" aria-hidden="true" /> Registrar pedido
        </button>
      </Encabezado>

      <div className="central-filtros">
        <div className="d-flex flex-wrap gap-2" role="group" aria-label="Filtrar pedidos">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`btn btn-sm ${filtro === f.id ? "btn-primary" : "btn-outline-secondary"}`}
              aria-pressed={filtro === f.id}
              onClick={() => setFiltro(f.id)}
            >
              {f.etiqueta} <span className="opacity-75">({contar(f.id)})</span>
            </button>
          ))}
        </div>
        <input
          type="search"
          className="form-control form-control-sm central-busqueda"
          placeholder="Buscar código, cliente, barrio, teléfono…"
          aria-label="Buscar pedidos"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      {lista.length === 0 ? (
        <Vacio texto="No hay pedidos con este filtro." />
      ) : (
        <div className="table-responsive central-tabla">
          <table className="table table-hover align-middle mb-0">
            <thead>
              <tr>
                <th scope="col">Pedido</th>
                <th scope="col">Estado</th>
                <th scope="col">Cliente</th>
                <th scope="col">Ruta</th>
                <th scope="col">Repartidor</th>
                <th scope="col" className="text-end">Cobro</th>
                <th scope="col">Tiempo</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((p) => {
                const op = central.operaciones[p.id];
                const alertas = alertasDePedido(p, ahora);
                const nivel = nivelDeAlertas(alertas);
                const canal = canalDe(p);
                const prep = op?.comercioId ? preparacionDe(op.preparacion) : null;
                return (
                  <tr key={p.id} className={nivel ? `central-fila-alerta ${nivel}` : ""} onClick={() => ctx.abrirPedido(p.id)}>
                    <td>
                      <button type="button" className="btn btn-link p-0 fw-bold" onClick={(e) => { e.stopPropagation(); ctx.abrirPedido(p.id); }}>
                        {p.codigo}
                      </button>
                      <small className="d-block texto-secundario">
                        <i className={`bi ${canal.icono}`} aria-hidden="true" /> {canal.etiqueta}
                        {p.origen === "central" && !op?.confirmadoEn && estaActivo(p.estado) && <span className="badge text-bg-warning ms-1">Sin confirmar</span>}
                      </small>
                    </td>
                    <td>
                      <EstadoPedido estado={p.estado} corta />
                      {prep && <span className={`badge ${prep.clase} d-block mt-1`}>{prep.corta}</span>}
                    </td>
                    <td>{p.cliente.nombre}</td>
                    <td className="small">
                      {nombreBarrio(p.recogida.barrio)} → {nombreBarrio(p.entrega.barrio)}
                    </td>
                    <td className="small">{p.domiciliario?.nombre ?? <span className="text-danger">Sin asignar</span>}</td>
                    <td className="text-end">{pesos(cobroDe(p, op))}</td>
                    <td className="small">
                      {estaActivo(p.estado) ? `${minutosEntre(p.creadoEn, ahora)} min` : haceCuanto(p.actualizadoEn, ahora)}
                      {alertas.map((a) => (
                        <span key={a.tipo} className={`d-block ${a.nivel === "critico" ? "text-danger" : "text-warning-emphasis"}`}>
                          <i className="bi bi-exclamation-triangle-fill me-1" aria-hidden="true" />
                          {a.texto}
                        </span>
                      ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="small texto-secundario mt-2">
        Recorrido: {RECORRIDO.map((e) => INFO_ESTADO[e].corta).join(" → ")}. Objetivo: asignar en 5 min y entregar en 45 min.
      </p>
    </section>
  );
}
