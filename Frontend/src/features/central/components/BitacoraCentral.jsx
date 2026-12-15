"use client";

// Bitácora: todo lo que se hizo en la central, del más reciente al más antiguo. Los accesos a la
// central (aperturas, bloqueos e intentos fallidos) quedan además en el registro del servidor.
import { useState } from "react";
import { fechaConHoraDoce } from "../../../lib/formatoHora";
import { claveBarrio } from "../../pedidos/dominio/geo";
import { aCsv } from "../dominio/operacion";
import { obtenerServicioCentral } from "../servicios";
import { obtenerServicioPedidos } from "../../pedidos/servicios";
import { Encabezado, Vacio, descargar } from "./Comunes";

export default function BitacoraCentral({ ctx }) {
  const [busqueda, setBusqueda] = useState("");
  const buscado = claveBarrio(busqueda);
  const entradas = [...ctx.central.bitacora].reverse().filter((b) => !buscado || claveBarrio(`${b.accion} ${b.detalle}`).includes(buscado));

  async function reiniciar() {
    if (!window.confirm("¿Borrar todos los datos de demostración de la central y de los pedidos en este equipo? No afecta cuentas ni domiciliarios de la app.")) return;
    await obtenerServicioCentral().reiniciar();
    await obtenerServicioPedidos().reiniciar();
  }

  return (
    <section>
      <Encabezado icono="bi-journal-text" titulo="Bitácora" descripcion="Registro de las acciones de la central en este equipo.">
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          disabled={!entradas.length}
          onClick={() =>
            descargar(
              `bitacora-central-${new Date(ctx.ahora).toISOString().slice(0, 10)}.csv`,
              aCsv(entradas.map((b) => ({ ...b, fecha: fechaConHoraDoce(b.fecha) })), [
                { clave: "fecha", titulo: "Fecha" },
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
              <span className="texto-secundario">{fechaConHoraDoce(b.fecha)}</span> · <strong>{b.accion}</strong>
              {b.detalle && <span> · {b.detalle}</span>}
            </li>
          ))}
        </ul>
      )}
      <div className="alert alert-light border small mt-4">
        <strong>Datos de demostración.</strong> Mientras se construye la API de pedidos (fase 2), los pedidos, clientes, comercios, cupones,
        pagos y reclamos de la central se guardan en este navegador.{" "}
        <button type="button" className="btn btn-link btn-sm p-0 align-baseline text-danger" onClick={() => void reiniciar()}>
          Reiniciar datos de demostración
        </button>
      </div>
    </section>
  );
}
