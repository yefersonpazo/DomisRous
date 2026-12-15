// Capa de datos de los pedidos. HOY ES SIMULADA: guarda todo en el navegador (localStorage).
// Su contrato (métodos asíncronos y `suscribir`) es el que tendrá el cliente de la API real en
// la fase 2: las pantallas no saben de dónde salen los datos, así que basta con cambiar este
// archivo por uno que llame a /api/pedidos.
import { ACCIONES, ESTADOS, estaActivo } from "../dominio/estados.js";
import { aplicarAccion, calificarPedido, crearPedido, validarBorrador } from "../dominio/pedido.js";
import { coordenadaDeBarrio, metrosEntre } from "../dominio/geo.js";
import { distanciaPorCalles } from "../dominio/tarifa.js";
import { DISPONIBLES_OBJETIVO, avanzarSimulacion, generarPedidoSimulado } from "../dominio/simulacion.js";

export const CLAVE_ALMACEN = "domisrous:pedidos:v1";
/** Distancia supuesta cuando un barrio no tiene coordenadas en el catálogo. */
export const DISTANCIA_POR_DEFECTO = 3000;
const MAX_PEDIDOS_GUARDADOS = 120;

function estadoInicial() {
  return { version: 1, numero: 1000, pedidos: [], conectados: {} };
}

function leerEstado(almacenamiento) {
  try {
    const crudo = almacenamiento?.getItem(CLAVE_ALMACEN);
    const datos = crudo ? JSON.parse(crudo) : null;
    if (datos?.version === 1 && Array.isArray(datos.pedidos)) {
      return { ...estadoInicial(), ...datos, conectados: datos.conectados ?? {} };
    }
  } catch {
    // Datos dañados o almacenamiento bloqueado: se empieza de cero.
  }
  return estadoInicial();
}

const masReciente = (a, b) => b.creadoEn - a.creadoEn;

/**
 * Crea el servicio de pedidos.
 * @param {object} opciones
 * @param {Storage} [opciones.almacenamiento] Dónde persistir (localStorage en el navegador).
 * @param {() => number} [opciones.reloj] Hora actual en ms.
 * @param {() => number} [opciones.aleatorio] Fuente de azar.
 * @param {() => Promise<Record<string, [number, number]>>} [opciones.cargarCatalogo] Barrios y coordenadas.
 * @param {EventTarget} [opciones.ventana] Para enterarse de cambios hechos en otra pestaña.
 */
