"use client";

// Barra superior (marca, cambio de modo y, en pantallas anchas, la navegación) y
// barra inferior de pestañas para el celular.
import Image from "next/image";
import Marca from "../../../components/Marca";
import MotoIcon from "../../../components/MotoIcon";
import { usePerfil } from "../../configuracion/context/PerfilContext";
import { MODOS, NAVEGACION } from "../constants/navegacion";

function Insignia({ valor, etiqueta }) {
  if (!valor) return null;
  return (
    <span className="insignia-nav">
      {valor === true ? "" : valor}
      <span className="visually-hidden"> {etiqueta}</span>
    </span>
  );
}

function enlacesDe(modo) {
  return NAVEGACION[modo] ?? NAVEGACION[MODOS.CLIENTE];
}

/**
 * @param {{modo: string, vista: string, insignias: Record<string, number|boolean>, onNavegar: (vista: string) => void,
 *   onCambiarModo: (modo: string) => void}} props
 */
export function BarraSuperior({ modo, vista, insignias, onNavegar, onCambiarModo }) {
  const { perfil } = usePerfil();
  return (
    <header className="barra-superior">
      <div className="barra-superior-interior">
        <button type="button" className="boton-marca" onClick={() => onNavegar(enlacesDe(modo)[0].id)} aria-label="DomisRous, ir al inicio">
          <Marca tamano={34} />
        </button>

        <div className="cambio-modo" role="radiogroup" aria-label="Modo de uso">
          {[
            { id: MODOS.CLIENTE, etiqueta: "Pedir", icono: "bi-bag" },
            { id: MODOS.DOMICILIARIO, etiqueta: "Repartir", icono: "moto" },
          ].map((opcion) => (
            <button
              key={opcion.id}
              type="button"
              role="radio"
              aria-checked={modo === opcion.id}
              className={modo === opcion.id ? "activo" : undefined}
              onClick={() => modo !== opcion.id && onCambiarModo(opcion.id)}
            >
              {opcion.icono === "moto" ? <MotoIcon size={21} /> : <i className={`bi ${opcion.icono}`} aria-hidden="true" />}
              <span>{opcion.etiqueta}</span>
            </button>
          ))}
        </div>

        <nav className="nav-escritorio" aria-label="Navegación principal">
          {enlacesDe(modo)
            .filter((enlace) => enlace.id !== "cuenta")
            .map((enlace) => (
              <button
                key={enlace.id}
                type="button"
                className={`enlace-nav${vista === enlace.id ? " activo" : ""}${enlace.destacado ? " destacado" : ""}`}
                aria-current={vista === enlace.id ? "page" : undefined}
                onClick={() => onNavegar(enlace.id)}
              >
                <i className={`bi ${vista === enlace.id ? enlace.iconoActivo : enlace.icono}`} aria-hidden="true" />
                {enlace.label}
                <Insignia valor={insignias[enlace.id]} etiqueta="pendientes" />
              </button>
            ))}
        </nav>

        <button
          type="button"
          className={`boton-avatar${vista === "cuenta" ? " activo" : ""}`}
          onClick={() => onNavegar("cuenta")}
          aria-label="Tu cuenta"
          aria-current={vista === "cuenta" ? "page" : undefined}
        >
          {perfil.fotoUrl ? (
            <Image src={perfil.fotoUrl} alt="" width={38} height={38} unoptimized />
          ) : (
            <span aria-hidden="true">{perfil.nombre.trim().charAt(0).toUpperCase() || <i className="bi bi-person" />}</span>
          )}
        </button>
      </div>
    </header>
  );
}

/**
 * @param {{modo: string, vista: string, insignias: Record<string, number|boolean>, onNavegar: (vista: string) => void}} props
 */
export function BarraInferior({ modo, vista, insignias, onNavegar }) {
  return (
    <nav className="barra-inferior" aria-label="Navegación principal">
      {enlacesDe(modo).map((enlace) => {
        const activo = vista === enlace.id;
        return (
          <button
            key={enlace.id}
            type="button"
            className={`pestana${activo ? " activa" : ""}${enlace.destacado ? " destacada" : ""}`}
            aria-current={activo ? "page" : undefined}
            onClick={() => onNavegar(enlace.id)}
          >
            <span className="pestana-icono">
              <i className={`bi ${activo ? enlace.iconoActivo : enlace.icono}`} aria-hidden="true" />
              <Insignia valor={insignias[enlace.id]} etiqueta="pendientes" />
            </span>
            <span className="pestana-texto">{enlace.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
