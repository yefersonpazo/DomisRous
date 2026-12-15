// Enlaces para que la central se comunique con repartidores, clientes y comercios:
// WhatsApp, llamada (de saldo, por la red celular), SMS y correo. Lógica pura.
// Los enlaces abren la app correspondiente del equipo de la central (WhatsApp Web o de escritorio,
// el marcador del celular, la app de mensajes o el cliente de correo): no se envía nada solo.

/** Indicativo de Colombia. */
export const INDICATIVO = "57";

/**
 * Celular colombiano en formato internacional sin «+» (573001234567), o null si no lo es.
 * Admite espacios, guiones, puntos, paréntesis y el prefijo +57 o 57.
 */
export function celularInternacional(valor) {
  const digitos = String(valor ?? "").replace(/\D/g, "");
  const nacional = digitos.length === 12 && digitos.startsWith(INDICATIVO) ? digitos.slice(2) : digitos;
  return /^3\d{9}$/.test(nacional) ? `${INDICATIVO}${nacional}` : null;
}

/**
 * Número al que se puede llamar: celular (+57…) o fijo colombiano de 10 dígitos (601…, 605…).
 * @returns {string|null} +573001234567 / +576055551234
 */
export function numeroParaLlamar(valor) {
  const celular = celularInternacional(valor);
  if (celular) return `+${celular}`;
  const digitos = String(valor ?? "").replace(/\D/g, "");
  const nacional = digitos.length === 12 && digitos.startsWith(INDICATIVO) ? digitos.slice(2) : digitos;
  return /^60\d{8}$/.test(nacional) ? `+${INDICATIVO}${nacional}` : null;
}

