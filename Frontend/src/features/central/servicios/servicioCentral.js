// Capa de datos de la central de domicilios. HOY ES SIMULADA, como la de pedidos: guarda en el
// navegador (localStorage) repartidores registrados por la central, clientes, comercios, cupones,
// pagos, reclamos, notificaciones enviadas, la bitácora y los datos de operación de cada pedido.
// Cuando exista la API (fase 2), este archivo se cambia por uno que llame a /api/central/*, rutas
// que ya exigen la central abierta (ver src/lib/central). Las pantallas no cambian.
import { DOMICILIARIOS_SIMULADOS } from "../../pedidos/dominio/simulacion.js";
import { celularInternacional, correoValido } from "../dominio/contacto.js";
import { normalizarCodigo, validarCupon } from "../dominio/operacion.js";

export const CLAVE_CENTRAL = "domisrous:central:v1";
const MAX_BITACORA = 500;
const MAX_NOTIFICACIONES = 300;

const texto = (valor, maximo = 200) => (typeof valor === "string" ? valor.trim().slice(0, maximo) : "");

/** Datos de demostración con los que arranca la central la primera vez. */
function datosIniciales(ahora) {
  const zonas = ["NOVALITO", "LOS MAYALES", "VILLA CASTRO", "EL CERRITO"];
  return {
    version: 1,
    secuencia: 100,
    repartidores: DOMICILIARIOS_SIMULADOS.map((d, i) => ({
      id: d.id,
      origen: "demo",
      primerNombre: d.nombre.split(" ")[0],
      segundoNombre: "",
      primerApellido: d.nombre.split(" ").slice(1).join(" "),
      segundoApellido: "",
      cedula: "",
      edad: "",
      ocupacion: "Domiciliario",
      telefono: `30012345${String(10 + i)}`,
      correo: "",
      vehiculo: {
        tipo: d.vehiculo.startsWith("Bicicleta") ? "Bicicleta electrica" : "Moto",
        marca: d.vehiculo.split("·")[1]?.trim().split(" ")[0] ?? "",
        modelo: d.vehiculo.split("·")[1]?.trim().split(" ").slice(1).join(" ") ?? "",
        placa: d.vehiculo.startsWith("Bicicleta") ? "" : `ABC${12 + i}F`,
        capacidad: 2,
      },
      documentos: {},
      zona: zonas[i % zonas.length],
      estado: "disponible",
      activo: true,
      calificacion: d.calificacion,
      notas: "Repartidor de demostración (simulado): avanza solo al asignarle pedidos.",
      simulado: true,
      creadoEn: ahora,
    })),
    clientes: [
      { id: "cl-1", nombre: "Camila Quintero", telefono: "3001112233", correo: "camila@example.com", barrio: "NOVALITO", direccion: "Calle 16 # 12-40", notas: "", bloqueado: false, creadoEn: ahora },
      { id: "cl-2", nombre: "Ricardo Oñate", telefono: "3014445566", correo: "", barrio: "LOS MAYALES", direccion: "Carrera 19 # 7-22", notas: "Prefiere WhatsApp", bloqueado: false, creadoEn: ahora },
    ],
    comercios: [
      { id: "co-1", nombre: "Droguería La Economía", categoria: "Droguería", telefono: "3157778899", correo: "", contacto: "Yolanda", barrio: "NOVALITO", direccion: "Calle 16A # 9-15", activo: true, creadoEn: ahora },
      { id: "co-2", nombre: "Arepas Donde Mile", categoria: "Restaurante", telefono: "3208889900", correo: "", contacto: "Mile", barrio: "VILLA CASTRO", direccion: "Carrera 9 # 20-33", activo: true, creadoEn: ahora },
    ],
    cupones: [
      { id: "cu-1", codigo: "BIENVENIDA", descripcion: "Primer pedido: 50 % del envío", tipo: "porcentaje", valor: 50, minimo: "", usosMaximos: 100, usos: 0, desde: "", hasta: "", activo: true, creadoEn: ahora },
      { id: "cu-2", codigo: "ENVIOGRATIS", descripcion: "Envío gratis en servicios desde $6.000", tipo: "envio_gratis", valor: 0, minimo: 6000, usosMaximos: 20, usos: 0, desde: "", hasta: "", activo: false, creadoEn: ahora },
    ],
    operaciones: {},
    reclamos: [],
    notificaciones: [],
    bitacora: [{ id: "b-0", accion: "Central iniciada", detalle: "Se cargaron los datos de demostración.", fecha: ahora }],
  };
}

