// Genera el secreto TOTP de un super administrador de la central de domicilios.
// Uso (desde Frontend/):  node --experimental-strip-types scripts/secreto-central.mjs correo@dominio.co
// Imprime la línea para CENTRAL_SUPERADMINS y el enlace otpauth:// para la app de autenticación.
// El secreto sale solo en tu terminal: no lo pegues en chats, tickets ni en el repositorio.
import { enlaceOtpauth, generarSecretoTotp } from "../src/lib/central/totp.ts";

const correo = process.argv[2]?.trim().toLowerCase();
if (!correo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
  console.error("Indica el correo de la cuenta administradora: node --experimental-strip-types scripts/secreto-central.mjs correo@dominio.co");
  process.exit(1);
}

const secreto = generarSecretoTotp();
console.log("\n1) Agrega esta entrada a CENTRAL_SUPERADMINS (varias cuentas se separan con coma):\n");
console.log(`   ${correo}:${secreto}\n`);
console.log("2) En tu app de autenticación (Google Authenticator, Microsoft Authenticator, Authy…)");
console.log("   agrega una cuenta con esta clave de configuración, o abre el enlace en el celular:\n");
console.log(`   Clave: ${secreto}`);
console.log(`   Enlace: ${enlaceOtpauth(secreto, correo)}\n`);
