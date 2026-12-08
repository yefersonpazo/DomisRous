"use client";

import { useState } from "react";
import { hora24DesdeDoce, partesDoce } from "../lib/formatoHora";
import "./SelectorHora.css";

const VACIAS = { hora: "", minutos: "", periodo: "" };
const HORAS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTOS = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

/**
 * Selector de hora en formato de 12 horas (hora, minutos y a. m./p. m.).
 * Se usa en lugar de <input type="time">, cuyo formato depende del dispositivo.
 * Recibe y entrega la hora en 24 horas («HH:mm»), que es lo que espera la API.
 * @param {{id: string, value: string, onChange: (valor: string) => void, required?: boolean, etiqueta?: string}} props
 *   `onChange` recibe «HH:mm», o "" mientras falte alguna parte o si se quita la hora.
 */
export default function SelectorHora({ id, value, onChange, required = false, etiqueta = "Hora" }) {
  const [partes, setPartes] = useState(() => partesDoce(value) ?? VACIAS);
  const [ultimoValor, setUltimoValor] = useState(value);

  // El valor cambió desde fuera (p. ej. al editar o limpiar el formulario).
  if (value !== ultimoValor) {
    setUltimoValor(value);
    setPartes(partesDoce(value) ?? VACIAS);
  }

  function cambiar(campo, valor) {
    let nuevas = { ...partes, [campo]: valor };
    if (campo === "hora" && !valor) nuevas = VACIAS;
    else if (campo === "hora" && !nuevas.minutos) nuevas.minutos = "00";
    setPartes(nuevas);
    const resultado = hora24DesdeDoce(nuevas.hora, nuevas.minutos, nuevas.periodo);
    setUltimoValor(resultado);
    onChange(resultado);
  }

  return (
    <div className="selector-hora" role="group" aria-label={etiqueta}>
      <select
        id={id}
        className="form-select"
        aria-label={`${etiqueta}: hora`}
        value={partes.hora}
        onChange={(evento) => cambiar("hora", evento.target.value)}
        required={required}
      >
        <option value="">{required ? "--" : "Sin hora"}</option>
        {HORAS.map((hora) => (
          <option key={hora} value={hora}>{hora}</option>
        ))}
      </select>
      <span className="selector-hora-separador" aria-hidden="true">:</span>
      <select
        className="form-select"
        aria-label={`${etiqueta}: minutos`}
        value={partes.minutos}
        onChange={(evento) => cambiar("minutos", evento.target.value)}
        required={required || Boolean(partes.hora)}
        disabled={!required && !partes.hora}
      >
        <option value="">--</option>
        {MINUTOS.map((minutos) => (
          <option key={minutos} value={minutos}>{minutos}</option>
        ))}
      </select>
      <select
        className="form-select"
        aria-label={`${etiqueta}: a. m. o p. m.`}
        value={partes.periodo}
        onChange={(evento) => cambiar("periodo", evento.target.value)}
        required={required || Boolean(partes.hora)}
        disabled={!required && !partes.hora}
      >
        <option value="">--</option>
        <option value="am">a. m.</option>
        <option value="pm">p. m.</option>
      </select>
    </div>
  );
}
