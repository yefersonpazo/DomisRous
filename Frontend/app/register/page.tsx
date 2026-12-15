// Expone la pantalla de registro en su ruta pública.
import type { Metadata } from "next";
import Register from "../../src/features/register/components/Register";

export const metadata: Metadata = {
  title: "Crear cuenta | DomisRous",
};

/**
 * Renderiza la página pública de creación de cuenta.
 * @returns Página de registro.
 */
export default function RegisterPage() {
  return <Register />;
}