/** 300 123 4567 */
export function formatearCelular(valor) {
  const celular = celularInternacional(valor);
  if (!celular) return String(valor ?? "").trim();
  const n = celular.slice(2);
  return `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
}

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function correoValido(valor) {
  return CORREO.test(String(valor ?? "").trim());
}

/** https://wa.me/573001234567?text=… (abre el chat con el mensaje escrito, listo para enviar). */
export function enlaceWhatsApp(telefono, mensaje = "") {
  const numero = celularInternacional(telefono);
  if (!numero) return null;
  const texto = String(mensaje ?? "").trim();
  return `https://wa.me/${numero}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}

/** tel:+573001234567 (llamada normal, con el saldo o plan del equipo). */
export function enlaceLlamada(telefono) {
  const numero = numeroParaLlamar(telefono);
  return numero ? `tel:${numero}` : null;
}

/** sms:+573001234567?body=… (Android e iOS aceptan «?body=»). */
export function enlaceSms(telefono, mensaje = "") {
  const numero = celularInternacional(telefono);
  if (!numero) return null;
  const texto = String(mensaje ?? "").trim();
  return `sms:+${numero}${texto ? `?body=${encodeURIComponent(texto)}` : ""}`;
}

/** mailto:correo?subject=…&body=… */
export function enlaceCorreo(correo, asunto = "", cuerpo = "") {
  const destino = String(correo ?? "").trim();
  if (!correoValido(destino)) return null;
  const partes = [];
  if (String(asunto).trim()) partes.push(`subject=${encodeURIComponent(String(asunto).trim())}`);
  if (String(cuerpo).trim()) partes.push(`body=${encodeURIComponent(String(cuerpo).trim())}`);
  return `mailto:${encodeURIComponent(destino).replace(/%40/g, "@")}${partes.length ? `?${partes.join("&")}` : ""}`;
}

/** Medios de comunicación de la central, en el orden en que se muestran. */
export const MEDIOS = Object.freeze([
  { id: "whatsapp", etiqueta: "WhatsApp", icono: "bi-whatsapp", requiere: "celular" },
  { id: "llamada", etiqueta: "Llamar", icono: "bi-telephone-fill", requiere: "telefono" },
  { id: "sms", etiqueta: "SMS", icono: "bi-chat-dots-fill", requiere: "celular" },
  { id: "correo", etiqueta: "Correo", icono: "bi-envelope-fill", requiere: "correo" },
]);

/**
 * Enlaces de contacto de una persona o comercio. Los que no se pueden armar traen el motivo.
 * @param {{telefono?: string, correo?: string}} contacto
 * @param {{mensaje?: string, asunto?: string}} [opciones]
 * @returns {{id: string, etiqueta: string, icono: string, href: string|null, motivo: string|null}[]}
 */
export function enlacesDeContacto(contacto, { mensaje = "", asunto = "DomisRous" } = {}) {
  const telefono = contacto?.telefono;
  const correo = contacto?.correo;
  return MEDIOS.map((medio) => {
    let href = null;
    if (medio.id === "whatsapp") href = enlaceWhatsApp(telefono, mensaje);
    if (medio.id === "llamada") href = enlaceLlamada(telefono);
    if (medio.id === "sms") href = enlaceSms(telefono, mensaje);
    if (medio.id === "correo") href = enlaceCorreo(correo, asunto, mensaje);
    let motivo = null;
    if (!href) {
      motivo =
        medio.requiere === "correo"
          ? "No tiene un correo válido registrado."
          : telefono
            ? "El número registrado no es un celular colombiano válido."
            : "No tiene número registrado.";
    }
    return { id: medio.id, etiqueta: medio.etiqueta, icono: medio.icono, href, motivo };
  });
}

/**
 * Mensajes listos para enviar, según a quién y por qué se escribe.
 * @param {string} plantilla Una de PLANTILLAS.
 * @param {object} datos {codigo, cliente, repartidor, recogida, entrega, total, comercio, minutos}
 */
export function mensajePlantilla(plantilla, datos = {}) {
  const d = { codigo: "", cliente: "", repartidor: "", recogida: "", entrega: "", total: "", comercio: "", minutos: "", ...datos };
  const saludo = (nombre) => (nombre ? `Hola, ${String(nombre).split(" ")[0]}.` : "Hola.");
  switch (plantilla) {
    case "repartidor_asignacion":
      return `${saludo(d.repartidor)} Te habla la central de DomisRous. Tienes el pedido ${d.codigo}: recoger en ${d.recogida} y entregar en ${d.entrega}. Cobra ${d.total}. ¿Confirmas?`;
    case "repartidor_seguimiento":
      return `${saludo(d.repartidor)} Central de DomisRous: ¿cómo vas con el pedido ${d.codigo}? Por favor confírmanos tu ubicación.`;
    case "cliente_confirmacion":
      return `${saludo(d.cliente)} Central de DomisRous: recibimos tu pedido ${d.codigo} (de ${d.recogida} a ${d.entrega}). Total: ${d.total}. Te avisamos cuando salga.`;
    case "cliente_asignado":
      return `${saludo(d.cliente)} Tu pedido ${d.codigo} ya tiene repartidor: ${d.repartidor}. Va hacia el punto de recogida.`;
    case "cliente_en_camino":
      return `${saludo(d.cliente)} Tu pedido ${d.codigo} va en camino a ${d.entrega}. Llega en unos ${d.minutos || 15} minutos.`;
    case "cliente_entregado":
      return `${saludo(d.cliente)} Tu pedido ${d.codigo} fue entregado. ¿Cómo calificarías el servicio del 1 al 5? ¡Gracias por pedir con DomisRous!`;
    case "cliente_retraso":
      return `${saludo(d.cliente)} Central de DomisRous: tu pedido ${d.codigo} viene con un retraso. Ya estamos encima y te avisamos en cuanto avance. Disculpa la espera.`;
    case "cliente_cancelado":
      return `${saludo(d.cliente)} Central de DomisRous: tu pedido ${d.codigo} fue cancelado. Si necesitas ayuda, responde a este mensaje.`;
    case "comercio_pedido":
      return `Hola, ${d.comercio || "equipo"}. Central de DomisRous: tenemos el pedido ${d.codigo} para recoger en su local. ¿Nos confirman cuándo estará listo?`;
    default:
      return `Central de DomisRous, sobre el pedido ${d.codigo}.`;
  }
}

/** Plantillas disponibles, por destinatario. */
export const PLANTILLAS = Object.freeze({
  repartidor: [
    { id: "repartidor_asignacion", etiqueta: "Asignación del pedido" },
    { id: "repartidor_seguimiento", etiqueta: "Pedir ubicación" },
  ],
  cliente: [
    { id: "cliente_confirmacion", etiqueta: "Pedido recibido" },
    { id: "cliente_asignado", etiqueta: "Repartidor asignado" },
    { id: "cliente_en_camino", etiqueta: "En camino" },
    { id: "cliente_entregado", etiqueta: "Entregado y encuesta" },
    { id: "cliente_retraso", etiqueta: "Aviso de retraso" },
    { id: "cliente_cancelado", etiqueta: "Cancelado" },
  ],
  comercio: [{ id: "comercio_pedido", etiqueta: "Confirmar preparación" }],
});

/** Plantilla para avisar al cliente según el estado del pedido. */
export function plantillaPorEstado(estado) {
  return (
    {
      buscando: "cliente_confirmacion",
      asignado: "cliente_asignado",
      "en-camino": "cliente_en_camino",
      entregado: "cliente_entregado",
      cancelado: "cliente_cancelado",
    }[estado] ?? "cliente_confirmacion"
  );
}
