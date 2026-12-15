// Central de domicilios: seguridad de acceso (TOTP, super administradores, cookie corta),
// rutas protegidas y lógica de operación (contacto, asignación, cupones, rutas, estadísticas).
import assert from "node:assert/strict";
import { afterEach, before, beforeEach, mock, test } from "node:test";
import { registerHooks } from "node:module";

registerHooks({
  resolve(especificador, contexto, siguiente) {
    try {
      return siguiente(especificador, contexto);
    } catch (error) {
      if (error?.code !== "ERR_MODULE_NOT_FOUND" || !/^(\.|next\/)/.test(especificador)) throw error;
      for (const ext of [".ts", ".js", "/index.ts"]) {
        try {
          return siguiente(especificador + ext, contexto);
        } catch {
          // probar la siguiente extensión
        }
      }
      throw error;
    }
  },
});

const SECRETO_SESION = "secreto-de-prueba-no-real-con-longitud-suficiente";
process.env.SESSION_SECRET = SECRETO_SESION;
// RFC 6238, apéndice B: el secreto ASCII "12345678901234567890" en Base32.
const SECRETO_RFC = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

const galletas = new Map();
mock.module("next/headers.js", {
  namedExports: {
    cookies: async () => ({
      get: (nombre) => (galletas.has(nombre) ? { value: galletas.get(nombre) } : undefined),
      set: (nombre, valor) => galletas.set(nombre, valor),
      delete: (nombre) => galletas.delete(nombre),
    }),
  },
});

let totp;
let seguridad;
let auth;
let accesoRoute;
let vehiculosCentral;
let contacto;
let operacion;
let rutas;
let pedidoDominio;
let servicioCentral;
let pedidosRoute;
let operacionRoute;

before(async () => {
  totp = await import("../src/lib/central/totp.ts");
  seguridad = await import("../src/lib/central/seguridadCentral.ts");
  auth = await import("../src/lib/auth.ts");
  accesoRoute = await import("../app/api/central/acceso/route.ts");
  vehiculosCentral = await import("../app/api/central/vehiculos/route.ts");
  contacto = await import("../src/features/central/dominio/contacto.js");
  operacion = await import("../src/features/central/dominio/operacion.js");
  rutas = await import("../src/features/central/dominio/rutas.js");
  pedidoDominio = await import("../src/features/pedidos/dominio/pedido.js");
  servicioCentral = await import("../src/features/central/servicios/servicioCentral.js");
  pedidosRoute = await import("../app/api/pedidos/[[...ruta]]/route.ts");
  operacionRoute = await import("../app/api/central/operacion/[...ruta]/route.ts");
});

const fetchOriginal = globalThis.fetch;
const infoOriginal = console.info;
const errorOriginal = console.error;
let llamadas;
let auditoria;

beforeEach(() => {
  process.env.VITE_API_URL = "https://backend.example";
  process.env.INTERNAL_API_KEY = "api-interna-prueba";
  process.env.SESSION_SECRET = SECRETO_SESION;
  process.env.CENTRAL_SUPERADMINS = `jefa@domis.co:${SECRETO_RFC}`;
  galletas.clear();
  llamadas = [];
  auditoria = [];
  console.info = (linea) => auditoria.push(String(linea));
  console.error = () => {};
  seguridad.reiniciarLimites();
});

afterEach(() => {
  globalThis.fetch = fetchOriginal;
  console.info = infoOriginal;
  console.error = errorOriginal;
  delete process.env.CENTRAL_SUPERADMINS;
});

/** Backend simulado: /admin/yo dice si es administrador; /Usuarios/Login acepta «clave-buena». */
function simularBackend({ administrador = true, idLogin = 7, otras = null } = {}) {
  globalThis.fetch = async (url, opciones = {}) => {
    const ruta = String(url);
    llamadas.push({ url: ruta, opciones });
    if (ruta.includes("/api/admin/yo/")) return Response.json({ esAdministrador: administrador });
    if (ruta.endsWith("/api/Usuarios/Login")) {
      const cuerpo = JSON.parse(opciones.body);
      return cuerpo.Contrasena === "clave-buena" ? Response.json({ idPersonas: idLogin, correo: cuerpo.Correo }) : new Response("", { status: 401 });
    }
    if (ruta.includes("/api/admin/vehiculos")) return Response.json({ total: 0, pagina: 1, tamanoPagina: 20, conteos: {}, vehiculos: [] });
    const otra = otras?.(ruta, opciones);
    if (otra) return otra;
    return new Response("", { status: 404 });
  };
}

async function iniciarSesion(correo = "jefa@domis.co", id = "7") {
  galletas.set("sesion", await auth.firmarSesion({ id, correo, nombre: "Jefa Central" }));
}

