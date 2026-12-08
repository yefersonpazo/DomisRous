"use client";

// Sugerencia bajo un campo de texto libre cuando lo escrito es una sigla conocida
// (por ejemplo «upc» → Universidad Popular Del Cesar).
import { lugarDeAtajo } from "../lib/atajosLugares";
import "./SugerenciaAtajo.css";

/**
 * Muestra el lugar al que lleva la sigla escrita para elegirlo con un toque.
 * El contenedor del campo debe tener `position: relative`.
 * @param {{id: string, valor: string, onElegir: (lugar: string) => void}} props
 *   `id` identifica la lista (para `aria-controls` del campo).
 * @returns Sugerencia o nada si lo escrito no es un atajo.
 */
export default function SugerenciaAtajo({ id, valor, onElegir }) {
  const lugar = lugarDeAtajo(valor);
  if (!lugar || valor.trim() === lugar) return null;

  return (
    <ul className="sugerencia-atajo" id={id} role="listbox" aria-label="Lugar sugerido">
      <li role="option" aria-selected="false">
        <button
          type="button"
          className="sugerencia-atajo__opcion"
          // mousedown evita que el campo pierda el foco antes del clic.
          onMouseDown={(evento) => evento.preventDefault()}
          onClick={() => onElegir(lugar)}
        >
          <i className="bi bi-geo-alt-fill" aria-hidden="true" /> {lugar}
        </button>
      </li>
    </ul>
  );
}
