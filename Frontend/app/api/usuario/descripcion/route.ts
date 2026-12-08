import { NextResponse } from "next/server";
import {
	contextoAutenticado,
	esRegistro,
	esRespuesta,
	llamarBackend,
	reenviarRespuesta,
	respuestaError,
} from "../../../../src/lib/proxyUsuario";

export const runtime = "nodejs";

const MAX_DESCRIPCION = 160;

/**
 * Guarda la descripción del perfil del usuario de la sesión en
 * usuarios.descripcion (vacía la borra). El id nunca se toma del cliente.
 */
export async function PUT(request: Request) {
	const ctx = await contextoAutenticado();
	if (esRespuesta(ctx)) return ctx;

	let cuerpo: unknown;
	try {
		cuerpo = await request.json();
	} catch {
		return respuestaError("El cuerpo de solicitud no es válido.", 400);
	}

	const descripcion = esRegistro(cuerpo) ? cuerpo.descripcion : undefined;
	if (typeof descripcion !== "string") {
		return respuestaError("La descripción no es válida.", 400);
	}
	if (descripcion.trim().length > MAX_DESCRIPCION) {
		return respuestaError(`La descripción admite máximo ${MAX_DESCRIPCION} caracteres.`, 400);
	}

	const respuesta = await llamarBackend(
		ctx,
		`/api/Usuarios/${ctx.idUsuario}/descripcion`,
		"PUT",
		{ descripcion: descripcion.trim() },
	);
	if (respuesta instanceof NextResponse) return respuesta;
	return reenviarRespuesta(respuesta);
}
