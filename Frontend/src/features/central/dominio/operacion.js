// Reglas de la central de domicilios: canales, preparación en comercios, tiempos de servicio,
// asignación sugerida, pagos, cupones, reclamos y estadísticas. Lógica pura.
import { ESTADOS, estaActivo } from "../../pedidos/dominio/estados.js";
import { coordenadaDeBarrio, metrosEntre } from "../../pedidos/dominio/geo.js";
import { fechaDeEstado } from "../../pedidos/dominio/pedido.js";
import { totalACobrar } from "../../pedidos/dominio/tarifa.js";

const MINUTO = 60_000;
const DIA = 86_400_000;

/** Por dónde llegó el pedido. */
export const CANALES = Object.freeze([
  { id: "telefono", etiqueta: "Llamada", icono: "bi-telephone" },
  { id: "whatsapp", etiqueta: "WhatsApp", icono: "bi-whatsapp" },
  { id: "web", etiqueta: "Página web", icono: "bi-globe" },
  { id: "app", etiqueta: "Aplicación", icono: "bi-phone" },
]);

export function canalDe(pedido) {
  const id = pedido?.canal ?? (pedido?.origen === "central" ? "telefono" : "app");
  return CANALES.find((c) => c.id === id) ?? CANALES[3];
}

/** Formas de pago que gestiona la central. */
export const METODOS_PAGO = Object.freeze([
  { id: "efectivo", etiqueta: "Efectivo", icono: "bi-cash-coin" },
  { id: "transferencia", etiqueta: "Transferencia", icono: "bi-bank" },
  { id: "tarjeta", etiqueta: "Tarjeta (datáfono)", icono: "bi-credit-card" },
  { id: "digital", etiqueta: "Nequi / Daviplata", icono: "bi-phone" },
]);

export const ESTADOS_PAGO = Object.freeze([
  { id: "pendiente", etiqueta: "Pendiente", clase: "text-bg-warning" },
  { id: "pagado", etiqueta: "Pagado", clase: "text-bg-success" },
  { id: "fallido", etiqueta: "Fallido", clase: "text-bg-danger" },
  { id: "reembolsado", etiqueta: "Reembolsado", clase: "text-bg-secondary" },
]);

export const etiquetaMetodo = (id) => METODOS_PAGO.find((m) => m.id === id)?.etiqueta ?? id ?? "—";
export const estadoPago = (id) => ESTADOS_PAGO.find((e) => e.id === id) ?? ESTADOS_PAGO[0];

/** Estado de la preparación en el comercio (solo si el pedido sale de un comercio). */
export const PREPARACION = Object.freeze([
  { id: "por_confirmar", etiqueta: "Por confirmar con el comercio", corta: "Por confirmar", clase: "text-bg-warning" },
  { id: "confirmado", etiqueta: "El comercio lo recibió", corta: "Recibido", clase: "text-bg-info" },
  { id: "preparando", etiqueta: "En preparación", corta: "Preparando", clase: "text-bg-info" },
  { id: "listo", etiqueta: "Listo para recoger", corta: "Listo", clase: "text-bg-success" },
]);

export const preparacionDe = (id) => PREPARACION.find((p) => p.id === id) ?? null;

// ───────── Tiempos de servicio ─────────

/** Objetivos de servicio, en minutos. */
export const OBJETIVOS = Object.freeze({
  ASIGNAR: 5, // desde que entra hasta que tiene repartidor
  RECOGER: 20, // desde que se asigna hasta que lo recoge
  ENTREGA_TOTAL: 45, // desde que entra hasta que llega
});

/** Minutos (enteros) entre dos instantes. */
export const minutosEntre = (desde, hasta) => Math.max(0, Math.floor((hasta - desde) / MINUTO));

/** Minutos desde que entró hasta que se entregó, o null si no se ha entregado. */
export function minutosDeEntrega(pedido) {
  const entregado = fechaDeEstado(pedido, ESTADOS.ENTREGADO);
  return entregado ? minutosEntre(pedido.creadoEn, entregado) : null;
}

/** Última vez que el pedido entró a un estado (tras una reasignación hay varias). */
function ultimaFechaDe(pedido, estado) {
  const pasos = (pedido?.historial ?? []).filter((paso) => paso.estado === estado);
  return pasos.length ? pasos[pasos.length - 1].fecha : null;
}

/**
 * Alertas de tiempo de un pedido abierto.
 * @returns {{tipo: string, nivel: "aviso"|"critico", texto: string}[]}
 */
