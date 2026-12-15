// Muestra la Política de privacidad de DomisRous.
import { SECCIONES_PRIVACIDAD } from "../constants/privacidad";
import DocumentoLegal from "./DocumentoLegal";

/**
 * Página pública con la política de privacidad.
 * @returns Documento legal de privacidad.
 */
export default function PrivacidadView() {
  return (
    <DocumentoLegal
      titulo="Política de privacidad"
      secciones={SECCIONES_PRIVACIDAD}
    />
  );
}
