// Seguridad de la central de domicilios (solo servidor).
//
// Para entrar a la central hacen falta, a la vez:
//  1. Una sesión válida (cookie «sesion»).
//  2. Que la cuenta sea administradora en la base de datos (el backend lo comprueba en cada llamada).
//  3. Que su correo esté en CENTRAL_SUPERADMINS, una variable del servidor que no se cambia
//     desde la aplicación: ni siquiera un administrador puede darse acceso a sí mismo.
//  4. Volver a escribir la contraseña y un código de la app de autenticación (TOTP).
//  5. Una cookie de la central, corta (15 min sin actividad, 8 h como máximo), atada a la
//     sesión con la que se abrió, SameSite=Strict e inaccesible desde JavaScript.
// Si falta cualquiera de las condiciones 1 a 3, la central responde 404: no se revela que existe.
import { createHash, createHmac } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NOMBRE_COOKIE_SESION, verificarSesion, type DatosSesion } from "../auth";
import { getBackendApiConfig } from "../backendApi";
import { LONGITUD_MINIMA_SECRETO_BASE32, decodificarBase32 } from "./totp";

export const NOMBRE_COOKIE_CENTRAL = "central";
/** Sin actividad durante este tiempo, la central se bloquea. */
export const INACTIVIDAD_CENTRAL_SEGUNDOS = 15 * 60;
/** Aunque haya actividad, pasado este tiempo hay que volver a verificarse. */
export const DURACION_MAXIMA_CENTRAL_SEGUNDOS = 8 * 60 * 60;
const AUDIENCIA = "domisrous-central";
const ALGORITMO = "HS256";

// ───────── Super administradores ─────────

export type SuperAdmin = { correo: string; secretoTotp: string };

/**
 * Lee CENTRAL_SUPERADMINS: «correo:SECRETO_BASE32», separados por comas o saltos de línea.
 * Las entradas mal formadas o con un secreto corto se ignoran (y se avisa en el log).
 */
export function leerSuperAdmins(valor = process.env.CENTRAL_SUPERADMINS ?? ""): Map<string, SuperAdmin> {
  const lista = new Map<string, SuperAdmin>();
  for (const entrada of valor.split(/[,\n;]+/)) {
    const texto = entrada.trim();
    if (!texto) continue;
    const separador = texto.lastIndexOf(":");
    const correo = texto.slice(0, separador).trim().toLowerCase();
    const secreto = texto.slice(separador + 1).replace(/\s/g, "").toUpperCase();
    const bytes = decodificarBase32(secreto);
    if (separador <= 0 || !correo.includes("@") || !bytes || secreto.length < LONGITUD_MINIMA_SECRETO_BASE32) {
      console.error("[central] Entrada de CENTRAL_SUPERADMINS ignorada: debe ser correo:SECRETO_BASE32 (32+ caracteres).");
      continue;
    }
    lista.set(correo, { correo, secretoTotp: secreto });
  }
  return lista;
}

export function superAdminDe(correo: string | undefined | null): SuperAdmin | null {
  if (!correo) return null;
  return leerSuperAdmins().get(correo.trim().toLowerCase()) ?? null;
}

// ───────── Registro de auditoría ─────────

/**
 * Deja constancia en el log del servidor (Vercel lo conserva) de todo intento de acceso y de
 * las acciones sensibles. Nunca se registran contraseñas ni códigos.
 */
export function auditarCentral(evento: string, datos: Record<string, unknown> = {}) {
  console.info(`[central] ${JSON.stringify({ evento, fecha: new Date().toISOString(), ...datos })}`);
}

// ───────── Límite de intentos ─────────

const MAX_FALLOS = 5;
const VENTANA_FALLOS_MS = 15 * 60 * 1000;
const BLOQUEO_MS = 15 * 60 * 1000;
type RegistroFallos = { fallos: number[]; bloqueadoHasta: number };
const intentos = new Map<string, RegistroFallos>();
const ultimoPasoTotp = new Map<string, number>();

/**
 * Milisegundos que le quedan de bloqueo a una clave (usuario o IP), o 0 si puede intentar.
 * Vive en la memoria de la instancia: complementa el límite del backend sobre la contraseña.
 */
export function bloqueoRestante(clave: string, ahora = Date.now()): number {
  const registro = intentos.get(clave);
  return registro && registro.bloqueadoHasta > ahora ? registro.bloqueadoHasta - ahora : 0;
}

export function anotarFallo(clave: string, ahora = Date.now()) {
  const registro = intentos.get(clave) ?? { fallos: [], bloqueadoHasta: 0 };
  registro.fallos = [...registro.fallos.filter((t) => ahora - t < VENTANA_FALLOS_MS), ahora];
  if (registro.fallos.length >= MAX_FALLOS) {
    registro.bloqueadoHasta = ahora + BLOQUEO_MS;
    registro.fallos = [];
  }
  intentos.set(clave, registro);
}

export function limpiarFallos(clave: string) {
  intentos.delete(clave);
}