export function alertasDePedido(pedido, ahora) {
  if (!pedido || !estaActivo(pedido.estado)) return [];
  const alertas = [];
  const total = minutosEntre(pedido.creadoEn, ahora);
  if (pedido.estado === ESTADOS.BUSCANDO) {
    const espera = minutosEntre(ultimaFechaDe(pedido, ESTADOS.BUSCANDO) ?? pedido.creadoEn, ahora);
    if (espera >= OBJETIVOS.ASIGNAR) {
      alertas.push({
        tipo: "sin_repartidor",
        nivel: espera >= OBJETIVOS.ASIGNAR * 2 ? "critico" : "aviso",
        texto: `Sin repartidor hace ${espera} min`,
      });
    }
  }
  if (pedido.estado === ESTADOS.ASIGNADO) {
    const espera = minutosEntre(ultimaFechaDe(pedido, ESTADOS.ASIGNADO) ?? pedido.creadoEn, ahora);
    if (espera >= OBJETIVOS.RECOGER) {
      alertas.push({ tipo: "sin_recoger", nivel: "aviso", texto: `Asignado hace ${espera} min y sin recoger` });
    }
  }
  if (total >= OBJETIVOS.ENTREGA_TOTAL) {
    alertas.push({ tipo: "retraso", nivel: "critico", texto: `Lleva ${total} min (objetivo ${OBJETIVOS.ENTREGA_TOTAL})` });
  }
  return alertas;
}

/** Nivel más alto de las alertas, para colorear la fila: null, "aviso" o "critico". */
export function nivelDeAlertas(alertas) {
  if (alertas.some((a) => a.nivel === "critico")) return "critico";
  return alertas.length ? "aviso" : null;
}

// ───────── Asignación ─────────

/** Estados de disponibilidad de un repartidor. */
export const DISPONIBILIDAD = Object.freeze([
  { id: "disponible", etiqueta: "Disponible", clase: "text-bg-success" },
  { id: "ocupado", etiqueta: "Ocupado", clase: "text-bg-warning" },
  { id: "descanso", etiqueta: "En descanso", clase: "text-bg-secondary" },
  { id: "desconectado", etiqueta: "Desconectado", clase: "text-bg-light border" },
]);

export const disponibilidadDe = (id) => DISPONIBILIDAD.find((d) => d.id === id) ?? DISPONIBILIDAD[3];

/** Pedidos abiertos que lleva cada repartidor: { idRepartidor: n } */
export function cargaPorRepartidor(pedidos) {
  const carga = {};
  for (const p of pedidos ?? []) {
    if (p.domiciliario && estaActivo(p.estado)) carga[p.domiciliario.id] = (carga[p.domiciliario.id] ?? 0) + 1;
  }
  return carga;
}

/**
 * Repartidores ordenados del más al menos conveniente para un pedido: primero los disponibles
 * con cupo, luego los de la misma zona y los más cercanos al punto de recogida.
 * @param {object} pedido
 * @param {object[]} repartidores {id, nombre, estado, zona, capacidad, activo}
 * @param {{pedidos?: object[], catalogo?: Record<string, [number, number]>}} contexto
 * @returns {{repartidor: object, puntaje: number, metros: number|null, carga: number, motivos: string[], apto: boolean}[]}
 */
export function sugerirRepartidores(pedido, repartidores, { pedidos = [], catalogo = {} } = {}) {
  const carga = cargaPorRepartidor(pedidos);
  const recogida = coordenadaDeBarrio(pedido?.recogida?.barrio, catalogo);
  return (repartidores ?? [])
    .filter((r) => r.activo !== false)
    .map((r) => {
      const lleva = carga[r.id] ?? 0;
      const capacidad = Math.max(1, Number(r.capacidad) || 1);
      const zona = coordenadaDeBarrio(r.zona, catalogo);
      const metros = recogida && zona ? Math.round(metrosEntre(zona, recogida)) : null;
      const motivos = [];
      let puntaje = 0;
      const conCupo = lleva < capacidad;
      if (r.estado === "disponible") {
        puntaje += 50;
        motivos.push("Disponible");
      } else if (r.estado === "ocupado") {
        puntaje += 15;
        motivos.push("Ocupado");
      } else {
        motivos.push(disponibilidadDe(r.estado).etiqueta);
      }
      if (conCupo) {
        puntaje += 20 - lleva * 5;
        motivos.push(lleva ? `Lleva ${lleva} de ${capacidad}` : "Sin pedidos en curso");
      } else {
        puntaje -= 40;
        motivos.push(`Sin cupo (${lleva} de ${capacidad})`);
      }
      if (r.zona && pedido?.recogida?.barrio && r.zona === pedido.recogida.barrio) {
        puntaje += 15;
        motivos.push("Misma zona");
      }
      if (metros !== null) puntaje += Math.max(0, 15 - metros / 400);
      const apto = conCupo && (r.estado === "disponible" || r.estado === "ocupado");
      return { repartidor: r, puntaje: Math.round(puntaje * 10) / 10, metros, carga: lleva, motivos, apto };
    })
    .sort((a, b) => Number(b.apto) - Number(a.apto) || b.puntaje - a.puntaje);
}

