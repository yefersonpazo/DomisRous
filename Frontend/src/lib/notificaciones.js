// Notificaciones del sistema (las que salen en la barra del móvil o del escritorio).
//
// En Android, Chrome no deja crear `new Notification(...)` desde la página: solo el
// service worker puede mostrarlas (`registration.showNotification`). Este módulo usa
// el service worker cuando está activo y, si no, la API clásica (escritorio, desarrollo).
//
// No es Web Push: la notificación sale mientras la app sigue viva (abierta o en segundo
// plano reciente). Con la app cerrada no llega nada.

/** Mensaje que envía public/sw.js al tocar una notificación (mismo valor que MENSAJE_CLIC). */
export const MENSAJE_CLIC = "domisrous:notificacion-clic";

const ICONO = "/icons/icon-192.png";
/** Silueta monocroma para la barra de estado de Android. */
const INSIGNIA = "/icons/badge-96.png";
/** Máximo de acciones pendientes de clic que se recuerdan. */
const MAX_ACCIONES = 50;

/** Qué hacer al tocar cada notificación, por etiqueta. */
const accionesPorEtiqueta = new Map();
let escuchandoClics = false;

function escucharClics() {
  if (escuchandoClics) return;
  escuchandoClics = true;
  navigator.serviceWorker.addEventListener("message", (evento) => {
    const datos = evento.data;
    if (datos?.tipo !== MENSAJE_CLIC || typeof datos.tag !== "string") return;
    const accion = accionesPorEtiqueta.get(datos.tag);
    accionesPorEtiqueta.delete(datos.tag);
    accion?.();
  });
  // Sin esto, algunos navegadores retienen los mensajes hasta que termina de cargar la página.
  navigator.serviceWorker.startMessages?.();
}

function recordarAccion(etiqueta, accion) {
  accionesPorEtiqueta.delete(etiqueta);
  if (!accion) return;
  accionesPorEtiqueta.set(etiqueta, accion);
  if (accionesPorEtiqueta.size > MAX_ACCIONES) {
    accionesPorEtiqueta.delete(accionesPorEtiqueta.keys().next().value);
  }
}

/** @returns {boolean} true si el usuario concedió el permiso de notificaciones. */
export function notificacionesPermitidas() {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    window.Notification.permission === "granted"
  );
}

/** Registro del service worker con un worker activo, o null. */
async function registroActivo() {
  try {
    if (!("serviceWorker" in navigator)) return null;
    const registro = await navigator.serviceWorker.getRegistration();
    return registro?.active ? registro : null;
  } catch {
    return null;
  }
}

/**
 * Muestra una notificación del sistema si hay permiso. Con la misma etiqueta,
 * la nueva reemplaza a la anterior (y vuelve a sonar).
 * @param {string} titulo
 * @param {{cuerpo?: string, etiqueta: string, alHacerClic?: () => void}} opciones
 *   `alHacerClic` se ejecuta en la página cuando el usuario toca la notificación.
 * @returns {Promise<boolean>} true si se mostró.
 */
export async function mostrarNotificacion(titulo, { cuerpo = "", etiqueta, alHacerClic } = {}) {
  if (!notificacionesPermitidas()) return false;

  const registro = await registroActivo();
  if (registro) {
    try {
      escucharClics();
      recordarAccion(etiqueta, alHacerClic);
      await registro.showNotification(titulo, {
        body: cuerpo,
        tag: etiqueta,
        renotify: true,
        icon: ICONO,
        badge: INSIGNIA,
        data: { tag: etiqueta },
      });
      return true;
    } catch {
      accionesPorEtiqueta.delete(etiqueta);
      // Se intenta con la API clásica.
    }
  }

  try {
    const notificacion = new window.Notification(titulo, { body: cuerpo, tag: etiqueta, icon: ICONO });
    notificacion.onclick = () => {
      window.focus();
      alHacerClic?.();
      notificacion.close();
    };
    return true;
  } catch {
    // Navegador sin service worker que tampoco permite construir Notification.
    return false;
  }
}

/**
 * Pide el permiso de notificaciones en el primer toque o clic del usuario (los navegadores
 * solo lo muestran tras un gesto; en el móvil, `pointerdown` no cuenta como gesto y `click` sí).
 * @returns {() => void} Quita el oyente si aún no se usó.
 */
export function pedirPermisoAlPrimerToque() {
  if (typeof window === "undefined" || !("Notification" in window)) return () => {};
  const opciones = { once: true, capture: true };
  const pedir = () => {
    if (window.Notification.permission === "default") {
      void window.Notification.requestPermission();
    }
  };
  window.addEventListener("click", pedir, opciones);
  return () => window.removeEventListener("click", pedir, opciones);
}
