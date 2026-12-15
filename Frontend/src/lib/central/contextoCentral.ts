// Contexto de las rutas /api/central/*: solo responde si la central está abierta.
import { NextResponse } from "next/server";
import { getBackendApiConfig } from "../backendApi";
import type { ContextoUsuario } from "../proxyUsuario";
import { evaluarAccesoCentral } from "./seguridadCentral";

/** 404 idéntico al de una ruta que no existe: a quien no es super administrador no se le revela nada. */
export function noEncontrado() {
  return NextResponse.json({ error: "No encontrado." }, { status: 404 });
}

export function centralBloqueada() {
  return NextResponse.json(
    { error: "La central está bloqueada. Verifícate de nuevo para continuar.", bloqueada: true },
    { status: 401 },
  );
}

/**
 * Contexto del super administrador con la central abierta, o la respuesta de error a devolver.
 * Se usa igual que contextoAutenticado() en las rutas de proxy.
 */
export async function contextoCentral(): Promise<ContextoUsuario | NextResponse> {
  const acceso = await evaluarAccesoCentral();
  if (acceso.estado === "denegado") return noEncontrado();
  if (acceso.estado === "bloqueada") return centralBloqueada();
  const config = getBackendApiConfig();
  if (!config) return NextResponse.json({ error: "Falta configurar VITE_API_URL o INTERNAL_API_KEY." }, { status: 500 });
  return { idUsuario: Number(acceso.sesion.id), baseUrl: config.baseUrl, headers: config.headers };
}
