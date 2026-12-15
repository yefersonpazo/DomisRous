"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { fechaConHoraDoce } from "../../../lib/formatoHora";
import { urlImagenSegura } from "../../perfil-publico/utils/perfil";
import { BotonesContacto } from "../../central/components/Comunes";
import { formatearCelular } from "../../central/dominio/contacto";
import {
  ESTADOS_VERIFICACION,
  errorDecisionVerificacion,
  estadoVerificacionAdmin,
  etiquetaTipoVehiculo,
  totalPaginas,
  urlEvidenciaSegura,
} from "../utils/administracion";

async function leer(respuesta, mensaje) {
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) throw new Error(datos?.error || mensaje);
  return datos;
}

function InsigniaEstado({ estado }) {
  const e = estadoVerificacionAdmin(estado);
  return <span className={`badge ${e.clase}`}>{e.singular}</span>;
}

const fecha = (valor) => (valor ? fechaConHoraDoce(valor) : "—");

/**
 * Verificación de domiciliarios: cola de vehículos registrados por estado y, en el detalle,
 * todos sus datos y documentos para aprobarlos o rechazarlos.
 * @param {{base?: string}} props Rutas a usar: /api/admin (administración) o /api/central (central de domicilios).
 */
export default function ConductoresAdmin({ base = "/api/admin" }) {
  const [estado, setEstado] = useState("pendiente");
  const [pagina, setPagina] = useState(1);
  const [lista, setLista] = useState(null);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  const [abierto, setAbierto] = useState(null); // id del vehículo en detalle

  useEffect(() => {
    const controlador = new AbortController();
    const consulta = new URLSearchParams({ pagina: String(pagina) });
    if (estado) consulta.set("estado", estado);
    fetch(`${base}/vehiculos?${consulta}`, { cache: "no-store", signal: controlador.signal })
      .then((r) => leer(r, "No se pudieron cargar los domiciliarios."))
      .then((datos) => {
        setLista(datos);
        setError("");
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message || "No se pudieron cargar los domiciliarios.");
      });
    return () => controlador.abort();
  }, [estado, pagina, intento, base]);

  const recargar = useCallback(() => setIntento((n) => n + 1), []);
  const cerrarDetalle = useCallback(() => setAbierto(null), []);
  const paginas = lista ? totalPaginas(lista.total, lista.tamanoPagina) : 1;

  function cambiarEstado(codigo) {
    setEstado(codigo);
    setPagina(1);
    setLista(null);
  }

  return (
    <>
      <p className="texto-secundario">
        Cada domiciliario nuevo queda en revisión hasta que lo apruebes: mientras tanto no puede ver ni
        aceptar pedidos, y su vehículo no se muestra a nadie.
      </p>

      <div className="d-flex flex-wrap gap-2 mb-3" role="group" aria-label="Filtrar por estado">
        {ESTADOS_VERIFICACION.map((e) => (
          <button
            key={e.codigo}
            type="button"
            className={`btn btn-sm ${estado === e.codigo ? "btn-primary" : "btn-outline-secondary"}`}
            aria-pressed={estado === e.codigo}
            onClick={() => cambiarEstado(e.codigo)}
          >
            {e.etiqueta}
            {lista && <span className="ms-1">({lista.conteos[e.codigo] ?? 0})</span>}
          </button>
        ))}
        <button
          type="button"
          className={`btn btn-sm ${estado === "" ? "btn-primary" : "btn-outline-secondary"}`}
          aria-pressed={estado === ""}
          onClick={() => cambiarEstado("")}
        >
          Todos
          {lista && <span className="ms-1">({Object.values(lista.conteos).reduce((a, b) => a + b, 0)})</span>}
        </button>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          <p className="mb-2">{error}</p>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={recargar}>Reintentar</button>
        </div>
      )}
      {!lista && !error && <p role="status">Cargando domiciliarios...</p>}

      {lista && lista.vehiculos.length === 0 && (
        <p className="panel-lateral">
          {estado === "pendiente"
            ? "No hay registros por revisar."
            : `No hay domiciliarios ${estado ? `en estado «${estadoVerificacionAdmin(estado).singular.toLowerCase()}»` : ""}.`}
        </p>
      )}

      {lista && lista.vehiculos.length > 0 && (
        <ul className="list-group mb-3">
          {lista.vehiculos.map((v) => (
            <li key={v.idVehiculo} className="list-group-item">
              <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
                <div>
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <strong>{v.conductor.nombre}</strong>
                    <InsigniaEstado estado={v.estadoVerificacion} />
                  </div>
                  <small className="d-block texto-secundario">
                    {etiquetaTipoVehiculo(v.tipo)} · {[v.marca, v.modelo].filter(Boolean).join(" ")}
                    {v.placa && ` · Placa ${v.placa}`}
                  </small>
                  <small className="d-block texto-secundario">
                    {v.conductor.correo}
                    {v.conductor.telefono ? ` · ${formatearCelular(v.conductor.telefono)}` : " · sin celular"} · Enviado {fecha(v.fechaRegistro)}
                    {v.fechaVerificacion && ` · Revisado ${fecha(v.fechaVerificacion)}`}
                  </small>
                </div>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => setAbierto(v.idVehiculo)}>
                  {v.estadoVerificacion === "pendiente" ? "Revisar" : "Ver registro"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {lista && paginas > 1 && (
        <nav aria-label="Páginas de domiciliarios" className="d-flex align-items-center gap-2">
          <button type="button" className="btn btn-sm btn-outline-secondary" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)}>
            Anterior
          </button>
          <span className="texto-secundario" aria-live="polite">Página {pagina} de {paginas}</span>
          <button type="button" className="btn btn-sm btn-outline-secondary" disabled={pagina >= paginas} onClick={() => setPagina((p) => p + 1)}>
            Siguiente
          </button>
        </nav>
      )}

      {abierto !== null && (
        <DetalleConductor key={abierto} base={base} idVehiculo={abierto} onCerrar={cerrarDetalle} onCambio={recargar} />
      )}
    </>
  );
}

const DECISIONES = [
  { codigo: "aprobado", etiqueta: "Aprobar: los documentos están en regla", boton: "Aprobar domiciliario", clase: "btn-success" },
  { codigo: "rechazado", etiqueta: "Rechazar: algo no está bien", boton: "Rechazar registro", clase: "btn-danger" },
  { codigo: "pendiente", etiqueta: "Dejar en revisión", boton: "Dejar en revisión", clase: "btn-secondary" },
];

function DetalleConductor({ base, idVehiculo, onCerrar, onCambio }) {
  const uid = useId();
  const [detalle, setDetalle] = useState(null);
  const [error, setError] = useState("");
  const [decision, setDecision] = useState("");
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [intento, setIntento] = useState(0);
  const botonCerrar = useRef(null);

  useEffect(() => {
    const controlador = new AbortController();
    fetch(`${base}/vehiculos?id=${encodeURIComponent(idVehiculo)}`, { cache: "no-store", signal: controlador.signal })
      .then((r) => leer(r, "No se pudo cargar el registro."))
      .then((d) => {
        setDetalle(d);
        setError("");
        setDecision((actual) => actual || (d.estadoVerificacion === "pendiente" ? "" : d.estadoVerificacion));
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message || "No se pudo cargar el registro.");
      });
    return () => controlador.abort();
  }, [base, idVehiculo, intento]);

  useEffect(() => {
    const anterior = document.activeElement;
    botonCerrar.current?.focus();
    const alPulsar = (e) => {
      if (e.key === "Escape") onCerrar();
    };
    document.addEventListener("keydown", alPulsar);
    return () => {
      document.removeEventListener("keydown", alPulsar);
      if (anterior instanceof HTMLElement) anterior.focus();
    };
  }, [onCerrar]);

  async function guardar(evento) {
    evento.preventDefault();
    const invalido = errorDecisionVerificacion(decision, nota);
    if (invalido) {
      setError(invalido);
      return;
    }
    setGuardando(true);
    setError("");
    setAviso("");
    try {
      const respuesta = await fetch(`${base}/vehiculos?id=${encodeURIComponent(idVehiculo)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: decision, nota }),
      });
      const actualizado = await leer(respuesta, "No se pudo guardar la decisión.");
      setDetalle(actualizado);
      setNota("");
      setAviso(
        decision === "aprobado"
          ? "Domiciliario aprobado: ya puede conectarse y aceptar pedidos."
          : decision === "rechazado"
            ? "Registro rechazado: el domiciliario verá el motivo y podrá enviarlo de nuevo."
            : "El registro quedó en revisión.",
      );
      onCambio();
    } catch (e) {
      setError(e.message || "No se pudo guardar la decisión.");
    } finally {
      setGuardando(false);
    }
  }

  const idTitulo = `${uid}-titulo`;
  const elegida = DECISIONES.find((d) => d.codigo === decision);
  const conductor = detalle?.conductor;
  const foto = urlImagenSegura(conductor?.fotoPerfil);
  const imagenes = detalle?.documentos.filter((d) => d.formato === "imagen") ?? [];
  const pdfs = detalle?.documentos.filter((d) => d.formato === "pdf") ?? [];

  return (
    <>
      <div className="modal-backdrop fade show" onClick={onCerrar} />
      <div
        className="modal d-block"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        onClick={(e) => {
          if (e.target === e.currentTarget) onCerrar();
        }}
      >
        <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-xl modal-fullscreen-md-down">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title h5" id={idTitulo}>Registro de domiciliario #{idVehiculo}</h2>
              <button ref={botonCerrar} type="button" className="btn-close" aria-label="Cerrar" onClick={onCerrar} />
            </div>
            <div className="modal-body">
              {error && <div className="alert alert-danger" role="alert">{error}</div>}
              {!detalle && !error && <p role="status">Cargando registro...</p>}
              {detalle && (
                <>
                  <div className="mb-3">
                    <BotonesContacto
                      contacto={{ nombre: conductor.nombre, telefono: conductor.telefono, correo: conductor.correo }}
                      mensaje={`Hola, ${conductor.nombre.split(" ")[0]}. Te escribimos de DomisRous sobre tu registro de domiciliario.`}
                      asunto="Tu registro de domiciliario en DomisRous"
                    />
                  </div>
                  <div className="row g-4 mb-3">
                    <section className="col-md-6" aria-labelledby={`${uid}-conductor`}>
                      <h3 className="h6" id={`${uid}-conductor`}>Domiciliario</h3>
                      <div className="d-flex gap-3 align-items-start">
                        {foto ? (
                          <a href={foto} target="_blank" rel="noopener noreferrer" aria-label="Abrir la foto de perfil en otra pestaña">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={foto}
                              alt={`Foto de perfil de ${conductor.nombre}`}
                              className="rounded-circle border"
                              style={{ width: 96, height: 96, objectFit: "cover" }}
                              referrerPolicy="no-referrer"
                            />
                          </a>
                        ) : (
                          <span className="badge text-bg-light border">Sin foto de perfil</span>
                        )}
                        <dl className="row mb-0 flex-grow-1 small">
                          <dt className="col-5">Nombre</dt>
                          <dd className="col-7">{conductor.nombreCompleto || conductor.nombre}</dd>
                          <dt className="col-5">Cédula</dt>
                          <dd className="col-7">{conductor.cedula || "—"}</dd>
                          <dt className="col-5">Edad</dt>
                          <dd className="col-7">{conductor.edad ?? "—"}</dd>
                          <dt className="col-5">Ocupación</dt>
                          <dd className="col-7">{conductor.ocupacion || "—"}</dd>
                          <dt className="col-5">Correo</dt>
                          <dd className="col-7 text-break">{conductor.correo || "—"}</dd>
                          <dt className="col-5">Celular</dt>
                          <dd className="col-7">{conductor.telefono ? formatearCelular(conductor.telefono) : <span className="text-danger">Sin celular registrado</span>}</dd>
                          <dt className="col-5">Miembro desde</dt>
                          <dd className="col-7">{fecha(conductor.miembroDesde)}</dd>
                        </dl>
                      </div>
                    </section>

                    <section className="col-md-6" aria-labelledby={`${uid}-vehiculo`}>
                      <h3 className="h6" id={`${uid}-vehiculo`}>Vehículo</h3>
                      <dl className="row mb-0 small">
                        <dt className="col-5">Estado</dt>
                        <dd className="col-7"><InsigniaEstado estado={detalle.estadoVerificacion} /></dd>
                        <dt className="col-5">Tipo</dt>
                        <dd className="col-7">{etiquetaTipoVehiculo(detalle.tipo)}</dd>
                        <dt className="col-5">Marca y modelo</dt>
                        <dd className="col-7">{[detalle.marca, detalle.modelo].filter(Boolean).join(" ") || "—"}</dd>
                        {detalle.placa && (
                          <>
                            <dt className="col-5">Placa</dt>
                            <dd className="col-7 fw-semibold">{detalle.placa}</dd>
                          </>
                        )}
                        <dt className="col-5">Capacidad</dt>
                        <dd className="col-7">{detalle.capacidad}</dd>
                        {detalle.datos.map((d) => (
                          <DatoFila key={d.etiqueta} etiqueta={d.etiqueta} valor={d.valor} />
                        ))}
                        <dt className="col-5">Enviado</dt>
                        <dd className="col-7">{fecha(detalle.fechaRegistro)}</dd>
                        {detalle.verificador && (
                          <>
                            <dt className="col-5">Última revisión</dt>
                            <dd className="col-7">{detalle.verificador.nombre} · {fecha(detalle.fechaVerificacion)}</dd>
                          </>
                        )}
                        {detalle.notaVerificacion && (
                          <>
                            <dt className="col-5">Mensaje enviado</dt>
                            <dd className="col-7" style={{ whiteSpace: "pre-wrap" }}>{detalle.notaVerificacion}</dd>
                          </>
                        )}
                      </dl>
                    </section>
                  </div>

                  <h3 className="h6">Fotos y documentos</h3>
                  {detalle.documentos.length === 0 && <p className="texto-secundario">El registro no tiene archivos.</p>}
                  {imagenes.length > 0 && (
                    <ul className="list-unstyled d-flex flex-wrap gap-3">
                      {imagenes.map((d) => {
                        const url = urlEvidenciaSegura(d.url);
                        return (
                          <li key={d.clave} className="text-center" style={{ width: 170 }}>
                            {url ? (
                              <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${d.etiqueta} en otra pestaña`}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={url}
                                  alt={d.etiqueta}
                                  className="rounded-3 border"
                                  style={{ width: 170, height: 130, objectFit: "cover" }}
                                  referrerPolicy="no-referrer"
                                />
                              </a>
                            ) : (
                              <span className="d-flex align-items-center justify-content-center border rounded-3 texto-secundario small" style={{ height: 130 }}>
                                No disponible ahora
                              </span>
                            )}
                            <small className="d-block mt-1">{d.etiqueta}</small>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {pdfs.length > 0 && (
                    <div className="d-flex flex-wrap gap-2 mb-2">
                      {pdfs.map((d) => {
                        const url = urlEvidenciaSegura(d.url);
                        return url ? (
                          <a key={d.clave} className="btn btn-outline-primary btn-sm" href={url} target="_blank" rel="noopener noreferrer">
                            <i className="bi bi-file-earmark-pdf me-1" aria-hidden="true" /> {d.etiqueta} (PDF)
                          </a>
                        ) : (
                          <span key={d.clave} className="btn btn-outline-secondary btn-sm disabled" aria-disabled="true">
                            {d.etiqueta}: no disponible ahora
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {detalle.documentos.length > 0 && (
                    <small className="texto-secundario d-block mb-3">
                      Los enlaces caducan en 1 hora.{" "}
                      <button type="button" className="btn btn-link btn-sm p-0 align-baseline" onClick={() => setIntento((n) => n + 1)}>
                        Renovar enlaces
                      </button>
                    </small>
                  )}

                  <div className="alert alert-light border small">
                    <strong>Antes de aprobar, comprueba que:</strong>
                    <ul className="mb-0">
                      <li>La foto de perfil y la licencia corresponden a la misma persona, y el nombre y la cédula coinciden.</li>
                      <li>La licencia, el SOAT y la revisión técnico-mecánica están vigentes.</li>
                      <li>La placa de la foto coincide con la registrada y con las fotos del vehículo.</li>
                    </ul>
                  </div>

                  <form onSubmit={guardar} className="border-top pt-3">
                    <h3 className="h6">Decisión</h3>
                    <fieldset className="mb-3" disabled={guardando}>
                      <legend className="visually-hidden">Decisión sobre el registro</legend>
                      {DECISIONES.map((d) => (
                        <div className="form-check" key={d.codigo}>
                          <input
                            className="form-check-input"
                            type="radio"
                            name={`${uid}-decision`}
                            id={`${uid}-${d.codigo}`}
                            value={d.codigo}
                            checked={decision === d.codigo}
                            onChange={() => setDecision(d.codigo)}
                          />
                          <label className="form-check-label" htmlFor={`${uid}-${d.codigo}`}>{d.etiqueta}</label>
                        </div>
                      ))}
                    </fieldset>
                    <div className="mb-3">
                      <label className="form-label" htmlFor={`${uid}-nota`}>
                        Mensaje para el domiciliario{" "}
                        <span className="texto-secundario fw-normal">
                          ({decision === "rechazado" ? "obligatorio: explica qué debe corregir" : "opcional; el domiciliario lo verá"})
                        </span>
                      </label>
                      <textarea
                        id={`${uid}-nota`}
                        className="form-control"
                        rows={3}
                        maxLength={500}
                        value={nota}
                        required={decision === "rechazado"}
                        onChange={(e) => setNota(e.target.value)}
                        disabled={guardando}
                      />
                      <small className="texto-secundario float-end">{nota.length} / 500</small>
                    </div>
                    {aviso && <div className="alert alert-success py-2" role="status">{aviso}</div>}
                    <button
                      type="submit"
                      className={`btn ${elegida?.clase ?? "btn-primary"}`}
                      disabled={guardando || !elegida}
                      aria-busy={guardando}
                    >
                      {guardando ? "Guardando…" : elegida?.boton ?? "Elige una decisión"}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function DatoFila({ etiqueta, valor }) {
  return (
    <>
      <dt className="col-5">{etiqueta}</dt>
      <dd className="col-7">{valor}</dd>
    </>
  );
}
