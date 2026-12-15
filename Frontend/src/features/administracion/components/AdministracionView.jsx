"use client";

import { useState } from "react";
import ConductoresAdmin from "./ConductoresAdmin";
import ReportesAdmin from "./ReportesAdmin";
import { SECCIONES_ADMIN } from "../utils/administracion";

/**
 * Sección de administración: una pestaña por cosa que se modera (verificación de
 * domiciliarios y reportes de conducta; ver SECCIONES_ADMIN).
 */
export default function AdministracionView() {
  const [seccion, setSeccion] = useState(SECCIONES_ADMIN[0].id);

  return (
    <section className="administracion-view">
      <h3 className="letra-contenido titulo-icono">
        <i className="bi bi-shield-check" aria-hidden="true" /> Administración
      </h3>
      <p className="texto-secundario">
        Moderación de la comunidad. Lo que ves aquí es confidencial: no lo compartas con las personas involucradas.
      </p>

      {SECCIONES_ADMIN.length > 1 && (
        <ul className="nav nav-tabs mb-3">
          {SECCIONES_ADMIN.map((s) => (
            <li className="nav-item" key={s.id}>
              <button
                type="button"
                className={`nav-link ${seccion === s.id ? "active" : ""}`}
                aria-current={seccion === s.id ? "page" : undefined}
                onClick={() => setSeccion(s.id)}
              >
                <i className={`bi ${s.icono} me-1`} aria-hidden="true" />
                {s.etiqueta}
              </button>
            </li>
          ))}
        </ul>
      )}

      {seccion === "conductores" && <ConductoresAdmin />}
      {seccion === "reportes" && <ReportesAdmin />}
    </section>
  );
}
