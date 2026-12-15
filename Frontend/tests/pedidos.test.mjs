// Pruebas del dominio de pedidos (mandados punto a punto) y de su capa de datos simulada.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ACCIONES,
  ESTADOS,
  estadoTrasAccion,
  estaActivo,
  progresoDelPedido,
} from "../src/features/pedidos/dominio/estados.js";
import {
  TARIFA,
  calcularTarifa,
  distanciaPorCalles,
  formatearDistancia,
  pesos,
  totalACobrar,
} from "../src/features/pedidos/dominio/tarifa.js";
import {
  aplicarAccion,
  borradorVacio,
  calificarPedido,
  codigoDePedido,
  crearPedido,
  normalizarTelefono,
  validarBorrador,
} from "../src/features/pedidos/dominio/pedido.js";
import { claveBarrio, coordenadaDeBarrio, metrosEntre, nombreBarrio } from "../src/features/pedidos/dominio/geo.js";
import {
  DISPONIBLES_OBJETIVO,
  TIEMPOS_SIMULACION,
  avanzarSimulacion,
  generarPedidoSimulado,
  posicionDomiciliario,
} from "../src/features/pedidos/dominio/simulacion.js";
import { CLAVE_ALMACEN, crearServicioPedidos } from "../src/features/pedidos/servicios/servicioPedidos.js";

const CATALOGO = {
  CENTRO: [10.475958, -73.24706],
  "LA NEVADA": [10.4473, -73.2851],
  GAITAN: [10.470038, -73.247577],
  "SANTO DOMINGO": [10.4801, -73.2585],
};

function borradorValido(cambios = {}) {
  return {
    ...borradorVacio("paquete"),
    descripcion: "Caja con libros",
    recogida: { barrio: "CENTRO", direccion: "Calle 16 # 9-20", referencia: "", contacto: "Ana", telefono: "300 123 4567" },
    entrega: { barrio: "LA NEVADA", direccion: "Carrera 30 # 5-10", referencia: "Portón negro", contacto: "Luis", telefono: "+57 310 765 4321" },
    ...cambios,
  };
}

/** Azar determinista (generador congruencial). */
function azar(semilla = 7) {
  let valor = semilla;
  return () => {
    valor = (valor * 1103515245 + 12345) % 2147483648;
    return valor / 2147483648;
  };
}

function almacenEnMemoria() {
  const datos = new Map();
  return {
    getItem: (k) => (datos.has(k) ? datos.get(k) : null),
    setItem: (k, v) => datos.set(k, String(v)),
    datos,
  };
}

const cliente = { id: "7", nombre: "Yeferson" };
const domiciliario = { id: "9", nombre: "Domi Real", vehiculo: "Moto" };

// ───────── Estados ─────────

test("la máquina de estados solo permite el recorrido normal", () => {
  assert.equal(estadoTrasAccion(ESTADOS.BUSCANDO, ACCIONES.ACEPTAR), ESTADOS.ASIGNADO);
  assert.equal(estadoTrasAccion(ESTADOS.ASIGNADO, ACCIONES.RECOGER), ESTADOS.EN_CAMINO);
  assert.equal(estadoTrasAccion(ESTADOS.EN_CAMINO, ACCIONES.ENTREGAR), ESTADOS.ENTREGADO);
  assert.equal(estadoTrasAccion(ESTADOS.ASIGNADO, ACCIONES.LIBERAR), ESTADOS.BUSCANDO);
  assert.equal(estadoTrasAccion(ESTADOS.BUSCANDO, ACCIONES.CANCELAR), ESTADOS.CANCELADO);
  assert.equal(estadoTrasAccion(ESTADOS.ASIGNADO, ACCIONES.CANCELAR), ESTADOS.CANCELADO);
  // Con el paquete en la mano ya no se cancela, ni se entrega lo que no se ha recogido.
  assert.equal(estadoTrasAccion(ESTADOS.EN_CAMINO, ACCIONES.CANCELAR), null);
  assert.equal(estadoTrasAccion(ESTADOS.ASIGNADO, ACCIONES.ENTREGAR), null);
  assert.equal(estadoTrasAccion(ESTADOS.ENTREGADO, ACCIONES.ACEPTAR), null);
  assert.equal(estaActivo(ESTADOS.EN_CAMINO), true);
  assert.equal(estaActivo(ESTADOS.CANCELADO), false);
  assert.equal(progresoDelPedido(ESTADOS.BUSCANDO), 0);
  assert.equal(progresoDelPedido(ESTADOS.ENTREGADO), 1);
});

