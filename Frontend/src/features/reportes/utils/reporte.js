// Reglas del formulario de reporte. La API vuelve a validar todo: esto solo da
// respuesta inmediata al usuario.

export const MAX_DESCRIPCION = 500;
export const MAX_EVIDENCIAS = 3;
export const TIPOS_EVIDENCIA = ["image/jpeg", "image/png", "image/webp"];
// Tres imágenes de 1,4 MB caben en el límite de cuerpo de las funciones de Vercel (4,5 MB).
export const MAX_BYTES_EVIDENCIA = 1_400_000;

/** Código que se guarda (y valida el backend) y texto que ve la persona. */
export const MOTIVOS = [
  { codigo: "irrespetuoso", etiqueta: "Comportamiento irrespetuoso o agresivo" },
  { codigo: "acoso", etiqueta: "Acoso o intimidación" },
  { codigo: "conduccion-imprudente", etiqueta: "Conducción imprudente" },
  { codigo: "incumple-condiciones", etiqueta: "Negarse a cumplir las condiciones acordadas" },
  { codigo: "dano-vehiculo", etiqueta: "Daño o pérdida del pedido" },
  { codigo: "no-asistio", etiqueta: "No estar en el punto de recogida o de entrega" },
  { codigo: "cancelacion-reiterada", etiqueta: "Cancelación reiterada sin motivo" },
  { codigo: "informacion-falsa", etiqueta: "Información falsa o identidad sospechosa" },
  { codigo: "sustancias", etiqueta: "Uso de sustancias durante el servicio" },
  { codigo: "otro", etiqueta: "Otro comportamiento indebido" },
];

/** Motivos que solo aplican a uno de los dos roles (quién conduce / quién espera). */
const SOLO_CONDUCTOR = new Set(["conduccion-imprudente", "dano-vehiculo"]);
const SOLO_PASAJERO = new Set(["no-asistio"]);

/**
 * Motivos que tienen sentido según el rol de la persona reportada.
 * @param {"conductor"|"pasajero"} rolReportado
 */
export function motivosPara(rolReportado) {
  return MOTIVOS.filter(({ codigo }) =>
    rolReportado === "conductor" ? !SOLO_PASAJERO.has(codigo) : !SOLO_CONDUCTOR.has(codigo),
  );
}

export function etiquetaMotivo(codigo) {
  return MOTIVOS.find((m) => m.codigo === codigo)?.etiqueta ?? "";
}

/** Clave estable de un reporte enviado: viaje + persona reportada. */
export function claveReporte(idViaje, idReportado) {
  return `${Number(idViaje)}:${Number(idReportado)}`;
}

/**
 * @param {{motivo: string, descripcion: string}} datos
 * @param {"conductor"|"pasajero"} rolReportado
 * @returns {{motivo?: string, descripcion?: string}} Errores por campo (vacío si es válido).
 */
export function validarReporte({ motivo, descripcion }, rolReportado) {
  const errores = {};
  if (!motivosPara(rolReportado).some((m) => m.codigo === motivo)) {
    errores.motivo = "Elige el motivo del reporte.";
  }
  const texto = String(descripcion ?? "").trim();
  if (texto.length > MAX_DESCRIPCION) {
    errores.descripcion = `Usa como máximo ${MAX_DESCRIPCION} caracteres.`;
  } else if (motivo === "otro" && texto.length === 0) {
    errores.descripcion = "Cuéntanos qué ocurrió para poder revisar este motivo.";
  }
  return errores;
}

/** Mensaje de error si el archivo no sirve como evidencia, o null. */
export function errorArchivoEvidencia(archivo) {
  if (!archivo || !TIPOS_EVIDENCIA.includes(archivo.type)) {
    return "Solo se admiten imágenes JPG, PNG o WEBP.";
  }
  return null;
}

/** ¿Hay algo escrito o adjunto que se perdería al cerrar? */
export function hayCambiosSinEnviar({ motivo, descripcion, evidencias }) {
  return Boolean(motivo) || String(descripcion ?? "").trim().length > 0 || (evidencias?.length ?? 0) > 0;
}

/**
 * Tamaño al que reducir una imagen para que su lado mayor no pase de `maximo`.
 * @returns {{ancho: number, alto: number}}
 */
export function dimensionesReducidas(ancho, alto, maximo = 1600) {
  const mayor = Math.max(ancho, alto);
  if (!(mayor > maximo)) return { ancho, alto };
  const factor = maximo / mayor;
  return { ancho: Math.round(ancho * factor), alto: Math.round(alto * factor) };
}

/**
 * Deja la imagen por debajo de MAX_BYTES_EVIDENCIA reescalándola y recomprimiéndola
 * en JPEG (las fotos del celular suelen pesar varios MB). Las que ya caben pasan igual.
 * @param {File} archivo
 * @returns {Promise<File>} El mismo archivo, uno reducido o un Error si no se logra.
 */
export async function prepararEvidencia(archivo) {
  if (archivo.size <= MAX_BYTES_EVIDENCIA) return archivo;

  let imagen;
  try {
    imagen = await createImageBitmap(archivo);
  } catch {
    throw new Error("No se pudo leer la imagen. Prueba con otra.");
  }
  try {
    let lado = 1600;
    for (let intento = 0; intento < 4; intento += 1) {
      const { ancho, alto } = dimensionesReducidas(imagen.width, imagen.height, lado);
      const lienzo = document.createElement("canvas");
      lienzo.width = ancho;
      lienzo.height = alto;
      const contexto = lienzo.getContext("2d");
      contexto.fillStyle = "#fff"; // PNG/WEBP con transparencia → fondo blanco en JPEG
      contexto.fillRect(0, 0, ancho, alto);
      contexto.drawImage(imagen, 0, 0, ancho, alto);
      const blob = await new Promise((resolver) => lienzo.toBlob(resolver, "image/jpeg", 0.8));
      if (blob && blob.size <= MAX_BYTES_EVIDENCIA) {
        const nombre = archivo.name.replace(/\.[^.]+$/, "") || "evidencia";
        return new File([blob], `${nombre}.jpg`, { type: "image/jpeg" });
      }
      lado = Math.round(lado * 0.7);
    }
  } finally {
    imagen.close?.();
  }
  throw new Error("La imagen es demasiado pesada. Prueba con otra más pequeña.");
}
