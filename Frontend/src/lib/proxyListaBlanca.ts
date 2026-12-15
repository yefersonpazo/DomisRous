// Proxy de rutas comodín con lista blanca: solo se reenvían al backend las combinaciones de método y
// ruta declaradas, y el identificador de quien actúa (usuario o administrador) se toma siempre de
// la sesión: en la consulta para GET y DELETE, en el cuerpo JSON para POST y PUT. Lo que mande el
// navegador con ese nombre se descarta.
import { NextResponse } from "next/server";
import {
	type ContextoUsuario,
	type Registro,
	esRegistro,
	esRespuesta,
	llamarBackend,
	reenviarRespuesta,
	respuestaError,
} from "./proxyUsuario";

export type Metodo = "GET" | "POST" | "PUT" | "DELETE";

/** Una ruta permitida: método y patrón de la ruta relativa (sin barra inicial). */
export type ReglaProxy = {
	metodo: Metodo;
	patron: RegExp;
	/** Atiende la petición por su cuenta (p. ej. multipart) en lugar del reenvío JSON. */
	manejar?: (ctx: ContextoUsuario, ruta: string, request: Request) => Promise<NextResponse>;
};

export type OpcionesProxy = {
	/** Prefijo de la API del backend, p. ej. "/api/pedidos". */
	prefijoBackend: string;
	/** Nombre del campo con el id de quien actúa: "idUsuario" o "idAdmin". */
	campoActor: string;
	contexto: () => Promise<ContextoUsuario | NextResponse>;
	reglas: ReglaProxy[];
};

const MAX_BYTES_JSON = 64 * 1024;
const SEGMENTO = /^[a-z0-9_-]{1,40}$/;

type ParamsRuta = { params: Promise<{ ruta?: string[] }> };

/** Une los segmentos validando cada uno (sin «..», barras codificadas ni caracteres raros). */
export function unirRuta(segmentos: string[] | undefined): string | null {
	const lista = segmentos ?? [];
	if (lista.length > 6 || lista.some((s) => !SEGMENTO.test(s))) return null;
	return lista.join("/");
}

/** Cuerpo JSON como objeto; vacío equivale a {}. */
async function leerCuerpo(request: Request): Promise<Registro | NextResponse> {
	let texto: string;
	try {
		texto = await request.text();
	} catch {
		return respuestaError("Los datos enviados no son válidos.", 400);
	}
	if (texto.length > MAX_BYTES_JSON) return respuestaError("Los datos enviados son demasiado grandes.", 413);
	if (!texto.trim()) return {};
	try {
		const cuerpo: unknown = JSON.parse(texto);
		return esRegistro(cuerpo) ? cuerpo : respuestaError("Los datos enviados no son válidos.", 400);
	} catch {
		return respuestaError("Los datos enviados no son válidos.", 400);
	}
}

/** Crea los manejadores GET, POST, PUT y DELETE de una ruta comodín `[...ruta]` o `[[...ruta]]`. */
export function crearProxyListaBlanca({ prefijoBackend, campoActor, contexto, reglas }: OpcionesProxy) {
	function manejador(metodo: Metodo) {
		return async (request: Request, { params }: ParamsRuta): Promise<NextResponse> => {
			const ruta = unirRuta((await params).ruta);
			const regla = ruta === null ? undefined : reglas.find((r) => r.metodo === metodo && r.patron.test(ruta));
			// Misma respuesta para lo que no existe y para lo no permitido.
			if (ruta === null || !regla) return respuestaError("No encontrado.", 404);

			const ctx = await contexto();
			if (esRespuesta(ctx)) return ctx;
			if (regla.manejar) return regla.manejar(ctx, ruta, request);

			const destino = `${prefijoBackend}${ruta ? `/${ruta}` : ""}`;
			let respuesta: Response | NextResponse;
			if (metodo === "GET" || metodo === "DELETE") {
				respuesta = await llamarBackend(ctx, `${destino}?${campoActor}=${ctx.idUsuario}`, metodo);
			} else {
				const cuerpo = await leerCuerpo(request);
				if (esRespuesta(cuerpo)) return cuerpo;
				respuesta = await llamarBackend(ctx, destino, metodo, { ...cuerpo, [campoActor]: ctx.idUsuario });
			}
			return respuesta instanceof NextResponse ? respuesta : reenviarRespuesta(respuesta);
		};
	}

	return { GET: manejador("GET"), POST: manejador("POST"), PUT: manejador("PUT"), DELETE: manejador("DELETE") };
}
