// A quién contactar por cada pedido: cliente, repartidor y comercio. Lógica pura.
import { nombreRepartidor } from "../servicios/servicioCentral.js";
import { pesos, totalACobrar } from "../../pedidos/dominio/tarifa.js";
import { nombreBarrio } from "../../pedidos/dominio/geo.js";

/**
 * Cliente de un pedido. Los pedidos registrados por la central guardan sus datos; los de la app,
 * el contacto de la entrega (normalmente es el mismo cliente).
 */
export function contactoCliente(pedido, operacion) {
  if (operacion?.cliente) return { ...operacion.cliente, origen: "registro" };
  return { nombre: pedido?.cliente?.nombre ?? "Cliente", telefono: pedido?.entrega?.telefono ?? "", correo: "", origen: "entrega" };
}

/** Repartidor del pedido con el teléfono de su registro en la central (si lo tiene). */
export function contactoRepartidor(domiciliario, repartidores) {
  if (!domiciliario) return null;
  const registro = (repartidores ?? []).find((r) => r.id === domiciliario.id);
  return {
    id: domiciliario.id,
    nombre: registro ? nombreRepartidor(registro) : domiciliario.nombre,
    telefono: registro?.telefono || domiciliario.telefono || "",
    correo: registro?.correo || "",
    registro,
  };
}

/** Comercio del pedido, si sale de uno. */
export function comercioDe(operacion, comercios) {
  return operacion?.comercioId ? (comercios ?? []).find((c) => c.id === operacion.comercioId) ?? null : null;
}

/** Datos para rellenar las plantillas de mensajes. */
export function datosPlantilla(pedido, { cliente, repartidor, comercio, descuento = 0 } = {}) {
  return {
    codigo: pedido?.codigo ?? "",
    cliente: cliente?.nombre ?? "",
    repartidor: repartidor?.nombre ?? "",
    comercio: comercio?.nombre ?? "",
    recogida: pedido ? `${pedido.recogida.direccion} (${nombreBarrio(pedido.recogida.barrio)})` : "",
    entrega: pedido ? `${pedido.entrega.direccion} (${nombreBarrio(pedido.entrega.barrio)})` : "",
    total: pedido ? pesos(Math.max(0, totalACobrar(pedido) - descuento)) : "",
  };
}

/** Repartidor tal como se guarda en el pedido al asignarlo. */
export function repartidorParaPedido(r) {
  const vehiculo = [r.vehiculo?.tipo === "Bicicleta electrica" ? "Bicicleta eléctrica" : r.vehiculo?.tipo, [r.vehiculo?.marca, r.vehiculo?.modelo].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(" · ");
  return {
    id: r.id,
    nombre: nombreRepartidor(r),
    vehiculo: vehiculo || "Moto",
    telefono: r.telefono || "",
    calificacion: Number.isFinite(r.calificacion) ? r.calificacion : null,
    simulado: Boolean(r.simulado),
  };
}
