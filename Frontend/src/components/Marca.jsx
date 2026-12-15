// Marca de DomisRous: un pin de ubicación con una caja, sobre el naranja de la marca.

/**
 * @param {{tamano?: number, conTexto?: boolean, className?: string}} props
 * @returns Logo en SVG (decorativo si va con el nombre al lado).
 */
export default function Marca({ tamano = 36, conTexto = true, className = "" }) {
  return (
    <span className={`marca ${className}`.trim()}>
      <svg width={tamano} height={tamano} viewBox="0 0 48 48" aria-hidden={conTexto ? "true" : undefined} role={conTexto ? undefined : "img"}>
        {!conTexto && <title>DomisRous</title>}
        <rect width="48" height="48" rx="14" fill="#c2410c" />
        <path
          d="M24 8c-7 0-12.5 5.4-12.5 12.2 0 8.6 10.6 18 11.3 18.6a1.8 1.8 0 0 0 2.4 0c.7-.6 11.3-10 11.3-18.6C36.5 13.4 31 8 24 8z"
          fill="#fff"
        />
        <path d="M18.5 17.6 24 14.8l5.5 2.8v6.2L24 26.6l-5.5-2.8z" fill="#c2410c" />
        <path d="M18.5 17.6 24 20.4l5.5-2.8M24 20.4v6.2" stroke="#fff" strokeWidth="1.4" fill="none" strokeLinejoin="round" />
      </svg>
      {conTexto && (
        <span className="marca-texto">
          Domis<span>Rous</span>
        </span>
      )}
    </span>
  );
}
