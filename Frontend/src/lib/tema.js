// Tema de color (claro u oscuro) elegido en Configuración > Apariencia.
// La preferencia vive en localStorage de este dispositivo; el script de
// SCRIPT_TEMA_INICIAL la aplica en <head> antes de pintar para que no parpadee.

export const CLAVE_TEMA = "domisrous:tema";

/** "sistema" sigue la configuración del dispositivo (prefers-color-scheme). */
export const PREFERENCIAS_TEMA = ["claro", "oscuro", "sistema"];
export const PREFERENCIA_POR_DEFECTO = "claro";

/** Color de la barra del sistema (meta theme-color) en cada tema. */
export const COLOR_BARRA = { claro: "#c2410c", oscuro: "#0f0d0c" };

const CONSULTA_OSCURO = "(prefers-color-scheme: dark)";

/**
 * Devuelve una preferencia válida.
 * @param {unknown} valor Valor leído del almacenamiento.
 * @returns {"claro" | "oscuro" | "sistema"}
 */
export function normalizarPreferencia(valor) {
  return PREFERENCIAS_TEMA.includes(valor) ? valor : PREFERENCIA_POR_DEFECTO;
}

/**
 * Tema que se ve según la preferencia.
 * @param {string} preferencia Preferencia guardada.
 * @param {boolean} sistemaOscuro Si el dispositivo está en modo oscuro.
 * @returns {"claro" | "oscuro"}
 */
export function resolverTema(preferencia, sistemaOscuro) {
  const valida = normalizarPreferencia(preferencia);
  if (valida === "sistema") return sistemaOscuro ? "oscuro" : "claro";
  return valida;
}

/**
 * Lee la preferencia guardada (o la de por defecto si no hay almacenamiento).
 * @param {Storage | undefined} [almacen] localStorage.
 * @returns {"claro" | "oscuro" | "sistema"}
 */
export function leerPreferencia(almacen = globalThis.localStorage) {
  try {
    return normalizarPreferencia(almacen?.getItem(CLAVE_TEMA));
  } catch {
    return PREFERENCIA_POR_DEFECTO;
  }
}

/**
 * Indica si el dispositivo prefiere el modo oscuro.
 * @param {Window | undefined} [ventana] Ventana del navegador.
 * @returns {boolean}
 */
export function sistemaPrefiereOscuro(ventana = globalThis.window) {
  try {
    return ventana?.matchMedia?.(CONSULTA_OSCURO)?.matches === true;
  } catch {
    return false;
  }
}

/**
 * Marca el documento con el tema: `data-tema` para los estilos propios y
 * `data-bs-theme` para Bootstrap, además de `color-scheme` (barras de
 * desplazamiento y controles nativos) y el color de la barra del sistema.
 * @param {"claro" | "oscuro"} tema Tema que se debe ver.
 * @param {Document} [documento] Documento a marcar.
 * @returns {void}
 */
export function aplicarTema(tema, documento = globalThis.document) {
  const raiz = documento?.documentElement;
  if (!raiz) return;
  const oscuro = tema === "oscuro";
  raiz.setAttribute("data-tema", oscuro ? "oscuro" : "claro");
  raiz.setAttribute("data-bs-theme", oscuro ? "dark" : "light");
  raiz.style.colorScheme = oscuro ? "dark" : "light";
  const meta = documento.querySelector?.('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", oscuro ? COLOR_BARRA.oscuro : COLOR_BARRA.claro);
}

/**
 * Script en línea para <head>: misma lógica que leerPreferencia + resolverTema
 * + aplicarTema, en JavaScript sencillo porque corre antes que la app.
 */
export const SCRIPT_TEMA_INICIAL = `(function(){try{var p=localStorage.getItem(${JSON.stringify(
  CLAVE_TEMA,
)});if(${JSON.stringify(PREFERENCIAS_TEMA)}.indexOf(p)<0)p=${JSON.stringify(
  PREFERENCIA_POR_DEFECTO,
)};var o=p==="oscuro"||(p==="sistema"&&window.matchMedia&&window.matchMedia(${JSON.stringify(
  CONSULTA_OSCURO,
)}).matches);var r=document.documentElement;r.setAttribute("data-tema",o?"oscuro":"claro");r.setAttribute("data-bs-theme",o?"dark":"light");r.style.colorScheme=o?"dark":"light";var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",o?${JSON.stringify(
  COLOR_BARRA.oscuro,
)}:${JSON.stringify(COLOR_BARRA.claro)});}catch(e){}})();`;

/**
 * Almacén para useSyncExternalStore: la preferencia guardada y si el sistema
 * está en oscuro. Avisa al cambiar desde esta pestaña, desde otra (evento
 * storage) o al cambiar el modo del dispositivo.
 * @param {Window} [ventana] Ventana del navegador.
 */
export function crearAlmacenTema(ventana = globalThis.window) {
  const oyentes = new Set();
  let instantanea = null;

  function calcular() {
    const preferencia = leerPreferencia(ventana?.localStorage);
    const sistemaOscuro = sistemaPrefiereOscuro(ventana);
    const tema = resolverTema(preferencia, sistemaOscuro);
    if (
      !instantanea ||
      instantanea.preferencia !== preferencia ||
      instantanea.tema !== tema
    ) {
      instantanea = { preferencia, tema };
    }
    return instantanea;
  }

  function avisar() {
    calcular();
    for (const oyente of oyentes) oyente();
  }

  function alCambiarAlmacen(evento) {
    if (evento.key === null || evento.key === CLAVE_TEMA) avisar();
  }

  function suscribir(oyente) {
    oyentes.add(oyente);
    if (oyentes.size === 1 && ventana) {
      ventana.addEventListener?.("storage", alCambiarAlmacen);
      ventana.matchMedia?.(CONSULTA_OSCURO)?.addEventListener?.("change", avisar);
    }
    return () => {
      oyentes.delete(oyente);
      if (oyentes.size === 0 && ventana) {
        ventana.removeEventListener?.("storage", alCambiarAlmacen);
        ventana.matchMedia?.(CONSULTA_OSCURO)?.removeEventListener?.("change", avisar);
      }
    };
  }

  /**
   * Guarda la preferencia en este dispositivo y avisa.
   * @param {string} preferencia "claro", "oscuro" o "sistema".
   */
  function guardar(preferencia) {
    const valida = normalizarPreferencia(preferencia);
    try {
      ventana?.localStorage?.setItem(CLAVE_TEMA, valida);
    } catch {
      // Sin almacenamiento el cambio dura hasta recargar.
      instantanea = { preferencia: valida, tema: resolverTema(valida, sistemaPrefiereOscuro(ventana)) };
      for (const oyente of oyentes) oyente();
      return;
    }
    avisar();
  }

  return {
    suscribir,
    obtener: () => instantanea ?? calcular(),
    guardar,
  };
}