// ───────── Cupones ─────────

export const TIPOS_CUPON = Object.freeze([
  { id: "porcentaje", etiqueta: "Porcentaje del envío" },
  { id: "valor", etiqueta: "Valor fijo" },
  { id: "envio_gratis", etiqueta: "Envío gratis" },
]);

export function normalizarCodigo(codigo) {
  return String(codigo ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 20);
}

/** Errores del formulario de cupón (vacío si es válido). */
export function validarCupon(cupon) {
  const errores = {};
  const codigo = normalizarCodigo(cupon?.codigo);
  if (codigo.length < 4) errores.codigo = "El código necesita al menos 4 letras o números.";
  if (!TIPOS_CUPON.some((t) => t.id === cupon?.tipo)) errores.tipo = "Elige el tipo de descuento.";
  const valor = Number(cupon?.valor);
  if (cupon?.tipo === "porcentaje" && !(Number.isInteger(valor) && valor >= 1 && valor <= 100)) {
    errores.valor = "Entre 1 y 100 %.";
  }
  if (cupon?.tipo === "valor" && !(Number.isInteger(valor) && valor >= 500)) errores.valor = "Mínimo $500.";
  const usos = cupon?.usosMaximos;
  if (usos !== "" && usos !== null && usos !== undefined && !(Number.isInteger(Number(usos)) && Number(usos) >= 1)) {
    errores.usosMaximos = "Un número entero (o vacío para ilimitado).";
  }
  if (cupon?.desde && cupon?.hasta && cupon.hasta < cupon.desde) errores.hasta = "Debe ser después del inicio.";
  return errores;
}

/**
 * Descuento que da un cupón sobre el servicio de un pedido (nunca sobre la compra del cliente).
 * @param {object} cupon {codigo, tipo, valor, minimo, usosMaximos, usos, desde, hasta (AAAA-MM-DD), activo}
 * @param {{envio: number, ahora: number}} datos `envio`: total del servicio.
 * @returns {{valido: boolean, descuento: number, error: string|null}}
 */
export function aplicarCupon(cupon, { envio, ahora }) {
  const no = (error) => ({ valido: false, descuento: 0, error });
  if (!cupon) return no("El cupón no existe.");
  if (!cupon.activo) return no("El cupón está desactivado.");
  const hoy = new Date(ahora);
  const dia = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  if (cupon.desde && dia < cupon.desde) return no("El cupón todavía no está vigente.");
  if (cupon.hasta && dia > cupon.hasta) return no("El cupón ya venció.");
  if (cupon.usosMaximos && (cupon.usos ?? 0) >= Number(cupon.usosMaximos)) return no("El cupón ya se usó todas las veces.");
  const base = Math.max(0, Number(envio) || 0);
  if (cupon.minimo && base < Number(cupon.minimo)) return no(`Aplica para servicios desde $${Number(cupon.minimo).toLocaleString("es-CO")}.`);
  let descuento = 0;
  if (cupon.tipo === "porcentaje") descuento = Math.round((base * Number(cupon.valor)) / 100 / 100) * 100;
  if (cupon.tipo === "valor") descuento = Number(cupon.valor);
  if (cupon.tipo === "envio_gratis") descuento = base;
  return { valido: true, descuento: Math.min(base, Math.max(0, descuento)), error: null };
}

// ───────── Reclamos ─────────

export const TIPOS_RECLAMO = Object.freeze([
  { id: "retraso", etiqueta: "Retraso" },
  { id: "error_pedido", etiqueta: "Pedido equivocado o incompleto" },
  { id: "producto_danado", etiqueta: "Producto dañado" },
  { id: "cobro", etiqueta: "Problema con el cobro" },
  { id: "conducta", etiqueta: "Conducta del repartidor" },
  { id: "otro", etiqueta: "Otro" },
]);

