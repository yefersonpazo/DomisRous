// Códigos de un solo uso basados en tiempo (TOTP, RFC 6238), los de Google Authenticator,
// Microsoft Authenticator, Authy o 1Password. Solo se usan en el servidor.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const ALFABETO_BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const PERIODO_TOTP_SEGUNDOS = 30;
export const DIGITOS_TOTP = 6;
/** 160 bits, lo que recomienda el RFC 4226 para HMAC-SHA1. */
export const LONGITUD_MINIMA_SECRETO_BASE32 = 32;

/**
 * Decodifica un secreto Base32 (sin relleno; admite espacios y minúsculas).
 * @returns Los bytes, o null si el texto no es Base32 válido.
 */
export function decodificarBase32(texto: string): Buffer | null {
  const limpio = String(texto ?? "")
    .replace(/[\s=]/g, "")
    .toUpperCase();
  if (!limpio || /[^A-Z2-7]/.test(limpio)) return null;
  let bits = 0;
  let valor = 0;
  const bytes: number[] = [];
  for (const caracter of limpio) {
    valor = (valor << 5) | ALFABETO_BASE32.indexOf(caracter);
    bits += 5;
    if (bits >= 8) {
      bytes.push((valor >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** Codifica bytes en Base32 sin relleno. */
export function codificarBase32(bytes: Uint8Array): string {
  let bits = 0;
  let valor = 0;
  let salida = "";
  for (const byte of bytes) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      salida += ALFABETO_BASE32[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) salida += ALFABETO_BASE32[(valor << (5 - bits)) & 31];
  return salida;
}

/** Secreto nuevo y aleatorio (Base32 de 32 caracteres = 160 bits). */
export function generarSecretoTotp(): string {
  return codificarBase32(randomBytes(20));
}

/** Paso de tiempo (ventana de 30 s) que corresponde a un instante en ms. */
export function pasoTotp(ahoraMs: number): number {
  return Math.floor(ahoraMs / 1000 / PERIODO_TOTP_SEGUNDOS);
}

/** Código de 6 dígitos para un paso concreto (RFC 4226 con HMAC-SHA1). */
export function codigoTotp(secreto: Buffer, paso: number): string {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(paso));
  const hmac = createHmac("sha1", secreto).update(contador).digest();
  const desplazamiento = hmac[hmac.length - 1] & 0x0f;
  const binario =
    ((hmac[desplazamiento] & 0x7f) << 24) |
    (hmac[desplazamiento + 1] << 16) |
    (hmac[desplazamiento + 2] << 8) |
    hmac[desplazamiento + 3];
  return String(binario % 10 ** DIGITOS_TOTP).padStart(DIGITOS_TOTP, "0");
}

/**
 * Comprueba un código admitiendo ±1 ventana (relojes desfasados hasta 30 s).
 * @param secretoBase32 Secreto compartido con la app de autenticación.
 * @param codigo Lo que escribió la persona.
 * @param ahoraMs Hora actual.
 * @param ultimoPasoUsado Último paso aceptado para esta persona: un código ya usado no vale
 *   otra vez (evita que alguien que lo vio por encima del hombro lo reutilice).
 * @returns El paso aceptado, o null si el código no es válido.
 */
export function verificarTotp(
  secretoBase32: string,
  codigo: string,
  ahoraMs: number,
  ultimoPasoUsado = -1,
): number | null {
  const secreto = decodificarBase32(secretoBase32);
  const escrito = String(codigo ?? "").replace(/\s/g, "");
  if (!secreto || secreto.length < 10 || !/^\d{6}$/.test(escrito)) return null;
  const actual = pasoTotp(ahoraMs);
  let aceptado: number | null = null;
  // Se recorren todas las ventanas siempre, para que el tiempo de respuesta no delate cuál coincidió.
  for (const paso of [actual - 1, actual, actual + 1]) {
    const esperado = Buffer.from(codigoTotp(secreto, paso));
    if (timingSafeEqual(esperado, Buffer.from(escrito)) && paso > ultimoPasoUsado) aceptado = paso;
  }
  return aceptado;
}

/** Enlace otpauth:// para registrar el secreto en una app de autenticación (o en un código QR). */
export function enlaceOtpauth(secretoBase32: string, cuenta: string, emisor = "DomisRous Central"): string {
  const etiqueta = encodeURIComponent(`${emisor}:${cuenta}`);
  const parametros = new URLSearchParams({
    secret: secretoBase32,
    issuer: emisor,
    algorithm: "SHA1",
    digits: String(DIGITOS_TOTP),
    period: String(PERIODO_TOTP_SEGUNDOS),
  });
  return `otpauth://totp/${etiqueta}?${parametros}`;
}
