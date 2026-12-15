"use client";

// Bitácora: todo lo que se hizo en la central, del más reciente al más antiguo. Los accesos a la
// central (aperturas, bloqueos e intentos fallidos) quedan además en el registro del servidor.
import { useState } from "react";
import { fechaConHoraDoce } from "../../../lib/formatoHora";
import { claveBarrio } from "../../pedidos/dominio/geo";
import { aCsv } from "../dominio/operacion";
import { Encabezado, Vacio, descargar } from "./Comunes";

export default function BitacoraCentral({ ctx }) {
  const [busqueda, setBusqueda] = useState("");
  const buscado = claveBarrio(busqueda);
  const entradas = [...ctx.central.bitacora].reverse().filter((b) => !buscado || claveBarrio(`${b.accion} ${b.detalle}`).includes(buscado));

  return (
    <section>
      <Encabezado icono="bi-journal-text" titulo="Bitácora" descripcion="Registro de las acciones de la central, de todos los super administradores.">
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          disabled={!entradas.length}
          onClick={() =>
            descargar(
              `bitacora-central-${new Date(ctx.ahora).toISOString().slice(0, 10)}.csv`,
              aCsv(entradas.map((b) => ({ ...b, fecha: fechaConHoraDoce(b.fecha) })), [
                { clave: "fecha", titulo: "Fecha" },
                { clave: "autor", titulo: "Autor" },
                { clave: "accion", titulo: "Acción" },
                { clave: "detalle", titulo: "Detalle" },
              ]),
            )
          }
        >
          <i className="bi bi-download me-1" aria-hidden="true" /> CSV
        </button>
      </Encabezado>
      <input type="search" className="form-control form-control-sm central-busqueda mb-3" placeholder="Buscar en la bitácora…" aria-label="Buscar en la bitácora" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      {entradas.length === 0 ? (
        <Vacio texto="Sin registros." />
      ) : (
        <ul className="list-group">
          {entradas.slice(0, 200).map((b) => (
            <li key={b.id} className="list-group-item small">
              <span className="texto-secundario">{fechaConHoraDoce(b.fecha)}</span>
              {b.autor && <span className="texto-secundario"> · {b.autor}</span>} · <strong>{b.accion}</strong>
              {b.detalle && <span> · {b.detalle}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