// ───────── Tarifa ─────────

test("la tarifa tiene mínimo, crece con la distancia y el tamaño, y suma el recargo de compra", () => {
  assert.deepEqual(calcularTarifa({ distanciaMetros: 0 }), { envio: TARIFA.MINIMA, recargoCompra: 0, total: TARIFA.MINIMA });
  const cerca = calcularTarifa({ distanciaMetros: 2000 }).envio;
  const lejos = calcularTarifa({ distanciaMetros: 8000 }).envio;
  assert.ok(lejos > cerca);
  assert.equal(lejos % TARIFA.REDONDEO, 0);
  assert.ok(calcularTarifa({ distanciaMetros: 8000, tamano: "grande" }).envio > lejos);
  const compra = calcularTarifa({ distanciaMetros: 8000, esCompra: true });
  assert.equal(compra.total, compra.envio + TARIFA.RECARGO_COMPRA);
  assert.equal(totalACobrar({ tarifa: { total: 6000 }, compra: { valorEstimado: 15000 } }), 21000);
  assert.equal(distanciaPorCalles(1000), 1300);
  assert.equal(distanciaPorCalles(-5), 0);
});

test("formatos de pesos y distancias", () => {
  assert.match(pesos(12300), /12\.300/);
  assert.equal(formatearDistancia(845), "850 m");
  assert.equal(formatearDistancia(3450), "3,5 km");
});

// ───────── Borrador y pedido ─────────

test("el borrador se valida por pasos y completo", () => {
  assert.deepEqual(validarBorrador(borradorValido()), {});
  const vacio = validarBorrador(borradorVacio(), { paso: "que" });
  assert.ok(vacio.descripcion);
  assert.equal(vacio["recogida.barrio"], undefined, "el paso «qué» no revisa direcciones");

  const compraSinValor = validarBorrador(borradorValido({ tipo: "compra" }), { paso: "que" });
  assert.ok(compraSinValor.valorCompra);
  assert.deepEqual(validarBorrador(borradorValido({ tipo: "compra", valorCompra: "25000" }), { paso: "que" }), {});

  const malTelefono = borradorValido();
  malTelefono.entrega = { ...malTelefono.entrega, telefono: "12345" };
  assert.ok(validarBorrador(malTelefono, { paso: "donde" })["entrega.telefono"]);

  const mismoLugar = borradorValido();
  mismoLugar.entrega = { ...mismoLugar.recogida };
  assert.ok(validarBorrador(mismoLugar, { paso: "donde" })["entrega.direccion"]);

  const barrios = new Set(["CENTRO"]);
  assert.ok(validarBorrador(borradorValido(), { paso: "donde", barriosValidos: barrios })["entrega.barrio"]);
  assert.equal(normalizarTelefono("+57 300-123-4567"), "3001234567");
});

test("crear un pedido limpia los datos, calcula la tarifa y empieza buscando", () => {
  const pedido = crearPedido(borradorValido({ descripcion: "  Caja  " }), {
    id: "p1",
    numero: 1042,
    cliente,
    distanciaMetros: 5000,
    ahora: 1000,
  });
  assert.equal(pedido.codigo, "DR-1042");
  assert.equal(pedido.descripcion, "Caja");
  assert.equal(pedido.estado, ESTADOS.BUSCANDO);
  assert.equal(pedido.entrega.telefono, "3107654321");
  assert.equal(pedido.compra, null);
  assert.deepEqual(pedido.tarifa, calcularTarifa({ distanciaMetros: 5000 }));
  assert.deepEqual(pedido.historial, [{ estado: ESTADOS.BUSCANDO, fecha: 1000 }]);
  assert.throws(() => crearPedido(borradorVacio(), { id: "x", numero: 1, cliente, distanciaMetros: 0, ahora: 0 }));
  assert.equal(codigoDePedido(7), "DR-0007");
});