const codigoActual = () => totp.codigoTotp(totp.decodificarBase32(SECRETO_RFC), totp.pasoTotp(Date.now()));
const abrir = (cuerpo) =>
  accesoRoute.POST(new Request("https://domisrous.example/api/central/acceso", { method: "POST", body: JSON.stringify(cuerpo), headers: { "x-real-ip": "203.0.113.9" } }));

// ───────── TOTP ─────────

test("TOTP: coincide con los vectores del RFC 6238 (SHA-1, 6 dígitos)", () => {
  const secreto = totp.decodificarBase32(SECRETO_RFC);
  assert.equal(secreto.toString("ascii"), "12345678901234567890");
  assert.equal(totp.codigoTotp(secreto, totp.pasoTotp(59_000)), "287082");
  assert.equal(totp.codigoTotp(secreto, totp.pasoTotp(1_111_111_109_000)), "081804");
  assert.equal(totp.codigoTotp(secreto, totp.pasoTotp(2_000_000_000_000)), "279037");
});

test("TOTP: admite ±30 s, rechaza códigos viejos y no deja reutilizar uno ya usado", () => {
  const ahora = 1_111_111_109_000;
  const paso = totp.verificarTotp(SECRETO_RFC, "081804", ahora);
  assert.equal(paso, totp.pasoTotp(ahora));
  assert.equal(totp.verificarTotp(SECRETO_RFC, "081804", ahora + 30_000), paso);
  assert.equal(totp.verificarTotp(SECRETO_RFC, "081804", ahora + 90_000), null);
  assert.equal(totp.verificarTotp(SECRETO_RFC, "081804", ahora, paso), null, "un código usado no vale otra vez");
  assert.equal(totp.verificarTotp(SECRETO_RFC, "12345", ahora), null);
  assert.equal(totp.verificarTotp("no-es-base32!", "081804", ahora), null);
});

test("TOTP: los secretos nuevos son Base32 de 160 bits y el enlace otpauth lleva el emisor", () => {
  const secreto = totp.generarSecretoTotp();
  assert.match(secreto, /^[A-Z2-7]{32}$/);
  assert.equal(totp.decodificarBase32(secreto).length, 20);
  assert.notEqual(totp.generarSecretoTotp(), secreto);
  assert.match(totp.enlaceOtpauth(secreto, "jefa@domis.co"), /^otpauth:\/\/totp\/DomisRous%20Central%3Ajefa%40domis\.co\?secret=[A-Z2-7]{32}&issuer=DomisRous\+Central/);
});

// ───────── Super administradores y cookie ─────────

test("CENTRAL_SUPERADMINS: correo:SECRETO, sin distinguir mayúsculas, ignorando entradas inválidas", () => {
  const lista = seguridad.leerSuperAdmins(` Jefa@Domis.co:${SECRETO_RFC.toLowerCase()} , mal-formado, otro@x.co:CORTO\nsegundo@x.co:${SECRETO_RFC}`);
  assert.deepEqual([...lista.keys()], ["jefa@domis.co", "segundo@x.co"]);
  assert.equal(lista.get("jefa@domis.co").secretoTotp, SECRETO_RFC);
  assert.equal(seguridad.leerSuperAdmins("").size, 0);
});

test("la cookie de la central está atada a la sesión y a la cuenta, y caduca a las 8 h", async () => {
  const inicio = Math.floor(Date.now() / 1000);
  const { token, sesion } = await seguridad.firmarCentral("7", "token-sesion-a", inicio);
  assert.equal(sesion.expira - inicio, seguridad.INACTIVIDAD_CENTRAL_SEGUNDOS);
  assert.ok(await seguridad.verificarCentral(token, "7", "token-sesion-a"));
  assert.equal(await seguridad.verificarCentral(token, "8", "token-sesion-a"), null, "otra cuenta");
  assert.equal(await seguridad.verificarCentral(token, "7", "token-sesion-b"), null, "otra sesión (p. ej. tras cerrar sesión)");
  // Una cookie de sesión normal no sirve como cookie de la central.
  const sesionNormal = await auth.firmarSesion({ id: "7", correo: "jefa@domis.co" });
  assert.equal(await seguridad.verificarCentral(sesionNormal, "7", "token-sesion-a"), null);
  // Renovar no extiende más allá del máximo.
  const viejo = inicio - seguridad.DURACION_MAXIMA_CENTRAL_SEGUNDOS + 60;
  const renovada = await seguridad.firmarCentral("7", "token-sesion-a", viejo);
  assert.ok(renovada.sesion.expira <= viejo + seguridad.DURACION_MAXIMA_CENTRAL_SEGUNDOS);
  const opciones = seguridad.opcionesCookieCentral(renovada.sesion.expira);
  assert.equal(opciones.httpOnly, true);
  assert.equal(opciones.sameSite, "strict");
});

