import { NextResponse } from "next/server";
import {
	contextoAutenticado,
	esRegistro,
	esRespuesta,
	llamarBackend,
} from "../../../../src/lib/proxyUsuario";

export const runtime = "nodejs";

/**
 * ¿El usuario de la sesión es administrador? Solo sirve para mostrar u ocultar la sección;
 * la autorización real la repite el backend en cada ruta de administración. Ante cualquier
 * fallo responde false: nunca se revela nada más.
 */
export async function GET() {
	const ctx = await contextoAutenticado();
	if (esRespuesta(ctx)) return ctx;

	const respuesta = await llamarBackend(ctx, `/api/admin/yo/${ctx.idUsuario}`);
	if (respuesta instanceof NextResponse || !respuesta.ok) {
		return NextResponse.json({ esAdministrador: false });
	}
	const datos: unknown = await respuesta.json().catch(() => null);
	return NextResponse.json({ esAdministrador: esRegistro(datos) && datos.esAdministrador === true });
}
