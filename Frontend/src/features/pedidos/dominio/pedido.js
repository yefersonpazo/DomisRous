// Modelo del pedido: tipos de mandado, validación del borrador y aplicación de acciones.
// Lógica pura: validación del borrador (en el formulario) y reglas de estados. El servidor aplica
// las mismas reglas (Backend/Services/Pedidos) y es quien decide; esto da respuesta inmediata en la UI.
import { ACCIONES, ESTADOS, estadoTrasAccion, rolDeAccion } from "./estados.js";
import { TAMANOS, calcularTarifa } from "./tarifa.js";

/** Qué se puede mandar. `compra`: el domiciliario paga y el cliente le reembolsa al recibir. */
export const TIPOS_PEDIDO = Object.freeze([
  { id: "paquete", etiqueta: "Paquete", icono: "bi-box-seam", ayuda: "Cajas, bolsas, ropa, regalos" },
  { id: "documentos", etiqueta: "Documentos", icono: "bi-file-earmark-text", ayuda: "Sobres, papeles, firmas" },
  { id: "compra", etiqueta: "Compras", icono: "bi-bag-check", ayuda: "Te compramos algo y te lo llevamos" },
  { id: "comida", etiqueta: "Comida", icono: "bi-cup-hot", ayuda: "Recoger un pedido en un restaurante" },
  { id: "llaves", etiqueta: "Llaves", icono: "bi-key", ayuda: "Llaves, tarjetas, objetos pequeños" },
  { id: "otro", etiqueta: "Otro", icono: "bi-three-dots", ayuda: "Cualquier otro mandado" },
]);

export const METODOS_PAGO = Object.freeze([
  { id: "efectivo", etiqueta: "Efectivo", icono: "bi-cash-coin", ayuda: "Pagas al domiciliario al recibir" },
  { id: "transferencia", etiqueta: "Transferencia", icono: "bi-phone", ayuda: "Nequi o Daviplata al recibir" },
]);

export const LIMITES = Object.freeze({
  DESCRIPCION: 160,
  DIRECCION: 120,
  REFERENCIA: 120,
  CONTACTO: 60,
  NOTAS: 240,
  COMENTARIO: 300,
  COMPRA_MAXIMA: 300000,
});

/** Busca un tipo por id (o el genérico «otro»). */
export function tipoDePedido(id) {
  return TIPOS_PEDIDO.find((tipo) => tipo.id === id) ?? TIPOS_PEDIDO[TIPOS_PEDIDO.length - 1];
}

/** Punto vacío (recogida o entrega) para el formulario. */
export function puntoVacio() {
  return { barrio: "", direccion: "", referencia: "", contacto: "", telefono: "" };
}

/** Borrador vacío del formulario de nuevo pedido. */
export function borradorVacio(tipo = "paquete") {
  return {
    tipo,
    descripcion: "",
    tamano: "pequeno",
    valorCompra: "",
    recogida: puntoVacio(),
    entrega: puntoVacio(),
    pago: "efectivo",
    notas: "",
  };
}

const texto = (valor) => (typeof valor === "string" ? valor.trim() : "");
const TELEFONO = /^3\d{9}$/;

/** Deja solo dígitos y quita el indicativo +57. */
export function normalizarTelefono(valor) {
  const digitos = String(valor ?? "").replace(/\D/g, "");
  return digitos.length === 12 && digitos.startsWith("57") ? digitos.slice(2) : digitos;
}

function validarPunto(punto, prefijo, errores, { barriosValidos } = {}) {
  const barrio = texto(punto?.barrio);
  if (!barrio) errores[`${prefijo}.barrio`] = "Elige el barrio.";
  else if (barriosValidos && !barriosValidos.has(barrio)) errores[`${prefijo}.barrio`] = "Elige un barrio de la lista.";
  const direccion = texto(punto?.direccion);
  if (direccion.length < 5) errores[`${prefijo}.direccion`] = "Escribe la dirección (calle, carrera, número).";
  else if (direccion.length > LIMITES.DIRECCION) errores[`${prefijo}.direccion`] = `Máximo ${LIMITES.DIRECCION} caracteres.`;
  if (texto(punto?.referencia).length > LIMITES.REFERENCIA) {
    errores[`${prefijo}.referencia`] = `Máximo ${LIMITES.REFERENCIA} caracteres.`;
  }
  const contacto = texto(punto?.contacto);
  if (contacto.length < 2) errores[`${prefijo}.contacto`] = "¿A quién busca el domiciliario?";
  else if (contacto.length > LIMITES.CONTACTO) errores[`${prefijo}.contacto`] = `Máximo ${LIMITES.CONTACTO} caracteres.`;
  if (!TELEFONO.test(normalizarTelefono(punto?.telefono))) {
    errores[`${prefijo}.telefono`] = "Celular de 10 dígitos que empiece por 3.";
  }
}