// ───────── Ruta de acceso ─────────

test("acceso: sin sesión, sin estar en la lista o sin ser administrador en la base responde 404", async () => {
  simularBackend();
  assert.equal((await accesoRoute.GET()).status, 404);
  await iniciarSesion("otra@domis.co");
  assert.equal((await accesoRoute.GET()).status, 404, "no está en CENTRAL_SUPERADMINS");
  simularBackend({ administrador: false });
  await iniciarSesion();
  assert.equal((await accesoRoute.GET()).status, 404, "le quitaron el rol en la base");
  assert.equal((await abrir({ contrasena: "clave-buena", codigo: codigoActual() })).status, 404);
  delete process.env.CENTRAL_SUPERADMINS;
  simularBackend();
  assert.equal((await accesoRoute.GET()).status, 404, "sin la variable nadie entra");
});

test("acceso: exige contraseña y código; no dice cuál falló y abre con ambos correctos", async () => {
  simularBackend();
  await iniciarSesion();
  assert.deepEqual(await (await accesoRoute.GET()).json(), { abierta: false });

  const malaClave = await abrir({ contrasena: "otra", codigo: codigoActual() });
  assert.equal(malaClave.status, 401);
  const malCodigo = await abrir({ contrasena: "clave-buena", codigo: "000000" === codigoActual() ? "111111" : "000000" });
  assert.equal(malCodigo.status, 401);
  assert.equal((await malaClave.json()).error, (await malCodigo.json()).error);

  const login = llamadas.find((l) => l.url.endsWith("/api/Usuarios/Login"));
  assert.equal(JSON.parse(login.opciones.body).Correo, "jefa@domis.co", "la contraseña se comprueba contra la cuenta de la sesión");
  assert.equal(login.opciones.headers["X-Cliente-Ip"], "203.0.113.9");

  const abierta = await abrir({ contrasena: "clave-buena", codigo: codigoActual() });
  assert.equal(abierta.status, 200);
  const datos = await abierta.json();
  assert.equal(datos.abierta, true);
  assert.ok(datos.maximo - datos.expira > 7 * 3600 * 1000);
  assert.ok(galletas.has("central"));
  assert.equal((await (await accesoRoute.GET()).json()).abierta, true);
  assert.ok(auditoria.some((l) => l.includes("central_abierta")));
  assert.ok(!auditoria.some((l) => l.includes("clave-buena")), "la auditoría nunca guarda contraseñas");

  // El mismo código no sirve dos veces.
  galletas.delete("central");
  assert.equal((await abrir({ contrasena: "clave-buena", codigo: codigoActual() })).status, 401);
});

test("acceso: 5 intentos fallidos bloquean 15 minutos aunque luego acierte", async () => {
  simularBackend();
  await iniciarSesion();
  for (let i = 0; i < 5; i++) assert.equal((await abrir({ contrasena: "mal", codigo: "123456" })).status, 401);
  const bloqueado = await abrir({ contrasena: "clave-buena", codigo: codigoActual() });
  assert.equal(bloqueado.status, 429);
  assert.ok(Number(bloqueado.headers.get("Retry-After")) > 800);
});

test("acceso: DELETE bloquea la central y las rutas de datos piden verificarse de nuevo", async () => {
  simularBackend();
  await iniciarSesion();
  const consulta = () => vehiculosCentral.GET(new Request("https://domisrous.example/api/central/vehiculos?estado=aprobado"));

  const bloqueada = await consulta();
  assert.equal(bloqueada.status, 401);
  assert.equal((await bloqueada.json()).bloqueada, true);

  await abrir({ contrasena: "clave-buena", codigo: codigoActual() });
  assert.equal((await consulta()).status, 200);
  const ultima = llamadas.at(-1).url;
  assert.match(ultima, /\/api\/admin\/vehiculos\?idAdmin=7&pagina=1&estado=aprobado$/);

  await accesoRoute.DELETE(new Request("https://domisrous.example/api/central/acceso", { method: "DELETE" }));
  assert.equal(galletas.has("central"), false);
  assert.equal((await consulta()).status, 401);

  // Otra cuenta con sesión válida pero fuera de la lista: 404, aunque tenga la cookie de otra.
  await iniciarSesion("otra@domis.co", "9");
  assert.equal((await consulta()).status, 404);
});

// ───────── Contacto ─────────

