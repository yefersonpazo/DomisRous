"use client";

// Clientes y comercios: alta, edición, bloqueo y contacto directo.
import { useMemo, useState } from "react";
import { estaActivo } from "../../pedidos/dominio/estados";
import { claveBarrio, nombreBarrio } from "../../pedidos/dominio/geo";
import SelectorBarrio from "../../pedidos/components/SelectorBarrio";
import { celularInternacional } from "../dominio/contacto";
import { obtenerServicioCentral } from "../servicios";
import { useAccionCentral } from "../hooks/useDatosCentral";
import { Avisos, BotonesContacto, Encabezado, Modal, Vacio } from "./Comunes";

const CAMPOS = {
  clientes: [
    { clave: "nombre", etiqueta: "Nombre", max: 80 },
    { clave: "telefono", etiqueta: "Celular", max: 20, tel: true },
    { clave: "correo", etiqueta: "Correo (opcional)", max: 120, tipo: "email" },
    { clave: "barrio", etiqueta: "Barrio habitual", barrio: true },
    { clave: "direccion", etiqueta: "Dirección habitual", max: 120 },
    { clave: "notas", etiqueta: "Notas internas", max: 300, largo: true },
  ],
  comercios: [
    { clave: "nombre", etiqueta: "Nombre del comercio", max: 80 },
    { clave: "categoria", etiqueta: "Categoría (restaurante, droguería…)", max: 40 },
    { clave: "contacto", etiqueta: "Persona de contacto", max: 60 },
    { clave: "telefono", etiqueta: "Teléfono o celular", max: 20, tel: true },
    { clave: "correo", etiqueta: "Correo (opcional)", max: 120, tipo: "email" },
    { clave: "barrio", etiqueta: "Barrio", barrio: true },
    { clave: "direccion", etiqueta: "Dirección", max: 120 },
  ],
};