export function crearServicioPedidos({
  almacenamiento = null,
  reloj = Date.now,
  aleatorio = Math.random,
  cargarCatalogo = async () => ({}),
  ventana = null,
} = {}) {
  let memoria = estadoInicial();
  const oyentes = new Set();
  let catalogoPromesa = null;

  const leer = () => (almacenamiento ? leerEstado(almacenamiento) : memoria);
  const avisar = () => oyentes.forEach((oyente) => oyente());

  function guardar(estado) {
    // Se conservan todos los activos y los cerrados más recientes.
    const activos = estado.pedidos.filter((p) => estaActivo(p.estado));
    const cerrados = estado.pedidos.filter((p) => !estaActivo(p.estado)).sort(masReciente);
    const pedidos = [...activos, ...cerrados.slice(0, Math.max(0, MAX_PEDIDOS_GUARDADOS - activos.length))];
    const final = { ...estado, pedidos };
    if (almacenamiento) {
      try {
        almacenamiento.setItem(CLAVE_ALMACEN, JSON.stringify(final));
      } catch {
        memoria = final;
      }
    } else {
      memoria = final;
    }
    avisar();
  }

  /** Lee, aplica `cambio` a un pedido y guarda. Devuelve el pedido actualizado. */
  function modificar(id, cambio) {
    const estado = leer();
    const indice = estado.pedidos.findIndex((p) => p.id === id);
    if (indice < 0) throw new Error("No encontramos ese pedido. Puede que ya no esté disponible.");
    const actualizado = cambio(estado.pedidos[indice], estado);
    estado.pedidos[indice] = actualizado;
    guardar(estado);
    return actualizado;
  }

  function catalogo() {
    catalogoPromesa ??= cargarCatalogo().catch(() => {
      catalogoPromesa = null;
      return {};
    });
    return catalogoPromesa;
  }

  /** Distancia por calles entre dos barrios, en metros. */
  async function estimarDistancia(barrioRecogida, barrioEntrega) {
    const barrios = await catalogo();
    const a = coordenadaDeBarrio(barrioRecogida, barrios);
    const b = coordenadaDeBarrio(barrioEntrega, barrios);
    if (!a || !b) return DISTANCIA_POR_DEFECTO;
    // Dentro del mismo barrio el trayecto igual cuesta algo.
    return Math.max(600, distanciaPorCalles(metrosEntre(a, b)));
  }

  const activoDe = (estado, idDomiciliario) =>
    estado.pedidos.find((p) => p.domiciliario?.id === idDomiciliario && estaActivo(p.estado)) ?? null;

  ventana?.addEventListener?.("storage", (evento) => {
    if (evento.key === CLAVE_ALMACEN) avisar();
  });

  return {
    /** Barrios con coordenadas `{ "NOMBRE": [lat, lng] }`. */
    catalogoBarrios: catalogo,

    /** Recibe un aviso cada vez que cambian los datos. Devuelve la función para dejar de oír. */
    suscribir(oyente) {
      oyentes.add(oyente);
      return () => oyentes.delete(oyente);
    },

    // ───────── Cliente ─────────

    async misPedidos(idCliente) {
      const id = String(idCliente);
      return leer().pedidos.filter((p) => p.cliente.id === id).sort(masReciente);
    },

    async pedido(idPedido) {
      return leer().pedidos.find((p) => p.id === idPedido) ?? null;
    },

    /** Distancia por calles entre dos barrios, en metros. */
    estimarDistancia,

    async crear(borrador, cliente) {
      const barrios = await catalogo();
      const validos = Object.keys(barrios).length > 0 ? new Set(Object.keys(barrios)) : undefined;
      const errores = validarBorrador(borrador, { barriosValidos: validos });
      if (Object.keys(errores).length > 0) throw new Error(Object.values(errores)[0]);

      const distanciaMetros = await estimarDistancia(borrador.recogida.barrio, borrador.entrega.barrio);
      const estado = leer();
      const abiertos = estado.pedidos.filter((p) => p.cliente.id === String(cliente.id) && estaActivo(p.estado));
      if (abiertos.length >= 3) throw new Error("Tienes 3 pedidos en curso. Espera a que se entregue alguno.");

      estado.numero += 1;
      const pedido = crearPedido(borrador, {
        id: `p-${reloj().toString(36)}-${Math.floor(aleatorio() * 1e6).toString(36)}`,
        numero: estado.numero,
        cliente,
        distanciaMetros,
        ahora: reloj(),
      });
      estado.pedidos.push(pedido);
      guardar(estado);
      return pedido;
    },

    async cancelar(idPedido, idCliente, motivo = "") {
      return modificar(idPedido, (p) =>
        aplicarAccion(p, ACCIONES.CANCELAR, { actor: { id: String(idCliente) }, ahora: reloj(), motivo }),
      );
    },

    async calificar(idPedido, idCliente, { estrellas, comentario }) {
      return modificar(idPedido, (p) =>
        calificarPedido(p, { idCliente: String(idCliente), estrellas, comentario, ahora: reloj() }),
      );
    },

    // ───────── Domiciliario ─────────

    async disponibles(idDomiciliario) {
      const id = String(idDomiciliario);
      return leer()
        .pedidos.filter((p) => p.estado === ESTADOS.BUSCANDO && p.cliente.id !== id)
        .sort(masReciente);
    },

    async entregaActiva(idDomiciliario) {
      return activoDe(leer(), String(idDomiciliario));
    },

    async entregasDe(idDomiciliario) {
      const id = String(idDomiciliario);
      return leer()
        .pedidos.filter((p) => p.domiciliario?.id === id && p.estado === ESTADOS.ENTREGADO)
        .sort((a, b) => b.actualizadoEn - a.actualizadoEn);
    },

    async aceptar(idPedido, domiciliario) {
      const id = String(domiciliario.id);
      if (activoDe(leer(), id)) throw new Error("Termina tu entrega actual antes de aceptar otra.");
      return modificar(idPedido, (p) => {
        // Un pedido aceptado ya no caduca.
        const sinCaducidad = { ...p };
        delete sinCaducidad.expiraEn;
        return aplicarAccion(sinCaducidad, ACCIONES.ACEPTAR, { actor: { ...domiciliario, id }, ahora: reloj() });
      });
    },

    async recoger(idPedido, idDomiciliario) {
      return modificar(idPedido, (p) =>
        aplicarAccion(p, ACCIONES.RECOGER, { actor: { id: String(idDomiciliario) }, ahora: reloj() }),
      );
    },

    async entregar(idPedido, idDomiciliario) {
      return modificar(idPedido, (p) =>
        aplicarAccion(p, ACCIONES.ENTREGAR, { actor: { id: String(idDomiciliario) }, ahora: reloj() }),
      );
    },

    async liberar(idPedido, idDomiciliario) {
      return modificar(idPedido, (p) => {
        const liberado = aplicarAccion(p, ACCIONES.LIBERAR, { actor: { id: String(idDomiciliario) }, ahora: reloj() });
        // Vuelve a la lista un rato; si es de un cliente simulado, luego lo toma otro.
        return p.cliente.simulado ? { ...liberado, expiraEn: reloj() + 120_000 } : liberado;
      });
    },

    async conectado(idDomiciliario) {
      return leer().conectados[String(idDomiciliario)] === true;
    },

    async cambiarConectado(idDomiciliario, valor) {
      const estado = leer();
      estado.conectados = { ...estado.conectados, [String(idDomiciliario)]: Boolean(valor) };
      guardar(estado);
      return Boolean(valor);
    },

    // ───────── Central de domicilios ─────────
    // Solo las usa la consola /central, que el servidor protege (ver src/lib/central). Con la API
    // real (fase 2) serán rutas que vuelven a comprobar que quien llama es super administrador.

    /** Todos los pedidos, del más reciente al más antiguo. */
    async todos() {
      return [...leer().pedidos].sort(masReciente);
    },

    /**
     * Pedido registrado por la central (llamada, WhatsApp…). No tiene el límite de 3 en curso del
     * cliente y no lo asigna la simulación: lo asigna la central.
     * @param {object} borrador Ver borradorVacio.
     * @param {{id: string, nombre: string}} cliente
     * @param {{canal?: string}} [extras]
     */
    async crearComoCentral(borrador, cliente, { canal = "telefono" } = {}) {
      const barrios = await catalogo();
      const validos = Object.keys(barrios).length > 0 ? new Set(Object.keys(barrios)) : undefined;
      const errores = validarBorrador(borrador, { barriosValidos: validos });
      if (Object.keys(errores).length > 0) throw new Error(Object.values(errores)[0]);
      const distanciaMetros = await estimarDistancia(borrador.recogida.barrio, borrador.entrega.barrio);
      const estado = leer();
      estado.numero += 1;
      const pedido = {
        ...crearPedido(borrador, {
          id: `c-${reloj().toString(36)}-${Math.floor(aleatorio() * 1e6).toString(36)}`,
          numero: estado.numero,
          cliente,
          distanciaMetros,
          ahora: reloj(),
        }),
        origen: "central",
        canal,
      };
      estado.pedidos.push(pedido);
      guardar(estado);
      return pedido;
    },

    /**
     * Asigna (o reasigna) un repartidor. Si el pedido ya tenía otro, primero se libera.
     * @param {string} idPedido
     * @param {{id: string, nombre: string, vehiculo?: string, telefono?: string, calificacion?: number, simulado?: boolean}} repartidor
     */
    async asignarComoCentral(idPedido, repartidor) {
      const id = String(repartidor.id);
      return modificar(idPedido, (p) => {
        const ahora = reloj();
        let actual = { ...p };
        delete actual.expiraEn;
        if (actual.estado === ESTADOS.ASIGNADO) {
          if (actual.domiciliario?.id === id) throw new Error("Ese repartidor ya tiene este pedido.");
          actual = aplicarAccion(actual, ACCIONES.LIBERAR, { actor: actual.domiciliario, ahora, porCentral: true });
        }
        return aplicarAccion(actual, ACCIONES.ACEPTAR, { actor: { ...repartidor, id }, ahora, porCentral: true });
      });
    },

    /**
     * Recogida, entrega, liberación o cancelación en nombre de las partes (lo que el repartidor
     * o el cliente le reportan a la central).
     * @param {string} idPedido
     * @param {"recoger"|"entregar"|"liberar"|"cancelar"} accion
     * @param {string} [motivo] Para cancelar.
     */
    async accionComoCentral(idPedido, accion, motivo = "") {
      if (![ACCIONES.RECOGER, ACCIONES.ENTREGAR, ACCIONES.LIBERAR, ACCIONES.CANCELAR].includes(accion)) {
        throw new Error("Acción no permitida.");
      }
      return modificar(idPedido, (p) =>
        aplicarAccion(p, accion, { actor: p.domiciliario ?? { id: "central" }, ahora: reloj(), motivo, porCentral: true }),
      );
    },

    // ───────── Simulación ─────────

    /**
     * Hace avanzar el mundo simulado: domiciliarios que llegan y pedidos nuevos que aparecen.
     * Lo llama un temporizador de la interfaz; no hace nada si no hay cambios.
     * @returns {Promise<boolean>} true si algo cambió.
     */
    async simular() {
      // Primero lo asíncrono: entre leer y guardar no puede haber esperas, o se pisarían
      // los cambios que el usuario haga mientras tanto.
      const barrios = await catalogo();
      const ahora = reloj();
      const estado = leer();
      let cambio = false;

      const pedidos = [];
      for (const pedido of estado.pedidos) {
        const siguiente = avanzarSimulacion(pedido, ahora, aleatorio);
        if (siguiente !== pedido) cambio = true;
        if (siguiente) pedidos.push(siguiente);
      }
      estado.pedidos = pedidos;

      const esperando = pedidos.filter((p) => p.estado === ESTADOS.BUSCANDO && p.cliente.simulado).length;
      for (let i = esperando; i < DISPONIBLES_OBJETIVO; i++) {
        estado.numero += 1;
        const nuevo = generarPedidoSimulado({
          id: `s-${ahora.toString(36)}-${i}-${Math.floor(aleatorio() * 1e6).toString(36)}`,
          numero: estado.numero,
          ahora,
          aleatorio,
          catalogo: barrios,
        });
        if (!nuevo) break;
        estado.pedidos.push(nuevo);
        cambio = true;
      }

      if (cambio) guardar(estado);
      return cambio;
    },

    /** Borra todos los datos simulados (Configuración > Datos de demostración). */
    async reiniciar() {
      guardar(estadoInicial());
    },
  };
}