test("contacto: enlaces de WhatsApp, llamada, SMS y correo con el número del registro", () => {
  assert.equal(contacto.celularInternacional("+57 300 123 4567"), "573001234567");
  assert.equal(contacto.celularInternacional("3001234567"), "573001234567");
  assert.equal(contacto.celularInternacional("6055551234"), null);
  assert.equal(contacto.enlaceWhatsApp("300-123-4567", "Hola, ¿vas?"), "https://wa.me/573001234567?text=Hola%2C%20%C2%BFvas%3F");
  assert.equal(contacto.enlaceLlamada("3001234567"), "tel:+573001234567");
  assert.equal(contacto.enlaceLlamada("605 555 1234"), "tel:+576055551234", "fijos se pueden llamar");
  assert.equal(contacto.enlaceSms("3001234567", "Ya llegó"), "sms:+573001234567?body=Ya%20lleg%C3%B3");
  assert.equal(contacto.enlaceCorreo("ana@x.co", "Pedido DR-1001", "Hola"), "mailto:ana@x.co?subject=Pedido%20DR-1001&body=Hola");
  assert.equal(contacto.enlaceWhatsApp("", "x"), null);

  const sinNumero = contacto.enlacesDeContacto({ nombre: "Luis" });
  assert.deepEqual(sinNumero.map((e) => e.href), [null, null, null, null]);
  assert.match(sinNumero[0].motivo, /No tiene número/);
  const completo = contacto.enlacesDeContacto({ telefono: "3001234567", correo: "l@x.co" }, { mensaje: "Hola" });
  assert.deepEqual(completo.map((e) => e.id), ["whatsapp", "llamada", "sms", "correo"]);
  assert.ok(completo.every((e) => e.href));
});

test("contacto: las plantillas incluyen el código y los datos del pedido", () => {
  const texto = contacto.mensajePlantilla("repartidor_asignacion", { repartidor: "Andrés Mendoza", codigo: "DR-1042", recogida: "Calle 1", entrega: "Carrera 2", total: "$ 5.000" });
  assert.match(texto, /^Hola, Andrés\./);
  assert.match(texto, /DR-1042.*Calle 1.*Carrera 2.*\$ 5\.000/);
  assert.equal(contacto.plantillaPorEstado("en-camino"), "cliente_en_camino");
});

// ───────── Operación ─────────

const catalogo = { CENTRO: [10.4631, -73.2532], NORTE: [10.49, -73.25], SUR: [10.44, -73.26], ESTE: [10.465, -73.22] };
const borrador = (de = "CENTRO", a = "NORTE") => ({
  tipo: "paquete",
  descripcion: "Caja de prueba",
  tamano: "pequeno",
  valorCompra: "",
  recogida: { barrio: de, direccion: "Calle 10 # 5-20", referencia: "", contacto: "Ana", telefono: "3001112233" },
  entrega: { barrio: a, direccion: "Carrera 9 # 30-11", referencia: "", contacto: "Luis", telefono: "3004445566" },
  pago: "efectivo",
  notas: "",
});
const nuevoPedido = (id, ahora, de, a) =>
  pedidoDominio.crearPedido(borrador(de, a), { id, numero: 1, cliente: { id: "c1", nombre: "Ana" }, distanciaMetros: 3000, ahora });

test("operación: alertas por pedido sin asignar, sin recoger y retrasado", () => {
  const t0 = 1_700_000_000_000;
  const p = nuevoPedido("p1", t0);
  assert.deepEqual(operacion.alertasDePedido(p, t0 + 2 * 60_000), []);
  assert.equal(operacion.alertasDePedido(p, t0 + 6 * 60_000)[0].tipo, "sin_repartidor");
  assert.equal(operacion.nivelDeAlertas(operacion.alertasDePedido(p, t0 + 11 * 60_000)), "critico");
  const asignado = pedidoDominio.aplicarAccion(p, "aceptar", { actor: { id: "r1", nombre: "Rosa" }, ahora: t0 + 60_000, porCentral: true });
  assert.ok(operacion.alertasDePedido(asignado, t0 + 22 * 60_000).some((a) => a.tipo === "sin_recoger"));
  assert.ok(operacion.alertasDePedido(asignado, t0 + 46 * 60_000).some((a) => a.tipo === "retraso"));
});

