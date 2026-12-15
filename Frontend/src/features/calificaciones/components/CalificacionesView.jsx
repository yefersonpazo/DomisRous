"use client";

// Reputación del usuario: resumen, calificaciones recibidas y enviadas (datos del backend).
import { useEffect, useState } from "react";
import "../styles/calificaciones.css";
import { useSessionUserId } from "../../../hooks/useSessionUserId";

async function leerRespuesta(respuesta, mensajePredeterminado) {
  const texto = await respuesta.text();
  const resultado = texto ? JSON.parse(texto) : null;
  if (!respuesta.ok) {
    throw new Error(resultado?.error || mensajePredeterminado);
  }
  return resultado;
}

export default function CalificacionesView() {
  const idUsuario = useSessionUserId();
  const [recibidas, setRecibidas] = useState([]);
  const [emitidas, setEmitidas] = useState([]);
  const [resumen, setResumen] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!idUsuario) return undefined;
    const controlador = new AbortController();

    async function cargarCalificaciones() {
      try {
        const [respuestaRecibidas, respuestaEmitidas, respuestaResumen] =
          await Promise.all([
            fetch("/api/calificaciones", { cache: "no-store", signal: controlador.signal }),
            fetch("/api/calificaciones?emitidas=1", { cache: "no-store", signal: controlador.signal }),
            fetch(`/api/calificaciones?resumen=${encodeURIComponent(idUsuario)}`, {
              cache: "no-store",
              signal: controlador.signal,
            }),
          ]);
        const [datosRecibidas, datosEmitidas, datosResumen] = await Promise.all([
          leerRespuesta(respuestaRecibidas, "No se pudieron consultar las calificaciones recibidas."),
          leerRespuesta(respuestaEmitidas, "No se pudieron consultar tus calificaciones."),
          leerRespuesta(respuestaResumen, "No se pudo consultar el resumen de calificaciones."),
        ]);
        if (
          !Array.isArray(datosRecibidas) ||
          !Array.isArray(datosEmitidas) ||
          !datosResumen ||
          typeof datosResumen !== "object"
        ) {
          throw new Error("La respuesta del servidor no contiene datos de calificaciones válidos.");
        }

        setRecibidas(datosRecibidas);
        setEmitidas(datosEmitidas);
        setResumen(datosResumen);
        setError("");
      } catch (errorCarga) {
        if (errorCarga.name !== "AbortError") {
          setError(errorCarga.message || "No se pudieron cargar las calificaciones.");
        }
      } finally {
        if (!controlador.signal.aborted) setCargando(false);
      }
    }

    void cargarCalificaciones();
    return () => controlador.abort();
  }, [idUsuario, intento]);

  async function eliminarCalificacion(idCalificacion) {
    if (!window.confirm("¿Quieres eliminar esta calificación?")) return;
    setError("");
    setMensaje("");
    try {
      const respuesta = await fetch(
        `/api/calificaciones?id=${encodeURIComponent(idCalificacion)}`,
        { method: "DELETE" },
      );
      await leerRespuesta(respuesta, "No se pudo eliminar la calificación.");
      setMensaje("Calificación eliminada.");
      setCargando(true);
      setIntento((actual) => actual + 1);
    } catch (errorEliminacion) {
      setError(errorEliminacion.message || "No se pudo eliminar la calificación.");
    }
  }

  if (!idUsuario || cargando) {
    return <p role="status">Cargando calificaciones...</p>;
  }

  return (
    <section className="calificaciones-view">
      <h1 className="letra-contenido titulo-icono"><i className="bi bi-stars" aria-hidden="true" /> Calificaciones</h1>
      <p className="texto-secundario">
        Tu reputación en DomisRous. Los pedidos se califican desde su detalle, cuando se entregan.
      </p>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {mensaje && <div className="alert alert-success" role="status">{mensaje}</div>}

      <div className="panel-lateral mb-4">
        <h4 className="h5 letra-contenido titulo-icono"><i className="bi bi-trophy-fill" aria-hidden="true" /> Tu resumen</h4>
        <p className="mb-0">
          <strong>{resumen?.promedio == null ? "Sin calificaciones" : `${Number(resumen.promedio).toFixed(1)} / 5`}</strong>
          {" · "}
          {Number(resumen?.total || 0)} recibida(s)
        </p>
      </div>

      <div className="row g-4">
        <div className="col-lg-6">
          <h4 className="h5 letra-contenido titulo-icono"><i className="bi bi-inbox-fill" aria-hidden="true" /> Recibidas</h4>
          <p className="small text-muted mb-2">Son anónimas: no se muestra quién te calificó.</p>
          {recibidas.length === 0 ? (
            <p className="text-muted">Todavía no tienes calificaciones recibidas.</p>
          ) : (
            <ul className="list-group">
              {recibidas.map((item) => (
                <li className="list-group-item" key={item.idCalificacion}>
                  <strong>{item.puntuacion} / 5</strong>
                  <small className="d-block text-muted">
                    <i className="bi bi-incognito me-1" aria-hidden="true" />Anónima
                  </small>
                  {item.comentario && <p className="mb-0 mt-2">{item.comentario}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="col-lg-6">
          <h4 className="h5 letra-contenido titulo-icono"><i className="bi bi-send-fill" aria-hidden="true" /> Enviadas</h4>
          {emitidas.length === 0 ? (
            <p className="text-muted">Todavía no has enviado calificaciones.</p>
          ) : (
            <ul className="list-group">
              {emitidas.map((item) => (
                <li
                  className="list-group-item d-flex justify-content-between align-items-start gap-3"
                  key={item.idCalificacion}
                >
                  <span>
                    <strong>{item.puntuacion} / 5</strong>
                    <small className="d-block text-muted">
                      <i className="bi bi-incognito me-1" aria-hidden="true" />Enviada de forma anónima
                    </small>
                    {item.comentario && <span className="d-block mt-2">{item.comentario}</span>}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm"
                    onClick={() => eliminarCalificacion(item.idCalificacion)}
                  >
                    Eliminar
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
