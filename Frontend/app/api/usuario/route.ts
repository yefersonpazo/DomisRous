import { NextResponse } from "next/server";
import { obtenerSesionActual } from "../../../src/lib/auth";
import { getBackendApiConfig, mensajeErrorSeguro } from "../../../src/lib/backendApi";

export const runtime = "nodejs";

type Registro = Record<string, unknown>;

function esRegistro(valor: unknown): valor is Registro {
	return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function obtenerCampo(registro: Registro, ...nombres: string[]): unknown {
	for (const nombre of nombres) {
		if (registro[nombre] !== undefined) {
			return registro[nombre];
		}
	}
	return undefined;
}

async function responderErrorApi(respuesta: Response, mensaje: string) {
	const detalle = await respuesta.text();
	let error = detalle || mensaje;
	try {
		const resultado: unknown = JSON.parse(detalle);
		if (esRegistro(resultado)) {
			const detalleApi = obtenerCampo(resultado, "error", "detail", "title");
			if (typeof detalleApi === "string" && detalleApi) {
				error = detalleApi;
			}
		}
	} catch {
		// El backend puede responder texto plano.
	}
	return NextResponse.json(
		{ error: mensajeErrorSeguro(respuesta.status, error, mensaje) },
		{ status: respuesta.status },
	);
}

export async function GET() {
	const sesion = await obtenerSesionActual();
	if (!sesion) {
		return NextResponse.json({ error: "Debes iniciar sesión." }, { status: 401 });
	}

	// Si el backend no responde, la sesión basta para mostrar el nombre (sin foto).
	const soloSesion = () =>
		NextResponse.json({ nombre: sesion.nombre, fotoUrl: null, descripcion: "", ocupacion: "", cedula: "" });

	const config = getBackendApiConfig();
	if (!config) {
		if (sesion.nombre) return soloSesion();
		return NextResponse.json(
			{ error: "Falta configurar VITE_API_URL o INTERNAL_API_KEY." },
			{ status: 500 },
		);
	}

	try {
		const respuesta = await fetch(`${config.baseUrl}/api/Usuarios/${encodeURIComponent(sesion.id)}`, {
			headers: config.headers,
			cache: "no-store",
		});

		if (!respuesta.ok) {
			if (sesion.nombre) return soloSesion();
			return responderErrorApi(respuesta, "No se pudo consultar la información del usuario.");
		}

		const usuarioApi: unknown = await respuesta.json();
		if (!esRegistro(usuarioApi)) {
			return NextResponse.json(
				{ error: "La respuesta de la API de usuarios no es válida." },
				{ status: 502 },
			);
		}

		const nombre = sesion.nombre || [
			obtenerCampo(usuarioApi, "primerNombre", "PrimerNombre"),
			obtenerCampo(usuarioApi, "segundoNombre", "SegundoNombre"),
			obtenerCampo(usuarioApi, "primerApellido", "PrimerApellido"),
			obtenerCampo(usuarioApi, "segundoApellido", "SegundoApellido"),
		]
			.filter((parte): parte is string => typeof parte === "string" && parte.trim() !== "")
			.map((parte) => parte.trim())
			.join(" ");

		if (!nombre) {
			return NextResponse.json(
				{ error: "La API no devolvió el nombre del usuario." },
				{ status: 502 },
			);
		}

		return NextResponse.json({
			nombre,
			fotoUrl: obtenerCampo(usuarioApi, "fotoPerfil", "FotoPerfil", "fotoUrl", "FotoUrl") ?? null,
			descripcion: obtenerCampo(usuarioApi, "descripcion", "Descripcion") ?? "",
			ocupacion: obtenerCampo(usuarioApi, "ocupacion", "Ocupacion") ?? "",
			cedula: obtenerCampo(usuarioApi, "cedula", "Cedula") ?? "",
		});
	} catch (error) {
		console.error("No se pudo conectar con el backend para obtener el usuario:", error);
		if (sesion.nombre) return soloSesion();
		return NextResponse.json(
			{ error: "No se pudo conectar con la API de usuarios." },
			{ status: 502 },
		);
	}
}