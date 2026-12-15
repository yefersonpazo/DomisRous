"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  MAX_DESCRIPCION,
  MAX_EVIDENCIAS,
  errorArchivoEvidencia,
  hayCambiosSinEnviar,
  motivosPara,
  prepararEvidencia,
  validarReporte,
} from "../utils/reporte";
import { inicialNombre, urlImagenSegura } from "../../perfil-publico/utils/perfil";
import "../styles/reportes.css";

const FOCALIZABLES =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Ventana para reportar a la otra persona de un viaje. Los datos del viaje llegan por
 * props (no se escriben a mano). Se monta solo mientras está abierta.
 * @param {{
 *   idViaje: number, idReportado: number, nombre: string,
 *   rolReportado: "conductor"|"pasajero", origen?: string, destino?: string,
 *   fechaTexto?: string, onCerrar: () => void, onEnviado: () => void
 * }} props
 */
export default function ReporteModal({
  idViaje,
  idReportado,
  nombre,
  rolReportado,
  origen,
  destino,
  fechaTexto,
  onCerrar,
  onEnviado,
}) {
  const uid = useId();
  const [motivo, setMotivo] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [evidencias, setEvidencias] = useState([]); // [{ archivo, url }]
  const [errores, setErrores] = useState({});
  const [errorEvidencia, setErrorEvidencia] = useState("");
  const [errorEnvio, setErrorEnvio] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [confirmandoSalida, setConfirmandoSalida] = useState(false);
  const [foto, setFoto] = useState(null);
  const dialogo = useRef(null);
  const primerCampo = useRef(null);
  const entradaArchivos = useRef(null);
  const enviandoRef = useRef(false);

  const rolTexto = rolReportado === "conductor" ? "Domiciliario" : "Cliente";
  const hayCambios = hayCambiosSinEnviar({ motivo, descripcion, evidencias });

  // Foto de la persona reportada, si la tiene (es la misma foto pública del perfil).
  useEffect(() => {
    const controlador = new AbortController();
    fetch(`/api/perfil?id=${encodeURIComponent(idReportado)}`, { signal: controlador.signal, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => setFoto(urlImagenSegura(p?.fotoPerfil) || null))
      .catch(() => {});
    return () => controlador.abort();
  }, [idReportado]);

  // Libera las vistas previas al desmontar.
  const evidenciasRef = useRef(evidencias);
  useEffect(() => {
    evidenciasRef.current = evidencias;
  });
  useEffect(() => () => evidenciasRef.current.forEach((e) => URL.revokeObjectURL(e.url)), []);

  function intentarCerrar() {
    if (enviandoRef.current) return;
    if (hayCambios) setConfirmandoSalida(true);
    else onCerrar();
  }
  const intentarCerrarRef = useRef(intentarCerrar);
  useEffect(() => {
    intentarCerrarRef.current = intentarCerrar;
  });

  // Foco al abrir, Escape, trampa de Tab y devolución del foco al cerrar.
  useEffect(() => {
    const anterior = document.activeElement;
    primerCampo.current?.focus();
    document.body.classList.add("modal-open");
    const alPulsar = (e) => {
      if (e.key === "Escape") {
        // No debe llegar al perfil público que pueda haber debajo (cerraría todo y perdería lo escrito).
        e.stopPropagation();
        e.preventDefault();
        intentarCerrarRef.current();
        return;
      }
      if (e.key !== "Tab" || !dialogo.current) return;
      const items = [...dialogo.current.querySelectorAll(FOCALIZABLES)].filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const primero = items[0];
      const ultimo = items[items.length - 1];
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero.focus();
      } else if (!dialogo.current.contains(document.activeElement)) {
        e.preventDefault();
        primero.focus();
      }
    };
    window.addEventListener("keydown", alPulsar, true);
    return () => {
      window.removeEventListener("keydown", alPulsar, true);
      document.body.classList.remove("modal-open");
      if (anterior instanceof HTMLElement) anterior.focus();
    };
  }, []);

  async function agregarArchivos(evento) {
    const elegidos = [...evento.target.files];
    evento.target.value = "";
    setErrorEvidencia("");
    if (elegidos.length === 0) return;
    if (evidencias.length + elegidos.length > MAX_EVIDENCIAS) {
      setErrorEvidencia(`Puedes adjuntar hasta ${MAX_EVIDENCIAS} imágenes.`);
      return;
    }
    const nuevas = [];
    for (const archivo of elegidos) {
      const problema = errorArchivoEvidencia(archivo);
      if (problema) {
        setErrorEvidencia(problema);
        nuevas.forEach((n) => URL.revokeObjectURL(n.url));
        return;
      }
      try {
        const listo = await prepararEvidencia(archivo);
        nuevas.push({ archivo: listo, url: URL.createObjectURL(listo) });
      } catch (e) {
        setErrorEvidencia(e.message);
        nuevas.forEach((n) => URL.revokeObjectURL(n.url));
        return;
      }
    }
    setEvidencias((actuales) => [...actuales, ...nuevas]);
  }

  function quitarEvidencia(indice) {
    setEvidencias((actuales) => {
      URL.revokeObjectURL(actuales[indice].url);
      return actuales.filter((_, i) => i !== indice);
    });
    setErrorEvidencia("");
    entradaArchivos.current?.focus();
  }

  async function enviar(evento) {
    evento.preventDefault();
    if (enviandoRef.current) return;
    const encontrados = validarReporte({ motivo, descripcion }, rolReportado);
    setErrores(encontrados);
    setErrorEnvio("");
    if (Object.keys(encontrados).length > 0) {
      document.getElementById(`${uid}-${encontrados.motivo ? "motivo" : "descripcion"}`)?.focus();
      return;
    }

    enviandoRef.current = true;
    setEnviando(true);
    try {
      const formulario = new FormData();
      formulario.append("idViaje", String(idViaje));
      formulario.append("idReportado", String(idReportado));
      formulario.append("motivo", motivo);
      if (descripcion.trim()) formulario.append("descripcion", descripcion.trim());
      evidencias.forEach((e) => formulario.append("evidencias", e.archivo, e.archivo.name));

      const respuesta = await fetch("/api/reportes", { method: "POST", body: formulario });
      const resultado = await respuesta.json().catch(() => null);
      if (!respuesta.ok) {
        // Un 409 significa que ya existe: el botón debe quedar como enviado.
        if (respuesta.status === 409) onEnviado({ duplicado: true, mensaje: resultado?.error });
        throw new Error(resultado?.error || "No se pudo enviar el reporte. Inténtalo de nuevo.");
      }
      onEnviado({ duplicado: false });
    } catch (e) {
      setErrorEnvio(e.message || "No se pudo enviar el reporte. Inténtalo de nuevo.");
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  const idTitulo = `${uid}-titulo`;
  const restantes = MAX_DESCRIPCION - descripcion.length;

  return createPortal(
    <>
      <div className="modal-backdrop fade show" />
      <div
        className="modal d-block reporte-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) intentarCerrar();
        }}
      >
        <div
          ref={dialogo}
          className="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-fullscreen-sm-down"
        >
          <form className="modal-content" onSubmit={enviar} noValidate>
            <div className="modal-header">
              <h2 className="modal-title h5 titulo-icono" id={idTitulo}>
                <i className="bi bi-flag-fill reporte-icono" aria-hidden="true" /> Reportar a {nombre || rolTexto.toLowerCase()}
              </h2>
              <button
                type="button"
                className="btn-close"
                aria-label="Cerrar"
                onClick={intentarCerrar}
                disabled={enviando}
              />
            </div>

            <div className="modal-body">
              {confirmandoSalida && (
                <div className="alert alert-warning" role="alertdialog" aria-labelledby={`${uid}-descartar`}>
                  <p className="mb-2 fw-semibold" id={`${uid}-descartar`}>¿Descartar este reporte? Perderás lo que escribiste.</p>
                  <div className="d-flex gap-2">
                    <button type="button" className="btn btn-sm btn-outline-secondary" autoFocus onClick={() => setConfirmandoSalida(false)}>
                      Seguir editando
                    </button>
                    <button type="button" className="btn btn-sm btn-danger" onClick={onCerrar}>
                      Descartar
                    </button>
                  </div>
                </div>
              )}

              <section className="reporte-resumen" aria-label="Información del servicio">
                {foto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={foto} alt="" className="reporte-avatar" onError={() => setFoto(null)} />
                ) : (
                  <div className="reporte-avatar reporte-avatar-inicial" aria-hidden="true">
                    {inicialNombre(nombre)}
                  </div>
                )}
                <dl className="reporte-datos mb-0">
                  <dt>Persona reportada</dt>
                  <dd className="fw-semibold">{nombre || "No disponible"}</dd>
                  <dt>Rol en el servicio</dt>
                  <dd>{rolTexto}</dd>
                  <dt>Ruta</dt>
                  <dd>{origen || "—"} <span aria-hidden="true">→</span><span className="visually-hidden"> a </span> {destino || "—"}</dd>
                  {fechaTexto && (
                    <>
                      <dt>Fecha y hora</dt>
                      <dd>{fechaTexto}</dd>
                    </>
                  )}
                </dl>
              </section>

              <div className="mb-3">
                <label className="form-label fw-semibold" htmlFor={`${uid}-motivo`}>
                  Motivo del reporte <span className="text-danger" aria-hidden="true">*</span>
                </label>
                <select
                  id={`${uid}-motivo`}
                  ref={primerCampo}
                  className={`form-select ${errores.motivo ? "is-invalid" : ""}`}
                  value={motivo}
                  onChange={(e) => {
                    setMotivo(e.target.value);
                    setErrores((a) => ({ ...a, motivo: undefined }));
                  }}
                  required
                  aria-required="true"
                  aria-invalid={Boolean(errores.motivo)}
                  aria-describedby={errores.motivo ? `${uid}-motivo-error` : undefined}
                  disabled={enviando}
                >
                  <option value="">Selecciona un motivo…</option>
                  {motivosPara(rolReportado).map((m) => (
                    <option key={m.codigo} value={m.codigo}>{m.etiqueta}</option>
                  ))}
                </select>
                {errores.motivo && (
                  <div className="invalid-feedback d-block" id={`${uid}-motivo-error`}>{errores.motivo}</div>
                )}
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold" htmlFor={`${uid}-descripcion`}>
                  Descripción {motivo === "otro" ? <span className="text-danger" aria-hidden="true">*</span> : <span className="texto-secundario fw-normal">(opcional)</span>}
                </label>
                <textarea
                  id={`${uid}-descripcion`}
                  className={`form-control ${errores.descripcion ? "is-invalid" : ""}`}
                  rows={4}
                  maxLength={MAX_DESCRIPCION}
                  value={descripcion}
                  onChange={(e) => {
                    setDescripcion(e.target.value);
                    setErrores((a) => ({ ...a, descripcion: undefined }));
                  }}
                  placeholder="Cuenta los hechos de forma objetiva: qué pasó y cuándo."
                  aria-required={motivo === "otro"}
                  aria-invalid={Boolean(errores.descripcion)}
                  aria-describedby={`${uid}-contador${errores.descripcion ? ` ${uid}-descripcion-error` : ""}`}
                  disabled={enviando}
                />
                <div className="d-flex justify-content-between gap-2">
                  <div className="invalid-feedback d-block" id={`${uid}-descripcion-error`}>{errores.descripcion}</div>
                  <small
                    id={`${uid}-contador`}
                    className={`ms-auto texto-secundario ${restantes <= 40 ? "fw-semibold" : ""}`}
                  >
                    {descripcion.length} / {MAX_DESCRIPCION}
                  </small>
                </div>
              </div>

              <div className="mb-3">
                <span className="form-label fw-semibold d-block" id={`${uid}-evidencia-etiqueta`}>
                  Evidencia <span className="texto-secundario fw-normal">(opcional, hasta {MAX_EVIDENCIAS} imágenes)</span>
                </span>
                <input
                  ref={entradaArchivos}
                  type="file"
                  className="form-control"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={agregarArchivos}
                  disabled={enviando || evidencias.length >= MAX_EVIDENCIAS}
                  aria-labelledby={`${uid}-evidencia-etiqueta`}
                  aria-describedby={`${uid}-evidencia-ayuda`}
                />
                <small id={`${uid}-evidencia-ayuda`} className="texto-secundario d-block mt-1">
                  JPG, PNG o WEBP. Las imágenes grandes se reducen automáticamente. Solo las ve el equipo de soporte.
                </small>
                {errorEvidencia && <div className="invalid-feedback d-block" role="alert">{errorEvidencia}</div>}
                {evidencias.length > 0 && (
                  <ul className="reporte-previas list-unstyled mt-2 mb-0">
                    {evidencias.map((e, i) => (
                      <li key={e.url}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={e.url} alt={`Vista previa de la evidencia ${i + 1}`} />
                        <button
                          type="button"
                          className="btn btn-sm btn-light border reporte-quitar"
                          onClick={() => quitarEvidencia(i)}
                          disabled={enviando}
                          aria-label={`Quitar la evidencia ${i + 1}`}
                        >
                          <i className="bi bi-x-lg" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <p className="reporte-aviso mb-0">
                <i className="bi bi-shield-lock-fill me-1" aria-hidden="true" />
                Tu reporte será revisado por el equipo de soporte. La otra persona no podrá verlo ni conocer tu identidad mientras se revisa.
              </p>

              {errorEnvio && <div className="alert alert-danger mt-3 mb-0" role="alert">{errorEnvio}</div>}
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline-secondary" onClick={intentarCerrar} disabled={enviando}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary" disabled={enviando} aria-busy={enviando}>
                {enviando ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                    Enviando…
                  </>
                ) : (
                  "Enviar reporte"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>,
    document.body,
  );
}
