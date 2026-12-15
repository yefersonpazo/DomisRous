// Pruebas del dominio de pedidos (mandados punto a punto) y de su capa de datos contra la API.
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
import { crearServicioPedidos } from "../src/features/pedidos/servicios/servicioPedidos.js";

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

// ───────── Servicio (API) ─────────

/** fetch falso: responde según método y ruta, y anota cada llamada. */
function apiFalsa(rutas) {
  const llamadas = [];
  const pedir = async (url, opciones = {}) => {
    const metodo = opciones.method ?? "GET";
    const cuerpo = typeof opciones.body === "string" ? JSON.parse(opciones.body) : opciones.body;
    llamadas.push({ metodo, url, cuerpo });
    const respuesta = rutas[`${metodo} ${url}`];
    if (!respuesta) return new Response(JSON.stringify({ error: "No encontrado." }), { status: 404 });
    const { status = 200, json = null } = typeof respuesta === "function" ? respuesta(cuerpo) : respuesta;
    return new Response(status === 204 ? null : JSON.stringify(json), { status });
  };
  return { pedir, llamadas };
}

function avisosDePrueba() {
  const oyentes = new Set();
  return {
    avisar: () => oyentes.forEach((o) => o()),
    suscribir: (o) => (oyentes.add(o), () => oyentes.delete(o)),
  };
}

/** Pedido como lo devuelve la API. */
function pedidoApi(cambios = {}) {
  return {
    id: 41,
    codigo: "DR-1041",
    tipo: "paquete",
    descripcion: "Caja con libros",
    tamano: "pequeno",
    compra: null,
    recogida: { barrio: "CENTRO", direccion: "Calle 16 # 9-20", referencia: "", contacto: "Ana", telefono: "3001234567" },
    entrega: { barrio: "LA NEVADA", direccion: "Carrera 30 # 5-10", referencia: "", contacto: "Luis", telefono: "3107654321" },
    notas: "",
    pago: "efectivo",
    distanciaMetros: 6500,
    tarifa: { envio: 8900, recargoCompra: 0, total: 8900 },
    estado: "buscando",
    historial: [{ estado: "buscando", fecha: 1000, porCentral: false }],
    cliente: { idUsuario: 7, idClienteCentral: null, nombre: "Yeferson" },
    domiciliario: null,
    calificacion: null,
    motivoCancelacion: null,
    origen: "app",
    canal: "app",
    creadoEn: 1000,
    actualizadoEn: 1000,
    ...cambios,
  };
}

test("servicio: el cliente crea y cancela por la API; la identidad no sale del navegador", async () => {
  const { pedir, llamadas } = apiFalsa({
    "POST /api/pedidos": { status: 201, json: pedidoApi() },
    "GET /api/pedidos/mios": { json: [pedidoApi()] },
    "POST /api/pedidos/41/cancelar": { json: pedidoApi({ estado: "cancelado", motivoCancelacion: "Ya no" }) },
    "GET /api/pedidos/99": { status: 404, json: { error: "No encontramos ese pedido." } },
  });
  const avisos = avisosDePrueba();
  let cambios = 0;
  avisos.suscribir(() => cambios++);
  const servicio = crearServicioPedidos({ pedir, avisos, cargarCatalogo: async () => CATALOGO });

  const creado = await servicio.crear(borradorValido(), cliente);
  assert.equal(creado.id, "41");
  assert.equal(creado.cliente.id, "7");
  assert.equal(cambios, 1, "cada cambio propio avisa a las vistas");
  const envio = llamadas.at(-1);
  assert.deepEqual(Object.keys(envio.cuerpo), ["borrador"], "solo se envía el borrador, nunca el id del usuario");

  assert.deepEqual((await servicio.misPedidos("7")).map((p) => p.id), ["41"]);
  const cancelado = await servicio.cancelar("41", "7", "Ya no");
  assert.equal(cancelado.estado, ESTADOS.CANCELADO);
  assert.deepEqual(llamadas.at(-1).cuerpo, { motivo: "Ya no" });

  assert.equal(await servicio.pedido("99"), null, "404 = no existe o no es suyo");
  await assert.rejects(servicio.cancelar("../admin", "7"), /No encontramos/);
});