test("las acciones respetan quién puede hacerlas", () => {
  const base = crearPedido(borradorValido(), { id: "p1", numero: 1, cliente, distanciaMetros: 3000, ahora: 0 });
  assert.throws(() => aplicarAccion(base, ACCIONES.ACEPTAR, { actor: cliente, ahora: 1 }), /propio pedido/);
  assert.throws(() => aplicarAccion(base, ACCIONES.CANCELAR, { actor: domiciliario, ahora: 1 }), /Solo quien pidió/);

  const aceptado = aplicarAccion(base, ACCIONES.ACEPTAR, { actor: domiciliario, ahora: 10 });
  assert.equal(aceptado.domiciliario.id, "9");
  assert.equal(base.estado, ESTADOS.BUSCANDO, "no modifica el original");
  assert.throws(() => aplicarAccion(aceptado, ACCIONES.RECOGER, { actor: { id: "99" }, ahora: 11 }), /otro domiciliario/);
  assert.throws(() => aplicarAccion(aceptado, ACCIONES.ACEPTAR, { actor: { id: "99" }, ahora: 11 }), /ya tomó/);

  const liberado = aplicarAccion(aceptado, ACCIONES.LIBERAR, { actor: domiciliario, ahora: 12 });
  assert.equal(liberado.domiciliario, null);
  assert.equal(liberado.estado, ESTADOS.BUSCANDO);

  const enCamino = aplicarAccion(aceptado, ACCIONES.RECOGER, { actor: domiciliario, ahora: 20 });
  assert.throws(() => aplicarAccion(enCamino, ACCIONES.CANCELAR, { actor: cliente, ahora: 21 }), /ya fue recogido/);
  const entregado = aplicarAccion(enCamino, ACCIONES.ENTREGAR, { actor: domiciliario, ahora: 30 });
  assert.deepEqual(entregado.historial.map((h) => h.estado), ["buscando", "asignado", "en-camino", "entregado"]);

  assert.throws(() => calificarPedido(enCamino, { idCliente: "7", estrellas: 5, ahora: 31 }), /entregados/);
  assert.throws(() => calificarPedido(entregado, { idCliente: "7", estrellas: 6, ahora: 31 }), /1 a 5/);
  const calificado = calificarPedido(entregado, { idCliente: "7", estrellas: 5, comentario: " Rápido ", ahora: 31 });
  assert.deepEqual(calificado.calificacion, { estrellas: 5, comentario: "Rápido", fecha: 31 });
  assert.throws(() => calificarPedido(calificado, { idCliente: "7", estrellas: 4, ahora: 32 }), /Ya calificaste/);
});

// ───────── Geo ─────────

test("barrios: se encuentran sin tildes ni mayúsculas y se muestran legibles", () => {
  assert.equal(claveBarrio("  Gaitán "), "gaitan");
  assert.deepEqual(coordenadaDeBarrio("gaitán", CATALOGO), CATALOGO.GAITAN);
  assert.equal(coordenadaDeBarrio("Marte", CATALOGO), null);
  assert.equal(nombreBarrio("SANTO DOMINGO"), "Santo Domingo");
  assert.equal(nombreBarrio("LA NEVADA"), "La Nevada");
  assert.equal(nombreBarrio("VILLA DEL ROSARIO"), "Villa del Rosario");
  const metros = metrosEntre(CATALOGO.CENTRO, CATALOGO["LA NEVADA"]);
  assert.ok(metros > 4000 && metros < 6000);
});

// ───────── Simulación ─────────

test("un pedido del usuario lo toma y lo entrega un domiciliario simulado", () => {
  const pedido = crearPedido(borradorValido(), { id: "p1", numero: 1, cliente, distanciaMetros: 3000, ahora: 0 });
  const aleatorio = azar();
  assert.equal(avanzarSimulacion(pedido, TIEMPOS_SIMULACION.ASIGNAR - 1, aleatorio), pedido, "sin cambios antes de tiempo");

  const asignado = avanzarSimulacion(pedido, TIEMPOS_SIMULACION.ASIGNAR, aleatorio);
  assert.equal(asignado.estado, ESTADOS.ASIGNADO);
  assert.equal(asignado.domiciliario.simulado, true);

  // Si la app estuvo cerrada mucho tiempo, da todos los pasos y fecha cada uno a su hora.
  const total = TIEMPOS_SIMULACION.ASIGNAR + TIEMPOS_SIMULACION.RECOGER + TIEMPOS_SIMULACION.ENTREGAR;
  const final = avanzarSimulacion(pedido, total + 60_000, azar());
  assert.equal(final.estado, ESTADOS.ENTREGADO);
  assert.equal(final.historial.at(-1).fecha, total);
});

