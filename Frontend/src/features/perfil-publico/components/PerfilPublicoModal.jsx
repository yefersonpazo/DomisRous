// Ventana con el perfil público de un conductor o de quien solicita un viaje.
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import VisorFotos from "./VisorFotos";
import ReportarDesdePerfil from "../../reportes/components/ReportarDesdePerfil";
import {
  estrellasLlenas,
  etiquetaFotoVehiculo,
  etiquetaTipoVehiculo,
  formatearMiembroDesde,
  fotosDelPerfil,
  iconoVehiculo,
  inicialNombre,
  nombreVehiculo,
  urlImagenSegura,
} from "../utils/perfil";

function Estrellas({ valor, etiqueta }) {
  const llenas = estrellasLlenas(valor);
  return (
    <span className="text-warning" role="img" aria-label={etiqueta}>
      {[1, 2, 3, 4, 5].map((n) => (
        <i key={n} className={`bi ${n <= llenas ? "bi-star-fill" : "bi-star"}`} aria-hidden="true" />
      ))}
    </span>
  );
}

function Estadistica({ valor, etiqueta, icono }) {
  return (
    <div className="col-6 col-sm-3">
      <div className="border rounded-3 p-2 h-100">
        <div className="fw-bold">
          {icono && <i className={`bi ${icono} me-1`} aria-hidden="true" />}
          {valor}
        </div>
        <small className="texto-secundario">{etiqueta}</small>
      </div>
    </div>
  );
}

/**
 * Muestra foto, nombre, edad, ocupación, estadísticas, vehículos (marca,
 * placa y fotos ampliables) y reseñas (anónimas) de un usuario.
 * @param {{idUsuario: string|number|null, nombre?: string, onCerrar: () => void}} props
 *   `idUsuario` null oculta la ventana; `nombre` se muestra mientras carga.
 */
export default function PerfilPublicoModal({ idUsuario, nombre = "", onCerrar }) {
  if (idUsuario === null || idUsuario === undefined || idUsuario === "") return null;
  // La clave reinicia el estado al cambiar de usuario.
  return (
    <VentanaPerfil key={String(idUsuario)} idUsuario={idUsuario} nombre={nombre} onCerrar={onCerrar} />
  );
}

