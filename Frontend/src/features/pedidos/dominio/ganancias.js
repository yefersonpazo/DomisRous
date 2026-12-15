// Resumen de ganancias del domiciliario a partir de sus entregas. Lógica pura.
// Hoy la ganancia es la tarifa completa del servicio: la comisión de la plataforma se define en la fase 5.

const DIA_MS = 86_400_000;
const DIAS_SEMANA = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/** Medianoche local del día de `fecha`. */
export function inicioDelDia(fecha) {
  const dia = new Date(fecha);
  dia.setHours(0, 0, 0, 0);
  return dia.getTime();
}

/** Ganancia de una entrega. */
export function gananciaDe(pedido) {
  return pedido?.tarifa?.total ?? 0;
}

/**
 * @param {object[]} entregas Pedidos entregados por el domiciliario.
 * @param {number} ahora Hora actual (ms).
 * @returns {{hoy: number, entregasHoy: number, semana: number, entregasSemana: number, total: number,
 *   promedio: number|null, calificaciones: number, dias: {inicio: number, etiqueta: string, total: number, entregas: number, esHoy: boolean}[]}}
 *   `dias`: los últimos 7 días, del más antiguo a hoy.
 */
export function resumenGanancias(entregas, ahora) {
  const hoy = inicioDelDia(ahora);
  const dias = Array.from({ length: 7 }, (_, indice) => {
    const inicio = inicioDelDia(hoy - (6 - indice) * DIA_MS + DIA_MS / 2);
    return { inicio, etiqueta: indice === 6 ? "hoy" : DIAS_SEMANA[new Date(inicio).getDay()], total: 0, entregas: 0, esHoy: indice === 6 };
  });

  let total = 0;
  let suma = 0;
  let calificaciones = 0;
  for (const pedido of entregas ?? []) {
    const ganancia = gananciaDe(pedido);
    total += ganancia;
    const dia = dias.find((d) => d.inicio === inicioDelDia(pedido.actualizadoEn));
    if (dia) {
      dia.total += ganancia;
      dia.entregas += 1;
    }
    if (pedido.calificacion?.estrellas) {
      suma += pedido.calificacion.estrellas;
      calificaciones += 1;
    }
  }

  const deHoy = dias[6];
  return {
    hoy: deHoy.total,
    entregasHoy: deHoy.entregas,
    semana: dias.reduce((acumulado, dia) => acumulado + dia.total, 0),
    entregasSemana: dias.reduce((acumulado, dia) => acumulado + dia.entregas, 0),
    total,
    promedio: calificaciones > 0 ? Math.round((suma / calificaciones) * 10) / 10 : null,
    calificaciones,
    dias,
  };
}
