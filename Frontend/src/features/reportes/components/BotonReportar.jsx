"use client";

import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import ReporteModal from "./ReporteModal";
import { alMarcarEnviado, marcarEnviado, obtenerEnviados } from "../utils/enviados";
import { claveReporte } from "../utils/reporte";
import "../styles/reportes.css";

/**
 * Botón que abre el reporte de la otra persona de un servicio y pasa a «Reporte enviado»
 * (deshabilitado) cuando ya existe uno. Solo debe mostrarse con una interacción real.
 * @param {{
 *   idViaje: number, idReportado: number, nombre: string,
 *   rolReportado: "conductor"|"pasajero", origen?: string, destino?: string,
 *   fechaTexto?: string, variante?: "principal"|"discreto", className?: string
 * }} props
 */
export default function BotonReportar({
  idViaje,
  idReportado,
  nombre,
  rolReportado,
  origen,
  destino,
  fechaTexto,
  variante = "principal",
  className = "",
}) {
  const [abierto, setAbierto] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const clave = claveReporte(idViaje, idReportado);

  useEffect(() => {
    let vivo = true;
    const sincronizar = () =>
      obtenerEnviados()
        .then((claves) => vivo && setEnviado(claves.has(clave)))
        // Si la consulta falla el botón sigue disponible: el backend impide el duplicado.
        .catch(() => {});
    sincronizar();
    const dejar = alMarcarEnviado(sincronizar);
    return () => {
      vivo = false;
      dejar();
    };
  }, [clave]);

  if (!idViaje || !idReportado) return null;

  const etiqueta = rolReportado === "conductor" ? "Reportar domiciliario" : "Reportar cliente";
  const base = variante === "discreto" ? "btn btn-sm btn-link reporte-boton-discreto" : "btn btn-outline-secondary w-100";

  function alEnviado({ duplicado, mensaje } = {}) {
    marcarEnviado(idViaje, idReportado);
    setEnviado(true);
    setAbierto(false);
    void Swal.fire({
      icon: duplicado ? "info" : "success",
      title: duplicado ? "Ya habías reportado" : "Reporte enviado",
      text: duplicado
        ? mensaje || "Ya enviaste un reporte sobre esta persona en este servicio."
        : "Gracias. El equipo de soporte lo revisará; la otra persona no podrá verlo ni conocer tu identidad.",
    });
  }

  if (enviado) {
    return (
      <button type="button" className={`${base} ${className}`} disabled>
        <i className="bi bi-check2-circle me-1" aria-hidden="true" /> Reporte enviado
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        className={`${base} ${className}`}
        onClick={() => setAbierto(true)}
        aria-haspopup="dialog"
      >
        <i className="bi bi-flag me-1" aria-hidden="true" /> {etiqueta}
      </button>
      {abierto && (
        <ReporteModal
          idViaje={idViaje}
          idReportado={idReportado}
          nombre={nombre}
          rolReportado={rolReportado}
          origen={origen}
          destino={destino}
          fechaTexto={fechaTexto}
          onCerrar={() => setAbierto(false)}
          onEnviado={alEnviado}
        />
      )}
    </>
  );
}
