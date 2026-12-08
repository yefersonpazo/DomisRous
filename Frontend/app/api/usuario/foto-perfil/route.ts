import { NextResponse } from "next/server";
import {
	contextoAutenticado,
	esRegistro,
	esRespuesta,
	reenviarRespuesta,
	respuestaError,
} from "../../../../src/lib/proxyUsuario";

export const runtime = "nodejs";

const TIPOS_FOTO = ["image/jpeg", "image/png", "image/webp"];
const MAX_FOTO_BYTES = 2 * 1024 * 1024;

/**
 * Cambia (campo `foto`) o quita (campo `quitar=true`) la foto de perfil del
 * usuario de la sesión. El backend sube la imagen y guarda su URL en
 * usuarios.foto_perfil; el id nunca se toma del cliente.
 */
export async function PUT(request: Request) {
	const ctx = await contextoAutenticado();
	if (esRespuesta(ctx)) return ctx;

	let entrada: FormData;
	try {
		entrada = await request.formData();
	} catch {
		return respuestaError("El cuerpo de solicitud no es válido.", 400);
	}

	const foto = entrada.get("foto");
	const quitar = entrada.get("quitar") === "true";
	const salida = new FormData();

	if (foto instanceof File) {
		if (!TIPOS_FOTO.includes(foto.type)) {
			return respuestaError("Usa una imagen JPG, PNG o WEBP.", 400);
		}
		if (foto.size > MAX_FOTO_BYTES) {
			return respuestaError("La imagen no puede pesar más de 2 MB.", 400);
		}
		salida.append("foto", foto, foto.name);
	} else if (quitar) {
		salida.append("quitar", "true");
	} else {
		return respuestaError("Envía una imagen o indica que quieres quitar la actual.", 400);
	}

	try {
		// Sin Content-Type: fetch lo fija con el boundary del multipart.
		const respuesta = await fetch(
			`${ctx.baseUrl}/api/Usuarios/${ctx.idUsuario}/foto-perfil`,
			{ method: "PUT", headers: { ...ctx.headers }, body: salida, cache: "no-store" },
		);
		const resultado = await reenviarRespuesta(respuesta);
		if (!respuesta.ok) return resultado;

		const datos: unknown = await resultado.json();
		const fotoUrl = esRegistro(datos) && typeof datos.fotoUrl === "string" ? datos.fotoUrl : null;
		return NextResponse.json({ fotoUrl });
	} catch (error) {
		console.error("No se pudo guardar la foto de perfil:", error);
		return respuestaError("No se pudo conectar con la API de usuarios.", 502);
	}
}