test("operación: sugiere primero a quien está disponible, con cupo y cerca de la recogida", () => {
  const p = nuevoPedido("p1", 0, "CENTRO", "NORTE");
  const repartidores = [
    { id: "lejos", estado: "disponible", zona: "NORTE", capacidad: 1 },
    { id: "cerca", estado: "disponible", zona: "CENTRO", capacidad: 1 },
    { id: "descanso", estado: "descanso", zona: "CENTRO", capacidad: 1 },
    { id: "lleno", estado: "ocupado", zona: "CENTRO", capacidad: 1 },
    { id: "inactivo", estado: "disponible", zona: "CENTRO", capacidad: 1, activo: false },
  ];
  const otro = { ...nuevoPedido("p2", 0), domiciliario: { id: "lleno" }, estado: "asignado" };
  const orden = operacion.sugerirRepartidores(p, repartidores, { pedidos: [otro], catalogo });
  assert.deepEqual(orden.map((s) => s.repartidor.id), ["cerca", "lejos", "descanso", "lleno"]);
  assert.ok(orden[0].motivos.includes("Misma zona"));
  assert.equal(orden.find((s) => s.repartidor.id === "lleno").apto, false);
});

test("operación: los cupones validan vigencia, usos y mínimo, y nunca descuentan más que el servicio", () => {
  const ahora = new Date(2026, 11, 14, 12).getTime();
  const base = { activo: true, tipo: "porcentaje", valor: 50, usos: 0 };
  assert.deepEqual(operacion.aplicarCupon(base, { envio: 5000, ahora }), { valido: true, descuento: 2500, error: null });
  assert.equal(operacion.aplicarCupon({ ...base, tipo: "valor", valor: 9000 }, { envio: 5000, ahora }).descuento, 5000);
  assert.equal(operacion.aplicarCupon({ ...base, tipo: "envio_gratis" }, { envio: 4300, ahora }).descuento, 4300);
  assert.match(operacion.aplicarCupon({ ...base, activo: false }, { envio: 5000, ahora }).error, /desactivado/);
  assert.match(operacion.aplicarCupon({ ...base, hasta: "2026-12-13" }, { envio: 5000, ahora }).error, /venció/);
  assert.match(operacion.aplicarCupon({ ...base, desde: "2026-12-15" }, { envio: 5000, ahora }).error, /vigente/);
  assert.match(operacion.aplicarCupon({ ...base, usosMaximos: 2, usos: 2 }, { envio: 5000, ahora }).error, /todas las veces/);
  assert.match(operacion.aplicarCupon({ ...base, minimo: 6000 }, { envio: 5000, ahora }).error, /desde/);
  assert.equal(operacion.aplicarCupon(null, { envio: 5000, ahora }).valido, false);
  assert.deepEqual(Object.keys(operacion.validarCupon({ codigo: "AB", tipo: "porcentaje", valor: 150 })).sort(), ["codigo", "valor"]);
  assert.equal(operacion.normalizarCodigo(" envío-gratis 2 "), "ENVOGRATIS2");
});

