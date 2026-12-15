// Expone los términos y condiciones en una ruta pública.
import type { Metadata } from "next";
import TerminosView from "../../src/features/legal/components/TerminosView";

export const metadata: Metadata = {
  title: "Términos y condiciones | DomisRous",
};

/**
 * Renderiza la página pública con los términos y la autorización de datos.
 * @returns Documento legal de DomisRous.
 */
export default function TerminosPage() {
  return <TerminosView />;
}