export function ultimoPasoUsado(idUsuario: string): number {
  return ultimoPasoTotp.get(idUsuario) ?? -1;
}

export function recordarPasoUsado(idUsuario: string, paso: number) {
  ultimoPasoTotp.set(idUsuario, paso);
}

/** Solo para pruebas. */
export function reiniciarLimites() {
  intentos.clear();
  ultimoPasoTotp.clear();
}

// ───────── Cookie de la central ─────────

function claveCentral() {
  const secreto = process.env.SESSION_SECRET;
  if (!secreto || secreto.length < 32) throw new Error("SESSION_SECRET no está configurada.");
  // Clave derivada: una cookie de sesión normal nunca sirve como cookie de la central.
  return new Uint8Array(createHmac("sha256", secreto).update("domisrous:central:v1").digest());
}

/** Huella de la cookie de sesión: la central se abre para una sesión concreta, no para la cuenta. */
export function huellaSesion(tokenSesion: string): string {
  return createHash("sha256").update(tokenSesion).digest("hex").slice(0, 32);
}

export type SesionCentral = { id: string; inicio: number; expira: number; maximo: number };

/**
 * Firma la cookie de la central.
 * @param inicio Momento (s) en que se verificó con contraseña y código; no cambia al renovar.
 */
export async function firmarCentral(id: string, tokenSesion: string, inicio: number, ahora = Math.floor(Date.now() / 1000)) {
  const maximo = inicio + DURACION_MAXIMA_CENTRAL_SEGUNDOS;
  const expira = Math.min(ahora + INACTIVIDAD_CENTRAL_SEGUNDOS, maximo);
  const token = await new SignJWT({ inicio, sid: huellaSesion(tokenSesion) })
    .setProtectedHeader({ alg: ALGORITMO })
    .setSubject(id)
    .setAudience(AUDIENCIA)
    .setIssuedAt(ahora)
    .setExpirationTime(expira)
    .sign(claveCentral());
  return { token, sesion: { id, inicio, expira, maximo } satisfies SesionCentral };
}

export async function verificarCentral(token: string, idEsperado: string, tokenSesion: string): Promise<SesionCentral | null> {
  try {
    const { payload } = await jwtVerify(token, claveCentral(), { algorithms: [ALGORITMO], audience: AUDIENCIA });
    const inicio = Number(payload.inicio);
    if (
      payload.sub !== idEsperado ||
      payload.sid !== huellaSesion(tokenSesion) ||
      !Number.isFinite(inicio) ||
      typeof payload.exp !== "number" ||
      Date.now() / 1000 > inicio + DURACION_MAXIMA_CENTRAL_SEGUNDOS
    ) {
      return null;
    }
    return { id: idEsperado, inicio, expira: payload.exp, maximo: inicio + DURACION_MAXIMA_CENTRAL_SEGUNDOS };
  } catch {
    return null;
  }
}

export function opcionesCookieCentral(expira: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge: Math.max(0, expira - Math.floor(Date.now() / 1000)),
    priority: "high" as const,
  };
}

// ───────── Evaluación del acceso ─────────

/** ¿La cuenta es administradora en la base? Se pregunta al backend en cada llamada. */
export async function esAdministradorEnBase(idUsuario: string): Promise<boolean> {
  const config = getBackendApiConfig();
  if (!config || !/^\d+$/.test(idUsuario)) return false;
  try {
    const respuesta = await fetch(`${config.baseUrl}/api/admin/yo/${idUsuario}`, {
      headers: config.headers,
      cache: "no-store",
    });
    if (!respuesta.ok) return false;
    const datos: unknown = await respuesta.json();
    return typeof datos === "object" && datos !== null && (datos as Record<string, unknown>).esAdministrador === true;
  } catch {
    return false;
  }
}

export type AccesoCentral =
  | { estado: "denegado" }
  | { estado: "bloqueada"; sesion: DatosSesion; tokenSesion: string; superAdmin: SuperAdmin }
  | { estado: "abierta"; sesion: DatosSesion; tokenSesion: string; superAdmin: SuperAdmin; central: SesionCentral };

/** Evalúa las cinco condiciones a partir de las cookies de la petición. */
export async function evaluarAccesoCentral(): Promise<AccesoCentral> {
  const almacen = await cookies();
  const tokenSesion = almacen.get(NOMBRE_COOKIE_SESION)?.value;
  const sesion = tokenSesion ? await verificarSesion(tokenSesion) : null;
  if (!sesion || !tokenSesion) return { estado: "denegado" };

  const superAdmin = superAdminDe(sesion.correo);
  if (!superAdmin) return { estado: "denegado" };
  if (!(await esAdministradorEnBase(sesion.id))) return { estado: "denegado" };

  const tokenCentral = almacen.get(NOMBRE_COOKIE_CENTRAL)?.value;
  const central = tokenCentral ? await verificarCentral(tokenCentral, sesion.id, tokenSesion) : null;
  return central
    ? { estado: "abierta", sesion, tokenSesion, superAdmin, central }
    : { estado: "bloqueada", sesion, tokenSesion, superAdmin };
}