test("operación: estadísticas por día, repartidor, comercio y canal; CSV seguro para Excel", () => {
  const ahora = new Date(2026, 11, 14, 18).getTime();
  const entregado = (id, horasAtras, repartidor) => {
    let p = nuevoPedido(id, ahora - horasAtras * 3600_000);
    p = pedidoDominio.aplicarAccion(p, "aceptar", { actor: { id: repartidor, nombre: repartidor }, ahora: p.creadoEn + 60_000, porCentral: true });
    p = pedidoDominio.aplicarAccion(p, "recoger", { actor: { id: repartidor }, ahora: p.creadoEn + 600_000, porCentral: true });
    return pedidoDominio.aplicarAccion(p, "entregar", { actor: { id: repartidor }, ahora: p.creadoEn + 1_800_000, porCentral: true });
  };
  const pedidos = [entregado("a", 1, "r1"), entregado("b", 2, "r1"), entregado("c", 30, "r2"), { ...nuevoPedido("d", ahora - 3600_000), origen: "central", canal: "whatsapp" }];
  const ops = { a: { descuento: 1000, comercioId: "co-1" }, b: {}, c: {} };
  const e = operacion.estadisticas(pedidos, ops, [{ id: "co-1", nombre: "Droguería" }], { ahora, dias: 7 });
  assert.equal(e.porDia.length, 7);
  assert.equal(e.porDia[6].etiqueta, "hoy");
  assert.equal(e.porDia[6].pedidos, 3);
  assert.equal(e.porDia[6].entregados, 2);
  assert.equal(e.totales.entregados, 3);
  assert.equal(e.totales.minutosPromedio, 30);
  assert.equal(e.porRepartidor[0].id, "r1");
  assert.equal(e.porRepartidor[0].entregas, 2);
  assert.equal(e.porComercio[0].nombre, "Droguería");
  assert.deepEqual(e.porCanal.find((c) => c.etiqueta === "WhatsApp"), { etiqueta: "WhatsApp", total: 1 });
  assert.equal(e.totales.ingresos, pedidos.slice(0, 3).reduce((s, p) => s + p.tarifa.total, 0) - 1000);

  const csv = operacion.aCsv([{ a: "=HYPERLINK(1)", b: 'con "comillas"; y punto y coma' }], [{ clave: "a", titulo: "A" }, { clave: "b", titulo: "B" }]);
  assert.ok(csv.startsWith("﻿A;B\r\n"));
  assert.match(csv, /'=HYPERLINK\(1\)/);
  assert.match(csv, /"con ""comillas""; y punto y coma"/);
});

// ───────── Rutas ─────────

test("rutas: el orden óptimo recoge antes de entregar y no es más largo que ir pedido por pedido", () => {
  const p1 = nuevoPedido("p1", 0, "CENTRO", "NORTE");
  const p2 = nuevoPedido("p2", 0, "SUR", "CENTRO");
  const p3 = { ...nuevoPedido("p3", 0, "ESTE", "SUR"), estado: "en-camino" };
  const paradas = rutas.paradasDePedidos([p1, p2, p3], catalogo);
  assert.equal(paradas.length, 5, "del pedido en camino solo queda la entrega");
  const plan = rutas.optimizarRuta(catalogo.SUR, paradas);
  assert.equal(plan.orden.length, 5);
  assert.ok(rutas.respetaOrden(plan.orden));
  assert.ok(plan.metros <= plan.metrosSinOptimizar);
  assert.equal(plan.ahorroMetros, plan.metrosSinOptimizar - plan.metros);
  assert.equal(rutas.respetaOrden([paradas[1], paradas[0]]), false);
  assert.deepEqual(rutas.optimizarRuta(null, []).orden, []);
});

// ───────── Rutas de pedidos y de la operación de la central ─────────

/** Contexto de una ruta comodín de Next.js. */
const segmentos = (...ruta) => ({ params: Promise.resolve({ ruta: ruta.length ? ruta : undefined }) });

/** Respuesta del backend para cualquier ruta de pedidos o de la central: devuelve lo que recibió. */
function ecoBackend(ruta, opciones) {
  if (!/\/api\/(pedidos|central)\b/.test(ruta)) return null;
  const cuerpo = typeof opciones.body === "string" ? JSON.parse(opciones.body) : null;
  return Response.json({ ruta, metodo: opciones.method ?? "GET", cuerpo });
}

test("pedidos (ruta): exige sesión, pone el id de la sesión y solo deja pasar rutas conocidas", async () => {
  simularBackend({ otras: ecoBackend });
  const ruta = pedidosRoute;
  const pedir = (metodo, cuerpo, ...partes) =>
    ruta[metodo](
      new Request("https://domisrous.example/api/pedidos", { method: metodo, body: cuerpo ? JSON.stringify(cuerpo) : undefined }),
      segmentos(...partes),
    );

  assert.equal((await pedir("GET", null, "mios")).status, 401);
  await iniciarSesion("cliente@domis.co", "12");

  const mios = await (await pedir("GET", null, "mios")).json();
  assert.match(mios.ruta, /\/api\/pedidos\/mios\?idUsuario=12$/);

  // El idUsuario del navegador se descarta: manda el de la sesión.
  const creado = await (await pedir("POST", { borrador: { tipo: "paquete" }, idUsuario: 999 })).json();
  assert.equal(creado.cuerpo.idUsuario, 12);
  assert.deepEqual(creado.cuerpo.borrador, { tipo: "paquete" });

  const aceptado = await (await pedir("POST", null, "41", "aceptar")).json();
  assert.match(aceptado.ruta, /\/api\/pedidos\/41\/aceptar$/);
  assert.deepEqual(aceptado.cuerpo, { idUsuario: 12 });

  const desconocidas = [
    ["GET", "41", "historial"],
    ["POST", "41", "borrar"],
    ["PUT", "41"],
    ["GET", "..", "admin"],
    ["GET", "41%2F..%2Fadmin"],
  ];
  const antes = llamadas.length;
  for (const [metodo, ...partes] of desconocidas) {
    const manejador = ruta[metodo];
    assert.equal((await pedir(metodo, metodo === "GET" ? null : {}, ...partes)).status, 404, `${metodo} ${partes.join("/")}`);
    assert.ok(manejador);
  }
  assert.equal(llamadas.length, antes, "lo no permitido no llega al backend");
  assert.equal(ruta.DELETE, undefined);
});

test("central (ruta): pide la central abierta, pone el idAdmin y valida los documentos", async () => {
  simularBackend({ otras: ecoBackend });
  const ruta = operacionRoute;
  const pedir = (metodo, cuerpo, ...partes) =>
    ruta[metodo](
      new Request("https://domisrous.example/api/central/operacion", {
        method: metodo,
        body: cuerpo instanceof FormData ? cuerpo : cuerpo ? JSON.stringify(cuerpo) : undefined,
      }),
      segmentos(...partes),
    );

  // Sin sesión de super administrador: 404 (no se revela que existe). Con sesión pero bloqueada: 401.
  assert.equal((await pedir("GET", null, "estado")).status, 404);
  await iniciarSesion();
  const bloqueada = await pedir("GET", null, "estado");
  assert.equal(bloqueada.status, 401);
  assert.equal((await bloqueada.json()).bloqueada, true);

  await abrir({ contrasena: "clave-buena", codigo: codigoActual() });
  const estado = await (await pedir("GET", null, "estado")).json();
  assert.match(estado.ruta, /\/api\/central\/estado\?idAdmin=7$/);

  const asignado = await (await pedir("POST", { idRepartidor: 5, idAdmin: 1 }, "pedidos", "41", "asignar")).json();
  assert.deepEqual(asignado.cuerpo, { idRepartidor: 5, idAdmin: 7 });
  const borrado = await (await pedir("DELETE", null, "cupones", "3")).json();
  assert.match(borrado.ruta, /\/api\/central\/cupones\/3\?idAdmin=7$/);
  assert.equal((await pedir("DELETE", null, "pedidos", "41")).status, 404);
  assert.equal((await pedir("GET", null, "repartidores")).status, 404);
  assert.equal((await pedir("DELETE", null, "repartidores", "5", "documentos", "otro")).status, 404);

  // Documentos: campo de la lista, PDF para doc_*, imagen para fotos, máximo 4 MB.
  const formulario = (campo, archivo) => {
    const datos = new FormData();
    datos.append("campo", campo);
    if (archivo) datos.append("archivo", archivo, archivo.name);
    return datos;
  };
  const pdf = new File([new Uint8Array([37, 80, 68, 70])], "soat.pdf", { type: "application/pdf" });
  const foto = new File([new Uint8Array([255, 216, 255])], "cara.jpg", { type: "image/jpeg" });
  const subir = (datos) => pedir("POST", datos, "repartidores", "5", "documentos");
  assert.equal((await subir(formulario("doc_soat", foto))).status, 400);
  assert.equal((await subir(formulario("foto_perfil", pdf))).status, 400);
  assert.equal((await subir(formulario("contrato", pdf))).status, 400);
  assert.equal((await subir(formulario("doc_soat"))).status, 400);
  const grande = new File([new Uint8Array(4_000_001)], "grande.pdf", { type: "application/pdf" });
  assert.equal((await subir(formulario("doc_soat", grande))).status, 400);

  globalThis.fetch = ((anterior) => async (url, opciones = {}) => {
    if (String(url).endsWith("/api/central/repartidores/5/documentos")) {
      const recibido = opciones.body;
      llamadas.push({ url: String(url), opciones });
      return Response.json(
        { campo: recibido.get("campo"), idAdmin: recibido.get("idAdmin"), nombre: recibido.get("archivo").name },
        { status: 201 },
      );
    }
    return anterior(url, opciones);
  })(globalThis.fetch);
  const datos = formulario("doc_soat", pdf);
  datos.append("idAdmin", "1");
  const subido = await subir(datos);
  assert.equal(subido.status, 201);
  assert.deepEqual(await subido.json(), { campo: "doc_soat", idAdmin: "7", nombre: "soat.pdf" });
});

// ───────── Servicio de la central (API) ─────────

function apiCentral(rutas) {
  const enviados = [];
  const pedir = async (url, opciones = {}) => {
    const metodo = opciones.method ?? "GET";
    const cuerpo = typeof opciones.body === "string" ? JSON.parse(opciones.body) : opciones.body;
    enviados.push({ metodo, url, cuerpo });
    const respuesta = rutas[`${metodo} ${url}`];
    if (!respuesta) return Response.json({ error: "No encontrado." }, { status: 404 });
    const { status = 200, json = null } = typeof respuesta === "function" ? respuesta(cuerpo) : respuesta;
    return status === 204 ? new Response(null, { status }) : Response.json(json, { status });
  };
  const avisos = { avisos: 0, avisar() { this.avisos++; }, suscribir: () => () => {} };
  return { pedir, enviados, avisos };
}

test("central (servicio): lee el estado con ids de texto y valida antes de enviar", async () => {
  const { pedir, enviados, avisos } = apiCentral({
    "GET /api/central/operacion/estado": {
      json: {
        repartidores: [{ id: 5, idUsuarioApp: null, primerNombre: "Rosa", primerApellido: "Daza", edad: null, vehiculo: { capacidad: 1 } }],
        clientes: [{ id: 3, nombre: "Marta" }],
        comercios: [],
        cupones: [{ id: 2, codigo: "BIENVENIDA", minimo: null, usosMaximos: 10 }],
        operaciones: { 41: { comercioId: 8, estadoPago: "pendiente" } },
        reclamos: [{ id: 9, pedidoId: 41 }],
        notificaciones: [],
        bitacora: [{ id: 1, accion: "Repartidor creado", autor: "Jefa" }],
      },
    },
    "POST /api/central/operacion/repartidores": (cuerpo) => ({ status: 201, json: { id: 6, ...cuerpo } }),
    "PUT /api/central/operacion/pedidos/41/operacion": (cuerpo) => ({ json: { comercioId: null, ...cuerpo } }),
    "DELETE /api/central/operacion/clientes/3": { status: 204 },
  });
  const s = servicioCentral.crearServicioCentral({ pedir, avisos });

  const estado = await s.leerTodo();
  assert.equal(estado.repartidores[0].id, "5");
  assert.equal(estado.repartidores[0].edad, "");
  assert.equal(estado.clientes[0].id, "3");
  assert.equal(estado.cupones[0].minimo, "");
  assert.equal(estado.operaciones["41"].comercioId, "8");
  assert.equal(estado.reclamos[0].pedidoId, "41");
  assert.equal(servicioCentral.nombreRepartidor(estado.repartidores[0]), "Rosa Daza");
  assert.equal(servicioCentral.nombreRepartidor({}), "Repartidor sin nombre");

  // Un repartidor sin datos es válido; los vacíos viajan como null y la capacidad por defecto es 1.
  const nuevo = await s.guardarRepartidor({ edad: "", vehiculo: { capacidad: "" } });
  assert.equal(nuevo.id, "6");
  assert.equal(enviados.at(-1).cuerpo.edad, null);
  assert.equal(enviados.at(-1).cuerpo.vehiculo.capacidad, 1);
  assert.equal(avisos.avisos, 1);
  await assert.rejects(s.guardarRepartidor({ telefono: "12345" }), /Celular/);
  await assert.rejects(s.guardarRepartidor({ correo: "no-es-correo" }), /Correo/);
  assert.deepEqual(servicioCentral.validarRepartidor({ edad: 12, cedula: "12a" }), {
    cedula: "Solo números, máximo 10 dígitos.",
    edad: "Entre 16 y 99 años.",
  });

  // Las fechas las pone el servidor: solo se envía qué cambió.
  await s.actualizarOperacion("41", { verificado: { productos: true, direccion: true, pago: true }, confirmadoEn: Date.now() }, "Confirmado");
  assert.deepEqual(enviados.at(-1).cuerpo, { accion: "Confirmado", verificado: { productos: true, direccion: true, pago: true }, confirmar: true });
  await s.actualizarOperacion("41", { liquidado: true, liquidadoEn: 123, estadoPago: "pagado" });
  assert.deepEqual(enviados.at(-1).cuerpo, { accion: "Pedido actualizado", estadoPago: "pagado", liquidar: true });

  await s.eliminar("clientes", "3");
  await assert.rejects(s.eliminar("repartidores", "5"), /no válida/);
  await assert.rejects(s.eliminar("clientes", "x"), /recarga/);
  await assert.rejects(s.crearReclamo({ descripcion: "" }), /Describe/);
});

test("central (servicio): los documentos se validan antes de subirlos", async () => {
  const foto = new File([new Uint8Array([1])], "a.png", { type: "image/png" });
  const pdf = new File([new Uint8Array([1])], "a.pdf", { type: "application/pdf" });
  assert.equal(servicioCentral.errorDocumento("foto_perfil", foto), "");
  assert.equal(servicioCentral.errorDocumento("doc_soat", pdf), "");
  assert.match(servicioCentral.errorDocumento("doc_soat", foto), /PDF/);
  assert.match(servicioCentral.errorDocumento("foto_placa", pdf), /JPG/);
  assert.match(servicioCentral.errorDocumento("otro", pdf), /no válido/);
  assert.match(servicioCentral.errorDocumento("foto_perfil", null), /Elige/);

  const { pedir, enviados, avisos } = apiCentral({
    "POST /api/central/operacion/repartidores/5/documentos": { status: 201, json: { campo: "doc_soat" } },
  });
  const s = servicioCentral.crearServicioCentral({ pedir, avisos });
  await s.subirDocumento("5", "doc_soat", pdf);
  const enviado = enviados.at(-1).cuerpo;
  assert.ok(enviado instanceof FormData);
  assert.equal(enviado.get("campo"), "doc_soat");
  await assert.rejects(s.subirDocumento("5", "doc_soat", foto), /PDF/);
  assert.equal(enviados.length, 1, "un archivo inválido no se envía");
});