function Formulario({ lista, inicial, barrios, onCerrar }) {
  const [datos, setDatos] = useState(() => ({ activo: true, bloqueado: false, ...Object.fromEntries(CAMPOS[lista].map((c) => [c.clave, ""])), ...inicial }));
  const accion = useAccionCentral();
  const servicio = obtenerServicioCentral();

  async function guardar(e) {
    e.preventDefault();
    const metodo = lista === "clientes" ? servicio.guardarCliente : servicio.guardarComercio;
    if (await accion.ejecutar(() => metodo(datos), "Guardado.")) onCerrar();
  }

  return (
    <Modal
      titulo={`${inicial?.id ? "Editar" : "Agregar"} ${lista === "clientes" ? "cliente" : "comercio"}`}
      onCerrar={onCerrar}
      pie={
        <>
          <button type="button" className="btn btn-link" onClick={onCerrar}>Cancelar</button>
          <button type="submit" form="formulario-usuario" className="btn btn-primary" disabled={accion.enviando}>Guardar</button>
        </>
      }
    >
      <form id="formulario-usuario" onSubmit={guardar} noValidate>
        <Avisos error={accion.error} />
        <div className="row g-2">
          {CAMPOS[lista].map((c) => (
            <div key={c.clave} className={c.largo ? "col-12" : "col-sm-6"}>
              {c.barrio ? (
                <SelectorBarrio id={`usuario-${c.clave}`} etiqueta={c.etiqueta} valor={datos[c.clave]} barrios={barrios} onCambiar={(v) => setDatos((d) => ({ ...d, [c.clave]: v }))} />
              ) : (
                <>
                  <label className="form-label small" htmlFor={`usuario-${c.clave}`}>{c.etiqueta}</label>
                  {c.largo ? (
                    <textarea id={`usuario-${c.clave}`} className="form-control form-control-sm" rows={2} maxLength={c.max} value={datos[c.clave]} onChange={(e) => setDatos((d) => ({ ...d, [c.clave]: e.target.value }))} />
                  ) : (
                    <input
                      id={`usuario-${c.clave}`}
                      className="form-control form-control-sm"
                      type={c.tipo ?? "text"}
                      inputMode={c.tel ? "tel" : undefined}
                      maxLength={c.max}
                      value={datos[c.clave]}
                      onChange={(e) => setDatos((d) => ({ ...d, [c.clave]: e.target.value }))}
                    />
                  )}
                </>
              )}
            </div>
          ))}
          {lista === "comercios" ? (
            <div className="col-12 form-check ms-1">
              <input className="form-check-input" type="checkbox" id="usuario-activo" checked={datos.activo !== false} onChange={(e) => setDatos((d) => ({ ...d, activo: e.target.checked }))} />
              <label className="form-check-label small" htmlFor="usuario-activo">Activo (aparece al registrar pedidos)</label>
            </div>
          ) : (
            <div className="col-12 form-check ms-1">
              <input className="form-check-input" type="checkbox" id="usuario-bloqueado" checked={Boolean(datos.bloqueado)} onChange={(e) => setDatos((d) => ({ ...d, bloqueado: e.target.checked }))} />
              <label className="form-check-label small" htmlFor="usuario-bloqueado">Bloqueado (no se le registran pedidos)</label>
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}

export default function UsuariosCentral({ ctx }) {
  const { central, pedidos, catalogo } = ctx;
  const [lista, setLista] = useState("clientes");
  const [formulario, setFormulario] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const accion = useAccionCentral();
  const barrios = useMemo(() => Object.keys(catalogo ?? {}).sort(), [catalogo]);

  const ops = central.operaciones;
  const pedidosDeCliente = (c) => {
    const tel = celularInternacional(c.telefono);
    return pedidos.filter((p) => p.cliente.id === c.id || (tel && celularInternacional(ops[p.id]?.cliente?.telefono ?? p.entrega.telefono) === tel));
  };
  const pedidosDeComercio = (c) => pedidos.filter((p) => ops[p.id]?.comercioId === c.id);

  const buscado = claveBarrio(busqueda);
  const filas = central[lista].filter((x) => !buscado || [x.nombre, x.telefono, x.correo, x.barrio, x.categoria].some((v) => v && claveBarrio(v).includes(buscado)));

  return (
    <section>
      <Encabezado icono="bi-shop" titulo="Clientes y comercios" descripcion="Los repartidores están en su propia sección.">
        <button type="button" className="btn btn-primary" onClick={() => setFormulario({})}>
          <i className="bi bi-plus-lg me-1" aria-hidden="true" /> Agregar {lista === "clientes" ? "cliente" : "comercio"}
        </button>
      </Encabezado>
      <ul className="nav nav-tabs mb-3">
        {[
          ["clientes", "Clientes", "bi-person"],
          ["comercios", "Comercios", "bi-shop"],
        ].map(([id, etiqueta, icono]) => (
          <li className="nav-item" key={id}>
            <button type="button" className={`nav-link ${lista === id ? "active" : ""}`} aria-current={lista === id ? "page" : undefined} onClick={() => setLista(id)}>
              <i className={`bi ${icono} me-1`} aria-hidden="true" /> {etiqueta} ({central[id].length})
            </button>
          </li>
        ))}
      </ul>
      <Avisos error={accion.error} aviso={accion.aviso} />
      <input type="search" className="form-control form-control-sm central-busqueda mb-3" placeholder="Buscar…" aria-label={`Buscar ${lista}`} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />

      {filas.length === 0 ? (
        <Vacio texto={`No hay ${lista} con ese criterio.`} />
      ) : (
        <div className="central-tarjetas">
          {filas.map((x) => {
            const suyos = lista === "clientes" ? pedidosDeCliente(x) : pedidosDeComercio(x);
            const abiertos = suyos.filter((p) => estaActivo(p.estado));
            return (
              <article key={x.id} className={`central-tarjeta ${x.bloqueado || x.activo === false ? "inactiva" : ""}`}>
                <header className="d-flex justify-content-between gap-2">
                  <div>
                    <h3 className="h6 mb-0">{x.nombre}</h3>
                    <small className="texto-secundario">
                      {[x.categoria, x.contacto, x.barrio && nombreBarrio(x.barrio), x.direccion].filter(Boolean).join(" · ") || "Sin dirección"}
                    </small>
                  </div>
                  {x.bloqueado && <span className="badge text-bg-danger align-self-start">Bloqueado</span>}
                  {x.activo === false && <span className="badge text-bg-secondary align-self-start">Inactivo</span>}
                </header>
                <p className="small mb-2">
                  {suyos.length} pedido(s){abiertos.length ? ` · ${abiertos.length} en curso` : ""}
                  {abiertos[0] && (
                    <button type="button" className="btn btn-link btn-sm p-0 ms-2" onClick={() => ctx.abrirPedido(abiertos[0].id)}>Ver {abiertos[0].codigo}</button>
                  )}
                </p>
                {x.notas && <p className="small fst-italic mb-2">{x.notas}</p>}
                <BotonesContacto contacto={x} mensaje={`Hola, ${x.contacto || x.nombre.split(" ")[0]}. Te escribimos de la central de DomisRous.`} />
                <footer className="d-flex gap-2 mt-2">
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setFormulario(x)}>Editar</button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    onClick={() => {
                      if (window.confirm(`¿Eliminar a ${x.nombre}? Sus pedidos no se borran.`)) void accion.ejecutar(() => obtenerServicioCentral().eliminar(lista, x.id), "Eliminado.");
                    }}
                  >
                    Eliminar
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      )}
      {formulario && <Formulario key={formulario.id ?? "nuevo"} lista={lista} inicial={formulario} barrios={barrios} onCerrar={() => setFormulario(null)} />}
    </section>
  );
}