/**
 * Valida un paso del formulario o el borrador completo.
 * @param {object} borrador Ver borradorVacio.
 * @param {{paso?: "que"|"donde"|"confirmar", barriosValidos?: Set<string>}} [opciones]
 * @returns {Record<string, string>} Errores por campo (vacío si es válido).
 */
export function validarBorrador(borrador, { paso, barriosValidos } = {}) {
  const errores = {};
  const todos = !paso;

  if (todos || paso === "que") {
    if (!TIPOS_PEDIDO.some((tipo) => tipo.id === borrador?.tipo)) errores.tipo = "Elige qué vamos a llevar.";
    const descripcion = texto(borrador?.descripcion);
    if (descripcion.length < 3) errores.descripcion = "Cuéntanos qué es, en pocas palabras.";
    else if (descripcion.length > LIMITES.DESCRIPCION) errores.descripcion = `Máximo ${LIMITES.DESCRIPCION} caracteres.`;
    if (!TAMANOS[borrador?.tamano]) errores.tamano = "Elige un tamaño.";
    if (borrador?.tipo === "compra") {
      const valor = Number(borrador?.valorCompra);
      if (!Number.isInteger(valor) || valor < 1000) errores.valorCompra = "Escribe cuánto cuesta, aproximadamente (mínimo $1.000).";
      else if (valor > LIMITES.COMPRA_MAXIMA) errores.valorCompra = "Por seguridad, las compras van hasta $300.000.";
    }
  }

  if (todos || paso === "donde") {
    validarPunto(borrador?.recogida, "recogida", errores, { barriosValidos });
    validarPunto(borrador?.entrega, "entrega", errores, { barriosValidos });
    if (
      !errores["recogida.direccion"] &&
      !errores["entrega.direccion"] &&
      texto(borrador?.recogida?.barrio) === texto(borrador?.entrega?.barrio) &&
      texto(borrador?.recogida?.direccion).toLowerCase() === texto(borrador?.entrega?.direccion).toLowerCase()
    ) {
      errores["entrega.direccion"] = "La entrega no puede ser en el mismo lugar de la recogida.";
    }
  }

  if (todos || paso === "confirmar") {
    if (!METODOS_PAGO.some((metodo) => metodo.id === borrador?.pago)) errores.pago = "Elige cómo vas a pagar.";
    if (texto(borrador?.notas).length > LIMITES.NOTAS) errores.notas = `Máximo ${LIMITES.NOTAS} caracteres.`;
  }

  return errores;
}

/** Código corto y legible para hablar del pedido: DR-4821. */
export function codigoDePedido(numero) {
  return `DR-${String(Math.abs(Math.trunc(numero)) % 10000).padStart(4, "0")}`;
}

function limpiarPunto(punto) {
  return {
    barrio: texto(punto.barrio),
    direccion: texto(punto.direccion),
    referencia: texto(punto.referencia),
    contacto: texto(punto.contacto),
    telefono: normalizarTelefono(punto.telefono),
  };
}

/**
 * Crea un pedido nuevo a partir de un borrador válido.
 * @param {object} borrador Borrador validado.
 * @param {{id: string, numero: number, cliente: {id: string, nombre: string}, distanciaMetros: number, ahora: number}} datos
 * @returns {object} Pedido en estado «buscando».
 */
export function crearPedido(borrador, { id, numero, cliente, distanciaMetros, ahora }) {
  const errores = validarBorrador(borrador);
  if (Object.keys(errores).length > 0) {
    throw new Error(Object.values(errores)[0]);
  }
  const esCompra = borrador.tipo === "compra";
  return {
    id,
    codigo: codigoDePedido(numero),
    tipo: borrador.tipo,
    descripcion: texto(borrador.descripcion),
    tamano: borrador.tamano,
    compra: esCompra ? { valorEstimado: Number(borrador.valorCompra) } : null,
    recogida: limpiarPunto(borrador.recogida),
    entrega: limpiarPunto(borrador.entrega),
    notas: texto(borrador.notas),
    pago: borrador.pago,
    distanciaMetros: Math.round(distanciaMetros),
    tarifa: calcularTarifa({ distanciaMetros, tamano: borrador.tamano, esCompra }),
    estado: ESTADOS.BUSCANDO,
    historial: [{ estado: ESTADOS.BUSCANDO, fecha: ahora }],
    cliente: { id: String(cliente.id), nombre: texto(cliente.nombre) || "Cliente" },
    domiciliario: null,
    calificacion: null,
    motivoCancelacion: null,
    creadoEn: ahora,
    actualizadoEn: ahora,
  };
}

