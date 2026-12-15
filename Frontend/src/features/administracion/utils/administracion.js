// Presentación de la sección de administración (moderación).

/** Estados de un reporte, en el orden en que se muestran las pestañas. */
export const ESTADOS_REPORTE = [
  { codigo: "pendiente", etiqueta: "Pendientes", singular: "Pendiente", clase: "text-bg-warning" },
  { codigo: "en_revision", etiqueta: "En revisión", singular: "En revisión", clase: "text-bg-info" },
  { codigo: "resuelto", etiqueta: "Resueltos", singular: "Resuelto", clase: "text-bg-success" },
  { codigo: "rechazado", etiqueta: "Rechazados", singular: "Rechazado", clase: "text-bg-secondary" },
  { codigo: "archivado", etiqueta: "Archivados", singular: "Archivado", clase: "text-bg-light border" },
];

export function estadoReporte(codigo) {
  return ESTADOS_REPORTE.find((e) => e.codigo === codigo) ?? { codigo, etiqueta: codigo, singular: codigo, clase: "text-bg-light border" };
}

/** Total de páginas de una lista paginada (mínimo 1). */
export function totalPaginas(total, tamanoPagina) {
  if (!(tamanoPagina > 0)) return 1;
  return Math.max(1, Math.ceil(Number(total || 0) / tamanoPagina));
}

/** Solo se permite abrir la evidencia si es una URL https (la firma el almacén privado). */
export function urlEvidenciaSegura(url) {
  if (typeof url !== "string") return null;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

/** Estados de la verificación de un domiciliario (su vehículo y documentos). */
export const ESTADOS_VERIFICACION = [
  { codigo: "pendiente", etiqueta: "Por revisar", singular: "Por revisar", clase: "text-bg-warning" },
  { codigo: "aprobado", etiqueta: "Aprobados", singular: "Aprobado", clase: "text-bg-success" },
  { codigo: "rechazado", etiqueta: "Rechazados", singular: "Rechazado", clase: "text-bg-danger" },
];

export function estadoVerificacionAdmin(codigo) {
  return ESTADOS_VERIFICACION.find((e) => e.codigo === codigo) ?? { codigo, etiqueta: codigo, singular: codigo, clase: "text-bg-light border" };
}

/** Etiqueta legible del tipo de vehículo que guarda la API. */
export function etiquetaTipoVehiculo(tipo) {
  const etiquetas = { automovil: "Automóvil", moto: "Moto", bicicleta_electrica: "Bicicleta eléctrica" };
  return etiquetas[String(tipo ?? "").toLowerCase()] ?? tipo ?? "";
}

/**
 * Error de la decisión de verificación antes de enviarla, o null si es válida. Rechazar
 * exige un motivo, que el domiciliario verá para corregir su registro.
 */
export function errorDecisionVerificacion(estado, nota) {
  if (!ESTADOS_VERIFICACION.some((e) => e.codigo === estado)) return "Elige una decisión.";
  const texto = typeof nota === "string" ? nota.trim() : "";
  if (texto.length > 500) return "El mensaje no puede superar los 500 caracteres.";
  if (estado === "rechazado" && !texto) return "Escribe el motivo del rechazo: el domiciliario lo verá.";
  return null;
}

/**
 * Secciones de la administración. Para moderar algo nuevo se añade aquí una entrada y su
 * componente en AdministracionView.
 */
export const SECCIONES_ADMIN = [
  { id: "conductores", etiqueta: "Domiciliarios", icono: "bi-person-vcard-fill" },
  { id: "reportes", etiqueta: "Reportes", icono: "bi-flag-fill" },
];
