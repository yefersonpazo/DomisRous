// Escapa texto antes de ponerlo en el HTML de una ventana de SweetAlert2 (opción `html`).
// Los datos de un pedido los escribe otra persona: sin escapar, podrían inyectar HTML.

const REEMPLAZOS = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** @param {unknown} texto @returns {string} */
export function escaparHtml(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (caracter) => REEMPLAZOS[caracter]);
}
