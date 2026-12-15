// Protege la plataforma (requiere sesión) y la renderiza.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NOMBRE_COOKIE_SESION, verificarSesion } from "../../src/lib/auth";
import AppDomicilios from "../../src/features/plataforma/components/AppDomicilios";

/**
 * Verifica la cookie de sesión y presenta la plataforma de domicilios.
 * @returns Plataforma o redirección al inicio de sesión.
 */
export default async function MenuPage() {
  const token = (await cookies()).get(NOMBRE_COOKIE_SESION)?.value;
  const sesion = token ? await verificarSesion(token) : null;

  if (!sesion) {
    redirect("/");
  }

  return <AppDomicilios usuarioActualId={sesion.id} />;
}
