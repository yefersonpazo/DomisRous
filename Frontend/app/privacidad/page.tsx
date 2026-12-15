// Expone la política de privacidad en una ruta pública.
import type { Metadata } from "next";
import PrivacidadView from "../../src/features/legal/components/PrivacidadView";

export const metadata: Metadata = {
  title: "Política de privacidad | DomisRous",
};

/**
 * Renderiza la página pública con la política de privacidad.
 * @returns Documento legal de privacidad de DomisRous.
 */
export default function PrivacidadPage() {
  return <PrivacidadView />;
}