/**
 * Aplica una acción y devuelve el pedido nuevo (no modifica el original).
 * @param {object} pedido Pedido actual.
 * @param {string} accion Una de ACCIONES.
 * @param {{actor: {id: string, nombre?: string, vehiculo?: string}, ahora: number, motivo?: string,
 *   porCentral?: boolean}} datos `porCentral`: la central de domicilios actúa en nombre de cualquiera de las
 *   partes (asigna repartidor, marca recogidas y entregas que le reportan, cancela incluso en camino).
 *   Con ACEPTAR, `actor` es el repartidor asignado.
 * @returns {object} Pedido actualizado.
 * @throws {Error} Si la acción no se permite.
 */
export function aplicarAccion(pedido, accion, { actor, ahora, motivo, porCentral = false }) {
  const cancelaEnCamino = porCentral && accion === ACCIONES.CANCELAR && pedido.estado === ESTADOS.EN_CAMINO;
  const destino = cancelaEnCamino ? ESTADOS.CANCELADO : estadoTrasAccion(pedido.estado, accion);
  if (!destino) throw new Error(mensajeAccionNoPermitida(pedido.estado, accion));

  const rol = porCentral ? "central" : rolDeAccion(accion);
  const idActor = String(actor?.id ?? "");
  if (rol === "central" && accion === ACCIONES.ACEPTAR && idActor === pedido.cliente.id) {
    throw new Error("El repartidor no puede ser quien pidió el domicilio.");
  }
  if (rol === "cliente" && idActor !== pedido.cliente.id) {
    throw new Error("Solo quien pidió el domicilio puede cancelarlo.");
  }
  if (rol === "domiciliario") {
    if (idActor === pedido.cliente.id) throw new Error("No puedes llevar tu propio pedido.");
    if (accion !== ACCIONES.ACEPTAR && idActor !== pedido.domiciliario?.id) {
      throw new Error("Este pedido lo lleva otro domiciliario.");
    }
  }

  const siguiente = {
    ...pedido,
    estado: destino,
    historial: [...pedido.historial, { estado: destino, fecha: ahora, ...(porCentral ? { por: "central" } : {}) }],
    actualizadoEn: ahora,
  };
  if (accion === ACCIONES.ACEPTAR) {
    siguiente.domiciliario = {
      id: idActor,
      nombre: texto(actor.nombre) || "Domiciliario",
      vehiculo: texto(actor.vehiculo) || "Moto",
      calificacion: Number.isFinite(actor.calificacion) ? actor.calificacion : null,
      ...(porCentral && actor.telefono ? { telefono: String(actor.telefono) } : {}),
    };
  }
  if (accion === ACCIONES.LIBERAR) siguiente.domiciliario = null;
  if (accion === ACCIONES.CANCELAR) siguiente.motivoCancelacion = texto(motivo) || null;
  return siguiente;
}

function mensajeAccionNoPermitida(estado, accion) {
  if (estado === ESTADOS.CANCELADO) return "Este pedido ya fue cancelado.";
  if (estado === ESTADOS.ENTREGADO) return "Este pedido ya fue entregado.";
  if (accion === ACCIONES.ACEPTAR) return "Otro domiciliario ya tomó este pedido.";
  if (accion === ACCIONES.CANCELAR) return "El pedido ya fue recogido: no se puede cancelar.";
  return "Esa acción no está disponible en este momento.";
}

/**
 * Califica al domiciliario de un pedido entregado.
 * @param {object} pedido Pedido entregado.
 * @param {{idCliente: string, estrellas: number, comentario?: string, ahora: number}} datos
 * @returns {object} Pedido con su calificación.
 */
export function calificarPedido(pedido, { idCliente, estrellas, comentario, ahora }) {
  if (pedido.estado !== ESTADOS.ENTREGADO) throw new Error("Solo se califican pedidos entregados.");
  if (String(idCliente) !== pedido.cliente.id) throw new Error("Solo quien pidió el domicilio puede calificarlo.");
  if (pedido.calificacion) throw new Error("Ya calificaste este pedido.");
  if (!Number.isInteger(estrellas) || estrellas < 1 || estrellas > 5) throw new Error("Elige de 1 a 5 estrellas.");
  const nota = texto(comentario);
  if (nota.length > LIMITES.COMENTARIO) throw new Error(`El comentario admite máximo ${LIMITES.COMENTARIO} caracteres.`);
  return { ...pedido, calificacion: { estrellas, comentario: nota, fecha: ahora }, actualizadoEn: ahora };
}

/** Fecha en que el pedido llegó a un estado (o null). */
export function fechaDeEstado(pedido, estado) {
  return pedido?.historial?.find((paso) => paso.estado === estado)?.fecha ?? null;
}
