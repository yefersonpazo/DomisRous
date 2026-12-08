"use client";

import { useEffect, useState } from "react";
import BotonReportar from "./BotonReportar";
import { fechaConHoraDoce } from "../../../lib/formatoHora";

/**
 * Opción secundaria dentro de un perfil público: solo aparece si el usuario de la sesión
 * compartió de verdad un viaje con esa persona (la API lo comprueba). Sin viaje en común,
 * o en el propio perfil, no muestra nada.
 * @param {{idUsuario: number|string, nombre?: string}} props
 */
export default function ReportarDesdePerfil({ idUsuario, nombre }) {
  const [viaje, setViaje] = useState(null);

  useEffect(() => {
    const controlador = new AbortController();
    fetch(`/api/reportes?reportado=${encodeURIComponent(idUsuario)}`, {
      signal: controlador.signal,
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((viajes) => {
        if (!Array.isArray(viajes) || viajes.length === 0) return;
        // El más reciente aún sin reportar; si todos lo están, se muestra el último como enviado.
        setViaje(viajes.find((v) => !v.yaReportado) ?? viajes[0]);
      })
      .catch(() => {});
    return () => controlador.abort();
  }, [idUsuario]);

  if (!viaje) return null;

  return (
    <div className="mt-3 text-center text-sm-start">
      <BotonReportar
        variante="discreto"
        idViaje={viaje.idViaje}
        idReportado={Number(idUsuario)}
        nombre={nombre}
        rolReportado={viaje.rolReportado}
        origen={viaje.origen}
        destino={viaje.destino}
        fechaTexto={viaje.fechaHoraSalida ? fechaConHoraDoce(viaje.fechaHoraSalida) : ""}
      />
    </div>
  );
}
