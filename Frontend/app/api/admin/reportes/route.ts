import { NextResponse } from "next/server";
import {
	contextoAutenticado,
	entero,
	esRespuesta,
	leerJson,
	llamarBackend,
	reenviarRespuesta,
	respuestaError,
} from "../../../../src/lib/proxyUsuario";

export const runtime = "nodejs";

const ESTADOS = ["pendiente", "en_revision", "resuelto", "rechazado", "archivado"];
const MAX_NOTA = 500;

/**
 * Moderación de reportes. El administrador es siempre el usuario de la sesión y el backend
 * vuelve a comprobar el rol en cada llamada (403 si no lo es).
 * - GET ?estado=pendiente&pagina=1 : lista con conteos por estado.
 * - GET ?id=5 : detalle con evidencias por URL firmada temporal.
 */
export async function GET(request: Request) {
	const ctx = await contextoAutenticado();
	if (esRespuesta(ctx)) return ctx;

	const { searchParams } = new URL(request.url);

	if (searchParams.has("id")) {
		const id = entero(searchParams.get("id"), Number.MAX_SAFE_INTEGER);
		if (id === null) return respuestaError("Identificador de reporte inválido.", 400);
		const respuesta = await llamarBackend(ctx, `/api/admin/reportes/${id}?idAdmin=${ctx.idUsuario}`);
		return respuesta instanceof NextResponse ? respuesta : reenviarRespuesta(respuesta);
	}

	const estado = searchParams.get("estado");
	if (estado !== null && estado !== "" && !ESTADOS.includes(estado)) {
		return respuestaError("Estado inválido.", 400);
	}
	const pagina = entero(searchParams.get("pagina") ?? "1", 100000) ?? 1;

	const consulta = new URLSearchParams({ idAdmin: String(ctx.idUsuario), pagina: String(pagina) });
	if (estado) consulta.set("estado", estado);
	const respuesta = await llamarBackend(ctx, `/api/admin/reportes?${consulta}`);
	return respuesta instanceof NextResponse ? respuesta : reenviarRespuesta(respuesta);
}

/** Cambia el estado de un reporte (con nota interna opcional): PUT ?id=5 {estado, nota}. */
export async function PUT(request: Request) {
	const ctx = await contextoAutenticado();
	if (esRespuesta(ctx)) return ctx;

	const id = entero(new URL(request.url).searchParams.get("id"), Number.MAX_SAFE_INTEGER);
	if (id === null) return respuestaError("Identificador de reporte inválido.", 400);

	const cuerpo = await leerJson(request);
	if (esRespuesta(cuerpo)) return cuerpo;

	if (typeof cuerpo.estado !== "string" || !ESTADOS.includes(cuerpo.estado)) {
		return respuestaError("Estado inválido.", 400);
	}
	const nota = typeof cuerpo.nota === "string" ? cuerpo.nota.trim() : "";
	if (nota.length > MAX_NOTA) {
		return respuestaError(`La nota no puede superar los ${MAX_NOTA} caracteres.`, 400);
	}

	const respuesta = await llamarBackend(ctx, `/api/admin/reportes/${id}/estado`, "PUT", {
		idAdmin: ctx.idUsuario,
		estado: cuerpo.estado,
		nota: nota || null,
	});
	return respuesta instanceof NextResponse ? respuesta : reenviarRespuesta(respuesta);
}