function VentanaPerfil({ idUsuario, nombre, onCerrar }) {
  const [perfil, setPerfil] = useState(null);
  const [error, setError] = useState("");
  // URLs que no cargaron (p. ej. una URL firmada vencida): se ocultan.
  const [fallidas, setFallidas] = useState(() => new Set());
  const [fotoAmpliada, setFotoAmpliada] = useState(null);
  const botonCerrar = useRef(null);
  const visorAbierto = useRef(false);

  useEffect(() => {
    const controlador = new AbortController();
    fetch(`/api/perfil?id=${encodeURIComponent(idUsuario)}`, {
      cache: "no-store",
      signal: controlador.signal,
    })
      .then(async (respuesta) => {
        const datos = await respuesta.json().catch(() => null);
        if (!respuesta.ok) throw new Error(datos?.error || "No se pudo cargar el perfil.");
        setPerfil(datos);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message || "No se pudo cargar el perfil.");
      });
    return () => controlador.abort();
  }, [idUsuario]);

  useEffect(() => {
    const anterior = document.activeElement;
    botonCerrar.current?.focus();
    const alPulsar = (e) => {
      // Con el visor abierto, Escape solo cierra el visor.
      if (e.key === "Escape" && !visorAbierto.current) onCerrar();
    };
    document.addEventListener("keydown", alPulsar);
    return () => {
      document.removeEventListener("keydown", alPulsar);
      if (anterior instanceof HTMLElement) anterior.focus();
    };
  }, [onCerrar]);

  const fotos = useMemo(
    () => fotosDelPerfil(perfil).filter((f) => !fallidas.has(f.url)),
    [perfil, fallidas],
  );
  const marcarFallida = useCallback((url) => {
    setFallidas((previas) => new Set(previas).add(url));
  }, []);
  const ampliar = (url) => {
    const indice = fotos.findIndex((f) => f.url === url);
    if (indice >= 0) setFotoAmpliada(indice);
  };
  const cerrarVisor = useCallback(() => setFotoAmpliada(null), []);
  // Si una foto deja de cargar mientras el visor está abierto, el índice puede quedar fuera.
  const indiceVisor = fotoAmpliada !== null && fotoAmpliada < fotos.length ? fotoAmpliada : null;

  useEffect(() => {
    visorAbierto.current = indiceVisor !== null;
  }, [indiceVisor]);

  const nombreVisible = perfil?.nombre || nombre || "Usuario";
  const fotoUsuario = urlImagenSegura(perfil?.fotoPerfil);
  const mostrarFotoUsuario = fotoUsuario && !fallidas.has(fotoUsuario);
  const datosBasicos = perfil
    ? [
        perfil.edad ? `${perfil.edad} años` : null,
        perfil.ocupacion || null,
      ].filter(Boolean)
    : [];

  return (
    <>
      <div className="modal-backdrop fade show" onClick={onCerrar} />
      <div
        className="modal d-block"
        role="dialog"
        aria-modal="true"
        aria-labelledby="perfil-publico-titulo"
        onClick={(e) => {
          if (e.target === e.currentTarget) onCerrar();
        }}
      >
        <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-lg">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title h5" id="perfil-publico-titulo">Perfil de {nombreVisible}</h2>
              <button
                ref={botonCerrar}
                type="button"
                className="btn-close"
                aria-label="Cerrar"
                onClick={onCerrar}
              />
            </div>
            <div className="modal-body">
              {error && <div className="alert alert-danger" role="alert">{error}</div>}
              {!perfil && !error && <p role="status">Cargando perfil...</p>}

              {perfil && (
                <>
                  <div className="d-flex flex-column flex-sm-row align-items-center gap-3 mb-3 text-center text-sm-start">
                    {mostrarFotoUsuario ? (
                      <button
                        type="button"
                        className="btn p-0 border-0 rounded-circle flex-shrink-0"
                        onClick={() => ampliar(fotoUsuario)}
                        aria-label={`Ampliar foto de perfil de ${nombreVisible}`}
                        title="Ampliar foto"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={fotoUsuario}
                          alt=""
                          className="rounded-circle border"
                          style={{ width: 112, height: 112, objectFit: "cover" }}
                          onError={() => marcarFallida(fotoUsuario)}
                        />
                      </button>
                    ) : (
                      <div
                        className="rounded-circle bg-primary-subtle text-primary-emphasis d-flex align-items-center justify-content-center fs-1 fw-bold flex-shrink-0"
                        style={{ width: 112, height: 112 }}
                        aria-hidden="true"
                      >
                        {inicialNombre(nombreVisible)}
                      </div>
                    )}
                    <div>
                      <div className="h4 mb-1">{nombreVisible}</div>
                      {datosBasicos.length > 0 && (
                        <div className="texto-secundario">{datosBasicos.join(" · ")}</div>
                      )}
                      {formatearMiembroDesde(perfil.miembroDesde) && (
                        <small className="texto-secundario d-block">{formatearMiembroDesde(perfil.miembroDesde)}</small>
                      )}
                      {perfil.descripcion && <p className="mb-0 mt-2">{perfil.descripcion}</p>}
                      <ReportarDesdePerfil idUsuario={idUsuario} nombre={nombreVisible} />
                    </div>
                  </div>

                  <div className="row g-2 text-center mb-3">
                    <Estadistica
                      icono="bi-star-fill text-warning"
                      valor={
                        perfil.promedioCalificacion != null
                          ? Number(perfil.promedioCalificacion).toFixed(1)
                          : "—"
                      }
                      etiqueta={
                        perfil.totalCalificaciones === 1
                          ? "1 calificación"
                          : `${perfil.totalCalificaciones ?? 0} calificaciones`
                      }
                    />
                    <Estadistica valor={perfil.viajesRealizados ?? 0} etiqueta="Viajes realizados" />
                    <Estadistica valor={perfil.viajesPublicados ?? 0} etiqueta="Viajes publicados" />
                    <Estadistica valor={perfil.viajesComoPasajero ?? 0} etiqueta="Como pasajero" />
                  </div>

                  {perfil.vehiculos?.length > 0 && (
                    <section className="mb-3" aria-labelledby="perfil-publico-vehiculos">
                      <h3 className="h6 fw-bold" id="perfil-publico-vehiculos">
                        {perfil.vehiculos.length === 1 ? "Vehículo" : "Vehículos"}
                      </h3>
                      <div className="d-flex flex-column gap-2">
                        {perfil.vehiculos.map((v, i) => {
                          const fotosVehiculo = (v.fotos ?? [])
                            .map((f) => ({ ...f, url: urlImagenSegura(f.url) }))
                            .filter((f) => f.url && !fallidas.has(f.url));
                          return (
                            <article key={i} className="border rounded-3 p-2">
                              <div className="d-flex flex-wrap align-items-center gap-2">
                                <i className={`bi ${iconoVehiculo(v.tipo)} fs-5`} aria-hidden="true" />
                                <span className="fw-semibold">
                                  {nombreVehiculo(v) || etiquetaTipoVehiculo(v.tipo)}
                                </span>
                                <span className="badge text-bg-light border">{etiquetaTipoVehiculo(v.tipo)}</span>
                                {v.placa && (
                                  <span
                                    className="badge text-bg-warning border border-dark font-monospace fs-6"
                                    title="Placa"
                                  >
                                    <span className="visually-hidden">Placa </span>
                                    {v.placa}
                                  </span>
                                )}
                              </div>
                              {fotosVehiculo.length > 0 ? (
                                <div className="d-flex flex-wrap gap-2 mt-2">
                                  {fotosVehiculo.map((f) => (
                                    <button
                                      key={f.url}
                                      type="button"
                                      className="btn p-0 border-0"
                                      onClick={() => ampliar(f.url)}
                                      aria-label={`Ampliar ${etiquetaFotoVehiculo(f.tipo).toLowerCase()} del vehículo`}
                                      title={etiquetaFotoVehiculo(f.tipo)}
                                    >
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={f.url}
                                        alt=""
                                        className="rounded-2 border"
                                        style={{ width: 120, height: 90, objectFit: "cover" }}
                                        loading="lazy"
                                        onError={() => marcarFallida(f.url)}
                                      />
                                    </button>
                                  ))}
                                </div>
                              ) : (
                                <small className="texto-secundario d-block mt-1">Sin fotos del vehículo.</small>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  <section aria-labelledby="perfil-publico-resenas">
                    <h3 className="h6 fw-bold" id="perfil-publico-resenas">Reseñas</h3>
                    {perfil.resenas?.length ? (
                      <ul className="list-unstyled d-flex flex-column gap-2 mb-0">
                        {perfil.resenas.map((r) => (
                          <li key={r.idCalificacion} className="border rounded-3 p-2">
                            <Estrellas valor={r.puntuacion} etiqueta={`${r.puntuacion} de 5 estrellas`} />
                            {r.comentario ? (
                              <p className="mb-0 mt-1">{r.comentario}</p>
                            ) : (
                              <p className="mb-0 mt-1 texto-secundario small">Sin comentario.</p>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="texto-secundario mb-0">Todavía no tiene reseñas.</p>
                    )}
                    {perfil.totalCalificaciones > (perfil.resenas?.length ?? 0) && (
                      <small className="texto-secundario d-block mt-2">
                        Se muestran las {perfil.resenas.length} reseñas más recientes.
                      </small>
                    )}
                  </section>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {indiceVisor !== null && (
        <VisorFotos fotos={fotos} indice={indiceVisor} onCambiar={setFotoAmpliada} onCerrar={cerrarVisor} />
      )}
    </>
  );
}
