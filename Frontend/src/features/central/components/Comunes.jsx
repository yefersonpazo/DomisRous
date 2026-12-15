"use client";

// Piezas compartidas por las secciones de la central.
import { useEffect, useId, useRef } from "react";
import { enlacesDeContacto, formatearCelular } from "../dominio/contacto";

/**
 * Botones para comunicarse por WhatsApp, llamada normal, SMS y correo. Cada uno abre la app del
 * equipo con el número (o correo) registrado y, si hay, el mensaje ya escrito.
 * @param {{contacto: {nombre?: string, telefono?: string, correo?: string}, mensaje?: string, asunto?: string,
 *   compacto?: boolean, onUsado?: (medio: string) => void, etiqueta?: string}} props
 */
export function BotonesContacto({ contacto, mensaje = "", asunto = "DomisRous", compacto = false, onUsado, etiqueta }) {
  const enlaces = enlacesDeContacto(contacto, { mensaje, asunto });
  const quien = etiqueta ?? contacto?.nombre ?? "el contacto";
  const sinTelefono = !contacto?.telefono;
  return (
    <div className="central-contacto">
      <div className="btn-group btn-group-sm flex-wrap" role="group" aria-label={`Comunicarse con ${quien}`}>
        {enlaces.map((e) =>
          e.href ? (
            <a
              key={e.id}
              className={`btn ${e.id === "whatsapp" ? "btn-whatsapp" : "btn-outline-secondary"}`}
              href={e.href}
              target={e.id === "whatsapp" ? "_blank" : undefined}
              rel={e.id === "whatsapp" ? "noopener noreferrer" : undefined}
              title={`${e.etiqueta} a ${quien}`}
              onClick={() => onUsado?.(e.id)}
            >
              <i className={`bi ${e.icono}`} aria-hidden="true" />
              {compacto ? <span className="visually-hidden">{`${e.etiqueta} a ${quien}`}</span> : <span className="ms-1">{e.etiqueta}</span>}
            </a>
          ) : (
            <button key={e.id} type="button" className="btn btn-outline-secondary" disabled title={e.motivo}>
              <i className={`bi ${e.icono}`} aria-hidden="true" />
              {compacto ? <span className="visually-hidden">{`${e.etiqueta}: ${e.motivo}`}</span> : <span className="ms-1">{e.etiqueta}</span>}
            </button>
          ),
        )}
      </div>
      {!compacto && (
        <small className={`d-block mt-1 ${sinTelefono ? "text-danger" : "texto-secundario"}`}>
          {sinTelefono ? (
            <>
              <i className="bi bi-exclamation-triangle me-1" aria-hidden="true" />
              Sin número registrado: agrégalo para poder escribirle o llamarle.
            </>
          ) : (
            <>
              <i className="bi bi-telephone me-1" aria-hidden="true" />
              {formatearCelular(contacto.telefono)}
              {contacto?.correo ? ` · ${contacto.correo}` : ""}
            </>
          )}
        </small>
      )}
    </div>
  );
}

/**
 * Ventana modal accesible (Escape y clic fuera la cierran; el foco vuelve a donde estaba).
 * @param {{titulo: string, onCerrar: () => void, children: React.ReactNode, tamano?: "lg"|"xl", pie?: React.ReactNode}} props
 */
export function Modal({ titulo, onCerrar, children, tamano = "lg", pie = null }) {
  const uid = useId();
  const botonCerrar = useRef(null);
  const cerrar = useRef(onCerrar);
  useEffect(() => {
    cerrar.current = onCerrar;
  });

  useEffect(() => {
    const anterior = document.activeElement;
    botonCerrar.current?.focus();
    const alPulsar = (e) => {
      if (e.key === "Escape") cerrar.current();
    };
    document.addEventListener("keydown", alPulsar);
    document.body.classList.add("modal-open");
    return () => {
      document.removeEventListener("keydown", alPulsar);
      document.body.classList.remove("modal-open");
      if (anterior instanceof HTMLElement) anterior.focus();
    };
  }, []);

  return (
    <>
      <div className="modal-backdrop fade show" />
      <div
        className="modal d-block"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${uid}-titulo`}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onCerrar();
        }}
      >
        <div className={`modal-dialog modal-dialog-scrollable modal-${tamano} modal-fullscreen-md-down`}>
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title h5" id={`${uid}-titulo`}>{titulo}</h2>
              <button ref={botonCerrar} type="button" className="btn-close" aria-label="Cerrar" onClick={onCerrar} />
            </div>
            <div className="modal-body">{children}</div>
            {pie && <div className="modal-footer">{pie}</div>}
          </div>
        </div>
      </div>
    </>
  );
}

/** Indicador grande del tablero. */
export function Indicador({ icono, titulo, valor, detalle, tono = "", onClick }) {
  const contenido = (
    <>
      <span className="central-indicador-icono" aria-hidden="true">
        <i className={`bi ${icono}`} />
      </span>
      <span className="central-indicador-texto">
        <span className="central-indicador-titulo">{titulo}</span>
        <strong className="central-indicador-valor">{valor}</strong>
        {detalle && <small>{detalle}</small>}
      </span>
    </>
  );
  return onClick ? (
    <button type="button" className={`central-indicador ${tono}`} onClick={onClick}>
      {contenido}
    </button>
  ) : (
    <div className={`central-indicador ${tono}`}>{contenido}</div>
  );
}

/** Mensajes de error y de éxito de una acción. */
export function Avisos({ error, aviso }) {
  return (
    <>
      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
      {aviso && <div className="alert alert-success py-2" role="status">{aviso}</div>}
    </>
  );
}

/** Encabezado de una sección. */
export function Encabezado({ icono, titulo, descripcion, children }) {
  return (
    <header className="central-encabezado">
      <div>
        <h1>
          <i className={`bi ${icono}`} aria-hidden="true" /> {titulo}
        </h1>
        {descripcion && <p className="texto-secundario mb-0">{descripcion}</p>}
      </div>
      {children && <div className="central-encabezado-acciones">{children}</div>}
    </header>
  );
}

/** Lista vacía. */
export function Vacio({ icono = "bi-inbox", texto }) {
  return (
    <p className="central-vacio">
      <i className={`bi ${icono}`} aria-hidden="true" /> {texto}
    </p>
  );
}

/** Descarga un texto como archivo (CSV de los reportes). */
export function descargar(nombre, contenido, tipo = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
