// Sección «Ranking»: mejores usuarios por calificación y por viajes realizados.
"use client";

import { useEffect, useState } from "react";
import "../styles/ranking.css";
import { useSessionUserId } from "../../../hooks/useSessionUserId";
import PerfilPublicoModal from "../../perfil-publico/components/PerfilPublicoModal";
import { inicialNombre, urlImagenSegura } from "../../perfil-publico/utils/perfil";

const PESTANAS = [
  { id: "calificacion", label: "Mejor calificados", icono: "bi-star-fill", lista: "mejorCalificados" },
  { id: "viajes", label: "Más viajes", icono: "bi-signpost-split-fill", lista: "masViajes" },
];

const MEDALLAS = ["oro", "plata", "bronce"];

function plural(cantidad, singular, pluralTexto) {
  return `${cantidad} ${cantidad === 1 ? singular : pluralTexto}`;
}

function Avatar({ usuario }) {
  const [falla, setFalla] = useState(false);
  const foto = urlImagenSegura(usuario.fotoPerfil);
  return (
    <span className="ranking-avatar" aria-hidden="true">
      {foto && !falla ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={foto} alt="" onError={() => setFalla(true)} />
      ) : (
        inicialNombre(usuario.nombre)
      )}
    </span>
  );
}

function FilaRanking({ usuario, modo, esYo, onAbrir }) {
  const medalla = usuario.posicion <= 3 ? MEDALLAS[usuario.posicion - 1] : "";
  const porCalificacion = modo === "calificacion";
  const promedio = usuario.promedioCalificacion;

  const detalle = porCalificacion
    ? `${plural(usuario.totalCalificaciones, "calificación", "calificaciones")} · ${plural(usuario.viajesRealizados, "viaje", "viajes")}`
    : `${usuario.viajesComoConductor} como conductor · ${usuario.viajesComoPasajero} como pasajero` +
      (promedio == null ? "" : ` · ${promedio.toFixed(1)} ★`);

  return (
    <li>
      <button
        type="button"
        className={"ranking-item" + (esYo ? " yo" : "")}
        onClick={() => onAbrir(usuario)}
        aria-label={`Ver perfil de ${usuario.nombre}, puesto ${usuario.posicion}`}
      >
        <span className={`ranking-posicion ${medalla}`}>
          {medalla ? <i className="bi bi-trophy-fill" aria-hidden="true" /> : usuario.posicion}
        </span>
        <Avatar usuario={usuario} />
        <span className="ranking-info">
          <span className="ranking-nombre">
            {usuario.nombre || "Usuario"}
            {esYo && <span className="badge rounded-pill text-bg-primary ms-2">Tú</span>}
          </span>
          <span className="ranking-detalle">{detalle}</span>
        </span>
        <span className="ranking-valor">
          {porCalificacion ? (
            <>
              <i className="bi bi-star-fill text-warning me-1" aria-hidden="true" />
              {promedio == null ? "—" : promedio.toFixed(1)}
              <small>de 5</small>
            </>
          ) : (
            <>
              {usuario.viajesRealizados}
              <small>{usuario.viajesRealizados === 1 ? "viaje" : "viajes"}</small>
            </>
          )}
        </span>
      </button>
    </li>
  );
}

export default function RankingView() {
  const idUsuario = useSessionUserId();
  const [ranking, setRanking] = useState(null);
  const [pestana, setPestana] = useState("calificacion");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [intento, setIntento] = useState(0);
  const [perfilAbierto, setPerfilAbierto] = useState(null);

  useEffect(() => {
    const controlador = new AbortController();
    async function cargar() {
      try {
        const respuesta = await fetch("/api/ranking", { cache: "no-store", signal: controlador.signal });
        const texto = await respuesta.text();
        const datos = texto ? JSON.parse(texto) : null;
        if (!respuesta.ok) throw new Error(datos?.error || "No se pudo consultar el ranking.");
        if (!Array.isArray(datos?.mejorCalificados) || !Array.isArray(datos?.masViajes)) {
          throw new Error("La respuesta del servidor no contiene un ranking válido.");
        }
        setRanking(datos);
        setError("");
      } catch (errorCarga) {
        if (errorCarga.name !== "AbortError") {
          setError(errorCarga.message || "No se pudo consultar el ranking.");
        }
      } finally {
        if (!controlador.signal.aborted) setCargando(false);
      }
    }
    void cargar();
    return () => controlador.abort();
  }, [intento]);

  const activa = PESTANAS.find((p) => p.id === pestana) ?? PESTANAS[0];
  const lista = ranking?.[activa.lista] ?? [];

  return (
    <section className="ranking-view">
      <h3 className="letra-contenido titulo-icono">
        <i className="bi bi-trophy-fill" aria-hidden="true" /> Ranking
      </h3>
      <p className="texto-secundario">
        Los usuarios mejor calificados y con más viajes realizados de la comunidad.
      </p>

      <div className="ranking-pestanas" role="tablist" aria-label="Tipo de ranking">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={pestana === p.id}
            className={"ranking-pestana" + (pestana === p.id ? " activa" : "")}
            onClick={() => setPestana(p.id)}
          >
            <i className={`bi ${p.icono} me-1`} aria-hidden="true" />
            {p.label}
          </button>
        ))}
      </div>

      {cargando && <p role="status">Cargando ranking...</p>}
      {error && (
        <div className="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="btn btn-outline-danger btn-sm"
            onClick={() => {
              setCargando(true);
              setIntento((n) => n + 1);
            }}
          >
            Reintentar
          </button>
        </div>
      )}

      {!cargando && !error && lista.length === 0 && (
        <p className="panel-lateral">
          {pestana === "calificacion"
            ? "Todavía nadie ha recibido calificaciones. ¡Finaliza un viaje y califica a tu conductor!"
            : "Todavía no hay viajes finalizados. Aquí aparecerán quienes más viajan."}
        </p>
      )}

      {lista.length > 0 && (
        <ol className="ranking-lista">
          {lista.map((usuario) => (
            <FilaRanking
              key={usuario.idUsuario}
              usuario={usuario}
              modo={pestana}
              esYo={String(usuario.idUsuario) === String(idUsuario)}
              onAbrir={(u) => setPerfilAbierto({ id: u.idUsuario, nombre: u.nombre })}
            />
          ))}
        </ol>
      )}

      <PerfilPublicoModal
        idUsuario={perfilAbierto?.id ?? null}
        nombre={perfilAbierto?.nombre}
        onCerrar={() => setPerfilAbierto(null)}
      />
    </section>
  );
}