function leerEstado(almacenamiento, ahora) {
  try {
    const crudo = almacenamiento?.getItem(CLAVE_CENTRAL);
    const datos = crudo ? JSON.parse(crudo) : null;
    if (datos?.version === 1) return { ...datosIniciales(ahora), ...datos };
  } catch {
    // Datos dañados: se empieza de cero.
  }
  return datosIniciales(ahora);
}

/** Errores del formulario de repartidor. En la central TODO es opcional; solo se valida el formato. */
export function validarRepartidor(datos) {
  const errores = {};
  const telefono = texto(datos?.telefono, 30);
  if (telefono && !celularInternacional(telefono)) errores.telefono = "Celular de 10 dígitos que empiece por 3.";
  const correo = texto(datos?.correo, 120);
  if (correo && !correoValido(correo)) errores.correo = "Correo no válido.";
  const cedula = texto(datos?.cedula, 20);
  if (cedula && !/^\d{1,10}$/.test(cedula)) errores.cedula = "Solo números, máximo 10 dígitos.";
  const edad = datos?.edad;
  if (edad !== "" && edad !== undefined && edad !== null && !(Number.isInteger(Number(edad)) && Number(edad) >= 16 && Number(edad) <= 99)) {
    errores.edad = "Entre 16 y 99 años.";
  }
  const capacidad = datos?.vehiculo?.capacidad;
  if (capacidad !== "" && capacidad !== undefined && !(Number.isInteger(Number(capacidad)) && Number(capacidad) >= 1 && Number(capacidad) <= 5)) {
    errores["vehiculo.capacidad"] = "Entre 1 y 5 pedidos.";
  }
  return errores;
}

/** Nombre visible de un repartidor (o «Repartidor sin nombre»). */
export function nombreRepartidor(r) {
  const nombre = [r?.primerNombre, r?.primerApellido].map((p) => texto(p)).filter(Boolean).join(" ");
  return nombre || r?.nombre || "Repartidor sin nombre";
}

/**
 * Crea el servicio de la central.
 * @param {{almacenamiento?: Storage, reloj?: () => number, ventana?: EventTarget}} [opciones]
 */
