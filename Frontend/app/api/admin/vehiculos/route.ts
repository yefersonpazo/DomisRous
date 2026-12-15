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

const ESTADOS = ["pendiente", "aprobado", "rechazado"];
const MAX_NOTA = 500;

/**
 * Verificación de domiciliarios. El administrador es siempre el usuario de la sesión y el
 * backend vuelve a comprobar el rol en cada llamada (403 si no lo es).
 * - GET ?estado=pendiente&pagina=1 : vehículos por estado, con conteos.
 * - GET ?id=5 : registro completo con documentos por URL firmada temporal.
 */
export async function GET(request: Request) {
	const ctx = await contextoAutenticado();
	if (esRespuesta(ctx)) return ctx;

	const { searchParams } = new URL(request.url);

	if (searchParams.has("id")) {
		const id = entero(searchParams.get("id"), Number.MAX_SAFE_INTEGER);
		if (id === null) return respuestaError("Identificador de vehículo inválido.", 400);
		const respuesta = await llamarBackend(ctx, `/api/admin/vehiculos/${id}?idAdmin=${ctx.idUsuario}`);
		return respuesta instanceof NextResponse ? respuesta : reenviarRespuesta(respuesta);
	}

	const estado = searchParams.get("estado");
	if (estado !== null && estado !== "" && !ESTADOS.includes(estado)) {
		return respuestaError("Estado inválido.", 400);
	}
	const pagina = entero(searchParams.get("pagina") ?? "1", 100000) ?? 1;

	const consulta = new URLSearchParams({ idAdmin: String(ctx.idUsuario), pagina: String(pagina) });
	if (estado) consulta.set("estado", estado);
	const respuesta = await llamarBackend(ctx, `/api/admin/vehiculos?${consulta}`);
	return respuesta instanceof NextResponse ? respuesta : reenviarRespuesta(respuesta);
}

/** Aprueba, rechaza o devuelve a revisión un vehículo: PUT ?id=5 {estado, nota}. */
export async function PUT(request: Request) {
	const ctx = await contextoAutenticado();
	if (esRespuesta(ctx)) return ctx;

	const id = entero(new URL(request.url).searchParams.get("id"), Number.MAX_SAFE_INTEGER);
	if (id === null) return respuestaError("Identificador de vehículo inválido.", 400);

	const cuerpo = await leerJson(request);
	if (esRespuesta(cuerpo)) return cuerpo;

	if (typeof cuerpo.estado !== "string" || !ESTADOS.includes(cuerpo.estado)) {
		return respuestaError("Estado inválido.", 400);
	}
	const nota = typeof cuerpo.nota === "string" ? cuerpo.nota.trim() : "";
	if (nota.length > MAX_NOTA) {
		return respuestaError(`El mensaje no puede superar los ${MAX_NOTA} caracteres.`, 400);
	}
	if (cuerpo.estado === "rechazado" && !nota) {
		return respuestaError("Escribe el motivo del rechazo: el domiciliario lo verá para corregir su registro.", 400);
	}

	const respuesta = await llamarBackend(ctx, `/api/admin/vehiculos/${id}/verificacion`, "PUT", {
		idAdmin: ctx.idUsuario,
		estado: cuerpo.estado,
		nota: nota || null,
	});
	return respuesta instanceof NextResponse ? respuesta : reenviarRespuesta(respuesta);
}
