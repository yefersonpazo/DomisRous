// Optimización de rutas de entrega para un repartidor con varios pedidos. Lógica pura.
// Cada pedido aporta dos paradas: recoger (A) y entregar (B); B nunca puede ir antes que su A.
// Se arma con el vecino más cercano y se mejora con 2-opt mientras se respete ese orden.
import { ESTADOS } from "../../pedidos/dominio/estados.js";
import { coordenadaDeBarrio, metrosEntre } from "../../pedidos/dominio/geo.js";
import { FACTOR_CALLES } from "../../pedidos/dominio/tarifa.js";

/**
 * Paradas pendientes de los pedidos: si ya se recogió, solo queda la entrega.
 * @param {object[]} pedidos Pedidos abiertos del repartidor.
 * @param {Record<string, [number, number]>} catalogo Barrios y coordenadas.
 * @returns {{id: string, pedidoId: string, codigo: string, tipo: "recogida"|"entrega", barrio: string, direccion: string, coord: [number, number]}[]}
 */
export function paradasDePedidos(pedidos, catalogo) {
  const paradas = [];
  for (const p of pedidos ?? []) {
    const puntos = p.estado === ESTADOS.EN_CAMINO ? ["entrega"] : ["recogida", "entrega"];
    for (const tipo of puntos) {
      const punto = p[tipo];
      const coord = coordenadaDeBarrio(punto?.barrio, catalogo);
      if (!coord) continue;
      paradas.push({ id: `${p.id}:${tipo}`, pedidoId: p.id, codigo: p.codigo, tipo, barrio: punto.barrio, direccion: punto.direccion, coord });
    }
  }
  return paradas;
}

/** Metros por calles de una secuencia de coordenadas. */
export function longitudRuta(inicio, paradas) {
  let total = 0;
  let previo = inicio;
  for (const parada of paradas) {
    if (previo) total += metrosEntre(previo, parada.coord);
    previo = parada.coord;
  }
  return Math.round(total * FACTOR_CALLES);
}

/** ¿Cada entrega va después de la recogida de su pedido? */
export function respetaOrden(paradas) {
  const vistos = new Set();
  const conRecogida = new Set(paradas.filter((p) => p.tipo === "recogida").map((p) => p.pedidoId));
  for (const parada of paradas) {
    if (parada.tipo === "recogida") vistos.add(parada.pedidoId);
    else if (conRecogida.has(parada.pedidoId) && !vistos.has(parada.pedidoId)) return false;
  }
  return true;
}

/**
 * Ordena las paradas para recorrer la menor distancia.
 * @param {[number, number]|null} inicio Dónde está el repartidor (o null: empieza en la primera parada).
 * @param {object[]} paradas Ver paradasDePedidos.
 * @returns {{orden: object[], metros: number, metrosSinOptimizar: number, ahorroMetros: number}}
 *   `metrosSinOptimizar`: atendiendo los pedidos uno a uno en el orden recibido.
 */
export function optimizarRuta(inicio, paradas) {
  const lista = [...(paradas ?? [])];
  const metrosSinOptimizar = longitudRuta(inicio, lista);
  if (lista.length < 2) return { orden: lista, metros: metrosSinOptimizar, metrosSinOptimizar, ahorroMetros: 0 };

  // Vecino más cercano entre las paradas permitidas.
  const pendientes = new Set(lista);
  const recogidos = new Set();
  const conRecogida = new Set(lista.filter((p) => p.tipo === "recogida").map((p) => p.pedidoId));
  const orden = [];
  let actual = inicio;
  while (pendientes.size) {
    let mejor = null;
    let mejorDistancia = Infinity;
    for (const parada of pendientes) {
      const permitida = parada.tipo === "recogida" || !conRecogida.has(parada.pedidoId) || recogidos.has(parada.pedidoId);
      if (!permitida) continue;
      const distancia = actual ? metrosEntre(actual, parada.coord) : 0;
      if (distancia < mejorDistancia) {
        mejor = parada;
        mejorDistancia = distancia;
      }
    }
    pendientes.delete(mejor);
    if (mejor.tipo === "recogida") recogidos.add(mejor.pedidoId);
    orden.push(mejor);
    actual = mejor.coord;
  }

  // 2-opt: invierte tramos si acorta y sigue respetando recogida antes de entrega.
  let mejorOrden = orden;
  let mejorMetros = longitudRuta(inicio, orden);
  let mejora = true;
  for (let vuelta = 0; mejora && vuelta < 20; vuelta++) {
    mejora = false;
    for (let i = 0; i < mejorOrden.length - 1; i++) {
      for (let j = i + 1; j < mejorOrden.length; j++) {
        const candidato = [...mejorOrden.slice(0, i), ...mejorOrden.slice(i, j + 1).reverse(), ...mejorOrden.slice(j + 1)];
        if (!respetaOrden(candidato)) continue;
        const metros = longitudRuta(inicio, candidato);
        if (metros < mejorMetros) {
          mejorOrden = candidato;
          mejorMetros = metros;
          mejora = true;
        }
      }
    }
  }

  return {
    orden: mejorOrden,
    metros: mejorMetros,
    metrosSinOptimizar,
    ahorroMetros: Math.max(0, metrosSinOptimizar - mejorMetros),
  };
}
