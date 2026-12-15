// Rutas de moderación (verificación de domiciliarios y reportes), compartidas por la
// administración (/api/admin/*) y la central de domicilios (/api/central/*). Cambia solo cómo
// se obtiene el contexto: la central exige además estar abierta (ver lib/central).
import { NextResponse } from "next/server";
import {
	type ContextoUsuario,
	entero,
	esRespuesta,
	leerJson,
	llamarBackend,
	reenviarRespuesta,
	respuestaError,
} from "./proxyUsuario";

type ObtenerContexto = () => Promise<ContextoUsuario | NextResponse>;

const MAX_NOTA = 500;

/** El administrador es siempre el usuario de la sesión y el backend vuelve a comprobar el rol. */
function crearRutas({
	obtenerContexto,
	recurso,
	estados,
	nombre,
	accion,
	validarDecision,
}: {
	obtenerContexto: ObtenerContexto;
	recurso: "vehiculos" | "reportes";
	estados: string[];
	nombre: string;
	accion: string;
	validarDecision?: (estado: string, nota: string) => string | null;
}) {
	async function GET(request: Request) {
		const ctx = await obtenerContexto();
		if (esRespuesta(ctx)) return ctx;

		const { searchParams } = new URL(request.url);

		if (searchParams.has("id")) {
			const id = entero(searchParams.get("id"), Number.MAX_SAFE_INTEGER);
			if (id === null) return respuestaError(`Identificador de ${nombre} inválido.`, 400);
			const respuesta = await llamarBackend(ctx, `/api/admin/${recurso}/${id}?idAdmin=${ctx.idUsuario}`);
			return respuesta instanceof NextResponse ? respuesta : reenviarRespuesta(respuesta);
		}

		const estado = searchParams.get("estado");
		if (estado !== null && estado !== "" && !estados.includes(estado)) {
			return respuestaError("Estado inválido.", 400);
		}
		const pagina = entero(searchParams.get("pagina") ?? "1", 100000) ?? 1;

		const consulta = new URLSearchParams({ idAdmin: String(ctx.idUsuario), pagina: String(pagina) });
		if (estado) consulta.set("estado", estado);
		const respuesta = await llamarBackend(ctx, `/api/admin/${recurso}?${consulta}`);
		return respuesta instanceof NextResponse ? respuesta : reenviarRespuesta(respuesta);
	}

	async function PUT(request: Request) {
		const ctx = await obtenerContexto();
		if (esRespuesta(ctx)) return ctx;

		const id = entero(new URL(request.url).searchParams.get("id"), Number.MAX_SAFE_INTEGER);
		if (id === null) return respuestaError(`Identificador de ${nombre} inválido.`, 400);

		const cuerpo = await leerJson(request);
		if (esRespuesta(cuerpo)) return cuerpo;

		if (typeof cuerpo.estado !== "string" || !estados.includes(cuerpo.estado)) {
			return respuestaError("Estado inválido.", 400);
		}
		const nota = typeof cuerpo.nota === "string" ? cuerpo.nota.trim() : "";
		if (nota.length > MAX_NOTA) {
			return respuestaError(`El mensaje no puede superar los ${MAX_NOTA} caracteres.`, 400);
		}
		const invalido = validarDecision?.(cuerpo.estado, nota);
		if (invalido) return respuestaError(invalido, 400);

		const respuesta = await llamarBackend(ctx, `/api/admin/${recurso}/${id}/${accion}`, "PUT", {
			idAdmin: ctx.idUsuario,
			estado: cuerpo.estado,
			nota: nota || null,
		});
		return respuesta instanceof NextResponse ? respuesta : reenviarRespuesta(respuesta);
	}

	return { GET, PUT };
}

/**
 * Verificación de domiciliarios.
 * - GET ?estado=pendiente&pagina=1 : vehículos por estado, con conteos.
 * - GET ?id=5 : registro completo con documentos por URL firmada temporal.
 * - PUT ?id=5 {estado, nota} : aprueba, rechaza (con motivo) o devuelve a revisión.
 */
export function rutasVerificacion(obtenerContexto: ObtenerContexto) {
	return crearRutas({
		obtenerContexto,
		recurso: "vehiculos",
		estados: ["pendiente", "aprobado", "rechazado"],
		nombre: "vehículo",
		accion: "verificacion",
		validarDecision: (estado, nota) =>
			estado === "rechazado" && !nota
				? "Escribe el motivo del rechazo: el domiciliario lo verá para corregir su registro."
				: null,
	});
}

/**
 * Moderación de reportes.
 * - GET ?estado=pendiente&pagina=1 : lista con conteos por estado.
 * - GET ?id=5 : detalle con evidencias por URL firmada temporal.
 * - PUT ?id=5 {estado, nota} : cambia el estado con nota interna opcional.
 */
export function rutasReportes(obtenerContexto: ObtenerContexto) {
	return crearRutas({
		obtenerContexto,
		recurso: "reportes",
		estados: ["pendiente", "en_revision", "resuelto", "rechazado", "archivado"],
		nombre: "reporte",
		accion: "estado",
	});
}
