// Texto de la ventana emergente cuando la otra parte cancela el viaje del usuario.
import { MOTIVOS_VIAJE } from "../../../lib/tiempoReal/eventos.js";

/** Tipos de aviso que guarda el backend (Notificacion.Tipo*). */
export const TIPOS_AVISO = Object.freeze({
  RESERVA_CANCELADA: "reserva-cancelada",
  VIAJE_CANCELADO: "viaje-cancelado",
});

/** Motivos de ViajeActualizado que significan que alguien canceló el viaje. */
export const MOTIVOS_CANCELACION = Object.freeze([
  MOTIVOS_VIAJE.RESERVA_CANCELADA,
  MOTIVOS_VIAJE.VIAJE_CANCELADO,
  MOTIVOS_VIAJE.VIAJE_ELIMINADO,
]);

/**
 * true cuando la cancelación la anuncia el menú (avisos guardados en la base). «En curso»
 * entonces solo se refresca, para que no salgan dos ventanas.
 * @param {{motivo: string}} evento Evento ViajeActualizado normalizado.
 */
export function cancelacionAvisadaPorMenu(evento) {
  return MOTIVOS_CANCELACION.includes(evento?.motivo);
}

const texto = (valor) => (typeof valor === "string" ? valor.trim() : "");

/** " de A a B", o "" si el aviso no trae la ruta. */
function tramo(aviso) {
  const origen = texto(aviso.origen);
  const destino = texto(aviso.destino);
  return origen && destino ? ` de ${origen} a ${destino}` : "";
}

/** Frase de un aviso; null si el tipo no es conocido. */
function frase(aviso) {
  const nombre = texto(aviso.nombreActor);
  if (aviso.tipo === TIPOS_AVISO.RESERVA_CANCELADA) {
    return `${nombre || "Un pasajero"} canceló su reserva en tu viaje${tramo(aviso)}.`;
  }
  if (aviso.tipo === TIPOS_AVISO.VIAJE_CANCELADO) {
    return `${nombre ? `El conductor ${nombre}` : "El conductor"} canceló tu viaje${tramo(aviso)} y tu reserva quedó cancelada.`;
  }
  return null;
}

/**
 * Ventana para los avisos pendientes de /api/notificaciones, o null si no hay nada que
 * mostrar. Varios avisos se juntan en una sola ventana.
 * @param {Array<{idNotificacion: number, tipo: string, nombreActor?: string|null, origen?: string|null, destino?: string|null}>} avisos
 * @param {number} [yaMostradoHasta] Id del último aviso ya mostrado en esta pestaña.
 * @returns {{titulo: string, texto: string, destino: "buscar"|null, etiquetaVer: string|null, hastaId: number}|null}
 *   `destino` es la sección del botón principal (null: solo se cierra); `hastaId` es el id
 *   que se marca como leído al cerrar.
 */
export function ventanaCancelacion(avisos, yaMostradoHasta = 0) {
  if (!Array.isArray(avisos)) return null;
  const nuevos = avisos.filter(
    (a) => Number.isSafeInteger(a?.idNotificacion) && a.idNotificacion > yaMostradoHasta && frase(a),
  );
  if (nuevos.length === 0) return null;

  const hastaId = Math.max(...nuevos.map((a) => a.idNotificacion));
  const alPasajero = nuevos.some((a) => a.tipo === TIPOS_AVISO.VIAJE_CANCELADO);
  const frases = nuevos.map(frase);
  if (alPasajero) {
    frases.push("Si el viaje venía de tu solicitud, esta vuelve a quedar disponible para otros conductores.");
  }

  return {
    titulo: nuevos.length === 1 ? "Cancelaron tu viaje" : `Hubo ${nuevos.length} cancelaciones en tus viajes`,
    texto: frases.join(" "),
    destino: alPasajero ? "buscar" : null,
    etiquetaVer: alPasajero ? "Buscar otro viaje" : null,
    hastaId,
  };
}
