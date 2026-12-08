// Estado de instalación de la PWA: guarda el evento `beforeinstallprompt` de
// Chrome/Edge/Samsung Internet (que llega una sola vez, a veces antes de que
// React monte) y detecta iPhone/iPad, donde solo se instala desde Compartir.

/**
 * Estados posibles:
 * - "nativa": el navegador permite abrir su ventana de instalación.
 * - "ios": iPhone/iPad sin instalar; hay que mostrar los pasos de Safari.
 * - "instalada": la app ya corre instalada (display-mode standalone).
 * - "no-disponible": el navegador no ofrece instalar (o aún no lo dijo).
 * @typedef {"nativa" | "ios" | "instalada" | "no-disponible"} EstadoInstalacion
 */

/**
 * Indica si el dispositivo es iPhone, iPod o iPad (el iPad moderno se
 * presenta como Mac, pero tiene pantalla táctil).
 * @param {Navigator | undefined} nav Navigator del navegador.
 * @returns {boolean}
 */
export function esDispositivoIos(nav) {
  if (!nav) return false;
  const agente = String(nav.userAgent || "");
  if (/iPad|iPhone|iPod/.test(agente)) return true;
  return nav.platform === "MacIntel" && Number(nav.maxTouchPoints) > 1;
}

/**
 * Indica si la página ya corre como app instalada.
 * @param {Window} ventana Ventana del navegador.
 * @returns {boolean}
 */
export function enModoApp(ventana) {
  const standalone = ventana.matchMedia?.("(display-mode: standalone)")?.matches === true;
  return standalone || ventana.navigator?.standalone === true;
}

/**
 * Crea un almacén de instalación independiente (uno por ventana; las pruebas
 * crean el suyo).
 * @returns {{
 *   capturar: (ventana: Window) => void,
 *   suscribir: (oyente: () => void) => () => void,
 *   estado: () => EstadoInstalacion,
 *   abrirInstalacionNativa: () => Promise<"accepted" | "dismissed" | "no-disponible">,
 * }}
 */
export function crearInstalacionApp() {
  let capturando = false;
  let evento = null;
  let instalada = false;
  let ios = false;
  /** @type {EstadoInstalacion} */
  let instantanea = "no-disponible";
  const oyentes = new Set();

  function calcular() {
    if (instalada) return "instalada";
    if (evento) return "nativa";
    if (ios) return "ios";
    return "no-disponible";
  }

  function notificar() {
    const nuevo = calcular();
    if (nuevo === instantanea) return;
    instantanea = nuevo;
    for (const oyente of oyentes) oyente();
  }

  function capturar(ventana) {
    if (capturando || !ventana) return;
    capturando = true;
    ios = esDispositivoIos(ventana.navigator);
    instalada = enModoApp(ventana);

    // Sin preventDefault: si Chrome quiere mostrar su propio aviso, lo muestra.
    ventana.addEventListener("beforeinstallprompt", (e) => {
      evento = e;
      notificar();
    });
    ventana.addEventListener("appinstalled", () => {
      instalada = true;
      evento = null;
      notificar();
    });
    ventana.matchMedia?.("(display-mode: standalone)")?.addEventListener?.("change", (cambio) => {
      instalada = cambio.matches || ventana.navigator?.standalone === true;
      notificar();
    });
    notificar();
  }

  function suscribir(oyente) {
    oyentes.add(oyente);
    return () => oyentes.delete(oyente);
  }

  async function abrirInstalacionNativa() {
    const actual = evento;
    if (!actual) return "no-disponible";
    // El evento solo sirve una vez; si el usuario lo descarta, el navegador
    // puede volver a enviar otro más adelante.
    evento = null;
    notificar();
    await actual.prompt();
    const eleccion = await actual.userChoice;
    return eleccion?.outcome === "accepted" ? "accepted" : "dismissed";
  }

  return { capturar, suscribir, estado: () => instantanea, abrirInstalacionNativa };
}

// Almacén de la página. instrumentation-client.ts llama a capturar(window).
const instalacionApp = crearInstalacionApp();
export default instalacionApp;
