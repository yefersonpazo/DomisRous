// Capa de datos de la central de domicilios: llama a /api/central/operacion/*, rutas que exigen la
// central abierta por un super administrador (ver src/lib/central) y que el backend vuelve a
// proteger comprobando el rol de administrador. Repartidores, clientes, comercios, cupones, pagos,
// reclamos, notificaciones, bitácora y documentos se guardan en la base de datos.
import { crearAvisosCambios, pedirJson } from "../../pedidos/servicios/api.js";
import { celularInternacional, correoValido } from "../dominio/contacto.js";

const BASE = "/api/central/operacion";
const texto = (valor, maximo = 200) => (typeof valor === "string" ? valor.trim().slice(0, maximo) : "");
const numeroOpcional = (valor) => (valor === "" || valor === null || valor === undefined ? null : Number(valor));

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

/** Los ids de la API son números; las vistas los manejan como texto. */
function normalizarEstado(datos) {
  const id = (x) => ({ ...x, id: String(x.id) });
  return {
    repartidores: (datos?.repartidores ?? []).map((r) => ({ ...id(r), idUsuarioApp: r.idUsuarioApp ?? null, edad: r.edad ?? "" })),
    clientes: (datos?.clientes ?? []).map(id),
    comercios: (datos?.comercios ?? []).map(id),
    cupones: (datos?.cupones ?? []).map((c) => ({ ...id(c), minimo: c.minimo ?? "", usosMaximos: c.usosMaximos ?? "" })),
    operaciones: Object.fromEntries(
      Object.entries(datos?.operaciones ?? {}).map(([idPedido, op]) => [
        idPedido,
        { ...op, comercioId: op.comercioId ? String(op.comercioId) : null },
      ]),
    ),
    reclamos: (datos?.reclamos ?? []).map((r) => ({ ...id(r), pedidoId: r.pedidoId ? String(r.pedidoId) : null })),
    notificaciones: (datos?.notificaciones ?? []).map((n) => ({ ...id(n), pedidoId: n.pedidoId ? String(n.pedidoId) : null })),
    bitacora: (datos?.bitacora ?? []).map(id),
  };
}

function idUrl(id) {
  const limpio = String(id ?? "");
  if (!/^\d{1,18}$/.test(limpio)) throw new Error("Ya no existe: recarga la lista.");
  return limpio;
}

/** Documentos de un repartidor: los doc_* van en PDF y las fotos en JPG, PNG o WEBP; máximo 4 MB. */
export const DOCUMENTOS_REPARTIDOR = [
  { campo: "foto_perfil", etiqueta: "Foto de perfil", tipos: null },
  { campo: "foto_frontal", etiqueta: "Foto frontal del vehículo", tipos: null },
  { campo: "foto_lateral", etiqueta: "Foto lateral del vehículo", tipos: null },
  { campo: "foto_placa", etiqueta: "Foto de la placa", tipos: ["Automovil", "Moto"] },
  { campo: "foto_licencia", etiqueta: "Licencia de conducción", tipos: ["Automovil", "Moto"] },
  { campo: "doc_soat", etiqueta: "SOAT (PDF)", tipos: ["Automovil", "Moto"] },
  { campo: "doc_tecnomecanica", etiqueta: "Revisión técnico-mecánica (PDF)", tipos: ["Automovil", "Moto"] },
];
export const TIPOS_FOTO = ["image/jpeg", "image/png", "image/webp"];
export const MAX_BYTES_DOCUMENTO = 4_000_000;

/** Error del archivo elegido para un documento, o "" si se puede subir. */
export function errorDocumento(campo, archivo) {
  if (!DOCUMENTOS_REPARTIDOR.some((d) => d.campo === campo)) return "Documento no válido.";
  if (!archivo || !archivo.size) return "Elige un archivo.";
  const esPdf = campo.startsWith("doc_");
  if (esPdf ? archivo.type !== "application/pdf" : !TIPOS_FOTO.includes(archivo.type)) {
    return esPdf ? "Este documento debe ser un PDF." : "La foto debe ser JPG, PNG o WEBP.";
  }
  if (archivo.size > MAX_BYTES_DOCUMENTO) return "El archivo puede pesar como máximo 4 MB.";
  return "";
}

const idONulo = (id) => (id && /^\d{1,18}$/.test(String(id)) ? Number(id) : null);

