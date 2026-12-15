// Secciones de la plataforma por modo (icono de Bootstrap Icons, normal y activo).

export const MODOS = Object.freeze({
  CLIENTE: "cliente",
  DOMICILIARIO: "domiciliario",
});

export const NAVEGACION = Object.freeze({
  [MODOS.CLIENTE]: [
    { id: "inicio", label: "Inicio", icono: "bi-house-door", iconoActivo: "bi-house-door-fill" },
    { id: "pedir", label: "Pedir", icono: "bi-plus-lg", iconoActivo: "bi-plus-lg", destacado: true },
    { id: "pedidos", label: "Mis pedidos", icono: "bi-bag", iconoActivo: "bi-bag-fill" },
    { id: "mensajes", label: "Mensajes", icono: "bi-chat", iconoActivo: "bi-chat-fill" },
    { id: "cuenta", label: "Cuenta", icono: "bi-person", iconoActivo: "bi-person-fill" },
  ],
  [MODOS.DOMICILIARIO]: [
    { id: "disponibles", label: "Pedidos", icono: "bi-lightning-charge", iconoActivo: "bi-lightning-charge-fill" },
    { id: "entrega", label: "Mi entrega", icono: "bi-geo-alt", iconoActivo: "bi-geo-alt-fill" },
    { id: "ganancias", label: "Ganancias", icono: "bi-wallet2", iconoActivo: "bi-wallet-fill" },
    { id: "mensajes", label: "Mensajes", icono: "bi-chat", iconoActivo: "bi-chat-fill" },
    { id: "cuenta", label: "Cuenta", icono: "bi-person", iconoActivo: "bi-person-fill" },
  ],
});

/** Vista con la que abre cada modo. */
export const VISTA_INICIAL = Object.freeze({
  [MODOS.CLIENTE]: "inicio",
  [MODOS.DOMICILIARIO]: "disponibles",
});

/** Vistas que no están en las barras pero tienen nombre (para la flecha «volver»). */
const OTRAS_VISTAS = {
  pedido: "Detalle del pedido",
  configuracion: "Configuración",
  calificaciones: "Calificaciones",
  administracion: "Administración",
};

/**
 * Nombre visible de una vista.
 * @param {string} id Identificador (sin parámetro).
 * @returns {string}
 */
export function etiquetaDeVista(id) {
  if (OTRAS_VISTAS[id]) return OTRAS_VISTAS[id];
  for (const enlaces of Object.values(NAVEGACION)) {
    const enlace = enlaces.find((item) => item.id === id);
    if (enlace) return enlace.label;
  }
  return id;
}

/** Modo al que pertenece una vista exclusiva (o null si es compartida). */
export function modoDeVista(id) {
  if (["inicio", "pedir", "pedidos", "pedido"].includes(id)) return MODOS.CLIENTE;
  if (["disponibles", "entrega", "ganancias"].includes(id)) return MODOS.DOMICILIARIO;
  return null;
}
