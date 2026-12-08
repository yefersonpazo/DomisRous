// Corre en el navegador antes de que la app sea interactiva (convención de Next.js).
import { instalarFetchSinConexion } from "./src/lib/conexion";
import instalacionApp from "./src/lib/instalacionApp";

try {
  // Los fallos de red de fetch dicen "Se perdió la conexión a internet…".
  instalarFetchSinConexion(window);
} catch {
  // Si no se puede envolver, la app sigue con el fetch original.
}

try {
  // Se escucha desde el arranque: `beforeinstallprompt` puede llegar antes de
  // que se monte el botón "Instalar app".
  instalacionApp.capturar(window);
} catch {
  // Sin esto solo se pierde el botón de instalar.
}
