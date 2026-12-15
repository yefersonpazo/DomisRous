"use client";

// Entrada de la central: pantalla de verificación o consola, bloqueo por inactividad y latido
// que renueva la cookie corta mientras se trabaja.
import { useCallback, useEffect, useRef, useState } from "react";
import AccesoCentral from "./AccesoCentral";
import Consola from "./Consola";
import "../../pedidos/styles/pedidos.css";
import "../styles/central.css";

/** Igual que en el servidor (INACTIVIDAD_CENTRAL_SEGUNDOS). */
const INACTIVIDAD_MS = 15 * 60 * 1000;
/** Se renueva cuando faltan menos de 10 minutos y hubo actividad desde la última renovación. */
const RENOVAR_SI_QUEDAN_MS = 10 * 60 * 1000;
const REVISAR_CADA_MS = 15 * 1000;
const EVENTOS_ACTIVIDAD = ["pointerdown", "keydown", "wheel", "touchstart"];

/**
 * @param {{inicial: {abierta: boolean, expira: number, maximo: number}, usuarioId: string, nombre: string, correo: string}} props
 */
export default function CentralApp({ inicial, usuarioId, nombre, correo }) {
  const [sesion, setSesion] = useState(inicial);
  const [motivo, setMotivo] = useState("");
  const ultimaActividad = useRef(0);
  const ultimaRenovacion = useRef(0);

  const bloquear = useCallback(async (razon = "") => {
    setSesion({ abierta: false, expira: 0, maximo: 0 });
    setMotivo(razon);
    await fetch("/api/central/acceso", { method: "DELETE", cache: "no-store" }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!sesion.abierta) return undefined;
    const ahora = Date.now();
    ultimaActividad.current = ahora;
    ultimaRenovacion.current = ahora;
    const marcar = () => {
      ultimaActividad.current = Date.now();
    };
    EVENTOS_ACTIVIDAD.forEach((e) => window.addEventListener(e, marcar, { passive: true }));

    const revisar = async () => {
      const momento = Date.now();
      if (momento - ultimaActividad.current >= INACTIVIDAD_MS) {
        await bloquear("La central se bloqueó por inactividad.");
        return;
      }
      if (sesion.maximo && momento >= sesion.maximo) {
        await bloquear("Pasaron 8 horas desde tu última verificación: verifícate de nuevo.");
        return;
      }
      const hayActividadNueva = ultimaActividad.current > ultimaRenovacion.current;
      if (hayActividadNueva && sesion.expira - momento < RENOVAR_SI_QUEDAN_MS) {
        ultimaRenovacion.current = momento;
        const respuesta = await fetch("/api/central/acceso", { method: "PUT", cache: "no-store" }).catch(() => null);
        const datos = await respuesta?.json().catch(() => null);
        if (respuesta?.ok && datos?.abierta) {
          setSesion({ abierta: true, expira: datos.expira, maximo: datos.maximo });
        } else if (respuesta && (respuesta.status === 401 || respuesta.status === 404)) {
          await bloquear("Tu verificación caducó: verifícate de nuevo.");
        }
      } else if (momento >= sesion.expira) {
        await bloquear("Tu verificación caducó: verifícate de nuevo.");
      }
    };
    const intervalo = window.setInterval(() => void revisar(), REVISAR_CADA_MS);
    // Al volver a la pestaña se revisa enseguida (el temporizador se frena en segundo plano).
    const alVolver = () => document.visibilityState === "visible" && void revisar();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
      EVENTOS_ACTIVIDAD.forEach((e) => window.removeEventListener(e, marcar));
    };
  }, [sesion.abierta, sesion.expira, sesion.maximo, bloquear]);

  if (!sesion.abierta) {
    return (
      <AccesoCentral
        correo={correo}
        motivo={motivo}
        onAbierta={({ expira, maximo }) => {
          setMotivo("");
          setSesion({ abierta: true, expira, maximo });
        }}
      />
    );
  }

  return (
    <Consola
      usuarioId={usuarioId}
      nombre={nombre}
      expira={sesion.expira}
      maximo={sesion.maximo}
      onBloquear={() => void bloquear("Bloqueaste la central.")}
      onCaducada={() => void bloquear("Tu verificación caducó: verifícate de nuevo.")}
    />
  );
}
