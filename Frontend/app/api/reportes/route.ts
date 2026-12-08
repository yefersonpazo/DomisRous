import { NextResponse } from "next/server";
import {
	contextoAutenticado,
	entero,
	esRegistro,
	esRespuesta,
	reenviarRespuesta,
	respuestaError,
	llamarBackend,
} from "../../../src/lib/proxyUsuario";

export const runtime = "nodejs";

const MOTIVOS = [
	"irrespetuoso",
	"acoso",
	"conduccion-imprudente",
	"incumple-condiciones",
	"dano-vehiculo",
	"no-asistio",
	"cancelacion-reiterada",
	"informacion-falsa",
	"sustancias",
	"otro",
];
const TIPOS_EVIDENCIA = ["image/jpeg", "image/png", "image/webp"];
const MAX_EVIDENCIAS = 3;
// Tres imágenes caben en el límite de cuerpo de las funciones de Vercel (4,5 MB).
const MAX_BYTES_EVIDENCIA = 1_500_000;
const MAX_DESCRIPCION = 500;

/**
 * Lectura del propio usuario; el reportador es siempre el de la sesión.
 * - ?enviados=1: viajes y personas que ya reportó (sin contenido), para deshabilitar el botón.
 * - ?reportado=ID: viajes reales que compartió con esa persona y que permiten reportar.
 */
export async function GET(request: Request) {
	const ctx = await contextoAutenticado();
	if (esRespuesta(ctx)) return ctx;

	const { searchParams } = new URL(request.url);

	if (searchParams.has("reportado")) {
		const idReportado = entero(searchParams.get("reportado"));
		if (idReportado === null) return respuestaError("Identificador de usuario inválido.", 400);
		const respuesta = await llamarBackend(
			ctx,
			`/api/reportes/viajes-compartidos?idReportador=${ctx.idUsuario}&idReportado=${idReportado}`,
		);
		return respuesta instanceof NextResponse ? respuesta : reenviarRespuesta(respuesta);
	}

	const respuesta = await llamarBackend(ctx, `/api/reportes/enviados?idReportador=${ctx.idUsuario}`);
	return respuesta instanceof NextResponse ? respuesta : reenviarRespuesta(respuesta);
}

/**
 * Crea un reporte (multipart: idViaje, idReportado, motivo, descripcion, evidencias[]).
 * El reportador sale de la sesión; la participación en el viaje la comprueba el backend.
 * La respuesta nunca incluye el contenido del reporte.
 */
export async function POST(request: Request) {
	const ctx = await contextoAutenticado();
	if (esRespuesta(ctx)) return ctx;

	let entrada: FormData;
	try {
		entrada = await request.formData();
	} catch {
		return respuestaError("El cuerpo de solicitud no es válido.", 400);
	}

	const idViaje = entero(entrada.get("idViaje"), Number.MAX_SAFE_INTEGER);
	const idReportado = entero(entrada.get("idReportado"));
	if (idViaje === null || idReportado === null) {
		return respuestaError("El viaje o la persona reportada no son válidos.", 400);
	}
	if (idReportado === ctx.idUsuario) {
		return respuestaError("No puedes reportarte a ti mismo.", 400);
	}

	const motivo = entrada.get("motivo");
	if (typeof motivo !== "string" || !MOTIVOS.includes(motivo)) {
		return respuestaError("Elige un motivo de la lista.", 400);
	}

	const descripcionCruda = entrada.get("descripcion");
	const descripcion = typeof descripcionCruda === "string" ? descripcionCruda.trim() : "";
	if (descripcion.length > MAX_DESCRIPCION) {
		return respuestaError(`La descripción no puede superar los ${MAX_DESCRIPCION} caracteres.`, 400);
	}
	if (motivo === "otro" && !descripcion) {
		return respuestaError("Describe qué ocurrió cuando el motivo es «Otro comportamiento indebido».", 400);
	}

	const evidencias = entrada.getAll("evidencias").filter((v): v is File => v instanceof File);
	if (evidencias.length > MAX_EVIDENCIAS) {
		return respuestaError(`Puedes adjuntar hasta ${MAX_EVIDENCIAS} imágenes.`, 400);
	}
	for (const archivo of evidencias) {
		if (!TIPOS_EVIDENCIA.includes(archivo.type)) {
			return respuestaError("Las evidencias deben ser imágenes JPG, PNG o WEBP.", 400);
		}
		if (archivo.size > MAX_BYTES_EVIDENCIA) {
			return respuestaError("Cada imagen puede pesar como máximo 1,5 MB.", 400);
		}
	}

	const salida = new FormData();
	salida.append("idReportador", String(ctx.idUsuario));
	salida.append("idViaje", String(idViaje));
	salida.append("idReportado", String(idReportado));
	salida.append("motivo", motivo);
	if (descripcion) salida.append("descripcion", descripcion);
	for (const archivo of evidencias) salida.append("evidencias", archivo, archivo.name);

	try {
		// Sin Content-Type: fetch lo fija con el boundary del multipart.
		const respuesta = await fetch(`${ctx.baseUrl}/api/reportes`, {
			method: "POST",
			headers: { ...ctx.headers },
			body: salida,
			cache: "no-store",
		});
		const resultado = await reenviarRespuesta(respuesta);
		if (!respuesta.ok) return resultado;

		// Solo se confirma el envío: nada del contenido ni de quién reportó.
		const datos: unknown = await resultado.json();
		return NextResponse.json(
			{
				enviado: true,
				idViaje: esRegistro(datos) ? datos.idViaje : idViaje,
				idReportado: esRegistro(datos) ? datos.idReportado : idReportado,
			},
			{ status: 201 },
		);
	} catch (error) {
		console.error("No se pudo enviar el reporte:", error);
		return respuestaError("No se pudo conectar con la API.", 502);
	}
}
