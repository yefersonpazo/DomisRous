"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { fechaConHoraDoce } from "../../../lib/formatoHora";
import { etiquetaMotivo } from "../../reportes/utils/reporte";
import { ESTADOS_REPORTE, estadoReporte, totalPaginas, urlEvidenciaSegura } from "../utils/administracion";

async function leer(respuesta, mensaje) {
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) throw new Error(datos?.error || mensaje);
  return datos;
}

function InsigniaEstado({ estado }) {
  const e = estadoReporte(estado);
  return <span className={`badge ${e.clase}`}>{e.singular}</span>;
}

/**
 * Cola de reportes: filtro por estado, lista paginada y detalle con acciones.
 * @param {{base?: string}} props Rutas a usar: /api/admin o /api/central.
 */
export default function ReportesAdmin({ base = "/api/admin" }) {
  const [estado, setEstado] = useState("pendiente");
  const [pagina, setPagina] = useState(1);
  const [lista, setLista] = useState(null);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  const [abierto, setAbierto] = useState(null); // id del reporte en detalle

  useEffect(() => {
    const controlador = new AbortController();
    const consulta = new URLSearchParams({ pagina: String(pagina) });
    if (estado) consulta.set("estado", estado);
    fetch(`${base}/reportes?${consulta}`, { cache: "no-store", signal: controlador.signal })
      .then((r) => leer(r, "No se pudieron cargar los reportes."))
      .then((datos) => {
        setLista(datos);
        setError("");
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message || "No se pudieron cargar los reportes.");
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
      <div className="d-flex flex-wrap gap-2 mb-3" role="group" aria-label="Filtrar por estado">
        <button
          type="button"
          className={`btn btn-sm ${estado === "" ? "btn-primary" : "btn-outline-secondary"}`}
          aria-pressed={estado === ""}
          onClick={() => cambiarEstado("")}
        >
          Todos
          {lista && <span className="ms-1">({Object.values(lista.conteos).reduce((a, b) => a + b, 0)})</span>}
        </button>
        {ESTADOS_REPORTE.map((e) => (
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
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          <p className="mb-2">{error}</p>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={recargar}>Reintentar</button>
        </div>
      )}
      {!lista && !error && <p role="status">Cargando reportes...</p>}

      {lista && lista.reportes.length === 0 && (
        <p className="panel-lateral">No hay reportes {estado ? `en estado «${estadoReporte(estado).singular.toLowerCase()}»` : ""}.</p>
      )}

      {lista && lista.reportes.length > 0 && (
        <ul className="list-group mb-3">
          {lista.reportes.map((r) => (
            <li key={r.idReporte} className="list-group-item">
              <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
                <div>
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <strong>{etiquetaMotivo(r.motivo) || r.motivo}</strong>
                    <InsigniaEstado estado={r.estado} />
                    {r.reportesContraReportado > 1 && (
                      <span className="badge text-bg-light border" title="Reportes totales contra esta persona">
                        {r.reportesContraReportado} reportes contra {r.reportado.nombre}
                      </span>
                    )}
                  </div>
                  <small className="d-block texto-secundario">
                    {r.reportador.nombre} reportó a {r.reportado.nombre} ({r.rolReportado}) · {r.origen || "—"} → {r.destino || "—"}
                  </small>
                  <small className="d-block texto-secundario">
                    Recibido {fechaConHoraDoce(r.fechaCreacion)}
                    {r.totalEvidencias > 0 && ` · ${r.totalEvidencias} imagen(es)`}
                  </small>
                </div>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => setAbierto(r.idReporte)}>
                  Revisar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {lista && paginas > 1 && (
        <nav aria-label="Páginas de reportes" className="d-flex align-items-center gap-2">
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
        <DetalleReporte
          key={abierto}
          base={base}
          idReporte={abierto}
          onCerrar={cerrarDetalle}
          onCambio={recargar}
        />
      )}
    </>
  );
}

function DetalleReporte({ base, idReporte, onCerrar, onCambio }) {
  const uid = useId();
  const [detalle, setDetalle] = useState(null);
  const [error, setError] = useState("");
  const [nuevoEstado, setNuevoEstado] = useState("");
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState("");
  const botonCerrar = useRef(null);

  useEffect(() => {
    const controlador = new AbortController();
    fetch(`${base}/reportes?id=${encodeURIComponent(idReporte)}`, { cache: "no-store", signal: controlador.signal })
      .then((r) => leer(r, "No se pudo cargar el reporte."))
      .then((d) => {
        setDetalle(d);
        setNuevoEstado(d.estado);
        setNota(d.notaRevision ?? "");
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message || "No se pudo cargar el reporte.");
      });
    return () => controlador.abort();
  }, [base, idReporte]);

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
    setGuardando(true);
    setError("");
    setAviso("");
    try {
      const respuesta = await fetch(`${base}/reportes?id=${encodeURIComponent(idReporte)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: nuevoEstado, nota }),
      });
      const actualizado = await leer(respuesta, "No se pudo guardar el cambio.");
      setDetalle(actualizado);
      setAviso("Cambio guardado.");
      onCambio();
    } catch (e) {
      setError(e.message || "No se pudo guardar el cambio.");
    } finally {
      setGuardando(false);
    }
  }

  const idTitulo = `${uid}-titulo`;
  const sinCambios = detalle && nuevoEstado === detalle.estado && nota.trim() === (detalle.notaRevision ?? "");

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
        <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-lg modal-fullscreen-sm-down">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title h5" id={idTitulo}>Reporte #{idReporte}</h2>
              <button ref={botonCerrar} type="button" className="btn-close" aria-label="Cerrar" onClick={onCerrar} />
            </div>
            <div className="modal-body">
              {error && <div className="alert alert-danger" role="alert">{error}</div>}
              {!detalle && !error && <p role="status">Cargando reporte...</p>}
              {detalle && (
                <>
                  <dl className="row mb-3">
                    <dt className="col-sm-4">Motivo</dt>
                    <dd className="col-sm-8">{etiquetaMotivo(detalle.motivo) || detalle.motivo}</dd>
                    <dt className="col-sm-4">Estado</dt>
                    <dd className="col-sm-8"><InsigniaEstado estado={detalle.estado} /></dd>
                    <dt className="col-sm-4">Quién reporta</dt>
                    <dd className="col-sm-8">{detalle.reportador.nombre} <small className="texto-secundario">({detalle.reportador.correo})</small></dd>
                    <dt className="col-sm-4">Persona reportada</dt>
                    <dd className="col-sm-8">
                      {detalle.reportado.nombre} <small className="texto-secundario">({detalle.rolReportado}, {detalle.reportado.correo})</small>
                      <small className="d-block texto-secundario">Reportes totales contra esta persona: {detalle.reportesContraReportado}</small>
                    </dd>
                    <dt className="col-sm-4">Servicio</dt>
                    <dd className="col-sm-8">
                      {detalle.origen || "—"} → {detalle.destino || "—"}
                      {detalle.fechaViaje && <small className="d-block texto-secundario">{fechaConHoraDoce(detalle.fechaViaje)}</small>}
                    </dd>
                    <dt className="col-sm-4">Recibido</dt>
                    <dd className="col-sm-8">{fechaConHoraDoce(detalle.fechaCreacion)}</dd>
                    {detalle.revisor && (
                      <>
                        <dt className="col-sm-4">Última revisión</dt>
                        <dd className="col-sm-8">{detalle.revisor.nombre} · {fechaConHoraDoce(detalle.fechaActualizacion)}</dd>
                      </>
                    )}
                  </dl>

                  <h3 className="h6">Descripción</h3>
                  <p className="border rounded-3 p-2" style={{ whiteSpace: "pre-wrap" }}>
                    {detalle.descripcion || <span className="texto-secundario">Sin descripción.</span>}
                  </p>

                  <h3 className="h6">Evidencia</h3>
                  {detalle.evidencias.length === 0 ? (
                    <p className="texto-secundario">No adjuntó imágenes.</p>
                  ) : (
                    <ul className="list-unstyled d-flex flex-wrap gap-2">
                      {detalle.evidencias.map((e, i) => {
                        const url = urlEvidenciaSegura(e.url);
                        return (
                          <li key={e.idEvidencia}>
                            {url ? (
                              <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir la evidencia ${i + 1} en otra pestaña`}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={url}
                                  alt={`Evidencia ${i + 1}`}
                                  className="rounded-3 border"
                                  style={{ width: 140, height: 140, objectFit: "cover" }}
                                  referrerPolicy="no-referrer"
                                />
                              </a>
                            ) : (
                              <span className="texto-secundario small">Evidencia {i + 1} no disponible ahora.</span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {detalle.evidencias.length > 0 && (
                    <small className="texto-secundario d-block mb-3">Los enlaces caducan en 1 hora; recarga el reporte para renovarlos.</small>
                  )}

                  <form onSubmit={guardar} className="border-top pt-3">
                    <h3 className="h6">Decisión</h3>
                    <div className="mb-3">
                      <label className="form-label" htmlFor={`${uid}-estado`}>Estado</label>
                      <select
                        id={`${uid}-estado`}
                        className="form-select"
                        value={nuevoEstado}
                        onChange={(e) => setNuevoEstado(e.target.value)}
                        disabled={guardando}
                      >
                        {ESTADOS_REPORTE.map((e) => (
                          <option key={e.codigo} value={e.codigo}>{e.singular}</option>
                        ))}
                      </select>
                    </div>
                    <div className="mb-3">
                      <label className="form-label" htmlFor={`${uid}-nota`}>
                        Nota interna <span className="texto-secundario fw-normal">(opcional, nadie más la ve)</span>
                      </label>
                      <textarea
                        id={`${uid}-nota`}
                        className="form-control"
                        rows={3}
                        maxLength={500}
                        value={nota}
                        onChange={(e) => setNota(e.target.value)}
                        disabled={guardando}
                      />
                      <small className="texto-secundario float-end">{nota.length} / 500</small>
                    </div>
                    {aviso && <div className="alert alert-success py-2" role="status">{aviso}</div>}
                    <button type="submit" className="btn btn-primary" disabled={guardando || sinCambios} aria-busy={guardando}>
                      {guardando ? "Guardando…" : "Guardar decisión"}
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
