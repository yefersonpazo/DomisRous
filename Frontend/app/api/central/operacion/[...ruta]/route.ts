// Operación de la central de domicilios: pedidos, repartidores, clientes, comercios, cupones,
// reclamos, notificaciones, bitácora y documentos. Exige la central abierta (404 a quien no es
// super administrador, 401 si está bloqueada); el idAdmin lo pone este proxy y el backend vuelve
// a comprobar en cada llamada que sea administrador.
import { NextResponse } from "next/server";
import { contextoCentral } from "../../../../../src/lib/central/contextoCentral";
import { crearProxyListaBlanca } from "../../../../../src/lib/proxyListaBlanca";
import { type ContextoUsuario, reenviarRespuesta, respuestaError } from "../../../../../src/lib/proxyUsuario";

export const runtime = "nodejs";

const ID = String.raw`[1-9]\d{0,17}`;
const LISTAS = "(clientes|comercios|cupones)";

const CAMPOS_DOCUMENTO = [
	"foto_perfil",
	"foto_frontal",
	"foto_lateral",
	"foto_placa",
	"foto_licencia",
	"doc_soat",
	"doc_tecnomecanica",
];
const TIPOS_IMAGEN = ["image/jpeg", "image/png", "image/webp"];
// Cabe en el límite de cuerpo de las funciones de Vercel (4,5 MB).
const MAX_BYTES_DOCUMENTO = 4_000_000;

/** Sube un documento de un repartidor (multipart: campo, archivo) al bucket privado. */
async function subirDocumento(ctx: ContextoUsuario, ruta: string, request: Request): Promise<NextResponse> {
	let entrada: FormData;
	try {
		entrada = await request.formData();
	} catch {
		return respuestaError("El cuerpo de solicitud no es válido.", 400);
	}

	const campo = entrada.get("campo");
	if (typeof campo !== "string" || !CAMPOS_DOCUMENTO.includes(campo)) {
		return respuestaError("Documento no válido.", 400);
	}
	const archivo = entrada.get("archivo");
	if (!(archivo instanceof File) || archivo.size === 0) {
		return respuestaError("Elige un archivo.", 400);
	}
	const esPdf = campo.startsWith("doc_");
	if (esPdf ? archivo.type !== "application/pdf" : !TIPOS_IMAGEN.includes(archivo.type)) {
		return respuestaError(esPdf ? "Este documento debe ser un PDF." : "La foto debe ser JPG, PNG o WEBP.", 400);
	}
	if (archivo.size > MAX_BYTES_DOCUMENTO) {
		return respuestaError("El archivo puede pesar como máximo 4 MB.", 400);
	}

	const salida = new FormData();
	salida.append("idAdmin", String(ctx.idUsuario));
	salida.append("campo", campo);
	salida.append("archivo", archivo, archivo.name.slice(0, 120) || campo);

	try {
		// Sin Content-Type: fetch lo fija con el boundary del multipart.
		const respuesta = await fetch(`${ctx.baseUrl}/api/central/${ruta}`, {
			method: "POST",
			headers: { ...ctx.headers },
			body: salida,
			cache: "no-store",
		});
		return reenviarRespuesta(respuesta);
	} catch (error) {
		console.error("No se pudo subir el documento:", error);
		return respuestaError("No se pudo conectar con la API.", 502);
	}
}

export const { GET, POST, PUT, DELETE } = crearProxyListaBlanca({
	prefijoBackend: "/api/central",
	campoActor: "idAdmin",
	contexto: contextoCentral,
	reglas: [
		{ metodo: "GET", patron: /^(estado|pedidos)$/ },
		{ metodo: "POST", patron: /^(pedidos|repartidores|reclamos|notificaciones|bitacora)$/ },
		{ metodo: "POST", patron: new RegExp(`^pedidos/${ID}/(asignar|accion)$`) },
		{ metodo: "PUT", patron: new RegExp(`^pedidos/${ID}/operacion$`) },

		{ metodo: "PUT", patron: new RegExp(`^repartidores/${ID}(/disponibilidad)?$`) },
		{ metodo: "DELETE", patron: new RegExp(`^repartidores/${ID}$`) },
		{ metodo: "GET", patron: new RegExp(`^repartidores/${ID}/documentos$`) },
		{ metodo: "POST", patron: new RegExp(`^repartidores/${ID}/documentos$`), manejar: subirDocumento },
		{ metodo: "DELETE", patron: new RegExp(`^repartidores/${ID}/documentos/(${CAMPOS_DOCUMENTO.join("|")})$`) },

		{ metodo: "POST", patron: new RegExp(`^${LISTAS}$`) },
		{ metodo: "PUT", patron: new RegExp(`^${LISTAS}/${ID}$`) },
		{ metodo: "DELETE", patron: new RegExp(`^${LISTAS}/${ID}$`) },
		{ metodo: "PUT", patron: new RegExp(`^reclamos/${ID}$`) },
	],
});
