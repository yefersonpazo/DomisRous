// Utilidades de presentación del perfil público.

/** Inicial para el avatar del perfil. */
export function inicialNombre(nombre) {
  return String(nombre ?? "").trim().charAt(0).toUpperCase() || "?";
}

/**
 * "Miembro desde noviembre de 2026".
 * @param {string|null|undefined} fecha Fecha ISO de registro.
 */
export function formatearMiembroDesde(fecha) {
  const valor = new Date(fecha ?? "");
  if (Number.isNaN(valor.getTime())) return "";
  const texto = new Intl.DateTimeFormat("es-CO", {
    month: "long",
    year: "numeric",
    timeZone: "America/Bogota",
  }).format(valor);
  return `Miembro desde ${texto}`;
}

const TIPOS_VEHICULO = {
  automovil: "Automóvil",
  moto: "Moto",
  bicicleta_electrica: "Bicicleta eléctrica",
};

/** "automovil" → "Automóvil"; un tipo desconocido se muestra tal cual. */
export function etiquetaTipoVehiculo(tipo) {
  const clave = String(tipo ?? "").trim().toLowerCase();
  return TIPOS_VEHICULO[clave] ?? String(tipo ?? "").trim();
}

const VISTAS_FOTO = { frontal: "Vista frontal", lateral: "Vista lateral" };

/** Título de una foto del vehículo según su vista. */
export function etiquetaFotoVehiculo(tipo) {
  return VISTAS_FOTO[tipo] ?? "Foto del vehículo";
}

/** Icono de Bootstrap Icons para el tipo de vehículo. */
export function iconoVehiculo(tipo) {
  const clave = String(tipo ?? "").trim().toLowerCase();
  if (clave === "moto") return "bi-scooter";
  if (clave === "bicicleta_electrica") return "bi-bicycle";
  return "bi-car-front";
}

/** "Yamaha NKD"; sin marca, solo el modelo. */
export function nombreVehiculo(vehiculo) {
  return [vehiculo?.marca, vehiculo?.modelo]
    .map((v) => String(v ?? "").trim())
    .filter(Boolean)
    .join(" ");
}

/** Solo URLs http(s) se usan como imagen; cualquier otro valor se descarta. */
export function urlImagenSegura(url) {
  if (typeof url !== "string") return null;
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

/**
 * Fotos para el visor: la de perfil del usuario (si tiene) y las de cada
 * vehículo, con un título legible.
 * @returns {{url: string, titulo: string}[]}
 */
export function fotosDelPerfil(perfil) {
  const fotos = [];
  const fotoUsuario = urlImagenSegura(perfil?.fotoPerfil);
  if (fotoUsuario) fotos.push({ url: fotoUsuario, titulo: `Foto de perfil de ${perfil?.nombre || "usuario"}` });
  for (const vehiculo of perfil?.vehiculos ?? []) {
    const nombre = nombreVehiculo(vehiculo) || etiquetaTipoVehiculo(vehiculo?.tipo);
    for (const foto of vehiculo?.fotos ?? []) {
      const url = urlImagenSegura(foto?.url);
      if (url) fotos.push({ url, titulo: `${nombre} · ${etiquetaFotoVehiculo(foto?.tipo)}` });
    }
  }
  return fotos;
}

/**
 * Estrellas llenas (redondeadas) para un promedio de 1 a 5.
 * @param {number|null|undefined} promedio
 */
export function estrellasLlenas(promedio) {
  const n = Number(promedio);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(5, Math.max(0, Math.round(n)));
}
