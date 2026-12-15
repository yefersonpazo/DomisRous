// Expone si se puede ofrecer "Instalar app" y la acción del botón.
import { useCallback, useSyncExternalStore } from "react";
import Swal from "sweetalert2";
import instalacionApp from "../lib/instalacionApp";

// En el servidor (y al hidratar) no se muestra el botón.
const estadoServidor = () => "no-disponible";

// Texto fijo, sin datos del usuario.
const PASOS_IOS = `
  <ol style="text-align:left;margin:0 auto;max-width:300px;padding-left:1.2rem;line-height:1.6">
    <li>Abre DomisRous en <strong>Safari</strong>.</li>
    <li>Toca <strong>Compartir</strong> <i class="bi bi-box-arrow-up" aria-hidden="true"></i>
      (abajo o arriba de la pantalla).</li>
    <li>Baja en la lista y toca <strong>Agregar a inicio</strong>.</li>
    <li>Confirma con <strong>Agregar</strong>.</li>
  </ol>`;

/**
 * Estado del botón de instalación.
 * @returns {{ disponible: boolean, instalar: () => Promise<void> }}
 */
export default function useInstalacionApp() {
  const estado = useSyncExternalStore(
    instalacionApp.suscribir,
    instalacionApp.estado,
    estadoServidor,
  );

  const instalar = useCallback(async () => {
    if (instalacionApp.estado() === "nativa") {
      try {
        await instalacionApp.abrirInstalacionNativa();
      } catch (error) {
        console.error("No se pudo abrir la instalación de la app:", error);
      }
      return;
    }
    if (instalacionApp.estado() === "ios") {
      await Swal.fire({
        title: "Instalar DomisRous",
        html: PASOS_IOS,
        icon: "info",
        confirmButtonText: "Entendido",
      });
    }
  }, []);

  return { disponible: estado === "nativa" || estado === "ios", instalar };
}
