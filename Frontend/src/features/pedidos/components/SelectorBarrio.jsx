"use client";

// Campo para elegir un barrio de Valledupar escribiendo parte del nombre (combobox accesible).
import { useId, useMemo, useState } from "react";
import { claveBarrio, nombreBarrio } from "../dominio/geo";

const MAX_SUGERENCIAS = 8;

/**
 * @param {{id: string, etiqueta: string, valor: string, barrios: string[], onCambiar: (barrio: string) => void,
 *   error?: string, deshabilitado?: boolean}} props `valor` y `barrios` usan el nombre del catálogo.
 */
export default function SelectorBarrio({ id, etiqueta, valor, barrios, onCambiar, error, deshabilitado = false }) {
  const idLista = useId();
  const idError = useId();
  const [texto, setTexto] = useState(valor ? nombreBarrio(valor) : "");
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(-1);
  const [ultimoValor, setUltimoValor] = useState(valor);

  // Si el valor cambia desde fuera (p. ej. «repetir pedido»), el texto lo sigue.
  if (valor !== ultimoValor) {
    setUltimoValor(valor);
    setTexto(valor ? nombreBarrio(valor) : "");
  }

  const sugerencias = useMemo(() => {
    const buscado = claveBarrio(texto);
    if (!buscado) return barrios.slice(0, MAX_SUGERENCIAS);
    const empiezan = [];
    const contienen = [];
    for (const barrio of barrios) {
      const clave = claveBarrio(barrio);
      if (clave.startsWith(buscado)) empiezan.push(barrio);
      else if (clave.includes(buscado)) contienen.push(barrio);
    }
    return [...empiezan, ...contienen].slice(0, MAX_SUGERENCIAS);
  }, [texto, barrios]);

  function elegir(barrio) {
    setTexto(nombreBarrio(barrio));
    setUltimoValor(barrio);
    setAbierto(false);
    setActivo(-1);
    onCambiar(barrio);
  }

  function alEscribir(evento) {
    const nuevo = evento.target.value;
    setTexto(nuevo);
    setAbierto(true);
    setActivo(-1);
    // Coincidencia exacta: se elige sin tener que tocar la lista.
    const exacto = barrios.find((barrio) => claveBarrio(barrio) === claveBarrio(nuevo));
    onCambiar(exacto ?? "");
  }

  function alTeclear(evento) {
    if (evento.key === "ArrowDown") {
      evento.preventDefault();
      setAbierto(true);
      setActivo((actual) => Math.min(sugerencias.length - 1, actual + 1));
    } else if (evento.key === "ArrowUp") {
      evento.preventDefault();
      setActivo((actual) => Math.max(0, actual - 1));
    } else if (evento.key === "Enter" && abierto && sugerencias.length > 0) {
      evento.preventDefault();
      elegir(sugerencias[Math.max(0, activo)]);
    } else if (evento.key === "Escape") {
      setAbierto(false);
    }
  }

  const mostrarLista = abierto && sugerencias.length > 0;

  return (
    <div className="selector-barrio">
      <label className="form-label" htmlFor={id}>
        {etiqueta}
      </label>
      <div className="selector-barrio-campo">
        <i className="bi bi-geo-alt" aria-hidden="true" />
        <input
          id={id}
          type="text"
          className={`form-control${error ? " is-invalid" : ""}`}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={mostrarLista}
          aria-controls={idLista}
          aria-activedescendant={mostrarLista && activo >= 0 ? `${idLista}-${activo}` : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? idError : undefined}
          autoComplete="off"
          placeholder="Escribe el barrio"
          value={texto}
          disabled={deshabilitado}
          onChange={alEscribir}
          onKeyDown={alTeclear}
          onFocus={() => setAbierto(true)}
          onBlur={() => window.setTimeout(() => setAbierto(false), 120)}
        />
      </div>
      {mostrarLista && (
        <ul className="selector-barrio-lista" role="listbox" id={idLista} aria-label={etiqueta}>
          {sugerencias.map((barrio, indice) => (
            <li
              key={barrio}
              id={`${idLista}-${indice}`}
              role="option"
              aria-selected={indice === activo}
              className={indice === activo ? "activo" : undefined}
              onMouseDown={(evento) => {
                evento.preventDefault();
                elegir(barrio);
              }}
            >
              {nombreBarrio(barrio)}
            </li>
          ))}
        </ul>
      )}
      {abierto && texto && sugerencias.length === 0 && (
        <p className="selector-barrio-vacio" role="status">
          No encontramos ese barrio. Prueba con otro nombre o un barrio cercano.
        </p>
      )}
      {error && (
        <div className="invalid-feedback d-block" id={idError}>
          {error}
        </div>
      )}
    </div>
  );
}
