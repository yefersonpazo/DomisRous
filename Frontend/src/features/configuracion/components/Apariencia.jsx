// Sección de Configuración para elegir el tema: claro, oscuro o según el dispositivo.
import useTema from "../../../hooks/useTema";

const OPCIONES = [
  { valor: "claro", titulo: "Claro", descripcion: "Fondo claro y texto oscuro.", icono: "bi-sun-fill" },
  { valor: "oscuro", titulo: "Oscuro", descripcion: "Fondo oscuro, más cómodo de noche.", icono: "bi-moon-stars-fill" },
  {
    valor: "sistema",
    titulo: "Según el dispositivo",
    descripcion: "Cambia solo cuando tu celular o computador cambia de modo.",
    icono: "bi-circle-half",
  },
];

/**
 * Selector del tema. El cambio se aplica al instante y se guarda en este
 * dispositivo.
 * @returns Sección de apariencia.
 */
export default function Apariencia() {
  const { preferencia, tema, cambiarPreferencia } = useTema();

  return (
    <div>
      <h5 className="config-titulo">Apariencia</h5>
      <p className="config-ayuda">
        Elige cómo se ve DomisRous. Se guarda en este dispositivo.
      </p>

      <fieldset className="tema-opciones">
        <legend className="visually-hidden">Tema de color</legend>
        {OPCIONES.map((opcion) => (
          <label
            key={opcion.valor}
            className={"tema-opcion" + (preferencia === opcion.valor ? " seleccionada" : "")}
          >
            <input
              type="radio"
              name="tema"
              value={opcion.valor}
              checked={preferencia === opcion.valor}
              onChange={() => cambiarPreferencia(opcion.valor)}
            />
            <i className={`bi ${opcion.icono} tema-opcion-icono`} aria-hidden="true" />
            <span className="tema-opcion-texto">
              <strong>{opcion.titulo}</strong>
              <small>{opcion.descripcion}</small>
            </span>
          </label>
        ))}
      </fieldset>

      {preferencia === "sistema" && (
        <p className="config-ayuda mt-3 mb-0" aria-live="polite">
          Ahora se ve en modo {tema === "oscuro" ? "oscuro" : "claro"}.
        </p>
      )}
    </div>
  );
}
