// Casilla de aceptación de los términos, con enlace al texto completo.
"use client";

/**
 * Casilla controlada para aceptar los términos y la autorización de datos.
 * @param {{enlace?: string, textoEnlace?: string, id?: string, aceptado: boolean, onChange: (aceptado: boolean) => void, disabled?: boolean, texto?: string, required?: boolean}} props
 *   Estado y acción de la casilla; `texto` completa la frase «Acepto …».
 * @returns Casilla con su etiqueta.
 */
export default function AceptarTerminos({
  id = "acepta-terminos",
  aceptado,
  onChange,
  disabled = false,
  texto = "los términos y condiciones y autorizo el tratamiento de mis datos personales",
  required = false,
  enlace = "/terminos",
  textoEnlace = "Leer términos",
}) {
  return (
    <div className="form-check mt-3 text-start">
      <input
        id={id}
        type="checkbox"
        className="form-check-input"
        checked={aceptado}
        onChange={(evento) => onChange(evento.target.checked)}
        disabled={disabled}
        required={required}
      />
      <label htmlFor={id} className="form-check-label small">
        Acepto {texto}.{" "}
        <a href={enlace} target="_blank" rel="noopener noreferrer">
          {textoEnlace}
        </a>
      </label>
    </div>
  );
}
