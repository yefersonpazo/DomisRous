// Capa de datos de los pedidos: llama a la API (rutas /api/pedidos de Next.js, que a su vez
// llaman al backend con el usuario de la sesión). Los datos viven en la base de datos.
// Las pantallas no saben de dónde salen: usan los mismos métodos asíncronos y `suscribir`.
//
// La identidad nunca sale del navegador: los parámetros `idCliente`/`idDomiciliario` se conservan
// en la firma por compatibilidad con las vistas, pero el servidor usa siempre el de la sesión.
import { coordenadaDeBarrio, metrosEntre } from "../dominio/geo.js";
import { distanciaPorCalles } from "../dominio/tarifa.js";
import { crearAvisosCambios, pedirJson } from "./api.js";

/** Distancia supuesta cuando un barrio no tiene coordenadas en el catálogo (igual que el servidor). */
export const DISTANCIA_POR_DEFECTO = 3000;

const texto = (valor) => (typeof valor === "string" ? valor : "");
const punto = (p) => ({
  barrio: texto(p?.barrio),
  direccion: texto(p?.direccion),
  referencia: texto(p?.referencia),
  contacto: texto(p?.contacto),
  telefono: texto(p?.telefono),
});

/**
 * Convierte el pedido de la API a la forma que usan las vistas.
 * @param {object} p Pedido de la API.
 * @param {"app"|"central"} [contexto] En la central los ids distinguen repartidores del equipo
 *   (su id) de cuentas de la app («u-ID»), y clientes de la agenda de los de la app.
 */
export function normalizarPedido(p, contexto = "app") {
  if (!p) return null;
  const central = contexto === "central";
  const idCliente = p.cliente?.idUsuario ?? null;
  const idClienteCentral = p.cliente?.idClienteCentral ?? null;
  const d = p.domiciliario;
  let idDomiciliario = "";
  if (d) {
    if (central) idDomiciliario = d.idRepartidor ? String(d.idRepartidor) : d.idUsuario ? `u-${d.idUsuario}` : "";
    else idDomiciliario = d.idUsuario ? String(d.idUsuario) : "";
  }
  return {
    id: String(p.id),
    codigo: p.codigo,
    tipo: p.tipo,
    descripcion: p.descripcion,
    tamano: p.tamano,
    compra: p.compra ? { valorEstimado: Number(p.compra.valorEstimado) } : null,
    recogida: punto(p.recogida),
    entrega: punto(p.entrega),
    notas: texto(p.notas),
    pago: p.pago,
    distanciaMetros: Number(p.distanciaMetros) || 0,
    tarifa: { envio: p.tarifa?.envio ?? 0, recargoCompra: p.tarifa?.recargoCompra ?? 0, total: p.tarifa?.total ?? 0 },
    estado: p.estado,
    historial: (p.historial ?? []).map((h) => ({ estado: h.estado, fecha: h.fecha, ...(h.porCentral ? { por: "central" } : {}) })),
    cliente: {
      id: central
        ? idClienteCentral
          ? String(idClienteCentral)
          : idCliente
            ? `u-${idCliente}`
            : `tel-${p.entrega?.telefono ?? ""}`
        : idCliente
          ? String(idCliente)
          : "",
      nombre: p.cliente?.nombre || "Cliente",
    },
    domiciliario: d
      ? {
          id: idDomiciliario,
          nombre: d.nombre,
          vehiculo: d.vehiculo,
          calificacion: Number.isFinite(d.calificacion) ? d.calificacion : null,
          ...(central && d.telefono ? { telefono: d.telefono } : {}),
          ...(central ? { idUsuario: d.idUsuario ?? null, idRepartidor: d.idRepartidor ?? null } : {}),
        }
      : null,
    calificacion: p.calificacion ? { estrellas: p.calificacion.estrellas, comentario: p.calificacion.comentario ?? "", fecha: p.calificacion.fecha } : null,
    motivoCancelacion: p.motivoCancelacion ?? null,
    origen: p.origen,
    canal: p.canal,
    creadoEn: p.creadoEn,
    actualizadoEn: p.actualizadoEn,
  };
}

/** Id numérico para la URL (los de la vista son texto). */
function idUrl(id) {
  const limpio = String(id ?? "");
  if (!/^\d{1,18}$/.test(limpio)) throw new Error("No encontramos ese pedido.");
  return limpio;
}

/**
 * Crea el servicio de pedidos.
 * @param {object} opciones
 * @param {typeof fetch} [opciones.pedir] fetch del navegador.
 * @param {() => Promise<Record<string, [number, number]>>} [opciones.cargarCatalogo] Barrios y coordenadas.
 * @param {ReturnType<typeof crearAvisosCambios>} [opciones.avisos] Avisos de cambios.
 */