test("un pedido que acepta un domiciliario real no avanza solo", () => {
  const pedido = crearPedido(borradorValido(), {
    id: "p1",
    numero: 1,
    cliente: { id: "sim-c1", nombre: "Cliente", simulado: true },
    distanciaMetros: 3000,
    ahora: 0,
  });
  const aceptado = aplicarAccion(pedido, ACCIONES.ACEPTAR, { actor: domiciliario, ahora: 0 });
  assert.equal(avanzarSimulacion(aceptado, 10 * 60_000, azar()), aceptado);
  // Si nadie lo toma, caduca (lo tomó «otro»).
  assert.equal(avanzarSimulacion({ ...pedido, expiraEn: 5 }, 10, azar()), null);
  assert.equal(avanzarSimulacion({ ...pedido, expiraEn: 50 }, 10, azar()).id, "p1");
});

test("los pedidos simulados son válidos y el domiciliario se mueve en el mapa", () => {
  const generado = generarPedidoSimulado({ id: "s1", numero: 5, ahora: 1_000_000, aleatorio: azar(3), catalogo: CATALOGO });
  assert.equal(generado.estado, ESTADOS.BUSCANDO);
  assert.equal(generado.cliente.simulado, true);
  assert.notEqual(generado.recogida.barrio, generado.entrega.barrio);
  assert.ok(generado.expiraEn > 1_000_000);
  assert.deepEqual(validarBorrador({ ...generado, valorCompra: String(generado.compra?.valorEstimado ?? "") }), {});
  assert.equal(generarPedidoSimulado({ id: "s", numero: 1, ahora: 0, aleatorio: azar(), catalogo: { A: [0, 0] } }), null);

  const pedido = crearPedido(borradorValido(), { id: "p1", numero: 1, cliente, distanciaMetros: 3000, ahora: 0 });
  const enCamino = avanzarSimulacion(pedido, TIEMPOS_SIMULACION.ASIGNAR + TIEMPOS_SIMULACION.RECOGER, azar());
  const a = CATALOGO.CENTRO;
  const b = CATALOGO["LA NEVADA"];
  assert.deepEqual(posicionDomiciliario(enCamino, enCamino.historial.at(-1).fecha, a, b), a);
  const mitad = posicionDomiciliario(enCamino, enCamino.historial.at(-1).fecha + TIEMPOS_SIMULACION.ENTREGAR / 2, a, b);
  assert.ok(Math.abs(mitad[0] - (a[0] + b[0]) / 2) < 1e-9);
  assert.equal(posicionDomiciliario(pedido, 0, a, b), null, "sin domiciliario no hay a quién dibujar");
});

// ───────── Servicio simulado ─────────

function servicioDePrueba() {
  let ahora = 1_000_000;
  const almacen = almacenEnMemoria();
  const servicio = crearServicioPedidos({
    almacenamiento: almacen,
    reloj: () => ahora,
    aleatorio: azar(11),
    cargarCatalogo: async () => CATALOGO,
  });
  return { servicio, almacen, avanzar: (ms) => (ahora += ms) };
}

test("servicio: el cliente crea, ve y cancela sus pedidos; los cambios se avisan y persisten", async () => {
  const { servicio, almacen } = servicioDePrueba();
  let avisos = 0;
  const quitar = servicio.suscribir(() => avisos++);

  const pedido = await servicio.crear(borradorValido(), cliente);
  assert.ok(pedido.distanciaMetros > 5000, "usa la distancia entre barrios");
  assert.equal(avisos, 1);
  assert.deepEqual((await servicio.misPedidos("7")).map((p) => p.id), [pedido.id]);
  assert.ok(almacen.datos.get(CLAVE_ALMACEN).includes(pedido.id));

  await assert.rejects(servicio.crear(borradorValido({ descripcion: "" }), cliente));
  await assert.rejects(
    servicio.crear(borradorValido({ entrega: { ...borradorValido().entrega, barrio: "MARTE" } }), cliente),
    /barrio de la lista/,
  );

  const cancelado = await servicio.cancelar(pedido.id, "7", "Ya no lo necesito");
  assert.equal(cancelado.estado, ESTADOS.CANCELADO);
  assert.equal(cancelado.motivoCancelacion, "Ya no lo necesito");
  quitar();
});