/** Cuerpo de un repartidor para la API (números donde la API los espera). */
function cuerpoRepartidor(datos) {
  const v = datos.vehiculo ?? {};
  return {
    idUsuarioApp: datos.idUsuarioApp ? Number(datos.idUsuarioApp) : null,
    primerNombre: texto(datos.primerNombre, 50),
    segundoNombre: texto(datos.segundoNombre, 50),
    primerApellido: texto(datos.primerApellido, 50),
    segundoApellido: texto(datos.segundoApellido, 50),
    cedula: texto(datos.cedula, 10),
    edad: numeroOpcional(datos.edad),
    ocupacion: texto(datos.ocupacion, 50),
    telefono: texto(datos.telefono, 30),
    correo: texto(datos.correo, 120),
    vehiculo: {
      tipo: texto(v.tipo, 30),
      marca: texto(v.marca, 50),
      modelo: texto(v.modelo, 50),
      placa: texto(v.placa, 10),
      capacidad: numeroOpcional(v.capacidad) ?? 1,
      numeroPuertas: texto(String(v.numeroPuertas ?? ""), 2),
      modalidad: texto(v.modalidad, 40),
      numeroSerie: texto(v.numeroSerie, 60),
    },
    zona: texto(datos.zona, 80),
    estado: datos.estado ?? "desconectado",
    activo: datos.activo !== false,
    verificado: Boolean(datos.verificado),
    notas: texto(datos.notas, 500),
  };
}

/**
 * Crea el servicio de la central.
 * @param {{pedir?: typeof fetch, avisos?: ReturnType<typeof crearAvisosCambios>}} [opciones]
 */