export function crearServicioPedidos({
  pedir = (...argumentos) => globalThis.fetch(...argumentos),
  cargarCatalogo = async () => ({}),
  avisos = crearAvisosCambios(),
} = {}) {
  let catalogoPromesa = null;

  function catalogo() {
    catalogoPromesa ??= cargarCatalogo().catch(() => {
      catalogoPromesa = null;
      return {};
    });
    return catalogoPromesa;
  }

  const leer = (ruta) => pedirJson(pedir, `/api/pedidos${ruta}`);
  const lista = async (ruta, contexto = "app") => ((await leer(ruta)) ?? []).map((p) => normalizarPedido(p, contexto));

  /** Cambia algo, avisa a las vistas y devuelve el pedido actualizado. */
  async function cambiar(ruta, cuerpo = {}, { metodo = "POST", contexto = "app", base = "/api/pedidos" } = {}) {
    const datos = await pedirJson(pedir, `${base}${ruta}`, { metodo, cuerpo });
    avisos.avisar();
    return datos && typeof datos === "object" && "id" in datos ? normalizarPedido(datos, contexto) : datos;
  }

  /** Distancia por calles entre dos barrios, en metros (la tarifa definitiva la calcula el servidor). */
  async function estimarDistancia(barrioRecogida, barrioEntrega) {
    const barrios = await catalogo();
    const a = coordenadaDeBarrio(barrioRecogida, barrios);
    const b = coordenadaDeBarrio(barrioEntrega, barrios);
    if (!a || !b) return DISTANCIA_POR_DEFECTO;
    return Math.max(600, distanciaPorCalles(metrosEntre(a, b)));
  }

  return {
    /** Barrios con coordenadas `{ "NOMBRE": [lat, lng] }`. */
    catalogoBarrios: catalogo,

    /** Recibe un aviso cada vez que los datos pueden haber cambiado. Devuelve la función para dejar de oír. */
    suscribir: (oyente) => avisos.suscribir(oyente),

    // ───────── Cliente ─────────

    misPedidos: async () => lista("/mios"),

    async pedido(idPedido) {
      try {
        return normalizarPedido(await leer(`/${idUrl(idPedido)}`));
      } catch (error) {
        if (error.estado === 404) return null;
        throw error;
      }
    },

    estimarDistancia,

    crear: async (borrador) => cambiar("", { borrador }),

    cancelar: async (idPedido, _idCliente, motivo = "") => cambiar(`/${idUrl(idPedido)}/cancelar`, { motivo }),

    calificar: async (idPedido, _idCliente, { estrellas, comentario }) =>
      cambiar(`/${idUrl(idPedido)}/calificar`, { estrellas, comentario }),

    // ───────── Domiciliario ─────────

    disponibles: async () => lista("/disponibles"),

    async entregaActiva() {
      const datos = await leer("/activa");
      return normalizarPedido(datos?.pedido ?? null);
    },

    entregasDe: async () => lista("/entregas"),

    aceptar: async (idPedido) => cambiar(`/${idUrl(idPedido)}/aceptar`),
    recoger: async (idPedido) => cambiar(`/${idUrl(idPedido)}/recoger`),
    entregar: async (idPedido) => cambiar(`/${idUrl(idPedido)}/entregar`),
    liberar: async (idPedido) => cambiar(`/${idUrl(idPedido)}/liberar`),

    async conectado() {
      return Boolean((await leer("/disponibilidad"))?.conectado);
    },

    async cambiarConectado(_idDomiciliario, valor) {
      const datos = await cambiar("/disponibilidad", { conectado: Boolean(valor) }, { metodo: "PUT" });
      return Boolean(datos?.conectado);
    },

    // ───────── Central de domicilios ─────────
    // Rutas /api/central/operacion/*: exigen la central abierta (super administrador verificado)
    // y el backend vuelve a comprobar que sea administrador.

    /** Todos los pedidos abiertos y de los últimos días, del más reciente al más antiguo. */
    async todos() {
      const datos = await pedirJson(pedir, "/api/central/operacion/pedidos");
      return (datos ?? []).map((p) => normalizarPedido(p, "central"));
    },

    /**
     * Registra un pedido que llegó por llamada, WhatsApp o la web, con sus datos de operación.
     * El servidor calcula la tarifa y el descuento del cupón.
     */
    registrarComoCentral: async (datos) =>
      cambiar("/pedidos", datos, { base: "/api/central/operacion", contexto: "central" }),

    /**
     * Asigna (o reasigna) un repartidor del equipo de la central.
     * @param {string} idPedido
     * @param {{id: string}} repartidor
     */
    asignarComoCentral: async (idPedido, repartidor) =>
      cambiar(`/pedidos/${idUrl(idPedido)}/asignar`, { idRepartidor: Number(idUrl(repartidor?.id)) }, {
        base: "/api/central/operacion",
        contexto: "central",
      }),

    /**
     * Recogida, entrega, liberación o cancelación en nombre de las partes.
     * @param {string} idPedido
     * @param {"recoger"|"entregar"|"liberar"|"cancelar"} accion
     * @param {string} [motivo] Para cancelar.
     */
    accionComoCentral: async (idPedido, accion, motivo = "") =>
      cambiar(`/pedidos/${idUrl(idPedido)}/accion`, { accion, motivo }, { base: "/api/central/operacion", contexto: "central" }),

    /** Para que otras capas (la central) avisen de cambios. */
    avisar: () => avisos.avisar(),
  };
}
