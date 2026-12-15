"use client";

// Vista de configuración con menú interno y una sección activa a la vez.
import { useState } from "react";
import { seccionesConfiguracion } from "../constants/configuracion";
import "../styles/configuracion.css";
import TuPerfil from "./TuPerfil";
import TuSeguridad from "./TuSeguridad";
import TuVehiculo from "./TuVehiculo";
import ContactoPreferencias from "./ContactoPreferencias";
import Apariencia from "./Apariencia";

const vistas = {
  perfil: TuPerfil,
  seguridad: TuSeguridad,
  vehiculo: TuVehiculo,
  contacto: ContactoPreferencias,
  apariencia: Apariencia,
};

/**
 * Renderiza el menú de secciones y el contenido de la sección elegida.
 * @returns Pantalla de configuración general.
 */
export default function ConfiguracionGeneral() {
  const [seccion, setSeccion] = useState("perfil");
  const Vista = vistas[seccion];

  return (
    <div>
      <h3 className="letra-contenido mb-3 titulo-icono"><i className="bi bi-gear-fill" aria-hidden="true" /> Configuración</h3>

      <div className="config-layout">
        <nav className="config-menu" aria-label="Secciones de configuración">
          {seccionesConfiguracion.map((item) => (
            <button
              key={item.id}
              type="button"
              className={"config-item" + (seccion === item.id ? " activo" : "")}
              aria-current={seccion === item.id ? "page" : undefined}
              onClick={() => setSeccion(item.id)}
            >
              <i className={`bi ${item.icono}`} aria-hidden="true" /> {item.label}
            </button>
          ))}
        </nav>

        <section className="config-card">
          <Vista />
        </section>
      </div>
    </div>
  );
}