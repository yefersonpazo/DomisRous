// Abre, renueva y bloquea la central de domicilios (ver src/lib/central/seguridadCentral.ts).
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { cabecerasIpCliente, getBackendApiConfig, obtenerIpCliente } from "../../../../src/lib/backendApi";
import { noEncontrado } from "../../../../src/lib/central/contextoCentral";
import {
  NOMBRE_COOKIE_CENTRAL,
  anotarFallo,
  auditarCentral,
  bloqueoRestante,
  evaluarAccesoCentral,
  firmarCentral,
  limpiarFallos,
  opcionesCookieCentral,
  recordarPasoUsado,
  ultimoPasoUsado,
} from "../../../../src/lib/central/seguridadCentral";
import { verificarTotp } from "../../../../src/lib/central/totp";

export const runtime = "nodejs";

const ERROR_CREDENCIALES = "La contraseña o el código de verificación no son correctos.";

function estadoPublico(expira: number, maximo: number) {
  return { abierta: true, expira: expira * 1000, maximo: maximo * 1000 };
}

/** Estado de la central para la sesión actual. */
export async function GET() {
  const acceso = await evaluarAccesoCentral();
  if (acceso.estado === "denegado") return noEncontrado();
  if (acceso.estado === "bloqueada") return NextResponse.json({ abierta: false });
  return NextResponse.json(estadoPublico(acceso.central.expira, acceso.central.maximo));
}

/** ¿La contraseña es la de la cuenta de la sesión? Se pregunta al backend, que aplica su propio límite. */
async function contrasenaCorrecta(request: Request, correo: string, id: string, contrasena: string) {
  const config = getBackendApiConfig();
  if (!config) return "error" as const;
  try {
    const respuesta = await fetch(`${config.baseUrl}/api/Usuarios/Login`, {
      method: "POST",
      headers: { ...config.headers, ...cabecerasIpCliente(request), "Content-Type": "application/json" },
      body: JSON.stringify({ Correo: correo, Contrasena: contrasena }),
      cache: "no-store",
    });
    if (respuesta.status === 429) return "limitado" as const;
    if (!respuesta.ok) return respuesta.status === 401 ? ("no" as const) : ("error" as const);
    const datos = (await respuesta.json().catch(() => null)) as Record<string, unknown> | null;
    const idApi = datos?.idPersonas ?? datos?.IdPersonas;
    return String(idApi) === id ? ("si" as const) : ("no" as const);
  } catch {
    return "error" as const;
  }
}

/** Verificación reforzada: {contrasena, codigo}. Abre la central por 15 minutos renovables. */
export async function POST(request: Request) {
  const acceso = await evaluarAccesoCentral();
  if (acceso.estado === "denegado") {
    auditarCentral("acceso_denegado", { ip: obtenerIpCliente(request) });
    return noEncontrado();
  }
  const { sesion, tokenSesion, superAdmin } = acceso;
  const ip = obtenerIpCliente(request) ?? "desconocida";
  const claves = [`u:${sesion.id}`, `ip:${ip}`];

  const espera = Math.max(...claves.map((clave) => bloqueoRestante(clave)));
  if (espera > 0) {
    auditarCentral("intento_bloqueado", { id: sesion.id, ip });
    return NextResponse.json(
      { error: `Demasiados intentos fallidos. Espera ${Math.ceil(espera / 60000)} minuto(s).` },
      { status: 429, headers: { "Retry-After": String(Math.ceil(espera / 1000)) } },
    );
  }

  let cuerpo: Record<string, unknown>;
  try {
    const leido: unknown = await request.json();
    cuerpo = typeof leido === "object" && leido !== null ? (leido as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ error: "Los datos enviados no son válidos." }, { status: 400 });
  }
  const contrasena = typeof cuerpo.contrasena === "string" ? cuerpo.contrasena : "";
  const codigo = typeof cuerpo.codigo === "string" ? cuerpo.codigo : "";
  if (!contrasena || contrasena.length > 200 || !/^\s*\d{3}\s?\d{3}\s*$/.test(codigo)) {
    return NextResponse.json({ error: "Escribe tu contraseña y el código de 6 dígitos." }, { status: 400 });
  }

  // Se comprueban las dos cosas siempre y el error no dice cuál falló.
  const paso = verificarTotp(superAdmin.secretoTotp, codigo, Date.now(), ultimoPasoUsado(sesion.id));
  const clave = await contrasenaCorrecta(request, sesion.correo, sesion.id, contrasena);
  if (clave === "limitado") {
    auditarCentral("contrasena_limitada_backend", { id: sesion.id, ip });
    return NextResponse.json({ error: "Demasiados intentos fallidos. Espera unos minutos." }, { status: 429 });
  }
  if (clave === "error") {
    return NextResponse.json({ error: "No se pudo verificar la contraseña. Inténtalo de nuevo." }, { status: 502 });
  }
  if (clave !== "si" || paso === null) {
    claves.forEach((c) => anotarFallo(c));
    auditarCentral("verificacion_fallida", { id: sesion.id, ip, contrasena: clave === "si", codigo: paso !== null });
    return NextResponse.json({ error: ERROR_CREDENCIALES }, { status: 401 });
  }

  claves.forEach((c) => limpiarFallos(c));
  recordarPasoUsado(sesion.id, paso);
  const { token, sesion: central } = await firmarCentral(sesion.id, tokenSesion, Math.floor(Date.now() / 1000));
  (await cookies()).set(NOMBRE_COOKIE_CENTRAL, token, opcionesCookieCentral(central.expira));
  auditarCentral("central_abierta", { id: sesion.id, ip });
  return NextResponse.json(estadoPublico(central.expira, central.maximo));
}

/** Latido: renueva los 15 minutos mientras haya actividad (sin pasar del máximo de 8 h). */
export async function PUT() {
  const acceso = await evaluarAccesoCentral();
  if (acceso.estado === "denegado") return noEncontrado();
  if (acceso.estado === "bloqueada") return NextResponse.json({ abierta: false }, { status: 401 });
  const { token, sesion: central } = await firmarCentral(acceso.sesion.id, acceso.tokenSesion, acceso.central.inicio);
  (await cookies()).set(NOMBRE_COOKIE_CENTRAL, token, opcionesCookieCentral(central.expira));
  return NextResponse.json(estadoPublico(central.expira, central.maximo));
}

/** Bloquea la central (botón «Bloquear», inactividad o cierre de sesión). */
export async function DELETE(request: Request) {
  const acceso = await evaluarAccesoCentral();
  (await cookies()).delete(NOMBRE_COOKIE_CENTRAL);
  if (acceso.estado !== "denegado") auditarCentral("central_bloqueada", { id: acceso.sesion.id, ip: obtenerIpCliente(request) });
  return NextResponse.json({ abierta: false });
}
