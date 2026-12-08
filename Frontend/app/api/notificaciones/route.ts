import { NextResponse } from "next/server";
import {
	contextoAutenticado,
	entero,
	esRespuesta,
	leerJson,
	llamarBackend,
	reenviarRespuesta,
	respuestaError,
} from "../../../src/lib/proxyUsuario";

export const runtime = "nodejs";

/**
 * Avisos pendientes del usuario de la sesión (hoy: cancelaciones de viaje). El usuario
 * sale siempre de la sesión, nunca del cliente.
 */
export async function GET() {
	const ctx = await contextoAutenticado();
	if (esRespuesta(ctx)) return ctx;

	const respuesta = await llamarBackend(ctx, `/api/notificaciones/${ctx.idUsuario}`);
	return respuesta instanceof NextResponse ? respuesta : reenviarRespuesta(respuesta);
}

/** Marca leídos los avisos propios hasta `hastaId` (incluido): POST { hastaId }. */
export async function POST(request: Request) {
	const ctx = await contextoAutenticado();
	if (esRespuesta(ctx)) return ctx;

	const cuerpo = await leerJson(request);
	if (esRespuesta(cuerpo)) return cuerpo;

	const hastaId = entero(cuerpo.hastaId, Number.MAX_SAFE_INTEGER);
	if (hastaId === null) return respuestaError("Identificador de aviso inválido.", 400);

	const respuesta = await llamarBackend(ctx, `/api/notificaciones/${ctx.idUsuario}/leidas`, "POST", {
		hastaId,
	});
	return respuesta instanceof NextResponse ? respuesta : reenviarRespuesta(respuesta);
}
