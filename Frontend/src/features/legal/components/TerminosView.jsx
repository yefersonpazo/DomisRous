// Muestra los Términos y Condiciones de DomisRous.
import { SECCIONES_TERMINOS } from "../constants/terminos";
import DocumentoLegal from "./DocumentoLegal";

/**
 * Página pública con los términos y condiciones.
 * @returns Documento legal de términos.
 */
export default function TerminosView() {
  return (
    <DocumentoLegal
      titulo="Términos y condiciones"
      secciones={SECCIONES_TERMINOS}
    />
  );
}
