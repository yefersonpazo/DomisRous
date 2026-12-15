// Simulación del mercado de domicilios mientras el backend de pedidos no existe (fases 1 a 3).
// Lógica pura: recibe la hora y una fuente de azar, así las pruebas son deterministas.
//  - Los pedidos que hace el usuario los toma un domiciliario simulado, que avanza solo.
//  - Al domiciliario real le aparecen pedidos de clientes simulados, que caducan si nadie los toma.
import { ACCIONES, ESTADOS } from "./estados.js";
import { aplicarAccion, crearPedido } from "./pedido.js";
import { desplazar, interpolar, metrosEntre } from "./geo.js";
import { distanciaPorCalles } from "./tarifa.js";

/** Segundos que tarda cada paso del domiciliario simulado (cortos, para verlo avanzar). */
export const TIEMPOS_SIMULACION = Object.freeze({
  ASIGNAR: 12_000,
  RECOGER: 35_000,
  ENTREGAR: 50_000,
});

/** Cuántos pedidos de clientes simulados se mantienen a la vista del domiciliario. */
export const DISPONIBLES_OBJETIVO = 4;

export const DOMICILIARIOS_SIMULADOS = Object.freeze([
  { id: "sim-d1", nombre: "Andrés Mendoza", vehiculo: "Moto · AKT 125", calificacion: 4.9, simulado: true },
  { id: "sim-d2", nombre: "Valentina Ospino", vehiculo: "Moto · Yamaha FZ", calificacion: 4.8, simulado: true },
  { id: "sim-d3", nombre: "Luis Carlos Daza", vehiculo: "Bicicleta eléctrica", calificacion: 4.7, simulado: true },
  { id: "sim-d4", nombre: "Mariana Araújo", vehiculo: "Moto · Honda CB 160", calificacion: 5, simulado: true },
]);

const CLIENTES_SIMULADOS = [
  "Camila Quintero",
  "José Luis Pumarejo",
  "Daniela Castro",
  "Ricardo Oñate",
  "Sofía Maestre",
  "Hernán Zuleta",
  "Paola Romero",
];

const ENCARGOS = {
  paquete: ["Caja con ropa para entregar", "Bolsa con un regalo de cumpleaños", "Caja pequeña de un pedido en línea"],
  documentos: ["Sobre con documentos para firmar", "Copias de la cédula y el RUT", "Carpeta con facturas"],
  compra: ["Medicamentos de la droguería", "Pan y gaseosa de la tienda", "Recarga y pilas AA"],
  comida: ["Almuerzo ejecutivo para recoger", "Dos arepas rellenas", "Pedido de jugos naturales"],
  llaves: ["Llaves del apartamento", "Carnet de la universidad olvidado"],
};

const CALLES = ["Calle", "Carrera", "Diagonal", "Transversal"];

/** Elige un elemento con la fuente de azar dada. */
function elegir(lista, aleatorio) {
  return lista[Math.floor(aleatorio() * lista.length) % lista.length];
}

function direccionAleatoria(aleatorio) {
  const via = elegir(CALLES, aleatorio);
  const numero = 1 + Math.floor(aleatorio() * 45);
  const cruce = 1 + Math.floor(aleatorio() * 40);
  const placa = 1 + Math.floor(aleatorio() * 90);
  return `${via} ${numero} # ${cruce}-${String(placa).padStart(2, "0")}`;
}

function celularAleatorio(aleatorio) {
  let numero = "3";
  for (let i = 0; i < 9; i++) numero += Math.floor(aleatorio() * 10);
  return numero;
}

/**
 * Pedido de un cliente simulado, en estado «buscando», con fecha de caducidad.
 * @param {{id: string, numero: number, ahora: number, aleatorio: () => number, catalogo: Record<string, [number, number]>}} datos
 * @returns {object|null} null si el catálogo de barrios tiene menos de dos barrios.
 */
export function generarPedidoSimulado({ id, numero, ahora, aleatorio, catalogo }) {
  const barrios = Object.keys(catalogo ?? {});
  if (barrios.length < 2) return null;
  const origen = elegir(barrios, aleatorio);
  let destino = elegir(barrios, aleatorio);
  for (let intento = 0; destino === origen && intento < 5; intento++) destino = elegir(barrios, aleatorio);
  if (destino === origen) destino = barrios[(barrios.indexOf(origen) + 1) % barrios.length];

  const tipo = elegir(Object.keys(ENCARGOS), aleatorio);
  const cliente = elegir(CLIENTES_SIMULADOS, aleatorio);
  const borrador = {
    tipo,
    descripcion: elegir(ENCARGOS[tipo], aleatorio),
    tamano: elegir(["pequeno", "pequeno", "mediano", "grande"], aleatorio),
    valorCompra: tipo === "compra" ? String(5000 + Math.floor(aleatorio() * 30) * 1000) : "",
    recogida: {
      barrio: origen,
      direccion: direccionAleatoria(aleatorio),
      referencia: "",
      contacto: tipo === "comida" ? "Caja del restaurante" : cliente,
      telefono: celularAleatorio(aleatorio),
    },
    entrega: {
      barrio: destino,
      direccion: direccionAleatoria(aleatorio),
      referencia: elegir(["", "Portón negro", "Casa esquinera", "Apartamento 302"], aleatorio),
      contacto: cliente,
      telefono: celularAleatorio(aleatorio),
    },
    pago: elegir(["efectivo", "efectivo", "transferencia"], aleatorio),
    notas: "",
  };
  const distanciaMetros = distanciaPorCalles(metrosEntre(catalogo[origen], catalogo[destino]));
  const pedido = crearPedido(borrador, {
    id,
    numero,
    cliente: { id: `sim-c${Math.floor(aleatorio() * 1000)}`, nombre: cliente, simulado: true },
    distanciaMetros,
    // Algunos llevan un rato esperando: la lista no se ve recién creada.
    ahora: ahora - Math.floor(aleatorio() * 90_000),
  });
  return { ...pedido, expiraEn: ahora + 180_000 + Math.floor(aleatorio() * 300_000) };
}

