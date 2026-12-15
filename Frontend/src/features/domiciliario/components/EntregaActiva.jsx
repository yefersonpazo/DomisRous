"use client";

// Entrega en curso del domiciliario: a dónde ir, a quién llamar y confirmar cada paso.
import Swal from "sweetalert2";
import { ESTADOS } from "../../pedidos/dominio/estados";
import { METODOS_PAGO, tipoDePedido } from "../../pedidos/dominio/pedido";
import { TAMANOS, pesos, totalACobrar } from "../../pedidos/dominio/tarifa";
import { nombreBarrio } from "../../pedidos/dominio/geo";
import { useAccionPedido, useConsultaPedidos } from "../../pedidos/hooks/usePedidos";
import { escaparHtml } from "../../pedidos/utils/html";
import MapaPedidoDiferido from "../../pedidos/components/MapaPedidoDiferido";
import { EstadoVacio, IconoTipo, LineaTiempo } from "../../pedidos/components/PiezasPedido";

/** Enlace para abrir la dirección en la app de mapas del celular. */
function enlaceMapa(punto) {
  const destino = `${punto.direccion}, ${nombreBarrio(punto.barrio)}, Valledupar, Cesar`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destino)}`;
}

function telefonoLegible(telefono) {
  return telefono?.replace(/^(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3") ?? "";
}

function TareaActual({ titulo, letra, punto, accion }) {
  return (
    <section className="tarea-actual" aria-labelledby="titulo-tarea">
      <span className="tarea-etiqueta">{titulo}</span>
      <div className="tarea-lugar">
        <span className={`ruta-letra${letra === "B" ? " entrega" : ""}`} aria-hidden="true">
          {letra}
        </span>
        <div>
          <h2 id="titulo-tarea">{punto.direccion}</h2>
          <span>{nombreBarrio(punto.barrio)}</span>
          {punto.referencia && <span className="ruta-referencia">{punto.referencia}</span>}
        </div>
      </div>
      <div className="tarea-contacto">
        <span>
          <i className="bi bi-person" aria-hidden="true" /> {punto.contacto}
        </span>
        <div className="tarea-botones">
          <a className="btn btn-outline-secondary btn-sm" href={`tel:+57${punto.telefono}`}>
            <i className="bi bi-telephone" aria-hidden="true" /> {telefonoLegible(punto.telefono)}
          </a>
          <a className="btn btn-outline-secondary btn-sm" href={enlaceMapa(punto)} target="_blank" rel="noopener noreferrer">
            <i className="bi bi-sign-turn-right" aria-hidden="true" /> Cómo llegar
          </a>
        </div>
      </div>
      {accion}
    </section>
  );
}

/**
 * @param {{domiciliario: {id: string}, onVerDisponibles: () => void}} props
 */
export default function EntregaActiva({ domiciliario, onVerDisponibles }) {
  const { datos: pedido, cargando } = useConsultaPedidos(`activa:${domiciliario.id}`, (s) => s.entregaActiva(domiciliario.id));
  const { ejecutar, enviando, error } = useAccionPedido();

  if (cargando && pedido === null) {
    return (
      <div className="estado-vacio" role="status">
        <span className="spinner-border text-primary" aria-hidden="true" />
      </div>
    );
  }

  if (!pedido) {
    return (
      <EstadoVacio
        icono="bi-signpost-split"
        titulo="No tienes una entrega en curso"
        texto="Acepta un pedido y aquí verás a dónde ir y qué hacer en cada paso."
        accion={
          <button type="button" className="btn btn-primary" onClick={onVerDisponibles}>
            <i className="bi bi-lightning-charge" aria-hidden="true" /> Ver pedidos disponibles
          </button>
        }
      />
    );
  }

  const pago = METODOS_PAGO.find((metodo) => metodo.id === pedido.pago);
  const cobrar = totalACobrar(pedido);

  async function liberar() {
    const respuesta = await Swal.fire({
      icon: "warning",
      title: "¿Soltar este pedido?",
      text: "Volverá a la lista para que lo tome otro domiciliario. Hazlo solo si de verdad no puedes llevarlo.",
      showCancelButton: true,
      confirmButtonText: "Sí, soltarlo",
      cancelButtonText: "Lo llevo",
      reverseButtons: true,
    });
    if (respuesta.isConfirmed) {
      const liberado = await ejecutar((s) => s.liberar(pedido.id, domiciliario.id));
      if (liberado) onVerDisponibles();
    }
  }

  async function entregar() {
    const respuesta = await Swal.fire({
      icon: "question",
      title: "¿Entregaste el pedido?",
      html: `Confirma que lo recibió <strong>${escaparHtml(pedido.entrega.contacto)}</strong> y que cobraste <strong>${pesos(cobrar)}</strong> (${escaparHtml(pago?.etiqueta.toLowerCase())}).`,
      showCancelButton: true,
      confirmButtonText: "Sí, entregado",
      cancelButtonText: "Todavía no",
      reverseButtons: true,
    });
    if (!respuesta.isConfirmed) return;
    const entregado = await ejecutar((s) => s.entregar(pedido.id, domiciliario.id));
    if (entregado) {
      await Swal.fire({
        icon: "success",
        title: "¡Entrega completada!",
        text: `Ganaste ${pesos(pedido.tarifa.total)} con este pedido.`,
        confirmButtonText: "Buscar otro pedido",
      });
      onVerDisponibles();
    }
  }

  const recogiendo = pedido.estado === ESTADOS.ASIGNADO;

  return (
    <div className="vista entrega-activa">
      <header className="encabezado-vista">
        <h1 className="titulo-icono">
          <i className="bi bi-geo-alt-fill" aria-hidden="true" /> Entrega {pedido.codigo}
        </h1>
      </header>

      <div className="detalle-rejilla">
        <div className="detalle-principal">
          <div className="tarjeta-seccion sin-relleno">
            <MapaPedidoDiferido pedido={pedido} alto={240} />
          </div>

          {recogiendo ? (
            <TareaActual
              titulo="1. Ve a recoger"
              letra="A"
              punto={pedido.recogida}
              accion={
                <button
                  type="button"
                  className="btn btn-primary btn-lg w-100"
                  disabled={enviando}
                  onClick={() => void ejecutar((s) => s.recoger(pedido.id, domiciliario.id))}
                >
                  <i className="bi bi-box-seam" aria-hidden="true" /> Ya recogí el pedido
                </button>
              }
            />
          ) : (
            <TareaActual
              titulo="2. Lleva el pedido"
              letra="B"
              punto={pedido.entrega}
              accion={
                <>
                  <div className="cobro">
                    <span>
                      Cobra al entregar · {pago?.etiqueta}
                      {pedido.compra && <small>Incluye la compra ({pesos(pedido.compra.valorEstimado)})</small>}
                    </span>
                    <strong>{pesos(cobrar)}</strong>
                  </div>
                  <button type="button" className="btn btn-exito btn-lg w-100" disabled={enviando} onClick={entregar}>
                    <i className="bi bi-check2-circle" aria-hidden="true" /> Confirmar entrega
                  </button>
                </>
              }
            />
          )}

          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}
        </div>

        <aside className="detalle-lateral">
          <section className="tarjeta-seccion" aria-labelledby="titulo-lleva">
            <div className="detalle-que">
              <IconoTipo tipo={pedido.tipo} grande />
              <div>
                <h2 id="titulo-lleva">{pedido.descripcion}</h2>
                <span>
                  {tipoDePedido(pedido.tipo).etiqueta} · {TAMANOS[pedido.tamano]?.etiqueta}
                </span>
              </div>
            </div>
            {pedido.compra && (
              <p className="nota-pedido">
                <i className="bi bi-bag" aria-hidden="true" /> Compra con tu dinero, aprox. {pesos(pedido.compra.valorEstimado)}. Guarda la factura: el
                cliente te lo reembolsa al recibir.
              </p>
            )}
            {pedido.notas && (
              <p className="nota-pedido">
                <i className="bi bi-chat-left-text" aria-hidden="true" /> {pedido.notas}
              </p>
            )}
            <div className="ganancia-entrega">
              <span>Tu ganancia</span>
              <strong>{pesos(pedido.tarifa.total)}</strong>
            </div>
          </section>

          <section className="tarjeta-seccion" aria-label="Progreso">
            <LineaTiempo pedido={pedido} rol="domiciliario" />
          </section>

          {recogiendo && (
            <button type="button" className="btn btn-outline-danger w-100" onClick={liberar} disabled={enviando}>
              <i className="bi bi-arrow-counterclockwise" aria-hidden="true" /> No puedo llevarlo
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
