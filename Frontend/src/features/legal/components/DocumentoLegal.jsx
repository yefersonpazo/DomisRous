// Plantilla común de las páginas legales: encabezado, índice y secciones.
import Link from "next/link";
import {
  CORREO_CONTACTO,
  FECHA_TERMINOS,
  RESPONSABLE,
  VERSION_TERMINOS,
} from "../constants/terminos";
import "../styles/terminos.css";

/**
 * Página pública con un documento legal.
 * @param {{titulo: string, secciones: Array<{id: string, titulo: string, parrafos?: string[], items?: string[]}>}} props
 *   Título y secciones del documento.
 * @returns Documento con índice y secciones.
 */
export default function DocumentoLegal({ titulo, secciones }) {
  return (
    <div className="register-page terminos-pagina">
      <article className="card shadow rounded-4 p-4 terminos-tarjeta">
        <div className="mb-2">
          <Link href="/register" className="btn-volver-vista" aria-label="Volver al registro">
            <i className="bi bi-arrow-left" aria-hidden="true" />
            <span>Volver</span>
          </Link>
        </div>
        <h2 className="display-6 text-center fw-bold text-primary mb-1">Cozymov</h2>
        <h1 className="h3 text-center mb-1">{titulo}</h1>
        <p className="text-center text-muted small mb-4">
          Versión {VERSION_TERMINOS} · {FECHA_TERMINOS}
          <br />
          Responsable: {RESPONSABLE}
          {CORREO_CONTACTO && <> · {CORREO_CONTACTO}</>}
        </p>

        <nav aria-label="Índice" className="terminos-indice mb-4">
          {secciones.map((seccion) => (
            <a key={seccion.id} href={`#${seccion.id}`}>
              {seccion.titulo}
            </a>
          ))}
        </nav>

        {secciones.map((seccion) => (
          <section key={seccion.id} id={seccion.id} className="terminos-seccion">
            <h2 className="h5">{seccion.titulo}</h2>
            {seccion.parrafos?.map((parrafo) => <p key={parrafo}>{parrafo}</p>)}
            {seccion.items && (
              <ul>
                {seccion.items.map((item) => <li key={item}>{item}</li>)}
              </ul>
            )}
          </section>
        ))}

        {CORREO_CONTACTO && (
          <p className="terminos-contacto">
            Consultas y ejercicio de tus derechos sobre tus datos: <a href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a>
          </p>
        )}
      </article>
    </div>
  );
}