const ultimaFecha = (pedido) => pedido.historial[pedido.historial.length - 1]?.fecha ?? pedido.creadoEn;

/**
 * Avanza un pedido según el paso del tiempo. Puede dar varios pasos si la app estuvo cerrada.
 * @param {object} pedido Pedido actual.
 * @param {number} ahora Hora actual (ms).
 * @param {() => number} aleatorio Fuente de azar.
 * @returns {object|null} Pedido nuevo, `null` si caducó (lo tomó otro) o el mismo si no cambia.
 */
export function avanzarSimulacion(pedido, ahora, aleatorio) {
  let actual = pedido;
  for (let paso = 0; paso < 4; paso++) {
    const desde = ultimaFecha(actual);
    const domiciliarioSimulado = actual.domiciliario?.simulado === true;

    if (actual.estado === ESTADOS.BUSCANDO && actual.cliente.simulado) {
      // Pedido del mercado simulado: si nadie lo toma, se lo lleva otro domiciliario.
      return actual.expiraEn && ahora >= actual.expiraEn ? null : actual;
    }
    // Los pedidos que registra la central los asigna la central, no la simulación.
    if (actual.estado === ESTADOS.BUSCANDO && actual.origen === "central") return actual;
    if (actual.estado === ESTADOS.BUSCANDO && ahora - desde >= TIEMPOS_SIMULACION.ASIGNAR) {
      actual = aplicarAccion(actual, ACCIONES.ACEPTAR, {
        actor: elegir(DOMICILIARIOS_SIMULADOS, aleatorio),
        ahora: desde + TIEMPOS_SIMULACION.ASIGNAR,
      });
      continue;
    }
    if (domiciliarioSimulado && actual.estado === ESTADOS.ASIGNADO && ahora - desde >= TIEMPOS_SIMULACION.RECOGER) {
      actual = aplicarAccion(actual, ACCIONES.RECOGER, { actor: actual.domiciliario, ahora: desde + TIEMPOS_SIMULACION.RECOGER });
      continue;
    }
    if (domiciliarioSimulado && actual.estado === ESTADOS.EN_CAMINO && ahora - desde >= TIEMPOS_SIMULACION.ENTREGAR) {
      actual = aplicarAccion(actual, ACCIONES.ENTREGAR, { actor: actual.domiciliario, ahora: desde + TIEMPOS_SIMULACION.ENTREGAR });
      continue;
    }
    break;
  }
  return actual;
}

/** Número estable a partir de un texto (para variar el punto de partida del domiciliario). */
function hash(textoBase) {
  let valor = 0;
  for (const caracter of String(textoBase)) valor = (valor * 31 + caracter.charCodeAt(0)) | 0;
  return Math.abs(valor);
}

/**
 * Dónde va el domiciliario simulado, para dibujarlo en el mapa.
 * @param {object} pedido Pedido.
 * @param {number} ahora Hora actual (ms).
 * @param {[number, number]|null} recogida Coordenada de recogida.
 * @param {[number, number]|null} entrega Coordenada de entrega.
 * @returns {[number, number]|null} null si no hay a quién dibujar.
 */
export function posicionDomiciliario(pedido, ahora, recogida, entrega) {
  if (!pedido?.domiciliario?.simulado || !recogida || !entrega) return null;
  const desde = ultimaFecha(pedido);
  if (pedido.estado === ESTADOS.ASIGNADO) {
    const angulo = (hash(pedido.id) % 360) * (Math.PI / 180);
    const salida = desplazar(recogida, Math.cos(angulo) * 900, Math.sin(angulo) * 900);
    return interpolar(salida, recogida, (ahora - desde) / TIEMPOS_SIMULACION.RECOGER);
  }
  if (pedido.estado === ESTADOS.EN_CAMINO) {
    return interpolar(recogida, entrega, (ahora - desde) / TIEMPOS_SIMULACION.ENTREGAR);
  }
  if (pedido.estado === ESTADOS.ENTREGADO) return entrega;
  return null;
}
