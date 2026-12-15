// Cálculo de la tarifa de un mandado punto a punto en Valledupar.
// Lógica pura. Los valores son provisionales: la decisión de precios y comisiones es de la fase 5.

/** Pesos colombianos. */
export const TARIFA = Object.freeze({
  BASE: 3000,
  POR_KM: 900,
  MINIMA: 4000,
  // Recargo cuando el domiciliario compra algo con su dinero (ver tipo «compra»).
  RECARGO_COMPRA: 1500,
  REDONDEO: 100,
});

/** Las calles no van en línea recta: la distancia en carretera es mayor que la directa. */
export const FACTOR_CALLES = 1.3;

/** Tamaños del paquete y cuánto encarecen el envío. */
export const TAMANOS = Object.freeze({
  pequeno: { etiqueta: "Pequeño", ayuda: "Cabe en una mano (llaves, documentos)", factor: 1 },
  mediano: { etiqueta: "Mediano", ayuda: "Como una caja de zapatos", factor: 1.2 },
  grande: { etiqueta: "Grande", ayuda: "Hasta 10 kg, cabe en la maleta de la moto", factor: 1.5 },
});

const redondearArriba = (valor) => Math.ceil(valor / TARIFA.REDONDEO) * TARIFA.REDONDEO;

/**
 * Distancia estimada por calles a partir de la distancia en línea recta.
 * @param {number} metrosDirectos Distancia de Haversine.
 * @returns {number} Metros redondeados.
 */
export function distanciaPorCalles(metrosDirectos) {
  if (!Number.isFinite(metrosDirectos) || metrosDirectos < 0) return 0;
  return Math.round(metrosDirectos * FACTOR_CALLES);
}

/**
 * Tarifa de un pedido.
 * @param {{distanciaMetros: number, tamano?: string, esCompra?: boolean}} datos
 * @returns {{envio: number, recargoCompra: number, total: number}} Total que paga el cliente por
 *   el servicio (sin el valor de la compra, que se reembolsa aparte).
 */
export function calcularTarifa({ distanciaMetros, tamano = "pequeno", esCompra = false }) {
  const km = Math.max(0, Number(distanciaMetros) || 0) / 1000;
  const factor = TAMANOS[tamano]?.factor ?? 1;
  const envio = Math.max(TARIFA.MINIMA, redondearArriba((TARIFA.BASE + km * TARIFA.POR_KM) * factor));
  const recargoCompra = esCompra ? TARIFA.RECARGO_COMPRA : 0;
  return { envio, recargoCompra, total: envio + recargoCompra };
}

/**
 * Lo que el domiciliario cobra al entregar: el servicio y, si compró algo, lo que pagó.
 * @param {{tarifa: {total: number}, compra?: {valorEstimado: number}|null}} pedido
 * @returns {number}
 */
export function totalACobrar(pedido) {
  return (pedido?.tarifa?.total ?? 0) + (pedido?.compra?.valorEstimado ?? 0);
}

const formatoPesos = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

/** $ 12.300 */
export function pesos(valor) {
  return formatoPesos.format(Math.round(Number(valor) || 0));
}

/** 850 m · 3,4 km */
export function formatearDistancia(metros) {
  const valor = Math.max(0, Number(metros) || 0);
  if (valor < 1000) return `${Math.round(valor / 10) * 10} m`;
  return `${(valor / 1000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} km`;
}

/** Minutos estimados en moto por la ciudad (≈ 20 km/h con semáforos), mínimo 5. */
export function minutosEstimados(metros) {
  return Math.max(5, Math.round((Math.max(0, Number(metros) || 0) / 1000) * 3) + 3);
}
