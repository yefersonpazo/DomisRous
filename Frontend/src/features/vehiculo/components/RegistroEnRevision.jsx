// Aviso al domiciliario mientras un administrador revisa los documentos de su vehículo.
"use client";

/**
 * Se muestra en el modo domiciliario hasta que el vehículo se aprueba.
 * @param {{vehiculo: {tipo?: string, marca?: string|null, modelo?: string}, onActualizar: () => void}} props
 *   Vehículo enviado y acción para volver a consultar su estado.
 * @returns Panel de registro en revisión.
 */
export default function RegistroEnRevision({ vehiculo, onActualizar }) {
  const descripcion = [vehiculo?.tipo, vehiculo?.marca, vehiculo?.modelo].filter(Boolean).join(" · ");

  return (
    <div className="vista d-flex justify-content-center py-4">
      <section className="registro-vehiculo__card w-100 p-4 p-md-5 border rounded-4 shadow" aria-labelledby="registro-en-revision">
        <div className="d-flex align-items-center gap-3 mb-3">
          <span className="registro-vehiculo__icon d-flex align-items-center justify-content-center flex-shrink-0 rounded-4" aria-hidden="true">
            <i className="bi bi-hourglass-split" />
          </span>
          <div>
            <h3 className="h4 fw-bold mb-1" id="registro-en-revision">Tu registro está en revisión</h3>
            {descripcion && <p className="text-secondary mb-0">{descripcion}</p>}
          </div>
        </div>

        <p>
          Recibimos tus datos y documentos. Un administrador los está verificando para confirmar que
          todo esté en regla.
        </p>
        <ul className="mb-4">
          <li>Mientras tanto no puedes aceptar pedidos. Puedes seguir pidiendo domicilios en el modo cliente.</li>
          <li>Tu vehículo y sus fotos no se muestran a otros usuarios hasta que se apruebe.</li>
          <li>Si algo no está bien, aquí verás el motivo y podrás enviar tus documentos de nuevo.</li>
        </ul>

        <button type="button" className="btn btn-outline-primary" onClick={onActualizar}>
          <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" /> Consultar de nuevo
        </button>
      </section>
    </div>
  );
}