test("servicio: el mercado simulado ofrece pedidos y el domiciliario hace una entrega completa", async () => {
  const { servicio } = servicioDePrueba();
  await servicio.simular();
  const disponibles = await servicio.disponibles("9");
  assert.equal(disponibles.length, DISPONIBLES_OBJETIVO);

  // Su propio pedido no le aparece como disponible.
  const propio = await servicio.crear(borradorValido(), { id: "9", nombre: "Domi" });
  assert.ok(!(await servicio.disponibles("9")).some((p) => p.id === propio.id));

  const elegido = disponibles[0];
  const aceptado = await servicio.aceptar(elegido.id, domiciliario);
  assert.equal(aceptado.expiraEn, undefined, "aceptado ya no caduca");
  assert.equal((await servicio.entregaActiva("9")).id, elegido.id);
  await assert.rejects(servicio.aceptar(disponibles[1].id, domiciliario), /Termina tu entrega/);

  await servicio.recoger(elegido.id, "9");
  await servicio.entregar(elegido.id, "9");
  assert.equal(await servicio.entregaActiva("9"), null);
  assert.deepEqual((await servicio.entregasDe("9")).map((p) => p.id), [elegido.id]);

  // La simulación repone la lista.
  await servicio.simular();
  const esperando = (await servicio.disponibles("9")).filter((p) => p.cliente.simulado);
  assert.equal(esperando.length, DISPONIBLES_OBJETIVO);

  assert.equal(await servicio.conectado("9"), false);
  await servicio.cambiarConectado("9", true);
  assert.equal(await servicio.conectado("9"), true);
});

test("servicio: el pedido del cliente avanza solo con el tiempo", async () => {
  const { servicio, avanzar } = servicioDePrueba();
  const pedido = await servicio.crear(borradorValido(), cliente);
  avanzar(TIEMPOS_SIMULACION.ASIGNAR + 1);
  await servicio.simular();
  assert.equal((await servicio.pedido(pedido.id)).estado, ESTADOS.ASIGNADO);
  avanzar(TIEMPOS_SIMULACION.RECOGER + TIEMPOS_SIMULACION.ENTREGAR);
  await servicio.simular();
  const entregado = await servicio.pedido(pedido.id);
  assert.equal(entregado.estado, ESTADOS.ENTREGADO);
  const calificado = await servicio.calificar(pedido.id, "7", { estrellas: 4, comentario: "" });
  assert.equal(calificado.calificacion.estrellas, 4);
});

test("servicio: datos dañados en el almacenamiento no rompen la app", async () => {
  const almacen = almacenEnMemoria();
  almacen.setItem(CLAVE_ALMACEN, "{no es json");
  const servicio = crearServicioPedidos({ almacenamiento: almacen, cargarCatalogo: async () => CATALOGO });
  assert.deepEqual(await servicio.misPedidos("7"), []);
});

// ───────── Ganancias ─────────
import { inicioDelDia, resumenGanancias } from "../src/features/pedidos/dominio/ganancias.js";
import { escaparHtml } from "../src/features/pedidos/utils/html.js";

test("ganancias: suma hoy, los últimos 7 días y el promedio de calificaciones", () => {
  const ahora = new Date(2026, 11, 14, 15, 0).getTime();
  const entrega = (diasAtras, total, estrellas) => ({
    tarifa: { total },
    actualizadoEn: ahora - diasAtras * 86_400_000,
    calificacion: estrellas ? { estrellas } : null,
  });
  const resumen = resumenGanancias([entrega(0, 5000, 5), entrega(0, 4000), entrega(2, 6000, 4), entrega(10, 9000)], ahora);
  assert.equal(resumen.hoy, 9000);
  assert.equal(resumen.entregasHoy, 2);
  assert.equal(resumen.semana, 15000);
  assert.equal(resumen.entregasSemana, 3);
  assert.equal(resumen.total, 24000);
  assert.equal(resumen.promedio, 4.5);
  assert.equal(resumen.dias.length, 7);
  assert.equal(resumen.dias[6].etiqueta, "hoy");
  assert.equal(resumen.dias[6].inicio, inicioDelDia(ahora));
  assert.equal(resumen.dias[4].total, 6000);
  assert.equal(resumenGanancias([], ahora).promedio, null);
});

test("el texto de un pedido no puede inyectar HTML en las ventanas emergentes", () => {
  assert.equal(escaparHtml('<img src=x onerror="alert(1)">'), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  assert.equal(escaparHtml(null), "");
});
