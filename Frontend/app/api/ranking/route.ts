import { NextResponse } from "next/server";
import {
	contextoAutenticado,
	esRespuesta,
	llamarBackend,
	reenviarRespuesta,
} from "../../../src/lib/proxyUsuario";

export const runtime = "nodejs";

/**
 * Ranking de usuarios (solo lectura): mejor calificados y con más viajes.
 * Solo incluye datos que ya son públicos en el perfil.
 */
export async function GET() {
	const ctx = await contextoAutenticado();
	if (esRespuesta(ctx)) return ctx;

	const respuesta = await llamarBackend(ctx, "/api/perfiles/ranking");
	if (respuesta instanceof NextResponse) return respuesta;
	return reenviarRespuesta(respuesta);
}
