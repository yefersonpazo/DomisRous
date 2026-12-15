// Piezas comunes de los servicios que hablan con la API (pedidos y central):
// peticiones JSON con errores legibles y avisos de cambios.

/**
 * Hace una petición a las rutas /api de Next.js y devuelve el JSON (o null si no hay cuerpo).
 * @param {typeof fetch} pedir
 * @param {string} url
 * @param {{metodo?: string, cuerpo?: object|FormData}} [opciones]
 * @throws {Error} Con el mensaje del servidor; `estado` lleva el código HTTP.
 */
export async function pedirJson(pedir, url, { metodo = "GET", cuerpo } = {}) {
  const esFormulario = typeof FormData !== "undefined" && cuerpo instanceof FormData;
  const respuesta = await pedir(url, {
    method: metodo,
    cache: "no-store",
    headers: cuerpo && !esFormulario ? { "Content-Type": "application/json" } : undefined,
    body: cuerpo ? (esFormulario ? cuerpo : JSON.stringify(cuerpo)) : undefined,
  });
  if (respuesta.status === 204) return null;
  const texto = await respuesta.text();
  let datos = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    datos = null;
  }
  if (!respuesta.ok) {
    const error = new Error(datos?.error || "No se pudo completar la solicitud.");
    error.estado = respuesta.status;
    if (datos?.bloqueada) error.bloqueada = true;
    throw error;
  }
  return datos;
}

/**
 * Avisos de «los datos cambiaron»: llegan por tiempo real (evento PedidoActualizado) y, como
 * respaldo, por una consulta periódica mientras la pestaña está visible (más seguida si el
 * tiempo real no está conectado). También se avisa tras cada cambio propio.
 * @param {{ventana?: Window|null, documento?: Document|null, obtenerGestor?: () => any,
 *   cadaMs?: number, cadaMsSinTiempoReal?: number}} opciones
 */
export function crearAvisosCambios({
  ventana = null,
  documento = null,
  obtenerGestor = null,
  cadaMs = 30_000,
  cadaMsSinTiempoReal = 8_000,
} = {}) {
  const oyentes = new Set();
  let bajas = [];
  let ultimo = 0;

  const avisar = () => {
    ultimo = Date.now();
    for (const oyente of [...oyentes]) oyente();
  };
  const visible = () => !documento || documento.visibilityState === "visible";

  function iniciar() {
    if (!ventana) return;
    let gestor = null;
    try {
      gestor = obtenerGestor?.() ?? null;
    } catch {
      gestor = null;
    }
    if (gestor) {
      bajas.push(gestor.on("PedidoActualizado", avisar));
      bajas.push(gestor.alResincronizar(avisar));
      bajas.push(gestor.usar());
    }
    const intervalo = ventana.setInterval(() => {
      if (!visible()) return;
      const conectado = gestor?.estadoActual?.() === "conectado";
      if (Date.now() - ultimo >= (conectado ? cadaMs : cadaMsSinTiempoReal)) avisar();
    }, 2_000);
    bajas.push(() => ventana.clearInterval(intervalo));
    const alVolver = () => visible() && avisar();
    documento?.addEventListener?.("visibilitychange", alVolver);
    bajas.push(() => documento?.removeEventListener?.("visibilitychange", alVolver));
    ultimo = Date.now();
  }

  function detener() {
    for (const baja of bajas) baja();
    bajas = [];
  }

  return {
    avisar,
    /** Recibe un aviso cada vez que los datos pueden haber cambiado. Devuelve la baja. */
    suscribir(oyente) {
      oyentes.add(oyente);
      if (oyentes.size === 1) iniciar();
      return () => {
        oyentes.delete(oyente);
        if (oyentes.size === 0) detener();
      };
    },
  };
}
