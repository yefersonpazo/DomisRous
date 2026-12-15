// Foto de perfil del domiciliario: es la del usuario (única en la app), opcional para
// clientes y obligatoria al registrar un vehículo.
import { comprimirImagen } from "./comprimirImagen";

/** Tope de /api/usuario/foto-perfil. */
export const MAX_BYTES_FOTO_PERFIL = 2 * 1024 * 1024;

/**
 * Si el formulario del vehículo debe pedir la foto de perfil.
 * @param {{fotoUrl?: string|null}|null|undefined} perfil Perfil del usuario de la sesión.
 */
export function necesitaFotoPerfil(perfil) {
  return !(typeof perfil?.fotoUrl === "string" && perfil.fotoUrl.trim());
}

/**
 * Reduce la foto hasta que quepa en el límite de la ruta y la guarda como foto de
 * perfil del usuario de la sesión.
 * @param {File} archivo Imagen elegida.
 * @param {{comprimir?: typeof comprimirImagen, fetchImpl?: typeof fetch}} [dependencias]
 * @returns {Promise<string>} URL pública de la foto guardada.
 */
export async function subirFotoPerfil(archivo, { comprimir = comprimirImagen, fetchImpl = fetch } = {}) {
  if (!archivo) throw new Error("Agrega tu foto de perfil: es obligatoria para domiciliarios.");

  let foto = await comprimir(archivo);
  if (foto.size > MAX_BYTES_FOTO_PERFIL) {
    foto = await comprimir(archivo, { maxLado: 1024, calidad: 0.6 });
  }
  if (foto.size > MAX_BYTES_FOTO_PERFIL) {
    throw new Error("La foto de perfil no puede pesar más de 2 MB.");
  }

  const formulario = new FormData();
  formulario.append("foto", foto, foto.name);
  const respuesta = await fetchImpl("/api/usuario/foto-perfil", { method: "PUT", body: formulario });
  const resultado = await respuesta.json().catch(() => null);
  if (!respuesta.ok || typeof resultado?.fotoUrl !== "string" || !resultado.fotoUrl) {
    throw new Error(resultado?.error || "No se pudo guardar tu foto de perfil.");
  }
  return resultado.fotoUrl;
}
