"use client";

// Promociones: cupones de descuento sobre el servicio (porcentaje, valor fijo o envío gratis),
// con vigencia, mínimo y límite de usos. Se aplican al registrar un pedido en la central.
import { useState } from "react";
import { pesos } from "../../pedidos/dominio/tarifa";
import { TIPOS_CUPON, normalizarCodigo, validarCupon } from "../dominio/operacion";
import { obtenerServicioCentral } from "../servicios";
import { useAccionCentral } from "../hooks/useDatosCentral";
import { Avisos, Encabezado, Modal, Vacio } from "./Comunes";

const vacio = { codigo: "", descripcion: "", tipo: "porcentaje", valor: "", minimo: "", usosMaximos: "", desde: "", hasta: "", activo: true, usos: 0 };

function describir(c) {
  if (c.tipo === "porcentaje") return `${c.valor} % del envío`;
  if (c.tipo === "valor") return `${pesos(c.valor)} de descuento`;
  return "Envío gratis";
}

function FormularioCupon({ inicial, onCerrar }) {
  const [datos, setDatos] = useState({ ...vacio, ...inicial });
  const [errores, setErrores] = useState({});
  const accion = useAccionCentral();
  const cambiar = (campo, valor) => setDatos((d) => ({ ...d, [campo]: valor }));
  async function guardar(e) {
    e.preventDefault();
    const encontrados = validarCupon(datos);
    setErrores(encontrados);
    if (Object.keys(encontrados).length) return;
    if (await accion.ejecutar(() => obtenerServicioCentral().guardarCupon(datos), "Cupón guardado.")) onCerrar();
  }
  const campo = (clave, etiqueta, props = {}) => (
    <div className="col-sm-6">
      <label className="form-label small" htmlFor={`cupon-${clave}`}>{etiqueta}</label>
      <input id={`cupon-${clave}`} className={`form-control form-control-sm ${errores[clave] ? "is-invalid" : ""}`} value={datos[clave]} onChange={(e) => cambiar(clave, e.target.value)} {...props} />
      {errores[clave] && <div className="invalid-feedback">{errores[clave]}</div>}
    </div>
  );
  return (
    <Modal
      titulo={inicial?.id ? `Editar ${inicial.codigo}` : "Nuevo cupón"}
      onCerrar={onCerrar}
      pie={
        <>
          <button type="button" className="btn btn-link" onClick={onCerrar}>Cancelar</button>
          <button type="submit" form="formulario-cupon" className="btn btn-primary" disabled={accion.enviando}>Guardar</button>
        </>
      }
    >
      <form id="formulario-cupon" onSubmit={guardar} noValidate>
        <Avisos error={accion.error} />
        <div className="row g-2">
          <div className="col-sm-6">
            <label className="form-label small" htmlFor="cupon-codigo">Código</label>
            <input id="cupon-codigo" className={`form-control form-control-sm text-uppercase ${errores.codigo ? "is-invalid" : ""}`} maxLength={20} value={datos.codigo} onChange={(e) => cambiar("codigo", normalizarCodigo(e.target.value))} />
            {errores.codigo && <div className="invalid-feedback">{errores.codigo}</div>}
          </div>
          <div className="col-sm-6">
            <label className="form-label small" htmlFor="cupon-tipo">Tipo</label>
            <select id="cupon-tipo" className="form-select form-select-sm" value={datos.tipo} onChange={(e) => cambiar("tipo", e.target.value)}>
              {TIPOS_CUPON.map((t) => <option key={t.id} value={t.id}>{t.etiqueta}</option>)}
            </select>
          </div>
          {datos.tipo !== "envio_gratis" && campo("valor", datos.tipo === "porcentaje" ? "Porcentaje (1 a 100)" : "Valor en pesos", { inputMode: "numeric", maxLength: 6 })}
          {campo("minimo", "Servicio mínimo en pesos (opcional)", { inputMode: "numeric", maxLength: 7 })}
          {campo("usosMaximos", "Usos máximos (vacío = ilimitado)", { inputMode: "numeric", maxLength: 6 })}
          {campo("desde", "Vigente desde", { type: "date" })}
          {campo("hasta", "Vigente hasta", { type: "date" })}
          <div className="col-12">
            <label className="form-label small" htmlFor="cupon-descripcion">Descripción</label>
            <input id="cupon-descripcion" className="form-control form-control-sm" maxLength={120} value={datos.descripcion} onChange={(e) => cambiar("descripcion", e.target.value)} />
          </div>
          <div className="col-12 form-check ms-1">
            <input className="form-check-input" type="checkbox" id="cupon-activo" checked={datos.activo} onChange={(e) => cambiar("activo", e.target.checked)} />
            <label className="form-check-label small" htmlFor="cupon-activo">Activo</label>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export default function PromocionesCentral({ ctx }) {
  const { central } = ctx;
  const [formulario, setFormulario] = useState(null);
  const accion = useAccionCentral();
  const servicio = obtenerServicioCentral();
  const usosDe = (codigo) => Object.values(central.operaciones).filter((o) => o.cupon === codigo);

  return (
    <section>
      <Encabezado icono="bi-ticket-perforated" titulo="Promociones" descripcion="Cupones de descuento sobre el servicio. El valor de las compras del cliente nunca se descuenta.">
        <button type="button" className="btn btn-primary" onClick={() => setFormulario({})}>
          <i className="bi bi-plus-lg me-1" aria-hidden="true" /> Nuevo cupón
        </button>
      </Encabezado>
      <Avisos error={accion.error} aviso={accion.aviso} />
      {central.cupones.length === 0 ? (
        <Vacio texto="No hay cupones." />
      ) : (
        <div className="central-tarjetas">
          {central.cupones.map((c) => {
            const usados = usosDe(c.codigo);
            const descontado = usados.reduce((s, o) => s + (o.descuento ?? 0), 0);
            return (
              <article key={c.id} className={`central-tarjeta ${c.activo ? "" : "inactiva"}`}>
                <header className="d-flex justify-content-between gap-2">
                  <div>
                    <h3 className="h6 mb-0 font-monospace">{c.codigo}</h3>
                    <small className="texto-secundario">{c.descripcion || describir(c)}</small>
                  </div>
                  <span className={`badge align-self-start ${c.activo ? "text-bg-success" : "text-bg-secondary"}`}>{c.activo ? "Activo" : "Inactivo"}</span>
                </header>
                <p className="small my-2">
                  {describir(c)}
                  {c.minimo ? ` · desde ${pesos(c.minimo)}` : ""}
                  <br />
                  Usos: {c.usos ?? 0}{c.usosMaximos ? ` de ${c.usosMaximos}` : ""} · descontado {pesos(descontado)}
                  {(c.desde || c.hasta) && (
                    <>
                      <br />
                      Vigencia: {c.desde || "sin inicio"} a {c.hasta || "sin fin"}
                    </>
                  )}
                </p>
                <footer className="d-flex gap-2">
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setFormulario(c)}>Editar</button>
                  <button type="button" className="btn btn-sm btn-outline-primary" disabled={accion.enviando} onClick={() => void accion.ejecutar(() => servicio.guardarCupon({ ...c, activo: !c.activo }), c.activo ? "Cupón desactivado." : "Cupón activado.")}>
                    {c.activo ? "Desactivar" : "Activar"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    onClick={() => {
                      if (window.confirm(`¿Eliminar el cupón ${c.codigo}?`)) void accion.ejecutar(() => servicio.eliminar("cupones", c.id), "Cupón eliminado.");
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
      {formulario && <FormularioCupon key={formulario.id ?? "nuevo"} inicial={formulario} onCerrar={() => setFormulario(null)} />}
    </section>
  );
}