export function crearServicioCentral({
  pedir = (...argumentos) => globalThis.fetch(...argumentos),
  avisos = crearAvisosCambios(),
} = {}) {
  async function cambiar(ruta, metodo, cuerpo) {
    const datos = await pedirJson(pedir, `${BASE}${ruta}`, { metodo, cuerpo });
    avisos.avisar();
    return datos;
  }
  const conId = (x) => (x && typeof x === "object" && "id" in x ? { ...x, id: String(x.id) } : x);

  function guardarEn(recurso, preparar) {
    return async (datos) => {
      const cuerpo = preparar(datos);
      const resultado = datos.id ? await cambiar(`/${recurso}/${idUrl(datos.id)}`, "PUT", cuerpo) : await cambiar(`/${recurso}`, "POST", cuerpo);
      return conId(resultado);
    };
  }

  return {
    suscribir: (oyente) => avisos.suscribir(oyente),

    /** Todo el estado de la central (salvo los pedidos, que da el servicio de pedidos). */
    async leerTodo() {
      return normalizarEstado(await pedirJson(pedir, `${BASE}/estado`));
    },

    /** Anota en la bitácora una acción hecha en la interfaz (p. ej. agrupar una ruta). */
    async registrar(accion, detalle = "") {
      await cambiar("/bitacora", "POST", { accion: texto(accion, 80), detalle: texto(detalle, 300) });
    },

    // ───────── Repartidores ─────────

    /** Crea o edita un repartidor (los documentos se suben aparte, con subirDocumento). */
    async guardarRepartidor(datos) {
      const errores = validarRepartidor(datos);
      if (Object.keys(errores).length) throw new Error(Object.values(errores)[0]);
      const cuerpo = cuerpoRepartidor(datos);
      return conId(
        datos.id ? await cambiar(`/repartidores/${idUrl(datos.id)}`, "PUT", cuerpo) : await cambiar("/repartidores", "POST", cuerpo),
      );
    },

    cambiarEstadoRepartidor: async (id, estado) => cambiar(`/repartidores/${idUrl(id)}/disponibilidad`, "PUT", { estado }).then(conId),

    eliminarRepartidor: async (id) => cambiar(`/repartidores/${idUrl(id)}`, "DELETE"),

    /** Documentos cargados, con URL temporal (1 h) para verlos. */
    documentos: async (idRepartidor) => pedirJson(pedir, `${BASE}/repartidores/${idUrl(idRepartidor)}/documentos`),

    /** Sube (o reemplaza) un documento al bucket privado: fotos JPG/PNG/WEBP, SOAT y técnico-mecánica en PDF. */
    async subirDocumento(idRepartidor, campo, archivo) {
      const error = errorDocumento(campo, archivo);
      if (error) throw new Error(error);
      const formulario = new FormData();
      formulario.append("campo", campo);
      formulario.append("archivo", archivo, archivo.name);
      return cambiar(`/repartidores/${idUrl(idRepartidor)}/documentos`, "POST", formulario);
    },

    eliminarDocumento: async (idRepartidor, campo) =>
      cambiar(`/repartidores/${idUrl(idRepartidor)}/documentos/${encodeURIComponent(campo)}`, "DELETE"),

    // ───────── Clientes y comercios ─────────

    guardarCliente: guardarEn("clientes", (datos) => {
      const telefono = texto(datos.telefono, 30);
      if (telefono && !celularInternacional(telefono)) throw new Error("Celular de 10 dígitos que empiece por 3.");
      if (texto(datos.correo) && !correoValido(datos.correo)) throw new Error("Correo no válido.");
      if (!texto(datos.nombre)) throw new Error("Escribe el nombre del cliente.");
      return {
        nombre: texto(datos.nombre, 80),
        telefono,
        correo: texto(datos.correo, 120),
        barrio: texto(datos.barrio, 80),
        direccion: texto(datos.direccion, 120),
        notas: texto(datos.notas, 300),
        bloqueado: Boolean(datos.bloqueado),
      };
    }),

    guardarComercio: guardarEn("comercios", (datos) => {
      if (!texto(datos.nombre)) throw new Error("Escribe el nombre del comercio.");
      if (texto(datos.correo) && !correoValido(datos.correo)) throw new Error("Correo no válido.");
      return {
        nombre: texto(datos.nombre, 80),
        categoria: texto(datos.categoria, 40),
        telefono: texto(datos.telefono, 30),
        correo: texto(datos.correo, 120),
        contacto: texto(datos.contacto, 60),
        barrio: texto(datos.barrio, 80),
        direccion: texto(datos.direccion, 120),
        activo: datos.activo !== false,
      };
    }),

    async eliminar(lista, id) {
      if (!["clientes", "comercios", "cupones"].includes(lista)) throw new Error("Lista no válida.");
      return cambiar(`/${lista}/${idUrl(id)}`, "DELETE");
    },

    // ───────── Cupones ─────────

    guardarCupon: guardarEn("cupones", (datos) => ({
      codigo: texto(datos.codigo, 40),
      descripcion: texto(datos.descripcion, 120),
      tipo: datos.tipo,
      valor: datos.tipo === "envio_gratis" ? 0 : Number(datos.valor) || 0,
      minimo: numeroOpcional(datos.minimo),
      usosMaximos: numeroOpcional(datos.usosMaximos),
      desde: texto(datos.desde, 10),
      hasta: texto(datos.hasta, 10),
      activo: datos.activo !== false,
    })),

    // ───────── Operación de pedidos ─────────

    /**
     * Datos de la central sobre un pedido. Las fechas las pone el servidor: aquí solo se dice qué
     * cambió (confirmado, preparación, pago, liquidación, entrega verificada).
     */
    async actualizarOperacion(idPedido, cambios, accion = "Pedido actualizado") {
      const cuerpo = { accion: texto(accion, 80) };
      if (cambios.verificado) cuerpo.verificado = cambios.verificado;
      if ("confirmadoEn" in cambios) cuerpo.confirmar = Boolean(cambios.confirmadoEn);
      if (cambios.preparacion) cuerpo.preparacion = cambios.preparacion;
      if (cambios.metodoPago) cuerpo.metodoPago = cambios.metodoPago;
      if (cambios.estadoPago) cuerpo.estadoPago = cambios.estadoPago;
      if (cambios.referenciaPago !== undefined) cuerpo.referenciaPago = texto(cambios.referenciaPago, 80);
      if (cambios.liquidado) cuerpo.liquidar = true;
      if (cambios.entregaVerificada) {
        const e = cambios.entregaVerificada;
        cuerpo.entregaVerificada = { satisfaccion: Number(e.satisfaccion), completo: Boolean(e.completo), comentario: texto(e.comentario, 300) };
      }
      const operacion = await cambiar(`/pedidos/${idUrl(idPedido)}/operacion`, "PUT", cuerpo);
      return operacion ? { ...operacion, comercioId: operacion.comercioId ? String(operacion.comercioId) : null } : operacion;
    },

    // ───────── Reclamos ─────────

    async crearReclamo(datos) {
      if (texto(datos.descripcion).length < 5) throw new Error("Describe el reclamo.");
      return conId(
        await cambiar("/reclamos", "POST", {
          pedidoId: idONulo(datos.pedidoId),
          codigoPedido: texto(datos.codigoPedido, 20),
          cliente: { nombre: texto(datos.cliente?.nombre, 80), telefono: texto(datos.cliente?.telefono, 30), correo: texto(datos.cliente?.correo, 120) },
          tipo: datos.tipo,
          prioridad: datos.prioridad ?? "media",
          descripcion: texto(datos.descripcion, 1000),
        }),
      );
    },

    actualizarReclamo: async (id, { estado, nota, compensacion, prioridad }) =>
      cambiar(`/reclamos/${idUrl(id)}`, "PUT", { estado, nota, compensacion, prioridad }).then(conId),

    // ───────── Notificaciones ─────────

    registrarNotificacion: async ({ pedidoId = null, destinatario, canal, mensaje }) =>
      cambiar("/notificaciones", "POST", {
        pedidoId: idONulo(pedidoId),
        destinatario: texto(destinatario, 80),
        canal,
        mensaje: texto(mensaje, 1000),
      }).then(conId),
  };
}
