// Estados de un pedido (mandado punto a punto) y las acciones que los cambian.
// Lógica pura: no depende de React, del navegador ni de la capa de datos.

/** Estados por los que pasa un pedido. */
export const ESTADOS = Object.freeze({
  BUSCANDO: "buscando",
  ASIGNADO: "asignado",
  EN_CAMINO: "en-camino",
  ENTREGADO: "entregado",
  CANCELADO: "cancelado",
});

/** Orden del recorrido normal, para la línea de tiempo. */
export const RECORRIDO = Object.freeze([
  ESTADOS.BUSCANDO,
  ESTADOS.ASIGNADO,
  ESTADOS.EN_CAMINO,
  ESTADOS.ENTREGADO,
]);

/** Textos e iconos (Bootstrap Icons) de cada estado, según quién lo mire. */
export const INFO_ESTADO = Object.freeze({
  [ESTADOS.BUSCANDO]: {
    etiqueta: "Buscando domiciliario",
    corta: "Buscando",
    icono: "bi-search",
    tono: "espera",
    cliente: "Estamos avisando a los domiciliarios cercanos.",
    domiciliario: "Disponible para aceptar.",
  },
  [ESTADOS.ASIGNADO]: {
    etiqueta: "Domiciliario en camino a recoger",
    corta: "Asignado",
    icono: "bi-person-check",
    tono: "activo",
    cliente: "Un domiciliario aceptó tu pedido y va hacia el punto de recogida.",
    domiciliario: "Ve al punto de recogida.",
  },
  [ESTADOS.EN_CAMINO]: {
    etiqueta: "En camino a la entrega",
    corta: "En camino",
    icono: "bi-scooter",
    tono: "activo",
    cliente: "Tu pedido ya fue recogido y va hacia la dirección de entrega.",
    domiciliario: "Lleva el pedido a la dirección de entrega.",
  },
  [ESTADOS.ENTREGADO]: {
    etiqueta: "Entregado",
    corta: "Entregado",
    icono: "bi-check2-circle",
    tono: "exito",
    cliente: "El pedido llegó a su destino.",
    domiciliario: "Entrega completada.",
  },
  [ESTADOS.CANCELADO]: {
    etiqueta: "Cancelado",
    corta: "Cancelado",
    icono: "bi-x-circle",
    tono: "cancelado",
    cliente: "Este pedido se canceló.",
    domiciliario: "Este pedido se canceló.",
  },
});

/** Acciones sobre un pedido y quién puede hacerlas. */
export const ACCIONES = Object.freeze({
  ACEPTAR: "aceptar",
  RECOGER: "recoger",
  ENTREGAR: "entregar",
  LIBERAR: "liberar",
  CANCELAR: "cancelar",
});

const TRANSICIONES = Object.freeze({
  [ACCIONES.ACEPTAR]: { desde: [ESTADOS.BUSCANDO], hacia: ESTADOS.ASIGNADO, rol: "domiciliario" },
  [ACCIONES.RECOGER]: { desde: [ESTADOS.ASIGNADO], hacia: ESTADOS.EN_CAMINO, rol: "domiciliario" },
  [ACCIONES.ENTREGAR]: { desde: [ESTADOS.EN_CAMINO], hacia: ESTADOS.ENTREGADO, rol: "domiciliario" },
  // El domiciliario suelta un pedido que aún no recoge: vuelve a buscar a otro.
  [ACCIONES.LIBERAR]: { desde: [ESTADOS.ASIGNADO], hacia: ESTADOS.BUSCANDO, rol: "domiciliario" },
  // El cliente cancela mientras nadie tenga el paquete en la mano.
  [ACCIONES.CANCELAR]: { desde: [ESTADOS.BUSCANDO, ESTADOS.ASIGNADO], hacia: ESTADOS.CANCELADO, rol: "cliente" },
});

/**
 * Estado al que lleva una acción, o null si no se permite desde el estado actual.
 * @param {string} estado Estado actual.
 * @param {string} accion Una de ACCIONES.
 * @returns {string|null}
 */
export function estadoTrasAccion(estado, accion) {
  const regla = TRANSICIONES[accion];
  return regla && regla.desde.includes(estado) ? regla.hacia : null;
}

/** Rol que puede ejecutar la acción ("cliente" o "domiciliario"). */
export function rolDeAccion(accion) {
  return TRANSICIONES[accion]?.rol ?? null;
}

/** true si el pedido sigue abierto (ni entregado ni cancelado). */
export function estaActivo(estado) {
  return estado !== ESTADOS.ENTREGADO && estado !== ESTADOS.CANCELADO;
}

/** Posición del estado en el recorrido normal (-1 si fue cancelado). */
export function pasoDelRecorrido(estado) {
  return RECORRIDO.indexOf(estado);
}

/** Avance del pedido entre 0 y 1, para barras de progreso. */
export function progresoDelPedido(estado) {
  const paso = pasoDelRecorrido(estado);
  return paso < 0 ? 0 : paso / (RECORRIDO.length - 1);
}
