"use client";

// Consulta si el usuario puede repartir: necesita un vehículo aprobado por un administrador.
import { useCallback, useEffect, useState } from "react";
import { mensajeDeError } from "../../../lib/conexion";
import { estadoVerificacion } from "../utils/verificacionDomiciliario";

/**
 * Estado del registro como domiciliario, a partir de /api/vehiculo (datos reales del backend).
 * @returns {{estado: "cargando"|"sin-registro"|"pendiente"|"aprobado"|"rechazado"|"error", vehiculo: object|null,
 *   error: string, recargar: () => void, establecer: (vehiculo: object|null) => void}}
 */
export function useVerificacionDomiciliario() {
  const [vehiculo, setVehiculo] = useState(null);
  const [estado, setEstado] = useState("cargando");
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const controlador = new AbortController();
    (async () => {
      try {
        const respuesta = await fetch("/api/vehiculo", { cache: "no-store", signal: controlador.signal });
        const cuerpo = await respuesta.json().catch(() => null);
        if (!respuesta.ok) throw new Error(cuerpo?.error || "No se pudo consultar tu registro de domiciliario.");
        const encontrado = cuerpo?.vehiculo ?? null;
        setVehiculo(encontrado);
        setEstado(encontrado ? estadoVerificacion(encontrado) : "sin-registro");
        setError("");
      } catch (causa) {
        if (causa.name === "AbortError") return;
        setError(mensajeDeError(causa, "No se pudo consultar tu registro de domiciliario."));
        setEstado("error");
      }
    })();
    return () => controlador.abort();
  }, [intento]);

  const recargar = useCallback(() => {
    setEstado("cargando");
    setIntento((valor) => valor + 1);
  }, []);

  /** Actualiza el estado con el vehículo que devolvió un registro recién enviado. */
  const establecer = useCallback((nuevo) => {
    setVehiculo(nuevo);
    setEstado(nuevo ? estadoVerificacion(nuevo) : "sin-registro");
  }, []);

  return { estado, vehiculo, error, recargar, establecer };
}

/** Descripción corta del vehículo: «Moto · Yamaha FZ». */
export function descripcionVehiculo(vehiculo) {
  if (!vehiculo) return "";
  const tipo = { Automovil: "Carro", Moto: "Moto", "Bicicleta electrica": "Bicicleta eléctrica" }[vehiculo.tipo] ?? vehiculo.tipo;
  const marcaModelo = [vehiculo.marca, vehiculo.modelo].filter(Boolean).join(" ");
  return [tipo, marcaModelo].filter(Boolean).join(" · ");
}