export const PRIORIDADES = Object.freeze([
  { id: "alta", etiqueta: "Alta", clase: "text-bg-danger" },
  { id: "media", etiqueta: "Media", clase: "text-bg-warning" },
  { id: "baja", etiqueta: "Baja", clase: "text-bg-secondary" },
]);

export const ESTADOS_RECLAMO = Object.freeze([
  { id: "abierto", etiqueta: "Abierto", clase: "text-bg-danger" },
  { id: "en_proceso", etiqueta: "En proceso", clase: "text-bg-warning" },
  { id: "resuelto", etiqueta: "Resuelto", clase: "text-bg-success" },
]);

export const etiquetaDe = (lista, id) => lista.find((x) => x.id === id)?.etiqueta ?? id ?? "—";
export const claseDe = (lista, id) => lista.find((x) => x.id === id)?.clase ?? "text-bg-light border";

// ───────── Estadísticas ─────────

/** Medianoche local. */
export function inicioDia(fecha) {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Ingreso de la plataforma por un pedido entregado: el servicio menos el descuento. */
export function ingresoDe(pedido, operacion) {
  return Math.max(0, (pedido?.tarifa?.total ?? 0) - (operacion?.descuento ?? 0));
}

/** Lo que se le cobra al cliente: servicio + compra − descuento. */
export function cobroDe(pedido, operacion) {
  return Math.max(0, totalACobrar(pedido) - (operacion?.descuento ?? 0));
}

const promedio = (valores) => (valores.length ? Math.round((valores.reduce((a, b) => a + b, 0) / valores.length) * 10) / 10 : null);

/**
 * Indicadores del momento para el tablero.
 * @param {object[]} pedidos
 * @param {Record<string, object>} operaciones Datos de la central por pedido.
 * @param {number} ahora
 */
export function resumenOperacion(pedidos, operaciones, ahora) {
  const hoy = inicioDia(ahora);
  const lista = pedidos ?? [];
  const activos = lista.filter((p) => estaActivo(p.estado));
  const deHoy = lista.filter((p) => p.creadoEn >= hoy);
  const entregadosHoy = lista.filter((p) => p.estado === ESTADOS.ENTREGADO && (fechaDeEstado(p, ESTADOS.ENTREGADO) ?? 0) >= hoy);
  const tiempos = entregadosHoy.map(minutosDeEntrega).filter((m) => m !== null);
  const ventasHoy = entregadosHoy.reduce((suma, p) => suma + ingresoDe(p, operaciones?.[p.id]), 0);
  return {
    activos: activos.length,
    buscando: activos.filter((p) => p.estado === ESTADOS.BUSCANDO).length,
    asignados: activos.filter((p) => p.estado === ESTADOS.ASIGNADO).length,
    enCamino: activos.filter((p) => p.estado === ESTADOS.EN_CAMINO).length,
    conAlerta: activos.filter((p) => alertasDePedido(p, ahora).length > 0).length,
    pedidosHoy: deHoy.length,
    entregadosHoy: entregadosHoy.length,
    canceladosHoy: deHoy.filter((p) => p.estado === ESTADOS.CANCELADO).length,
    ventasHoy,
    ticketPromedio: entregadosHoy.length ? Math.round(ventasHoy / entregadosHoy.length) : 0,
    minutosPromedio: promedio(tiempos),
    aTiempo: tiempos.length ? Math.round((tiempos.filter((m) => m <= OBJETIVOS.ENTREGA_TOTAL).length / tiempos.length) * 100) : null,
  };
}

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/**
 * Estadísticas de un periodo de `dias` días que termina hoy.
 * @returns {{porDia: object[], porRepartidor: object[], porComercio: object[], porCanal: object[], porMetodo: object[],
 *   totales: {pedidos: number, entregados: number, cancelados: number, ingresos: number, minutosPromedio: number|null,
 *   satisfaccion: number|null}}}
 */
export function estadisticas(pedidos, operaciones, comercios, { ahora, dias = 7 }) {
  const hoy = inicioDia(ahora);
  const desde = inicioDia(hoy - (dias - 1) * DIA + DIA / 2);
  const delPeriodo = (pedidos ?? []).filter((p) => p.creadoEn >= desde);
  const op = (p) => operaciones?.[p.id] ?? {};

  const porDia = Array.from({ length: dias }, (_, i) => {
    const inicio = inicioDia(desde + i * DIA + DIA / 2);
    return { inicio, etiqueta: inicio === hoy ? "hoy" : `${DIAS[new Date(inicio).getDay()]} ${new Date(inicio).getDate()}`, pedidos: 0, entregados: 0, ingresos: 0 };
  });

  const repartidores = new Map();
  const porComercio = new Map();
  const porCanal = new Map();
  const porMetodo = new Map();
  const tiempos = [];
  const satisfaccion = [];

  for (const p of delPeriodo) {
    const dia = porDia.find((d) => d.inicio === inicioDia(p.creadoEn));
    const entregado = p.estado === ESTADOS.ENTREGADO;
    const ingreso = entregado ? ingresoDe(p, op(p)) : 0;
    if (dia) {
      dia.pedidos += 1;
      if (entregado) {
        dia.entregados += 1;
        dia.ingresos += ingreso;
      }
    }
    const canal = canalDe(p).etiqueta;
    porCanal.set(canal, (porCanal.get(canal) ?? 0) + 1);
    const metodo = etiquetaMetodo(op(p).metodoPago ?? p.pago);
    porMetodo.set(metodo, (porMetodo.get(metodo) ?? 0) + 1);

    const minutos = minutosDeEntrega(p);
    if (minutos !== null) tiempos.push(minutos);
    const nota = op(p).entregaVerificada?.satisfaccion ?? p.calificacion?.estrellas;
    if (nota) satisfaccion.push(nota);

    if (p.domiciliario) {
      const r = repartidores.get(p.domiciliario.id) ?? { id: p.domiciliario.id, nombre: p.domiciliario.nombre, entregas: 0, ingresos: 0, tiempos: [], notas: [], cancelados: 0 };
      if (entregado) {
        r.entregas += 1;
        r.ingresos += ingreso;
        if (minutos !== null) r.tiempos.push(minutos);
        if (nota) r.notas.push(nota);
      }
      if (p.estado === ESTADOS.CANCELADO) r.cancelados += 1;
      repartidores.set(r.id, r);
    }

    const idComercio = op(p).comercioId;
    if (idComercio) {
      const nombre = (comercios ?? []).find((c) => c.id === idComercio)?.nombre ?? "Comercio eliminado";
      const c = porComercio.get(idComercio) ?? { id: idComercio, nombre, pedidos: 0, entregados: 0, ingresos: 0 };
      c.pedidos += 1;
      if (entregado) {
        c.entregados += 1;
        c.ingresos += ingreso;
      }
      porComercio.set(idComercio, c);
    }
  }

  const aLista = (mapa) => [...mapa.entries()].map(([etiqueta, total]) => ({ etiqueta, total })).sort((a, b) => b.total - a.total);
  return {
    porDia,
    porRepartidor: [...repartidores.values()]
      .map(({ tiempos: t, notas, ...r }) => ({ ...r, minutosPromedio: promedio(t), calificacion: promedio(notas) }))
      .sort((a, b) => b.entregas - a.entregas || b.ingresos - a.ingresos),
    porComercio: [...porComercio.values()].sort((a, b) => b.pedidos - a.pedidos),
    porCanal: aLista(porCanal),
    porMetodo: aLista(porMetodo),
    totales: {
      pedidos: delPeriodo.length,
      entregados: delPeriodo.filter((p) => p.estado === ESTADOS.ENTREGADO).length,
      cancelados: delPeriodo.filter((p) => p.estado === ESTADOS.CANCELADO).length,
      ingresos: porDia.reduce((s, d) => s + d.ingresos, 0),
      minutosPromedio: promedio(tiempos),
      satisfaccion: promedio(satisfaccion),
    },
  };
}

/**
 * Convierte filas en CSV (separado por «;», como lo abre Excel en español), con BOM para las tildes.
 * Neutraliza las celdas que empiezan por = + - @ (inyección de fórmulas).
 * @param {object[]} filas
 * @param {{clave: string, titulo: string}[]} columnas
 */
export function aCsv(filas, columnas) {
  const celda = (valor) => {
    let texto = valor === null || valor === undefined ? "" : String(valor);
    if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
    return /[";\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
  };
  const lineas = [columnas.map((c) => celda(c.titulo)).join(";")];
  for (const fila of filas ?? []) lineas.push(columnas.map((c) => celda(fila[c.clave])).join(";"));
  return `﻿${lineas.join("\r\n")}`;
}