export function crearServicioCentral({ almacenamiento = null, reloj = Date.now, ventana = null } = {}) {
  let memoria = null;
  const oyentes = new Set();
  const leer = () => {
    if (almacenamiento) return leerEstado(almacenamiento, reloj());
    memoria ??= datosIniciales(reloj());
    return structuredClone(memoria);
  };
  const avisar = () => oyentes.forEach((oyente) => oyente());

  function guardar(estado) {
    const final = {
      ...estado,
      bitacora: estado.bitacora.slice(-MAX_BITACORA),
      notificaciones: estado.notificaciones.slice(-MAX_NOTIFICACIONES),
    };
    if (almacenamiento) {
      try {
        almacenamiento.setItem(CLAVE_CENTRAL, JSON.stringify(final));
      } catch {
        memoria = final;
      }
    } else {
      memoria = final;
    }
    avisar();
  }

  function nuevoId(estado, prefijo) {
    estado.secuencia += 1;
    return `${prefijo}-${estado.secuencia}`;
  }

  /** Aplica un cambio, anota en la bitácora y guarda. */
  function cambiar(accion, detalle, cambio) {
    const estado = leer();
    const resultado = cambio(estado);
    estado.bitacora.push({ id: nuevoId(estado, "b"), accion, detalle, fecha: reloj() });
    guardar(estado);
    return resultado;
  }

  function guardarEnLista(lista, prefijo, nombre, preparar) {
    return async (datos) => {
      const limpio = preparar(datos);
      return cambiar(datos.id ? `${nombre} editado` : `${nombre} creado`, limpio.nombre ?? limpio.codigo ?? nombreRepartidor(limpio), (estado) => {
        const indice = datos.id ? estado[lista].findIndex((x) => x.id === datos.id) : -1;
        if (datos.id && indice < 0) throw new Error("Ya no existe: recarga la lista.");
        const registro = indice >= 0 ? { ...estado[lista][indice], ...limpio } : { ...limpio, id: nuevoId(estado, prefijo), creadoEn: reloj() };
        if (indice >= 0) estado[lista][indice] = registro;
        else estado[lista].push(registro);
        return registro;
      });
    };
  }

  ventana?.addEventListener?.("storage", (evento) => {
    if (evento.key === CLAVE_CENTRAL) avisar();
  });

  return {
    suscribir(oyente) {
      oyentes.add(oyente);
      return () => oyentes.delete(oyente);
    },

    /** Todo el estado de la central (se lee completo: son pocos datos). */
    async leerTodo() {
      return leer();
    },

    /** Anota en la bitácora una acción hecha sobre otro servicio (p. ej. asignar un pedido). */
    async registrar(accion, detalle = "") {
      cambiar(texto(accion, 80), texto(detalle, 300), () => null);
    },

    // ───────── Repartidores ─────────

    guardarRepartidor: guardarEnLista("repartidores", "r", "Repartidor", (datos) => {
      const errores = validarRepartidor(datos);
      if (Object.keys(errores).length) throw new Error(Object.values(errores)[0]);
      const v = datos.vehiculo ?? {};
      const telefono = texto(datos.telefono, 30);
      return {
        origen: datos.origen ?? "central",
        primerNombre: texto(datos.primerNombre, 50),
        segundoNombre: texto(datos.segundoNombre, 50),
        primerApellido: texto(datos.primerApellido, 50),
        segundoApellido: texto(datos.segundoApellido, 50),
        cedula: texto(datos.cedula, 10),
        edad: datos.edad === "" || datos.edad === undefined ? "" : Number(datos.edad),
        ocupacion: texto(datos.ocupacion, 50),
        telefono: telefono ? celularInternacional(telefono).slice(2) : "",
        correo: texto(datos.correo, 120),
        vehiculo: {
          tipo: texto(v.tipo, 30),
          marca: texto(v.marca, 50),
          modelo: texto(v.modelo, 50),
          placa: texto(v.placa, 10).toUpperCase(),
          capacidad: v.capacidad === "" || v.capacidad === undefined ? 1 : Number(v.capacidad),
          numeroPuertas: texto(String(v.numeroPuertas ?? ""), 2),
          modalidad: texto(v.modalidad, 40),
          numeroSerie: texto(v.numeroSerie, 60),
        },
        // Hoy solo se guarda el nombre del archivo: la carga real llega con la API (fase 2).
        documentos: Object.fromEntries(Object.entries(datos.documentos ?? {}).filter(([, nombre]) => typeof nombre === "string" && nombre)),
        zona: texto(datos.zona, 80),
        estado: datos.estado ?? "desconectado",
        activo: datos.activo !== false,
        verificado: Boolean(datos.verificado),
        notas: texto(datos.notas, 500),
        simulado: Boolean(datos.simulado),
        calificacion: datos.calificacion ?? null,
      };
    }),

    async cambiarEstadoRepartidor(id, estadoNuevo) {
      return cambiar("Disponibilidad de repartidor", `${id} → ${estadoNuevo}`, (estado) => {
        const r = estado.repartidores.find((x) => x.id === id);
        if (!r) throw new Error("Ese repartidor ya no existe.");
        r.estado = estadoNuevo;
        return r;
      });
    },

    async eliminarRepartidor(id) {
      return cambiar("Repartidor eliminado", id, (estado) => {
        estado.repartidores = estado.repartidores.filter((x) => x.id !== id);
      });
    },

    // ───────── Clientes y comercios ─────────

    guardarCliente: guardarEnLista("clientes", "cl", "Cliente", (datos) => {
      const telefono = texto(datos.telefono, 30);
      if (telefono && !celularInternacional(telefono)) throw new Error("Celular de 10 dígitos que empiece por 3.");
      if (texto(datos.correo) && !correoValido(datos.correo)) throw new Error("Correo no válido.");
      if (!texto(datos.nombre)) throw new Error("Escribe el nombre del cliente.");
      return {
        nombre: texto(datos.nombre, 80),
        telefono: telefono ? celularInternacional(telefono).slice(2) : "",
        correo: texto(datos.correo, 120),
        barrio: texto(datos.barrio, 80),
        direccion: texto(datos.direccion, 120),
        notas: texto(datos.notas, 300),
        bloqueado: Boolean(datos.bloqueado),
      };
    }),

    guardarComercio: guardarEnLista("comercios", "co", "Comercio", (datos) => {
      if (!texto(datos.nombre)) throw new Error("Escribe el nombre del comercio.");
      if (texto(datos.correo) && !correoValido(datos.correo)) throw new Error("Correo no válido.");
      return {
        nombre: texto(datos.nombre, 80),
        categoria: texto(datos.categoria, 40),
        telefono: texto(datos.telefono, 30).replace(/[^\d+\s-]/g, ""),
        correo: texto(datos.correo, 120),
        contacto: texto(datos.contacto, 60),
        barrio: texto(datos.barrio, 80),
        direccion: texto(datos.direccion, 120),
        activo: datos.activo !== false,
      };
    }),

    async eliminar(lista, id) {
      if (!["clientes", "comercios", "cupones"].includes(lista)) throw new Error("Lista no válida.");
      return cambiar(`Eliminado de ${lista}`, id, (estado) => {
        estado[lista] = estado[lista].filter((x) => x.id !== id);
      });
    },

    // ───────── Cupones ─────────

    guardarCupon: guardarEnLista("cupones", "cu", "Cupón", (datos) => {
      const errores = validarCupon(datos);
      if (Object.keys(errores).length) throw new Error(Object.values(errores)[0]);
      return {
        codigo: normalizarCodigo(datos.codigo),
        descripcion: texto(datos.descripcion, 120),
        tipo: datos.tipo,
        valor: datos.tipo === "envio_gratis" ? 0 : Number(datos.valor),
        minimo: datos.minimo === "" || datos.minimo === undefined ? "" : Math.max(0, Number(datos.minimo) || 0),
        usosMaximos: datos.usosMaximos === "" || datos.usosMaximos === undefined ? "" : Number(datos.usosMaximos),
        usos: Number(datos.usos) || 0,
        desde: texto(datos.desde, 10),
        hasta: texto(datos.hasta, 10),
        activo: datos.activo !== false,
      };
    }),

    // ───────── Operación de pedidos ─────────

    /** Datos de la central sobre un pedido (canal, comercio, verificación, pago, cupón…). */
    async actualizarOperacion(idPedido, cambios, accion = "Pedido actualizado") {
      return cambiar(accion, idPedido, (estado) => {
        const previa = estado.operaciones[idPedido] ?? {};
        if (cambios.cupon && cambios.cupon !== previa.cupon) {
          const cupon = estado.cupones.find((c) => c.codigo === cambios.cupon);
          if (cupon) cupon.usos = (cupon.usos ?? 0) + 1;
        }
        estado.operaciones[idPedido] = { ...previa, ...cambios, actualizadoEn: reloj() };
        return estado.operaciones[idPedido];
      });
    },

    // ───────── Reclamos ─────────

    async crearReclamo(datos) {
      if (texto(datos.descripcion).length < 5) throw new Error("Describe el reclamo.");
      return cambiar("Reclamo registrado", datos.pedidoId ?? "", (estado) => {
        const reclamo = {
          id: nuevoId(estado, "rc"),
          pedidoId: datos.pedidoId ?? null,
          codigoPedido: texto(datos.codigoPedido, 20),
          cliente: { nombre: texto(datos.cliente?.nombre, 80), telefono: texto(datos.cliente?.telefono, 30), correo: texto(datos.cliente?.correo, 120) },
          tipo: datos.tipo,
          prioridad: datos.prioridad ?? "media",
          descripcion: texto(datos.descripcion, 1000),
          estado: "abierto",
          notas: [],
          compensacion: "",
          creadoEn: reloj(),
          resueltoEn: null,
        };
        estado.reclamos.push(reclamo);
        return reclamo;
      });
    },

    async actualizarReclamo(id, { estado: nuevo, nota, compensacion, prioridad }) {
      return cambiar("Reclamo actualizado", id, (estado) => {
        const r = estado.reclamos.find((x) => x.id === id);
        if (!r) throw new Error("Ese reclamo ya no existe.");
        if (nuevo) {
          r.estado = nuevo;
          r.resueltoEn = nuevo === "resuelto" ? reloj() : null;
        }
        if (prioridad) r.prioridad = prioridad;
        if (compensacion !== undefined) r.compensacion = texto(compensacion, 200);
        if (texto(nota)) r.notas.push({ texto: texto(nota, 500), fecha: reloj() });
        return r;
      });
    },

    // ───────── Notificaciones ─────────

    async registrarNotificacion({ pedidoId = null, destinatario, canal, mensaje }) {
      return cambiar("Notificación enviada", `${canal} a ${texto(destinatario, 60)}`, (estado) => {
        const n = { id: nuevoId(estado, "n"), pedidoId, destinatario: texto(destinatario, 80), canal, mensaje: texto(mensaje, 1000), fecha: reloj() };
        estado.notificaciones.push(n);
        return n;
      });
    },

    /** Borra todo y vuelve a los datos de demostración. */
    async reiniciar() {
      guardar(datosIniciales(reloj()));
    },
  };
}