test("servicio: los errores del servidor llegan con su mensaje y su código", async () => {
  const { pedir } = apiFalsa({
    "POST /api/pedidos/41/aceptar": { status: 409, json: { error: "Termina tu entrega actual antes de aceptar otra." } },
  });
  const servicio = crearServicioPedidos({ pedir, avisos: avisosDePrueba() });
  await assert.rejects(servicio.aceptar("41", domiciliario), (error) => {
    assert.equal(error.estado, 409);
    assert.match(error.message, /Termina tu entrega/);
    return true;
  });
});

test("servicio: el domiciliario se conecta y lleva una entrega", async () => {
  let conectado = false;
  const { pedir, llamadas } = apiFalsa({
    "GET /api/pedidos/disponibilidad": () => ({ json: { conectado, puedeRepartir: true } }),
    "PUT /api/pedidos/disponibilidad": (cuerpo) => ((conectado = cuerpo.conectado), { json: { conectado, puedeRepartir: true } }),
    "GET /api/pedidos/disponibles": { json: [pedidoApi({ cliente: { idUsuario: null, nombre: "Yeferson" } })] },
    "POST /api/pedidos/41/aceptar": {
      json: pedidoApi({ estado: "asignado", domiciliario: { idUsuario: 9, nombre: "Domi Real", vehiculo: "Moto", calificacion: 4.5 } }),
    },
    "GET /api/pedidos/activa": { json: { pedido: null } },
  });
  const servicio = crearServicioPedidos({ pedir, avisos: avisosDePrueba() });

  assert.equal(await servicio.conectado("9"), false);
  assert.equal(await servicio.cambiarConectado("9", true), true);
  assert.deepEqual(llamadas.at(-1).cuerpo, { conectado: true });
  const [disponible] = await servicio.disponibles("9");
  assert.equal(disponible.cliente.id, "", "la vista de disponibles no trae el id del cliente");
  const aceptado = await servicio.aceptar(disponible.id, domiciliario);
  assert.equal(aceptado.domiciliario.id, "9");
  assert.equal(aceptado.domiciliario.calificacion, 4.5);
  assert.equal(await servicio.entregaActiva("9"), null);
});

test("servicio: en la central los ids distinguen repartidores del equipo y clientes de la agenda", async () => {
  const { pedir, llamadas } = apiFalsa({
    "GET /api/central/operacion/pedidos": {
      json: [
        pedidoApi({
          origen: "central",
          canal: "telefono",
          cliente: { idUsuario: null, idClienteCentral: 3, nombre: "Marta" },
          domiciliario: { idUsuario: null, idRepartidor: 5, nombre: "Rep", vehiculo: "Moto", telefono: "3001112233" },
          historial: [{ estado: "buscando", fecha: 1, porCentral: true }],
        }),
        pedidoApi({ id: 42, domiciliario: { idUsuario: 9, idRepartidor: null, nombre: "Domi", vehiculo: "Moto" } }),
      ],
    },
    "POST /api/central/operacion/pedidos/41/asignar": { json: pedidoApi({ estado: "asignado" }) },
  });
  const servicio = crearServicioPedidos({ pedir, avisos: avisosDePrueba() });
  const [deCentral, deApp] = await servicio.todos();
  assert.equal(deCentral.cliente.id, "3");
  assert.equal(deCentral.domiciliario.id, "5");
  assert.equal(deCentral.domiciliario.telefono, "3001112233");
  assert.equal(deCentral.historial[0].por, "central");
  assert.equal(deApp.cliente.id, "u-7");
  assert.equal(deApp.domiciliario.id, "u-9");

  await servicio.asignarComoCentral("41", { id: "5" });
  assert.deepEqual(llamadas.at(-1).cuerpo, { idRepartidor: 5 });
  await assert.rejects(servicio.asignarComoCentral("41", { id: "u-9" }));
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
